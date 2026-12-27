-- Fictional local fixtures. Apply once per fresh database, separately from migrations.
do $seed$
declare
  lucknow constant uuid := '10000000-0000-4000-8000-000000000001';
  kochi constant uuid := '10000000-0000-4000-8000-000000000002';
  anaya uuid := gen_random_uuid();
  ma uuid := gen_random_uuid();
  kabir uuid := gen_random_uuid();
  mira uuid := gen_random_uuid();
  appa uuid := gen_random_uuid();
  call_ma uuid := gen_random_uuid();
  flowers uuid := gen_random_uuid();
  postcard uuid := gen_random_uuid();
  event_id uuid := gen_random_uuid();
  morning timestamptz := date_trunc('day', now(), 'Asia/Kolkata');
begin
  insert into aangan.households (id, name, admin_id, created_at) values
    (lucknow, 'The courtyard', anaya, now() - interval '3 days'),
    (kochi, 'Mango House', mira, now() - interval '2 days');

  insert into aangan.memberships (household_id, id, user_id, display_name, role, joined_at) values
    (lucknow, anaya, (select id from auth.users where email = 'anaya@aangan.test'), 'Anaya', 'helper', now() - interval '3 days'),
    (lucknow, ma, (select id from auth.users where email = 'ma@aangan.test'), 'Ma', 'parent', now() - interval '2 days'),
    (lucknow, kabir, (select id from auth.users where email = 'kabir@aangan.test'), 'Kabir', 'helper', now() - interval '2 days'),
    (kochi, mira, (select id from auth.users where email = 'mira@aangan.test'), 'Mira', 'helper', now() - interval '2 days'),
    (kochi, appa, (select id from auth.users where email = 'appa@aangan.test'), 'Appa', 'parent', now() - interval '1 day');

  insert into aangan.invitations (household_id, invited_by, recipient_user_id, role)
    values (kochi, mira, (select id from auth.users where email = 'riya@aangan.test'), 'helper');

  insert into aangan.tasks (household_id, id, title, scheduled_at, owner_id, requested_by, version, created_at) values
    (lucknow, call_ma, 'Call Ma', now() - interval '10 minutes', anaya, ma, 3, now() - interval '10 minutes'),
    (lucknow, flowers, 'Bring the jasmine', morning + interval '16 hours', kabir, null, 3, now() - interval '30 minutes'),
    (kochi, gen_random_uuid(), 'Pick up Appa’s glasses', morning + interval '11 hours', null, null, 1, now());

  insert into aangan.transfers (household_id, task_id, sender_id, recipient_id)
    values (lucknow, call_ma, anaya, kabir);
  insert into aangan.transfers
    (household_id, task_id, sender_id, recipient_id, created_at, expires_at, status, closed_at)
    values (lucknow, flowers, anaya, kabir, now() - interval '20 minutes',
      now() + interval '40 minutes', 'accepted', now() - interval '15 minutes');

  insert into aangan.check_ins (household_id, id, actor_id, kind, note, task_id, created_at) values
    (lucknow, gen_random_uuid(), ma, 'call', null, call_ma, now() - interval '10 minutes'),
    (lucknow, postcard, ma, 'note', 'आज चमेली खिली है।', null, now() - interval '5 minutes'),
    (kochi, gen_random_uuid(), appa, 'okay', null, null, now());
  insert into aangan.reactions (household_id, check_in_id, actor_id)
    values (lucknow, postcard, anaya);

  insert into aangan.events (household_id, id, actor_id, description, created_at) values
    (lucknow, event_id, ma, 'left a note for the family.', now() - interval '5 minutes'),
    (lucknow, gen_random_uuid(), anaya, 'sent love to Ma.', now()),
    (kochi, gen_random_uuid(), appa, 'checked in.', now());
  insert into aangan.event_reads (household_id, event_id, member_id)
    select household_id, id, actor_id from aangan.events where household_id in (lucknow, kochi);
  insert into aangan.event_reads (household_id, event_id, member_id)
    values (lucknow, event_id, anaya);
end
$seed$;
