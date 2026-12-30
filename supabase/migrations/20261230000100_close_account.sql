-- Never delete a household as a side effect of closing an account.
create function aangan.close_account(confirmation text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  who uuid := auth.uid();
  signed_at timestamptz;
begin
  if who is null or confirmation is distinct from 'DELETE' then
    raise insufficient_privilege;
  end if;
  perform 1 from auth.users where id=who for update;
  if not found then raise insufficient_privilege; end if;
  select s.created_at into signed_at from auth.sessions s
    where s.user_id=who and s.id=(auth.jwt()->>'session_id')::uuid;
  if exists(select 1 from auth.mfa_factors f where f.user_id=who and f.status='verified')
    and coalesce(auth.jwt()->>'aal','') <> 'aal2' then raise insufficient_privilege; end if;
  if signed_at is null or signed_at < now() - interval '10 minutes' then
    raise sqlstate 'PT403' using message = 'recent_login_required';
  end if;
  if exists (select 1 from aangan.memberships where user_id=who and left_at is null) then
    raise sqlstate 'PT409' using message = 'leave_households_first';
  end if;
  delete from aangan.invitations where recipient_user_id=who;
  update aangan.memberships set display_name='Former member', user_id=gen_random_uuid()
    where user_id=who and left_at is not null;
  delete from auth.users where id=who;
  return jsonb_build_object('closed', true);
end $$;

create function public.aangan_close_account(confirmation text) returns jsonb
language sql security invoker set search_path = '' as $$
  select aangan.close_account(confirmation);
$$;
revoke all on function aangan.close_account(text), public.aangan_close_account(text) from public, anon;
grant execute on function aangan.close_account(text), public.aangan_close_account(text) to authenticated;

-- A parent can administer the family while keeping the parent dashboard.
create function aangan.start_home(title text, label text, kind text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  account uuid := auth.uid();
  h uuid := gen_random_uuid();
  actor uuid := gen_random_uuid();
begin
  if account is null or kind not in ('helper','parent') or kind is null
    then raise insufficient_privilege; end if;
  perform 1 from auth.users where id=account for key share;
  if not found then raise insufficient_privilege; end if;
  insert into aangan.households(id,name,admin_id) values(h,btrim(title),actor);
  insert into aangan.memberships(household_id,id,user_id,display_name,role)
    values(h,actor,account,btrim(label),kind);
  return aangan.snapshot(h,false);
end $$;
create function public.aangan_start_home(title text, label text, kind text) returns jsonb
language sql security invoker set search_path = '' as $$
  select aangan.start_home(title,label,kind);
$$;
revoke all on function aangan.start_home(text,text,text), public.aangan_start_home(text,text,text) from public,anon;
grant execute on function aangan.start_home(text,text,text), public.aangan_start_home(text,text,text) to authenticated;
