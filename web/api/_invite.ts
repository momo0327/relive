// Shared by the invite page and its preview image (files starting with _ are not routes).

export type InviteEvent = { name: string; starts_at: string; unlocks_at: string };

const SHORT_CODE = /^[A-HJ-NP-Z2-9]{8}$/;

/** "vqqt-wgc4" → "VQQTWGC4", or null when it isn't a short code. */
export function canonicalCode(raw: string | null): string | null {
  const code = (raw ?? '').replace(/[\s-]/g, '').toUpperCase();
  return SHORT_CODE.test(code) ? code : null;
}

export function formatCode(code: string): string {
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

/**
 * The event's name and dates for a live invite (invite_web_preview: public,
 * rate limited, nothing else about the event). Null when unknown or on error.
 */
export async function lookupInvite(code: string): Promise<InviteEvent | null> {
  const api = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!api || !key) return null;
  try {
    const res = await fetch(`${api}/rest/v1/rpc/invite_web_preview`, {
      method: 'POST',
      headers: { apikey: key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_code: code }),
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return null;
    const event = (await res.json()) as InviteEvent | null;
    return event && typeof event.name === 'string' ? event : null;
  } catch {
    return null;
  }
}
