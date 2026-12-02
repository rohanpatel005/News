export type PostStatus = 'DRAFT' | 'APPROVED' | 'PUBLISHED' | 'REJECTED';
export type ExecutionStatus = 'RUNNING' | 'SUCCESS' | 'FAILED' | 'PARTIAL';

export interface NewsSource {
  id: string;
  name: string;
  feedUrl: string;
  category: string;
  isEnabled: boolean;
  lastFetchedAt: string | null;
  articlesFetchedCount: number;
  lastStatus: string;
  lastError: string | null;
  notes: string | null;
  createdAt: string;
  _count?: { articles: number };
}

export interface Article {
  id: string;
  sourceId: string | null;
  title: string;
  canonicalUrl: string;
  publisher: string;
  publishedAt: string;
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
  analyzedAt: string | null;
  createdAt: string;
  source?: { id: string; name: string } | null;
}

export interface Post {
  id: string;
  articleId: string;
  title: string;
  content: string;
  status: PostStatus;
  wordCount: number;
  scheduledFor: string | null;
  approvedAt: string | null;
  publishedAt: string | null;
  rejectedAt: string | null;
  createdAt: string;
  updatedAt: string;
  article?: {
    id: string;
    title: string;
    publisher: string;
    canonicalUrl: string;
    category: string | null;
    importanceScore: number | null;
  };
}

export interface AutomationExecution {
  id: string;
  workflowName: string;
  status: ExecutionStatus;
  triggerType: string;
  startedAt: string;
  completedAt: string | null;
  articlesFetched: number;
  articlesProcessed: number;
  duplicatesFiltered: number;
  articlesAnalyzed: number;
  errorMessage: string | null;
  details: Record<string, unknown> | null;
}

export interface WorkflowConfig {
  id: string;
  workflowName: string;
  displayName: string;
  description: string;
  cronExpression: string;
  timezone: string;
  isEnabled: boolean;
  nextExecution: string;
  lastExecution: AutomationExecution | null;
}

export interface UserSettings {
  id: string;
  userId: string;
  recipientEmail: string;
  timezone: string;
  dailyDigestEnabled: boolean;
  dailyDigestTime: string;
  dailyDigestMaxStories: number;
  weeklyPostEnabled: boolean;
  preferredCategories: string[];
  minimumImportanceScore: number;
}

export interface IntegrationStatus {
  geminiConfigured: boolean;
  gmailOAuthConfigured: boolean;
  smtpConfigured: boolean;
  emailConfigured: boolean;
  n8nConfigured: boolean;
  schedulerEnabled: boolean;
}

export interface DashboardPayload {
  storageMode?: 'database' | 'live-memory';
  aiOnlyMode?: boolean;
  metrics: {
    totalArticles: number;
    articlesToday: number;
    aiRelatedArticles: number;
    highPriorityStories: number;
    articlesAnalyzed: number;
    duplicatesFiltered: number;
    postsGeneratedThisWeek: number;
    postsPublishedThisWeek: number;
    lastSuccessfulExecution: {
      workflowName: string;
      completedAt: string;
    } | null;
    nextScheduledExecution: {
      workflowName: string;
      nextRun: string;
    } | null;
  };
  charts: {
    newsLast7Days: Array<{ date: string; total: number; aiCount: number; highPriority: number }>;
    categoryDistribution: Array<{ category: string; count: number }>;
    dailyAutomationStatus: Array<{ date: string; success: number; partial: number; failed: number }>;
    aiNewsTrends: Array<{ date: string; total: number; aiCount: number; highPriority: number }>;
  };
  topStories: Article[];
}

export interface CollectionRunSummary {
  executionId: string;
  status: 'SUCCESS' | 'PARTIAL' | 'FAILED';
  storageMode: 'database' | 'live-memory';
  sourcesProcessed: number;
  sourcesSucceeded: number;
  sourcesFailed: number;
  articlesFetched: number;
  duplicatesFiltered: number;
  irrelevantFiltered: number;
  articlesSaved: number;
  articlesAnalyzed: number;
  analysisFailed: number;
  sourceErrors: Array<{ sourceName: string; error: string }>;
}

export interface LearningRecommendation {
  id: string;
  topic: string;
  whyItMatters: string;
  difficultyLevel: string;
  prerequisites: string;
  practicalExercise: string;
  officialDocsUrl: string;
  sourceArticleTitle: string;
  publisher: string;
  category: string | null;
  importanceScore: number | null;
  publishedAt: string;
}
