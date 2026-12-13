import { Suspense, useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { ExternalLink, LogOut, Menu, X } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { PageFallback } from './SiteLayout';
import { useAuth } from '@/context/AuthContext';
import { Badge } from '@/components/ui/Badge';
import { useScrollToTop } from '@/hooks/useScrollToTop';

export function AdminLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  useScrollToTop(location.pathname);

  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <div className="min-h-screen bg-ivory/60">
      <a href="#admin-main" className="sr-only z-[70] bg-navy px-4 py-3 text-sm text-warm focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        Skip to main content
      </a>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-muted-border lg:block">
        <Sidebar />
      </aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 animate-fade-in bg-navy-900/50" onClick={() => setOpen(false)} aria-hidden="true" />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85%] animate-fade-in border-r border-muted-border">
            <Sidebar onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-muted-border bg-warm px-4 md:px-8">
          <button type="button" className="-ml-2 p-2 text-navy lg:hidden" onClick={() => setOpen((o) => !o)} aria-label={open ? 'Close navigation' : 'Open navigation'} aria-expanded={open}>
            {open ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </button>
          <div className="ml-auto flex items-center gap-3 text-sm sm:gap-5">
            <ThemeToggle className="-mr-1 p-2" />
            <Link to="/" className="inline-flex items-center gap-1.5 text-navy hover:underline">
              View site <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <div className="hidden items-center gap-2 border-l border-muted-border pl-5 sm:flex">
              <span className="max-w-[10rem] truncate text-charcoal">{user?.name}</span>
              <Badge tone={user?.role === 'super_admin' ? 'navy' : 'lime'}>{user?.role === 'super_admin' ? 'Super admin' : 'Editor'}</Badge>
            </div>
            <button type="button" onClick={() => void logout()} className="inline-flex items-center gap-1.5 text-navy hover:underline">
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Log out</span>
              <span className="sr-only sm:hidden">Log out</span>
            </button>
          </div>
        </header>
        <main id="admin-main" tabIndex={-1} className="px-4 py-8 outline-none md:px-8 md:py-10">
          <Suspense fallback={<PageFallback />}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
