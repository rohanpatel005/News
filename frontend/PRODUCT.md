# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Software engineers, AI engineers, and technical leads monitoring daily artificial intelligence breakthroughs, model releases, research papers, and weekly engineering "Learn & Grow" summaries in local development and on Vercel.

## Product Purpose

PulseAI discovers, filters, enriches, and displays strictly AI-related news from verified RSS/Atom feeds with direct links to the original source, provides an always-accessible Run Controller to fetch the latest AI news on demand, and supports structured Gemini analysis, daily email briefings, and human-approved "Learn & Grow" technical drafts.

## Positioning

Unlike generic tech aggregators, PulseAI enforces an AI-only content pipeline (rejecting general tech, gadgets, and non-AI stories), surfaces latest fetched AI news immediately with clickable source links, and enriches stories with structured Gemini engineering impact and actionable learning exercises.

## Operating Context

Used across desktop and mobile browsers in local dev (`npm run dev`) and Vercel serverless deployment (`/api/*` + Vite SPA). Primary actions are running the AI news collection workflow, browsing/filtering the latest AI articles and opening their original source URLs, managing RSS sources, inspecting automation execution logs, and reviewing Learn & Grow drafts.

## Capabilities and Constraints

- Always-visible Run Controller on Dashboard, AI News, and Automation views—never hidden behind API/database error states.
- AI-only news filtering across RSS ingestion, n8n workflow definitions, and API queries so only AI-related content is displayed.
- Every displayed news item includes a direct, clickable link redirecting safely to the original source (`canonicalUrl`, `target="_blank" rel="noopener noreferrer"`).
- Latest news displays immediately after collection even if Gemini analysis is still running, unconfigured, or timed out (especially within Vercel's 60-second serverless limit), with automatic or on-demand Gemini enrichment.
- Graceful handling when local PostgreSQL is unavailable/unconfigured (clear status/setup guidance plus live RSS fallback preview so the Run Controller and latest AI news remain usable).
- Weekly Learn & Grow posts always stay in human-in-the-loop review and are never auto-published.

## Brand Commitments

- Name: PulseAI
- Pinned visual direction: Warm Retro Print & Analog Newsroom (aged cream paper ground, dark editorial ink, burnt orange / vermilion and sage green accents).
- Timezone reference: Asia/Kolkata (IST).

## Evidence on Hand

- 9 seeded RSS/Atom feeds in `backend/src/lib/bootstrap.ts` and `backend/prisma/seed.ts` (OpenAI News, Google AI, Anthropic mirror, Hugging Face, TechCrunch AI, The Verge, Ars Technica, arXiv CS.AI, arXiv CS.LG).
- Existing Prisma schema (`backend/prisma/schema.prisma`), Express API (`backend/src/routes/index.ts`), and React + Tailwind v4 SPA (`frontend/src/`).

## Product Principles

1. **Controls Never Vanish**: The Run Controller and core navigation remain visible and actionable even when backend queries fail or databases are empty.
2. **AI-Only Signal**: Ingestion and display strictly focus on artificial intelligence, LLMs, agents, ML research, and AI developer tooling.
3. **Immediate News, Progressive AI Depth**: Fetched AI articles and their source links render right away; Gemini scoring and analysis enrich them progressively without blocking display.
4. **Source Transparency**: Every headline, summary, and draft links directly back to its verified original publisher URL.
