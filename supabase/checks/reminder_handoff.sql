-- Run after seed.sql in the disposable recovery database only. No outbound jobs.
begin;
set local statement_timeout = '10s';
do $test$
declare
  h constant uuid := '10000000-0000-4000-8000-000000000001';
  due_at timestamptz := date_trunc('day',now(),'Asia/Kolkata') + interval '1 day 20 hours';
  call_id uuid;
  transfer_id uuid;
  recipient uuid;
  ver integer;
  picked text[];
  response jsonb;
begin
  select t.id,t.version,f.id,m.user_id into strict call_id,ver,transfer_id,recipient
    from aangan.tasks t join aangan.transfers f
      on f.household_id=t.household_id and f.task_id=t.id
    join aangan.memberships m on m.household_id=f.household_id and m.id=f.recipient_id
    where t.household_id=h and t.requested_by is not null and f.status='pending';
  update aangan.tasks set scheduled_at=due_at,callback_state='confirmed'
    where household_id=h and id=call_id;
  insert into aangan.devices(household_id,member_id,endpoint,zone,quiet_start,quiet_end,lead,updates,sent_until,alert_after)
    select h,m.id,'https://fictional.invalid/test-device/'||m.id,'Asia/Kolkata','00:00','00:00',0,false,
      due_at-interval '2 minutes',due_at-interval '2 minutes'
    from aangan.memberships m where m.household_id=h and m.display_name in ('Anaya','Kabir');

  if exists(select from aangan.due_devices(due_at-interval '1 minute')) then
    raise exception 'Early alert';
  end if;
  select array_agg(m.display_name) into picked from aangan.due_devices(due_at) x
    join aangan.devices d on x.device=d.id
    join aangan.memberships m on m.household_id=d.household_id and m.id=d.member_id;
  if picked is distinct from array['Anaya'] then raise exception 'Pending handoff changed the reminder'; end if;

  perform set_config('request.jwt.claim.sub',recipient::text,true);
  response:=public.aangan_change_task(h,call_id,ver,'accept','handoff-reminder-test',null,transfer_id);
  if public.aangan_change_task(h,call_id,ver,'accept','handoff-reminder-test',null,transfer_id)
      is distinct from response then raise exception 'Acceptance replay changed the response'; end if;

  select array_agg(m.display_name) into picked from aangan.due_devices(due_at) x
    join aangan.devices d on x.device=d.id
    join aangan.memberships m on m.household_id=d.household_id and m.id=d.member_id;
  if picked is distinct from array['Kabir'] then raise exception 'Reminder failed to follow the new owner'; end if;
  if exists(select from aangan.due_devices(due_at+interval '5 minutes')) then
    raise exception 'An expired callback remained eligible';
  end if;
  update aangan.devices set sent_until=due_at where household_id=h;
  if exists(select from aangan.due_devices(due_at+interval '1 minute')) then
    raise exception 'A previously sent reminder remained eligible';
  end if;
  raise notice 'Reminder selection followed accepted ownership and suppressed early, expired and duplicate alerts';
end
$test$;
rollback;
