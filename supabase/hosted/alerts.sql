-- Hosted Supabase only. Replace the project URL for a different deployment.
-- This placement applies only on first install. Review provider grants separately.
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;
create or replace function aangan.dispatch_alerts() returns void
language plpgsql security definer set search_path='' as $$
declare nonce uuid;
begin
  if exists(select from aangan.push_config where singleton and application_key is not null)
    and not exists(select from aangan.due_devices(now())) then return; end if;
  update aangan.push_config set ticket=gen_random_uuid(), valid_until=now()+interval '50 seconds'
    where singleton and (valid_until is null or valid_until<now()) returning ticket into nonce;
  if nonce is null then return; end if;
  perform net.http_post(
    url:='https://klnkifcanpbpfgirhwcc.supabase.co/functions/v1/aangan-reminders',
    headers:=jsonb_build_object('Content-Type','application/json','x-aangan-ticket',nonce),
    body:='{}'::jsonb, timeout_milliseconds:=25000);
end $$;
revoke all on function aangan.dispatch_alerts() from public,anon,authenticated;
select cron.schedule('aangan-reminders','* * * * *','select aangan.dispatch_alerts()');
select aangan.dispatch_alerts();
