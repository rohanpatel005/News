# Implementation Plan & Task Tracker (`TASKS.md`)

## Phase 1: Architecture, Repository Inspection & Monorepo Setup
- [x] Inspect workspace and verify local runtime (`Node v24.14.1`, `npm 11.11.0`, `PostgreSQL 18`)
- [x] Verify live RSS feed URLs for initial 9 sources (confirmed Anthropic lacks official RSS; verified community RSS mirror)
- [x] Create `ARCHITECTURE.md` and `TASKS.md`
- [x] Initialize root `package.json`, `.env.example`, `.gitignore`
- [x] Initialize `backend/` (TypeScript, Express, Zod, Prisma, Vitest) and `frontend/` (Vite, React, TS, Tailwind, Recharts, TanStack Query, Lucide)

## Phase 2: PostgreSQL Schema & Prisma Models
- [x] Author `backend/prisma/schema.prisma` (`User`, `NewsSource`, `Article`, `AutomationExecution`, `Post`, `UserSettings`, `WorkflowConfig`)
- [x] Add foreign keys, unique constraints (`canonicalUrl`), and performance indexes
- [x] Create initial Prisma migration (`20261201000000_init`) and `seed.ts` with verified 9 news sources + default user/settings + workflow configs

## Phase 3 & 4: News Source Management, RSS Collection, Normalization & Deduplication
- [x] Implement `ssrf.ts`, `retry.ts`, `crypto.ts`, `logger.ts`, `env.ts`
- [x] Implement `NewsFetcherService` (SSRF-safe HTTP fetching with redirect re-validation, timeout, retries)
- [x] Implement `RSSParserService` (RSS 2.0, Atom, arXiv RDF)
- [x] Implement `ArticleNormalizerService` (canonical URLs, HTML stripping, date normalization)
- [x] Implement `DuplicateDetectionService` (intra-batch + DB lookup)
- [x] Implement `NewsFilteringService` (relevance & quality filter)
- [x] Implement `NewsStorageService` (transactional save + source status update)
- [x] Implement `NewsCollectionOrchestrator` & `/api/sources`, `/api/news` endpoints
- [x] Unit test normalizer, deduplication, filtering, and SSRF guard

## Phase 5: Gemini Integration & Structured AI Analysis
- [x] Implement `GeminiClient` using `@google/genai` (`gemini-4-hydrogen`, Interactions API, JSON schema `response_format`, retry/backoff)
- [x] Implement `NewsAnalysisService` with Zod validation for all 12 categories, scores, verification status, and learning recommendations
- [x] Add prompt-injection hardening & graceful retry on malformed JSON
- [x] Wire `POST /api/news/:id/analyze` & batch analysis after collection
- [x] Unit test Zod validation & retry/fence stripping logic

## Phase 6: Daily Email Digest
- [x] Implement `EmailService` with Gmail OAuth2 (`XOAUTH2`) + Nodemailer SMTP fallback
- [x] Build responsive HTML & text templates for `AI & Technology Daily Briefing – [Date]`
- [x] Support configurable recipient, delivery time, preferred categories, max stories, min importance score, enable toggle
- [x] Wire `POST /api/automation/test-email` and daily digest trigger

## Phase 7: Weekly Learn & Grow Post Generator
- [x] Implement `WeeklyPostGeneratorService` (7-day lookback, exclude previously used articles, topic selection, Gemini 250–400 word 5-section post generation, DB draft save, email notification)
- [x] Implement `/api/posts` endpoints (`GET`, `GET /:id`, `POST /generate`, `PUT /:id`, `POST /approve`, `POST /publish`, `POST /reject`, `POST /regenerate`)
- [x] Guarantee posts are never auto-published to external channels

## Phase 8: Frontend UI/UX (SaaS Dashboard)
- [x] Configure Tailwind dark navy/charcoal theme + UI primitives
- [x] Build responsive sidebar navigation (8 modules) + API key configuration modal
- [x] Build Dashboard page (KPIs, 4 Recharts visualizations, Today's Top AI Stories)
- [x] Build AI News page (search, category/date/score filters, pagination, detail modal, manual analyze)
- [x] Build News Sources page (CRUD, enable/disable toggle, live Test RSS Feed button, health stats)
- [x] Build Learning Recommendations page (difficulty, prerequisites, practical exercises, docs links)
- [x] Build Learn & Grow Posts page (markdown preview/editor, approve/publish/reject/regenerate, history)
- [x] Build Automation & Execution Logs pages (workflow controls, manual triggers, test email, logs table)
- [x] Build Settings page (email, timezone, schedule, categories, min score)

## Phase 9: n8n Cloud Integration & Workflows
- [x] Implement `SchedulerService` (Asia/Kolkata cron schedules + next execution tracking)
- [x] Create `n8n/AI-News-Daily-Pipeline.json` (importable workflow JSON)
- [x] Create `n8n/Learn-Grow-Weekly-Posts.json` (importable workflow JSON)
- [x] Document n8n credentials and setup in `n8n/README.md`

## Phase 10: Testing, Security Audit, Documentation & Verification
- [x] Run backend unit & API tests (`vitest`)
- [x] Run backend and frontend TypeScript typechecks and builds
- [x] Validate n8n workflow JSON files & complete `README.md`, `docs/API.md`, `.env.example`
