-- A request starts without a promise. The scheduled time becomes a promise
-- only when a helper explicitly chooses it. Existing rows retain their meaning.
alter table aangan.tasks
  add column callback_state text check (callback_state in ('proposed','confirmed','change')),
  add column completion_note text check (length(completion_note)<=140),
  add column finished_at timestamptz;

create index if not exists open_family_slots on aangan.tasks(household_id,owner_id,scheduled_at)
  where status='open' and owner_id is not null;

-- The same guard covers creating an errand, accepting a handoff and moving a call.
create function aangan.reserve_call_minute() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.owner_id is null then
    new.callback_state := null;
    return new;
  end if;
  if new.status <> 'open' then return new; end if;
  if tg_op='UPDATE' and old.status='open' and new.owner_id=old.owner_id
    and new.scheduled_at=old.scheduled_at and old.callback_state is not distinct from new.callback_state
  then return new; end if;
  perform pg_advisory_xact_lock(hashtextextended(new.household_id::text||new.owner_id::text,0));
  if exists(select from aangan.tasks t where t.household_id=new.household_id
      and t.owner_id=new.owner_id and t.status='open' and t.id<>new.id
      and (new.callback_state is not null or t.callback_state is not null)
      and t.scheduled_at>=date_trunc('minute',new.scheduled_at)
      and t.scheduled_at<date_trunc('minute',new.scheduled_at)+interval '1 minute')
  then raise sqlstate 'PT409' using message='slot_taken'; end if;
  return new;
end $$;
revoke all on function aangan.reserve_call_minute() from public,anon,authenticated;
create trigger guard_call_minute before insert or update on aangan.tasks
for each row execute function aangan.reserve_call_minute();

