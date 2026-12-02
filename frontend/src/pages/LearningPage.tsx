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

  if (isLoading) return <LoadingState label="Loading AI study tracks..." />;
  if (error) return <ErrorState message={(error as Error).message} onRetry={() => refetch()} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[#CEC2AD] pb-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917]">
            AI Study Tracks
          </h1>
          <p className="mt-1 text-sm text-[#575049]">
            Hands-on engineering exercises and reading tracks extracted from recent AI breakthroughs.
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
          title="No study tracks generated yet"
          description="Fetch AI news and click Enrich with Gemini to extract structured engineering exercises and study tracks."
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
                    <span className="font-mono text-xs text-[#575049]">
                      Score {item.importanceScore}/10
                    </span>
                  ) : null}
                </div>

                <h3 className="font-display text-base font-bold text-[#1C1917]">{item.topic}</h3>
                <p className="text-xs text-[#575049]">
                  Inspired by:{' '}
                  <span className="font-semibold text-[#1C1917]">{item.sourceArticleTitle}</span> (
                  {item.publisher})
                </p>

                <div className="space-y-2 pt-1 text-sm">
                  <div>
                    <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#575049]">
                      Why It Matters
                    </span>
                    <p className="mt-0.5 text-[#38322D]">{item.whyItMatters}</p>
                  </div>
                  <div>
                    <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#575049]">
                      Prerequisites
                    </span>
                    <p className="mt-0.5 text-[#38322D]">{item.prerequisites}</p>
                  </div>
                  <div className="rounded-lg border border-[#ABC2D6] bg-[#E5EEF5] p-3">
                    <div className="flex items-center gap-1.5 font-mono text-xs font-bold uppercase tracking-wider text-[#1F496B]">
                      <Wrench className="h-3.5 w-3.5" />
                      Practical Exercise
                    </div>
                    <p className="mt-1 text-sm text-[#1C1917]">{item.practicalExercise}</p>
                  </div>
                </div>
              </CardContent>

              <div className="border-t border-[#DED4C3] bg-[#EAE2D3]/40 px-5 py-3 flex items-center justify-between rounded-b-xl">
                <span className="inline-flex items-center gap-1 text-xs text-[#575049]">
                  <BookOpen className="h-3.5 w-3.5" /> Reference Source
                </span>
                <a
                  href={item.officialDocsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#C84B24] hover:text-[#AD3D1B]"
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
