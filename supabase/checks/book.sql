-- Disposable households and their isolated restore only.
begin;
do $$ begin
 if has_table_privilege('authenticated','aangan.book_pages','select') or
    has_function_privilege('anon','public.aangan_book(uuid,text,jsonb)','execute') then raise exception 'Unexpected grant'; end if;
 perform set_config('test.parent',(select user_id::text from aangan.memberships where display_name='Ma'),true);
 perform set_config('test.helper',(select user_id::text from aangan.memberships where display_name='Anaya'),true);
end $$;
set local role authenticated;
do $$
declare
 h uuid:='10000000-0000-4000-8000-000000000001';
 other uuid:='10000000-0000-4000-8000-000000000002';
 draft jsonb:=jsonb_build_object('id',gen_random_uuid(),'version',0,'confirm',true,'kind','recipe','language','mr','title','पोहे','ingredients','पोहे','body',repeat('क',4000),'aside','');
 idx jsonb;
begin
 perform set_config('request.jwt.claim.sub',current_setting('test.parent'),true);
 begin perform public.aangan_book(h,'save',draft-'confirm'); raise exception 'No consent'; exception when sqlstate 'PT400' then null; end;
 begin perform public.aangan_book(h,'save',draft||'{"ingredients":"  "}'); raise exception 'Blank ingredients'; exception when check_violation then null; end;
 begin perform public.aangan_book(h,'save',draft||jsonb_build_object('body',repeat('x',4001))); raise exception 'Oversize'; exception when check_violation then null; end;
 perform public.aangan_book(h,'save',draft);
 draft:=draft||'{"version":1}';
 perform set_config('request.jwt.claim.sub',current_setting('test.helper'),true);
 idx:=public.aangan_book(h,'list','{}');
 if jsonb_array_length(idx)<>1 or (idx->0) ? 'body' or (idx->0->>'own')::boolean then raise exception 'Index leaked body or ownership'; end if;
 if public.aangan_book(h,'open',draft)->>'body' is distinct from draft->>'body' then raise exception 'Body changed'; end if;
 begin perform public.aangan_book(other,'open',draft); raise exception 'Wrong household'; exception when sqlstate 'PT404' then null; end;
 begin perform public.aangan_book(h,'save',draft); raise exception 'Not author'; exception when sqlstate 'PT409' then null; end;
 begin perform public.aangan_book(h,'delete',draft); raise exception 'Not author'; exception when sqlstate 'PT409' then null; end;
 perform set_config('request.jwt.claim.sub',current_setting('test.parent'),true);
 perform public.aangan_book(h,'save',draft||'{"aside":"घरची आठवण"}');
 begin perform public.aangan_book(h,'save',draft); raise exception 'Overwrote revision'; exception when sqlstate 'PT409' then null; end;
 perform public.aangan_book(h,'delete',draft||'{"version":2}');
 begin perform public.aangan_book(h,'open',draft); raise exception 'Surviving page'; exception when sqlstate 'PT404' then null; end;
end $$;
rollback;
