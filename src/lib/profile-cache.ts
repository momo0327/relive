import type { Backend } from './backend';
import type { Profile } from './types';

/**
 * The signed-in user's profile, kept in memory so Settings shows the name and
 * photo at once instead of waiting for two requests (profile, then a signed
 * photo link) every time it opens. Keyed by user, so a different account
 * never sees the previous one's profile.
 */
let cached: { userId: string; profile: Profile } | null = null;

export function cachedProfile(userId: string | null | undefined): Profile | null {
  return userId && cached?.userId === userId ? cached.profile : null;
}

/** Fetches the profile and remembers it. */
export async function loadProfile(backend: Backend, userId: string | null | undefined): Promise<Profile> {
  const profile = await backend.getProfile();
  if (userId) cached = { userId, profile };
  return profile;
}
