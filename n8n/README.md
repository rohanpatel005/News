# n8n Cloud Integration Guide

This directory contains two complete, importable n8n workflow definitions configured for the `Asia/Kolkata` timezone:

1. [AI-News-Daily-Pipeline.json](./AI-News-Daily-Pipeline.json) — Runs daily at **08:00 AM IST** (`0 8 * * *`). Reads all 9 verified RSS/Atom feeds, normalizes and deduplicates items, checks PostgreSQL for cross-day duplicates, analyzes eligible articles via the Gemini Interactions API, saves analyzed articles to PostgreSQL, and sends the daily briefing via Gmail.
2. [Learn-Grow-Weekly-Posts.json](./Learn-Grow-Weekly-Posts.json) — Runs every **Tuesday & Friday at 09:00 AM IST** (`0 9 * * 2,5`). Queries the past 7 days of unused analyzed articles, selects the highest-value technical topic, generates a 250–400 word Learn & Grow draft via Gemini, stores it with `status='DRAFT'`, and emails the draft for human review.

---

## Credentials to Configure Manually in n8n Cloud

Before activating either workflow, configure these credentials and environment variables inside your n8n Cloud workspace:

| Credential / Variable | Where in n8n | Purpose |
|---|---|---|
| **PostgreSQL Account** | Credentials → Postgres | Host, database, user, password, SSL for your hosted PostgreSQL instance |
| **Gmail OAuth2 Account** | Credentials → Gmail OAuth2 API | Google Cloud OAuth2 Client ID & Secret with `gmail.send` scope |
| `GEMINI_API_KEY` | Settings → Variables / Env | Google AI Studio / Gemini API key sent in `x-goog-api-key` header |
| `RECIPIENT_EMAIL` | Settings → Variables / Env | Target engineer email address for daily briefings and post drafts |

---

## Alternative Thin-Trigger Pattern (Backend-Orchestrated)

If you prefer n8n Cloud solely as an external scheduler calling your Render/Node.js backend (so all SSRF checks, Zod schemas, and retry logic live in one TypeScript codebase):
- Add an **HTTP Request** node in n8n pointing to `POST https://<your-backend-host>/api/automation/trigger`
- Header: `X-N8N-Webhook-Secret: <N8N_WEBHOOK_SECRET>`
- JSON Body: `{ "workflow": "daily-news-collection", "triggerType": "N8N" }` (or `"daily-email-digest"`, `"weekly-learn-grow-posts"`).
