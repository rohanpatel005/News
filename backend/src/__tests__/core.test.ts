import { describe, expect, it } from 'vitest';
import { isPrivateOrReservedIp, validateUrlSyntax } from '../lib/ssrf.js';
import {
  ArticleNormalizerService,
  canonicalizeUrl,
  stripHtml,
} from '../services/rss/ArticleNormalizerService.js';
import { NewsFilteringService } from '../services/rss/NewsFilteringService.js';
import {
  ArticleAnalysisZodSchema,
  NEWS_CATEGORIES,
} from '../services/ai/NewsAnalysisService.js';
import { stripMarkdownCodeFence } from '../services/ai/GeminiClient.js';
import {
  countWords,
  formatLearnAndGrowMarkdown,
} from '../services/ai/WeeklyPostGeneratorService.js';
import { redactSensitiveData } from '../config/logger.js';

describe('SSRF Protection', () => {
  it('blocks private, loopback, link-local, and metadata IPs', () => {
    expect(isPrivateOrReservedIp('127.0.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('10.0.0.5')).toBe(true);
    expect(isPrivateOrReservedIp('172.16.4.10')).toBe(true);
    expect(isPrivateOrReservedIp('192.168.1.1')).toBe(true);
    expect(isPrivateOrReservedIp('169.254.169.254')).toBe(true);
    expect(isPrivateOrReservedIp('::1')).toBe(true);
    expect(isPrivateOrReservedIp('fe80::1')).toBe(true);
    expect(isPrivateOrReservedIp('::ffff:127.0.0.1')).toBe(true);
    expect(isPrivateOrReservedIp('8.8.8.8')).toBe(false);
    expect(isPrivateOrReservedIp('1.1.1.1')).toBe(false);
  });

  it('blocks localhost, credentials in URL, and file/ftp schemes', () => {
    expect(() => validateUrlSyntax('http://localhost:4000/rss')).toThrow();
    expect(() => validateUrlSyntax('file:///etc/passwd')).toThrow();
    expect(() => validateUrlSyntax('https://user:pass@example.com/rss')).toThrow();
    expect(() => validateUrlSyntax('https://metadata.google.internal/computeMetadata')).toThrow();
    expect(validateUrlSyntax('https://openai.com/news/rss.xml').hostname).toBe('openai.com');
  });
});

describe('Article Normalizer & Canonicalizer', () => {
  it('strips tracking parameters, hash fragments, and trailing slashes', () => {
    const clean = canonicalizeUrl(
      'https://TechCrunch.com/2026/11/ai-release/?utm_source=rss&fbclid=123&id=42#comments'
    );
    expect(clean).toBe('https://techcrunch.com/2026/11/ai-release?id=42');
  });

  it('strips HTML tags safely and normalizes feed items', () => {
    expect(stripHtml('<p>Hello <strong>AI</strong> &amp; Cloud</p><script>evil()</script>')).toBe(
      'Hello AI & Cloud'
    );

    const normalizer = new ArticleNormalizerService();
    const item = normalizer.normalize(
      {
        title: '<b>New Reasoning Model Released</b>',
        link: 'https://openai.com/news/model-release/?utm_medium=feed',
        isoDate: '2026-11-30T10:00:00Z',
        contentSnippet: '<p>Technical summary of reasoning improvements.</p>',
      },
      { id: 'src1', name: 'OpenAI News', category: 'AI Model Releases' }
    );

    expect(item).not.toBeNull();
    expect(item?.title).toBe('New Reasoning Model Released');
    expect(item?.canonicalUrl).toBe('https://openai.com/news/model-release');
    expect(item?.publisher).toBe('OpenAI News');
  });
});

describe('News Filtering Service (AI-Only)', () => {
  it('accepts AI-related articles and rejects non-AI, spam, and stale items', () => {
    const filter = new NewsFilteringService();
    const now = new Date();
    const old = new Date(Date.now() - 45 * 24 * 60 * 60 * 1000);

    const result = filter.filter([
      {
        sourceId: 's1',
        sourceName: 'Ars Technica',
        sourceCategory: 'LLM Research',
        title: 'New open-weights reasoning LLM outperforms benchmarks on local inference',
        canonicalUrl: 'https://arstechnica.com/open-weights-llm',
        publisher: 'Ars Technica',
        publishedAt: now,
        description: 'Deep dive into transformer quantization and agentic tool calling.',
        content: 'Full technical details on LLM inference.',
      },
      {
        sourceId: 's1b',
        sourceName: 'Ars Technica',
        sourceCategory: 'Backend Engineering',
        title: 'PostgreSQL 18 improves async IO for distributed backend services',
        canonicalUrl: 'https://arstechnica.com/postgres-18',
        publisher: 'Ars Technica',
        publishedAt: now,
        description: 'New relational database storage engine tuning.',
        content: 'Non-AI backend database details.',
      },
      {
        sourceId: 's2',
        sourceName: 'The Verge',
        sourceCategory: 'General Technology',
        title: 'Black Friday Best Deals on Kitchen Blenders',
        canonicalUrl: 'https://theverge.com/deals',
        publisher: 'The Verge',
        publishedAt: now,
        description: 'Coupon code inside!',
        content: 'Buy now.',
      },
      {
        sourceId: 's3',
        sourceName: 'OpenAI News',
        sourceCategory: 'AI Model Releases',
        title: 'Old announcement outside window',
        canonicalUrl: 'https://openai.com/news/old',
        publisher: 'OpenAI News',
        publishedAt: old,
        description: 'Old LLM release.',
        content: 'Old.',
      },
    ]);

    expect(result.accepted).toHaveLength(1);
    expect(result.accepted[0].title).toContain('reasoning LLM');
    expect(result.rejectedCount).toBe(3);
  });
});

describe('Gemini Structured Output Validation & Formatting', () => {
  it('validates complete structured analysis JSON and strips markdown fences', () => {
    const raw = `\`\`\`json
    {
      "originalHeadline": "Gemini 4 Hydrogen Technical Overview",
      "publisher": "Google AI",
      "sourceUrl": "https://blog.google/technology/ai/gemini-4/",
      "publicationDate": "2026-11-30T08:00:00Z",
      "category": "AI Model Releases",
      "summary": "Google AI introduced updates to Gemini 4 Hydrogen focusing on low-latency structured reasoning, improved tool-calling reliability, and multimodal context handling for production engineering teams.",
      "whatIsTechnicallyNew": "Improved structured output adherence and lower tail latency.",
      "whyDoesThisMatter": "Enables predictable JSON pipelines in backend microservices.",
      "impactOnBackendEngineers": "Reduces schema validation retries in LLM workers.",
      "impactOnAiEngineers": "Simplifies agentic tool orchestration loops.",
      "practicalLearningRecommendation": "Build a Zod-validated classifier using the Interactions API.",
      "learningTopic": "Structured LLM Outputs with Zod",
      "learningDifficulty": "INTERMEDIATE",
      "learningPrerequisites": "TypeScript, Node.js, JSON Schema",
      "learningExercise": "Create a 50-line script calling interactions.create with response_format.",
      "learningDocsUrl": "https://aistudio.google.com/docs/structured-output.md",
      "importanceScore": 9,
      "relevanceScore": 10,
      "verificationStatus": "OFFICIAL_ANNOUNCEMENT"
    }
    \`\`\``;

    const cleaned = stripMarkdownCodeFence(raw);
    const parsed = ArticleAnalysisZodSchema.parse(JSON.parse(cleaned));
    expect(NEWS_CATEGORIES).toContain(parsed.category);
    expect(parsed.importanceScore).toBe(9);
  });

  it('formats Learn & Grow post in required 5-section format with word count', () => {
    const md = formatLearnAndGrowMarkdown(
      {
        headline: 'Understanding MCP Tool Calling in Production Backends',
        whatHappened: 'A new open specification update standardized tool schema discovery.',
        whatIsTechnicallyNew: 'Typed JSON-RPC transport with capability negotiation.',
        whyShouldDevelopersCare: 'Decouples backend microservices from brittle prompt glue.',
        practicalLearning: 'Wrap one internal REST endpoint as an MCP server.',
        conclusion: 'Standardized tool protocols simplify resilient AI agent pipelines.',
      },
      'https://example.com/mcp-update'
    );

    expect(md).toContain('# Understanding MCP Tool Calling in Production Backends');
    expect(md).toContain('## 1. What happened?');
    expect(md).toContain('## 5. Conclusion');
    expect(md).toContain('Source: https://example.com/mcp-update');
    expect(countWords(md)).toBeGreaterThan(40);
  });
});

describe('Log Secret Redaction', () => {
  it('redacts sensitive keys and Bearer tokens recursively', () => {
    const redacted = redactSensitiveData({
      apiKey: 'secret-123',
      nested: { refreshToken: 'rt-456', authorization: 'Bearer abc.def.ghi' },
      safe: 'visible-value',
    }) as Record<string, unknown>;

    expect(redacted.apiKey).toBe('[REDACTED]');
    expect((redacted.nested as Record<string, unknown>).refreshToken).toBe('[REDACTED]');
    expect((redacted.nested as Record<string, unknown>).authorization).toBe('[REDACTED]');
    expect(redacted.safe).toBe('visible-value');
  });
});
