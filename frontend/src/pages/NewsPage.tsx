import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, Filter, Newspaper, Search, Sparkles, X } from 'lucide-react';
import { toast } from 'sonner';
import { apiRequest } from '@/lib/api';
import { formatDateTime } from '@/lib/utils';
import type { Article } from '@/types/api';
import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  Select,
} from '@/components/ui/primitives';

const CATEGORIES = [
  'ALL',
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

interface NewsListResponse {
  items: Article[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

export function NewsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ALL');
  const [minScore, setMinScore] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);

  const params = new URLSearchParams({
    page: String(page),
    limit: '12',
    ...(search.trim() ? { search: search.trim() } : {}),
    ...(category !== 'ALL' ? { category } : {}),
    ...(minScore ? { minScore } : {}),
    ...(dateFrom ? { dateFrom } : {}),
    ...(dateTo ? { dateTo } : {}),
  });

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['news', page, search, category, minScore, dateFrom, dateTo],
    queryFn: () => apiRequest<NewsListResponse>(`/news?${params.toString()}`),
  });

  const analyzeMutation = useMutation({
    mutationFn: (id: string) => apiRequest<Article>(`/news/${id}/analyze`, { method: 'POST' }),
    onSuccess: (updated) => {
      toast.success('Article analyzed with Gemini.');
      setSelectedArticle(updated);
      queryClient.invalidateQueries({ queryKey: ['news'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const generatePostMutation = useMutation({
    mutationFn: (articleId: string) =>
      apiRequest('/posts/generate', {
        method: 'POST',
        body: JSON.stringify({ articleId, sendEmail: false }),
      }),
    onSuccess: () => {
      toast.success('Learn & Grow draft generated! View it in Learn & Grow Posts.');
      queryClient.invalidateQueries({ queryKey: ['posts'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-white">AI &amp; Technology News Feed</h1>
          <p className="mt-1 text-sm text-slate-400">
            Search collected articles, filter by Gemini category or score, and inspect technical impact.
          </p>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
            <Input
              className="pl-9"
              placeholder="Search headlines, summaries, publishers..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <Select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c === 'ALL' ? 'All Categories' : c}
              </option>
            ))}
          </Select>

          <Select
            value={minScore}
            onChange={(e) => {
              setMinScore(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Any Importance Score</option>
            <option value="8">Score 8+ (High Priority)</option>
            <option value="6">Score 6+ (Digest Eligible)</option>
            <option value="4">Score 4+</option>
          </Select>

          <div className="flex items-center gap-2">
            <Input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              title="From date"
            />
            <Input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              title="To date"
            />
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <LoadingState label="Loading collected articles..." />
      ) : error ? (
        <ErrorState message={(error as Error).message} onRetry={() => refetch()} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          icon={Newspaper}
          title="No matching articles found"
          description="Try broadening your search filters or run the news collection pipeline."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {data.items.map((article) => (
              <Card
                key={article.id}
                className="flex flex-col justify-between hover:border-slate-700 transition-colors"
              >
                <CardContent className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="blue">{article.category || 'Uncategorized'}</Badge>
                      {article.importanceScore ? (
                        <Badge variant={article.importanceScore >= 8 ? 'violet' : 'default'}>
                          Importance {article.importanceScore}/10
                        </Badge>
                      ) : (
                        <Badge variant="amber">Pending Analysis</Badge>
                      )}
                    </div>
                    <span className="text-xs text-slate-400">
                      {article.publisher} • {formatDateTime(article.publishedAt)}
                    </span>
                  </div>

                  <h3 className="text-base font-semibold text-white leading-snug">{article.title}</h3>
                  <p className="text-sm text-slate-300 line-clamp-3">
                    {article.summary || article.description}
                  </p>
                </CardContent>

                <div className="flex items-center justify-between border-t border-slate-800/70 px-5 py-3">
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setSelectedArticle(article)}
                    >
                      <Filter className="h-3.5 w-3.5" />
                      Inspect
                    </Button>
                    {!article.analyzedAt ? (
                      <Button
                        size="sm"
                        variant="violet"
                        disabled={analyzeMutation.isPending}
                        onClick={() => analyzeMutation.mutate(article.id)}
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        Analyze
                      </Button>
                    ) : null}
                  </div>
                  <a
                    href={article.canonicalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300"
                  >
                    Source <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </Card>
            ))}
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between border-t border-slate-800/80 pt-4 text-xs text-slate-400">
            <span>
              Page {data.pagination.page} of {data.pagination.totalPages} ({data.pagination.total} articles)
            </span>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="secondary"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={page >= data.pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </>
      )}

      {/* Detail Modal */}
      {selectedArticle ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-800 bg-[#0f1623] p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap gap-2 mb-2">
                  <Badge variant="blue">{selectedArticle.category || 'Uncategorized'}</Badge>
                  {selectedArticle.importanceScore ? (
                    <Badge variant="violet">Importance {selectedArticle.importanceScore}/10</Badge>
                  ) : null}
                  {selectedArticle.verificationStatus ? (
                    <Badge variant="emerald">{selectedArticle.verificationStatus}</Badge>
                  ) : null}
                </div>
                <h2 className="text-lg font-semibold text-white">{selectedArticle.title}</h2>
                <p className="text-xs text-slate-400 mt-1">
                  {selectedArticle.publisher} • {formatDateTime(selectedArticle.publishedAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedArticle(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3 text-sm text-slate-300">
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Summary</h4>
                <p className="mt-1">{selectedArticle.summary || selectedArticle.description}</p>
              </div>
              {selectedArticle.technicalInnovation ? (
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    What is Technically New?
                  </h4>
                  <p className="mt-1">{selectedArticle.technicalInnovation}</p>
                </div>
              ) : null}
              {selectedArticle.whyItMatters ? (
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Why Does This Matter?
                  </h4>
                  <p className="mt-1">{selectedArticle.whyItMatters}</p>
                </div>
              ) : null}
              {selectedArticle.developerImpact ? (
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Engineering Impact
                  </h4>
                  <p className="mt-1 whitespace-pre-line">{selectedArticle.developerImpact}</p>
                </div>
              ) : null}
              {selectedArticle.learningRecommendation ? (
                <div className="rounded-lg border border-violet-500/20 bg-violet-950/20 p-3">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-violet-300">
                    Practical Learning Recommendation
                  </h4>
                  <p className="mt-1 text-slate-200">{selectedArticle.learningRecommendation}</p>
                </div>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-4">
              <a
                href={selectedArticle.canonicalUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-400 hover:text-blue-300"
              >
                Read original article <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={analyzeMutation.isPending}
                  onClick={() => analyzeMutation.mutate(selectedArticle.id)}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {selectedArticle.analyzedAt ? 'Re-analyze' : 'Analyze with Gemini'}
                </Button>
                <Button
                  size="sm"
                  variant="violet"
                  disabled={generatePostMutation.isPending}
                  onClick={() => generatePostMutation.mutate(selectedArticle.id)}
                >
                  Generate Learn &amp; Grow Draft
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
