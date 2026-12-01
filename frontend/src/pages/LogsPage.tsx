import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Activity } from 'lucide-react';
import { apiRequest } from '@/lib/api';
import { formatDateTime } from '@/lib/utils';
import type { AutomationExecution } from '@/types/api';
import {
  Badge,
  Card,
  CardContent,
  EmptyState,
  ErrorState,
  LoadingState,
  Select,
} from '@/components/ui/primitives';

export function LogsPage() {
  const [workflowFilter, setWorkflowFilter] = useState('ALL');

  const { data: logs, isLoading, error, refetch } = useQuery({
    queryKey: ['executions', workflowFilter],
    queryFn: () =>
      apiRequest<AutomationExecution[]>(
        `/automation/executions?limit=50${
          workflowFilter !== 'ALL' ? `&workflowName=${workflowFilter}` : ''
        }`
      ),
  });

  if (isLoading) return <LoadingState label="Loading execution logs..." />;
  if (error) return <ErrorState message={(error as Error).message} onRetry={() => refetch()} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-white">Automation Execution Logs</h1>
          <p className="mt-1 text-sm text-slate-400">
            Audit trail for RSS ingestion, Gemini analysis, daily email digests, and weekly post drafts.
          </p>
        </div>
        <Select value={workflowFilter} onChange={(e) => setWorkflowFilter(e.target.value)}>
          <option value="ALL">All Workflows</option>
          <option value="daily-news-collection">daily-news-collection</option>
          <option value="daily-email-digest">daily-email-digest</option>
          <option value="weekly-learn-grow-posts">weekly-learn-grow-posts</option>
        </Select>
      </div>

      {!logs || logs.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="No execution logs recorded"
          description="Trigger a workflow from the Automation page or wait for the scheduled run."
        />
      ) : (
        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 bg-[#0b101b] text-xs uppercase text-slate-400">
                <tr>
                  <th className="px-4 py-3">Workflow</th>
                  <th className="px-4 py-3">Trigger</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Started</th>
                  <th className="px-4 py-3 text-right">Fetched</th>
                  <th className="px-4 py-3 text-right">Saved</th>
                  <th className="px-4 py-3 text-right">Deduped</th>
                  <th className="px-4 py-3 text-right">Analyzed</th>
                  <th className="px-4 py-3">Notes / Errors</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-800/30">
                    <td className="px-4 py-3 font-mono text-xs text-white">{log.workflowName}</td>
                    <td className="px-4 py-3 text-xs text-slate-400">{log.triggerType}</td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          log.status === 'SUCCESS'
                            ? 'emerald'
                            : log.status === 'FAILED'
                              ? 'rose'
                              : log.status === 'PARTIAL'
                                ? 'amber'
                                : 'blue'
                        }
                      >
                        {log.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-300">
                      {formatDateTime(log.startedAt)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs">{log.articlesFetched}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs">{log.articlesProcessed}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs">{log.duplicatesFiltered}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs">{log.articlesAnalyzed}</td>
                    <td className="px-4 py-3 max-w-xs truncate text-xs text-rose-300" title={log.errorMessage || ''}>
                      {log.errorMessage || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
