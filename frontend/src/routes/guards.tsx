import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { Spinner } from '@/components/ui/Spinner';
import type { Role } from '@/types/api';

function Loading() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center text-navy">
      <Spinner size="lg" label="Checking your session" />
    </div>
  );
}

/** Requires a signed-in user. Redirects to /login with `state.from` (path string) for post-login return. */
export function RequireAuth({ children }: { children?: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />;
  return <>{children ?? <Outlet />}</>;
}

/** Requires one of the given roles. Use as a layout (renders <Outlet/>) or wrapping children. */
export function RequireRole({ roles, children }: { roles: Role[]; children?: ReactNode }) {
  const { user, loading, hasRole } = useAuth();
  const location = useLocation();
  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />;
  if (!hasRole(...roles)) {
    return (
      <div className="container py-24 text-center">
        <p className="eyebrow">403</p>
        <h1 className="mt-3 text-4xl">Access restricted</h1>
        <p className="mx-auto mt-4 max-w-md text-muted">You do not have permission to view this page.</p>
        <a href="/" className="mt-8 inline-block text-navy underline underline-offset-4">Back to the site</a>
      </div>
    );
  }
  return <>{children ?? <Outlet />}</>;
}
