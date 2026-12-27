create table aangan.events (
  household_id uuid not null references aangan.households on delete cascade,
  id uuid not null default gen_random_uuid(),
  actor_id uuid not null,
  description text not null check (description ~ '[^[:space:]]' and char_length(description) <= 300),
  created_at timestamptz not null default now(),
  primary key (household_id, id),
  foreign key (household_id, actor_id) references aangan.memberships (household_id, id)
);

create index latest_events on aangan.events (household_id, created_at desc, id desc);

create table aangan.event_reads (
  household_id uuid not null references aangan.households on delete cascade,
  event_id uuid not null,
  member_id uuid not null,
  read_at timestamptz not null default now(),
  primary key (household_id, event_id, member_id),
  foreign key (household_id, event_id) references aangan.events (household_id, id) on delete cascade,
  foreign key (household_id, member_id) references aangan.memberships (household_id, id)
);

-- Successful responses only. A membership must still be active to retain a receipt.
create table aangan.write_receipts (
  household_id uuid not null references aangan.households on delete cascade,
  member_id uuid not null,
  retry_key text not null check (retry_key ~ '^[A-Za-z0-9._:-]{1,128}$'),
  request_signature text not null check (request_signature <> ''),
  response_status smallint not null check (response_status in (200, 201)),
  response_body jsonb not null check (jsonb_typeof(response_body) = 'object'),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  primary key (household_id, member_id, retry_key),
  foreign key (household_id, member_id) references aangan.memberships (household_id, active_id),
  check (expires_at = created_at + interval '24 hours')
);

create index receipt_expiry on aangan.write_receipts (expires_at);
