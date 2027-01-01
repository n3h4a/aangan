-- Only run against the disposable seed or its isolated restore.
begin;
do $$ begin
 if has_function_privilege('anon','public.aangan_privacy(uuid,text,jsonb)','execute')
    or has_function_privilege('anon','aangan.privacy(uuid,text,jsonb)','execute')
    or has_table_privilege('authenticated','aangan.write_receipts','select') then
    raise exception 'Private data grant'; end if;
 perform set_config('request.jwt.claim.sub',(select user_id::text from aangan.memberships where display_name='Ma'),true);
end $$;

set local role authenticated;
do $$
declare
 h uuid:='10000000-0000-4000-8000-000000000001';
 a jsonb; b jsonb;
begin
 for n in 1..12 loop
  perform public.aangan_write(h,'check-in',jsonb_build_object('kind','note','note','Synthetic '||n),'page-'||n);
 end loop;
 a:=public.aangan_privacy(h,'review','{}');
 b:=public.aangan_privacy(h,'review',jsonb_build_object('id',a#>>'{items,9,id}'));
 if jsonb_array_length(a->'items')<>10 or a->>'more'<>'true' or b->>'more'<>'false'
    or jsonb_array_length(b->'items')<2 or (a->'items') @> jsonb_build_array(b#>'{items,0}')
    then raise exception 'Privacy history pagination'; end if;
 begin
  perform public.aangan_privacy('10000000-0000-4000-8000-000000000002','review','{}');
  raise exception 'Cross-family history returned';
 exception when sqlstate 'PT404' then null; end;
end $$;
rollback;
