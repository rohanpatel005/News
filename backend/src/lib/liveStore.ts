import crypto from 'node:crypto';
import type { NormalizedArticleInput } from '../services/rss/ArticleNormalizerService.js';
import type { SourceUpdateInput } from '../services/rss/NewsStorageService.js';
import { AI_ONLY_CATEGORIES } from '../services/rss/NewsFilteringService.js';

export interface LiveSource {
  id: string;
  name: string;
  feedUrl: string;
  category: string;
  isEnabled: boolean;
  lastFetchedAt: Date | null;
  articlesFetchedCount: number;
  lastStatus: string;
  lastError: string | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface LiveArticle {
  id: string;
  sourceId: string | null;
  title: string;
  canonicalUrl: string;
  publisher: string;
  publishedAt: Date;
  description: string;
  content: string;
  category: string | null;
  summary: string | null;
  technicalInnovation: string | null;
  whyItMatters: string | null;
  developerImpact: string | null;
  backendImpact: string | null;
  aiEngineerImpact: string | null;
  learningRecommendation: string | null;
  learningTopic: string | null;
  learningDifficulty: string | null;
  learningPrerequisites: string | null;
  learningExercise: string | null;
  learningDocsUrl: string | null;
  importanceScore: number | null;
  relevanceScore: number | null;
  verificationStatus: string | null;
  analyzedAt: Date | null;
  createdAt: Date;
  source?: { id: string; name: string } | null;
}

export interface LiveExecution {
  id: string;
  workflowName: string;
  status: 'RUNNING' | 'SUCCESS' | 'FAILED' | 'PARTIAL';
  triggerType: string;
  startedAt: Date;
  completedAt: Date | null;
  articlesFetched: number;
  articlesProcessed: number;
  duplicatesFiltered: number;
  articlesAnalyzed: number;
  errorMessage: string | null;
  details: Record<string, unknown> | null;
}

export interface LiveWorkflowConfig {
  id: string;
  workflowName: string;
  displayName: string;
  description: string;
  cronExpression: string;
  timezone: string;
  isEnabled: boolean;
  n8nWorkflowId: string | null;
  updatedAt: Date;
}

const now = new Date();

const INITIAL_LIVE_SOURCES: LiveSource[] = [
  {
    id: 'live-src-openai',
    name: 'OpenAI News',
    feedUrl: 'https://openai.com/news/rss.xml',
    category: 'AI Model Releases',
    isEnabled: true,
    lastFetchedAt: null,
    articlesFetchedCount: 0,
    lastStatus: 'IDLE',
    lastError: null,
    notes: 'Official OpenAI news and product announcements RSS feed.',
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'live-src-google-ai',
    name: 'Google AI',
    feedUrl: 'https://blog.google/technology/ai/rss/',
    category: 'AI Model Releases',
    isEnabled: true,
    lastFetchedAt: null,
    articlesFetchedCount: 0,
    lastStatus: 'IDLE',
    lastError: null,
    notes: 'Official Google AI (The Keyword) RSS feed.',
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'live-src-anthropic',
    name: 'Anthropic',
    feedUrl: 'https://raw.githubusercontent.com/Olshansk/rss-feeds/main/feeds/feed_anthropic_news.xml',
    category: 'AI Model Releases',
    isEnabled: true,
    lastFetchedAt: null,
    articlesFetchedCount: 0,
    lastStatus: 'IDLE',
    lastError: null,
    notes: 'Anthropic verified community RSS mirror.',
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'live-src-huggingface',
    name: 'Hugging Face',
    feedUrl: 'https://huggingface.co/blog/feed.xml',
    category: 'Open Source AI',
    isEnabled: true,
    lastFetchedAt: null,
    articlesFetchedCount: 0,
    lastStatus: 'IDLE',
    lastError: null,
    notes: 'Official Hugging Face engineering and open-source AI blog RSS.',
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'live-src-techcrunch',
    name: 'TechCrunch',
    feedUrl: 'https://techcrunch.com/category/artificial-intelligence/feed/',
    category: 'Generative AI',
    isEnabled: true,
    lastFetchedAt: null,
    articlesFetchedCount: 0,
    lastStatus: 'IDLE',
    lastError: null,
    notes: 'TechCrunch AI vertical RSS feed.',
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'live-src-theverge',
    name: 'The Verge',
    feedUrl: 'https://www.theverge.com/rss/index.xml',
    category: 'Generative AI',
    isEnabled: true,
    lastFetchedAt: null,
    articlesFetchedCount: 0,
    lastStatus: 'IDLE',
    lastError: null,
    notes: 'The Verge feed strictly filtered to AI-related stories.',
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'live-src-arstechnica',
    name: 'Ars Technica',
    feedUrl: 'https://arstechnica.com/feed/',
    category: 'LLM Research',
    isEnabled: true,
    lastFetchedAt: null,
    articlesFetchedCount: 0,
    lastStatus: 'IDLE',
    lastError: null,
    notes: 'Ars Technica feed strictly filtered to AI-related stories.',
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'live-src-arxiv-ai',
    name: 'arXiv CS.AI',
    feedUrl: 'https://rss.arxiv.org/rss/cs.AI',
    category: 'LLM Research',
    isEnabled: true,
    lastFetchedAt: null,
    articlesFetchedCount: 0,
    lastStatus: 'IDLE',
    lastError: null,
    notes: 'Primary Artificial Intelligence preprints from arXiv.',
    createdAt: now,
    updatedAt: now,
  },
  {
    id: 'live-src-arxiv-lg',
    name: 'arXiv CS.LG',
    feedUrl: 'https://rss.arxiv.org/rss/cs.LG',
    category: 'Machine Learning',
    isEnabled: true,
    lastFetchedAt: null,
    articlesFetchedCount: 0,
    lastStatus: 'IDLE',
    lastError: null,
    notes: 'Primary Machine Learning preprints from arXiv.',
    createdAt: now,
    updatedAt: now,
  },
];

const INITIAL_LIVE_WORKFLOWS: LiveWorkflowConfig[] = [
  {
    id: 'live-wf-collection',
    workflowName: 'daily-news-collection',
    displayName: 'Daily AI News Collection & Analysis',
    description:
      'Fetches enabled RSS feeds, filters strictly for AI-related stories, deduplicates, and runs optional Gemini analysis.',
    cronExpression: '0 8 * * *',
    timezone: 'Asia/Kolkata',
    isEnabled: true,
    n8nWorkflowId: null,
    updatedAt: now,
  },
  {
    id: 'live-wf-digest',
    workflowName: 'daily-email-digest',
    displayName: 'Daily AI News Email Digest',
    description: 'Sends the daily AI Briefing email with top ranked stories.',
    cronExpression: '10 8 * * *',
    timezone: 'Asia/Kolkata',
    isEnabled: true,
    n8nWorkflowId: null,
    updatedAt: now,
  },
  {
    id: 'live-wf-weekly',
    workflowName: 'weekly-learn-grow-posts',
    displayName: 'Weekly Learn & Grow Post Generator',
    description:
      'Generates a 250-400 word technical draft post every Tuesday and Friday at 09:00 AM IST.',
    cronExpression: '0 9 * * 2,5',
    timezone: 'Asia/Kolkata',
    isEnabled: true,
    n8nWorkflowId: null,
    updatedAt: now,
  },
];

class LiveMemoryStore {
  sources: LiveSource[] = INITIAL_LIVE_SOURCES.map((s) => ({ ...s }));
  articles: LiveArticle[] = [];
  executions: LiveExecution[] = [];
  workflows: LiveWorkflowConfig[] = INITIAL_LIVE_WORKFLOWS.map((w) => ({ ...w }));
  settings = {
    id: 'live-settings-1',
    userId: 'live-user-1',
    recipientEmail: process.env.DEFAULT_RECIPIENT_EMAIL || 'engineer@example.com',
    timezone: process.env.DEFAULT_TIMEZONE || 'Asia/Kolkata',
    dailyDigestEnabled: true,
    dailyDigestTime: '08:00',
    dailyDigestMaxStories: 8,
    weeklyPostEnabled: true,
    preferredCategories: [...AI_ONLY_CATEGORIES],
    minimumImportanceScore: 6,
    updatedAt: new Date(),
  };

