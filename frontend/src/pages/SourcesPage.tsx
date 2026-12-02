import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Edit2, ExternalLink, FlaskConical, Plus, Rss, Trash2, X, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { apiRequest } from '@/lib/api';
import { formatDateTime } from '@/lib/utils';
import type { NewsSource } from '@/types/api';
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
  Switch,
} from '@/components/ui/primitives';

const AI_SOURCE_CATEGORIES = [
  'AI Model Releases',
  'LLM Research',
  'AI Agents',
  'Generative AI',
  'Open Source AI',
  'Machine Learning',
  'Deep Learning',
  'AI Developer Tools',
];

interface FeedTestResult {
  reachable: boolean;
  feedTitle: string;
  finalUrl: string;
  itemCount: number;
  sampleItems: Array<{ title: string; link: string; publishedAt: string | null }>;
}

export function SourcesPage() {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSource, setEditingSource] = useState<NewsSource | null>(null);
  const [name, setName] = useState('');
  const [feedUrl, setFeedUrl] = useState('');
  const [category, setCategory] = useState(AI_SOURCE_CATEGORIES[0]);
  const [notes, setNotes] = useState('');
  const [testResult, setTestResult] = useState<{ sourceName: string; data: FeedTestResult } | null>(null);

  const { data: sources, isLoading, error, refetch } = useQuery({
    queryKey: ['sources'],
    queryFn: () => apiRequest<NewsSource[]>('/sources'),
  });

  const openCreateModal = () => {
    setEditingSource(null);
    setName('');
    setFeedUrl('');
    setCategory(AI_SOURCE_CATEGORIES[0]);
    setNotes('');
    setModalOpen(true);
  };

  const openEditModal = (src: NewsSource) => {
    setEditingSource(src);
    setName(src.name);
    setFeedUrl(src.feedUrl);
    setCategory(src.category);
    setNotes(src.notes || '');
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = { name, feedUrl, category, notes: notes || null };
      if (editingSource) {
        return apiRequest<NewsSource>(`/sources/${editingSource.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      }
      return apiRequest<NewsSource>('/sources', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    onSuccess: () => {
      toast.success(editingSource ? 'Source updated.' : 'AI news source added.');
      setModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['sources'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isEnabled }: { id: string; isEnabled: boolean }) =>
      apiRequest<NewsSource>(`/sources/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ isEnabled }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['sources'] }),
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiRequest(`/sources/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('News source deleted.');
      queryClient.invalidateQueries({ queryKey: ['sources'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const testMutation = useMutation({
    mutationFn: async (src: NewsSource) => {
      const data = await apiRequest<FeedTestResult>(`/sources/${src.id}/test`, { method: 'POST' });
      return { sourceName: src.name, data };
    },
    onSuccess: (res) => {
      toast.success(`Feed "${res.sourceName}" verified (${res.data.itemCount} items).`);
      setTestResult(res);
      queryClient.invalidateQueries({ queryKey: ['sources'] });
    },
    onError: (err: Error) => {
      toast.error(err.message);
      queryClient.invalidateQueries({ queryKey: ['sources'] });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveMutation.mutate();
  };

  if (isLoading) return <LoadingState label="Loading RSS news sources..." />;
  if (error) return <ErrorState message={(error as Error).message} onRetry={() => refetch()} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#CEC2AD] pb-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917]">
            RSS Feeds &amp; Sources
          </h1>
          <p className="mt-1 text-sm text-[#575049]">
            Configure RSS/Atom feeds, test live feed reachability, and monitor AI ingestion health.
          </p>
        </div>
        <Button onClick={openCreateModal}>
          <Plus className="h-4 w-4" />
          Add News Source
        </Button>
      </div>

      {!sources || sources.length === 0 ? (
        <EmptyState
          icon={Rss}
          title="No news sources configured"
          description="Add your first RSS or Atom feed to begin collecting AI news."
          action={<Button onClick={openCreateModal}>Add News Source</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {sources.map((src) => (
            <Card key={src.id} className="flex flex-col justify-between">
              <CardContent className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-display text-base font-bold text-[#1C1917]">{src.name}</h3>
                      <Badge
                        variant={
                          src.lastStatus === 'OK'
                            ? 'emerald'
                            : src.lastStatus === 'ERROR'
                              ? 'rose'
                              : 'default'
                        }
                      >
                        {src.lastStatus === 'OK' ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : src.lastStatus === 'ERROR' ? (
                          <AlertTriangle className="h-3 w-3" />
                        ) : null}
                        {src.lastStatus}
                      </Badge>
                    </div>
                    <p className="mt-1 break-all font-mono text-xs text-[#575049]">{src.feedUrl}</p>
                  </div>
                  <Switch
                    checked={src.isEnabled}
                    onCheckedChange={(checked) =>
                      toggleMutation.mutate({ id: src.id, isEnabled: checked })
                    }
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs text-[#575049]">
                  <Badge variant="blue">{src.category}</Badge>
                  <span className="font-mono">Fetched: {src.articlesFetchedCount}</span>
                  <span>•</span>
                  <span className="font-mono">Last fetch: {formatDateTime(src.lastFetchedAt)}</span>
                </div>

                {src.notes ? <p className="text-xs text-[#575049]">{src.notes}</p> : null}
                {src.lastError ? (
                  <p className="rounded-md bg-[#F9E7E7] border border-[#D8A3A3] px-2.5 py-1.5 text-xs text-[#8F1F20]">
                    {src.lastError}
                  </p>
                ) : null}
              </CardContent>

              <div className="flex items-center justify-between border-t border-[#DED4C3] bg-[#EAE2D3]/40 px-5 py-3 rounded-b-xl">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={testMutation.isPending}
                  onClick={() => testMutation.mutate(src)}
                >
                  <FlaskConical className="h-3.5 w-3.5" />
                  Test RSS Feed
                </Button>
                <div className="flex items-center gap-1">
                  <Button size="icon" variant="ghost" onClick={() => openEditModal(src)}>
                    <Edit2 className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="text-[#8F1F20] hover:text-[#691314]"
                    onClick={() => deleteMutation.mutate(src.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Add / Edit Modal */}
      {modalOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editingSource ? 'Edit News Source' : 'Add News Source'}
        >
          <div className="w-full max-w-md rounded-xl border border-[#292524] bg-[#FBF8F1] p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-base font-bold text-[#1C1917]">
                {editingSource ? 'Edit News Source' : 'Add News Source'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-[#575049] hover:text-[#1C1917] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#433C36] mb-1">Source Name</label>
                <Input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. OpenAI News"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#433C36] mb-1">RSS / Atom URL</label>
                <Input
                  required
                  type="url"
                  value={feedUrl}
                  onChange={(e) => setFeedUrl(e.target.value)}
                  placeholder="https://example.com/rss.xml"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#433C36] mb-1">Primary AI Category</label>
                <Select
                  className="w-full"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {AI_SOURCE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#433C36] mb-1">Notes (optional)</label>
                <Input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Verification notes or mirror details"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={saveMutation.isPending}>
                  {saveMutation.isPending ? 'Saving...' : 'Save Source'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Feed Test Preview Modal */}
      {testResult ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Feed Verification: ${testResult.sourceName}`}
        >
          <div className="w-full max-w-lg rounded-xl border border-[#292524] bg-[#FBF8F1] p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#1C1917]">
                Feed Verification: {testResult.sourceName}
              </h3>
              <button
                type="button"
                onClick={() => setTestResult(null)}
                className="text-[#575049] hover:text-[#1C1917] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="rounded-lg border border-[#9EC3AE] bg-[#E4EFE8] p-3 text-xs text-[#1F513B] space-y-1 font-mono">
              <p>Feed Title: {testResult.data.feedTitle}</p>
              <p>Items Found: {testResult.data.itemCount}</p>
            </div>
            <div className="space-y-2">
              <p className="font-mono text-xs font-bold uppercase tracking-wider text-[#575049]">
                Sample Latest Entries
              </p>
              {testResult.data.sampleItems.map((item, idx) => (
                <div key={idx} className="rounded-lg border border-[#CEC2AD] bg-[#F4EFE6] p-3">
                  <p className="font-display text-sm font-semibold text-[#1C1917]">{item.title}</p>
                  {item.link ? (
                    <a
                      href={item.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 inline-flex items-center gap-1 truncate font-mono text-xs text-[#C84B24] hover:underline"
                    >
                      {item.link}
                      <ExternalLink className="h-3 w-3 shrink-0" />
                    </a>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
