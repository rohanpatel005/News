import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BookOpen, ExternalLink, GraduationCap, Wrench } from 'lucide-react';
import { apiRequest } from '@/lib/api';
import type { LearningRecommendation } from '@/types/api';
import {
  Badge,
  Card,
  CardContent,
  EmptyState,
  ErrorState,
  LoadingState,
  Select,
} from '@/components/ui/primitives';

export function LearningPage() {
  const [difficulty, setDifficulty] = useState('ALL');

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['learning', difficulty],
    queryFn: () =>
      apiRequest<LearningRecommendation[]>(
        `/learning${difficulty !== 'ALL' ? `?difficulty=${difficulty}` : ''}`
      ),
  });

  if (isLoading) return <LoadingState label="Loading AI learning recommendations..." />;
  if (error) return <ErrorState message={(error as Error).message} onRetry={() => refetch()} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-white">AI Learning Recommendations</h1>
          <p className="mt-1 text-sm text-slate-400">
            Hands-on engineering exercises and study tracks extracted from recent AI &amp; backend breakthroughs.
          </p>
        </div>
        <Select value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
          <option value="ALL">All Difficulty Levels</option>
          <option value="BEGINNER">Beginner</option>
          <option value="INTERMEDIATE">Intermediate</option>
          <option value="ADVANCED">Advanced</option>
        </Select>
      </div>

      {!data || data.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title="No learning recommendations yet"
          description="Analyze collected articles with Gemini to generate structured engineering exercises and reading tracks."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {data.map((item) => (
            <Card key={item.id} className="flex flex-col justify-between">
              <CardContent className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant={
                        item.difficultyLevel === 'BEGINNER'
                          ? 'emerald'
                          : item.difficultyLevel === 'ADVANCED'
                            ? 'rose'
                            : 'violet'
                      }
                    >
                      {item.difficultyLevel}
                    </Badge>
                    {item.category ? <Badge variant="blue">{item.category}</Badge> : null}
                  </div>
                  {item.importanceScore ? (
                    <span className="font-mono text-xs text-slate-400">
                      Score {item.importanceScore}/10
                    </span>
                  ) : null}
                </div>

                <h3 className="text-base font-semibold text-white">{item.topic}</h3>
                <p className="text-xs text-slate-400">
                  Inspired by: <span className="text-slate-300">{item.sourceArticleTitle}</span> ({item.publisher})
                </p>

                <div className="space-y-2 pt-1 text-sm">
                  <div>
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Why It Matters
                    </span>
                    <p className="mt-0.5 text-slate-300">{item.whyItMatters}</p>
                  </div>
                  <div>
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Prerequisites
                    </span>
                    <p className="mt-0.5 text-slate-300">{item.prerequisites}</p>
                  </div>
                  <div className="rounded-lg border border-blue-500/20 bg-blue-950/20 p-3">
                    <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-blue-300">
                      <Wrench className="h-3.5 w-3.5" />
                      Practical Exercise
                    </div>
                    <p className="mt-1 text-sm text-slate-200">{item.practicalExercise}</p>
                  </div>
                </div>
              </CardContent>

              <div className="border-t border-slate-800/70 px-5 py-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                  <BookOpen className="h-3.5 w-3.5" /> Official Documentation
                </span>
                <a
                  href={item.officialDocsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-400 hover:text-blue-300"
                >
                  Open Reference <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
