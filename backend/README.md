# TalentHub 2.0 — Backend

REST API for the TalentHub video screening platform. Built with **NestJS 11**, **Prisma**, and **PostgreSQL**. Handles auth, job/question/candidate management, tokenized candidate portal access, video upload + streaming, and threaded reviews with star ratings.

Default port: **3001**. Global API prefix: **`/api`**.

## Stack

| Concern | Library |
| --- | --- |
| Framework | NestJS 11 (TypeScript) |
| ORM / DB | Prisma 5 + PostgreSQL |
| Auth | `@nestjs/jwt` + Passport (JWT + Local strategies) |
| Password hashing | bcrypt |
| File upload | Multer (disk storage, 100 MB limit) |
| Validation | class-validator + class-transformer (global `ValidationPipe` with `whitelist` + `transform`) |
| Config | `@nestjs/config` |

## Folder layout

```
backend/
├── prisma/
│   ├── schema.prisma         data models + enums
│   └── seed.ts               demo seed
├── src/
│   ├── main.ts               bootstrap, CORS, /api prefix, ValidationPipe
│   ├── app.module.ts
│   ├── auth/                 register, login, JWT strategy, profile
│   ├── jobs/                 job CRUD (recruiter-scoped)
│   ├── questions/            question CRUD + bulk + reorder, nested under /jobs/:jobId
│   ├── candidates/           candidate CRUD + bulk + invitation send
│   ├── videos/               recruiter video read/stream + portal upload
│   ├── reviews/              threaded reviews + ratings
│   ├── common/               RolesGuard, @CurrentUser, @Roles decorators
│   └── prisma/               PrismaService wrapper
├── uploads/                  recorded videos (created at runtime)
└── package.json
```

## Setup

```bash
cp .env.example .env          # then edit values
npm install
npm run prisma:generate       # generate Prisma client
npm run prisma:migrate        # apply migrations to your DB
npm run prisma:seed           # optional: load demo data
npm run start:dev
```

API will be available at `http://localhost:3001/api`.

## Environment variables

| Var | Default | Notes |
| --- | --- | --- |
| `DATABASE_URL` | — | PostgreSQL connection string. **Required.** |
| `JWT_SECRET` | — | Secret used to sign JWTs. **Required.** Use something long and random. |
| `JWT_EXPIRES_IN` | `7d` | Token lifetime. |
| `PORT` | `3001` | API port. |
| `FRONTEND_URL` | `http://localhost:3000` | Used for CORS and for building invitation URLs. |
| `UPLOAD_DIR` | `./uploads` | Where Multer writes uploaded videos. |
| `MAX_FILE_SIZE` | `104857600` | Per-file upload cap, in bytes (100 MB). |

## NPM scripts

| Script | What it does |
| --- | --- |
| `start:dev` | NestJS dev server with watch mode |
| `start` | NestJS without watch |
| `start:prod` | Run compiled `dist/main.js` |
| `build` | Compile TypeScript |
| `lint` | ESLint with `--fix` |
| `format` | Prettier on `src/` and `test/` |
| `test`, `test:watch`, `test:cov`, `test:e2e` | Jest suites |
| `prisma:generate` | Regenerate Prisma client |
| `prisma:migrate` | `prisma migrate dev` |
| `prisma:push` | `prisma db push` (no migration history) |
| `prisma:studio` | Open Prisma Studio |
| `prisma:seed` | Run `prisma/seed.ts` |
| `db:reset` | `prisma migrate reset --force` (destructive) |

## Data model

Defined in `prisma/schema.prisma`. Highlights:

- **`User`** — `email`, hashed `password`, `firstName`, `lastName`, `role` (`ADMIN` | `RECRUITER`), `isActive`. Owns `jobs[]` and `videoReviews[]`.
- **`Job`** — `title`, `description`, `internalNotes`, `welcomeMessage`, `invitationEmailContent`, `isActive`. Belongs to a recruiter; has many `questions` and `candidates`.
- **`Question`** — `questionText`, `extraDetails`, `maxRecordingTime`, `thinkingTime`, `maxRetakes`, `orderIndex`.
- **`Candidate`** — `firstName`, `lastName`, `email`, `phone`, `status` (`PENDING` | `SHORTLISTED` | `REJECTED` | `TALENT_POOL` | `ON_HOLD`). Unique on (`email`, `jobId`).
- **`CandidateInvitation`** — unique `token`, `status` (`PENDING` | `SENT` | `OPENED` | `COMPLETED` | `EXPIRED`), timestamps, `expiresAt`.
- **`CandidateVideo`** — `filePath`, `fileName`, `mimeType`, `fileSize`, `duration`, `attemptNumber`, `isSelected`. Belongs to a candidate + a question.
- **`VideoReview`** — `rating` (1–5, optional), `comment`, self-referential `parentId` for threaded replies.
- **`CandidateStatusHistory`** — `fromStatus`, `toStatus`, `changedAt`, `notes`.
- **`ShareLink`** — schema only; API not yet implemented.

