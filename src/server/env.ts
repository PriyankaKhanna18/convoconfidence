/// <reference types="node" />
import fs from 'node:fs';
import path from 'node:path';

// Server-only helpers. Keys are read from the environment (Vercel) or from a
// .env file beside the app or one folder up (local development). They are
// never sent to the browser.

const cache = new Map<string, string>();
let fileVars: Record<string, string> | undefined;

function readEnvFiles(): Record<string, string> {
  if (fileVars) return fileVars;
  fileVars = {};
  for (const file of [path.join(process.cwd(), '.env'), path.join(process.cwd(), '..', '.env')]) {
    try {
      for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
        const m = line.match(/^\s*(?:export\s+)?([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
        if (m && !(m[1] in fileVars)) {
          const v = m[2].replace(/^['"]|['"]$/g, '').trim();
          if (v) fileVars[m[1]] = v;
        }
      }
    } catch {
      // No file here; try the next place.
    }
  }
  return fileVars;
}

/** The first non-empty value among `names`, from the environment or a .env file. */
export function secret(...names: string[]): string {
  const id = names.join('|');
  const hit = cache.get(id);
  if (hit !== undefined) return hit;
  let value = '';
  for (const n of names) {
    if (process.env[n]?.trim()) {
      value = process.env[n]!.trim();
      break;
    }
  }
  if (!value) {
    const vars = readEnvFiles();
    for (const n of names) if (vars[n]) {
      value = vars[n];
      break;
    }
  }
  cache.set(id, value);
  return value;
}

export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });

/** Best-effort client address for rate limiting. */
export function clientId(request: Request): string {
  const h = request.headers;
  return (h.get('x-real-ip') || h.get('x-forwarded-for')?.split(',')[0] || 'local').trim();
}

const buckets = new Map<string, { n: number; reset: number }>();

/**
 * Fixed-window rate limit kept in memory. On Vercel each warm instance keeps its
 * own counts, so this stops runaway loops and casual abuse, not a determined attacker.
 */
export function rateLimited(request: Request, scope: string, max: number, windowMs = 60_000): boolean {
  const key = `${scope}:${clientId(request)}`;
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.reset < now) {
    buckets.set(key, { n: 1, reset: now + windowMs });
    if (buckets.size > 5000) for (const [k, v] of buckets) if (v.reset < now) buckets.delete(k);
    return false;
  }
  b.n++;
  return b.n > max;
}
