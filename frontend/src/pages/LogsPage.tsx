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

  if (isLoading) return <LoadingState label="Loading execution ledger..." />;
  if (error) return <ErrorState message={(error as Error).message} onRetry={() => refetch()} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#CEC2AD] pb-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917]">
            Run Ledger
          </h1>
          <p className="mt-1 text-sm text-[#575049]">
            Audit trail for AI RSS ingestion, Gemini analysis, daily email digests, and weekly post drafts.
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
          description="Trigger a workflow from the Run Controller or Workflow Deck to see execution history."
        />
      ) : (
        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#CEC2AD] bg-[#EAE2D3] font-mono text-xs uppercase text-[#433C36]">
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
              <tbody className="divide-y divide-[#DED4C3]">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#EAE2D3]/45">
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-[#1C1917]">
                      {log.workflowName}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[#575049]">{log.triggerType}</td>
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
                    <td className="px-4 py-3 font-mono text-xs text-[#38322D]">
                      {formatDateTime(log.startedAt)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs">{log.articlesFetched}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs">{log.articlesProcessed}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs">{log.duplicatesFiltered}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs">{log.articlesAnalyzed}</td>
                    <td
                      className="px-4 py-3 max-w-xs truncate text-xs text-[#8F1F20]"
                      title={log.errorMessage || ''}
                    >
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
