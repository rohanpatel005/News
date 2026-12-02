import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  BarChart,
  Bar,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Area,
  AreaChart,
} from 'recharts';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  CopyCheck,
  Cpu,
  ExternalLink,
  FileCheck2,
  FilePlus2,
  Flame,
  Newspaper,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { apiRequest } from '@/lib/api';
import { formatDateTime, formatShortDate } from '@/lib/utils';
import type { DashboardPayload } from '@/types/api';
import { RunControllerBar } from '@/components/RunControllerBar';
import {
  Badge,
  Card,
  CardContent,
  CardHeader,
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/components/ui/primitives';

const PIE_COLORS = ['#C84B24', '#2D6A4F', '#2B5B84', '#9A6316', '#6E4A75', '#9E2A2B'];

const RETRO_TOOLTIP_STYLE = {
  backgroundColor: '#FBF8F1',
  borderColor: '#292524',
  color: '#1C1917',
  borderRadius: '8px',
  fontSize: '12px',
};

export function DashboardPage() {
  const queryClient = useQueryClient();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => apiRequest<DashboardPayload>('/dashboard'),
  });

  const lastRunLabel = data?.metrics.lastSuccessfulExecution
    ? formatDateTime(data.metrics.lastSuccessfulExecution.completedAt)
    : null;

  const kpis = data
    ? [
        { label: 'AI Articles Collected', value: data.metrics.totalArticles, icon: Newspaper, accent: 'text-[#C84B24]' },
        { label: 'Collected Today', value: data.metrics.articlesToday, icon: RefreshCw, accent: 'text-[#2B5B84]' },
        { label: 'AI-Verified Pool', value: data.metrics.aiRelatedArticles, icon: Cpu, accent: 'text-[#2D6A4F]' },
        { label: 'High-Priority (8+)', value: data.metrics.highPriorityStories, icon: Flame, accent: 'text-[#9A6316]' },
        { label: 'Gemini Analyzed', value: data.metrics.articlesAnalyzed, icon: Sparkles, accent: 'text-[#9E3516]' },
        { label: 'Duplicates Filtered', value: data.metrics.duplicatesFiltered, icon: CopyCheck, accent: 'text-[#2D6A4F]' },
        { label: 'Drafts (This Week)', value: data.metrics.postsGeneratedThisWeek, icon: FilePlus2, accent: 'text-[#2B5B84]' },
        { label: 'Published (This Week)', value: data.metrics.postsPublishedThisWeek, icon: FileCheck2, accent: 'text-[#2D6A4F]' },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="border-b border-[#CEC2AD] pb-4">
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1C1917]">
          AI Engineering Newsroom
        </h1>
        <p className="mt-1 text-sm text-[#575049]">
          Strictly AI-related news collection, direct publisher links, Gemini technical scoring, and weekly Learn &amp; Grow curation.
        </p>
      </div>

      {/* Always-visible Run Controller */}
      <RunControllerBar
        storageMode={data?.storageMode}
        lastRunLabel={lastRunLabel}
        onRefresh={() => {
          queryClient.invalidateQueries({ queryKey: ['dashboard'] });
          refetch();
        }}
      />

      {isLoading ? (
        <LoadingState label="Loading AI newsroom edition..." />
      ) : error || !data ? (
        <ErrorState
          message={error instanceof Error ? error.message : 'Unable to load dashboard metrics'}
          onRetry={() => refetch()}
        />
      ) : (
        <>
          {/* Latest AI News Dispatch — placed right under the Run Controller for immediate access */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Award className="h-5 w-5 text-[#C84B24]" />
                <h2 className="font-display text-lg font-bold text-[#1C1917]">
                  Latest AI News Dispatch
                </h2>
              </div>
              <Link
                to="/news"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#C84B24] hover:text-[#AD3D1B]"
              >
                Open Full AI News Wire
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {data.topStories.length === 0 ? (
              <EmptyState
                icon={Newspaper}
                title="No AI stories fetched yet"
                description="Click Fetch Latest AI News in the Run Controller above to pull the latest AI-only stories and source links."
              />
            ) : (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {data.topStories.map((story) => (
                  <Card
                    key={story.id}
                    className="flex flex-col justify-between hover:border-[#292524] transition-colors"
                  >
                    <CardContent className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="blue">{story.category || 'Generative AI'}</Badge>
                          {story.importanceScore ? (
                            <Badge variant="violet">Score {story.importanceScore}/10</Badge>
                          ) : (
                            <Badge variant="amber">Fresh AI Wire</Badge>
                          )}
                        </div>
                        <span className="font-mono text-xs text-[#575049]">
                          {story.publisher} • {formatShortDate(story.publishedAt)}
                        </span>
                      </div>

                      <h3 className="font-display text-base font-bold leading-snug text-[#1C1917]">
                        <a
                          href={story.canonicalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:text-[#C84B24] transition-colors"
                        >
                          {story.title}
                        </a>
                      </h3>
                      <p className="text-sm leading-relaxed text-[#433C36] line-clamp-3">
                        {story.summary || story.description}
                      </p>
                    </CardContent>

                    <div className="border-t border-[#DED4C3] bg-[#EAE2D3]/40 px-5 py-3 flex items-center justify-between gap-2 rounded-b-xl">
                      <span className="font-mono text-[11px] text-[#575049]">
                        {story.verificationStatus || 'VERIFIED_AI_FEED'}
                      </span>
                      <a
                        href={story.canonicalUrl}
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
            )}
          </section>

          {/* Execution Status Banner */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Card className="bg-[#FBF8F1]">
              <CardContent className="flex items-center gap-3 py-4">
                <div className="rounded-lg border border-[#9EC3AE] bg-[#E4EFE8] p-2.5 text-[#1F513B]">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#575049]">
                    Last Successful Run
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-[#1C1917]">
                    {data.metrics.lastSuccessfulExecution
                      ? `${data.metrics.lastSuccessfulExecution.workflowName} • ${formatDateTime(
                          data.metrics.lastSuccessfulExecution.completedAt
                        )}`
                      : 'No completed runs recorded yet'}
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-[#FBF8F1]">
              <CardContent className="flex items-center gap-3 py-4">
                <div className="rounded-lg border border-[#ABC2D6] bg-[#E5EEF5] p-2.5 text-[#1F496B]">
                  <Clock className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#575049]">
                    Next Scheduled Edition
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-[#1C1917]">
                    {data.metrics.nextScheduledExecution
                      ? `${data.metrics.nextScheduledExecution.workflowName} • ${formatDateTime(
                          data.metrics.nextScheduledExecution.nextRun
                        )}`
                      : 'Configured via scheduler'}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* KPI Grid */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {kpis.map((kpi) => (
              <Card key={kpi.label} className="hover:border-[#292524] transition-colors">
                <CardContent className="flex items-start justify-between p-4">
                  <div>
                    <p className="text-xs font-medium text-[#575049]">{kpi.label}</p>
                    <p className="mt-2 font-mono text-2xl font-bold text-[#1C1917]">{kpi.value}</p>
                  </div>
                  <div className={`rounded-lg border border-[#CEC2AD] bg-[#EAE2D3] p-2 ${kpi.accent}`}>
                    <kpi.icon className="h-4 w-4" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Charts Grid */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <h2 className="font-display text-sm font-bold text-[#1C1917]">
                  AI News Collected (Last 7 Days)
                </h2>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.charts.newsLast7Days}>
                    <defs>
                      <linearGradient id="retroNewsGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#C84B24" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#C84B24" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DED4C3" />
                    <XAxis dataKey="date" tick={{ fill: '#575049', fontSize: 11 }} tickFormatter={(v) => v.slice(5)} />
                    <YAxis tick={{ fill: '#575049', fontSize: 11 }} allowDecimals={false} />
                    <Tooltip contentStyle={RETRO_TOOLTIP_STYLE} />
                    <Area
                      type="monotone"
                      dataKey="total"
                      stroke="#C84B24"
                      strokeWidth={2}
                      fill="url(#retroNewsGrad)"
                      name="AI Articles"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <h2 className="font-display text-sm font-bold text-[#1C1917]">
                  AI Topic Distribution
                </h2>
              </CardHeader>
              <CardContent className="h-64">
                {data.charts.categoryDistribution.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-xs text-[#575049]">
                    Fetch AI news to populate topic distribution.
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={data.charts.categoryDistribution}
                        dataKey="count"
                        nameKey="category"
                        cx="50%"
                        cy="50%"
                        innerRadius={48}
                        outerRadius={82}
                        paddingAngle={2}
                      >
                        {data.charts.categoryDistribution.map((entry, idx) => (
                          <Cell key={entry.category} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={RETRO_TOOLTIP_STYLE} />
                    </PieChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <h2 className="font-display text-sm font-bold text-[#1C1917]">
                  Daily Workflow Execution Status
                </h2>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.charts.dailyAutomationStatus}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DED4C3" />
                    <XAxis dataKey="date" tick={{ fill: '#575049', fontSize: 11 }} tickFormatter={(v) => v.slice(5)} />
                    <YAxis tick={{ fill: '#575049', fontSize: 11 }} allowDecimals={false} />
                    <Tooltip contentStyle={RETRO_TOOLTIP_STYLE} />
                    <Bar dataKey="success" stackId="a" fill="#2D6A4F" name="Success" />
                    <Bar dataKey="partial" stackId="a" fill="#B7791F" name="Partial" />
                    <Bar dataKey="failed" stackId="a" fill="#9E2A2B" name="Failed" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <h2 className="font-display text-sm font-bold text-[#1C1917]">
                  AI Volume vs High-Priority (Score 8+)
                </h2>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.charts.aiNewsTrends}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#DED4C3" />
                    <XAxis dataKey="date" tick={{ fill: '#575049', fontSize: 11 }} tickFormatter={(v) => v.slice(5)} />
                    <YAxis tick={{ fill: '#575049', fontSize: 11 }} allowDecimals={false} />
                    <Tooltip contentStyle={RETRO_TOOLTIP_STYLE} />
                    <Line type="monotone" dataKey="aiCount" stroke="#2B5B84" strokeWidth={2} name="AI Articles" />
                    <Line type="monotone" dataKey="highPriority" stroke="#C84B24" strokeWidth={2} name="Score 8+" />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
