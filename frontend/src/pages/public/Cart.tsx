import { Link, useNavigate } from 'react-router-dom';
import { ShoppingBag, Trash2 } from 'lucide-react';
import { Seo } from '@/lib/seo';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { getErrorMessage } from '@/lib/api';
import { formatCurrency } from '@/lib/format';
import { QuantityStepper } from '@/components/shop/QuantityStepper';
import { Badge, Button, EmptyState, Skeleton, useToast } from '@/components/ui';

export default function Cart() {
  const { items, subtotal, loading, setQuantity, remove } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();

  const change = async (productId: string, qty: number) => {
    try {
      await setQuantity(productId, qty);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };
  const drop = async (productId: string) => {
    try {
      await remove(productId);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <>
      <Seo title="Your cart" noindex />
      <section className="container py-12 md:py-16">
        <p className="eyebrow">Shopping cart</p>
        <h1 className="mt-3">Your cart</h1>

        {loading ? (
          <div className="mt-10 space-y-4" aria-busy="true">
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
          </div>
        ) : items.length === 0 ? (
          <div className="mt-10">
            <EmptyState
              icon={<ShoppingBag className="h-8 w-8" />}
              title="Your cart is empty"
              description="Browse the shop to find original artwork, prints and commissions."
              action={<Button to="/shop">Explore the shop</Button>}
            />
          </div>
        ) : (
          <div className="mt-10 grid gap-12 lg:grid-cols-[1fr_22rem]">
            <ul className="divide-y divide-muted-border border-y border-muted-border">
              {items.map((line) => {
                const soldOut = line.product.availability === 'sold_out';
                return (
                  <li key={line.productId} className="flex gap-4 py-6">
                    <Link to={`/shop/${line.product.slug}`} className="block h-28 w-24 shrink-0 bg-ivory">
                      {line.product.image ? (
                        <img src={line.product.image} alt="" draggable={false} onContextMenu={(e) => e.preventDefault()} className="protected-img h-full w-full object-cover" />
                      ) : null}
                    </Link>
                    <div className="flex min-w-0 flex-1 flex-col justify-between gap-3 sm:flex-row sm:items-start">
                      <div className="min-w-0">
                        <Link to={`/shop/${line.product.slug}`} className="font-medium text-navy hover:underline">{line.product.name}</Link>
                        <p className="mt-1 text-sm text-muted">{formatCurrency(line.product.price)} each</p>
                        {soldOut && <Badge tone="danger">Sold out</Badge>}
                      </div>
                      <div className="flex items-center gap-4 sm:flex-col sm:items-end">
                        <QuantityStepper value={line.quantity} onChange={(q) => void change(line.productId, q)} size="sm" />
                        <p className="font-medium text-navy">{formatCurrency(line.product.price * line.quantity)}</p>
                        <button type="button" onClick={() => void drop(line.productId)} className="inline-flex items-center gap-1 text-sm text-muted hover:text-navy" aria-label={`Remove ${line.product.name} from cart`}>
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Remove
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            <aside className="h-fit border border-muted-border bg-white p-6" aria-label="Order summary">
              <h2 className="font-body text-lg font-semibold text-navy">Order summary</h2>
              <dl className="mt-5 space-y-3 text-sm">
                <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{formatCurrency(subtotal)}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Delivery</dt><dd className="text-muted">Arranged after ordering</dd></div>
                <div className="flex justify-between border-t border-muted-border pt-3 text-base font-medium text-navy"><dt>Total</dt><dd>{formatCurrency(subtotal)}</dd></div>
              </dl>
              <Button
                className="mt-6"
                fullWidth
                size="lg"
                disabled={items.some((i) => i.product.availability === 'sold_out')}
                onClick={() => navigate('/checkout')}
              >
                {user ? 'Proceed to checkout' : 'Sign in to checkout'}
              </Button>
              {items.some((i) => i.product.availability === 'sold_out') && (
                <p className="mt-3 text-xs text-muted">Remove sold-out items to continue.</p>
              )}
              <p className="mt-4 text-xs leading-relaxed text-muted">No payment is taken online. After you place your order, the artist will confirm details and agree payment with you.</p>
              <Link to="/shop" className="mt-4 inline-block text-sm text-navy underline underline-offset-4">Continue shopping</Link>
            </aside>
          </div>
        )}
      </section>
    </>
  );
}
