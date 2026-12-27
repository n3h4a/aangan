create function aangan.write_entry(h uuid, op text, data jsonb, retry text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  actor aangan.memberships%rowtype;
  previous aangan.write_receipts%rowtype;
  signature text := jsonb_build_array('journal',op,data)::text;
  message text;
  result jsonb;
  entry uuid;
  item uuid;
  target uuid;
  event uuid;
  kind text;
  at_time timestamptz;
  task aangan.tasks%rowtype;
  instant timestamptz;
begin
  select * into actor from aangan.memberships where household_id=h
    and user_id=auth.uid() and left_at is null for no key update;
  if not found then raise sqlstate 'PT404' using message='not_found'; end if;

  if op='ack' then
    if jsonb_typeof(data->'ids') is distinct from 'array'
      or jsonb_array_length(data->'ids') not between 1 and 100
      or exists (select from jsonb_array_elements(data->'ids') x where jsonb_typeof(x)<>'string')
      then raise sqlstate 'PT400' using message='invalid_ids'; end if;
    insert into aangan.event_reads(household_id,event_id,member_id)
      select h,id,actor.id from aangan.events where household_id=h and (data->'ids') ? id::text
      on conflict do nothing;
    return '{"acknowledged":true}';
  elsif op='love' then
    if actor.role<>'helper' then raise insufficient_privilege; end if;
    entry := (data->>'checkIn')::uuid;
    select c.actor_id into target from aangan.check_ins c
      where c.household_id=h and c.id=entry and c.kind<>'call';
    if not found then raise sqlstate 'PT404' using message='not_found'; end if;
    insert into aangan.reactions (household_id,check_in_id,actor_id) values(h,entry,actor.id)
      on conflict do nothing;
    if not found then return '{"sent":true}'; end if;
    message := 'sent love to '||(select display_name from aangan.memberships where household_id=h and id=target)||'.';
    result := '{"sent":true}';
  else
    if retry is null or retry !~ '^[A-Za-z0-9._:-]{1,128}$' then
      raise sqlstate 'PT400' using message='invalid_retry_key';
    end if;
    delete from aangan.write_receipts where household_id=h and member_id=actor.id and expires_at<=clock_timestamp();
    select * into previous from aangan.write_receipts where household_id=h and member_id=actor.id and retry_key=retry;
    if found then
      if signature <> previous.request_signature then raise sqlstate 'PT409' using message='retry_key_reused'; end if;
      return previous.response_body;
    end if;
    if (select count(*) from aangan.write_receipts where household_id=h and member_id=actor.id)>=1024 then
      raise sqlstate 'PT429' using message='retry_capacity';
    end if;
    instant := clock_timestamp();
    if op='task' then
      if actor.role<>'helper' then raise insufficient_privilege; end if;
      if data->>'time' is null or data->>'time' !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
        then raise sqlstate 'PT400' using message='invalid_time'; end if;
      at_time := ((instant at time zone 'Asia/Kolkata')::date+(data->>'time')::time) at time zone 'Asia/Kolkata';
      insert into aangan.tasks(household_id,title,scheduled_at,owner_id)
        values (h,btrim(data->>'title'),at_time,(data->>'owner')::uuid) returning * into task;
      result := jsonb_build_object('id',task.id,'version',1,'title',task.title,'time',data->>'time','owner',task.owner_id);
      message := 'added “'||task.title||'”.';
    elsif op='check-in' then
      if actor.role<>'parent' then raise insufficient_privilege; end if;
      kind := data->>'kind';
      if kind='call' then
        if exists(select from aangan.tasks where household_id=h and requested_by=actor.id and status='open') then
          raise sqlstate 'PT409' using message='call_pending';
        end if;
        insert into aangan.tasks(household_id,title,scheduled_at,requested_by)
          values (h,'Call '||actor.display_name,instant,actor.id) returning id into item;
      end if;
      insert into aangan.check_ins(household_id,actor_id,kind,note,task_id,created_at)
        values(h,actor.id,kind,btrim(data->>'note'),item,instant) returning id into entry;
      result := jsonb_strip_nulls(jsonb_build_object('id',entry,'actor',actor.id,'at',floor(extract(epoch from instant)*1000),
        'kind',kind,'note',btrim(data->>'note'),'taskId',item));
      message := case kind when 'call' then 'asked for a call.' when 'note' then 'left a note for the family.' else 'checked in.' end;
    elsif op='cancel-call' then
      select * into task from aangan.tasks where household_id=h and id=(data->>'item')::uuid for update;
      if not found then raise sqlstate 'PT404' using message='not_found'; end if;
      if task.requested_by is distinct from actor.id then raise insufficient_privilege; end if;
      if task.version is distinct from (data->>'expected')::integer then raise sqlstate 'PT412' using message='stale_version'; end if;
      if task.status<>'open' then raise sqlstate 'PT409' using message='task_conflict'; end if;
      update aangan.transfers set status='cancelled',closed_at=clock_timestamp()
        where household_id=h and task_id=task.id and status='pending';
      update aangan.tasks set status='cancelled',version=version+1 where household_id=h and id=task.id;
      result := jsonb_build_object('cancelled',task.id);
      message := 'cancelled the call request.';
    else raise sqlstate 'PT400' using message='invalid_operation';
    end if;
    insert into aangan.write_receipts(household_id,member_id,retry_key,request_signature,response_status,response_body)
      values (h,actor.id,retry,signature,case when op='cancel-call' then 200 else 201 end,result);
  end if;
  insert into aangan.events(household_id,actor_id,description,created_at)
    values(h,actor.id,message,clock_timestamp()) returning id into event;
  insert into aangan.event_reads(household_id,event_id,member_id) values(h,event,actor.id);
  return result;
end $$;

create function public.aangan_write(h uuid,op text,data jsonb,retry text) returns jsonb
language sql security invoker set search_path = '' as $$
  select aangan.write_entry(h,op,data,retry);
$$;
revoke all on function aangan.write_entry(uuid,text,jsonb,text),public.aangan_write(uuid,text,jsonb,text)
  from public,anon,authenticated;
grant execute on function aangan.write_entry(uuid,text,jsonb,text),public.aangan_write(uuid,text,jsonb,text)
  to authenticated;
