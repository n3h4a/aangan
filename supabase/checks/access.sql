-- Disposable fixture only. Capture identifiers as the fixture owner before switching roles.
begin;
do $$
declare
  m record;
begin
  for m in select * from aangan.memberships loop
    perform set_config('fixture.' || lower(m.display_name), m.user_id::text, true);
    perform set_config('member.' || lower(m.display_name), m.id::text, true);
  end loop;
  perform set_config('fixture.call', (select id::text from aangan.tasks where title = 'Call Ma'), true);
  perform set_config('fixture.offer', (select id::text from aangan.transfers where status = 'pending'), true);
  if (select count(*) from pg_class where relnamespace = 'aangan'::regnamespace
      and relkind = 'r' and relrowsecurity) <> 14 or exists(select 1 from pg_class
      where relnamespace='aangan'::regnamespace and relkind='r' and not relrowsecurity)
    then raise exception 'RLS missing'; end if;
  if has_table_privilege('authenticated','aangan.devices','select')
     or has_table_privilege('authenticated','aangan.push_config','select')
     or has_function_privilege('anon','public.aangan_alert_settings(uuid,text,jsonb)','execute')
     or has_function_privilege('authenticated','aangan.due_devices(timestamptz)','execute')
    then raise exception 'Device data exposed'; end if;
end $$;

set local role anon;
do $$ begin
  begin
    perform public.aangan_plans();
    raise exception 'Anonymous read succeeded';
  exception when insufficient_privilege then null; end;
  begin
    perform public.aangan_change_task(null,null,1,'claim','bad');
    raise exception 'Anonymous write succeeded';
  exception when insufficient_privilege then null; end;
end $$;

set local role authenticated;
do $$
declare
  home uuid := '10000000-0000-4000-8000-000000000001';
  task uuid := current_setting('fixture.call')::uuid;
  transfer uuid := current_setting('fixture.offer')::uuid;
  anaya uuid := current_setting('member.anaya')::uuid;
  kabir uuid := current_setting('member.kabir')::uuid;
  response jsonb;
  other uuid;
begin
  if public.aangan_plans() <> '[]'::jsonb then raise exception 'Missing identity saw a household'; end if;
  perform set_config('request.jwt.claim.sub', current_setting('fixture.mira'), true);
  if jsonb_array_length(public.aangan_plans()) <> 1 or public.aangan_plans()->0->>'name' <> 'Mango House'
    or (select count(*) from aangan.invitations) <> 1
    or exists (select from aangan.tasks where household_id = home)
    or exists (select from aangan.memberships where household_id = home)
    or exists (select from aangan.events where household_id = home)
    or exists (select from aangan.transfers where household_id = home)
    or exists (select from aangan.check_ins where household_id = home)
    or exists (select from aangan.reactions where household_id = home)
  then raise exception 'Cross-household read'; end if;
  begin
    perform public.aangan_change_task(home, task, 3, 'accept', 'try', null, transfer);
    raise exception 'Foreign helper accepted';
  exception when insufficient_privilege then null; end;

  perform set_config('request.jwt.claim.sub', current_setting('fixture.ma'), true);
  if (select count(*) from aangan.tasks) <> 2 or (select count(*) from aangan.event_reads) <> 1
    or exists (select from aangan.invitations) then raise exception 'Parent read scope'; end if;
  begin
    update aangan.tasks set owner_id = null;
    raise exception 'Direct task write succeeded';
  exception when insufficient_privilege then null; end;
  begin
    perform 1 from aangan.write_receipts;
    raise exception 'Client read the ledger';
  exception when insufficient_privilege then null; end;
  begin
    perform public.aangan_change_task(home, task, 3, 'complete', 'try');
    raise exception 'Parent performed helper action';
  exception when insufficient_privilege then null; end;

  perform set_config('request.jwt.claim.sub', current_setting('fixture.anaya'), true);
  begin
    perform public.aangan_change_task(home, task, 3, 'accept', 'try', null, transfer);
    raise exception 'Sender accepted own offer';
  exception when insufficient_privilege then null; end;

  perform set_config('request.jwt.claim.sub', current_setting('fixture.kabir'), true);
  response := public.aangan_change_task(home, task, 3, 'accept', 'once', null, transfer);
  if response->>'owner' is distinct from kabir::text or response->>'version' <> '4'
    or response <> public.aangan_change_task(home, task, 3, 'accept', 'once', null, transfer)
    or (select count(*) from aangan.events) <> 3
    or (select count(*) from aangan.event_reads) <> 1
  then raise exception 'Transfer or duplicate retry incorrect'; end if;
  begin
    perform public.aangan_change_task(home, task, 4, 'complete', 'once');
    raise exception 'Key reused with changed action';
  exception when sqlstate 'PT409' then null; end;
  begin
    perform public.aangan_change_task(home, task, 3, 'complete', 'stale');
    raise exception 'Stale version accepted';
  exception when sqlstate 'PT412' then null; end;

  response := public.aangan_change_task(home, task, 4, 'offer', 'offer', anaya);
  other := (response->>'transferId')::uuid;
  perform set_config('request.jwt.claim.sub', current_setting('fixture.anaya'), true);
  begin
    perform public.aangan_change_task(home, task, 5, 'accept', 'old', null, transfer);
    raise exception 'Old offer accepted';
  exception when sqlstate 'PT409' then null; end;
  response := public.aangan_change_task(home, task, 5, 'decline', 'decline', null, other);
  if response->>'owner' is distinct from kabir::text then raise exception 'Decline moved ownership'; end if;
  perform set_config('request.jwt.claim.sub', current_setting('fixture.kabir'), true);
  response := public.aangan_change_task(home, task, 6, 'offer', 'offer2', anaya);
  perform public.aangan_change_task(home, task, 7, 'cancel', 'cancel', null, (response->>'transferId')::uuid);
  perform public.aangan_change_task(home, task, 8, 'offer', 'offer3', anaya);
end $$;

reset role;
update aangan.transfers set created_at = now() - interval '2 hours', expires_at = now() - interval '1 hour'
  where status = 'pending';
set local role authenticated;
do $$
declare
  home uuid := '10000000-0000-4000-8000-000000000001';
  task uuid := current_setting('fixture.call')::uuid;
  response jsonb;
begin
  response := public.aangan_change_task(home, task, 9, 'complete', 'finish');
  if response->>'error' is distinct from 'offer_expired' or exists (
    select from aangan.transfers where status = 'pending'
  ) then raise exception 'Expired transfer stayed pending'; end if;
  perform public.aangan_change_task(home, task, 10, 'complete', 'finish');
  begin
    perform public.aangan_change_task(home, task, 11, 'reopen', 'reopen');
    raise exception 'Completed call reopened';
  exception when sqlstate 'PT409' then null; end;
end $$;

reset role;
delete from aangan.write_receipts where member_id = current_setting('member.kabir')::uuid;
update aangan.tasks set owner_id = null, version = version + 1
  where owner_id = current_setting('member.kabir')::uuid and status = 'open';
update aangan.memberships set left_at = clock_timestamp() where id = current_setting('member.kabir')::uuid;
set local role authenticated;
do $$ begin
  if public.aangan_plans() <> '[]'::jsonb or exists (select from aangan.event_reads)
    then raise exception 'Removed member retained read access'; end if;
  begin
    perform public.aangan_change_task('10000000-0000-4000-8000-000000000001',
      current_setting('fixture.call')::uuid, 3, 'accept', 'once', null, current_setting('fixture.offer')::uuid);
    raise exception 'Removed member replayed a write';
  exception when insufficient_privilege then null; end;
end $$;
rollback;