create function aangan.callback(h uuid,item uuid,expected integer,retry text,op text,at_ms bigint,note text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor aangan.memberships%rowtype;
  task aangan.tasks%rowtype;
  previous aangan.write_receipts%rowtype;
  signature text := jsonb_build_array('callback',item,expected,op,at_ms,note)::text;
  moment timestamptz;
  due timestamptz;
  message text;
  event uuid;
  result jsonb;
begin
  select * into actor from aangan.memberships where household_id=h and user_id=auth.uid()
    and left_at is null for no key update;
  if not found then raise insufficient_privilege; end if;
  if item is null or expected is null or expected<1 or op is null or op not in ('promise','confirm','change','finish')
     or retry is null or retry !~ '^[A-Za-z0-9._:-]{1,128}$'
     or (op='promise')<>(at_ms is not null) or (note is not null and (op<>'finish' or length(note)>140))
  then raise sqlstate 'PT400' using message='invalid_callback'; end if;
  delete from aangan.write_receipts where household_id=h and member_id=actor.id and expires_at<=clock_timestamp();
  select * into previous from aangan.write_receipts where household_id=h and member_id=actor.id and retry_key=retry;
  if found then
    if signature<>previous.request_signature then raise sqlstate 'PT409' using message='retry_key_reused'; end if;
    return previous.response_body;
  end if;
  if (select count(*) from aangan.write_receipts where household_id=h and member_id=actor.id)>=1024
    then raise sqlstate 'PT429' using message='retry_capacity'; end if;
  select * into task from aangan.tasks where household_id=h and id=item and requested_by is not null for update;
  if not found then raise sqlstate 'PT404' using message='not_found'; end if;
  if task.version<>expected then raise sqlstate 'PT412' using message='stale_version'; end if;
  if task.status<>'open' then raise sqlstate 'PT409' using message='call_closed'; end if;
  moment:=clock_timestamp();
  if op in ('confirm','change') then
    if actor.id<>task.requested_by or actor.role<>'parent' then raise insufficient_privilege; end if;
    if task.callback_state is null or task.callback_state='change' or
       (op='confirm' and (task.callback_state='confirmed' or task.scheduled_at<=moment))
      then raise sqlstate 'PT409' using message='time_changed'; end if;
    task.callback_state:=case op when 'confirm' then 'confirmed' else 'change' end;
    message:=case op when 'confirm' then 'confirmed the call time.' else 'asked for a different call time.' end;
  else
    if actor.role<>'helper' or (task.owner_id is not null and task.owner_id<>actor.id)
      then raise insufficient_privilege; end if;
    if op='promise' then
      if at_ms%60000<>0 or at_ms<=extract(epoch from moment)*1000 or at_ms>extract(epoch from moment+interval '24 hours')*1000
        then raise sqlstate 'PT400' using message='invalid_time'; end if;
      due:=to_timestamp(at_ms/1000);
      if task.callback_state is not null and due=task.scheduled_at then raise sqlstate 'PT409' using message='same_time'; end if;
      message:=case when task.callback_state is null then 'will call ' else 'moved the call with ' end
        || substring(task.title from 6)||' to '||to_char(due at time zone 'Asia/Kolkata','DD Mon, FMHH12:MI AM')||' IST.';
      task.owner_id:=actor.id;
      task.scheduled_at:=due;
      task.callback_state:='proposed';
    else
      if task.owner_id is distinct from actor.id then raise insufficient_privilege; end if;
      task.status:='done';
      task.completion_note:=nullif(btrim(note),'');
      task.finished_at:=moment;
      message:='completed “'||task.title||'”.';
    end if;
    update aangan.transfers set status=case when expires_at<=moment then 'expired' else 'cancelled' end,
      closed_at=moment where household_id=h and task_id=item and status='pending';
  end if;
  update aangan.tasks set version=expected+1, owner_id=task.owner_id, scheduled_at=task.scheduled_at,
    status=task.status, callback_state=task.callback_state, completion_note=task.completion_note,
    finished_at=task.finished_at where household_id=h and id=item;
  insert into aangan.events(household_id,actor_id,description,created_at) values(h,actor.id,message,moment) returning id into event;
  insert into aangan.event_reads(household_id,event_id,member_id,read_at) values(h,event,actor.id,moment);
  result:=jsonb_build_object('id',item,'version',expected+1,'status',task.status,'owner',task.owner_id);
  insert into aangan.write_receipts(household_id,member_id,retry_key,request_signature,response_status,response_body,created_at,expires_at)
    values(h,actor.id,retry,signature,200,result,moment,moment+interval '24 hours');
  return result;
end $$;

create function public.aangan_callback(h uuid,item uuid,expected integer,retry text,op text,at_ms bigint,note text)
returns jsonb language sql security invoker set search_path='' as $$
  select aangan.callback(h,item,expected,retry,op,at_ms,note);
$$;
revoke all on function aangan.callback(uuid,uuid,integer,text,text,bigint,text),
  public.aangan_callback(uuid,uuid,integer,text,text,bigint,text) from public,anon,authenticated;
grant execute on function aangan.callback(uuid,uuid,integer,text,text,bigint,text),
  public.aangan_callback(uuid,uuid,integer,text,text,bigint,text) to authenticated;

-- Only public invoker wrappers are exposed. The caller always comes from Auth.
create or replace function aangan.snapshot(h uuid, exporting boolean) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  viewer uuid := aangan.current_member(h);
  family aangan.households%rowtype;
  result jsonb;
begin
  if viewer is null then raise sqlstate 'PT404' using message = 'not_found'; end if;
  select * into strict family from aangan.households where id = h;
  if exporting and family.admin_id <> viewer then raise insufficient_privilege; end if;
  result := jsonb_build_object(
    'id', h, 'name', family.name, 'admin', family.admin_id, 'viewer', viewer,
    'members', (select jsonb_object_agg(id, role) from aangan.memberships
      where household_id=h and left_at is null),
    'names', (select jsonb_object_agg(id, display_name) from aangan.memberships where household_id=h),
    'tasks', (select coalesce(jsonb_agg(jsonb_build_object(
      'id', t.id, 'version', t.version, 'title', t.title, 'owner', t.owner_id,
      'time', to_char(t.scheduled_at at time zone 'Asia/Kolkata','HH24:MI'),
      'callbackState',t.callback_state,'completionNote',t.completion_note,'finishedAt',t.finished_at,
      'scheduledAt', t.scheduled_at, 'done', t.status='done', 'status', t.status,
      'call', t.requested_by is not null, 'requestedBy', t.requested_by,
      'transferId', f.id, 'offer', case when f.id is not null then jsonb_build_object(
        'to', f.recipient_id, 'expires', floor(extract(epoch from f.expires_at)*1000)) end
      ) order by t.scheduled_at,t.id),'[]'::jsonb)
      from aangan.tasks t left join aangan.transfers f
        on f.household_id=h and f.task_id=t.id and f.status='pending' and f.expires_at>now()
      where t.household_id=h and (exporting or t.status='open' or
        (t.status='done' and (coalesce(t.finished_at,t.scheduled_at) at time zone 'Asia/Kolkata')::date =
          (now() at time zone 'Asia/Kolkata')::date))),
    'checkIns', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', c.id, 'actor', c.actor_id, 'kind', c.kind, 'note', c.note, 'taskId', c.task_id,
        'at', floor(extract(epoch from c.created_at)*1000),
        'hearts', (select coalesce(jsonb_agg(r.actor_id),'[]'::jsonb) from aangan.reactions r
          where r.household_id=h and r.check_in_id=c.id)
      ) order by c.created_at desc,c.id desc),'[]'::jsonb)
      from (select * from aangan.check_ins where household_id=h
        order by created_at desc,id desc limit case when exporting then null else 100 end) c),
    'events', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', e.id, 'actor', e.actor_id, 'text', e.description,
        'at', floor(extract(epoch from e.created_at)*1000),
        'read', exists (select from aangan.event_reads r
          where r.household_id=h and r.event_id=e.id and r.member_id=viewer)
      ) order by e.created_at desc,e.id desc),'[]'::jsonb)
      from (select * from aangan.events where household_id=h
        order by created_at desc,id desc limit 100) e)
  );
  if exporting then
    result := result || jsonb_build_object('format',1,'exportedAt',now(),'transfers',
      (select coalesce(jsonb_agg(jsonb_build_object('id',id,'task',task_id,'from',sender_id,
        'to',recipient_id,'status',status,'createdAt',created_at,'closedAt',closed_at,
        'expiresAt',expires_at) order by created_at),'[]'::jsonb)
       from aangan.transfers where household_id=h));
  end if;
  return result;
end $$;

