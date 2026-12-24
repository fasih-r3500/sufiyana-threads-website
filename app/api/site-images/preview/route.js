import { cookies, draftMode } from 'next/headers';
import { readSiteImagesPreview } from '@/lib/site-images';
import { PREVIEW_COOKIE } from '@/lib/site-images-request';

const PRIVATE_HEADERS = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' };

const PROBLEMS = {
  expired: {
    status: 403,
    heading: 'This preview link has expired',
    advice: 'Links work for 30 minutes. In the shop admin, open Site images and press Preview on site again.',
  },
  invalid: {
    status: 403,
    heading: 'This preview link is not valid',
    advice: 'In the shop admin, open Site images and press Preview on site again.',
  },
  unavailable: {
    status: 503,
    heading: 'The shop did not answer',
    advice: 'Wait a minute, then open the preview link again.',
  },
};

function problemPage({ status, heading, advice }) {
  const html = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${heading}</title>
<body style="margin:0;padding:15vh 24px;background:#fbfaf7;color:#2b241c;font:16px/1.6 sans-serif;text-align:center">
<h1 style="margin:0 0 12px;font-size:24px;font-weight:600">${heading}</h1>
<p style="max-width:26rem;margin:0 auto">${advice}</p>
</body>
</html>`;
  return new Response(html, {
    status,
    headers: { ...PRIVATE_HEADERS, 'content-type': 'text/html; charset=utf-8' },
  });
}

/**
 * Opens a private preview. The Site images page of the shop admin links here with a token
 * the shop signed; the shop checks it and names the page to open, so this website needs no
 * secret of its own and a link can only lead to a page of this site.
 */
export async function GET(request) {
  const token = new URL(request.url).searchParams.get('token') ?? '';
  const { path, expiresAt, problem } = await readSiteImagesPreview(token);
  if (problem) return problemPage(PROBLEMS[problem]);

  (await draftMode()).enable();
  (await cookies()).set(PREVIEW_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    // Not `strict`: the link is opened from the shop admin, which is another site, and a
    // strict cookie would be missing from the page this redirects to.
    sameSite: 'lax',
    path: '/',
    expires: expiresAt,
  });
  return new Response(null, { status: 307, headers: { ...PRIVATE_HEADERS, location: path } });
}

/** Leaves the preview. A form sends this, because Next.js could follow a link ahead of a click. */
export async function POST() {
  (await draftMode()).disable();
  (await cookies()).delete(PREVIEW_COOKIE);
  return new Response(null, { status: 303, headers: { ...PRIVATE_HEADERS, location: '/' } });
}
