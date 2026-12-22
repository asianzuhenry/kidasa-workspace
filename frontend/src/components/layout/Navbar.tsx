import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { LayoutDashboard, LogOut, Menu, Package, ShoppingBag, User as UserIcon, X } from 'lucide-react';
import clsx from 'clsx';
import { Logo } from '@/components/brand/Logo';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

const links = [
  { to: '/', label: 'Home', end: true },
  { to: '/gallery', label: 'Gallery' },
  { to: '/shop', label: 'Shop' },
  { to: '/art-therapy', label: 'Art Therapy' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
];

const navLink = ({ isActive }: { isActive: boolean }) =>
  clsx(
    'relative py-2 text-sm tracking-wide transition-colors',
    isActive ? 'text-navy after:absolute after:inset-x-0 after:-bottom-0.5 after:h-0.5 after:bg-lime' : 'text-charcoal/80 hover:text-navy',
  );

export function Navbar() {
  const { user, isStaff, logout, loading } = useAuth();
  const { count, open } = useCart();
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const itemClass = 'flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm text-charcoal hover:bg-ivory';

  return (
    <header className={clsx('sticky top-0 z-40 bg-warm transition-shadow duration-200', scrolled ? 'border-b border-muted-border' : 'border-b border-transparent')}>
      <div className="container flex h-[4.5rem] items-center justify-between gap-6 md:h-24">
        <Link to="/" aria-label="KIDASA WORKSPACE home" className="shrink-0">
          <Logo heightClass="h-14 md:h-[4.5rem]" />
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-8 md:flex">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className={navLink}>
              {l.label}
            </NavLink>
          ))}
        </nav>

        <div className="flex items-center gap-1">
          <div className="relative hidden md:block" ref={menuRef}>
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => setMenuOpen((o) => !o)}
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  className="flex items-center gap-2 px-3 py-2 text-sm text-navy hover:bg-ivory"
                >
                  <UserIcon className="h-4 w-4" aria-hidden="true" />
                  <span className="max-w-[8rem] truncate">{user.name.split(' ')[0]}</span>
                </button>
                {menuOpen && (
                  <div role="menu" className="absolute right-0 mt-2 w-56 animate-fade-in border border-muted-border bg-warm py-1 shadow-lg">
                    <Link role="menuitem" to="/account" className={itemClass}>
                      <UserIcon className="h-4 w-4" aria-hidden="true" /> Profile
                    </Link>
                    <Link role="menuitem" to="/account/orders" className={itemClass}>
                      <Package className="h-4 w-4" aria-hidden="true" /> My orders
                    </Link>
                    {isStaff && (
                      <Link role="menuitem" to="/admin" className={itemClass}>
                        <LayoutDashboard className="h-4 w-4" aria-hidden="true" /> Dashboard
                      </Link>
                    )}
                    <button role="menuitem" type="button" className={clsx(itemClass, 'border-t border-muted-border')} onClick={() => void logout()}>
                      <LogOut className="h-4 w-4" aria-hidden="true" /> Log out
                    </button>
                  </div>
                )}
              </>
            ) : (
              !loading && (
                <div className="flex items-center gap-1 text-sm">
                  <Link to="/login" className="px-3 py-2 text-navy hover:bg-ivory">
                    Log in
                  </Link>
                  <Link to="/register" className="px-3 py-2 text-navy underline decoration-lime decoration-2 underline-offset-4 hover:bg-ivory">
                    Register
                  </Link>
                </div>
              )
            )}
          </div>

          <ThemeToggle />

          <button type="button" onClick={open} aria-label={`Open cart, ${count} item${count === 1 ? '' : 's'}`} className="relative p-2.5 text-navy hover:bg-ivory">
            <ShoppingBag className="h-5 w-5" aria-hidden="true" />
            {count > 0 && (
              <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center bg-lime px-1 text-[0.65rem] font-semibold text-ink" aria-hidden="true">
                {count > 99 ? '99+' : count}
              </span>
            )}
          </button>

          <button
            type="button"
            className="p-2.5 text-navy hover:bg-ivory md:hidden"
            onClick={() => setMobileOpen((o) => !o)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-menu"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          >
            {mobileOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div id="mobile-menu" className="animate-fade-in border-t border-muted-border bg-warm md:hidden">
          <nav aria-label="Mobile" className="container flex flex-col py-4">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => clsx('border-b border-muted-border py-3 font-display text-xl', isActive ? 'text-navy' : 'text-charcoal')}>
                {l.label}
              </NavLink>
            ))}
            <div className="mt-4 flex flex-col gap-1 text-sm">
              {user ? (
                <>
                  <Link to="/account" className="py-2 text-navy">Profile</Link>
                  <Link to="/account/orders" className="py-2 text-navy">My orders</Link>
                  {isStaff && <Link to="/admin" className="py-2 text-navy">Dashboard</Link>}
                  <button type="button" className="py-2 text-left text-navy" onClick={() => void logout()}>Log out</button>
                </>
              ) : (
                <div className="flex gap-6">
                  <Link to="/login" className="py-2 text-navy">Log in</Link>
                  <Link to="/register" className="py-2 text-navy">Register</Link>
                </div>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
