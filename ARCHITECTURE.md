# System Architecture — AI Tech News Automation Platform

## 1. Overview

The **AI Tech News Automation Platform** is a full-stack TypeScript application built for backend and AI engineers who curate daily AI/engineering news and publish two technical **Learn & Grow** posts every week. It pairs a modular Express + PostgreSQL/Prisma backend with a React + Vite + Tailwind/Shadcn UI dashboard, Google Gemini (`@google/genai`) structured intelligence, Nodemailer (Gmail OAuth2 / SMTP) email delivery, and importable n8n Cloud workflows.

---

## 2. High-Level Architecture

```
+-------------------------------------------------------------------------+
|                           React + Vite Frontend                         |
|  Dashboard | AI News | Sources | Learning | Posts | Automation | Logs   |
+------------------------------------+------------------------------------+
                                     | HTTPS / REST JSON (X-API-Key / Bearer)
                                     v
+-------------------------------------------------------------------------+
|                        Node.js + Express Backend                        |
|                                                                         |
|  Routes -> Validation (Zod) -> Controllers -> Domain Services           |
|                                                                         |
|  +---------------------------+    +----------------------------------+  |
|  |   News Collection Engine  |    |      AI Analysis & Generation    |  |
|  | - NewsFetcherService      |    | - GeminiClient (@google/genai)   |  |
|  | - RSSParserService        |--->| - NewsAnalysisService            |  |
|  | - ArticleNormalizerService|    | - WeeklyPostGeneratorService     |  |
|  | - DuplicateDetectionSvc   |    +----------------+-----------------+  |
|  | - NewsFilteringService    |                     |                    |
|  | - NewsStorageService      |                     v                    |
|  +-------------+-------------+    +----------------------------------+  |
|                |                  |        Delivery & Scheduling     |  |
|                |                  | - EmailService (Gmail OAuth2/SMTP|  |
|                |                  | - SchedulerService (cron + n8n)  |  |
|                |                  +----------------+-----------------+  |
+----------------+-----------------------------------+--------------------+
                 |                                   |
                 v                                   v
+--------------------------------+     +----------------------------------+
|     PostgreSQL + Prisma ORM    |     |        External Integrations     |
| - User / UserSettings          |     | - Google Gemini API              |
| - NewsSource                   |     | - RSS / Atom Feeds (with SSRF    |
| - Article                      |     |   guard)                         |
| - Post                         |     | - Gmail OAuth2 / SMTP            |
| - AutomationExecution          |     | - n8n Cloud (Webhooks & JSON)    |
| - WorkflowConfig               |     +----------------------------------+
+--------------------------------+
```

---

## 3. Repository Structure

```
News Platform/
├── ARCHITECTURE.md
├── TASKS.md
├── README.md
├── .env.example
├── package.json
├── docs/
│   └── API.md
├── n8n/
│   ├── AI-News-Daily-Pipeline.json
│   ├── Learn-Grow-Weekly-Posts.json
│   └── README.md
├── backend/
│   ├── package.json
│   ├── tsconfig.json
│   ├── vitest.config.ts
│   ├── prisma/
│   │   ├── schema.prisma
│   │   ├── seed.ts
│   │   └── migrations/
│   └── src/
│       ├── index.ts
│       ├── app.ts
│       ├── config/
│       │   ├── env.ts
│       │   └── logger.ts
│       ├── lib/
│       │   ├── prisma.ts
│       │   ├── crypto.ts
│       │   ├── ssrf.ts
│       │   └── retry.ts
│       ├── middleware/
│       │   ├── auth.ts
│       │   ├── validate.ts
│       │   └── errorHandler.ts
│       ├── services/
│       │   ├── rss/
│       │   │   ├── NewsFetcherService.ts
│       │   │   ├── RSSParserService.ts
│       │   │   ├── ArticleNormalizerService.ts
│       │   │   ├── DuplicateDetectionService.ts
│       │   │   ├── NewsFilteringService.ts
│       │   │   ├── NewsStorageService.ts
│       │   │   └── NewsCollectionOrchestrator.ts
│       │   ├── ai/
│       │   │   ├── GeminiClient.ts
│       │   │   ├── NewsAnalysisService.ts
│       │   │   └── WeeklyPostGeneratorService.ts
│       │   ├── email/
│       │   │   ├── EmailService.ts
│       │   │   └── templates.ts
│       │   └── automation/
│       │       └── SchedulerService.ts
│       ├── controllers/
│       └── routes/
└── frontend/
    ├── package.json
    ├── tsconfig.json
    ├── vite.config.ts
    ├── index.html
    └── src/
        ├── main.tsx
        ├── App.tsx
        ├── index.css
        ├── lib/
        │   ├── api.ts
        │   └── utils.ts
        ├── types/
        ├── components/
        │   ├── ui/
        │   └── layout/
        └── pages/
            ├── DashboardPage.tsx
            ├── NewsPage.tsx
            ├── SourcesPage.tsx
            ├── LearningPage.tsx
            ├── PostsPage.tsx
            ├── AutomationPage.tsx
            ├── LogsPage.tsx
            └── SettingsPage.tsx
```

