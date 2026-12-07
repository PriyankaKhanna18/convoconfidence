# ConvoConfidence AI

A gamified English conversation coach for immigrants. Built from the clickable mockup and the "Product Vision, Requirements and Build Plan" doc.

This is a local-first pilot build: it runs entirely in the browser, with no cloud services and no API keys.

## Run it

```bash
npm install
npm run web
```

Open the URL it prints. The app is designed for a phone-width screen (iPhone Safari first); on desktop it shows as a centered phone column.

Other commands:

```bash
npm test          # KPI scoring unit tests
npm run typecheck # TypeScript check
npm run build     # static web export to dist/
```

## What is in the build

- **Onboarding:** splash, sign-in, consent, tour, about you, coach voice, avatar builder.
- **Check-in:** a six-part conversation plus self-ratings that places you at Level 1 to 4 and sets your starting Confidence Index.
- **Tabs:** Coach, Lessons, Progress, Analytics, Settings.
- **Lesson loop:** intro, quiz, role-play, debrief, real-world mission, level-up.
- **Extras:** spaced phrase review, session history, data download and delete.
- **Themes:** Light (default), Dark, Match iPhone.

## AI coach (Cohere)

The app asks for a Cohere API key on the Coach tab and in Settings > AI coach (Cohere). The key is checked with one small call, then saved in the browser only. It is not in the code or the bundle, and it is left out of "Download my data".

With a key (`src/ai/cohere.ts`, model `command-a-plus-05-2026`, Cohere v2 Chat API):

- Role-plays, boss battles and "talk to the coach" get live replies that answer what the learner said. The lesson script still sets the purpose of each line, so lessons stay on topic.
- The debrief's "You did well" and "Try next" are written by Cohere from the transcript and the measured numbers.

Without a key, or if a call fails or takes over 7 seconds, the scripted line and the rules-based feedback are used.

The check-in stays scripted so everyone is placed on the same questions. Every KPI, the Confidence Index and level placement are still computed in code. Speech recognition still comes from the browser. The coach's voice comes from Cartesia (see below).

Calling Cohere from the browser with the user's own key suits a pilot. Before a wider release, move the call behind a backend so one team key can be used without exposing it.

### Where the key comes from

There are two ways to connect Cohere:

1. **A `.env` file on the computer running the app (recommended).** Put `COHERE_KEY=...` in a `.env` file in this folder or the folder above it. The server route `src/app/api/cohere+api.ts` reads it and forwards chat calls, so the key never reaches the browser. The app switches live replies on by itself when it finds the key. Never commit `.env`, and never rename the variable to start with `EXPO_PUBLIC_`, which would put it in the browser bundle.
2. **A key typed into the app** (Settings > AI coach). It is saved in that browser only and takes priority over the `.env` key.

Because of the server route, `app.json` uses `web.output: "server"`, so a deployed build needs a host that runs server code, not a static file host.

The model thinks before answering by default. The app turns that off (`thinking: disabled`) so replies are fast and short.

## Coach voice (Cartesia)

The coach speaks with Cartesia's `sonic-3.6` model: Skylar for the female voice and Daniel for the male voice, both general American.

- Put `CARTESIA_KEY=...` in the same `.env` file as the Cohere key. The server route `src/app/api/voice+api.ts` reads it and returns MP3 audio, so the key never reaches the browser. Never rename it to start with `EXPO_PUBLIC_`.
- Each coach line is sent to Cartesia as text. The learner's own speech is not sent to Cartesia.
- Cartesia is a paid service billed per character spoken. Lines already spoken in a session are replayed from memory, not requested again.
- With no key, a failed call, or audio that takes longer than 5 seconds, the app uses the best browser voice instead: Google's voices in Chrome, natural voices in Edge, Samantha or Reed in Safari. Joke and robot voices are never used.
- To change voices, edit the two voice ids in `src/app/api/voice+api.ts`.

## How it differs from the build plan

The plan calls for Supabase, Gemini Live and Deepgram. Those need the team's keys, so this build substitutes:

| Plan | This build |
| --- | --- |
| Supabase auth and database | Local demo sign-in; all data in browser storage (`convoconfidence-v1`) |
| Gemini Live coach | Scripted coach lines from the lesson JSON |
| Deepgram speech-to-text with word timestamps | Browser Web Speech API, with a typed-reply fallback |
| Café noise audio file | Generated with Web Audio |

Consequences to know about:

- The coach does not react to what you say; it follows the script.
- Pauses and pace are estimated from the browser recogniser, and are not measured at all for typed replies.
- Speech recognition depends on the browser. Chrome and Safari support it; Firefox does not, and falls back to typing.
- Reminders are saved but no notification is sent.

## Rules the code follows

- KPIs and the Confidence Index are computed in code (`src/kpi/compute.ts`), never by an AI model.
- No API keys in the app bundle.
- Lesson content lives in JSON (`src/content/`), not in components.
- XP: 10 per lesson, 25 per boss battle, 40 per real-world mission, 5 per review session.
- Check-in placement never goes above Level 4.

## Layout

```
src/app/      screens (Expo Router)
src/content/  levels, lessons and the check-in script (JSON)
src/kpi/      KPI scoring, Confidence Index, feedback text
src/game/     XP, levels, streaks, badges
src/store/    app state and persistence
src/voice/    speech engine and the conversation hook
src/ui/       shared components, orb, avatar
src/theme/    color tokens for light and dark
```

## Still open

- Connect Supabase, Gemini Live and Deepgram once keys are available.
- Fill in the recording retention period on the consent screen.
- Levels 3 to 6 content is shorter than Levels 1 and 2 and needs a cultural-accuracy review.
- Not yet tested with a real microphone or on an iPhone.
