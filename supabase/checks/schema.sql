-- Run against the disposable seed only. Roll back even the successful mutations.
begin;
set local search_path = aangan, pg_catalog;
set constraints all immediate;

do $checks$
declare
  home uuid := (select id from households where name = 'The courtyard');
  other_home uuid := (select id from households where name = 'Mango House');
  anaya uuid := (select id from memberships where display_name = 'Anaya');
  ma uuid := (select id from memberships where display_name = 'Ma');
  kabir uuid := (select id from memberships where display_name = 'Kabir');
  mira uuid := (select id from memberships where display_name = 'Mira');
  call_ma uuid := (select id from tasks where title = 'Call Ma');
  flowers uuid := (select id from tasks where title = 'Bring the jasmine');
  note_event uuid := (select id from events where actor_id = ma);
  call_entry uuid := (select id from check_ins where task_id = call_ma);
  note_entry uuid := (select id from check_ins where note = 'आज चमेली खिली है।');
  constraint_hit text;
begin
  if (select count(*) from households) <> 2 or (select count(*) from memberships) <> 5
     or (select count(*) from tasks) <> 3 or note_entry is null
     or not exists (select 1 from tasks t join transfers f on (f.household_id, f.task_id) = (t.household_id, t.id)
                    where t.id = call_ma and t.owner_id = anaya and f.status = 'pending' and f.recipient_id = kabir)
     or not exists (select 1 from tasks where id = flowers and owner_id = kabir)
  then raise exception 'Incomplete household seed or incorrect handoff ownership'; end if;

  begin
    update households set admin_id = mira where id = home;
    raise exception 'Foreign administrator accepted';
  exception when foreign_key_violation then null; end;
  begin
    update memberships set left_at = now() where id = mira;
    raise exception 'Admin left without a successor';
  exception when foreign_key_violation then null; end;
  begin
    insert into memberships (household_id, user_id, display_name, role)
      select household_id, user_id, display_name, role from memberships where id = ma;
    raise exception 'Duplicate active membership accepted';
  exception when unique_violation then null; end;
  begin
    insert into invitations (household_id, invited_by, recipient_user_id, role)
      select household_id, invited_by, recipient_user_id, role from invitations;
    raise exception 'Second pending invitation accepted';
  exception when unique_violation then null; end;
  begin
    update invitations set status = 'accepted', closed_at = now();
    raise exception 'Invitation accepted without consent';
  exception when check_violation then null; end;
  begin
    update invitations set status = 'accepted', closed_at = expires_at, consented_at = expires_at;
    raise exception 'Expired invitation accepted';
  exception when check_violation then null; end;
  update invitations set status = 'accepted', closed_at = now(), consented_at = now();

  begin
    update tasks set owner_id = mira where id = flowers;
    raise exception 'Owner from another household accepted';
  exception when foreign_key_violation then null; end;
  begin
    update tasks set owner_id = ma where id = flowers;
    raise exception 'Parent assigned helper work';
  exception when foreign_key_violation then null; end;
  begin
    update tasks set version = 0 where id = flowers;
    raise exception 'Invalid task version accepted';
  exception when check_violation then null; end;
  begin
    update tasks set title = repeat('a', 81) where id = flowers;
    raise exception 'Oversize title accepted';
  exception when check_violation then null; end;
  begin
    insert into tasks (household_id, title, scheduled_at, requested_by) values (home, 'Again', now(), ma);
    raise exception 'Duplicate call accepted';
  exception when unique_violation then
    get stacked diagnostics constraint_hit = constraint_name;
    if constraint_hit <> 'one_open_call' then raise; end if;
  end;
  begin
    delete from check_ins where id = call_entry;
    raise exception 'Call task lost its history';
  exception when foreign_key_violation then null; end;
  begin
    insert into check_ins (household_id, actor_id, kind) values (home, anaya, 'okay');
    raise exception 'Helper checked in as a parent';
  exception when foreign_key_violation then null; end;
  begin
    update check_ins set note = repeat('x', 141) where id = note_entry;
    raise exception 'Oversize note accepted';
  exception when check_violation then null; end;
  begin
    insert into reactions values (home, call_entry, kabir);
    raise exception 'Reaction to a call accepted';
  exception when foreign_key_violation then null; end;
  begin
    insert into reactions values (home, note_entry, anaya);
    raise exception 'Repeated reaction accepted';
  exception when unique_violation then null; end;

  begin
    update tasks set owner_id = kabir where id = call_ma;
    raise exception 'Ownership changed during a pending offer';
  exception when foreign_key_violation then null; end;
  begin
    insert into transfers (household_id, task_id, sender_id, recipient_id) values (home, call_ma, anaya, kabir);
    raise exception 'Second pending offer accepted';
  exception when unique_violation then null; end;
  begin
    insert into transfers (household_id, task_id, sender_id, recipient_id) values (home, flowers, kabir, kabir);
    raise exception 'Self-transfer accepted';
  exception when check_violation then null; end;
  begin
    update transfers set status = 'accepted', closed_at = expires_at where task_id = call_ma;
    raise exception 'Late transfer accepted';
  exception when check_violation then null; end;
  update transfers set status = 'accepted', closed_at = now() where task_id = call_ma;
  update tasks set owner_id = kabir, version = version + 1 where id = call_ma;
  if not exists (select 1 from tasks where id = call_ma and owner_id = kabir and version = 4)
  then raise exception 'Accepted handoff lost its owner or version'; end if;

  begin
    insert into event_reads values (home, note_event, mira);
    raise exception 'Foreign event reader accepted';
  exception when foreign_key_violation then null; end;
  insert into event_reads values (home, note_event, kabir) on conflict do nothing;
  insert into event_reads values (home, note_event, kabir) on conflict do nothing;
  if (select count(*) from event_reads where event_id = note_event) <> 3
  then raise exception 'Incorrect per-member acknowledgement'; end if;

  insert into write_receipts (household_id, member_id, retry_key, request_signature, response_status, response_body)
    values (home, kabir, 'task-1', 'accept', 200, '{}'), (home, anaya, 'task-1', 'offer', 201, '{}');
  begin
    insert into write_receipts (household_id, member_id, retry_key, request_signature, response_status, response_body)
      values (home, kabir, 'task-1', 'different request', 200, '{}');
    raise exception 'Duplicate retry key accepted for same member';
  exception when unique_violation then null; end;
  delete from write_receipts where member_id = kabir;
  begin
    update memberships set left_at = now() where id = kabir;
    raise exception 'Departure left an open task assigned';
  exception when foreign_key_violation then null; end;
  update tasks set status = 'done', version = version + 1 where owner_id = kabir;
  update memberships set left_at = now() where id = kabir;
  if not exists (select 1 from tasks where id = call_ma and owner_id = kabir and status = 'done')
  then raise exception 'Departure erased completed work'; end if;

  delete from households where id = home;
  if exists (select from memberships where household_id = home)
     or exists (select from events where household_id = home)
     or exists (select from event_reads where household_id = home)
     or exists (select from write_receipts where household_id = home)
     or exists (select from tasks where household_id = home)
     or exists (select from reactions where household_id = home)
     or exists (select from transfers where household_id = home)
     or exists (select from check_ins where household_id = home)
     or (select count(*) from tasks where household_id = other_home) <> 1
     or (select count(*) from memberships where household_id = other_home) <> 2
  then raise exception 'Household cleanup affected the wrong rows'; end if;
end
$checks$;
rollback;
