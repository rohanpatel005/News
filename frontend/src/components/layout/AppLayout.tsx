import React, { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  Activity,
  Bot,
  FileText,
  GraduationCap,
  KeyRound,
  LayoutDashboard,
  Menu,
  Newspaper,
  Rss,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button, Input } from '@/components/ui/primitives';
import { getStoredApiToken, setStoredApiToken } from '@/lib/api';
import { toast } from 'sonner';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/news', label: 'AI News', icon: Newspaper },
  { to: '/sources', label: 'News Sources', icon: Rss },
  { to: '/learning', label: 'Learning Recommendations', icon: GraduationCap },
  { to: '/posts', label: 'Learn & Grow Posts', icon: FileText },
  { to: '/automation', label: 'Automation', icon: Bot },
  { to: '/logs', label: 'Execution Logs', icon: Activity },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [tokenModalOpen, setTokenModalOpen] = useState(false);
  const [tokenInput, setTokenInput] = useState(getStoredApiToken());

  useEffect(() => {
    const onUnauthorized = () => setTokenModalOpen(true);
    window.addEventListener('pulseai:unauthorized', onUnauthorized);
    return () => window.removeEventListener('pulseai:unauthorized', onUnauthorized);
  }, []);

  const saveToken = (e: React.FormEvent) => {
    e.preventDefault();
    setStoredApiToken(tokenInput);
    setTokenModalOpen(false);
    toast.success('API token updated in browser storage.');
    window.location.reload();
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#0b101b] border-r border-slate-800/80">
      <div>
        <div className="flex items-center gap-3 px-5 py-5 border-b border-slate-800/70">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-violet-600 shadow-lg shadow-blue-950/50">
            <Sparkles className="h-5 w-5 text-white" />
          </div>
          <div>
            <p className="text-sm font-semibold tracking-tight text-white">PulseAI</p>
            <p className="text-[11px] text-slate-400">Tech News &amp; Learn &amp; Grow</p>
          </div>
        </div>

        <nav className="space-y-1 p-3">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-blue-600/15 text-blue-300 border border-blue-500/25'
                    : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-100 border border-transparent'
                )
              }
            >
              <item.icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="border-t border-slate-800/70 p-4 space-y-3">
        <button
          type="button"
          onClick={() => setTokenModalOpen(true)}
          className="flex w-full items-center gap-2 rounded-lg border border-slate-800 bg-[#090d16] px-3 py-2 text-xs text-slate-300 hover:border-slate-700 hover:text-white transition-colors cursor-pointer"
        >
          <KeyRound className="h-3.5 w-3.5 text-violet-400" />
          <span>Configure API Key</span>
        </button>
        <div className="text-[11px] text-slate-500 px-1">
          Timezone: <span className="font-mono text-slate-400">Asia/Kolkata</span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-64 h-full">{sidebarContent}</div>
        </div>
      ) : null}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-800/80 bg-[#090d16]/90 px-4 py-3 backdrop-blur-md lg:hidden">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-violet-600">
              <Sparkles className="h-4 w-4 text-white" />
            </div>
            <span className="text-sm font-semibold text-white">PulseAI</span>
          </div>
          <Button variant="ghost" size="icon" onClick={() => setMobileOpen((v) => !v)}>
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* API Key Modal */}
      {tokenModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-800 bg-[#0f1623] p-5 shadow-xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-semibold text-white">Backend API Access Token</h3>
              <button
                type="button"
                onClick={() => setTokenModalOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-400 mb-4">
              Matches <code className="text-blue-300">API_AUTH_TOKEN</code> on your Express backend.
              Stored locally in your browser.
            </p>
            <form onSubmit={saveToken} className="space-y-3">
              <Input
                type="password"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="Enter API_AUTH_TOKEN"
              />
              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" onClick={() => setTokenModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit">Save Token</Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
