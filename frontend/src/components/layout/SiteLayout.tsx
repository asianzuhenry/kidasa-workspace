import { Suspense } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Navbar } from './Navbar';
import { Footer } from './Footer';
import { CartDrawer } from '@/components/shop/CartDrawer';
import { Spinner } from '@/components/ui/Spinner';
import { useScrollToTop } from '@/hooks/useScrollToTop';

export function PageFallback() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center text-navy">
      <Spinner size="lg" />
    </div>
  );
}

export function SiteLayout() {
  const location = useLocation();
  useScrollToTop(location.pathname);
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only z-[70] bg-navy px-4 py-3 text-sm text-warm focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
        Skip to main content
      </a>
      <Navbar />
      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        <Suspense fallback={<PageFallback />}>
          <Outlet />
        </Suspense>
      </main>
      <Footer />
      <CartDrawer />
    </div>
  );
}
