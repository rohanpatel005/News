# AI Tech News Automation Platform (PulseAI)

A production-quality full-stack platform that automatically discovers global AI & software engineering news from verified RSS/Atom feeds, analyzes and ranks stories with **Google Gemini** (`@google/genai`), delivers daily morning email briefings, generates two weekly **"Learn & Grow"** technical post drafts for human approval, and integrates with **n8n Cloud**.

---

## Key Capabilities

- **Modular RSS Ingestion Pipeline**: `NewsFetcherService` (with SSRF DNS/IP protection & redirect validation), `RSSParserService`, `ArticleNormalizerService`, `DuplicateDetectionService` (intra-batch + PostgreSQL cross-day dedup), `NewsFilteringService`, and `NewsStorageService`.
- **Google Gemini Structured Analysis**: Categorizes into 12 engineering domains, produces 50–80 word factual summaries, technical innovation breakdowns, backend/AI impact, verification status, importance/relevance scores (1–10), and hands-on learning recommendations—validated strictly with Zod.
- **Daily Email Digest (08:00 AM IST)**: Responsive HTML + plain text briefing via Gmail OAuth2 or Nodemailer SMTP fallback.
- **Weekly Learn & Grow Post Generator (Tue & Fri 09:00 AM IST)**: Selects the top unused technical development from the last 7 days, generates a 250–400 word 5-section post (`What happened?`, `What is technically new?`, `Why should developers care?`, `Practical learning`, `Conclusion` + `Source:`), saves as `DRAFT`, and emails for human review/edit/approval (never auto-published).
- **Modern Dark SaaS Dashboard**: Built with React, TypeScript, Vite, Tailwind CSS, TanStack Query, Recharts, and Lucide icons.
- **n8n Cloud Workflows**: Importable JSON workflows in [`n8n/`](./n8n/) using `Asia/Kolkata` timezone.

---

## Verified Initial News Sources

1. **OpenAI News** — `https://openai.com/news/rss.xml`
2. **Google AI** — `https://blog.google/technology/ai/rss/`
3. **Anthropic** — `https://raw.githubusercontent.com/Olshansk/rss-feeds/main/feeds/feed_anthropic_news.xml` *(Anthropic does not publish an official RSS feed; verified community RSS mirror)*
4. **Hugging Face** — `https://huggingface.co/blog/feed.xml`
5. **TechCrunch AI** — `https://techcrunch.com/category/artificial-intelligence/feed/`
6. **The Verge** — `https://www.theverge.com/rss/index.xml`
7. **Ars Technica** — `https://arstechnica.com/feed/`
8. **arXiv CS.AI** — `https://rss.arxiv.org/rss/cs.AI`
9. **arXiv CS.LG** — `https://rss.arxiv.org/rss/cs.LG`

---

## Local Setup

### 1. Prerequisites
- Node.js `>= 20` (tested on `v24.14.1`)
- PostgreSQL `>= 15` (tested with PostgreSQL 18)
- Google Gemini API Key (`GEMINI_API_KEY`)
- Gmail OAuth2 credentials or SMTP credentials for email delivery

### 2. Configure Environment
Copy `.env.example` to `.env` (or `backend/.env`) and fill in your credentials:
```bash
cp .env.example .env
```

### 3. Install Dependencies & Initialize Database
```bash
npm install
npm --prefix backend install
npm --prefix frontend install

# Generate Prisma Client, apply migrations, and seed the 9 verified RSS sources
npm run db:generate
npm run db:migrate
npm run db:seed
```

### 4. Run in Development
```bash
npm run dev
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:4000/api` (Health check: `http://localhost:4000/api/health`)

> In the web UI sidebar, click **Configure API Key** and enter your `API_AUTH_TOKEN` (defaults in dev to `dev-local-api-token-change-in-production` if `API_AUTH_TOKEN` is left at the default).

### 5. Run Tests & Production Builds
```bash
npm test
npm run build
```

---

## Production Deployment (Unified Full-Stack on Vercel)