  getEnabledSources(): LiveSource[] {
    return this.sources.filter((s) => s.isEnabled);
  }

  hasCanonicalUrl(url: string): boolean {
    return this.articles.some((a) => a.canonicalUrl === url);
  }

  saveArticlesAndUpdateSources(
    inputs: NormalizedArticleInput[],
    sourceUpdates: SourceUpdateInput[]
  ): { insertedIds: string[]; insertedCount: number } {
    const insertedIds: string[] = [];
    const existingUrls = new Set(this.articles.map((a) => a.canonicalUrl));
    const ts = new Date();

    for (const input of inputs) {
      if (existingUrls.has(input.canonicalUrl)) continue;
      existingUrls.add(input.canonicalUrl);
      const id = `live-art-${crypto.randomUUID()}`;
      this.articles.unshift({
        id,
        sourceId: input.sourceId,
        title: input.title,
        canonicalUrl: input.canonicalUrl,
        publisher: input.publisher,
        publishedAt: input.publishedAt,
        description: input.description,
        content: input.content,
        category: input.sourceCategory,
        summary: null,
        technicalInnovation: null,
        whyItMatters: null,
        developerImpact: null,
        backendImpact: null,
        aiEngineerImpact: null,
        learningRecommendation: null,
        learningTopic: null,
        learningDifficulty: null,
        learningPrerequisites: null,
        learningExercise: null,
        learningDocsUrl: input.canonicalUrl,
        importanceScore: null,
        relevanceScore: null,
        verificationStatus: null,
        analyzedAt: null,
        createdAt: ts,
        source: { id: input.sourceId, name: input.sourceName },
      });
      insertedIds.push(id);
    }

    this.articles.sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime());

    for (const upd of sourceUpdates) {
      const src = this.sources.find((s) => s.id === upd.sourceId);
      if (src) {
        src.lastFetchedAt = ts;
        src.lastStatus = upd.status;
        src.lastError = upd.errorMessage ?? null;
        if (upd.status === 'OK') {
          src.articlesFetchedCount += upd.fetchedCount;
        }
        src.updatedAt = ts;
      }
    }

    return { insertedIds, insertedCount: insertedIds.length };
  }

  recordExecution(exec: Omit<LiveExecution, 'id'>): LiveExecution {
    const entry: LiveExecution = {
      id: `live-exec-${crypto.randomUUID()}`,
      ...exec,
    };
    this.executions.unshift(entry);
    if (this.executions.length > 50) {
      this.executions.length = 50;
    }
    return entry;
  }
}

export const liveStore = new LiveMemoryStore();

export function isDatabaseUnavailableError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const anyErr = err as { code?: string; name?: string; message?: string };
  if (anyErr.name === 'PrismaClientInitializationError') return true;
  if (typeof anyErr.code === 'string' && /^P100\d$|^P1017$/.test(anyErr.code)) {
    return true;
  }
  const msg = typeof anyErr.message === 'string' ? anyErr.message : '';
  return /Authentication failed against database server|Can't reach database server|ECONNREFUSED|ENOTFOUND|P1000|P1001|P1002|P1003/i.test(
    msg
  );
}
