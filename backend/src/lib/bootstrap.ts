import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { prisma } from './prisma.js';

const INITIAL_NEWS_SOURCES = [
  {
    name: 'OpenAI News',
    feedUrl: 'https://openai.com/news/rss.xml',
    category: 'AI Model Releases',
    isEnabled: true,
    notes: 'Official OpenAI news and product announcements RSS feed.',
  },
  {
    name: 'Google AI',
    feedUrl: 'https://blog.google/technology/ai/rss/',
    category: 'AI Model Releases',
    isEnabled: true,
    notes: 'Official Google AI (The Keyword) RSS feed.',
  },
  {
    name: 'Anthropic',
    feedUrl: 'https://raw.githubusercontent.com/Olshansk/rss-feeds/main/feeds/feed_anthropic_news.xml',
    category: 'AI Model Releases',
    isEnabled: true,
    notes: 'Anthropic does not publish an official RSS feed; using verified RSS mirror.',
  },
  {
    name: 'Hugging Face',
    feedUrl: 'https://huggingface.co/blog/feed.xml',
    category: 'Open Source AI',
    isEnabled: true,
    notes: 'Official Hugging Face engineering and open-source AI blog RSS.',
  },
  {
    name: 'TechCrunch',
    feedUrl: 'https://techcrunch.com/category/artificial-intelligence/feed/',
    category: 'Generative AI',
    isEnabled: true,
    notes: 'TechCrunch AI vertical RSS feed.',
  },
  {
    name: 'The Verge',
    feedUrl: 'https://www.theverge.com/rss/index.xml',
    category: 'Generative AI',
    isEnabled: true,
    notes: 'The Verge full Atom feed (strictly filtered for AI-only relevance).',
  },
  {
    name: 'Ars Technica',
    feedUrl: 'https://arstechnica.com/feed/',
    category: 'LLM Research',
    isEnabled: true,
    notes: 'Ars Technica technology RSS (strictly filtered for AI-only relevance).',
  },
  {
    name: 'arXiv CS.AI',
    feedUrl: 'https://rss.arxiv.org/rss/cs.AI',
    category: 'LLM Research',
    isEnabled: true,
    notes: 'Primary Artificial Intelligence preprints from arXiv.',
  },
  {
    name: 'arXiv CS.LG',
    feedUrl: 'https://rss.arxiv.org/rss/cs.LG',
    category: 'Machine Learning',
    isEnabled: true,
    notes: 'Primary Machine Learning preprints from arXiv.',
  },
];

const INITIAL_WORKFLOWS = [
  {
    workflowName: 'daily-news-collection',
    displayName: 'Daily News Collection & AI Analysis',
    description:
      'Fetches enabled RSS feeds, deduplicates, filters, stores in PostgreSQL, and runs Gemini structured analysis.',
    cronExpression: '0 8 * * *',
    timezone: 'Asia/Kolkata',
    isEnabled: true,
  },
  {
    workflowName: 'daily-email-digest',
    displayName: 'Daily News Email Digest',
    description: 'Sends the daily AI & Technology Daily Briefing email with top ranked stories.',
    cronExpression: '10 8 * * *',
    timezone: 'Asia/Kolkata',
    isEnabled: true,
  },
  {
    workflowName: 'weekly-learn-grow-posts',
    displayName: 'Weekly Learn & Grow Post Generator',
    description:
      'Generates a 250-400 word technical draft post every Tuesday and Friday at 09:00 AM IST.',
    cronExpression: '0 9 * * 2,5',
    timezone: 'Asia/Kolkata',
    isEnabled: true,
  },
];

const ALL_CATEGORIES = [
  'AI Model Releases',
  'LLM Research',
  'AI Agents',
  'Generative AI',
  'Open Source AI',
  'Machine Learning',
  'Deep Learning',
  'AI Developer Tools',
  'Backend Engineering',
  'Cloud Infrastructure',
  'Cybersecurity',
  'General Technology',
];

let bootstrapped = false;
let bootstrapPromise: Promise<void> | null = null;

/**
 * Ensures initial sources, workflows, and default user settings exist on a fresh database.
 */
export async function ensureInitialSeedData(): Promise<void> {
  if (bootstrapped || env.NODE_ENV === 'test') return;
  if (bootstrapPromise) return bootstrapPromise;

  bootstrapPromise = (async () => {
    try {
      const [sourceCount, workflowCount] = await Promise.all([
        prisma.newsSource.count(),
        prisma.workflowConfig.count(),
      ]);

      if (sourceCount === 0) {
        for (const source of INITIAL_NEWS_SOURCES) {
          await prisma.newsSource.upsert({
            where: { feedUrl: source.feedUrl },
            update: {},
            create: source,
          });
        }
      }

      if (workflowCount === 0) {
        for (const wf of INITIAL_WORKFLOWS) {
          await prisma.workflowConfig.upsert({
            where: { workflowName: wf.workflowName },
            update: {},
            create: wf,
          });
        }
      }

      const settingsCount = await prisma.userSettings.count();
      if (settingsCount === 0) {
        const user = await prisma.user.upsert({
          where: { email: env.DEFAULT_RECIPIENT_EMAIL },
          update: {},
          create: {
            name: 'Backend Engineer',
            email: env.DEFAULT_RECIPIENT_EMAIL,
          },
        });
        await prisma.userSettings.upsert({
          where: { userId: user.id },
          update: {},
          create: {
            userId: user.id,
            recipientEmail: env.DEFAULT_RECIPIENT_EMAIL,
            timezone: env.DEFAULT_TIMEZONE,
            dailyDigestEnabled: true,
            dailyDigestTime: '08:00',
            dailyDigestMaxStories: 8,
            weeklyPostEnabled: true,
            preferredCategories: ALL_CATEGORIES,
            minimumImportanceScore: 6,
          },
        });
      }

      bootstrapped = true;
    } catch (err) {
      logger.warn('Auto-bootstrap check skipped or failed', { err });
    } finally {
      bootstrapPromise = null;
    }
  })();

  return bootstrapPromise;
}
