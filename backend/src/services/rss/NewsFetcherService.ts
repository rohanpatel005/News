import axios from 'axios';
import { assertSafeExternalUrl } from '../../lib/ssrf.js';
import { withRetry } from '../../lib/retry.js';
import { logger } from '../../config/logger.js';

export interface FetchFeedResult {
  url: string;
  finalUrl: string;
  xml: string;
  contentType: string;
}

const MAX_REDIRECTS = 4;
const DEFAULT_TIMEOUT_MS = 15000;

export class NewsFetcherService {
  async fetchFeedXml(feedUrl: string, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<FetchFeedResult> {
    return withRetry(
      async () => {
        let currentUrl = feedUrl;

        for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
          const safeUrl = await assertSafeExternalUrl(currentUrl);

          const response = await axios.get<string>(safeUrl.toString(), {
            timeout: timeoutMs,
            maxRedirects: 0,
            responseType: 'text',
            maxContentLength: 8 * 1024 * 1024, // 8 MB safety cap
            validateStatus: (status) => status >= 200 && status < 400,
            headers: {
              'User-Agent': 'PulseAI-NewsPlatform/1.0 (+https://github.com/pulseai-news)',
              Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.5',
            },
          });

          if (response.status >= 300 && response.status < 400) {
            const location = response.headers.location;
            if (!location) {
              throw new Error(`HTTP ${response.status} redirect missing Location header`);
            }
            currentUrl = new URL(location, safeUrl).toString();
            continue;
          }

          const xml = typeof response.data === 'string' ? response.data : String(response.data ?? '');
          if (!xml.trim()) {
            throw new Error('Feed returned an empty response body');
          }

          return {
            url: feedUrl,
            finalUrl: safeUrl.toString(),
            xml,
            contentType: String(response.headers['content-type'] ?? 'application/xml'),
          };
        }

        throw new Error(`Exceeded maximum redirects (${MAX_REDIRECTS}) while fetching feed`);
      },
      {
        maxAttempts: 3,
        baseDelayMs: 600,
        shouldRetry: (err) => {
          if (axios.isAxiosError(err)) {
            const status = err.response?.status;
            // Do not retry 4xx client errors (except 429 rate-limit)
            if (status && status >= 400 && status < 500 && status !== 429) {
              return false;
            }
          }
          // Do not retry SSRF blocks
          if (err instanceof Error && /Blocked|DNS resolution|Invalid URL/i.test(err.message)) {
            return false;
          }
          return true;
        },
        onRetry: (err, attempt, delayMs) => {
          logger.warn('Retrying RSS feed fetch', {
            feedUrl,
            attempt,
            delayMs,
            reason: err instanceof Error ? err.message : String(err),
          });
        },
      }
    );
  }
}
