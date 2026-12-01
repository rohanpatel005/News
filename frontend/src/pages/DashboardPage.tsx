import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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
  Play,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiRequest } from '@/lib/api';
import { formatDateTime, formatShortDate } from '@/lib/utils';
import type { DashboardPayload } from '@/types/api';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/components/ui/primitives';

const PIE_COLORS = ['#3b82f6', '#8b5cf6', '#06b6d4', '#10b981', '#f59e0b', '#ec4899'];

export function DashboardPage() {
  const queryClient = useQueryClient();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => apiRequest<DashboardPayload>('/dashboard'),
  });

  const collectMutation = useMutation({
    mutationFn: () => apiRequest('/news/collect', { method: 'POST' }),
    onSuccess: () => {
      toast.success('News collection pipeline completed.');
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['news'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (isLoading) return <LoadingState label="Loading intelligence dashboard..." />;
  if (error || !data) {
    return (
      <ErrorState
        message={error instanceof Error ? error.message : 'Unable to load dashboard'}
        onRetry={() => refetch()}
      />
    );
  }

  const { metrics, charts, topStories } = data;

  const kpis = [
    { label: 'Total Articles Collected', value: metrics.totalArticles, icon: Newspaper, accent: 'text-blue-400' },
    { label: 'Articles Collected Today', value: metrics.articlesToday, icon: RefreshCw, accent: 'text-cyan-400' },
    { label: 'AI-Related Articles', value: metrics.aiRelatedArticles, icon: Cpu, accent: 'text-violet-400' },
    { label: 'High-Priority Stories', value: metrics.highPriorityStories, icon: Flame, accent: 'text-amber-400' },
    { label: 'Analyzed by Gemini', value: metrics.articlesAnalyzed, icon: Sparkles, accent: 'text-indigo-400' },
    { label: 'Duplicates Filtered', value: metrics.duplicatesFiltered, icon: CopyCheck, accent: 'text-emerald-400' },
    { label: 'Posts Generated (Week)', value: metrics.postsGeneratedThisWeek, icon: FilePlus2, accent: 'text-blue-300' },
    { label: 'Posts Published (Week)', value: metrics.postsPublishedThisWeek, icon: FileCheck2, accent: 'text-emerald-300' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Engineering News Command Center</h1>
          <p className="mt-1 text-sm text-slate-400">
            Automated AI &amp; backend intelligence, Gemini scoring, and weekly Learn &amp; Grow curation.
          </p>
        </div>
        <Button
          onClick={() => collectMutation.mutate()}
          disabled={collectMutation.isPending}
          className="shrink-0"
        >
          <Play className="h-4 w-4" />
          {collectMutation.isPending ? 'Collecting & Analyzing...' : 'Run Collection Now'}
        </Button>
      </div>

      {/* Execution Status Banner */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card className="bg-[#0d1421]">
          <CardContent className="flex items-center justify-between py-4">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-emerald-500/10 p-2.5 text-emerald-400">
                <CheckCircle2 className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  Last Successful Execution
                </p>
                <p className="mt-0.5 text-sm font-medium text-slate-100">
                  {metrics.lastSuccessfulExecution
                    ? `${metrics.lastSuccessfulExecution.workflowName} • ${formatDateTime(
                        metrics.lastSuccessfulExecution.completedAt
                      )}`
                    : 'No successful runs recorded yet'}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-[#0d1421]">
          <CardContent className="flex items-center justify-between py-4">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-blue-500/10 p-2.5 text-blue-400">
                <Clock className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                  Next Scheduled Execution
                </p>
                <p className="mt-0.5 text-sm font-medium text-slate-100">
                  {metrics.nextScheduledExecution
                    ? `${metrics.nextScheduledExecution.workflowName} • ${formatDateTime(
                        metrics.nextScheduledExecution.nextRun
                      )}`
                    : 'Configured via scheduler'}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((kpi) => (
          <Card key={kpi.label} className="hover:border-slate-700/80 transition-colors">
            <CardContent className="flex items-start justify-between p-4">
              <div>
                <p className="text-xs font-medium text-slate-400">{kpi.label}</p>
                <p className="mt-2 font-mono text-2xl font-semibold text-white">{kpi.value}</p>
              </div>
              <div className={`rounded-lg bg-slate-800/70 p-2 ${kpi.accent}`}>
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
            <h2 className="text-sm font-semibold text-white">News Collected (Last 7 Days)</h2>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={charts.newsLast7Days}>
                <defs>
                  <linearGradient id="newsGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="date" tick={{ fill: '#94a3b8', fontSize: 11 }} tickFormatter={(v) => v.slice(5)} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} allowDecimals={false} />
                <Tooltip contentStyle={{ backgroundColor: '#0f1623', borderColor: '#1e293b', color: '#f8fafc' }} />
                <Area type="monotone" dataKey="total" stroke="#3b82f6" fill="url(#newsGrad)" name="Total Articles" />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold text-white">News Category Distribution</h2>
          </CardHeader>
          <CardContent className="h-64">
            {charts.categoryDistribution.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-500">
                Collect and analyze news to populate category distribution.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={charts.categoryDistribution}
                    dataKey="count"
                    nameKey="category"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={82}
                    paddingAngle={2}
                  >
                    {charts.categoryDistribution.map((entry, idx) => (
                      <Cell key={entry.category} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={{ backgroundColor: '#0f1623', borderColor: '#1e293b', color: '#f8fafc' }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold text-white">Daily Automation Execution Status</h2>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.dailyAutomationStatus}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="date" tick={{ fill: '#94a3b8', fontSize: 11 }} tickFormatter={(v) => v.slice(5)} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} allowDecimals={false} />
                <Tooltip contentStyle={{ backgroundColor: '#0f1623', borderColor: '#1e293b', color: '#f8fafc' }} />
                <Bar dataKey="success" stackId="a" fill="#10b981" name="Success" />
                <Bar dataKey="partial" stackId="a" fill="#f59e0b" name="Partial" />
                <Bar dataKey="failed" stackId="a" fill="#ef4444" name="Failed" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold text-white">AI News Trends (AI vs High-Priority)</h2>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={charts.aiNewsTrends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="date" tick={{ fill: '#94a3b8', fontSize: 11 }} tickFormatter={(v) => v.slice(5)} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} allowDecimals={false} />
                <Tooltip contentStyle={{ backgroundColor: '#0f1623', borderColor: '#1e293b', color: '#f8fafc' }} />
                <Line type="monotone" dataKey="aiCount" stroke="#8b5cf6" strokeWidth={2} name="AI Articles" />
                <Line type="monotone" dataKey="highPriority" stroke="#f59e0b" strokeWidth={2} name="Score 8+" />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Today's Top AI Stories */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-violet-400" />
            <h2 className="text-lg font-semibold text-white">Today&apos;s Top AI Stories</h2>
          </div>
          <span className="text-xs text-slate-400">Top 5 ranked by Gemini importance score</span>
        </div>

        {topStories.length === 0 ? (
          <EmptyState
            icon={Sparkles}
            title="No analyzed stories yet"
            description="Run news collection with a configured Gemini API key to rank and summarize the top AI stories."
            action={
              <Button size="sm" onClick={() => collectMutation.mutate()} disabled={collectMutation.isPending}>
                Run Collection Now
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {topStories.map((story) => (
              <Card key={story.id} className="flex flex-col justify-between hover:border-blue-500/40 transition-colors">
                <CardContent className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="blue">{story.category || 'Technology'}</Badge>
                      <Badge variant="violet">Score {story.importanceScore ?? '-'}/10</Badge>
                    </div>
                    <span className="text-xs text-slate-400">
                      {story.publisher} • {formatShortDate(story.publishedAt)}
                    </span>
                  </div>

                  <h3 className="text-base font-semibold leading-snug text-white">{story.title}</h3>
                  <p className="text-sm leading-relaxed text-slate-300">
                    {story.summary || story.description}
                  </p>
                </CardContent>
                <div className="border-t border-slate-800/70 px-5 py-3 flex items-center justify-between">
                  <span className="text-[11px] font-mono text-slate-500">
                    {story.verificationStatus || 'VERIFIED'}
                  </span>
                  <a
                    href={story.canonicalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-400 hover:text-blue-300"
                  >
                    Read original article
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
