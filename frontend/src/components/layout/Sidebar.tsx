import { NavLink } from 'react-router-dom';
import { Activity, BarChart3, FileText, Image, LayoutDashboard, Package, ShoppingCart, Tags, Users, type LucideIcon } from 'lucide-react';
import clsx from 'clsx';
import { Logo } from '@/components/brand/Logo';
import { useAuth } from '@/context/AuthContext';
import type { Role } from '@/types/api';

interface Item {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  roles?: Role[];
}

export const adminNav: Item[] = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/artworks', label: 'Artworks', icon: Image },
  { to: '/admin/categories', label: 'Categories', icon: Tags },
  { to: '/admin/products', label: 'Products', icon: Package },
  { to: '/admin/orders', label: 'Orders', icon: ShoppingCart },
  { to: '/admin/users', label: 'Users', icon: Users, roles: ['super_admin'] },
  { to: '/admin/content', label: 'Content', icon: FileText },
  { to: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/admin/activity', label: 'Activity', icon: Activity },
];

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { hasRole } = useAuth();
  const items = adminNav.filter((i) => !i.roles || hasRole(...i.roles));
  return (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-16 items-center border-b border-muted-border px-5">
        <Logo heightClass="h-12" />
      </div>
      <nav aria-label="Admin" className="flex-1 overflow-y-auto px-3 py-5">
        <p className="eyebrow mb-3 px-3">Studio</p>
        <ul className="space-y-0.5">
          {items.map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                onClick={onNavigate}
                className={({ isActive }) =>
                  clsx(
                    'flex items-center gap-3 border-l-2 px-3 py-2.5 text-sm transition-colors',
                    isActive ? 'border-lime bg-ivory font-medium text-navy' : 'border-transparent text-charcoal hover:bg-ivory hover:text-navy',
                  )
                }
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
