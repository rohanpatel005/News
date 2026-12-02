import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import { AppLayout } from '@/components/layout/AppLayout';
import { DashboardPage } from '@/pages/DashboardPage';
import { NewsPage } from '@/pages/NewsPage';
import { SourcesPage } from '@/pages/SourcesPage';
import { LearningPage } from '@/pages/LearningPage';
import { PostsPage } from '@/pages/PostsPage';
import { AutomationPage } from '@/pages/AutomationPage';
import { LogsPage } from '@/pages/LogsPage';
import { SettingsPage } from '@/pages/SettingsPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/news" element={<NewsPage />} />
            <Route path="/sources" element={<SourcesPage />} />
            <Route path="/learning" element={<LearningPage />} />
            <Route path="/posts" element={<PostsPage />} />
            <Route path="/automation" element={<AutomationPage />} />
            <Route path="/logs" element={<LogsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
      <Toaster
        theme="light"
        richColors
        position="bottom-right"
        toastOptions={{
          style: {
            background: '#FBF8F1',
            border: '1px solid #292524',
            color: '#1C1917',
          },
        }}
      />
    </QueryClientProvider>
  );
}
