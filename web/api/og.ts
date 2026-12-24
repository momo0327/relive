// The invite's preview image (1200 x 630): "You're invited", the event name
// and the code, in the site's type. No photos: covers stay private.
import { readFile } from 'node:fs/promises';
import { ImageResponse } from '@vercel/og';
import { createElement as h } from 'react';
import { canonicalCode, formatCode, lookupInvite } from './_invite.js';

// Node runtime: the image renderer is too big for an Edge Function (1 MB limit).
const INK = '#121212';
const GREY = '#8f8f8f';
const PANEL = '#f4f4f4';

function nameSize(name: string): number {
  if (name.length <= 10) return 132;
  if (name.length <= 16) return 112;
  if (name.length <= 26) return 92;
  if (name.length <= 40) return 74;
  return 60;
}

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const code = canonicalCode(url.searchParams.get('code'));
  // Bundled with the function (vercel.json includeFiles), so no network fetch.
  const font = (weight: number) => readFile(new URL(`../public/fonts/inter-${weight}.woff`, import.meta.url));
  const [w500, w700, w800, event] = await Promise.all([font(500), font(700), font(800), code ? lookupInvite(code) : null]);

  const name = event?.name ?? 'An event on Relive';
  const size = nameSize(name);

  const element = h(
    'div',
    { style: { width: 1200, height: 630, display: 'flex', position: 'relative', background: '#ffffff', fontFamily: 'Inter', color: INK } },
    // Pinned in place: wordmark top left, code bottom left, the name centred between.
    h('div', { style: { position: 'absolute', top: 56, left: 80, display: 'flex', fontSize: 52, fontWeight: 700, letterSpacing: -3 } }, 'relive'),
    h(
      'div',
      { style: { position: 'absolute', top: 140, bottom: 150, left: 80, right: 80, display: 'flex', flexDirection: 'column', justifyContent: 'center' } },
      h('div', { style: { display: 'flex', fontSize: 44, fontWeight: 500, color: GREY, letterSpacing: -1.5, marginBottom: 6 } }, 'You’re invited'),
      h(
        'div',
        { style: { display: 'flex', fontSize: size, fontWeight: 800, letterSpacing: -size * 0.045, lineHeight: 1.04, maxWidth: 1040 } },
        name,
      ),
    ),
    code && event
      ? h(
          'div',
          { style: { position: 'absolute', bottom: 56, left: 80, display: 'flex', alignItems: 'center', background: PANEL, borderRadius: 40, paddingTop: 20, paddingBottom: 20, paddingLeft: 36, paddingRight: 36 } },
          h('div', { style: { display: 'flex', fontSize: 30, fontWeight: 500, color: GREY, marginRight: 28 } }, 'Invite code'),
          h('div', { style: { display: 'flex', fontSize: 44, fontWeight: 700, letterSpacing: 6 } }, formatCode(code)),
        )
      : h('div', { style: { position: 'absolute', bottom: 70, left: 80, display: 'flex', fontSize: 34, fontWeight: 500, color: GREY } }, 'A shared camera roll that unlocks when your event ends.'),
  );

  return new ImageResponse(element, {
    width: 1200,
    height: 630,
    fonts: [
      { name: 'Inter', data: w500, weight: 500, style: 'normal' },
      { name: 'Inter', data: w700, weight: 700, style: 'normal' },
      { name: 'Inter', data: w800, weight: 800, style: 'normal' },
    ],
    headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400' },
  });
}
