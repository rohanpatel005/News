import React, { useEffect, useRef, useState } from 'react';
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
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button, Input } from '@/components/ui/primitives';
import { getStoredApiToken, setStoredApiToken } from '@/lib/api';
import { toast } from 'sonner';

const NAV_ITEMS = [
  { to: '/', label: 'Edition Overview', icon: LayoutDashboard, end: true },
  { to: '/news', label: 'AI News Wire', icon: Newspaper },
  { to: '/sources', label: 'RSS Feeds', icon: Rss },
  { to: '/learning', label: 'Study Tracks', icon: GraduationCap },
  { to: '/posts', label: 'Learn & Grow', icon: FileText },
  { to: '/automation', label: 'Workflow Deck', icon: Bot },
  { to: '/logs', label: 'Run Ledger', icon: Activity },
  { to: '/settings', label: 'Preferences', icon: Settings },
];

export function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [tokenModalOpen, setTokenModalOpen] = useState(false);
  const [tokenInput, setTokenInput] = useState(getStoredApiToken());
  const hasAutoPromptedRef = useRef(false);

  useEffect(() => {
    const onUnauthorized = () => {
      if (!hasAutoPromptedRef.current) {
        hasAutoPromptedRef.current = true;
        setTokenModalOpen(true);
      }
    };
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

  const editionDate = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#EAE2D3] border-r border-[#CEC2AD]">
      <div>
        <div className="px-5 py-5 border-b border-[#CEC2AD]">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] font-bold tracking-wider uppercase text-[#9E3516]">
              AI PRESS DESK
            </span>
            <span className="font-mono text-[11px] text-[#575049]">IST</span>
          </div>
          <p className="mt-1 font-display text-xl font-bold tracking-tight text-[#1C1917]">
            PulseAI
          </p>
          <p className="mt-0.5 text-xs text-[#575049]">
            {editionDate} • AI-Only Wire
          </p>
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
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors border',
                  isActive
                    ? 'bg-[#FBF8F1] text-[#C84B24] border-[#292524] shadow-[0_1px_0_#292524] font-semibold'
                    : 'text-[#433C36] border-transparent hover:bg-[#DFD4C0] hover:text-[#1C1917]'
                )
              }
            >
              <item.icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="border-t border-[#CEC2AD] p-4 space-y-3">
        <button
          type="button"
          onClick={() => setTokenModalOpen(true)}
          className="flex w-full items-center gap-2 rounded-lg border border-[#BEB099] bg-[#FBF8F1] px-3 py-2 text-xs font-medium text-[#1C1917] hover:border-[#292524] transition-colors cursor-pointer"
        >
          <KeyRound className="h-3.5 w-3.5 text-[#C84B24]" />
          <span>Configure API Key</span>
        </button>
        <div className="text-[11px] text-[#575049] px-1 font-mono">
          Edition TZ: Asia/Kolkata
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F4EFE6] text-[#1C1917] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#1C1917]/50 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-64 h-full">{sidebarContent}</div>
        </div>
      ) : null}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#CEC2AD] bg-[#EAE2D3]/95 px-4 py-3 backdrop-blur-sm lg:hidden">
          <div className="flex items-baseline gap-2">
            <span className="font-display text-base font-bold text-[#1C1917]">PulseAI</span>
            <span className="font-mono text-[11px] uppercase text-[#9E3516]">AI Wire</span>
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
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Backend API Access Token"
        >
          <div className="w-full max-w-md rounded-xl border border-[#292524] bg-[#FBF8F1] p-6 shadow-xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display text-base font-bold text-[#1C1917]">
                Backend API Access Token
              </h3>
              <button
                type="button"
                onClick={() => setTokenModalOpen(false)}
                className="text-[#575049] hover:text-[#1C1917] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-[#575049] mb-4">
              Matches <code className="rounded bg-[#EAE2D3] px-1 py-0.5 text-[#9E3516]">API_AUTH_TOKEN</code> on your Express backend. Stored locally in your browser.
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
