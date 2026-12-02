import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export const INITIAL_NEWS_SOURCES = [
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

export const INITIAL_WORKFLOWS = [
  {
    workflowName: 'daily-news-collection',
    displayName: 'Daily News Collection & AI Analysis',
    description: 'Fetches enabled RSS feeds, deduplicates, filters, stores in PostgreSQL, and runs Gemini structured analysis.',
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
    description: 'Generates a 250-400 word technical draft post every Tuesday and Friday at 09:00 AM IST.',
    cronExpression: '0 9 * * 2,5',
    timezone: 'Asia/Kolkata',
    isEnabled: true,
  },
];

export const ALL_NEWS_CATEGORIES = [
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

async function main() {
  const defaultEmail = process.env.DEFAULT_RECIPIENT_EMAIL || 'engineer@example.com';
  const defaultTimezone = process.env.DEFAULT_TIMEZONE || 'Asia/Kolkata';

  const user = await prisma.user.upsert({
    where: { email: defaultEmail },
    update: {},
    create: {
      name: 'Backend Engineer',
      email: defaultEmail,
    },
  });

  await prisma.userSettings.upsert({
    where: { userId: user.id },
    update: {},
    create: {
      userId: user.id,
      recipientEmail: defaultEmail,
      timezone: defaultTimezone,
      dailyDigestEnabled: true,
      dailyDigestTime: '08:00',
      dailyDigestMaxStories: 8,
      weeklyPostEnabled: true,
      preferredCategories: ALL_NEWS_CATEGORIES,
      minimumImportanceScore: 6,
    },
  });

  for (const source of INITIAL_NEWS_SOURCES) {
    await prisma.newsSource.upsert({
      where: { feedUrl: source.feedUrl },
      update: {
        name: source.name,
        category: source.category,
        notes: source.notes,
      },
      create: source,
    });
  }

  for (const wf of INITIAL_WORKFLOWS) {
    await prisma.workflowConfig.upsert({
      where: { workflowName: wf.workflowName },
      update: {
        displayName: wf.displayName,
        description: wf.description,
      },
      create: wf,
    });
  }

  console.log('Seeded default user, settings, 9 verified news sources, and 3 workflow configs.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
