import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, FileText, Newspaper, RotateCcw, Search, Sparkles, X } from 'lucide-react';
import { toast } from 'sonner';
import { apiRequest } from '@/lib/api';
import { formatDateTime } from '@/lib/utils';
import type { Article } from '@/types/api';
import { RunControllerBar } from '@/components/RunControllerBar';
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

const AI_CATEGORIES = [
  'ALL',
  'AI Model Releases',
  'LLM Research',
  'AI Agents',
  'Generative AI',
  'Open Source AI',
  'Machine Learning',
  'Deep Learning',
  'AI Developer Tools',
];

interface NewsListResponse {
  storageMode?: 'database' | 'live-memory';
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

  const hasFilters = Boolean(search.trim() || category !== 'ALL' || minScore || dateFrom || dateTo);

  const resetFilters = () => {
    setSearch('');
    setCategory('ALL');
    setMinScore('');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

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
      toast.success('Article enriched with Gemini.');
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
      toast.success('Learn & Grow draft generated! View it in Learn & Grow.');
      queryClient.invalidateQueries({ queryKey: ['posts'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="space-y-6">
      <div className="border-b border-[#CEC2AD] pb-4">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917]">
          AI News Wire
        </h1>
        <p className="mt-1 text-sm text-[#575049]">
          Latest strictly AI-related stories sorted newest-first, each linked directly to its original source.
        </p>
      </div>

      {/* Always-visible Run Controller */}
      <RunControllerBar
        storageMode={data?.storageMode}
        onCollectionComplete={() => {
          setPage(1);
          refetch();
        }}
        onRefresh={() => refetch()}
      />

      {/* Filters */}
      <Card>
        <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative sm:col-span-2 lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#756C63]" />
            <Input
              className="pl-9"
              placeholder="Search AI headlines, models, publishers..."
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
            {AI_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c === 'ALL' ? 'All AI Categories' : c}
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

          <div className="grid grid-cols-2 gap-2 sm:col-span-2 lg:col-span-2">
            <Input
              type="date"
              className="min-w-0"
              aria-label="From date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              title="From date"
            />
            <Input
              type="date"
              className="min-w-0"
              aria-label="To date"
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
        <LoadingState label="Loading latest AI articles..." />
      ) : error ? (
        <ErrorState message={(error as Error).message} onRetry={() => refetch()} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          icon={Newspaper}
          title={hasFilters ? 'No AI articles match these filters' : 'No AI articles collected yet'}
          description={
            hasFilters
              ? 'Clear active filters or run a fresh AI news collection above.'
              : 'Click Fetch Latest AI News in the Run Controller above to pull the latest AI stories and source links.'
          }
          action={
            hasFilters ? (
              <Button variant="secondary" size="sm" onClick={resetFilters}>
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {data.items.map((article) => (
              <Card
                key={article.id}
                className="flex flex-col justify-between hover:border-[#292524] transition-colors"
              >
                <CardContent className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="blue">{article.category || 'Generative AI'}</Badge>
                      {article.importanceScore ? (
                        <Badge variant={article.importanceScore >= 8 ? 'violet' : 'default'}>
                          Importance {article.importanceScore}/10
                        </Badge>
                      ) : (
                        <Badge variant="amber">Fresh AI Wire</Badge>
                      )}
                    </div>
                    <span className="font-mono text-xs text-[#575049]">
                      {article.publisher} • {formatDateTime(article.publishedAt)}
                    </span>
                  </div>

                  <h3 className="font-display text-base font-bold text-[#1C1917] leading-snug">
                    <a
                      href={article.canonicalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-[#C84B24] transition-colors"
                    >
                      {article.title}
                    </a>
                  </h3>
                  <p className="text-sm text-[#433C36] line-clamp-3">
                    {article.summary || article.description}
                  </p>
                </CardContent>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#DED4C3] bg-[#EAE2D3]/40 px-5 py-3 rounded-b-xl">
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setSelectedArticle(article)}
                    >
                      <FileText className="h-3.5 w-3.5" />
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
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#963416] bg-[#C84B24] px-3 py-1 text-xs font-semibold text-[#FBF8F1] hover:bg-[#AD3D1B] transition-colors"
                  >
                    Read at Source
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </Card>
            ))}
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between border-t border-[#CEC2AD] pt-4 text-xs text-[#575049]">
            <span className="font-mono">
              Page {data.pagination.page} of {data.pagination.totalPages} ({data.pagination.total} AI articles)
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
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={selectedArticle.title}
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-[#292524] bg-[#FBF8F1] p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap gap-2 mb-2">
                  <Badge variant="blue">{selectedArticle.category || 'Generative AI'}</Badge>
                  {selectedArticle.importanceScore ? (
                    <Badge variant="violet">Importance {selectedArticle.importanceScore}/10</Badge>
                  ) : null}
                  {selectedArticle.verificationStatus ? (
                    <Badge variant="emerald">{selectedArticle.verificationStatus}</Badge>
                  ) : null}
                </div>
                <h2 className="font-display text-lg font-bold text-[#1C1917]">
                  {selectedArticle.title}
                </h2>
                <p className="font-mono text-xs text-[#575049] mt-1">
                  {selectedArticle.publisher} • {formatDateTime(selectedArticle.publishedAt)}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setSelectedArticle(null)}
                className="text-[#575049] hover:text-[#1C1917] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3 text-sm text-[#38322D]">
              <div>
                <h4 className="font-mono text-xs font-bold uppercase tracking-wider text-[#575049]">
                  Summary
                </h4>
                <p className="mt-1 leading-relaxed">
                  {selectedArticle.summary || selectedArticle.description}
                </p>
              </div>
              {selectedArticle.technicalInnovation ? (
                <div>
                  <h4 className="font-mono text-xs font-bold uppercase tracking-wider text-[#575049]">
                    What is Technically New?
                  </h4>
                  <p className="mt-1 leading-relaxed">{selectedArticle.technicalInnovation}</p>
                </div>
              ) : null}
              {selectedArticle.whyItMatters ? (
                <div>
                  <h4 className="font-mono text-xs font-bold uppercase tracking-wider text-[#575049]">
                    Why Does This Matter?
                  </h4>
                  <p className="mt-1 leading-relaxed">{selectedArticle.whyItMatters}</p>
                </div>
              ) : null}
              {selectedArticle.developerImpact ? (
                <div>
                  <h4 className="font-mono text-xs font-bold uppercase tracking-wider text-[#575049]">
                    Engineering Impact
                  </h4>
                  <p className="mt-1 whitespace-pre-line leading-relaxed">
                    {selectedArticle.developerImpact}
                  </p>
                </div>
              ) : null}
              {selectedArticle.learningRecommendation ? (
                <div className="rounded-lg border border-[#E0B09F] bg-[#F8EAE3] p-3">
                  <h4 className="font-mono text-xs font-bold uppercase tracking-wider text-[#9E3516]">
                    Practical Learning Recommendation
                  </h4>
                  <p className="mt-1 text-[#1C1917]">{selectedArticle.learningRecommendation}</p>
                </div>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#DED4C3] pt-4">
              <a
                href={selectedArticle.canonicalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-md border border-[#963416] bg-[#C84B24] px-3 py-1.5 text-xs font-semibold text-[#FBF8F1] hover:bg-[#AD3D1B]"
              >
                Read Original Source <ExternalLink className="h-3.5 w-3.5" />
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
