-- Organizers can change a trip's dates until it's revealed. Once memories have
-- unlocked the dates are final (a trip can never be re-sealed). Same limits as
-- create_trip; a trip that already started may keep its original start date.

create function public.set_trip_dates(p_trip uuid, p_starts_at timestamptz, p_unlocks_at timestamptz)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_old_start timestamptz;
  v_old_unlock timestamptz;
begin
  perform public.require_uid();
  if not public.is_trip_owner(p_trip) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select starts_at, unlocks_at into v_old_start, v_old_unlock
  from public.trips where id = p_trip for update;
  if v_old_unlock <= now() then
    raise exception 'already_revealed' using errcode = '22023';
  end if;
  if p_starts_at is null or p_unlocks_at is null
     or p_unlocks_at <= now()
     or p_unlocks_at <= p_starts_at
     or p_starts_at < least(v_old_start, now() - interval '30 days')
     or p_starts_at > now() + interval '2 years'
     or p_unlocks_at > p_starts_at + interval '62 days' then
    raise exception 'invalid_dates' using errcode = '22023';
  end if;
  update public.trips set starts_at = p_starts_at, unlocks_at = p_unlocks_at where id = p_trip;
end $$;

revoke execute on function public.set_trip_dates(uuid, timestamptz, timestamptz) from public, anon;
grant execute on function public.set_trip_dates(uuid, timestamptz, timestamptz) to authenticated;
