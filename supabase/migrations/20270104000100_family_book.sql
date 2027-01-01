-- Long-form, household-only pages. No public links or durable drafts.
create table aangan.book_pages (
 household_id uuid not null references aangan.households on delete cascade,
 id uuid not null,
 author uuid not null,
 revision integer not null default 1 check (revision>0),
 kind text not null check(kind in ('story','recipe')),
 language text not null check(language in ('en','hi','mr','bn')),
 title text not null check(title ~ '[^[:space:]]' and char_length(title)<=90),
 body text not null check(body ~ '[^[:space:]]' and char_length(body)<=4000),
 ingredients text not null check(char_length(ingredients)<=1200),
 aside text not null check(char_length(aside)<=260),
 updated_at timestamptz not null default now(),
 primary key(household_id,id),
 foreign key(household_id,author) references aangan.memberships(household_id,id),
 check(case when kind='story' then ingredients='' else ingredients ~ '[^[:space:]]' end)
);
create index pages_by_author on aangan.book_pages(household_id,author);
alter table aangan.book_pages enable row level security;
revoke all on aangan.book_pages from public,anon,authenticated;

create function aangan.remove_book_pages() returns trigger language plpgsql security definer set search_path='' as $$
begin
 delete from aangan.book_pages where household_id=new.household_id and author=new.id;
 return new;
end $$;
revoke all on function aangan.remove_book_pages() from public,anon,authenticated;
create trigger clear_book after update of left_at on aangan.memberships
 for each row when (old.left_at is null and new.left_at is not null) execute function aangan.remove_book_pages();

create function aangan.book(h uuid,op text,data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 who uuid;
 target uuid := (data->>'id')::uuid;
 v integer := (data->>'version')::integer;
 result jsonb;
begin
 select id into who from aangan.memberships where household_id=h and user_id=auth.uid() and left_at is null for no key update;
 if not found then raise sqlstate 'PT404' using message='not_found'; end if;
 if op='list' then
  select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'version',p.revision,'kind',p.kind,
   'language',p.language,'title',p.title,'by',m.display_name,'own',p.author=who,'at',p.updated_at)
   order by p.updated_at desc,p.id),'[]'::jsonb) into result
   from aangan.book_pages p join aangan.memberships m on m.household_id=p.household_id and m.id=p.author
   where p.household_id=h;
  return result;
 end if;
 if target is null then raise sqlstate 'PT400' using message='invalid_page'; end if;
 if op='open' then
  select jsonb_build_object('id',p.id,'version',p.revision,'kind',p.kind,'language',p.language,
    'title',p.title,'by',m.display_name,'own',p.author=who,'at',p.updated_at,
    'body',p.body,'ingredients',p.ingredients,'aside',p.aside) into result
   from aangan.book_pages p join aangan.memberships m on m.household_id=p.household_id and m.id=p.author
   where p.household_id=h and p.id=target;
  if not found then raise sqlstate 'PT404' using message='not_found'; end if;
  return result;
 end if;
 if data->'confirm' is distinct from 'true'::jsonb or v is null then raise sqlstate 'PT400' using message='confirmation_required'; end if;
 if op='delete' then
  delete from aangan.book_pages where household_id=h and author=who and id=target and revision=v;
  if not found then raise sqlstate 'PT409' using message='changed'; end if;
 elsif op='save' then
  if octet_length(data::text)>40000 or exists(select from unnest(array['title','kind','language','ingredients','aside','body']) k where jsonb_typeof(data->k) is distinct from 'string') then
    raise sqlstate 'PT400' using message='invalid_page';
  end if;
  if v=0 then
   perform 1 from aangan.households where id=h for no key update;
   if (select count(*) from aangan.book_pages where household_id=h)>=100 then raise sqlstate 'PT409' using message='book_full'; end if;
   insert into aangan.book_pages(household_id,id,author,kind,language,title,body,ingredients,aside)
    values(h,target,who,data->>'kind',data->>'language',btrim(data->>'title'),data->>'body',data->>'ingredients',data->>'aside');
  else
   update aangan.book_pages set title=btrim(data->>'title'),body=data->>'body',language=data->>'language',
    ingredients=data->>'ingredients',aside=data->>'aside',updated_at=now(),revision=revision+1
    where household_id=h and author=who and id=target and revision=v and kind=data->>'kind';
   if not found then raise sqlstate 'PT409' using message='changed'; end if;
  end if;
 else raise sqlstate 'PT400' using message='invalid_operation'; end if;
 return '{"ok":true}'::jsonb;
end $$;
create function public.aangan_book(h uuid,op text,data jsonb) returns jsonb
language sql security invoker set search_path='' as $$ select aangan.book(h,op,data); $$;
revoke all on function aangan.book(uuid,text,jsonb),public.aangan_book(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function aangan.book(uuid,text,jsonb),public.aangan_book(uuid,text,jsonb) to authenticated;
