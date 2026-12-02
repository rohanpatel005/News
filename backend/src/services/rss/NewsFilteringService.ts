import type { NormalizedArticleInput } from './ArticleNormalizerService.js';

export interface FilteringResult {
  accepted: NormalizedArticleInput[];
  rejectedCount: number;
}

export const AI_ONLY_CATEGORIES = [
  'AI Model Releases',
  'LLM Research',
  'AI Agents',
  'Generative AI',
  'Open Source AI',
  'Machine Learning',
  'Deep Learning',
  'AI Developer Tools',
] as const;

export const AI_PRIMARY_SOURCES = new Set([
  'openai news',
  'google ai',
  'anthropic',
  'hugging face',
  'techcrunch',
  'arxiv cs.ai',
  'arxiv cs.lg',
]);

export const AI_RELEVANCE_KEYWORDS = [
  'ai',
  'artificial intelligence',
  'llm',
  'llms',
  'large language model',
  'language model',
  'foundation model',
  'frontier model',
  'reasoning model',
  'generative ai',
  'genai',
  'gpt',
  'chatgpt',
  'openai',
  'gemini',
  'claude',
  'anthropic',
  'llama',
  'mistral',
  'qwen',
  'deepseek',
  'hugging face',
  'huggingface',
  'agent',
  'agentic',
  'multi-agent',
  'mcp',
  'model context protocol',
  'rag',
  'retrieval-augmented',
  'vector database',
  'embedding',
  'embeddings',
  'transformer',
  'diffusion',
  'multimodal',
  'inference',
  'fine-tun',
  'pretraining',
  'post-training',
  'neural',
  'machine learning',
  'deep learning',
  'reinforcement learning',
  'computer vision',
  'natural language processing',
  'nlp',
  'copilot',
  'codex',
  'vllm',
  'ollama',
  'pytorch',
  'tensorflow',
  'langchain',
  'langgraph',
  'synthetic data',
  'tokenizer',
  'evals',
  'benchmark',
  'gpu cluster',
  'tpu',
  'cuda',
  'nvidia ai',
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

export function isAiRelatedText(text: string): boolean {
  const lower = text.toLowerCase();
  return AI_RELEVANCE_KEYWORDS.some((kw) => {
    if (kw.length <= 4 && !kw.includes(' ')) {
      return new RegExp(`\\b${kw}\\b`, 'i').test(lower);
    }
    return lower.includes(kw);
  });
}

export function isAiRelatedArticle(article: {
  title: string;
  description?: string | null;
  category?: string | null;
  sourceName?: string | null;
}): boolean {
  const combined = `${article.title} ${article.description ?? ''}`.trim();
  if (SPAM_OR_OFFTOPIC_PATTERNS.some((re) => re.test(combined))) {
    return false;
  }

  if (article.category && (AI_ONLY_CATEGORIES as readonly string[]).includes(article.category)) {
    // Primary AI sources/categories still reject obvious non-AI general fluff if source is general
    const sourceLower = (article.sourceName ?? '').toLowerCase();
    if (!sourceLower || AI_PRIMARY_SOURCES.has(sourceLower)) {
      return true;
    }
  }

  if (article.sourceName && AI_PRIMARY_SOURCES.has(article.sourceName.toLowerCase())) {
    return true;
  }

  return isAiRelatedText(combined);
}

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

      const combinedText = `${article.title} ${article.description}`;

      if (SPAM_OR_OFFTOPIC_PATTERNS.some((re) => re.test(combinedText))) {
        rejectedCount++;
        continue;
      }

      const isPrimaryAiSource = AI_PRIMARY_SOURCES.has(article.sourceName.toLowerCase());
      const isAiRelevant = isPrimaryAiSource || isAiRelatedText(combinedText);

      if (!isAiRelevant) {
        rejectedCount++;
        continue;
      }

      const category = (AI_ONLY_CATEGORIES as readonly string[]).includes(article.sourceCategory)
        ? article.sourceCategory
        : inferAiCategory(article.title, article.description);

      accepted.push({
        ...article,
        sourceCategory: category,
      });
    }

    return { accepted, rejectedCount };
  }
}

export function inferAiCategory(title: string, description: string): string {
  const text = `${title} ${description}`.toLowerCase();
  if (/\b(agent|agentic|mcp|model context protocol|tool-calling|multi-agent)\b/.test(text)) {
    return 'AI Agents';
  }
  if (/\b(arxiv|paper|research|benchmark|reasoning|preprint|transformer)\b/.test(text)) {
    return 'LLM Research';
  }
  if (/\b(open source|open-source|hugging face|huggingface|llama|qwen|mistral|deepseek|ollama|vllm)\b/.test(text)) {
    return 'Open Source AI';
  }
  if (/\b(copilot|codex|sdk|api|developer|ide|cursor|langchain|langgraph)\b/.test(text)) {
    return 'AI Developer Tools';
  }
  if (/\b(release|launch|gpt|gemini|claude|openai|anthropic|frontier model|foundation model)\b/.test(text)) {
    return 'AI Model Releases';
  }
  if (/\b(machine learning|reinforcement learning|scikit|dataset)\b/.test(text)) {
    return 'Machine Learning';
  }
  if (/\b(deep learning|neural|pytorch|tensorflow|diffusion)\b/.test(text)) {
    return 'Deep Learning';
  }
  return 'Generative AI';
}
