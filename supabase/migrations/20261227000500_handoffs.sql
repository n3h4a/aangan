-- All paths lock the caller before the task. The caller lock serializes their retry
-- ledger and keeps membership revocation from racing a cached response.
create function aangan.change_task(
  home uuid, item uuid, expected integer, operation text,
  retry text, recipient uuid, offer uuid
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  actor uuid;
  task aangan.tasks%rowtype;
  pending aangan.transfers%rowtype;
  receipt aangan.write_receipts%rowtype;
  signature text;
  instant timestamptz;
  result jsonb;
  message text;
  event uuid;
  next_offer uuid;
begin
  select m.id into actor from aangan.memberships m
    where m.household_id = home and m.user_id = auth.uid()
      and m.role = 'helper' and m.left_at is null for no key update;
  if actor is null then raise insufficient_privilege using message = 'helper_required'; end if;
  if item is null or expected is null or expected < 1 or operation is null
     or operation not in ('claim','complete','reopen','offer','accept','decline','cancel')
     or (operation = 'offer') <> (recipient is not null)
     or (operation in ('accept','decline','cancel')) <> (offer is not null)
     or retry is null or retry !~ '^[A-Za-z0-9._:-]{1,128}$'
  then raise sqlstate 'PT400' using message = 'invalid_action'; end if;

  signature := jsonb_build_array(item, expected, operation, recipient, offer)::text;
  delete from aangan.write_receipts r where r.household_id = home
    and r.member_id = actor and r.expires_at <= clock_timestamp();
  select * into receipt from aangan.write_receipts r
    where r.household_id = home and r.member_id = actor and r.retry_key = retry;
  if found then
    if receipt.request_signature <> signature then
      raise sqlstate 'PT409' using message = 'retry_key_reused';
    end if;
    return receipt.response_body;
  end if;
  if (select count(*) from aangan.write_receipts r
      where r.household_id = home and r.member_id = actor) >= 1024
  then raise sqlstate 'PT429' using message = 'retry_capacity'; end if;

  select * into task from aangan.tasks t
    where t.household_id = home and t.id = item and t.status <> 'cancelled' for update;
  if not found then raise sqlstate 'PT404' using message = 'not_found'; end if;
  if task.version <> expected then raise sqlstate 'PT412' using message = 'stale_version'; end if;
  select * into pending from aangan.transfers f
    where f.household_id = home and f.task_id = item and f.status = 'pending' for update;
  instant := clock_timestamp();

  -- Expiry is itself a committed version change. Never apply the waiting action
  -- on a different version or roll back expiry by raising an exception.
  if pending.expires_at <= instant then
    update aangan.transfers set status = 'expired', closed_at = instant where id = pending.id;
    update aangan.tasks set version = version + 1 where household_id = home and id = item;
    return jsonb_build_object('error', 'offer_expired', 'version', expected + 1);
  end if;

  if operation in ('accept','decline','cancel') then
    if pending.id is distinct from offer then raise sqlstate 'PT409' using message = 'transfer_closed'; end if;
    if (operation = 'cancel' and pending.sender_id <> actor)
       or (operation <> 'cancel' and pending.recipient_id <> actor)
    then raise insufficient_privilege using message = 'wrong_participant'; end if;
    update aangan.transfers set closed_at = instant, status = case operation
      when 'accept' then 'accepted' when 'decline' then 'declined' else 'cancelled' end
      where id = pending.id;
    if operation = 'accept' then task.owner_id := actor; end if;
    message := case operation when 'accept' then 'took over'
      when 'decline' then 'declined the handoff for' else 'cancelled the handoff for' end;
  elsif operation = 'claim' then
    if task.owner_id is not null or task.status <> 'open' then
      raise sqlstate 'PT409' using message = 'not_available';
    end if;
    task.owner_id := actor;
    message := 'claimed';
  else
    if task.owner_id is distinct from actor then
      raise insufficient_privilege using message = 'owner_required';
    end if;
    if operation = 'offer' then
      if task.status <> 'open' or pending.id is not null or recipient = actor or not exists (
        select from aangan.memberships m where m.household_id = home and m.id = recipient
          and m.role = 'helper' and m.left_at is null
      ) then raise sqlstate 'PT409' using message = 'invalid_offer'; end if;
      insert into aangan.transfers (household_id, task_id, sender_id, recipient_id, created_at, expires_at)
        values (home, item, actor, recipient, instant, instant + interval '1 hour') returning id into next_offer;
      message := 'requested a handoff for';
    elsif operation = 'complete' then
      if task.status <> 'open' then raise sqlstate 'PT409' using message = 'already_done'; end if;
      update aangan.transfers set closed_at = instant, status = 'cancelled' where id = pending.id;
      task.status := 'done';
      message := 'completed';
    else
      if task.status <> 'done' or task.requested_by is not null then
        raise sqlstate 'PT409' using message = 'cannot_reopen';
      end if;
      task.status := 'open';
      message := 'reopened';
    end if;
  end if;

  update aangan.tasks set owner_id = task.owner_id, status = task.status, version = expected + 1
    where household_id = home and id = item;
  insert into aangan.events (household_id, actor_id, description, created_at)
    values (home, actor, message || ' “' || task.title || '”.', instant) returning id into event;
  insert into aangan.event_reads (household_id, event_id, member_id, read_at)
    values (home, event, actor, instant);
  result := jsonb_build_object('id', item, 'version', expected + 1, 'owner', task.owner_id,
    'status', task.status, 'transferId', next_offer);
  insert into aangan.write_receipts (household_id, member_id, retry_key, request_signature,
      response_status, response_body, created_at, expires_at)
    values (home, actor, retry, signature, case when operation = 'offer' then 201 else 200 end,
      result, instant, instant + interval '24 hours');
  return result;
end;
$$;
revoke all on function aangan.change_task(uuid,uuid,integer,text,text,uuid,uuid) from public, anon, authenticated;
grant execute on function aangan.change_task(uuid,uuid,integer,text,text,uuid,uuid) to authenticated;

-- Only the invoker wrapper is on the Data API. No caller-supplied user ID.
create function public.aangan_change_task(
  home uuid, item uuid, expected integer, operation text, retry text,
  recipient uuid default null, offer uuid default null
) returns jsonb language sql security invoker set search_path = '' as $$
  select aangan.change_task(home, item, expected, operation, retry, recipient, offer);
$$;
revoke all on function public.aangan_change_task(uuid,uuid,integer,text,text,uuid,uuid) from public, anon, authenticated;
grant execute on function public.aangan_change_task(uuid,uuid,integer,text,text,uuid,uuid) to authenticated;
