create table aangan.tasks (
  household_id uuid not null references aangan.households on delete cascade,
  id uuid not null default gen_random_uuid(),
  title text not null check (title ~ '[^[:space:]]' and char_length(title) <= 80),
  scheduled_at timestamptz not null,
  created_at timestamptz not null default now(),
  version integer not null default 1 check (version > 0),
  status text not null default 'open' check (status in ('open', 'done', 'cancelled')),
  owner_id uuid,
  requested_by uuid, -- Only call tasks have a requesting parent.
  primary key (household_id, id),
  check (status <> 'done' or owner_id is not null),
  check (status <> 'cancelled' or requested_by is not null),
  foreign key (household_id, owner_id) references aangan.memberships (household_id, helper_id),
  foreign key (household_id, requested_by) references aangan.memberships (household_id, parent_id),

  open_owner_id uuid generated always as (case when status = 'open' then owner_id end) stored,
  open_parent_id uuid generated always as (case when status = 'open' then requested_by end) stored,
  foreign key (household_id, open_owner_id) references aangan.memberships (household_id, active_id),
  foreign key (household_id, open_parent_id) references aangan.memberships (household_id, active_id),
  unique (household_id, id, open_owner_id),
  unique (household_id, id, requested_by),
  call_task_id uuid generated always as (case when requested_by is not null then id end) stored
);

create unique index one_open_call on aangan.tasks (household_id, requested_by)
  where status = 'open' and requested_by is not null;
create index daily_plan on aangan.tasks (household_id, scheduled_at, id)
  where status <> 'cancelled';

create table aangan.transfers (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references aangan.households on delete cascade,
  task_id uuid not null,
  sender_id uuid not null,
  recipient_id uuid not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '1 hour'),
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined', 'cancelled', 'expired')),
  closed_at timestamptz,
  check (sender_id <> recipient_id),
  check (expires_at = created_at + interval '1 hour'),
  check ((status = 'pending') = (closed_at is null)),
  check (closed_at >= created_at),
  check (status not in ('accepted', 'declined') or closed_at < expires_at),
  check (status <> 'expired' or closed_at >= expires_at),
  foreign key (household_id, task_id) references aangan.tasks (household_id, id),
  foreign key (household_id, sender_id) references aangan.memberships (household_id, helper_id),
  foreign key (household_id, recipient_id) references aangan.memberships (household_id, helper_id),

  -- Close the offer before changing ownership or completing the task.
  pending_sender_id uuid generated always as (case when status = 'pending' then sender_id end) stored,
  pending_recipient_id uuid generated always as (case when status = 'pending' then recipient_id end) stored,
  foreign key (household_id, task_id, pending_sender_id)
    references aangan.tasks (household_id, id, open_owner_id),
  foreign key (household_id, pending_recipient_id)
    references aangan.memberships (household_id, active_id)
);

create unique index one_pending_transfer on aangan.transfers (household_id, task_id)
  where status = 'pending';
create index incoming_offers on aangan.transfers (household_id, recipient_id, expires_at)
  where status = 'pending';
create index transfer_history on aangan.transfers (household_id, task_id, created_at desc);

create table aangan.check_ins (
  household_id uuid not null references aangan.households on delete cascade,
  id uuid not null default gen_random_uuid(),
  actor_id uuid not null,
  kind text not null check (kind in ('okay', 'note', 'call')),
  note text check (note ~ '[^[:space:]]' and char_length(note) <= 140),
  task_id uuid,
  created_at timestamptz not null default now(),
  primary key (household_id, id),
  foreign key (household_id, actor_id) references aangan.memberships (household_id, parent_id),
  check ((kind = 'note') = (note is not null)),
  check ((kind = 'call') = (task_id is not null)),
  unique (household_id, task_id),
  foreign key (household_id, task_id, actor_id)
    references aangan.tasks (household_id, id, requested_by),
  reactable_id uuid generated always as (case when kind <> 'call' then id end) stored,
  unique (household_id, reactable_id)
);

-- A call and its check-in must exist together by commit, even after cancellation.
alter table aangan.tasks add constraint call_check_in
  foreign key (household_id, call_task_id) references aangan.check_ins (household_id, task_id)
  deferrable initially deferred;

create index recent_check_ins on aangan.check_ins (household_id, created_at desc, id desc);

create table aangan.reactions (
  household_id uuid not null references aangan.households on delete cascade,
  check_in_id uuid not null,
  actor_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (household_id, check_in_id, actor_id),
  foreign key (household_id, check_in_id)
    references aangan.check_ins (household_id, reactable_id) on delete cascade,
  foreign key (household_id, actor_id) references aangan.memberships (household_id, helper_id)
);
