-- Short invite codes: new invites are 8 characters (shown as W3MS-6BTQ) that
-- people can read out or type, instead of 32-character tokens.
--
-- Alphabet: 32 symbols without 0/O and 1/I, so a code read aloud can't be
-- mistyped. 8 symbols = 40 bits. Guessing stays impractical: only hashes are
-- stored, at most 20 live codes per trip, codes expire at the reveal, and
-- resolve_invite allows 10 failed attempts per user per hour.
--
-- Codes are stored as the sha256 of the canonical form (uppercase, no dash),
-- so "w3ms 6btq", "W3MS-6BTQ" and "W3MS6BTQ" all resolve. Existing 32-character
-- links keep working unchanged.

create or replace function public.invite_code_canonical(p_code text) returns text
language sql immutable set search_path = '' as $$
  select upper(regexp_replace(coalesce(p_code, ''), '[\s-]', '', 'g'))
$$;

create or replace function public.create_invite(p_trip uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := public.require_uid();
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_bytes bytea;
  v_code text;
  v_unlocks timestamptz;
begin
  if not public.is_trip_member(p_trip) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  select unlocks_at into v_unlocks from public.trips where id = p_trip;
  if v_unlocks <= now() then
    raise exception 'trip_revealed' using errcode = '22023';
  end if;

  -- Keep at most 20 live links per trip; the oldest are revoked first.
  update public.trip_invites set revoked_at = now()
  where id in (
    select id from public.trip_invites
    where trip_id = p_trip and revoked_at is null and expires_at > now()
    order by created_at desc offset 19
  );

  -- 256 is a multiple of 32, so byte % 32 picks each symbol uniformly.
  -- token_hash is unique; on the (very unlikely) collision, draw again.
  loop
    v_bytes := extensions.gen_random_bytes(8);
    v_code := '';
    for i in 0..7 loop
      v_code := v_code || substr(v_alphabet, (get_byte(v_bytes, i) % 32) + 1, 1);
    end loop;
    begin
      insert into public.trip_invites (trip_id, token_hash, created_by, expires_at)
      values (p_trip, extensions.digest(v_code, 'sha256'), v_uid, v_unlocks);
      exit;
    exception when unique_violation then
      -- try another code
    end;
  end loop;
  return v_code;
end $$;

-- Same as before, plus short codes (in any case, with or without the dash).
create or replace function public.resolve_invite(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := public.require_uid();
  v_trip uuid;
  v_key text;
begin
  if (select count(*) from public.invite_attempts
      where user_id = v_uid and not succeeded and attempted_at > now() - interval '1 hour') >= 10 then
    raise exception 'rate_limited' using errcode = '54000';
  end if;

  if p_token ~ '^[A-Za-z0-9_-]{32}$' then
    v_key := p_token;
  else
    v_key := public.invite_code_canonical(p_token);
    if v_key !~ '^[A-HJ-NP-Z2-9]{8}$' then
      v_key := null;
    end if;
  end if;

  if v_key is not null then
    select i.trip_id into v_trip
    from public.trip_invites i
    join public.trips t on t.id = i.trip_id
    where i.token_hash = extensions.digest(v_key, 'sha256')
      and i.revoked_at is null
      and i.expires_at > now()
      and t.unlocks_at > now();
  end if;

  insert into public.invite_attempts (user_id, succeeded) values (v_uid, v_trip is not null);
  return v_trip;
end $$;

-- Internal helpers stay callable only through the functions above.
revoke all on function public.invite_code_canonical(text) from public, anon, authenticated;
