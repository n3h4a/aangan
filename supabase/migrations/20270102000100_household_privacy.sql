-- Keep an author's history pageable even when the family feed has moved on.
create index personal_history on aangan.check_ins(household_id, actor_id, created_at desc, id desc);
create index checkin_call_author on aangan.check_ins(household_id,task_id,actor_id);
create index reads_by_member on aangan.event_reads(household_id,member_id,event_id);
create index events_by_member on aangan.events(household_id,actor_id);
create index invites_by_sender on aangan.invitations(household_id,invited_by);
create index invites_by_admin on aangan.invitations(household_id,pending_admin_id);
create index reactions_by_member on aangan.reactions(household_id,actor_id);
create index tasks_by_call on aangan.tasks(household_id,call_task_id);
create index tasks_by_owner on aangan.tasks(household_id,open_owner_id,scheduled_at);
create index tasks_by_parent on aangan.tasks(household_id,open_parent_id);
create index transfers_by_target on aangan.transfers(household_id,pending_recipient_id);
create index transfers_by_sender on aangan.transfers(household_id,sender_id);
create index transfers_by_task_sender on aangan.transfers(household_id,task_id,pending_sender_id);

-- Never accept an actor, a name or a recipient from the client.
create function aangan.privacy(h uuid, op text, data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  actor uuid;
  target uuid := (data->>'id')::uuid;
  cutoff timestamptz;
  entries jsonb;
begin
  select id into actor from aangan.memberships where household_id=h and user_id=auth.uid()
    and left_at is null for no key update;
  if not found then raise sqlstate 'PT404' using message='not_found'; end if;

  if op='remove' then
    if data->'confirm' is distinct from 'true'::jsonb or target is null then
      raise sqlstate 'PT400' using message='confirmation_required';
    end if;
    delete from aangan.check_ins where household_id=h and actor_id=actor
      and id=target and kind in ('note','okay');
    if not found then raise sqlstate 'PT404' using message='not_found'; end if;
    -- Retain the retry key until expiry so a delayed original write cannot
    -- recreate this note. Neither column may keep a copy of the text.
    update aangan.write_receipts set request_signature='withdrawn',response_body='{"removed":true}'::jsonb
      where household_id=h and member_id=actor and response_body->>'id'=target::text
        and response_body->>'kind' in ('note','okay');
    return '{"removed":true}'::jsonb;
  elsif op='stop' then
    if data->'confirm' is distinct from 'true'::jsonb then
      raise sqlstate 'PT400' using message='confirmation_required';
    end if;
    delete from aangan.devices where household_id=h and member_id=actor;
    return '{"stopped":true}'::jsonb;
  elsif op is distinct from 'review' then
    raise sqlstate 'PT400' using message='invalid_operation';
  end if;

  if target is not null then
    select created_at into cutoff from aangan.check_ins where household_id=h
      and actor_id=actor and id=target and kind in ('note','okay');
    if not found then raise sqlstate 'PT404' using message='not_found'; end if;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'kind',c.kind,
    'at',floor(extract(epoch from c.created_at)*1000),'note',c.note)
    order by c.created_at desc,c.id desc),'[]'::jsonb) into entries from (
      select id,kind,note,created_at from aangan.check_ins where household_id=h and actor_id=actor
        and kind in ('note','okay') and (target is null or (created_at,id)<(cutoff,target))
        order by created_at desc,id desc limit 11
    ) c;
  return jsonb_build_object('items',entries-10,'more',jsonb_array_length(entries)>10,
    'devices',(select count(*) from aangan.devices where household_id=h and member_id=actor));
end $$;
create function public.aangan_privacy(h uuid,op text,data jsonb) returns jsonb
language sql security invoker set search_path='' as $$
  select aangan.privacy(h,op,data);
$$;
revoke all on function aangan.privacy(uuid,text,jsonb), public.aangan_privacy(uuid,text,jsonb)
  from public,anon,authenticated;
grant execute on function aangan.privacy(uuid,text,jsonb), public.aangan_privacy(uuid,text,jsonb)
  to authenticated;

-- On hosted projects this is an event trigger, never a client API.
do $$ begin
  if exists(select from pg_catalog.pg_proc where oid=to_regprocedure('public.rls_auto_enable()')
    and prorettype='event_trigger'::regtype) then
    revoke execute on function public.rls_auto_enable() from public,anon,authenticated;
  end if;
end $$;
