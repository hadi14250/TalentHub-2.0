# TalentHub 2.0

An asynchronous video screening platform for recruiters. Recruiters create job vacancies with a set of interview questions, candidates record video answers from a tokenized link (no login required), and recruiters review the recordings, leave threaded comments, rate them, and move candidates through a status pipeline.

> Status: work in progress. The end-to-end MVP flow (auth → job → questions → candidate → tokenized portal → recording → upload → review → rate/comment → status change) is implemented. Email delivery and cloud storage are stubbed.

## Repository layout

```
TalentHub2.0/
├── backend/      NestJS + Prisma + PostgreSQL API (port 3001)
├── frontend/     Next.js 16 (App Router) + React 19 + Tailwind v4 (port 3000)
├── docs/         Internal design docs (architecture, build order, structure)
├── uploads/      Local disk storage for recorded video files
├── master-prompt.md
└── first-text-in-prompt.md
```

See [`backend/README.md`](./backend/README.md) and [`frontend/README.md`](./frontend/README.md) for per-app details.

## What it does

Two distinct user experiences sit on top of the same API:

- **Recruiter / Admin** — signs in with email + password, creates jobs, defines questions (with thinking time, max recording duration, and retake limits), invites candidates, then watches the resulting videos and gives star ratings + threaded review comments.
- **Candidate** — opens a unique invitation link, sees the recruiter's welcome message, then steps through each question: countdown → record → review → optionally retake → submit. No account needed.

### Roles

| Role | Auth | Where they live |
| --- | --- | --- |
| `ADMIN`, `RECRUITER` | Email + password (JWT) | `/login`, `/recruiter/*` |
| Candidate | Tokenized link (no auth) | `/candidate/:token` |

### Candidate status pipeline

`PENDING` → `SHORTLISTED` / `REJECTED` / `TALENT_POOL` / `ON_HOLD`. Every transition is recorded in `CandidateStatusHistory`.

## End-to-end flow

1. Recruiter signs up / signs in.
2. Recruiter creates a job (title, description, internal notes, welcome message, invitation email body).
3. Recruiter adds one or more questions, each with `maxRecordingTime`, `thinkingTime`, and `maxRetakes`.
4. Recruiter adds a candidate (single or bulk). The system creates a `CandidateInvitation` with a unique token.
5. Recruiter sends the invitation (email send is currently stubbed — the token URL is generated, the actual send is a no-op).
6. Candidate opens `/candidate/:token`, accepts camera/mic permissions, and proceeds through each question.
7. Each take is uploaded to the API as a `webm` blob via Multer; the candidate selects which take to submit.
8. After the final question, the invitation flips to `COMPLETED`.
9. Recruiter opens the candidate review page, watches each selected take, leaves star ratings (1–5) and threaded comments, and updates the candidate's status.

## Tech stack at a glance

**Backend** — NestJS 11 · TypeScript · Prisma 5 + PostgreSQL · Passport JWT · bcrypt · Multer (disk storage) · class-validator.

**Frontend** — Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · React Context for auth · native `MediaRecorder` API for video capture (no third-party recorder library).

## Quick start (local)

You need: Node 20+, PostgreSQL running locally, and two terminals.

```bash
# 1. Backend
cd backend
cp .env.example .env          # then edit DATABASE_URL, JWT_SECRET
npm install
npm run prisma:migrate        # create schema
npm run prisma:seed           # optional: seed demo data
npm run start:dev             # http://localhost:3001/api

# 2. Frontend (new terminal)
cd frontend
npm install
npm run dev                   # http://localhost:3000
```

Open http://localhost:3000, register a recruiter, and create your first job.

## Required environment variables

**Backend** (`backend/.env`)

```
DATABASE_URL=postgresql://user@localhost:5432/talenthub?schema=public
JWT_SECRET=change-me
JWT_EXPIRES_IN=7d
PORT=3001
FRONTEND_URL=http://localhost:3000
UPLOAD_DIR=./uploads
MAX_FILE_SIZE=104857600
```

**Frontend** (`frontend/.env.local`)

```
NEXT_PUBLIC_API_URL=http://localhost:3001/api
```

## Implementation status

| Area | Status |
| --- | --- |
| Recruiter auth (register / login / profile, JWT) | ✅ |
| Jobs CRUD | ✅ |
| Questions CRUD + reorder + bulk create | ✅ |
| Candidates CRUD + bulk import + filter / search | ✅ |
| Tokenized candidate portal | ✅ |
| Video recording (MediaRecorder, thinking time, retakes) | ✅ |
| Video upload (Multer, disk) and streaming | ✅ |
| Threaded reviews + 1–5 star ratings | ✅ |
| Candidate status + status history | ✅ |
| Email invitations | 🟡 endpoint present, send is mocked |
| `ShareLink` resource | 🟡 schema only, no API yet |
| Cloud storage (S3, etc.) | ❌ not yet — Multer disk only |
| Signed URLs for video streaming | ❌ open TODO |

## Docs

`docs/agent-contracts/` contains the internal design notes that drove the build:

- `architecture.md` — system overview
- `backend-structure.md`, `frontend-structure.md` — folder/layer conventions
- `build-order.md` — recommended feature build sequence
- `master-prompt.md` — original product spec (also at the repo root)
