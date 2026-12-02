import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Save } from 'lucide-react';
import { toast } from 'sonner';
import { apiRequest } from '@/lib/api';
import type { UserSettings } from '@/types/api';
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  ErrorState,
  Input,
  LoadingState,
  Select,
  Switch,
} from '@/components/ui/primitives';

interface SettingsResponse {
  settings: UserSettings;
  availableCategories: string[];
}

export function SettingsPage() {
  const queryClient = useQueryClient();
  const [recipientEmail, setRecipientEmail] = useState('');
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [dailyDigestEnabled, setDailyDigestEnabled] = useState(true);
  const [dailyDigestTime, setDailyDigestTime] = useState('08:00');
  const [dailyDigestMaxStories, setDailyDigestMaxStories] = useState(8);
  const [weeklyPostEnabled, setWeeklyPostEnabled] = useState(true);
  const [minimumImportanceScore, setMinimumImportanceScore] = useState(6);
  const [preferredCategories, setPreferredCategories] = useState<string[]>([]);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['settings'],
    queryFn: () => apiRequest<SettingsResponse>('/settings'),
  });

  useEffect(() => {
    if (data?.settings) {
      setRecipientEmail(data.settings.recipientEmail);
      setTimezone(data.settings.timezone);
      setDailyDigestEnabled(data.settings.dailyDigestEnabled);
      setDailyDigestTime(data.settings.dailyDigestTime);
      setDailyDigestMaxStories(data.settings.dailyDigestMaxStories);
      setWeeklyPostEnabled(data.settings.weeklyPostEnabled);
      setMinimumImportanceScore(data.settings.minimumImportanceScore);
      setPreferredCategories(data.settings.preferredCategories);
    }
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: () =>
      apiRequest('/settings', {
        method: 'PUT',
        body: JSON.stringify({
          recipientEmail,
          timezone,
          dailyDigestEnabled,
          dailyDigestTime,
          dailyDigestMaxStories,
          weeklyPostEnabled,
          minimumImportanceScore,
          preferredCategories,
        }),
      }),
    onSuccess: () => {
      toast.success('Settings saved.');
      queryClient.invalidateQueries({ queryKey: ['settings'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const toggleCategory = (cat: string) => {
    setPreferredCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (preferredCategories.length === 0) {
      toast.error('Select at least one preferred AI category.');
      return;
    }
    saveMutation.mutate();
  };

  if (isLoading) return <LoadingState label="Loading preferences..." />;
  if (error || !data) {
    return (
      <ErrorState
        message={error instanceof Error ? error.message : 'Unable to load settings'}
        onRetry={() => refetch()}
      />
    );
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="border-b border-[#CEC2AD] pb-4">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1C1917]">
          Digest &amp; AI Preferences
        </h1>
        <p className="mt-1 text-sm text-[#575049]">
          Configure daily AI briefing thresholds, preferred AI topics, and weekly post generation.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <h2 className="font-display text-sm font-bold text-[#1C1917]">
              Email Delivery &amp; Schedule
            </h2>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#433C36] mb-1">
                Recipient Email Address
              </label>
              <Input
                type="email"
                required
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#433C36] mb-1">Timezone</label>
              <Select
                className="w-full"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
              >
                <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                <option value="UTC">UTC</option>
                <option value="America/New_York">America/New_York</option>
                <option value="America/Los_Angeles">America/Los_Angeles</option>
                <option value="Europe/London">Europe/London</option>
              </Select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#433C36] mb-1">
                Daily Digest Time
              </label>
              <Input
                type="time"
                value={dailyDigestTime}
                onChange={(e) => setDailyDigestTime(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#433C36] mb-1">
                Max Stories in Daily Digest (5–10)
              </label>
              <Input
                type="number"
                min={5}
                max={10}
                value={dailyDigestMaxStories}
                onChange={(e) => setDailyDigestMaxStories(Number(e.target.value))}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#433C36] mb-1">
                Minimum Importance Score (1–10)
              </label>
              <Input
                type="number"
                min={1}
                max={10}
                value={minimumImportanceScore}
                onChange={(e) => setMinimumImportanceScore(Number(e.target.value))}
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border border-[#CEC2AD] bg-[#EAE2D3]/50 p-3">
              <div>
                <p className="text-sm font-semibold text-[#1C1917]">Daily Email Digest</p>
                <p className="text-xs text-[#575049]">Send morning AI briefing</p>
              </div>
              <Switch checked={dailyDigestEnabled} onCheckedChange={setDailyDigestEnabled} />
            </div>

            <div className="flex items-center justify-between rounded-lg border border-[#CEC2AD] bg-[#EAE2D3]/50 p-3">
              <div>
                <p className="text-sm font-semibold text-[#1C1917]">Weekly Learn &amp; Grow</p>
                <p className="text-xs text-[#575049]">Draft posts Tue &amp; Fri 9:00 AM IST</p>
              </div>
              <Switch checked={weeklyPostEnabled} onCheckedChange={setWeeklyPostEnabled} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="font-display text-sm font-bold text-[#1C1917]">
              Preferred AI Categories
            </h2>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {data.availableCategories.map((cat) => {
              const selected = preferredCategories.includes(cat);
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => toggleCategory(cat)}
                  className={`rounded-lg border px-3 py-2 text-left text-xs font-semibold transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#963416] bg-[#F8EAE3] text-[#9E3516]'
                      : 'border-[#CEC2AD] bg-[#F4EFE6] text-[#575049] hover:border-[#292524]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" disabled={saveMutation.isPending}>
            <Save className="h-4 w-4" />
            {saveMutation.isPending ? 'Saving...' : 'Save Preferences'}
          </Button>
        </div>
      </form>
    </div>
  );
}
