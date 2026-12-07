// Vercel Routing Middleware: a password gate in front of every page, file and /api route.
// The password lives in the SITE_PASSWORD environment variable on Vercel, never in code.
// If it is not set, the whole site stays locked, so a missing setting never opens it up.

export const config = { runtime: 'nodejs' };

const REALM = 'ConvoConfidence';

/** Compares two strings in time that does not depend on where they differ. */
function same(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

/** Reads the password from a Basic sign-in header. Any username is accepted. */
function passwordFrom(header: string | null): string | null {
  const m = header?.match(/^Basic\s+(.+)$/i);
  if (!m) return null;
  try {
    const decoded = Buffer.from(m[1], 'base64').toString('utf8');
    const at = decoded.indexOf(':');
    return at < 0 ? null : decoded.slice(at + 1);
  } catch {
    return null;
  }
}

export default function middleware(request: Request): Response | undefined {
  const expected = process.env.SITE_PASSWORD ?? '';
  if (!expected) {
    return new Response('This site is locked until its password is set.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }
  const given = passwordFrom(request.headers.get('authorization'));
  if (given !== null && same(given, expected)) return undefined;
  return new Response('Password required.', {
    status: 401,
    headers: {
      'WWW-Authenticate': `Basic realm="${REALM}", charset="UTF-8"`,
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}
