-- Disposable fixtures only. Run the same checks on restored data.
begin;
do $$ begin
 if has_function_privilege('anon','public.aangan_days(uuid,text,jsonb)','execute')
 or has_table_privilege('authenticated','aangan.day_cards','select')
 or has_table_privilege('authenticated','aangan.day_ticks','insert') then raise exception 'Unexpected access'; end if;
 perform set_config('test.ma',(select user_id::text from aangan.memberships where display_name='Ma'),true);
 perform set_config('test.child',(select user_id::text from aangan.memberships where display_name='Anaya'),true);
end $$;
set local role authenticated;
do $$
declare
 h uuid:='10000000-0000-4000-8000-000000000001';
 d date:=(now() at time zone 'Asia/Kolkata')::date;
 card jsonb:=jsonb_build_object('id',gen_random_uuid(),'date',d,'kind','weekly','time','17:30','title','Chai','confirm',true);
 pic jsonb:=jsonb_build_object('id',gen_random_uuid(),'date',d,'kind','photo','title','Fictional','mime','image/jpeg',
    'bytes',encode(decode('ffd8ff'||repeat('00',25)||'ffd9','hex'),'base64'),'confirm',true);
 result jsonb;
begin
 perform set_config('request.jwt.claim.sub',current_setting('test.ma'),true);
 begin perform public.aangan_days(h,'add',pic-'confirm'); raise exception 'No consent'; exception when sqlstate 'PT400' then null; end;
 begin perform public.aangan_days(h,'add',pic||'{"mime":"text/html"}'); raise exception 'Bad MIME'; exception when check_violation then null; end;
 perform public.aangan_days(h,'add',card);
 perform public.aangan_days(h,'add',pic);
 perform set_config('request.jwt.claim.sub',current_setting('test.child'),true);
 if public.aangan_days(h,'open',pic)->>'bytes' is distinct from pic->>'bytes' then raise exception 'Media mismatch'; end if;
 perform public.aangan_days(h,'tick',card||'{"done":true}');
 result:=public.aangan_days(h,'list',card);
 if jsonb_array_length(result)<>2 or result::text like '%bytes%' or not result @> '[{"done":"Anaya"}]' then raise exception 'Invalid metadata'; end if;
 if public.aangan_days(h,'list',jsonb_build_object('date',d+7)) @> '[{"done":"Anaya"}]' then raise exception 'Shared ticks across dates'; end if;
 begin perform public.aangan_days(h,'delete',pic); raise exception 'Wrong author'; exception when sqlstate 'PT404' then null; end;
 begin perform public.aangan_days('10000000-0000-4000-8000-000000000002','open',pic); raise exception 'Cross-household'; exception when sqlstate 'PT404' then null; end;
 perform set_config('request.jwt.claim.sub',current_setting('test.ma'),true);
 begin perform public.aangan_days(h,'tick',card||'{"done":false}'); raise exception 'Wrong actor'; exception when sqlstate 'PT409' then null; end;
 perform public.aangan_days(h,'delete',pic);
 begin perform public.aangan_days(h,'open',pic); raise exception 'Surviving file'; exception when sqlstate 'PT404' then null; end;
end $$;
rollback;
