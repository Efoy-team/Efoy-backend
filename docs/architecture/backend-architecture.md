# Efoy Backend: Folder Structure and Architecture

**Repository:** `efoy-backend`
**Status:** Proposed. Created as part of the split into three repositories (backend, web, mobile).
**Conventions:** `(exists)` marks what is in the repository today. Everything else is the target structure. Create folders when the feature is implemented. Do not create empty modules just to complete the tree.

---

## Table of Contents

1. [Scope and decisions](#1-scope-and-decisions)
2. [Repo Update](#2-repo-update)
3. [Splitting the monorepo](#3-splitting-the-monorepo)
4. [Architecture](#4-architecture)
5. [`services/api` (NestJS)](#5-servicesapi-nestjs)
6. [`services/voice` (Python, FastAPI)](#6-servicesvoice-python-fastapi)
7. [`services/ai` (Python, FastAPI and LangGraph)](#7-servicesai-python-fastapi-and-langgraph)
8. [`infra/`](#8-infra)
9. [`.github/`](#9-github)
10. [Folder ownership](#10-folder-ownership)
11. [Order of work](#11-order-of-work)

---

## 1. Scope and decisions

The team is splitting the current monorepo into three repositories:

| Repository | Content | Source today |
|---|---|---|
| `efoy-backend` | NestJS API, voice service, AI service, infrastructure, backend docs | `services/`, `docs/`, root compose file |
| `efoy-web` | Therapist dashboard and admin portal (React) | `apps/web` |
| `efoy-mobile` | Patient app (Flutter) | `apps/mobile` |

**Decisions**

- The backend repository keeps the `services/` folder. Existing paths (`services/api`, `services/voice`) stay valid, so the team guides, the Dockerfile build context and the compose file keep working.
- `apps/` is removed from the backend repository. Existing work in `services/api` is not discarded or moved.
- The Python services (`voice`, `ai`) live in the backend repository because they are deployed with the API and called only by it.
- The AI agent folder (`services/ai`) is a proposal. The team guides do not define its layout. If the agent is placed elsewhere, remove that folder. Nothing else changes.
- The contract between the backend and the two client repositories is the OpenAPI specification, not shared code.

---

## 2. Repository layout

```text
efoy-backend/
├── services/
│   ├── api/                 NestJS core backend
│   ├── voice/               FastAPI: speech-to-text and text-to-speech
│   └── ai/                  FastAPI and LangGraph: Zemede agent
├── docs/
│   ├── requirements/        SRS, functional and non-functional requirements
│   ├── architecture/        this document, system architecture
│   ├── database/            ERD
│   ├── api/                 OpenAPI export, integration guide for web and mobile
│   ├── operations/          deploy, rollback, backup and restore, incident runbooks
│   └── guides/              backend team guides
├── infra/                   deployment configuration (no application code)
├── .github/                 CI/CD, templates, CODEOWNERS
├── docker-compose.yml       api, redis, voice, ai
├── docker-compose.dev.yml   local Postgres and hot reload
├── docker-compose.prod.yml  nginx, restart policies, resource limits
├── .env.example
├── .gitignore
└── README.md
```

---



## 3. Repo Update

- Move the web and mobile team guides (`nardos.md`, `marta.md`, `eyerus.md`) into their new repositories.
- Update the root `README.md` so it describes the backend only.
- Update the root `.gitignore` to remove web and mobile entries.

---

## 4. Architecture

### 4.1 Runtime view

```text
efoy-web (React) ──────┐
                       ├── HTTPS /api/v1 + Socket.IO ──► NestJS API ──► PostgreSQL (Neon)
efoy-mobile (Flutter) ─┘            │                       │
        │                           │                       ├──► Redis (BullMQ jobs)
        └── LiveKit media ◄── room tokens                   ├──► Firebase (push)
                                    │                       ├──► services/ai (agent)
                                    │                       │       │ calls back via /internal/ai-tools
                                    │                       └──► services/voice (STT/TTS)
```

### 4.2 Layers inside `services/api`

- **Controller:** parses the request, applies roles, calls one service method. No business logic and no Prisma.
- **Service:** holds the business rules (consent, ownership, status transitions) and talks to Prisma.
- **Cross-module access:** a module uses another domain's data only through that module's exported service.
- **Integrations:** each wraps one outside system (AI, voice, LiveKit, Firebase, storage). They contain no domain rules.

### 4.3 Security in three layers

1. **Authentication:** the global `JwtAuthGuard` (exists). Every route requires a valid token unless marked `@Public()`.
2. **Role:** `@Roles(...)` and `RolesGuard` (exists). `ADMIN` is not a super-role.
3. **Resource:** a check inside the service that the user belongs to the workspace and holds the needed consent. Client-supplied IDs are never trusted. A shared `WorkspaceAccessService` in the `workspaces` module is the first thing to build for the features that follow.

Consent and scheduling rules are enforced by the backend, never by the language model (BR-024).

### 4.4 AI service isolation

- NestJS calls `services/ai` through `integrations/ai` with a service token.
- The AI service has no database access. It reads and writes only through `src/internal/ai-tools`, guarded by `service-auth.guard`. This follows the SRS requirement that the AI service never gets unrestricted database access.
- Session state lives in Redis with a TTL. Anything that must be kept (journals) is saved through the backend.
- `services/voice` is stateless: no database, no stored patient audio.

### 4.5 Contract with the web and mobile repositories

| Concern | Rule |
|---|---|
| API prefix and versioning | `/api/v1`. Additive changes are allowed. A breaking change needs `/api/v2` or a coordinated release, because two other repositories depend on it. |
| Documentation | Swagger UI at `/api/docs`. CI exports `docs/api/openapi.json` so web and mobile can regenerate their clients. |
| CORS | The web app runs on a different origin. `main.ts` enables CORS for the origins listed in the `CORS_ORIGINS` environment variable. Mobile is not affected. |
| Errors | One shape everywhere: `{ statusCode, message, error }`, produced by a global exception filter. |
| Lists | One pagination shape: `{ items, page, limit, total }`. |

### 4.6 Changes needed in the existing code

1. Delete `apps/` from the backend repository (section 3).
2. In `main.ts`, add CORS and Swagger.
3. Add `config/validation.ts` so a missing `JWT_SECRET` or `DATABASE_URL` fails clearly at startup.
4. Add the exception filter and the pagination DTO in `common/`.
5. Add `voice` and `ai` to the compose file once those services exist. The `api` and `redis` entries stay as they are.

The auth, users, patients and therapists modules, the guards, Prisma and the Dockerfile stay where they are.

---

## 5. `services/api` (NestJS)

```text
services/api/
├── prisma/
│   ├── schema.prisma                        (exists)
│   ├── migrations/                          (exists)
│   └── seed.js                              (exists) specializations; add the admin seed
├── scripts/
│   ├── export-openapi.ts                    writes docs/api/openapi.json (used by CI)
│   └── create-admin.ts                      one-off admin account provisioning
├── src/
│   ├── main.ts                              (exists) prefix, ValidationPipe; add CORS and Swagger
│   ├── app.module.ts                        (exists)
│   ├── app.controller.ts, app.service.ts    (exists)
│   │
│   ├── config/
│   │   ├── configuration.ts                 typed config: JWT, Redis, AI URLs, CORS origins
│   │   └── validation.ts                    fail at startup on missing environment variables
│   │
│   ├── common/                              shared building blocks, no business logic
│   │   ├── decorators/                      (exists) public, roles, current-user
│   │   ├── guards/                          (exists) jwt-auth, roles, with specs
│   │   │   ├── ws-jwt.guard.ts              Socket.IO authentication
│   │   │   └── service-auth.guard.ts        AI service to backend calls
│   │   ├── filters/
│   │   │   ├── all-exceptions.filter.ts
│   │   │   └── prisma-exception.filter.ts   maps P2002 to 409, P2025 to 404
│   │   ├── interceptors/logging.interceptor.ts
│   │   ├── middleware/request-id.middleware.ts
│   │   ├── dto/
│   │   │   ├── pagination-query.dto.ts
│   │   │   └── paginated-response.ts
│   │   ├── types/authenticated-user.ts      (exists)
│   │   └── utils/timezone.ts                (exists)
│   │
│   ├── database/prisma/                     (exists) prisma.module.ts, prisma.service.ts
│   │
│   ├── modules/                             one folder per business domain
│   │   ├── auth/                            (exists) register, login, JWT
│   │   │   ├── auth.module.ts, auth.controller.ts, auth.service.ts
│   │   │   ├── auth.controller.spec.ts, auth.service.spec.ts
│   │   │   └── dto/  register.dto.ts, login.dto.ts, auth-dto.spec.ts
│   │   ├── users/                           (exists) GET /users/me
│   │   ├── patients/                        (exists) patient profile
│   │   │   ├── patients.module.ts, .controller.ts, .service.ts, .service.spec.ts
│   │   │   └── dto/update-patient-profile.dto.ts
│   │   ├── therapists/                      (exists) profile, specializations
│   │   │   ├── therapists.module.ts, .controller.ts, .service.ts, .service.spec.ts
│   │   │   ├── specializations.controller.ts
│   │   │   └── dto/  update-therapist-profile.dto.ts, list-therapists-query.dto.ts
│   │   ├── matching/                        concern text to recommended therapists
│   │   ├── contact-requests/                patient to therapist requests
│   │   ├── workspaces/
│   │   │   ├── workspaces.module.ts, .controller.ts, .service.ts, .service.spec.ts
│   │   │   ├── workspace-access.service.ts  shared membership check
│   │   │   ├── dto/create-workspace.dto.ts
│   │   │   └── invitations/
│   │   │       ├── invitations.controller.ts, invitations.service.ts
│   │   │       └── dto/accept-invitation.dto.ts
│   │   ├── appointments/
│   │   ├── therapy-sessions/                session metadata and LiveKit room tokens
│   │   ├── chat/                            controller, service, chat.gateway.ts, dto/
│   │   ├── exercises/                       exercises, submissions, feedback
│   │   ├── questionnaires/                  questionnaires, questions, versions
│   │   ├── journals/                        entries, responses, corrections, sharing
│   │   ├── ai-settings/                     patient AI preferences and quiet hours
│   │   ├── check-ins/                       scheduled check-ins and their status
│   │   ├── consent/                         append-only consent records
│   │   ├── reports/                         therapist progress reports
│   │   ├── notifications/                   records, preferences, push dispatch
│   │   │   └── providers/
│   │   ├── admin/
│   │   │   ├── verification/                approve or reject therapists
│   │   │   ├── users/                       suspend, reactivate
│   │   │   └── audit/                       read audit log
│   │   └── health/                          (exists)
│   │
│   ├── jobs/                                BullMQ background work
│   │   ├── jobs.module.ts
│   │   ├── queues/queue.constants.ts
│   │   └── processors/
│   │       ├── appointment-reminder.processor.ts
│   │       ├── check-in.processor.ts
│   │       └── notification-retry.processor.ts
│   │
│   ├── internal/ai-tools/                   endpoints only the AI service may call
│   │   ├── ai-tools.module.ts, ai-tools.controller.ts, ai-tools.service.ts
│   │   └── dto/
│   │
│   └── integrations/                        clients for outside systems
│       ├── ai/          ai.module.ts, ai.client.ts, dto/
│       ├── voice/       voice.module.ts, voice.client.ts
│       ├── livekit/     livekit.module.ts, livekit.service.ts
│       ├── firebase/    firebase.module.ts, firebase.service.ts
│       └── storage/     storage.module.ts, storage.service.ts
│
├── test/
│   ├── jest-e2e.json
│   ├── app.e2e-spec.ts
│   ├── auth.e2e-spec.ts
│   └── helpers/                             test app builder, user factories
├── Dockerfile, .dockerignore                (exists)
├── nest-cli.json, tsconfig.json, tsconfig.build.json, jest.config.ts   (exists)
├── .oxlintrc.json, .prettierrc, prisma.config.ts                       (exists)
└── package.json, .env.example                                          (exists)
```

### 5.1 Module convention

Every module in `src/modules/` has the same shape:

```text
modules/<name>/
├── <name>.module.ts
├── <name>.controller.ts       HTTP only: routes, DTOs, roles
├── <name>.service.ts          business rules and Prisma calls
├── <name>.service.spec.ts     unit tests next to the code
├── dto/                       request validation classes
└── <sub-feature>/             for example workspaces/invitations/
```

### 5.2 Running the tests

The project's `test` script runs Jest with `--experimental-vm-modules`, which is required to load the ESM-only NestJS packages. Always use the npm scripts, not a bare `npx jest`:

```bash
npm test
npm test -- src/common src/modules/auth
```

---

## 6. `services/voice` (Python, FastAPI)

Speech only. Stateless, no database, no stored patient audio.

```text
services/voice/
├── app/
│   ├── main.py
│   ├── api/
│   │   ├── deps.py                          service-token check
│   │   └── routes/
│   │       ├── health.py
│   │       ├── stt.py                       POST /stt
│   │       └── tts.py                       POST /tts
│   ├── core/
│   │   ├── config.py                        settings from environment
│   │   ├── logging.py                       no audio or transcripts in logs
│   │   └── errors.py
│   ├── schemas/
│   │   ├── stt.py
│   │   └── tts.py
│   ├── services/
│   │   ├── stt_service.py
│   │   ├── tts_service.py
│   │   ├── audio_service.py                 format and duration checks, temp file cleanup
│   │   └── language_service.py              English and Amharic handling
│   ├── providers/
│   │   ├── base.py                          provider interfaces
│   │   ├── stt_provider.py
│   │   └── tts_provider.py                  providers swap without touching services
│   └── utils/
│       ├── audio_validation.py
│       └── file_handling.py
├── tests/
│   ├── conftest.py
│   ├── test_health.py
│   ├── test_stt.py
│   ├── test_tts.py
│   └── test_audio.py
├── samples/README.md                        synthetic phrases only
├── docs/
│   ├── provider-evaluation.md
│   ├── api-documentation.md
│   ├── integration-guide.md
│   └── testing-report.md
├── requirements.txt, requirements-dev.txt
├── pyproject.toml                           ruff and pytest configuration
├── Dockerfile, .dockerignore
├── .env.example
└── README.md
```

Every package folder under `app/` and `tests/` also contains an `__init__.py`.

---

## 7. `services/ai` (Python, FastAPI and LangGraph)

The Zemede agent. The structure follows the SRS agent graph (section 6.3) and tool list (section 6.5), with one file per node.

```text
services/ai/
├── app/
│   ├── main.py
│   ├── api/
│   │   ├── deps.py                          service-token check
│   │   └── routes/
│   │       ├── health.py
│   │       ├── sessions.py                  POST /sessions, /{id}/message, /{id}/end
│   │       └── summaries.py                 grounded progress summaries
│   ├── core/
│   │   ├── config.py
│   │   ├── logging.py                       never log patient content
│   │   └── errors.py
│   ├── schemas/                             Pydantic models: requests and validated outputs
│   │   ├── session.py
│   │   ├── message.py
│   │   ├── journal.py                       structured journal, unknown fields allowed
│   │   ├── summary.py
│   │   └── safety.py
│   ├── agent/
│   │   ├── state.py                         conversation state schema
│   │   ├── graph.py                         builds the LangGraph graph
│   │   ├── routing.py                       conditional edges: clarify, continue, finish, crisis
│   │   ├── checkpointer.py                  short-lived session state in Redis with a TTL
│   │   ├── nodes/                           one file per SRS node
│   │   │   ├── initialize_session.py
│   │   │   ├── validate_permissions.py
│   │   │   ├── load_restrictions.py
│   │   │   ├── load_questions.py
│   │   │   ├── load_context.py
│   │   │   ├── select_question.py
│   │   │   ├── generate_response.py
│   │   │   ├── receive_input.py
│   │   │   ├── safety_evaluation.py
│   │   │   ├── analyze_response.py
│   │   │   ├── decide_next_action.py
│   │   │   ├── generate_followup.py
│   │   │   ├── generate_journal.py
│   │   │   ├── validate_journal.py
│   │   │   ├── save_journal.py
│   │   │   ├── crisis_response.py
│   │   │   └── end_session.py
│   │   ├── memory/
│   │   │   ├── short_term.py                current conversation only
│   │   │   └── long_term.py                 retrieval through backend tools, consent-checked
│   │   └── prompts/                         versioned text files, not code
│   │       ├── system.md
│   │       ├── followup.md
│   │       ├── journal.md
│   │       ├── summary.md
│   │       └── crisis.md
│   ├── tools/                               the only way the agent touches patient data
│   │   ├── backend_client.py                authenticated HTTP client for /internal/ai-tools
│   │   ├── get_patient_context.py
│   │   ├── get_patient_preferences.py
│   │   ├── get_journal_questions.py
│   │   ├── get_previous_journals.py
│   │   ├── get_assigned_exercises.py
│   │   ├── save_journal.py
│   │   ├── record_exercise_response.py
│   │   ├── generate_summary.py
│   │   └── end_session.py
│   ├── llm/
│   │   ├── base.py                          provider interface
│   │   └── gemini.py                        replaceable
│   ├── safety/
│   │   ├── policies.py                      what Zemede must never do: diagnose, prescribe
│   │   ├── crisis_workflow.py               predefined response, clinically reviewed
│   │   └── disclaimers.py
│   └── utils/
├── tests/
│   ├── conftest.py
│   ├── unit/                                nodes, routing, validators
│   ├── graph/                               end-to-end conversation flows with a fake LLM
│   └── security/                            prompt injection, cross-patient isolation
├── evals/
│   ├── datasets/                            synthetic cases: normal, follow-up, incomplete, safety
│   ├── run_evals.py
│   └── checklist.md                         expected results
├── docs/
│   ├── state-schema.md
│   ├── graph-flow.md
│   ├── safety-behavior.md
│   └── prompt-changelog.md
├── requirements.txt, requirements-dev.txt, pyproject.toml
├── Dockerfile, .dockerignore, .env.example
└── README.md
```

**Rules for this service**

- It never connects to PostgreSQL. All patient data access goes through `tools/`.
- Prompts are files in `agent/prompts/`, reviewed like code and listed in `docs/prompt-changelog.md`.
- Tests and evals use a fake LLM. No real API calls in CI.
- Test data is synthetic only (SRS section 13.7).

---

## 8. `infra/`

Deployment configuration only. Dockerfiles stay in each service folder, and the compose files stay at the repository root.

```text
infra/
├── nginx/
│   ├── nginx.conf
│   ├── conf.d/
│   │   └── efoy.conf                        / to api:3000, WebSocket upgrade for /socket.io;
│   │                                        ai and voice are not exposed publicly
│   └── snippets/
│       ├── security-headers.conf
│       ├── ssl-params.conf
│       └── rate-limit.conf
├── certbot/
│   ├── README.md                            Let's Encrypt setup
│   └── renew.sh
├── redis/
│   └── redis.conf                           persistence, password, memory limit
├── livekit/
│   └── livekit.yaml                         only if self-hosting instead of LiveKit Cloud
├── scripts/
│   ├── setup-vps.sh                         Docker install, firewall rules, non-root user
│   ├── deploy.sh                            pull images, migrate, restart, health check
│   ├── rollback.sh
│   ├── backup-db.sh                         pg_dump to storage with retention
│   ├── restore-db.sh
│   └── healthcheck.sh
├── env/
│   └── production.env.example               all production variables, no values
└── README.md                                how the pieces fit on one VPS
```

**Rules**

- Never commit certificates, real `.env` files or backup dumps. Add them to the root `.gitignore`.
- Runbooks (deploy, rollback, backup and restore, incident handling) live in `docs/operations/`, so `infra/` stays pure configuration.

---

## 9. `.github/`

```text
.github/
├── workflows/
│   ├── api-ci.yml            on changes to services/api/**:
│   │                         install, lint (oxlint), prisma validate, build,
│   │                         unit tests, e2e tests against a throwaway Postgres service
│   ├── voice-ci.yml          on changes to services/voice/**: ruff, pytest
│   ├── ai-ci.yml             on changes to services/ai/**: ruff, pytest,
│   │                         evals with a fake LLM
│   ├── openapi-export.yml    on merge to main: run export-openapi and publish
│   │                         docs/api/openapi.json for web and mobile
│   ├── docker-publish.yml    on version tags: build api, voice and ai images, push to GHCR
│   ├── deploy.yml            manual trigger: SSH to the VPS, run deploy.sh,
│   │                         check health, roll back on failure
│   └── security.yml          weekly: npm audit, pip-audit, CodeQL, secret scan
├── actions/
│   ├── setup-node-api/action.yml            Node 24 and npm cache, shared by api jobs
│   └── setup-python/action.yml              Python 3.12 and pip cache, shared by python jobs
├── CODEOWNERS                               ownership per folder (section 10)
├── dependabot.yml                           npm, pip, docker, github-actions
├── pull_request_template.md                 what changed, how tested, checklist
└── ISSUE_TEMPLATE/
    ├── task.md
    └── bug_report.md
```

**Behaviour**

- **Path filters:** each service workflow runs only when its own folder changes. A voice change does not rebuild the API.
- **Node version:** CI uses Node 24, matching the Dockerfile and the Jest requirement for ESM-only NestJS packages.
- **Secrets:** deploy needs `VPS_HOST`, `VPS_USER` and `VPS_SSH_KEY` in GitHub Secrets. Image publishing uses the built-in `GITHUB_TOKEN`.
- **Branch protection:** require the matching service CI to pass before merging into `main`. No direct pushes. All work goes through feature branches and pull requests.

---

## 10. Folder ownership

| Folder | Owner |
|---|---|
| `services/api` core: `auth`, `users`, `patients`, `therapists`, `workspaces`, `journals`, `exercises`, `questionnaires`, `check-ins`, `consent`, `admin`, `prisma/` | Robel |
| `services/api`: `chat`, `appointments`, `therapy-sessions`, `notifications`, `jobs/`, `integrations/livekit`, `integrations/firebase` | Tsion |
| `services/voice` | Efrata |
| `services/ai` | Gelila |
| `infra/`, `.github/workflows` | Shared. Robel and Tsion for deployment, each owner for their own service CI |

**Where Tsion's planned folders go**

Her guide places several folders directly under `src/`. To keep one pattern, they move as follows:

| Planned folder | Location |
|---|---|
| `chat/`, gateway in `communication/` | `src/modules/chat/` |
| `appointments/` | `src/modules/appointments/` |
| `notifications/` | `src/modules/notifications/` |
| `scheduler/` | `src/jobs/` |
| `integrations/livekit`, `integrations/firebase` | stays in `src/integrations/` |

---

## 11. Order of work


1. Add CORS, Swagger, environment validation, the exception filter and the pagination DTO.
2. Add `.github/workflows/api-ci.yml` so every pull request runs lint, tests and build.
3. Therapist listing with filters and pagination.
4. The `workspaces` module with the shared `WorkspaceAccessService`. Most later features depend on it.
5. Admin verification and the admin seed, so therapists can be approved end to end.
6. Contact requests, appointments, exercises and journals, in the order of the sprint plan.
7. `voice` and `ai` services into the compose file as they become ready.
8. `infra/` and the deploy workflow before the first deployment to the VPS.
