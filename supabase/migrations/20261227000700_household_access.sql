create function aangan.manage(h uuid, op text, data jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  account uuid := auth.uid();
  actor uuid;
  admin uuid;
  target uuid;
  successor uuid;
  inv aangan.invitations%rowtype;
  label text := btrim(data->>'display');
  title text;
  inst timestamptz;
begin
  if account is null then raise insufficient_privilege; end if;
  if op in ('create','accept') and (label is null or char_length(label)>60 or label !~ '[^[:space:]]')
    then raise sqlstate 'PT400' using message='invalid_name'; end if;
  if op='create' then
    h := gen_random_uuid();
    actor := gen_random_uuid();
    insert into aangan.households (id,name,admin_id) values (h,btrim(data->>'name'),actor);
    insert into aangan.memberships (household_id,id,user_id,display_name,role)
      values (h,actor,account,label,'helper');
    return aangan.snapshot(h,false);
  end if;

  if op in ('review','accept','decline') then
    select household_id into h from aangan.invitations
      where id=(data->>'invitation')::uuid and recipient_user_id=account and status='pending';
  end if;
  select admin_id,name into admin,title from aangan.households where id=h for update;
  if not found then raise sqlstate 'PT404' using message='not_found'; end if;
  inst := clock_timestamp();
  actor := aangan.current_member(h);
  if op in ('review','accept','decline') then
    select * into inv from aangan.invitations where id=(data->>'invitation')::uuid
      and household_id=h and recipient_user_id=account and status='pending' for update;
    if not found then raise sqlstate 'PT404' using message='not_found'; end if;
    if inv.expires_at<=inst then raise sqlstate 'PT410' using message='invite_expired'; end if;
    if op='review' then
      return jsonb_build_object('name',title,'role',inv.role,'expires',floor(extract(epoch from inv.expires_at)*1000),
        'admin',(select display_name from aangan.memberships where household_id=h and id=admin));
    elsif op='decline' then
      update aangan.invitations set status='declined',closed_at=inst where id=inv.id;
      return '{"declined":true}';
    end if;
    if data->'consent' is distinct from 'true'::jsonb then
      raise sqlstate 'PT400' using message='consent_required';
    end if;
    if actor is not null then raise sqlstate 'PT409' using message='already_joined'; end if;
    insert into aangan.memberships(household_id,user_id,display_name,role)
      values (h,account,label,inv.role);
    update aangan.invitations set status='accepted',closed_at=inst,consented_at=inst where id=inv.id;
    return aangan.snapshot(h,false);
  end if;

  if actor is null then raise sqlstate 'PT404' using message='not_found'; end if;
  if actor<>admin and op is distinct from 'leave' then raise insufficient_privilege; end if;
  if op='delete' then
    if data->>'confirm' is distinct from title then raise sqlstate 'PT400' using message='confirm_name'; end if;
    delete from aangan.households where id=h;
    return jsonb_build_object('deleted',h);
  elsif op='invitations' then
    return (select coalesce(jsonb_agg(jsonb_build_object('id',id,'recipient',recipient_user_id,
      'link','/join/#'||id,'role',role,'expires',floor(extract(epoch from expires_at)*1000))),'[]'::jsonb)
      from aangan.invitations where household_id=h and status='pending' and expires_at>inst);
  elsif op='invite' then
    target := (data->>'recipient')::uuid;
    if exists (select from aangan.memberships where household_id=h and user_id=target and left_at is null)
      then raise sqlstate 'PT409' using message='already_joined'; end if;
    update aangan.invitations set status='revoked',closed_at=inst
      where household_id=h and recipient_user_id=target and status='pending';
    insert into aangan.invitations(household_id,invited_by,recipient_user_id,role,created_at,expires_at)
      values (h,actor,target,data->>'role',inst,inst+interval '24 hours') returning * into inv;
    return jsonb_build_object('id',inv.id,'link','/join/#'||inv.id,'role',inv.role,
      'recipient',target,'expires',floor(extract(epoch from inv.expires_at)*1000));
  elsif op='revoke' then
    delete from aangan.invitations where id=(data->>'invitation')::uuid and household_id=h and status='pending';
    if not found then raise sqlstate 'PT404' using message='not_found'; end if;
    return jsonb_build_object('revoked',data->>'invitation');
  elsif op in ('leave','remove') then
    target := case when op='leave' then actor else (data->>'member')::uuid end;
    perform from aangan.memberships where household_id=h and id=target and left_at is null for update;
    if not found then raise sqlstate 'PT404' using message='not_found'; end if;
    if target=admin then
      if op='remove' then raise sqlstate 'PT409' using message='use_leave'; end if;
      if not exists(select from aangan.memberships where household_id=h and left_at is null and id<>actor) then
        delete from aangan.households where id=h;
        return jsonb_build_object('left',h);
      end if;
      successor := (data->>'successor')::uuid;
      if not exists(select from aangan.memberships where household_id=h and left_at is null
          and id<>actor and id=successor) then raise sqlstate 'PT400' using message='invalid_successor'; end if;
      update aangan.invitations set status='revoked',closed_at=inst where household_id=h and status='pending';
      update aangan.households set admin_id=successor where id=h;
    end if;
    perform from aangan.tasks where household_id=h and status='open' order by id for update;
    inst := clock_timestamp();
    with closed as (
      update aangan.transfers f set status='cancelled',closed_at=inst
        where f.household_id=h and f.status='pending' and
          (target in (f.sender_id,f.recipient_id) or exists (
             select from aangan.tasks t where t.household_id=h and t.id=f.task_id and t.requested_by=target))
      returning task_id
    )
    update aangan.tasks set version=version+1,
      owner_id=case when owner_id=target then null else owner_id end,
      status=case when requested_by=target then 'cancelled' else status end
      where household_id=h and status='open' and
        (target in (owner_id,requested_by) or id in (select task_id from closed));
    delete from aangan.write_receipts where household_id=h and member_id=target;
    update aangan.memberships set left_at=inst where household_id=h and id=target;
    return case when op='leave' then jsonb_build_object('left',h) else jsonb_build_object('removed',target) end;
  end if;
  raise sqlstate 'PT400' using message='invalid_operation';
end $$;

create function public.aangan_manage(h uuid, op text, data jsonb) returns jsonb
language sql security invoker set search_path = '' as $$
  select aangan.manage(h,op,data);
$$;
revoke all on function aangan.manage(uuid,text,jsonb),public.aangan_manage(uuid,text,jsonb)
  from public,anon,authenticated;
grant execute on function aangan.manage(uuid,text,jsonb),public.aangan_manage(uuid,text,jsonb)
  to authenticated;
