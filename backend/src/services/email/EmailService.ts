import nodemailer from 'nodemailer';
import { env, getIntegrationStatus } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { prisma } from '../../lib/prisma.js';
import { withRetry } from '../../lib/retry.js';
import { AppError } from '../../middleware/errorHandler.js';
import {
  renderDailyDigestEmail,
  renderTestEmail,
  renderWeeklyPostDraftEmail,
  type DigestArticleView,
} from './templates.js';

export interface EmailSendResult {
  transport: 'gmail-oauth2' | 'smtp';
  recipient: string;
  messageId: string;
  subject: string;
}

export class EmailService {
  private createTransport(): {
    transporter: nodemailer.Transporter;
    transportType: 'gmail-oauth2' | 'smtp';
    from: string;
  } {
    const status = getIntegrationStatus();

    if (status.gmailOAuthConfigured) {
      const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
          type: 'OAuth2',
          user: env.GMAIL_USER,
          clientId: env.GOOGLE_CLIENT_ID,
          clientSecret: env.GOOGLE_CLIENT_SECRET,
          refreshToken: env.GOOGLE_REFRESH_TOKEN,
        },
      });
      return {
        transporter,
        transportType: 'gmail-oauth2',
        from: env.EMAIL_FROM || env.GMAIL_USER!,
      };
    }

    if (status.smtpConfigured) {
      const transporter = nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_SECURE,
        auth: {
          user: env.SMTP_USER,
          pass: env.SMTP_PASS,
        },
      });
      return {
        transporter,
        transportType: 'smtp',
        from: env.EMAIL_FROM || env.SMTP_USER!,
      };
    }

    throw new AppError(
      503,
      'No email transport configured. Configure Gmail OAuth2 (GMAIL_USER, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN) or SMTP fallback (SMTP_HOST, SMTP_USER, SMTP_PASS).',
      'EMAIL_NOT_CONFIGURED'
    );
  }

  async sendMail(params: {
    to: string;
    subject: string;
    html: string;
    text: string;
  }): Promise<EmailSendResult> {
    const { transporter, transportType, from } = this.createTransport();

    const info = await withRetry(
      () =>
        transporter.sendMail({
          from,
          to: params.to,
          subject: params.subject,
          html: params.html,
          text: params.text,
        }),
      {
        maxAttempts: 3,
        baseDelayMs: 800,
        onRetry: (err, attempt, delayMs) => {
          logger.warn('Retrying email send', {
            attempt,
            delayMs,
            transportType,
            error: err instanceof Error ? err.message : String(err),
          });
        },
      }
    );

    logger.info('Email sent successfully', {
      transportType,
      recipient: params.to,
      messageId: info.messageId,
      subject: params.subject,
    });

    return {
      transport: transportType,
      recipient: params.to,
      messageId: info.messageId,
      subject: params.subject,
    };
  }

  async sendTestEmail(overrideRecipient?: string): Promise<EmailSendResult> {
    const settings = await prisma.userSettings.findFirst();
    const recipient = overrideRecipient || settings?.recipientEmail || env.DEFAULT_RECIPIENT_EMAIL;
    const payload = renderTestEmail(recipient);
    return this.sendMail({ to: recipient, ...payload });
  }

  async sendDailyDigest(triggerType: 'CRON' | 'N8N' | 'MANUAL' = 'MANUAL') {
    const execution = await prisma.automationExecution.create({
      data: {
        workflowName: 'daily-email-digest',
        status: 'RUNNING',
        triggerType,
      },
    });

    try {
      const settings = await prisma.userSettings.findFirst();
      if (settings && !settings.dailyDigestEnabled && triggerType === 'CRON') {
        await prisma.automationExecution.update({
          where: { id: execution.id },
          data: {
            status: 'SUCCESS',
            completedAt: new Date(),
            details: { skipped: true, reason: 'dailyDigestEnabled is false' },
          },
        });
        return { skipped: true, reason: 'Daily digest is disabled in user settings.' };
      }

      const recipient = settings?.recipientEmail || env.DEFAULT_RECIPIENT_EMAIL;
      const minScore = settings?.minimumImportanceScore ?? 6;
      const maxStories = settings?.dailyDigestMaxStories ?? 8;
      const preferredCategories = settings?.preferredCategories ?? [];

      const since = new Date(Date.now() - 36 * 60 * 60 * 1000);

      const articles = await prisma.article.findMany({
        where: {
          analyzedAt: { not: null },
          publishedAt: { gte: since },
          importanceScore: { gte: minScore },
          ...(preferredCategories.length > 0 ? { category: { in: preferredCategories } } : {}),
        },
        orderBy: [
          { importanceScore: 'desc' },
          { relevanceScore: 'desc' },
          { publishedAt: 'desc' },
        ],
        take: Math.min(10, Math.max(5, maxStories)),
      });

      if (articles.length === 0) {
        await prisma.automationExecution.update({
          where: { id: execution.id },
          data: {
            status: 'SUCCESS',
            completedAt: new Date(),
            articlesProcessed: 0,
            details: { skipped: true, reason: 'No eligible analyzed articles found in window' },
          },
        });
        return {
          skipped: true,
          reason: 'No analyzed articles met the importance threshold in the recent window.',
        };
      }

      const digestViews: DigestArticleView[] = articles.map((a) => ({
        title: a.title,
        publisher: a.publisher,
        publishedAt: a.publishedAt,
        category: a.category ?? 'General Technology',
        importanceScore: a.importanceScore ?? 5,
        summary: a.summary ?? a.description,
        whyItMatters: a.whyItMatters ?? a.developerImpact ?? 'Relevant engineering update.',
        learningRecommendation:
          a.learningRecommendation ?? 'Review the original technical announcement.',
        canonicalUrl: a.canonicalUrl,
      }));

      const dateLabel = new Intl.DateTimeFormat('en-IN', {
        timeZone: settings?.timezone || 'Asia/Kolkata',
        year: 'numeric',
        month: 'short',
        day: '2-digit',
      }).format(new Date());

      const topCategories = Array.from(new Set(digestViews.map((a) => a.category))).slice(0, 3);
      const overview = `Today's briefing covers ${digestViews.length} high-signal developments across ${topCategories.join(', ')}, led by "${digestViews[0].title}" from ${digestViews[0].publisher}.`;

      const rendered = renderDailyDigestEmail({
        dateLabel,
        overview,
        articles: digestViews,
      });

      const sendResult = await this.sendMail({
        to: recipient,
        ...rendered,
      });

      await prisma.automationExecution.update({
        where: { id: execution.id },
        data: {
          status: 'SUCCESS',
          completedAt: new Date(),
          articlesProcessed: digestViews.length,
          details: {
            recipient: sendResult.recipient,
            transport: sendResult.transport,
            messageId: sendResult.messageId,
          },
        },
      });

      return { skipped: false, storiesSent: digestViews.length, ...sendResult };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Daily email digest failed';
      await prisma.automationExecution.update({
        where: { id: execution.id },
        data: {
          status: 'FAILED',
          completedAt: new Date(),
          errorMessage: msg,
        },
      });
      throw err;
    }
  }

  async sendWeeklyPostDraftEmail(params: {
    postTitle: string;
    postContent: string;
    sourceUrl: string;
    wordCount: number;
  }): Promise<EmailSendResult | null> {
    const status = getIntegrationStatus();
    if (!status.emailConfigured) {
      logger.warn('Email transport not configured; skipping post draft email notification');
      return null;
    }
    const settings = await prisma.userSettings.findFirst();
    const recipient = settings?.recipientEmail || env.DEFAULT_RECIPIENT_EMAIL;
    const rendered = renderWeeklyPostDraftEmail(params);
    return this.sendMail({ to: recipient, ...rendered });
  }
}
