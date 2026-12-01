import { validateUrlSyntax } from '../../lib/ssrf.js';
import type { ParsedFeedItem } from './RSSParserService.js';

export interface NormalizedArticleInput {
  sourceId: string;
  sourceName: string;
  sourceCategory: string;
  title: string;
  canonicalUrl: string;
  publisher: string;
  publishedAt: Date;
  description: string;
  content: string;
}

const TRACKING_PARAMS = new Set([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'utm_id',
  'fbclid',
  'gclid',
  'dclid',
  'mc_cid',
  'mc_eid',
  'ref',
  'source',
  'igshid',
]);

const MAX_DESCRIPTION_LEN = 1200;
const MAX_CONTENT_LEN = 15000;

export function stripHtml(input: string): string {
  if (!input) return '';
  return input
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function canonicalizeUrl(rawUrl: string): string {
  const parsed = validateUrlSyntax(rawUrl);
  parsed.hash = '';
  parsed.hostname = parsed.hostname.toLowerCase();

  for (const key of Array.from(parsed.searchParams.keys())) {
    if (TRACKING_PARAMS.has(key.toLowerCase()) || key.toLowerCase().startsWith('utm_')) {
      parsed.searchParams.delete(key);
    }
  }

  // Sort remaining query parameters for canonical consistency
  parsed.searchParams.sort();

  // Remove trailing slash on non-root pathnames
  if (parsed.pathname.length > 1 && parsed.pathname.endsWith('/')) {
    parsed.pathname = parsed.pathname.slice(0, -1);
  }

  return parsed.toString();
}

export function normalizeTitleFingerprint(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export class ArticleNormalizerService {
  normalize(
    item: ParsedFeedItem,
    source: { id: string; name: string; category: string }
  ): NormalizedArticleInput | null {
    const rawUrl = (item.link || item.guid || '').trim();
    if (!rawUrl) return null;

    let canonicalUrl: string;
    try {
      canonicalUrl = canonicalizeUrl(rawUrl);
    } catch {
      return null;
    }

    const title = stripHtml(item.title || '').slice(0, 400);
    if (!title) return null;

    const rawDescription = stripHtml(
      item.contentSnippet || item.summary || item.content || item['content:encoded'] || ''
    );
    const rawContent = stripHtml(
      item['content:encoded'] || item.content || item.summary || item.contentSnippet || ''
    );

    const description = (rawDescription || rawContent || title).slice(0, MAX_DESCRIPTION_LEN);
    const content = (rawContent || rawDescription || title).slice(0, MAX_CONTENT_LEN);

    const dateInput = item.isoDate || item.pubDate;
    let publishedAt = dateInput ? new Date(dateInput) : new Date();
    if (Number.isNaN(publishedAt.getTime())) {
      publishedAt = new Date();
    }

    const publisher = source.name.trim();

    return {
      sourceId: source.id,
      sourceName: source.name,
      sourceCategory: source.category,
      title,
      canonicalUrl,
      publisher,
      publishedAt,
      description,
      content,
    };
  }
}
