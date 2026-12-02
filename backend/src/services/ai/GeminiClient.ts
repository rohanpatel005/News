import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { withRetry } from '../../lib/retry.js';
import { AppError } from '../../middleware/errorHandler.js';

export interface StructuredPromptOptions<T> {
  systemInstruction: string;
  userPrompt: string;
  jsonSchema: Record<string, unknown>;
  zodSchema: z.ZodType<T>;
  temperature?: number;
  maxOutputTokens?: number;
  timeoutMs?: number;
  maxAttempts?: number;
  maxValidationAttempts?: number;
}

export class GeminiClient {
  private client: GoogleGenAI | null = null;

  isConfigured(): boolean {
    return Boolean(env.GEMINI_API_KEY && env.GEMINI_API_KEY !== 'your-gemini-api-key');
  }

  private getClient(): GoogleGenAI {
    if (!this.isConfigured()) {
      throw new AppError(
        503,
        'GEMINI_API_KEY is not configured. Set GEMINI_API_KEY in environment variables.',
        'GEMINI_NOT_CONFIGURED'
      );
    }
    if (!this.client) {
      this.client = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
    }
    return this.client;
  }

  /**
   * Calls Gemini Interactions API with structured JSON schema + Zod validation + safe retries.
   */
  async generateStructuredJson<T>(options: StructuredPromptOptions<T>): Promise<T> {
    const client = this.getClient();
    const maxValidationAttempts = options.maxValidationAttempts ?? 3;
    const callTimeoutMs = options.timeoutMs ?? env.GEMINI_TIMEOUT_MS;
    const maxAttempts = options.maxAttempts ?? 3;
    let lastValidationError: string | null = null;

    for (let validationAttempt = 1; validationAttempt <= maxValidationAttempts; validationAttempt++) {
      const promptWithRepair =
        lastValidationError === null
          ? options.userPrompt
          : `${options.userPrompt}\n\nPrevious response failed JSON/schema validation (${lastValidationError}). Return ONLY valid JSON strictly matching the schema.`;

      const rawText = await withRetry(
        async () => {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), callTimeoutMs);

          try {
            const interaction = await client.interactions.create(
              {
                model: env.GEMINI_MODEL,
                system_instruction: options.systemInstruction,
                input: promptWithRepair,
                store: false,
                generation_config: {
                  temperature: options.temperature ?? 0.2,
                  max_output_tokens: options.maxOutputTokens ?? 2048,
                },
                response_format: {
                  type: 'text',
                  mime_type: 'application/json',
                  schema: options.jsonSchema,
                },
              },
              {
                signal: controller.signal,
                timeout_ms: callTimeoutMs,
              }
            );

            const text = interaction.output_text;
            if (!text || !text.trim()) {
              throw new Error('Gemini returned an empty response');
            }
            return text.trim();
          } finally {
            clearTimeout(timer);
          }
        },
        {
          maxAttempts,
          baseDelayMs: 1000,
          shouldRetry: (err) => {
            if (err instanceof AppError && err.code === 'GEMINI_NOT_CONFIGURED') return false;
            const msg = err instanceof Error ? err.message : String(err);
            // Retry timeouts, rate limits (429), and 5xx transient errors
            return /429|500|502|503|504|timeout|abort|ECONNRESET|ETIMEDOUT|empty response/i.test(msg);
          },
          onRetry: (err, attempt, delayMs) => {
            logger.warn('Retrying Gemini API call', {
              attempt,
              delayMs,
              model: env.GEMINI_MODEL,
              reason: err instanceof Error ? err.message : String(err),
            });
          },
        }
      );

      try {
        const cleaned = stripMarkdownCodeFence(rawText);
        const parsedJson = JSON.parse(cleaned);
        return options.zodSchema.parse(parsedJson);
      } catch (err) {
        lastValidationError = err instanceof Error ? err.message : 'Invalid JSON structure';
        logger.warn('Gemini structured JSON validation failed', {
          validationAttempt,
          maxValidationAttempts,
          error: lastValidationError,
        });
      }
    }

    throw new AppError(
      502,
      `Gemini failed to produce valid structured JSON after ${maxValidationAttempts} attempts: ${lastValidationError}`,
      'GEMINI_MALFORMED_OUTPUT'
    );
  }
}

export function stripMarkdownCodeFence(raw: string): string {
  const trimmed = raw.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return fenced ? fenced[1].trim() : trimmed;
}
