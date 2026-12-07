import { json, rateLimited, secret } from '@/server/env';

/**
 * Deletes the signed-in user's account. Their progress row is removed with it
 * (on delete cascade). Needs SUPABASE_SERVICE_ROLE_KEY, which stays on the server.
 */
export async function DELETE(request: Request) {
  if (rateLimited(request, 'account', 5)) return json({ error: 'Too many requests.' }, 429);
  const url = secret('EXPO_PUBLIC_SUPABASE_URL', 'SUPABASE_URL');
  const anon = secret('EXPO_PUBLIC_SUPABASE_ANON_KEY', 'SUPABASE_ANON_KEY');
  const service = secret('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !anon || !service) return json({ error: 'Accounts are not set up.' }, 501);
  const token = request.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return json({ error: 'Not signed in.' }, 401);
  // Ask Supabase who this token belongs to; never trust an id from the client.
  const who = await fetch(`${url}/auth/v1/user`, { headers: { apikey: anon, Authorization: `Bearer ${token}` } });
  if (!who.ok) return json({ error: 'Not signed in.' }, 401);
  const user: any = await who.json();
  if (!user?.id) return json({ error: 'Not signed in.' }, 401);
  const del = await fetch(`${url}/auth/v1/admin/users/${encodeURIComponent(user.id)}`, {
    method: 'DELETE',
    headers: { apikey: service, Authorization: `Bearer ${service}` },
  });
  if (!del.ok) return json({ error: 'Could not delete the account.' }, 502);
  return json({ ok: true });
}
