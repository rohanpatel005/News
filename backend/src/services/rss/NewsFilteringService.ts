import type { NormalizedArticleInput } from './ArticleNormalizerService.js';

export interface FilteringResult {
  accepted: NormalizedArticleInput[];
  rejectedCount: number;
}

const AI_PRIMARY_SOURCES = new Set([
  'openai news',
  'google ai',
  'anthropic',
  'hugging face',
  'arxiv cs.ai',
  'arxiv cs.lg',
]);

const TECH_RELEVANCE_KEYWORDS = [
  'ai',
  'artificial intelligence',
  'llm',
  'language model',
  'foundation model',
  'gpt',
  'gemini',
  'claude',
  'llama',
  'mistral',
  'qwen',
  'deepseek',
  'agent',
  'agentic',
  'mcp',
  'model context protocol',
  'rag',
  'vector',
  'embedding',
  'transformer',
  'diffusion',
  'inference',
  'fine-tun',
  'neural',
  'machine learning',
  'deep learning',
  'reinforcement learning',
  'open source',
  'developer',
  'sdk',
  'api',
  'framework',
  'compiler',
  'kubernetes',
  'docker',
  'postgres',
  'database',
  'distributed',
  'backend',
  'cloud',
  'rust',
  'typescript',
  'python',
  'gpu',
  'tpu',
  'cuda',
  'nvidia',
  'security',
  'vulnerability',
  'zero-day',
  'benchmark',
  'reasoning',
  'multimodal',
];

const SPAM_OR_OFFTOPIC_PATTERNS = [
  /\bsponsored\s+post\b/i,
  /\bbest\s+deals?\b/i,
  /\bcoupon\s+code\b/i,
  /\bblack\s+friday\b/i,
  /\bprime\s+day\b/i,
  /\bgift\s+guide\b/i,
  /\bhoroscope\b/i,
];

export class NewsFilteringService {
  filter(articles: NormalizedArticleInput[], maxAgeDays = 30): FilteringResult {
    const cutoffMs = Date.now() - maxAgeDays * 24 * 60 * 60 * 1000;
    const accepted: NormalizedArticleInput[] = [];
    let rejectedCount = 0;

    for (const article of articles) {
      if (article.title.length < 8) {
        rejectedCount++;
        continue;
      }

      if (article.publishedAt.getTime() < cutoffMs) {
        rejectedCount++;
        continue;
      }

      const combinedText = `${article.title} ${article.description}`.toLowerCase();

      if (SPAM_OR_OFFTOPIC_PATTERNS.some((re) => re.test(combinedText))) {
        rejectedCount++;
        continue;
      }

      const isPrimaryAiSource = AI_PRIMARY_SOURCES.has(article.sourceName.toLowerCase());
      const hasTechRelevance =
        isPrimaryAiSource ||
        TECH_RELEVANCE_KEYWORDS.some((kw) => {
          if (kw.length <= 3) {
            return new RegExp(`\\b${kw}\\b`, 'i').test(combinedText);
          }
          return combinedText.includes(kw);
        });

      if (!hasTechRelevance) {
        rejectedCount++;
        continue;
      }

      accepted.push(article);
    }

    return { accepted, rejectedCount };
  }
}
