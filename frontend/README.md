# TalentHub 2.0 — Frontend

Web client for the TalentHub video screening platform. Built with **Next.js 16 (App Router)**, **React 19**, **TypeScript**, and **Tailwind CSS v4**. It hosts both the recruiter dashboard (auth required) and the public, tokenized candidate portal where interview videos are recorded.

Default dev port: **3000**. Talks to the backend at `NEXT_PUBLIC_API_URL` (defaults to `http://localhost:3001/api`).

## Stack

| Concern | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router) |
| UI | React 19 + TypeScript |
| Styling | Tailwind CSS v4 (PostCSS) |
| Class merging | `clsx` + `tailwind-merge` |
| State | React Context (`AuthProvider`) + local `useState` |
| HTTP | `fetch` wrapped in `lib/api.ts` |
| Video capture | Native `MediaRecorder` API (no third-party recorder) |

There is no Redux/Zustand/React Query — the app is small enough that local state and the typed `fetch` helpers in `lib/api.ts` are sufficient.

## Setup

```bash
npm install
echo 'NEXT_PUBLIC_API_URL=http://localhost:3001/api' > .env.local
npm run dev
```

Open http://localhost:3000.

The backend must be running first (see `../backend/README.md`).

## Environment variables

| Var | Default | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | `http://localhost:3001/api` | Base URL for backend calls. Must include the `/api` prefix. |

`NEXT_PUBLIC_*` is exposed to the browser, which is intended here.

## NPM scripts

| Script | What it does |
| --- | --- |
| `dev` | Next.js dev server on :3000 |
| `build` | Production build |
| `start` | Run the production build |
| `lint` | ESLint |

## Folder layout

```
frontend/src/
├── app/                                  Next.js App Router
│   ├── layout.tsx                        Wraps everything in <AuthProvider>
│   ├── page.tsx                          Auth-aware redirect (/recruiter or /login)
│   ├── globals.css                       Tailwind entry
│   ├── login/page.tsx                    Recruiter login
│   ├── recruiter/
│   │   ├── layout.tsx                    Authenticated dashboard chrome
│   │   ├── page.tsx                      Jobs dashboard (grid)
│   │   └── jobs/
│   │       ├── new/page.tsx              Create job + dynamic question form
│   │       └── [id]/
│   │           ├── page.tsx              Job detail + candidate list + filters
│   │           └── candidates/
│   │               └── [candidateId]/page.tsx   Video review + ratings + threaded comments
│   └── candidate/
│       └── [token]/page.tsx              Public candidate portal (welcome → record → done)
├── components/ui/                        Local UI primitives (no external component lib)
│   ├── button.tsx, card.tsx, input.tsx, textarea.tsx, select.tsx
│   ├── badge.tsx, spinner.tsx, modal.tsx, star-rating.tsx, empty-state.tsx
│   └── index.ts
└── lib/
    ├── api.ts                            Typed fetch client (authApi, jobsApi, …)
    ├── auth.tsx                          AuthContext + useAuth() hook
    └── utils.ts                          formatDate, formatDuration, getInitials
```

## Routes

| Path | Auth | Purpose |
| --- | --- | --- |
| `/` | — | Redirects to `/recruiter` if signed in, otherwise `/login` |
| `/login` | Public | Recruiter email/password login |
| `/recruiter` | JWT | Jobs dashboard |
| `/recruiter/jobs/new` | JWT | Create a job + initial questions |
| `/recruiter/jobs/[id]` | JWT | Job detail, candidate list, filters, add candidate, send invitations |
| `/recruiter/jobs/[id]/candidates/[candidateId]` | JWT | Per-candidate review: video player, star rating, threaded comments, status dropdown, prev/next navigation |
| `/candidate/[token]` | Token in URL | Candidate interview portal (welcome → recording → completion) |

## Auth

`lib/auth.tsx` provides `<AuthProvider>` (mounted in `app/layout.tsx`) and a `useAuth()` hook returning `{ user, token, isLoading, login, logout }`.

- The JWT is persisted in `localStorage` under the key `talenthub_token`.
- On mount, the provider calls `/auth/profile` to validate any stored token.
- `lib/api.ts` reads the token and attaches `Authorization: Bearer <jwt>` to every request automatically.

The candidate portal does **not** use this — it's keyed entirely by the `:token` URL segment.

## API client

`lib/api.ts` is a thin wrapper around `fetch` plus typed module objects per resource:

- `authApi` — `register`, `login`, `getProfile`
- `jobsApi` — `list`, `get`, `create`, `update`, `delete`
- `questionsApi` — `list`, `get`, `create`, `bulkCreate`, `update`, `reorder`, `delete`
- `candidatesApi` — `list`, `get`, `create`, `bulkCreate`, `update`, `delete`, `sendInvitation`, `next`, `previous`
- `videosApi` — `listForCandidate`, `get`, `streamUrl`
- `reviewsApi` — `listForVideo`, `averageRating`, `create`, `update`, `delete`
- `portalApi` — `get`, `complete`, `uploadVideo`, `listVideosForQuestion`, `selectVideo`

Errors are normalized into thrown `Error` objects with the backend's message so pages can render a single `error` state.

## Candidate portal — how recording works

`app/candidate/[token]/page.tsx` is the most involved screen. Three high-level steps:

1. **Welcome** — render the recruiter's welcome message, list of requirements, and a "Start Interview" button.
2. **Recording** — for each question in order:
   - **Thinking time:** countdown for `thinkingTime` seconds (skippable).
   - **Recording:** `MediaRecorder` starts; live preview is mirrored. A pulsing `REC` indicator + recording timer overlays the preview. Auto-stops at `maxRecordingTime` or when the candidate clicks Stop.
   - **Review take:** the just-recorded blob plays back via an `ObjectURL`. Up to `maxRetakes` retakes are allowed.
   - **Take selection:** thumbnails of every take are shown in a side panel; the candidate picks one (selected take has a blue border + checkmark).
   - **Submit:** the chosen blob is uploaded as `webm` `multipart/form-data` to `/portal/:token/videos`, then the UI advances to the next question (or to step 3 on the last one).
3. **Completion** — confirmation screen, marks the invitation `COMPLETED` via `/portal/:token/complete`.

A few implementation notes:

- MIME type is detected dynamically (`video/webm;codecs=vp9` → `vp8` → plain `video/webm`).
- Browser autoplay restrictions are caught with `try`/`catch` around `play()`.
- All take blobs live in memory via `ObjectURL` until the take is submitted, so retakes are free locally.

## Recruiter review screen

`app/recruiter/jobs/[id]/candidates/[candidateId]/page.tsx`:

- Candidate header with avatar, contact info, and a `status` dropdown (writes to `PATCH /candidates/:id`).
- One column per question, each with the question text and a `<video>` element that streams from the backend.
- 1–5 star ratings via the local `<StarRating>` component, plus comments. Comments are threaded via `parentId` and rendered as nested replies with an inline reply form.
- Previous / Next buttons at the bottom call the candidates' `next` / `previous` endpoints to walk through the funnel without going back to the list.

## UI primitives

Everything in `components/ui/` is hand-written on top of Tailwind. No headless-UI, no MUI, no shadcn install. `clsx` + `tailwind-merge` handle conditional class merging.

`Button` supports `variant` (`primary` | `outline` | `danger` | `ghost`), `size` (`sm` | `md` | `lg`), `loading`, and `disabled` states. The other primitives are intentionally minimal — this is an MVP surface, not a design system.
