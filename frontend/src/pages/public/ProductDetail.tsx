import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ShoppingBag } from 'lucide-react';
import clsx from 'clsx';
import { Seo } from '@/lib/seo';
import { useProduct } from '@/hooks/useCatalog';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';
import { formatCurrency, titleCase } from '@/lib/format';
import { ProtectedImage } from '@/components/art/ProtectedImage';
import { QuantityStepper } from '@/components/shop/QuantityStepper';
import { WhatsAppButton } from '@/components/art/WhatsAppButton';
import { Badge, Button, ErrorState, Skeleton } from '@/components/ui';
import type { Artwork, ProductCategory } from '@/types/api';
import NotFound from './NotFound';

const TYPE_LABEL: Record<string, string> = {
  original: 'Original artwork',
  print: 'Art print',
  commission: 'Commission',
  digital: 'Digital product',
};

export default function ProductDetail() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const cart = useCart();
  const { data: product, isLoading, isError, error, refetch } = useProduct(slug);
  const [active, setActive] = useState(0);
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState<'add' | 'buy' | null>(null);

  useEffect(() => {
    setActive(0);
    setQty(1);
  }, [slug]);

  if (isLoading) {
    return (
      <div className="container grid gap-10 py-12 md:grid-cols-2" aria-busy="true">
        <Skeleton className="aspect-[4/5] w-full" />
        <div className="space-y-4">
          <Skeleton className="h-10 w-3/4" />
          <Skeleton className="h-6 w-1/4" />
          <Skeleton className="h-32 w-full" />
        </div>
      </div>
    );
  }
  if (isError) {
    const status = (error as { response?: { status?: number } })?.response?.status;
    if (status === 404) return <NotFound />;
    return <div className="container py-16"><ErrorState message={getErrorMessage(error)} onRetry={() => void refetch()} /></div>;
  }
  if (!product) return <NotFound />;

  const images = product.images ?? [];
  const category = typeof product.category === 'object' && product.category ? (product.category as ProductCategory) : null;
  const linked = typeof product.linkedArtwork === 'object' && product.linkedArtwork ? (product.linkedArtwork as Artwork) : null;
  const soldOut = product.availability === 'sold_out';
  const madeToOrder = product.availability === 'made_to_order';
  const maxQty = product.type === 'original' ? 1 : product.inventory?.tracked ? Math.max(1, product.inventory.quantity) : 99;

  const add = async (mode: 'add' | 'buy') => {
    setBusy(mode);
    try {
      await cart.add(product._id, qty, product);
      if (mode === 'buy') navigate('/checkout');
      else {
        toast.success(`${product.name} added to your cart`);
        cart.open();
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <Seo title={product.name} description={product.description?.slice(0, 155)} image={images[0]?.previewUrl} />
      <div className="container py-10 md:py-16">
        <nav aria-label="Breadcrumb" className="mb-8 text-sm text-muted">
          <Link to="/shop" className="hover:text-navy">Shop</Link>
          {category && <> <span aria-hidden="true">/</span> <Link to={`/shop?category=${category.slug}`} className="hover:text-navy">{category.name}</Link></>}
        </nav>

        <div className="grid gap-10 md:grid-cols-[1.1fr_1fr] lg:gap-16">
          <div>
            {images[active] ? (
              <div className="bg-ivory p-4 md:p-8">
                <ProtectedImage src={images[active].previewUrl} alt={`${product.name}${images.length > 1 ? `, image ${active + 1}` : ''}`} width={images[active].width} height={images[active].height} fit="contain" priority />
              </div>
            ) : (
              <div className="flex aspect-[4/5] items-center justify-center bg-ivory text-sm text-muted">No image yet</div>
            )}
            {images.length > 1 && (
              <ul className="mt-4 flex flex-wrap gap-3" aria-label="Product images">
                {images.map((img, i) => (
                  <li key={img.publicId ?? i}>
                    <button
                      type="button"
                      onClick={() => setActive(i)}
                      aria-label={`Show image ${i + 1}`}
                      aria-current={i === active}
                      className={clsx('block h-20 w-16 overflow-hidden border-2 bg-ivory', i === active ? 'border-navy' : 'border-transparent hover:border-muted-border')}
                    >
                      <img src={img.thumbUrl} alt="" draggable={false} onContextMenu={(e) => e.preventDefault()} className="protected-img h-full w-full object-cover" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <p className="eyebrow">{TYPE_LABEL[product.type] ?? titleCase(product.type)}</p>
            <h1 className="mt-3 text-3xl md:text-4xl">{product.name}</h1>
            <p className="mt-4 text-2xl font-medium text-navy">{formatCurrency(product.price, product.currency)}</p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Badge tone={soldOut ? 'danger' : madeToOrder ? 'info' : 'success'}>{soldOut ? 'Sold out' : madeToOrder ? 'Made to order' : 'Available'}</Badge>
              {product.type === 'original' && !soldOut && <span className="text-sm text-muted">One of a kind</span>}
              {product.inventory?.tracked && product.type !== 'original' && !soldOut && product.inventory.quantity <= 5 && (
                <span className="text-sm text-muted">Only {product.inventory.quantity} left</span>
              )}
            </div>

            {product.description && <p className="mt-6 whitespace-pre-line leading-relaxed text-charcoal/90">{product.description}</p>}

            <div className="mt-8 border-t border-muted-border pt-8">
              {!soldOut && maxQty > 1 && (
                <div className="mb-5 flex items-center gap-4">
                  <span className="text-sm text-muted">Quantity</span>
                  <QuantityStepper value={qty} onChange={setQty} max={maxQty} />
                </div>
              )}
              <div className="flex flex-wrap gap-3">
                <Button size="lg" disabled={soldOut} loading={busy === 'add'} onClick={() => void add('add')} leftIcon={<ShoppingBag className="h-4 w-4" aria-hidden="true" />}>
                  {soldOut ? 'Sold out' : 'Add to cart'}
                </Button>
                {!soldOut && (
                  <Button size="lg" variant="secondary" loading={busy === 'buy'} onClick={() => void add('buy')}>
                    Buy now
                  </Button>
                )}
                {product.whatsappUrl && <WhatsAppButton href={product.whatsappUrl} size="lg" />}
              </div>
              <p className="mt-5 text-sm text-muted">
                Payment is arranged directly with the artist after you place your order. Your order is only marked as paid once payment has been confirmed.
              </p>
            </div>

            {linked && (
              <div className="mt-8 flex items-center gap-4 border border-muted-border bg-white p-4">
                {linked.image?.thumbUrl && <img src={linked.image.thumbUrl} alt="" draggable={false} onContextMenu={(e) => e.preventDefault()} className="protected-img h-16 w-14 object-cover" />}
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted">From the gallery</p>
                  <Link to={`/gallery/${linked.slug}`} className="font-medium text-navy underline underline-offset-4">{linked.title}</Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
