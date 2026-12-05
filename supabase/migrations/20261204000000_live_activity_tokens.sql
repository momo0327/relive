-- Reveal countdown Live Activity: 30 minutes before a trip unlocks, the
-- reveal-countdown Edge Function starts a countdown on each member's Lock
-- Screen with an APNs "push-to-start" (iOS 17.2+).
--
-- The app registers each device's push-to-start token for the signed-in user.
-- Tokens are never readable by any app user; only the server (service role)
-- uses them. Signing out unregisters the device; deleting the account cascades.

create table public.live_activity_tokens (
  token text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  updated_at timestamptz not null default now()
);
create index live_activity_tokens_user_idx on public.live_activity_tokens (user_id);
alter table public.live_activity_tokens enable row level security;
revoke all on public.live_activity_tokens from public, anon, authenticated;

-- One countdown per member per trip (and its reveal time), so a cron retry or
-- a second run never starts it twice. Changing the trip's dates allows a new one.
create table public.live_activity_starts (
  trip_id uuid not null references public.trips (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  unlocks_at timestamptz not null,
  sent_at timestamptz not null default now(),
  primary key (trip_id, user_id, unlocks_at)
);
alter table public.live_activity_starts enable row level security;
revoke all on public.live_activity_starts from public, anon, authenticated;

create function public.register_live_activity_token(p_token text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := public.require_uid();
begin
  -- APNs tokens are hex strings.
  if p_token is null or char_length(p_token) not between 32 and 512 or p_token !~ '^[0-9a-fA-F]+$' then
    raise exception 'invalid_token' using errcode = '22023';
  end if;
  -- A device belongs to whoever is signed in on it now.
  insert into public.live_activity_tokens (token, user_id) values (lower(p_token), v_uid)
  on conflict (token) do update set user_id = excluded.user_id, updated_at = now();
  -- Keep a handful of devices per person.
  delete from public.live_activity_tokens
  where user_id = v_uid
    and token not in (
      select token from public.live_activity_tokens where user_id = v_uid order by updated_at desc limit 10
    );
end $$;

create function public.unregister_live_activity_token(p_token text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.live_activity_tokens where token = lower(p_token) and user_id = public.require_uid();
end $$;

revoke execute on function public.register_live_activity_token(text) from public, anon;
revoke execute on function public.unregister_live_activity_token(text) from public, anon;
grant execute on function public.register_live_activity_token(text) to authenticated;
grant execute on function public.unregister_live_activity_token(text) to authenticated;

-- For the Edge Function only: members' devices for trips unlocking in the next
-- 31 minutes (but at least 2 minutes away) that haven't had a countdown yet.
create function public.due_reveal_countdowns()
returns table (trip_id uuid, trip_name text, unlocks_at timestamptz, user_id uuid, token text)
language sql security definer set search_path = '' stable as $$
  select t.id, t.name, t.unlocks_at, m.user_id, k.token
  from public.trips t
  join public.trip_members m on m.trip_id = t.id
  join public.live_activity_tokens k on k.user_id = m.user_id
  where t.unlocks_at > now() + interval '2 minutes'
    and t.unlocks_at <= now() + interval '31 minutes'
    and not exists (
      select 1 from public.live_activity_starts s
      where s.trip_id = t.id and s.user_id = m.user_id and s.unlocks_at = t.unlocks_at
    );
$$;

revoke execute on function public.due_reveal_countdowns() from public, anon, authenticated;
grant execute on function public.due_reveal_countdowns() to service_role;
