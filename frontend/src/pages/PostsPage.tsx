import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  Copy,
  Edit3,
  ExternalLink,
  FileText,
  RefreshCw,
  Send,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiRequest } from '@/lib/api';
import { formatDateTime } from '@/lib/utils';
import type { Post, PostStatus } from '@/types/api';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  Textarea,
} from '@/components/ui/primitives';

const STATUS_TABS: Array<'ALL' | PostStatus> = ['ALL', 'DRAFT', 'APPROVED', 'PUBLISHED', 'REJECTED'];

export function PostsPage() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<'ALL' | PostStatus>('ALL');
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');

  const { data: posts, isLoading, error, refetch } = useQuery({
    queryKey: ['posts', statusFilter],
    queryFn: () =>
      apiRequest<Post[]>(
        `/posts${statusFilter !== 'ALL' ? `?status=${statusFilter}` : ''}`
      ),
  });

  const generateMutation = useMutation({
    mutationFn: () => apiRequest('/posts/generate', { method: 'POST', body: JSON.stringify({}) }),
    onSuccess: () => {
      toast.success('Weekly Learn & Grow draft generated.');
      queryClient.invalidateQueries({ queryKey: ['posts'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, title, content }: { id: string; title: string; content: string }) =>
      apiRequest<Post>(`/posts/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ title, content }),
      }),
    onSuccess: () => {
      toast.success('Draft saved.');
      setEditingPostId(null);
      queryClient.invalidateQueries({ queryKey: ['posts'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const actionMutation = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'approve' | 'publish' | 'reject' | 'regenerate' }) =>
      apiRequest<Post>(`/posts/${id}/${action}`, { method: 'POST' }),
    onSuccess: (_res, vars) => {
      const messages: Record<string, string> = {
        approve: 'Post approved.',
        publish: 'Post marked as published (manual Learn & Grow group share).',
        reject: 'Post rejected.',
        regenerate: 'Draft regenerated with Gemini.',
      };
      toast.success(messages[vars.action]);
      queryClient.invalidateQueries({ queryKey: ['posts'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const startEditing = (post: Post) => {
    setEditingPostId(post.id);
    setEditTitle(post.title);
    setEditContent(post.content);
  };

  const copyMarkdown = async (content: string) => {
    await navigator.clipboard.writeText(content);
    toast.success('Post markdown copied to clipboard.');
  };

  if (isLoading) return <LoadingState label="Loading Learn & Grow posts..." />;
  if (error) return <ErrorState message={(error as Error).message} onRetry={() => refetch()} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#CEC2AD] pb-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917]">
            Weekly Learn &amp; Grow Posts
          </h1>
          <p className="mt-1 text-sm text-[#575049]">
            Generated every Tuesday &amp; Friday at 9:00 AM IST. Posts require human approval and are never auto-published.
          </p>
        </div>
        <Button
          variant="violet"
          onClick={() => generateMutation.mutate()}
          disabled={generateMutation.isPending}
        >
          <Sparkles className="h-4 w-4" />
          {generateMutation.isPending ? 'Generating Draft...' : 'Generate Post Now'}
        </Button>
      </div>

      {/* Status Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((tab) => (
          <Button
            key={tab}
            size="sm"
            variant={statusFilter === tab ? 'primary' : 'secondary'}
            onClick={() => setStatusFilter(tab)}
          >
            {tab}
          </Button>
        ))}
      </div>

      {!posts || posts.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No Learn & Grow posts yet"
          description="Collect and enrich AI news first, then click Generate Post Now to create a 250–400 word technical draft."
          action={
            <Button variant="violet" onClick={() => generateMutation.mutate()} disabled={generateMutation.isPending}>
              Generate First Draft
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {posts.map((post) => {
            const isEditing = editingPostId === post.id;
            const statusVariant =
              post.status === 'PUBLISHED'
                ? 'emerald'
                : post.status === 'APPROVED'
                  ? 'blue'
                  : post.status === 'REJECTED'
                    ? 'rose'
                    : 'amber';

            return (
              <Card key={post.id}>
                <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={statusVariant}>{post.status}</Badge>
                      <Badge variant="default">{post.wordCount} words</Badge>
                      {post.article?.category ? <Badge variant="violet">{post.article.category}</Badge> : null}
                      <span className="font-mono text-xs text-[#575049]">
                        Created {formatDateTime(post.createdAt)}
                      </span>
                    </div>
                    {isEditing ? (
                      <Input
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="mt-2 font-semibold"
                      />
                    ) : (
                      <h3 className="font-display text-lg font-bold text-[#1C1917]">{post.title}</h3>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button size="sm" variant="ghost" onClick={() => copyMarkdown(post.content)}>
                      <Copy className="h-3.5 w-3.5" />
                      Copy
                    </Button>
                    {!isEditing ? (
                      <Button size="sm" variant="secondary" onClick={() => startEditing(post)}>
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                    ) : null}
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={actionMutation.isPending}
                      onClick={() => actionMutation.mutate({ id: post.id, action: 'regenerate' })}
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Regenerate
                    </Button>
                    {post.status === 'DRAFT' ? (
                      <Button
                        size="sm"
                        variant="primary"
                        disabled={actionMutation.isPending}
                        onClick={() => actionMutation.mutate({ id: post.id, action: 'approve' })}
                      >
                        <Check className="h-3.5 w-3.5" />
                        Approve
                      </Button>
                    ) : null}
                    {(post.status === 'DRAFT' || post.status === 'APPROVED') ? (
                      <Button
                        size="sm"
                        variant="success"
                        disabled={actionMutation.isPending}
                        onClick={() => actionMutation.mutate({ id: post.id, action: 'publish' })}
                      >
                        <Send className="h-3.5 w-3.5" />
                        Mark Published
                      </Button>
                    ) : null}
                    {post.status !== 'REJECTED' && post.status !== 'PUBLISHED' ? (
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={actionMutation.isPending}
                        onClick={() => actionMutation.mutate({ id: post.id, action: 'reject' })}
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject
                      </Button>
                    ) : null}
                  </div>
                </CardHeader>

                <CardContent className="space-y-4">
                  {isEditing ? (
                    <div className="space-y-3">
                      <Textarea
                        rows={14}
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        className="font-mono text-xs leading-relaxed"
                      />
                      <div className="flex justify-end gap-2">
                        <Button size="sm" variant="ghost" onClick={() => setEditingPostId(null)}>
                          Cancel
                        </Button>
                        <Button
                          size="sm"
                          disabled={updateMutation.isPending}
                          onClick={() =>
                            updateMutation.mutate({
                              id: post.id,
                              title: editTitle,
                              content: editContent,
                            })
                          }
                        >
                          Save Changes
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <pre className="whitespace-pre-wrap rounded-lg border border-[#CEC2AD] bg-[#F4EFE6] p-4 font-sans text-sm leading-relaxed text-[#1C1917]">
                      {post.content}
                    </pre>
                  )}

                  {post.article ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#575049]">
                      <span>
                        Source article: <strong className="text-[#1C1917]">{post.article.title}</strong> ({post.article.publisher})
                      </span>
                      <a
                        href={post.article.canonicalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#C84B24] hover:text-[#AD3D1B]"
                      >
                        Open Original Source <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
