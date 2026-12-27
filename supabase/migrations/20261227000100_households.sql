-- Application data lives outside the exposed public schema.
create schema aangan;
revoke all on schema aangan from public;

create table aangan.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name ~ '[^[:space:]]' and char_length(name) <= 60),
  admin_id uuid not null,
  created_at timestamptz not null default now(),
  unique (id, admin_id)
);

-- A new membership on rejoining keeps previous activity and receipts separate.
create table aangan.memberships (
  household_id uuid not null references aangan.households on delete cascade,
  id uuid not null default gen_random_uuid(),
  user_id uuid not null,
  display_name text not null check (display_name ~ '[^[:space:]]' and char_length(display_name) <= 60),
  role text not null check (role in ('parent', 'helper')),
  joined_at timestamptz not null default now(),
  left_at timestamptz check (left_at >= joined_at),
  primary key (household_id, id),

  -- Role keys survive departure for history. Live responsibilities also require active_id.
  helper_id uuid generated always as (case when role = 'helper' then id end) stored,
  parent_id uuid generated always as (case when role = 'parent' then id end) stored,
  active_id uuid generated always as (case when left_at is null then id end) stored,
  unique (household_id, helper_id),
  unique (household_id, parent_id),
  unique (household_id, active_id)
);

create unique index one_active_membership on aangan.memberships (user_id, household_id)
  where left_at is null;

-- Insert a household and its first member in the same transaction.
alter table aangan.households add constraint current_admin
  foreign key (id, admin_id) references aangan.memberships (household_id, active_id)
  deferrable initially deferred;

create table aangan.invitations (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references aangan.households on delete cascade,
  invited_by uuid not null,
  recipient_user_id uuid not null,
  role text not null check (role in ('parent', 'helper')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours'),
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined', 'revoked', 'expired')),
  closed_at timestamptz,
  consented_at timestamptz,
  pending_admin_id uuid generated always as (case when status = 'pending' then invited_by end) stored,
  foreign key (household_id, invited_by) references aangan.memberships (household_id, id),
  foreign key (household_id, pending_admin_id) references aangan.households (id, admin_id),
  check (expires_at = created_at + interval '24 hours'),
  check ((status = 'pending') = (closed_at is null)),
  check (closed_at >= created_at),
  check (status not in ('accepted', 'declined') or closed_at < expires_at),
  check (status <> 'expired' or closed_at >= expires_at),
  check (consented_at is not distinct from (case when status = 'accepted' then closed_at end))
);

create unique index one_pending_invite on aangan.invitations (household_id, recipient_user_id)
  where status = 'pending';
create index invitations_expiry on aangan.invitations (expires_at) where status = 'pending';
