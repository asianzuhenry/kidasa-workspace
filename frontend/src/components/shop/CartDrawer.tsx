import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation } from 'react-router-dom';
import { ShoppingBag, X, Trash2 } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { formatCurrency } from '@/lib/format';
import { useToast } from '@/components/ui/Toast';
import { getErrorMessage } from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { QuantityStepper } from './QuantityStepper';

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])';

export function CartDrawer() {
  const { items, subtotal, count, isOpen, close, setQuantity, remove } = useCart();
  const toast = useToast();
  const location = useLocation();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(close);
  closeRef.current = close;

  // Close on navigation
  useEffect(() => {
    closeRef.current();
  }, [location.pathname]);

  useEffect(() => {
    if (!isOpen) return;
    const previous = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const panel = panelRef.current;
    const list = () => (panel ? Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)) : []);
    list()[0]?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current();
      if (e.key === 'Tab') {
        const els = list();
        if (!els.length) return;
        const first = els[0];
        const last = els[els.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      previous?.focus?.();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const run = async (fn: () => Promise<void>) => {
    try {
      await fn();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 animate-fade-in bg-navy-900/50" onClick={close} aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Shopping cart"
        className="absolute right-0 top-0 flex h-full w-full max-w-md animate-slide-in-right flex-col bg-warm shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-muted-border px-6 py-5">
          <h2 className="text-xl">Your cart {count > 0 && <span className="text-muted">({count})</span>}</h2>
          <button type="button" onClick={close} aria-label="Close cart" className="-mr-2 p-2 text-muted hover:text-navy">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <ShoppingBag className="mb-4 h-8 w-8 text-muted" aria-hidden="true" />
            <p className="font-display text-xl text-navy">Your cart is empty</p>
            <p className="mt-2 text-sm text-muted">Discover original works and prints in the shop.</p>
            <Button to="/shop" variant="secondary" className="mt-6">
              Browse the shop
            </Button>
          </div>
        ) : (
          <>
            <ul className="flex-1 divide-y divide-muted-border overflow-y-auto px-6">
              {items.map((item) => (
                <li key={item.productId} className="flex gap-4 py-5">
                  <Link to={`/shop/${item.product.slug}`} className="block h-24 w-20 shrink-0 bg-ivory">
                    {item.product.image && (
                      <img src={item.product.image} alt="" className="protected-img h-full w-full object-cover" draggable={false} />
                    )}
                  </Link>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <Link to={`/shop/${item.product.slug}`} className="font-display text-base text-navy hover:underline">
                      {item.product.name}
                    </Link>
                    <p className="mt-0.5 text-sm text-muted">{formatCurrency(item.product.price)}</p>
                    <div className="mt-auto flex items-center justify-between pt-3">
                      <QuantityStepper
                        size="sm"
                        value={item.quantity}
                        onChange={(q) => void run(() => setQuantity(item.productId, q))}
                      />
                      <button
                        type="button"
                        onClick={() => void run(() => remove(item.productId))}
                        className="p-2 text-muted hover:text-red-700"
                        aria-label={`Remove ${item.product.name} from cart`}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <div className="space-y-4 border-t border-muted-border bg-ivory px-6 py-5">
              <div className="flex items-baseline justify-between">
                <span className="eyebrow">Subtotal</span>
                <span className="font-display text-xl text-navy">{formatCurrency(subtotal)}</span>
              </div>
              <p className="text-xs text-muted">Payment is arranged after your order is placed.</p>
              <Button to="/checkout" fullWidth size="lg">
                Checkout
              </Button>
              <Button to="/cart" variant="ghost" fullWidth size="sm">
                View full cart
              </Button>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
