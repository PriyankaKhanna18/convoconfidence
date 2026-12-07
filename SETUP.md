# Setup: keys and accounts

The app runs without any of these, but each one switches on a feature. Add them in
Vercel → Project → Settings → Environment Variables (and in `../.env` for local dev).
Redeploy after adding `EXPO_PUBLIC_*` values, because they are built into the page.

| Variable | What it switches on | Where to get it |
|---|---|---|
| `GROQ_API_KEY` | **Recommended.** Fast AI coach (Llama 3.3 70B) **and** full speech analysis (Whisper: filler words). | console.groq.com → API Keys (free plan) |
| `GEMINI_API_KEY` | Second AI fallback (Gemini 2.5 Flash). Optional. | aistudio.google.com → Get API key |
| `COHERE_KEY` | Last AI fallback. Already set. | dashboard.cohere.com |
| `CARTESIA_KEY` | Natural coach voice. Already set. Without it the browser's voice is used. | play.cartesia.ai |
| `EXPO_PUBLIC_SUPABASE_URL` | Accounts (email code + Google) and cloud sync. | Supabase → Project Settings → API |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Same as above (public by design; row-level security protects data). | Supabase → Project Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` | "Delete my account" on the server. **Secret: never prefix with EXPO_PUBLIC.** | Supabase → Project Settings → API |
| `SITE_PASSWORD` | The pilot password gate (already set). Remove the middleware once real accounts are live. | — |

AI providers are tried in order: Groq → Gemini → Cohere. Any one is enough.

## Supabase (accounts), about 10 minutes

1. Create a free project at supabase.com.
2. SQL Editor → paste `supabase/migrations/001_user_state.sql` → Run.
3. Authentication → Providers → **Email**: on. Under Email Templates → "Magic Link", make sure the template includes `{{ .Token }}` so people get a 6-digit code.
4. Authentication → URL Configuration: Site URL = `https://convoconfidence.vercel.app`; add Redirect URLs `https://convoconfidence.vercel.app/auth/callback` and `http://localhost:8090/auth/callback`.
5. **Google sign-in:** in Google Cloud Console → APIs & Services → Credentials → Create OAuth client ID (Web). Authorized redirect URI = the callback URL Supabase shows under Authentication → Providers → Google. Paste the client ID and secret into Supabase's Google provider and turn it on.
6. Copy the three keys above into Vercel and redeploy.

Until Supabase is set, the sign-in screen offers "Get started" as a guest, and progress stays on the device.

## Commands

```bash
npm test          # KPI, praise, director, accent, sync and sanitiser tests
npm run typecheck
npm run build     # web export, as Vercel runs it
```
