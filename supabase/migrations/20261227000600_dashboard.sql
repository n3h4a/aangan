-- Only public invoker wrappers are exposed. The caller always comes from Auth.
create function aangan.snapshot(h uuid, exporting boolean) returns jsonb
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
      'scheduledAt', t.scheduled_at, 'done', t.status='done', 'status', t.status,
      'call', t.requested_by is not null, 'requestedBy', t.requested_by,
      'transferId', f.id, 'offer', case when f.id is not null then jsonb_build_object(
        'to', f.recipient_id, 'expires', floor(extract(epoch from f.expires_at)*1000)) end
      ) order by t.scheduled_at,t.id),'[]'::jsonb)
      from aangan.tasks t left join aangan.transfers f
        on f.household_id=h and f.task_id=t.id and f.status='pending' and f.expires_at>now()
      where t.household_id=h and (exporting or t.status='open' or
        (t.status='done' and (t.scheduled_at at time zone 'Asia/Kolkata')::date =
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

create function public.aangan_snapshot(h uuid, exporting boolean default false) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select aangan.snapshot(h,exporting);
$$;

create function public.aangan_homes() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name) order by name,id),'[]'::jsonb)
  from aangan.households;
$$;

-- Bound the inbox for both the original task RPC and the new dashboard writes.
create function aangan.trim_events() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from aangan.events where household_id=new.household_id and id in
    (select id from aangan.events where household_id=new.household_id
      order by created_at desc,id desc offset 100);
  return null;
end $$;
revoke all on function aangan.trim_events() from public, anon, authenticated;
create trigger trim_events after insert on aangan.events
  for each row execute function aangan.trim_events();

revoke all on function aangan.snapshot(uuid,boolean), public.aangan_snapshot(uuid,boolean),
  public.aangan_homes() from public, anon, authenticated;
grant execute on function aangan.snapshot(uuid,boolean), public.aangan_snapshot(uuid,boolean),
  public.aangan_homes() to authenticated;