This repository is configured via root [vercel.json](./vercel.json), [package.json](./package.json) workspaces, and [api/index.ts](./api/index.ts) so the **entire application** (React frontend + Express API + Prisma + Vercel Cron) deploys as a **single Vercel project**.

> **Important Vercel Setting:** In **Vercel → Project Settings → General → Root Directory**, leave it **blank / `.`** (do **not** set it to `backend` or `frontend`).

---

## Docker Deployment (Full Stack via Docker Compose)

Run PostgreSQL, Backend API, and Nginx-served Frontend in one command:
```bash
# Ensure .env exists (copied from .env.example with your GEMINI_API_KEY & secrets)
docker compose up -d --build
```
- **Frontend:** `http://localhost:8080`
- **Backend API:** `http://localhost:4000/api/health`
- **PostgreSQL:** `localhost:5432`
- Prisma migrations run automatically on backend container startup (`npx prisma migrate deploy`), and the 9 initial RSS feeds auto-bootstrap on first API request.

### 1. Prepare a Hosted PostgreSQL Database
Create a free PostgreSQL database on **Neon** or **Supabase**, copy the pooled connection string (`DATABASE_URL`), and push the schema once from your machine:
```bash
DATABASE_URL="postgresql://..." npx prisma db push --schema=backend/prisma/schema.prisma
```
*(Initial 9 RSS sources, workflow configs, and default settings auto-bootstrap automatically on the first API request via `ensureInitialSeedData()`.)*

### 2. Deploy to Vercel
Import the repository into Vercel (keep **Root Directory** as `.`). Vercel automatically uses `npm run vercel-build` and outputs `frontend/dist` while serving `/api/*` via `api/index.ts`.

Add these **Environment Variables** in Vercel Project Settings:
- `NODE_ENV` = `production`
- `ALLOW_DEV_OPEN_AUTH` = `false`
- `CORS_ORIGIN` = `https://<your-project>.vercel.app`
- `DATABASE_URL` = `<your Neon/Supabase Postgres URL>`
- `API_AUTH_TOKEN` = `<random 64-char hex secret>`
- `N8N_WEBHOOK_SECRET` = `<random 64-char hex secret>`
- `CRON_SECRET` = `<random 64-char hex secret>`
- `ENCRYPTION_KEY` = `<random 64-char hex secret>`
- `GEMINI_API_KEY` = `<your Google AI Studio Gemini key>`
- `GEMINI_MODEL` = `gemini-4-hydrogen`
- `GOOGLE_CLIENT_ID` = `<your Google OAuth Client ID>`
- `GOOGLE_CLIENT_SECRET` = `<your Google OAuth Client Secret>`
- `GMAIL_USER` = `<your sender Gmail address>` *(or configure `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`)*
- `GOOGLE_REFRESH_TOKEN` = `<your Gmail OAuth2 refresh token>`
- `EMAIL_FROM` = `"AI Tech News Briefing <your-email@gmail.com>"`
- `DEFAULT_RECIPIENT_EMAIL` = `<your recipient email>`

### 3. Scheduled Automation on Vercel (or n8n Cloud)
- [vercel.json](./vercel.json) already schedules `/api/cron/daily` (`30 2 * * *` UTC = 08:00 AM IST) and `/api/cron/weekly` (`30 3 * * 2,5` UTC = 09:00 AM IST Tue & Fri).
- If you prefer **n8n Cloud** instead, import [`n8n/AI-News-Daily-Pipeline.json`](./n8n/AI-News-Daily-Pipeline.json) and [`n8n/Learn-Grow-Weekly-Posts.json`](./n8n/Learn-Grow-Weekly-Posts.json) (see [`n8n/README.md`](./n8n/README.md)).

---

## Documentation
- [ARCHITECTURE.md](./ARCHITECTURE.md) — System design, data flows, and security controls
- [TASKS.md](./TASKS.md) — Phased implementation tracker
- [docs/API.md](./docs/API.md) — Complete REST API reference
- [n8n/README.md](./n8n/README.md) — n8n Cloud credential & workflow guide
