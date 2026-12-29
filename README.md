# ConvoConfidence AI

A gamified English conversation coach for immigrants, built as a web app (Expo Router, web output) and deployed on Vercel.

Keys and accounts are set up in [SETUP.md](SETUP.md).

## Run it

```bash
npm install
npm run web
```

Open the URL it prints. The app is designed for a phone-width screen (iPhone Safari first); on desktop it shows as a centered phone column.

Other commands:

```bash
npm test          # unit tests (KPIs, praise, conversation director, avatar looks)
npm run typecheck # TypeScript check
npm run build     # web export to dist/
```

## What is in the build

- **Onboarding:** splash, sign-in (email code, Google, or guest), consent, tour, about you, coach voice, avatar.
- **Quick check-in:** three short role-plays (warm-up, café, small talk) plus three self-ratings. Places you at Level 1 to 4 and sets your starting Confidence Index.
- **Tabs:** Coach, Lessons, Progress, Analytics, Settings.
- **Lesson loop:** Learn, Quiz, Practice (role-play), Feedback, with a step bar and a close button. Finish, then "Next lesson" or "Practice this lesson again". The real-world mission stays as a reminder on the Coach tab.
- **Free practice:** pick a character (professor, barista, cashier, receptionist and more, or describe your own) and a difficulty.
- **Accent practice (opt-in):** hear a phrase at normal or slow speed, say it, and get feedback on American English sounds and stress.
- **Extras:** spaced phrase review, session history, data download and delete.
- **Themes:** Light (default), Dark, Match iPhone.

## AI coach

All AI calls go through the server route `src/app/api/chat+api.ts`, which uses `src/server/llm.ts`. Keys stay on the server and never reach the browser.

Providers are tried in order. A missing key is skipped, and an error, timeout, cut-off or empty reply moves on to the next one:

| Order | Provider | Model | Key |
| --- | --- | --- | --- |
| 1 | **Groq** | `openai/gpt-oss-120b` (reasoning effort low) | `GROQ_API_KEY` |
| 2 | Google Gemini | `gemini-2.5-flash` | `GEMINI_API_KEY` (optional) |
| 3 | Cohere | `command-a-plus-05-2026` (thinking on, small budget) | `COHERE_KEY` |

Groq was chosen as the main provider because it is the fastest to first word, which makes voice feel natural, and it has a generous free plan. Llama 3.3 70B is not available on the current Groq key, so `gpt-oss-120b` is used.

How the coach works (`src/convo/`):

- The AI writes every coach reply. Each part of a conversation has goals, not fixed lines. Code decides when a part ends (minimum and maximum turns), and the coach answers learner questions before moving on.
- Between parts, the coach thanks the learner, then gives the next cue as a separate line.
- Praise and "Try next" tips are based only on what the app measured and what the learner said.
- Control tokens such as `<EOS_TOKEN>` and reasoning text are stripped from replies (`src/ai/sanitize.ts`).
- The Coach tab knows your scores, open missions and next lesson, and recommends lessons and tips.

## Speech and KPIs

- **Speech-to-text:** the browser's Web Speech API gives the live transcript. With a Groq key, each reply's audio is also sent to Groq Whisper (`whisper-large-v3-turbo`, `src/app/api/transcribe+api.ts`), which keeps "um" and "uh" and returns word timings.
- **Time to reply and pauses** are measured from the microphone signal (`src/voice/mic.ts`), not from the recogniser.
- **Filler words** are counted only from Whisper. Without a Groq key they show "Not measured".
- Typed replies are not timed. A typed-only session gets no Confidence Index, and a typed check-in places you at Level 2 at most.
- KPIs and the Confidence Index are computed in code (`src/kpi/compute.ts`), never by an AI model.

## Voices and avatar

- **Voice:** Cartesia `sonic-3.6` via `src/app/api/voice+api.ts`. The coach uses the voice you picked (Skylar or Daniel). Characters get their own American voice matched to their look. At most two requests run at once, and busy replies are retried. The browser voice is used only if Cartesia fails.
- **Hands-free** is the default, with a hold-to-talk switch and an "I'm done" button.
- **Avatar:** an illustrated figure (`src/ui/avatar/`) dressed for its role, for example a barista in an apron. It lip-syncs, blinks, gestures while speaking, nods while listening, and changes while thinking.

## Accounts

Sign-in uses Supabase (email code or Google). Progress syncs to one `user_state` row per account (`supabase/migrations/001_user_state.sql`). Guests keep data on the device only. Until the Supabase keys are set, the sign-in screen offers "Get started" as a guest.

## Environment variables

Put these in `.env` (this folder or the one above) for local use, and in Vercel → Settings → Environment Variables for deploys. Never commit `.env`, and never prefix a secret with `EXPO_PUBLIC_`, which would put it in the browser bundle.

| Variable | Used for |
| --- | --- |
| `GROQ_API_KEY` | Main AI coach and Whisper speech analysis |
| `GEMINI_API_KEY` | Optional second AI fallback |
| `COHERE_KEY` | Last AI fallback |
| `CARTESIA_KEY` | Coach and character voices |
| `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Accounts and sync (public by design) |
| `SUPABASE_SERVICE_ROLE_KEY` | "Delete my account" (server only, secret) |
| `SITE_PASSWORD` | Pilot password gate (`middleware.ts`) |

`app.json` uses `web.output: "server"`, so the app needs a host that runs server code (Vercel functions). `/api/*` routes are rate limited per IP.

## Rules the code follows

- KPIs and the Confidence Index are computed in code, never by an AI model.
- No API keys in the app bundle.
- Lesson content lives in JSON (`src/content/`), not in components.
- XP: 10 per lesson, 25 per boss battle, 40 per real-world mission, 5 per review session.
- Check-in placement never goes above Level 4.

## Layout

```
src/app/      screens (Expo Router) and server routes (src/app/api)
src/server/   AI provider chain, env and rate limits
src/convo/    conversation director, lesson plans, feedback
src/coach/    coach memory and recommendations
src/content/  levels, lessons, personas and the check-in (JSON)
src/kpi/      KPI scoring, Confidence Index, praise
src/accent/   accent practice analysis
src/auth/     Supabase session and guest merge
src/game/     XP, levels, streaks, badges
src/store/    app state and persistence
src/voice/    mic, speech and the conversation hook
src/ui/       shared components, avatar
src/theme/    color tokens for light and dark
```

## Testing

- Tested with a real microphone on an iPhone 14, and by users on their iPhones. Users have completed the full check-in.

## Still open

- Supabase project and Google sign-in client not set up yet (see SETUP.md).
- Fill in the recording retention period on the consent screen.
- Levels 3 to 6 content is shorter than Levels 1 and 2 and needs a cultural-accuracy review.
