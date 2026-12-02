// One-time: creates the App Review demo account with
//   • a REVEALED trip full of photos (so the gallery, viewer and recap can be reviewed)
//   • a LOCKED trip (so the countdown and camera flow can be reviewed)
// Photos are copies of existing Unsplash trip covers (no people, no friends' memories).
//
// Runs on this Mac with the project's SECRET key, which only lives in your shell
// for this command and is never saved:
//
//   SUPABASE_SECRET_KEY='sb_secret_…' node --env-file=.env.local scripts/create-review-account.mjs
//
// Prints the email and a new password once. Paste them into App Store Connect.
import { execFileSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const require = createRequire(root + 'package.json');
const { createClient } = require('@supabase/supabase-js');

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
if (!url || !secret) throw new Error('Set EXPO_PUBLIC_SUPABASE_URL (from .env.local) and SUPABASE_SECRET_KEY');
const admin = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });

const EMAIL = process.argv[2] ?? 'appreview@zeniadigital.se';
// Covers to reuse as demo photos: landscapes only (never a trip with people on its cover).
const SOURCE_TRIPS = ['Thailand', 'Portugal', 'Lisbon', 'Marocko'];
const DAY = 24 * 60 * 60 * 1000;

function sh(cmd, args) {
  return execFileSync(cmd, args, { encoding: 'utf8' });
}
function size(file) {
  const out = sh('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', file]);
  return { width: Number(/pixelWidth: (\d+)/.exec(out)[1]), height: Number(/pixelHeight: (\d+)/.exec(out)[1]) };
}
async function check({ error }, what) {
  if (error) throw new Error(`${what}: ${error.message}`);
}

// 1. The account (confirmed, with a name so the profile looks normal).
const password = randomBytes(12).toString('base64url');
const { data: created, error: userError } = await admin.auth.admin.createUser({
  email: EMAIL,
  password,
  email_confirm: true,
  user_metadata: { full_name: 'App Review' },
});
if (userError) throw new Error(`Couldn't create ${EMAIL}: ${userError.message} (delete the old one in Supabase → Authentication first)`);
const uid = created.user.id;
console.log(`Created ${EMAIL}`);

// 2. Source photos: download the chosen trips' covers.
const { data: sources, error: srcError } = await admin.from('trips').select('name, cover_path').in('name', SOURCE_TRIPS).not('cover_path', 'is', null);
if (srcError) throw srcError;
if (!sources.length) throw new Error('No source covers found');
const work = mkdtempSync(join(tmpdir(), 'relive-review-'));

async function downloadCover(path, i) {
  const { data, error } = await admin.storage.from('trip-covers').download(path);
  if (error) throw error;
  const file = join(work, `src-${i}.jpg`);
  writeFileSync(file, Buffer.from(await data.arrayBuffer()));
  return file;
}

async function createTrip(name, startsAt, unlocksAt, coverFile) {
  const { data: trip, error } = await admin
    .from('trips')
    .insert({ name, owner_id: uid, starts_at: startsAt.toISOString(), unlocks_at: unlocksAt.toISOString() })
    .select('id')
    .single();
  if (error) throw error;
  await check(await admin.from('trip_members').insert({ trip_id: trip.id, user_id: uid, role: 'owner' }), 'membership');
  const coverPath = `${trip.id}/cover-${randomUUID()}.jpg`;
  await check(await admin.storage.from('trip-covers').upload(coverPath, readFileSync(coverFile), { contentType: 'image/jpeg' }), 'cover upload');
  await check(await admin.from('trips').update({ cover_path: coverPath, cover_tone: 'dark' }).eq('id', trip.id), 'cover');
  return trip.id;
}

try {
  const files = [];
  for (const [i, s] of sources.entries()) files.push(await downloadCover(s.cover_path, i));

  // 3. Revealed trip: ended three days ago, with every photo in it.
  const revealedStart = new Date(Date.now() - 10 * DAY);
  const revealedEnd = new Date(Date.now() - 3 * DAY);
  const revealed = await createTrip('Summer Escape', revealedStart, revealedEnd, files[0]);
  for (const [i, file] of files.entries()) {
    const id = randomUUID();
    const { width, height } = size(file);
    const thumb = join(work, `${id}.thumb.jpg`);
    sh('sips', ['-Z', '480', '-s', 'format', 'jpeg', '-s', 'formatOptions', '60', file, '--out', thumb]);
    const path = `${revealed}/${uid}/${id}.jpg`;
    const thumbPath = `${revealed}/${uid}/${id}.thumb.jpg`;
    const bytes = readFileSync(file);
    await check(await admin.storage.from('trip-media').upload(path, bytes, { contentType: 'image/jpeg' }), 'photo upload');
    await check(await admin.storage.from('trip-media').upload(thumbPath, readFileSync(thumb), { contentType: 'image/jpeg' }), 'preview upload');
    const captured = new Date(revealedStart.getTime() + (i + 1) * DAY);
    await check(
      await admin.from('media').insert({
        id,
        trip_id: revealed,
        uploader_id: uid,
        storage_path: path,
        thumb_path: thumbPath,
        kind: 'photo',
        mime_type: 'image/jpeg',
        byte_size: bytes.length,
        width,
        height,
        captured_at: captured.toISOString(),
        status: 'ready',
        uploaded_at: captured.toISOString(),
      }),
      'photo row',
    );
  }
  console.log(`Revealed trip "Summer Escape" with ${files.length} photos`);

  // 4. Locked trip: running now, reveals in five days.
  await createTrip('City Break', new Date(Date.now() - DAY), new Date(Date.now() + 5 * DAY), files[files.length - 1]);
  console.log('Locked trip "City Break" (reveals in 5 days)');
} finally {
  rmSync(work, { recursive: true, force: true });
}

console.log('\nApp Review sign-in (paste into App Store Connect → App Review Information):');
console.log(`  Email:    ${EMAIL}`);
console.log(`  Password: ${password}`);
console.log('\nIn the app: welcome screen → "Sign in with email".');
