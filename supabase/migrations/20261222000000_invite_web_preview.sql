-- The invite page on the website (getreliveapp.com/W3MS6BTQ) shows the
-- event's name before anyone has the app or an account.
--
-- invite_web_preview is callable without signing in, so it gives away as
-- little as possible: only short codes, only the name and dates of a live
-- event (no cover, members or organizer), and 20 failed lookups per visitor
-- per hour. Visitors are told apart by the IP address the Supabase gateway
-- reports, stored only as a hash and kept for a day.

create table public.invite_web_attempts (
  id bigint generated always as identity primary key,
  client_hash bytea not null,
  succeeded boolean not null,
  attempted_at timestamptz not null default now()
);
create index invite_web_attempts_client_time_idx on public.invite_web_attempts (client_hash, attempted_at desc);
-- Only the function below reads or writes it.
alter table public.invite_web_attempts enable row level security;
revoke all on public.invite_web_attempts from anon, authenticated;

create or replace function public.invite_web_preview(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_headers jsonb := coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}'::jsonb);
  v_client bytea := extensions.digest(
    coalesce(v_headers->>'cf-connecting-ip', nullif(split_part(v_headers->>'x-forwarded-for', ',', 1), ''), 'unknown'),
    'sha256');
  v_code text := public.invite_code_canonical(p_code);
  v_result jsonb;
begin
  delete from public.invite_web_attempts where attempted_at < now() - interval '1 day';
  if (select count(*) from public.invite_web_attempts
      where client_hash = v_client and not succeeded and attempted_at > now() - interval '1 hour') >= 20 then
    raise exception 'rate_limited' using errcode = '54000';
  end if;

  if v_code ~ '^[A-HJ-NP-Z2-9]{8}$' then
    select jsonb_build_object('name', t.name, 'starts_at', t.starts_at, 'unlocks_at', t.unlocks_at)
    into v_result
    from public.trip_invites i
    join public.trips t on t.id = i.trip_id
    where i.token_hash = extensions.digest(v_code, 'sha256')
      and i.revoked_at is null
      and i.expires_at > now()
      and t.unlocks_at > now();
  end if;

  insert into public.invite_web_attempts (client_hash, succeeded) values (v_client, v_result is not null);
  return v_result;
end $$;

revoke all on function public.invite_web_preview(text) from public;
grant execute on function public.invite_web_preview(text) to anon, authenticated;
