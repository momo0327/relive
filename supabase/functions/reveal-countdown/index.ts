// Runs every minute (pg_cron). For each trip unlocking in about 30 minutes,
// starts the "RevealCountdown" Live Activity on every member's iPhone with an
// APNs push-to-start (iOS 17.2+), so the countdown appears on the Lock Screen
// and in the Dynamic Island even when Relive is closed.
//
// Secrets (set with `supabase secrets set`, never committed):
//   APNS_KEY      contents of the .p8 key from Apple Developer → Keys (APNs enabled)
//   APNS_KEY_ID   that key's 10-character ID
//   APNS_TEAM_ID  your Apple Developer Team ID
//   If these aren't set, the Sign in with Apple key (APPLE_PRIVATE_KEY,
//   APPLE_KEY_ID, APPLE_TEAM_ID) is used, which works only if that key also
//   has APNs enabled in Apple Developer → Keys.
//   APNS_BUNDLE_ID  optional, defaults to com.momo0327.relive
//   APNS_HOST     optional, defaults to api.push.apple.com (TestFlight and App
//                 Store builds); use api.sandbox.push.apple.com for development builds
// Protected by the same internal secret as purge-media (x-purge-secret).
import { adminClient, json } from '../_shared/admin.ts';

type Due = { trip_id: string; trip_name: string; unlocks_at: string; user_id: string; token: string };

function apnsKey() {
  const own = Deno.env.get('APNS_KEY');
  return {
    pem: own ?? Deno.env.get('APPLE_PRIVATE_KEY') ?? '',
    keyId: own ? Deno.env.get('APNS_KEY_ID') : Deno.env.get('APPLE_KEY_ID'),
    teamId: Deno.env.get('APNS_TEAM_ID') ?? Deno.env.get('APPLE_TEAM_ID'),
  };
}

let cachedJwt: { token: string; at: number } | null = null;

function base64url(bytes: ArrayBuffer | Uint8Array | string): string {
  const data = typeof bytes === 'string' ? new TextEncoder().encode(bytes) : new Uint8Array(bytes);
  let binary = '';
  for (const b of data) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** APNs provider token (ES256 JWT). Apple wants it refreshed at most every 20–60 minutes. */
async function providerToken(): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cachedJwt && now - cachedJwt.at < 40 * 60) return cachedJwt.token;
  const { pem, keyId, teamId } = apnsKey();
  if (!pem || !keyId || !teamId) throw new Error('apns_not_configured');
  const der = Uint8Array.from(atob(pem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '')), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const unsigned = `${base64url(JSON.stringify({ alg: 'ES256', kid: keyId }))}.${base64url(JSON.stringify({ iss: teamId, iat: now }))}`;
  // WebCrypto returns the raw r‖s signature JWT expects.
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(unsigned));
  cachedJwt = { token: `${unsigned}.${base64url(signature)}`, at: now };
  return cachedJwt.token;
}

async function startCountdown(row: Due): Promise<{ ok: boolean; badToken: boolean }> {
  const host = Deno.env.get('APNS_HOST') ?? 'api.push.apple.com';
  const bundleId = Deno.env.get('APNS_BUNDLE_ID') ?? 'com.momo0327.relive';
  const now = Date.now();
  const unlocksAt = new Date(row.unlocks_at).getTime();
  const minutes = Math.max(1, Math.round((unlocksAt - now) / 60000));
  const body = {
    aps: {
      timestamp: Math.floor(now / 1000),
      event: 'start',
      'attributes-type': 'LiveActivityAttributes',
      attributes: {},
      // Must match createLiveActivity('RevealCountdown') and its props.
      'content-state': {
        name: 'RevealCountdown',
        props: JSON.stringify({ name: row.trip_name, startedAt: now, unlocksAt }),
      },
      'stale-date': Math.floor(unlocksAt / 1000),
      'relevance-score': 100,
      alert: {
        title: `${row.trip_name} unlocks in ${minutes} minutes`,
        body: 'Every memory unlocks at the same time for everyone.',
      },
    },
  };
  const res = await fetch(`https://${host}/3/device/${row.token}`, {
    method: 'POST',
    headers: {
      authorization: `bearer ${await providerToken()}`,
      'apns-topic': `${bundleId}.push-type.liveactivity`,
      'apns-push-type': 'liveactivity',
      'apns-priority': '10',
      'apns-expiration': String(Math.floor(unlocksAt / 1000)),
      'content-type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  if (res.ok) return { ok: true, badToken: false };
  const reason = ((await res.json().catch(() => ({}))) as { reason?: string }).reason ?? '';
  // The device no longer accepts this token (app deleted, token rotated, wrong environment).
  const badToken = res.status === 410 || ['BadDeviceToken', 'Unregistered', 'DeviceTokenNotForTopic'].includes(reason);
  // InvalidProviderToken: the key doesn't have APNs enabled (or wrong key/team ID).
  console.warn('reveal-countdown: APNs refused', res.status, reason);
  return { ok: false, badToken };
}

Deno.serve(async (req) => {
  const secret = Deno.env.get('PURGE_SECRET');
  if (!secret || req.headers.get('x-purge-secret') !== secret) return json({ error: 'unauthorized' }, 401);
  if (!apnsKey().pem) return json({ skipped: 'apns_not_configured' });

  try {
    const admin = adminClient();
    const { data, error } = await admin.rpc('due_reveal_countdowns');
    if (error) throw error;
    const due = (data ?? []) as Due[];
    let started = 0;
    for (const row of due) {
      const result = await startCountdown(row).catch((e) => {
        console.error('reveal-countdown: send failed', e instanceof Error ? e.message : 'unknown');
        return { ok: false, badToken: false };
      });
      if (result.badToken) await admin.from('live_activity_tokens').delete().eq('token', row.token);
      if (result.ok) {
        started += 1;
        // Once per member per reveal time (any of their devices counts).
        await admin
          .from('live_activity_starts')
          .upsert({ trip_id: row.trip_id, user_id: row.user_id, unlocks_at: row.unlocks_at }, { ignoreDuplicates: true });
      }
    }
    return json({ due: due.length, started });
  } catch (err) {
    console.error('reveal-countdown failed', err instanceof Error ? err.message : 'unknown');
    return json({ error: 'countdown_failed' }, 500);
  }
});
