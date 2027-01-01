-- Disposable PostgreSQL recovery database only. Do not use on hosted data.
begin;
set local statement_timeout = '15s';
insert into aangan.check_ins(household_id,actor_id,kind,note,created_at)
select m.household_id,m.id,'note','Fictional entry '||n,now()-n*interval '1 hour'
from aangan.memberships m cross join generate_series(1,10000) as n
where m.display_name='Ma' and m.household_id='10000000-0000-4000-8000-000000000001';
analyze aangan.check_ins;

do $$ declare
  h constant uuid := '10000000-0000-4000-8000-000000000001';
  who uuid;
  cursor_id uuid;
begin
  select user_id into strict who from aangan.memberships where household_id=h and display_name='Ma';
  select id into strict cursor_id from aangan.check_ins where household_id=h and note='Fictional entry 9000';
  perform set_config('request.jwt.claim.sub',who::text,true);
  perform set_config('test.history_cursor',cursor_id::text,true);
end $$;
set local role authenticated;
do $$ declare
  h constant uuid := '10000000-0000-4000-8000-000000000001';
  cursor_data jsonb := jsonb_build_object('id',current_setting('test.history_cursor'));
  started timestamptz := clock_timestamp();
  page jsonb;
begin
  for i in 1..100 loop
    page:=public.aangan_privacy(h,'review',cursor_data);
    if jsonb_array_length(page->'items') is distinct from 10
      or page#>>'{items,0,note}' is distinct from 'Fictional entry 9001'
      or page#>>'{items,9,note}' is distinct from 'Fictional entry 9010'
      or page->>'more' is distinct from 'true'
      then raise exception 'Unexpected deep history page'; end if;
  end loop;
  raise notice '100 deep history reads with 10000 fictional notes took % ms',
    round(extract(epoch from clock_timestamp()-started)*1000,2);
end $$;
rollback;
