// getreliveapp.com/W3MS6BTQ: the invite page, with link-preview tags for the
// event filled in on the server, because Messages and WhatsApp don't run the
// page's script when they build a preview.
import { readFile } from 'node:fs/promises';
import { canonicalCode, lookupInvite } from './_invite.js';


// The page's source (join/index.html, bundled via vercel.json includeFiles),
// with the build-time values Vite would fill in.
let template: Promise<string> | null = null;
function loadTemplate() {
  template ??= readFile(new URL('../join/index.html', import.meta.url), 'utf8').then((html) =>
    html.replace(/%(VITE_[A-Z_]+)%/g, (_m, name: string) => process.env[name] ?? ''),
  );
  return template;
}

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch] as string);

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const code = canonicalCode(url.searchParams.get('code'));
  const [page_, event] = await Promise.all([
    loadTemplate(),
    code ? lookupInvite(code) : Promise.resolve(null),
  ]);

  const title = event ? `Join ${event.name} on Relive` : 'You’re invited to an event on Relive';
  const description = 'Everyone adds photos and videos. Nobody sees them until the event ends.';
  const image = `${url.origin}/api/og${code ? `?code=${code}` : ''}`;
  const page = `${url.origin}/${code ?? ''}`;
  const tags = [
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="Relive">`,
    `<meta property="og:title" content="${escape(title)}">`,
    `<meta property="og:description" content="${escape(description)}">`,
    `<meta property="og:url" content="${escape(page)}">`,
    `<meta property="og:image" content="${escape(image)}">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta property="og:image:alt" content="${escape(title)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
  ].join('');

  const html = page_
    .replace(/<title>[^<]*<\/title>/, `<title>${escape(title)}</title>`)
    .replace('</head>', `${tags}</head>`);

  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      // Names rarely change; a few minutes keeps previews fresh without a lookup per view.
      'Cache-Control': 'public, max-age=0, s-maxage=300, stale-while-revalidate=3600',
    },
  });
}
