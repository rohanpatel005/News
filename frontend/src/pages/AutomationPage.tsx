import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bot, Mail, Play, Sparkles, CheckCircle2, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import { apiRequest } from '@/lib/api';
import { formatDateTime } from '@/lib/utils';
import type { IntegrationStatus, WorkflowConfig } from '@/types/api';
import { RunControllerBar } from '@/components/RunControllerBar';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  ErrorState,
  Input,
  LoadingState,
  Switch,
} from '@/components/ui/primitives';

interface AutomationStatusResponse {
  storageMode?: 'database' | 'live-memory';
  integrations: IntegrationStatus;
  workflows: WorkflowConfig[];
}

export function AutomationPage() {
  const queryClient = useQueryClient();
  const [testEmailAddress, setTestEmailAddress] = useState('');

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['automation-status'],
    queryFn: () => apiRequest<AutomationStatusResponse>('/automation/status'),
  });

  const triggerMutation = useMutation({
    mutationFn: (workflow: string) =>
      apiRequest('/automation/trigger', {
        method: 'POST',
        body: JSON.stringify({ workflow, triggerType: 'MANUAL' }),
      }),
    onSuccess: (_res, workflow) => {
      toast.success(`Workflow "${workflow}" executed.`);
      queryClient.invalidateQueries({ queryKey: ['automation-status'] });
      queryClient.invalidateQueries({ queryKey: ['executions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['news'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ name, isEnabled }: { name: string; isEnabled: boolean }) =>
      apiRequest(`/automation/workflows/${name}`, {
        method: 'PATCH',
        body: JSON.stringify({ isEnabled }),
      }),
    onSuccess: () => {
      toast.success('Workflow schedule updated.');
      queryClient.invalidateQueries({ queryKey: ['automation-status'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const testEmailMutation = useMutation({
    mutationFn: () =>
      apiRequest('/automation/test-email', {
        method: 'POST',
        body: JSON.stringify(
          testEmailAddress.trim() ? { recipientEmail: testEmailAddress.trim() } : {}
        ),
      }),
    onSuccess: () => toast.success('Test email dispatched successfully.'),
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="space-y-6">
      <div className="border-b border-[#CEC2AD] pb-4">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917]">
          Workflow &amp; Automation Deck
        </h1>
        <p className="mt-1 text-sm text-[#575049]">
          Manage scheduled AI workflows, inspect integration readiness, and trigger pipelines manually.
        </p>
      </div>

      {/* Always-visible Run Controller */}
      <RunControllerBar storageMode={data?.storageMode} onRefresh={() => refetch()} />

      {/* Manual Quick Actions — always available */}
      <Card>
        <CardHeader>
          <h2 className="font-display text-sm font-bold text-[#1C1917]">
            Manual Pipeline Triggers &amp; Test Email
          </h2>
        </CardHeader>
        <CardContent className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2.5">
            <Button
              onClick={() => triggerMutation.mutate('daily-news-collection')}
              disabled={triggerMutation.isPending}
            >
              <Play className="h-4 w-4" />
              Collect AI News
            </Button>
            <Button
              variant="violet"
              onClick={() => triggerMutation.mutate('ai-analysis')}
              disabled={triggerMutation.isPending}
            >
              <Sparkles className="h-4 w-4" />
              Run AI Analysis
            </Button>
            <Button
              variant="secondary"
              onClick={() => triggerMutation.mutate('daily-email-digest')}
              disabled={triggerMutation.isPending}
            >
              <Mail className="h-4 w-4" />
              Send Daily Digest
            </Button>
            <Button
              variant="secondary"
              onClick={() => triggerMutation.mutate('weekly-learn-grow-posts')}
              disabled={triggerMutation.isPending}
            >
              <Bot className="h-4 w-4" />
              Generate Weekly Post
            </Button>
          </div>

          <div className="flex items-center gap-2">
            <Input
              type="email"
              placeholder="Override test email (optional)"
              value={testEmailAddress}
              onChange={(e) => setTestEmailAddress(e.target.value)}
              className="w-60"
            />
            <Button
              variant="secondary"
              disabled={testEmailMutation.isPending}
              onClick={() => testEmailMutation.mutate()}
            >
              <Mail className="h-4 w-4" />
              {testEmailMutation.isPending ? 'Sending...' : 'Send Test Email'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <LoadingState label="Loading workflow status..." />
      ) : error || !data ? (
        <ErrorState
          message={error instanceof Error ? error.message : 'Unable to load workflow status'}
          onRetry={() => refetch()}
        />
      ) : (
        <>
          {/* Integration Readiness */}
          <Card>
            <CardHeader>
              <h2 className="font-display text-sm font-bold text-[#1C1917]">
                Integration Health (Secrets Managed Server-Side)
              </h2>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { label: 'Google Gemini API', ready: data.integrations.geminiConfigured },
                { label: 'Gmail OAuth2 / SMTP', ready: data.integrations.emailConfigured },
                { label: 'n8n Cloud Webhooks', ready: data.integrations.n8nConfigured },
                { label: 'App Cron Scheduler', ready: data.integrations.schedulerEnabled },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between rounded-lg border border-[#CEC2AD] bg-[#EAE2D3]/60 px-3.5 py-2.5"
                >
                  <span className="text-xs font-semibold text-[#1C1917]">{item.label}</span>
                  <Badge variant={item.ready ? 'emerald' : 'amber'}>
                    {item.ready ? <CheckCircle2 className="h-3 w-3" /> : <AlertCircle className="h-3 w-3" />}
                    {item.ready ? 'Ready' : 'Unconfigured'}
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Workflow Cards */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {data.workflows.map((wf) => (
              <Card key={wf.id} className="flex flex-col justify-between">
                <CardContent className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-base font-bold text-[#1C1917]">
                        {wf.displayName}
                      </h3>
                      <p className="mt-1 font-mono text-xs text-[#9E3516]">
                        {wf.cronExpression} ({wf.timezone})
                      </p>
                    </div>
                    <Switch
                      checked={wf.isEnabled}
                      onCheckedChange={(checked) =>
                        toggleMutation.mutate({ name: wf.workflowName, isEnabled: checked })
                      }
                    />
                  </div>
                  <p className="text-xs leading-relaxed text-[#575049]">{wf.description}</p>

                  <div className="space-y-1.5 rounded-lg border border-[#CEC2AD] bg-[#EAE2D3]/50 p-3 text-xs">
                    <div className="flex justify-between">
                      <span className="text-[#575049]">Last Execution:</span>
                      <span className="font-mono text-[#1C1917]">
                        {wf.lastExecution ? formatDateTime(wf.lastExecution.startedAt) : 'Never'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#575049]">Last Status:</span>
                      {wf.lastExecution ? (
                        <Badge
                          variant={
                            wf.lastExecution.status === 'SUCCESS'
                              ? 'emerald'
                              : wf.lastExecution.status === 'FAILED'
                                ? 'rose'
                                : 'amber'
                          }
                        >
                          {wf.lastExecution.status}
                        </Badge>
                      ) : (
                        <span className="text-[#756C63]">—</span>
                      )}
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#575049]">Next Execution:</span>
                      <span className="font-mono text-[#1C1917]">{formatDateTime(wf.nextExecution)}</span>
                    </div>
                  </div>
                </CardContent>

                <div className="border-t border-[#DED4C3] px-5 py-3">
                  <Button
                    size="sm"
                    variant="secondary"
                    className="w-full"
                    disabled={triggerMutation.isPending}
                    onClick={() => triggerMutation.mutate(wf.workflowName)}
                  >
                    <Play className="h-3.5 w-3.5" />
                    Run Now
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
