-- auth.users and auth.uid() belong to Supabase. Only reference the primary key.
alter table aangan.memberships add foreign key (user_id) references auth.users (id);
alter table aangan.invitations add foreign key (recipient_user_id) references auth.users (id);
create index membership_accounts on aangan.memberships (user_id);
create index invited_accounts on aangan.invitations (recipient_user_id);

revoke all on schema aangan from public, anon, authenticated;
revoke all on all tables in schema aangan from public, anon, authenticated;
grant usage on schema aangan to authenticated;

-- Avoid recursive membership policies. Only the caller's current membership can be returned.
create function aangan.current_member(home uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select m.id from aangan.memberships m
  where m.household_id = home and m.user_id = (select auth.uid()) and m.left_at is null;
$$;
revoke all on function aangan.current_member(uuid) from public, anon, authenticated;
grant execute on function aangan.current_member(uuid) to authenticated;

alter table aangan.households enable row level security;
alter table aangan.memberships enable row level security;
alter table aangan.invitations enable row level security;
alter table aangan.tasks enable row level security;
alter table aangan.transfers enable row level security;
alter table aangan.check_ins enable row level security;
alter table aangan.reactions enable row level security;
alter table aangan.events enable row level security;
alter table aangan.event_reads enable row level security;
-- Receipts have no client policy or grant. They can contain private request bodies.
alter table aangan.write_receipts enable row level security;

grant select on aangan.households, aangan.tasks, aangan.transfers, aangan.check_ins,
  aangan.reactions, aangan.events, aangan.event_reads, aangan.invitations to authenticated;
grant select (household_id, id, display_name, role, joined_at, left_at)
  on aangan.memberships to authenticated;

create policy family on aangan.households for select to authenticated
  using (aangan.current_member(id) is not null);
create policy roster on aangan.memberships for select to authenticated
  using (left_at is null and aangan.current_member(household_id) is not null);
create policy administrator on aangan.invitations for select to authenticated
  using (exists (select from aangan.households h
    where h.id = household_id and h.admin_id = aangan.current_member(h.id)));
create policy plan on aangan.tasks for select to authenticated
  using (status <> 'cancelled' and aangan.current_member(household_id) is not null);
create policy handoffs on aangan.transfers for select to authenticated
  using (aangan.current_member(household_id) is not null);
create policy journal on aangan.check_ins for select to authenticated
  using (aangan.current_member(household_id) is not null);
create policy love on aangan.reactions for select to authenticated
  using (aangan.current_member(household_id) is not null);
create policy inbox on aangan.events for select to authenticated
  using (aangan.current_member(household_id) is not null);
create policy own_reads on aangan.event_reads for select to authenticated
  using (member_id = aangan.current_member(household_id));

-- This exposed function runs as the caller. All reads remain subject to RLS.
create function public.aangan_plans() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', h.id, 'name', h.name, 'viewer', aangan.current_member(h.id),
    'members', (select jsonb_agg(jsonb_build_object(
        'id', m.id, 'name', m.display_name, 'role', m.role) order by m.display_name, m.id)
      from aangan.memberships m where m.household_id = h.id),
    'tasks', coalesce((select jsonb_agg(jsonb_build_object(
        'id', t.id, 'title', t.title, 'version', t.version, 'owner', t.owner_id,
        'status', t.status, 'scheduledAt', t.scheduled_at, 'call', t.requested_by is not null,
        'offer', case when f.id is not null then jsonb_build_object(
          'id', f.id, 'to', f.recipient_id, 'expires', f.expires_at) end
      ) order by t.scheduled_at, t.id)
      from aangan.tasks t left join aangan.transfers f
        on f.household_id = t.household_id and f.task_id = t.id and f.status = 'pending'
        and f.expires_at > now()
      where t.household_id = h.id), '[]'::jsonb)
  ) order by h.name, h.id), '[]'::jsonb) from aangan.households h;
$$;
revoke all on function public.aangan_plans() from public, anon, authenticated;
grant execute on function public.aangan_plans() to authenticated;
