import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Seo } from '@/lib/seo';
import { api, getErrorMessage, unwrap } from '@/lib/api';
import { formatCurrency } from '@/lib/format';
import { useAuth } from '@/context/AuthContext';
import { CART_QUERY_KEY } from '@/context/CartContext';
import { RequireAuth } from '@/routes/guards';
import { Button, EmptyState, ErrorState, FormField, Input, Skeleton, Textarea, useToast } from '@/components/ui';
import type { Cart, Order } from '@/types/api';

const PHYSICAL = new Set(['original', 'print']);

const schema = z.object({
  name: z.string().trim().min(2, 'Please enter your name'),
  email: z.string().trim().email('Enter a valid email address'),
  phone: z.string().trim().min(7, 'Enter a phone number we can reach you on'),
  address: z.string().trim().max(300, 'Address is too long').optional(),
  notes: z.string().trim().max(1000, 'Notes are too long').optional(),
});
type FormValues = z.infer<typeof schema>;

function CheckoutInner() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();
  const [reviewed, setReviewed] = useState(false);

  const cartQuery = useQuery({ queryKey: CART_QUERY_KEY, queryFn: () => unwrap<Cart>(api.get('/cart')) });
  const cart = cartQuery.data;
  const needsAddress = !!cart?.items.some((i) => PHYSICAL.has(i.product.type));

  const {
    register,
    handleSubmit,
    setError,
    getValues,
    trigger,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: user?.name ?? '', email: user?.email ?? '', phone: user?.phone ?? '', address: '', notes: '' },
  });

  const place = useMutation({
    mutationFn: (values: FormValues) => unwrap<Order>(api.post('/orders', { customerDetails: values })),
    onSuccess: async (order) => {
      await qc.invalidateQueries({ queryKey: CART_QUERY_KEY });
      toast.success('Order placed. Thank you!');
      navigate(`/orders/${order.orderNumber}/confirmation`);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const submit = (values: FormValues) => {
    if (needsAddress && !values.address) {
      setError('address', { message: 'A delivery address is required for physical items' });
      setReviewed(false);
      return;
    }
    place.mutate(values);
  };

  const review = async () => {
    const ok = await trigger();
    if (ok && needsAddress && !getValues('address')) {
      setError('address', { message: 'A delivery address is required for physical items' });
      return;
    }
    if (ok) {
      setReviewed(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <>
      <Seo title="Checkout" noindex />
      <section className="container py-12 md:py-16">
        <p className="eyebrow">Checkout</p>
        <h1 className="mt-3">{reviewed ? 'Review your order' : 'Your details'}</h1>

        {cartQuery.isLoading ? (
          <div className="mt-10 space-y-4" aria-busy="true"><Skeleton className="h-40 w-full" /><Skeleton className="h-40 w-full" /></div>
        ) : cartQuery.isError ? (
          <div className="mt-10"><ErrorState message={getErrorMessage(cartQuery.error)} onRetry={() => void cartQuery.refetch()} /></div>
        ) : !cart || cart.items.length === 0 ? (
          <div className="mt-10">
            <EmptyState title="Your cart is empty" description="Add something to your cart before checking out." action={<Button to="/shop">Explore the shop</Button>} />
          </div>
        ) : (
          <form onSubmit={handleSubmit(submit)} noValidate className="mt-10 grid gap-12 lg:grid-cols-[1fr_24rem]">
            <div>
              <fieldset className={reviewed ? 'hidden' : 'space-y-5'} disabled={place.isPending}>
                <legend className="sr-only">Customer details</legend>
                <FormField label="Full name" required error={errors.name?.message}><Input autoComplete="name" {...register('name')} /></FormField>
                <div className="grid gap-5 sm:grid-cols-2">
                  <FormField label="Email" required error={errors.email?.message}><Input type="email" autoComplete="email" {...register('email')} /></FormField>
                  <FormField label="Phone number" required error={errors.phone?.message} hint="Include your country code if outside Uganda."><Input type="tel" autoComplete="tel" {...register('phone')} /></FormField>
                </div>
                <FormField
                  label="Delivery address"
                  required={needsAddress}
                  error={errors.address?.message}
                  hint={needsAddress ? 'Where should we deliver your order?' : 'Optional for commissions and digital items.'}
                >
                  <Textarea rows={3} autoComplete="street-address" {...register('address')} />
                </FormField>
                <FormField label="Order notes" error={errors.notes?.message} hint="Anything the artist should know, such as sizing, framing or timing.">
                  <Textarea rows={3} {...register('notes')} />
                </FormField>
                <Button type="button" size="lg" onClick={() => void review()}>Review order</Button>
              </fieldset>

              {reviewed && (
                <div className="space-y-8">
                  <div className="border border-muted-border bg-white p-6">
                    <div className="flex items-start justify-between gap-4">
                      <h2 className="font-body text-lg font-semibold text-navy">Contact and delivery</h2>
                      <button type="button" className="text-sm text-navy underline underline-offset-4" onClick={() => setReviewed(false)}>Edit</button>
                    </div>
                    <dl className="mt-4 space-y-2 text-sm">
                      <div><dt className="text-muted">Name</dt><dd>{getValues('name')}</dd></div>
                      <div><dt className="text-muted">Email</dt><dd>{getValues('email')}</dd></div>
                      <div><dt className="text-muted">Phone</dt><dd>{getValues('phone')}</dd></div>
                      {getValues('address') && <div><dt className="text-muted">Address</dt><dd className="whitespace-pre-line">{getValues('address')}</dd></div>}
                      {getValues('notes') && <div><dt className="text-muted">Notes</dt><dd className="whitespace-pre-line">{getValues('notes')}</dd></div>}
                    </dl>
                  </div>
                  <div className="border border-muted-border bg-ivory p-6 text-sm leading-relaxed">
                    <h2 className="font-body text-base font-semibold text-navy">How payment works</h2>
                    <p className="mt-2 text-charcoal/80">
                      You will not be charged online. After you place your order, the artist will contact you to confirm availability and agree payment and delivery. Your order is marked as paid only after your payment has been verified.
                    </p>
                    <p className="mt-2 text-muted">Mobile money and card payments are planned for a future release.</p>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <Button type="submit" size="lg" loading={place.isPending}>Place order</Button>
                    <Button type="button" size="lg" variant="outline" onClick={() => setReviewed(false)} disabled={place.isPending}>Back</Button>
                  </div>
                </div>
              )}
            </div>

            <aside className="h-fit border border-muted-border bg-white p-6" aria-label="Order summary">
              <h2 className="font-body text-lg font-semibold text-navy">Order summary</h2>
              <ul className="mt-5 divide-y divide-muted-border">
                {cart.items.map((i) => (
                  <li key={i.product._id} className="flex gap-3 py-3 text-sm">
                    {i.product.images?.[0]?.thumbUrl && <img src={i.product.images[0].thumbUrl} alt="" draggable={false} className="protected-img h-14 w-12 object-cover" />}
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-navy">{i.product.name}</p>
                      <p className="text-muted">Qty {i.quantity}</p>
                    </div>
                    <p>{formatCurrency(i.product.price * i.quantity)}</p>
                  </li>
                ))}
              </ul>
              <dl className="mt-4 space-y-2 border-t border-muted-border pt-4 text-sm">
                <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{formatCurrency(cart.subtotal)}</dd></div>
                <div className="flex justify-between text-base font-medium text-navy"><dt>Total</dt><dd>{formatCurrency(cart.subtotal)}</dd></div>
              </dl>
              <Link to="/cart" className="mt-4 inline-block text-sm text-navy underline underline-offset-4">Edit cart</Link>
            </aside>
          </form>
        )}
      </section>
    </>
  );
}

export default function Checkout() {
  return (
    <RequireAuth>
      <CheckoutInner />
    </RequireAuth>
  );
}