## API surface

All routes are prefixed with `/api`. Recruiter routes require a `Bearer <jwt>` header. Portal routes are public and authorized by an opaque token in the URL.

### Auth — `/api/auth`

| Method | Path | Notes |
| --- | --- | --- |
| `POST` | `/register` | Create a recruiter/admin user |
| `POST` | `/login` | Returns `{ user, access_token }` |
| `GET` | `/profile` | Current user (JWT required) |

### Jobs — `/api/jobs` (`RECRUITER` / `ADMIN`)

| Method | Path |
| --- | --- |
| `POST` | `/` |
| `GET` | `/` |
| `GET` | `/:id` |
| `PATCH` | `/:id` |
| `DELETE` | `/:id` |

### Questions — `/api/jobs/:jobId/questions` (`RECRUITER` / `ADMIN`)

| Method | Path |
| --- | --- |
| `POST` | `/` |
| `POST` | `/bulk` |
| `GET` | `/` |
| `PATCH` | `/reorder` |
| `GET` | `/:id` |
| `PATCH` | `/:id` |
| `DELETE` | `/:id` |

### Candidates — `/api/jobs/:jobId/candidates` (`RECRUITER` / `ADMIN`)

| Method | Path | Notes |
| --- | --- | --- |
| `POST` | `/` | Create a single candidate (also creates invitation) |
| `POST` | `/bulk` | Bulk import |
| `GET` | `/` | List, supports status / search filters |
| `GET` | `/:id` | Detail with videos |
| `PATCH` | `/:id` | Update name / phone / status |
| `DELETE` | `/:id` | |
| `POST` | `/:id/send-invitation` | Currently a no-op send (token already exists) |
| `GET` | `/:id/next` | Pagination helper for review UI |
| `GET` | `/:id/previous` | Pagination helper for review UI |

### Candidate portal — `/api/portal/:token` (public, token-authorized)

| Method | Path | Notes |
| --- | --- | --- |
| `GET` | `/:token` | Returns job info + questions for the candidate |
| `POST` | `/:token/complete` | Marks the invitation `COMPLETED` |
| `POST` | `/:token/videos` | Multer upload of a single take |
| `GET` | `/:token/videos/question/:questionId` | All takes for a question |
| `POST` | `/:token/videos/select` | Choose which take to submit |

### Recruiter video access — `/api/videos` (`RECRUITER` / `ADMIN`)

| Method | Path |
| --- | --- |
| `GET` | `/candidate/:candidateId` |
| `GET` | `/:id` |
| `GET` | `/:id/stream` |

> The `/stream` endpoint is currently public-by-URL. Moving to signed URLs is an open TODO.

### Reviews — `/api/reviews` (`RECRUITER` / `ADMIN`)

| Method | Path | Notes |
| --- | --- | --- |
| `POST` | `/` | Create review or threaded reply (`parentId` optional) |
| `GET` | `/video/:videoId` | All reviews for a video, threaded |
| `GET` | `/video/:videoId/rating` | Average rating |
| `PATCH` | `/:id` | |
| `DELETE` | `/:id` | |

## Auth model

- Recruiters/admins: standard JWT bearer auth. The token contains `sub` (userId), `email`, and `role`. Role enforcement uses a `RolesGuard` + `@Roles(...)` decorator on controllers.
- Candidates: no JWT. Access is granted by an opaque, unguessable token (UUID) carried in the URL path, mapped 1-to-1 to a `CandidateInvitation`. The portal is not enumerable.

## Video upload pipeline

1. The frontend records a take via the browser `MediaRecorder` API (typically VP9/VP8 in a `webm` container) and POSTs the blob as `multipart/form-data` to `/api/portal/:token/videos`.
2. Multer writes the file to `UPLOAD_DIR` (default `./uploads/`) with a UUID filename.
3. The service records a `CandidateVideo` row with `filePath`, `fileSize`, `duration`, and an incremented `attemptNumber`.
4. The candidate can record up to `maxRetakes` takes and selects one as `isSelected = true`.
5. Recruiter UI streams the selected take via `GET /api/videos/:id/stream`.

## Notable conventions

- Business logic lives in service classes; controllers are thin.
- Every service-layer mutation re-checks ownership (a recruiter can only touch their own jobs / candidates / videos).
- DTOs use `class-validator`; the global `ValidationPipe` is configured with `whitelist: true` and `transform: true` so unknown fields are stripped and primitives are coerced.
- Errors use NestJS exceptions (`NotFoundException`, `ForbiddenException`, `BadRequestException`) so HTTP status codes stay consistent.
