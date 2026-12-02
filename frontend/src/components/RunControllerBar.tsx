import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Cpu, Play, RefreshCw, Sparkles, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { apiRequest } from '@/lib/api';
import type { CollectionRunSummary } from '@/types/api';
import { Badge, Button, Card, CardContent } from '@/components/ui/primitives';

interface RunControllerBarProps {
  storageMode?: 'database' | 'live-memory';
  lastRunLabel?: string | null;
  onCollectionComplete?: (summary: CollectionRunSummary) => void;
  onRefresh?: () => void;
}

export function RunControllerBar({
  storageMode,
  lastRunLabel,
  onCollectionComplete,
  onRefresh,
}: RunControllerBarProps) {
  const queryClient = useQueryClient();
  const [lastSummary, setLastSummary] = useState<CollectionRunSummary | null>(null);

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    queryClient.invalidateQueries({ queryKey: ['news'] });
    queryClient.invalidateQueries({ queryKey: ['sources'] });
    queryClient.invalidateQueries({ queryKey: ['automation-status'] });
    queryClient.invalidateQueries({ queryKey: ['executions'] });
    queryClient.invalidateQueries({ queryKey: ['learning'] });
  };

  const collectMutation = useMutation({
    mutationFn: () => apiRequest<CollectionRunSummary>('/news/collect', { method: 'POST' }),
    onSuccess: (summary) => {
      setLastSummary(summary);
      toast.success(
        `AI news fetch complete: ${summary.articlesSaved} new AI stories saved (${summary.articlesFetched} scanned).`
      );
      invalidateAll();
      onCollectionComplete?.(summary);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const analyzeMutation = useMutation({
    mutationFn: () =>
      apiRequest<{ analyzed: number; failed: number }>('/news/analyze-pending', {
        method: 'POST',
      }),
    onSuccess: (res) => {
      toast.success(`Gemini enriched ${res.analyzed} AI articles.`);
      invalidateAll();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const activeStorage = lastSummary?.storageMode ?? storageMode;

  return (
    <Card className="border-[#292524] bg-[#FBF8F1]">
      <CardContent className="p-4 sm:p-5 space-y-3">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-base font-bold text-[#1C1917]">
                AI News Run Controller
              </h2>
              <Badge variant="emerald">
                <Cpu className="h-3 w-3" />
                AI-ONLY FILTER
              </Badge>
              {activeStorage === 'live-memory' ? (
                <Badge variant="amber">
                  <AlertTriangle className="h-3 w-3" />
                  LIVE RSS MODE
                </Badge>
              ) : activeStorage === 'database' ? (
                <Badge variant="blue">POSTGRES SYNCED</Badge>
              ) : null}
            </div>
            <p className="text-xs text-[#575049]">
              Fetches the latest AI-only articles from active feeds, links directly to each source, and enriches top items with Gemini.
              {lastRunLabel ? (
                <span className="ml-2 font-mono text-[#1C1917]">Last run: {lastRunLabel}</span>
              ) : null}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Button
              onClick={() => collectMutation.mutate()}
              disabled={collectMutation.isPending}
            >
              <Play className="h-4 w-4" />
              {collectMutation.isPending ? 'Fetching Latest AI News...' : 'Fetch Latest AI News'}
            </Button>

            <Button
              variant="violet"
              onClick={() => analyzeMutation.mutate()}
              disabled={analyzeMutation.isPending || collectMutation.isPending}
            >
              <Sparkles className="h-4 w-4" />
              {analyzeMutation.isPending ? 'Enriching...' : 'Enrich with Gemini'}
            </Button>

            {onRefresh ? (
              <Button
                variant="secondary"
                onClick={onRefresh}
                disabled={collectMutation.isPending}
                title="Reload current view"
              >
                <RefreshCw className="h-4 w-4" />
                Refresh
              </Button>
            ) : null}
          </div>
        </div>

        {lastSummary ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#CEC2AD] bg-[#EAE2D3]/65 px-3.5 py-2 text-xs">
            <div className="flex flex-wrap items-center gap-2 text-[#1C1917]">
              <CheckCircle2 className="h-4 w-4 text-[#2D6A4F] shrink-0" />
              <span className="font-semibold">Run {lastSummary.status}:</span>
              <span className="font-mono">
                {lastSummary.sourcesSucceeded}/{lastSummary.sourcesProcessed} feeds OK
              </span>
              <span>•</span>
              <span className="font-mono">{lastSummary.articlesFetched} scanned</span>
              <span>•</span>
              <span className="font-mono text-[#2D6A4F] font-bold">
                {lastSummary.articlesSaved} AI saved
              </span>
              <span>•</span>
              <span className="font-mono text-[#575049]">
                {lastSummary.irrelevantFiltered} non-AI filtered, {lastSummary.duplicatesFiltered} dupes
              </span>
              {lastSummary.articlesAnalyzed > 0 ? (
                <>
                  <span>•</span>
                  <span className="font-mono text-[#9E3516] font-bold">
                    {lastSummary.articlesAnalyzed} analyzed
                  </span>
                </>
              ) : null}
            </div>
            {lastSummary.sourceErrors.length > 0 ? (
              <span className="font-mono text-[#9E2A2B]">
                {lastSummary.sourceErrors.length} feed warning(s)
              </span>
            ) : null}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
