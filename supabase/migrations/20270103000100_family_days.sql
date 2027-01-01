-- Calendar rules and short, bounded media. No public file paths or signed links.
create table aangan.day_cards (
 household_id uuid not null references aangan.households on delete cascade,
 id uuid not null,
 author uuid not null,
 made_at timestamptz not null default now(),
 title text not null check (title ~ '[^[:space:]]' and char_length(title) <= 110),
 kind text not null check(kind in ('once','daily','weekly','photo','voice')),
 starts date not null check (starts between date '1900-01-01' and date '2199-12-31'),
 at_time text,
 mime text,
 payload bytea,
 primary key(household_id,id),
 foreign key(household_id,author) references aangan.memberships(household_id,id),
 check (case when kind in ('photo','voice') then
  at_time is null and payload is not null and octet_length(payload) between 16 and 196608 and mime is not null and
  case when kind='photo' then mime='image/jpeg' and substring(payload,1,3)=decode('ffd8ff','hex') and substring(payload,octet_length(payload)-1,2)=decode('ffd9','hex')
       when mime='audio/webm' then substring(payload,1,4)=decode('1a45dfa3','hex')
       when mime='audio/ogg' then substring(payload,1,4)=decode('4f676753','hex')
       when mime='audio/mp4' then substring(payload,5,4)=decode('66747970','hex')
       else false end
  else payload is null and mime is null and at_time is not null and at_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' end)
);
create index day_author on aangan.day_cards(household_id,author);
create table aangan.day_ticks (
 household_id uuid not null,
 card uuid not null,
 occurrence date not null,
 actor uuid not null,
 primary key(household_id,card,occurrence),
 foreign key(household_id,card) references aangan.day_cards on delete cascade,
 foreign key(household_id,actor) references aangan.memberships(household_id,id)
);
create index tick_actor on aangan.day_ticks(household_id,actor);
alter table aangan.day_cards enable row level security;
alter table aangan.day_ticks enable row level security;
revoke all on aangan.day_cards,aangan.day_ticks from public,anon,authenticated;

-- A departing person cannot manage their recordings afterwards.
create function aangan.clear_attachments() returns trigger language plpgsql security definer set search_path='' as $$
begin
 delete from aangan.day_cards where household_id=new.household_id and author=new.id and kind in ('voice','photo');
 return new;
end $$;
revoke all on function aangan.clear_attachments() from public,anon,authenticated;
create trigger clear_attachments after update of left_at on aangan.memberships
 for each row when (old.left_at is null and new.left_at is not null) execute function aangan.clear_attachments();

create function aangan.days(h uuid, op text, data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 who uuid;
 target uuid := (data->>'id')::uuid;
 d date := (data->>'date')::date;
 today date := (now() at time zone 'Asia/Kolkata')::date;
 k text := data->>'kind';
 media boolean := k in ('photo','voice');
 answer jsonb;
begin
 select id into who from aangan.memberships where household_id=h and user_id=auth.uid() and left_at is null for no key update;
 if not found then raise sqlstate 'PT404' using message='not_found'; end if;
 if op='open' then
  select jsonb_build_object('mime',mime,'bytes',replace(encode(payload,'base64'),chr(10),''))
    into answer from aangan.day_cards where household_id=h and id=target and payload is not null;
  if not found then raise sqlstate 'PT404' using message='not_found'; end if;
  return answer;
 elsif op='delete' then
  if data->'confirm' is distinct from 'true'::jsonb then raise sqlstate 'PT400' using message='confirmation_required'; end if;
  delete from aangan.day_cards c where c.household_id=h and c.id=target and
    (c.author=who or (c.payload is null and exists(select from aangan.households where id=h and admin_id=who)));
  if not found then raise sqlstate 'PT404' using message='not_found'; end if;
  return '{"ok":true}'::jsonb;
 end if;
 if d is null or d not between date '1900-01-01' and date '2199-12-31' then raise sqlstate 'PT400' using message='invalid_date'; end if;
 if op='add' then
  if data->'confirm' is distinct from 'true'::jsonb or target is null or media is null
    or (not media and d<today) or (media and d>today) or octet_length(data::text)>270000
    or jsonb_typeof(data->'title') is distinct from 'string' then
    raise sqlstate 'PT400' using message='check_card'; end if;
  -- Serialise quota checks across household members.
  perform 1 from aangan.households where id=h for no key update;
  if (select count(*) from aangan.day_cards where household_id=h and (payload is not null)=media)>=(case when media then 20 else 64 end) then
    raise sqlstate 'PT409' using message='shelf_full'; end if;
  insert into aangan.day_cards(household_id,id,author,title,kind,starts,at_time,mime,payload)
    values(h,target,who,btrim(data->>'title'),k,d,data->>'time',data->>'mime',decode(data->>'bytes','base64'));
  return '{"ok":true}'::jsonb;
 elsif op='tick' then
  if d<>today or not exists(select from aangan.day_cards c where c.household_id=h and c.id=target and c.starts<=d
    and (c.kind='daily' or (c.kind='weekly' and (d-c.starts)%7=0) or (c.kind='once' and c.starts=d))) then
   raise sqlstate 'PT400' using message='not_today'; end if;
  if data->'done'='true'::jsonb then
   insert into aangan.day_ticks values(h,target,d,who);
  elsif data->'done'='false'::jsonb then
   delete from aangan.day_ticks where household_id=h and card=target and occurrence=d and actor=who;
   if not found then raise sqlstate 'PT409' using message='changed'; end if;
  else raise sqlstate 'PT400' using message='invalid_tick'; end if;
  return '{"ok":true}'::jsonb;
 elsif op='list' then
  select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'kind',c.kind,'date',c.starts,'title',c.title,'time',c.at_time,
    'by',m.display_name,'remove',c.author=who or (c.mime is null and home.admin_id=who),
    'done',a.display_name,'undo',coalesce(v.actor=who,false)) order by c.made_at desc,c.id),'[]'::jsonb)
   into answer from aangan.day_cards c
   join aangan.households home on home.id=c.household_id
   join aangan.memberships m on m.household_id=c.household_id and m.id=c.author
   left join aangan.day_ticks v on v.household_id=c.household_id and v.card=c.id and v.occurrence=d
   left join aangan.memberships a on a.household_id=v.household_id and a.id=v.actor
   where c.household_id=h;
  return answer;
 end if;
 raise sqlstate 'PT400' using message='invalid_operation';
end $$;
create function public.aangan_days(h uuid,op text,data jsonb) returns jsonb
language sql security invoker set search_path='' as $$ select aangan.days(h,op,data); $$;
revoke all on function aangan.days(uuid,text,jsonb),public.aangan_days(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function aangan.days(uuid,text,jsonb),public.aangan_days(uuid,text,jsonb) to authenticated;
