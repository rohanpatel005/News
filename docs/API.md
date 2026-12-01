# REST API Reference

Base URL: `http://localhost:4000/api`

## Authentication

All `/api/*` endpoints except `GET /api/health` require one of:
- `Authorization: Bearer <API_AUTH_TOKEN>`
- `X-API-Key: <API_AUTH_TOKEN>`
- `X-N8N-Webhook-Secret: <N8N_WEBHOOK_SECRET>`

All responses follow:
```json
{ "success": true, "data": ... }
```
or on error:
```json
{ "success": false, "error": { "code": "...", "message": "..." } }
```

---

## Health & Dashboard
- `GET /api/health` — Public health & integration readiness check (DB connectivity, Gemini/Email/n8n flags; never exposes secrets).
- `GET /api/dashboard` — Aggregated KPIs, 7-day charts, category distribution, execution status, and Top 5 AI stories.

## News
- `GET /api/news?page=1&limit=12&search=&category=ALL&minScore=&dateFrom=&dateTo=` — Paginated, searchable, filterable articles.
- `GET /api/news/top` — Top 5 analyzed articles ordered by importance & relevance score.
- `GET /api/news/:id` — Detailed article record including Gemini analysis and linked posts.
- `POST /api/news/collect` — Triggers RSS collection, normalization, deduplication, filtering, DB persistence, and Gemini analysis.
- `POST /api/news/:id/analyze` — Runs Gemini structured analysis on a single article.
- `POST /api/news/analyze-pending` — Analyzes up to 20 unanalyzed articles.

## News Sources
- `GET /api/sources` — Lists all RSS/Atom sources with health metrics.
- `POST /api/sources` — Adds a new source (`name`, `feedUrl`, `category`, `isEnabled`, `notes`). Enforces SSRF URL syntax validation.
- `PUT /api/sources/:id` — Updates source properties or toggles `isEnabled`.
- `DELETE /api/sources/:id` — Removes a source.
- `POST /api/sources/:id/test` — Performs SSRF-guarded live fetch & XML parse, returning sample items.

## Learning Recommendations
- `GET /api/learning?difficulty=ALL&category=ALL` — Returns structured engineering learning tracks extracted from analyzed news.

## Learn & Grow Posts
- `GET /api/posts?status=ALL` — Lists generated posts (`DRAFT`, `APPROVED`, `PUBLISHED`, `REJECTED`).
- `GET /api/posts/:id` — Fetches single post with source article metadata.
- `POST /api/posts/generate` — Generates a 250–400 word 5-section draft from the best unused article of the last 7 days (or optional `{ articleId }`).
- `PUT /api/posts/:id` — Edits post `title` and/or `content`.
- `POST /api/posts/:id/approve` — Marks draft as `APPROVED`.
- `POST /api/posts/:id/publish` — Records manual publication (`PUBLISHED`). Never auto-publishes externally.
- `POST /api/posts/:id/reject` — Marks draft as `REJECTED`.
- `POST /api/posts/:id/regenerate` — Regenerates draft content for the linked article via Gemini.

## Automation & Logs
- `GET /api/automation/status` — Returns workflow configs, next scheduled execution, last run, and integration flags.
- `GET /api/automation/executions?limit=50&workflowName=ALL` — Execution audit log history.
- `POST /api/automation/trigger` — Manually or via n8n triggers `{ workflow: "daily-news-collection" | "daily-email-digest" | "weekly-learn-grow-posts" | "ai-analysis", triggerType: "MANUAL" | "N8N" }`.
- `POST /api/automation/test-email` — Sends a verification email (optional `{ recipientEmail }`).
- `PATCH /api/automation/workflows/:name` — Enables/disables a scheduled workflow (`{ isEnabled: boolean }`).

## Settings
- `GET /api/settings` — Fetches user digest & post generation preferences.
- `PUT /api/settings` — Updates recipient email, timezone, digest time/max stories, min score, preferred categories, and toggles.
