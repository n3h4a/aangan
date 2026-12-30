-- Notification endpoints are bearer capabilities. Keep them out of snapshots,
-- exports, events and logs. One endpoint follows one membership at a time.
create table aangan.push_config (
  singleton boolean primary key default true check(singleton),
  application_key text, secret_id uuid, ticket uuid, valid_until timestamptz,
  last_run timestamptz
);
insert into aangan.push_config(singleton) values(true);
create table aangan.devices (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  member_id uuid not null,
  endpoint text not null unique check (length(endpoint) between 32 and 1800),
  zone text not null, quiet_start time not null, quiet_end time not null,
  lead integer not null check(lead in (0,5,10,15,30)),
  updates boolean not null,
  since timestamptz not null default now(),
  sent_until timestamptz not null default now(),
  alert_after timestamptz not null default now(),
  foreign key(household_id,member_id) references aangan.memberships(household_id,id) on delete cascade
);
create index devices_by_member on aangan.devices(household_id,member_id);
alter table aangan.push_config enable row level security;
alter table aangan.devices enable row level security;
revoke all on aangan.devices,aangan.push_config from public,anon,authenticated;

create function aangan.drop_alerts() returns trigger language plpgsql security definer set search_path='' as $$
begin
  delete from aangan.devices where household_id=new.household_id and member_id=new.id;
  return new;
end $$;
revoke all on function aangan.drop_alerts() from public,anon,authenticated;
create trigger stop_member_alerts after update of left_at on aangan.memberships
  for each row when (new.left_at is not null) execute function aangan.drop_alerts();

create function aangan.alert_settings(h uuid, op text, data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  viewer uuid;
  endpoint_url text := data->>'endpoint';
  settings aangan.devices%rowtype;
  appkey text;
begin
  select id into viewer from aangan.memberships where household_id=h
    and user_id=auth.uid() and left_at is null for no key update;
  if not found then raise insufficient_privilege; end if;
  select application_key into appkey from aangan.push_config where singleton;
  if op='disable' then
    delete from aangan.devices where household_id=h and member_id=viewer and endpoint=endpoint_url;
  elsif op='enable' then
    if appkey is null then raise sqlstate 'PT503' using message='alerts_unavailable'; end if;
    if length(endpoint_url) not between 32 and 1800 or endpoint_url is null or
       endpoint_url !~ '^https://(fcm[.]googleapis[.]com/(fcm/send|wp)/|updates[.]push[.]services[.]mozilla[.]com/wpush/v[12]/|([a-z0-9-]+[.])?push[.]apple[.]com/|[a-z0-9.-]+[.]notify[.]windows[.]com/)[A-Za-z0-9_:/=-]+$'
       or not exists (select from pg_catalog.pg_timezone_names where name=data->>'zone')
       or coalesce(data->>'start','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
       or coalesce(data->>'end','') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
       or coalesce(data->>'lead','') not in ('0','5','10','15','30')
       or jsonb_typeof(data->'updates') is distinct from 'boolean'
    then raise sqlstate 'PT400' using message='invalid_alert_settings'; end if;
    if (select count(*) from aangan.devices where household_id=h and member_id=viewer and endpoint<>endpoint_url)>=5
      then raise sqlstate 'PT429' using message='device_limit'; end if;
    insert into aangan.devices as d (household_id,member_id,endpoint,zone,quiet_start,quiet_end,lead,updates)
    values (h,viewer,endpoint_url,data->>'zone',(data->>'start')::time,(data->>'end')::time,
            (data->>'lead')::int,(data->>'updates')::boolean)
    on conflict(endpoint) do update set household_id=h,member_id=viewer,zone=excluded.zone,
      quiet_start=excluded.quiet_start,quiet_end=excluded.quiet_end,lead=excluded.lead,updates=excluded.updates,
      since=now(),sent_until=now(),alert_after=now(),id=gen_random_uuid();
  elsif op is distinct from 'status' then raise sqlstate 'PT400' using message='invalid_action';
  end if;
  select * into settings from aangan.devices where household_id=h and member_id=viewer and endpoint=endpoint_url;
  return jsonb_build_object('key',appkey,'enabled',settings.id is not null,
    'zone',settings.zone,'start',to_char(settings.quiet_start,'HH24:MI'),
    'end',to_char(settings.quiet_end,'HH24:MI'),'lead',settings.lead,'updates',settings.updates);
end $$;
create function public.aangan_alert_settings(h uuid,op text,data jsonb) returns jsonb
language sql security invoker set search_path='' as $$
  select aangan.alert_settings(h,op,data);
$$;
revoke all on function public.aangan_alert_settings(uuid,text,jsonb),aangan.alert_settings(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.aangan_alert_settings(uuid,text,jsonb),aangan.alert_settings(uuid,text,jsonb) to authenticated;

-- Read the current plan at dispatch time. A moved, completed or reassigned
-- task cannot leave behind a stale queued reminder.
create function aangan.due_devices(moment timestamptz)
returns table(device uuid) language sql stable security invoker set search_path='' as $$
  select d.id from aangan.devices d join aangan.memberships m
    on m.household_id=d.household_id and m.id=d.member_id and m.left_at is null
  cross join lateral (select (moment at time zone d.zone)::time as wall) z
  where d.alert_after<=moment and not case
    when d.quiet_start<d.quiet_end then z.wall>=d.quiet_start and z.wall<d.quiet_end
    when d.quiet_start>d.quiet_end then z.wall>=d.quiet_start or z.wall<d.quiet_end
    else false end
  and (
    exists(select from aangan.tasks t
      where t.household_id=d.household_id and t.status='open'
        and (t.owner_id=d.member_id or t.requested_by=d.member_id)
        and (t.requested_by is null or t.callback_state in ('confirmed','proposed'))
        and t.scheduled_at>moment-interval '5 minutes'
        and t.scheduled_at-d.lead*interval '1 minute'<=moment
        and t.scheduled_at-d.lead*interval '1 minute'>d.sent_until)
    or (d.updates and exists(select from aangan.events e
      where e.household_id=d.household_id and e.actor_id<>d.member_id
        and e.created_at>greatest(d.sent_until,moment-interval '12 hours') and e.created_at<=moment
        and not exists(select from aangan.event_reads r where r.household_id=d.household_id
          and r.event_id=e.id and r.member_id=d.member_id)))
  )
  order by d.alert_after,d.id limit 30;
$$;
revoke all on function aangan.due_devices(timestamptz) from public,anon,authenticated;