---

## 4. Data Flow & Key Workflows

### 4.1 Daily News Collection & AI Analysis (08:00 AM IST)
1. Triggered by n8n Cloud Schedule (`0 8 * * *` Asia/Kolkata) calling `POST /api/automation/trigger` (or directly in n8n via `AI-News-Daily-Pipeline.json`) or app-side `SchedulerService`.
2. `NewsCollectionOrchestrator` loads all enabled `NewsSource` rows.
3. For each source:
   - `NewsFetcherService` validates URL against SSRF rules (DNS + IP range checks) and fetches XML/Atom with timeout & exponential retry.
   - `RSSParserService` parses RSS 2.0 / Atom / RDF (arXiv) items.
   - `ArticleNormalizerService` strips tracking query parameters (`utm_*`, `ref`, `fbclid`), sanitizes HTML, and normalizes dates & publisher fields.
   - `DuplicateDetectionService` removes intra-batch duplicates (canonical URL + normalized title fingerprint) and queries PostgreSQL for existing `canonicalUrl` values.
   - `NewsFilteringService` filters out non-technical spam, empty entries, or stale items outside the collection window.
   - `NewsStorageService` inserts new articles inside a database transaction (`skipDuplicates: true`) and updates source health metrics.
4. Eligible unanalyzed articles are sent to `NewsAnalysisService`:
   - Calls Gemini (`gemini-4-hydrogen` via `@google/genai` Interactions API) with strict `response_format` JSON schema and prompt-injection isolation (`<article_data>` delimiters + explicit system instruction rules).
   - Validates JSON against a strict Zod schema; retries malformed outputs up to 2 times.
   - Persists category, 50–80 word summary, `technicalInnovation`, `whyItMatters`, `backendImpact`, `aiEngineerImpact`, `learningRecommendation` (+ difficulty, prerequisites, exercise, docs URL), `importanceScore`, `relevanceScore`, and `verificationStatus`.

### 4.2 Daily Email Digest (08:00 AM IST)
1. Selects analyzed articles from the last 24 hours matching user `preferredCategories` and `>= minimumImportanceScore`, sorted by `importanceScore` and `relevanceScore`.
2. Renders a responsive HTML briefing (`AI & Technology Daily Briefing – [Date]`).
3. Dispatches via Gmail OAuth2 (`nodemailer` XOAUTH2) or SMTP fallback.

### 4.3 Weekly Learn & Grow Post Generator (Tue & Fri 09:00 AM IST)
1. Queries analyzed articles from the past 7 days whose IDs have **not** been used in any prior `Post`.
2. Ranks candidates by `importanceScore`, `relevanceScore`, and primary/official source preference.
3. Sends topic metadata and article content to Gemini with strict word-count (250–400 words) and 5-section structure rules (`What happened?`, `What is technically new?`, `Why should developers care?`, `Practical learning`, `Conclusion`, plus `Source:` URL).
4. Saves as `DRAFT` in `Post`, emails the draft to the configured recipient for human review, and **never** auto-publishes externally.

---

## 5. External Credentials & Integrations

All credentials are configured via environment variables (`.env` / hosting provider secrets / n8n Credentials) and never committed or exposed in API responses:

| Integration | Variables / Credentials | Purpose |
|---|---|---|
| PostgreSQL | `DATABASE_URL` | Primary relational store via Prisma |
| Google Gemini API | `GEMINI_API_KEY`, `GEMINI_MODEL` | Structured news analysis & post generation |
| Gmail OAuth2 | `GMAIL_USER`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN` | Primary email delivery |
| SMTP Fallback | `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` | Fallback email transport |
| App Security | `API_AUTH_TOKEN`, `N8N_WEBHOOK_SECRET`, `ENCRYPTION_KEY`, `CORS_ORIGIN` | API auth, webhook HMAC/secret check, encryption |
| n8n Cloud | `N8N_API_URL`, `N8N_API_KEY`, `N8N_DAILY_WEBHOOK_URL`, `N8N_WEEKLY_WEBHOOK_URL` | Optional remote workflow status & trigger |

---

## 6. Security & Reliability Controls

- **SSRF Protection**: User-supplied RSS URLs are checked before every request: HTTPS/HTTP only, no credentials in URL, DNS resolution verified against private/loopback/link-local/reserved IPv4 & IPv6 CIDRs, redirect targets re-validated.
- **Prompt Injection Defense**: Article title/description/content are wrapped as untrusted data blocks with explicit system instructions forbidding instruction execution from article text and forbidding fabricated benchmarks/claims.
- **Auth & Secret Protection**: All `/api/*` routes (except `/api/health`) require `Authorization: Bearer <API_AUTH_TOKEN>` or `X-API-Key` (or `X-N8N-Webhook-Secret` for automation webhooks). Secrets are redacted from structured logs and never returned to the frontend.
- **Rate Limiting & Timeouts**: Express rate limiter on API and trigger endpoints; Axios/Gemini requests enforce strict timeouts and exponential backoff retries.
- **Idempotency**: `Article.canonicalUrl` unique index + `createMany({ skipDuplicates: true })` guarantees safe re-runs.
