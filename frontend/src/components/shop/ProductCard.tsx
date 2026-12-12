import { Link } from 'react-router-dom';
import { ShoppingBag } from 'lucide-react';
import clsx from 'clsx';
import type { Product } from '@/types/api';
import { formatCurrency } from '@/lib/format';
import { getErrorMessage } from '@/lib/api';
import { useCart } from '@/context/CartContext';
import { ProtectedImage } from '@/components/art/ProtectedImage';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';

export interface ProductCardProps {
  product: Product;
  className?: string;
}

export function ProductCard({ product, className }: ProductCardProps) {
  const { add } = useCart();
  const toast = useToast();
  const img = product.images?.[0];
  const soldOut = product.availability === 'sold_out';

  const handleAdd = async () => {
    try {
      await add(product._id, 1, product);
      toast.success(`${product.name} added to your cart`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <article className={clsx('group flex flex-col', className)}>
      <Link to={`/shop/${product.slug}`} className="relative block" aria-label={`View ${product.name}`}>
        {img ? (
          <ProtectedImage src={img.thumbUrl} alt={product.name} ratio={4 / 5} width={img.width} height={img.height} imgClassName="transition-transform duration-500 group-hover:scale-[1.02]" />
        ) : (
          <div className="flex aspect-[4/5] items-center justify-center bg-ivory text-xs text-muted">No image</div>
        )}
        {(soldOut || product.availability === 'made_to_order') && (
          <Badge tone={soldOut ? 'navy' : 'lime'} className="absolute left-3 top-3">
            {soldOut ? 'Sold out' : 'Made to order'}
          </Badge>
        )}
      </Link>
      <div className="mt-3 flex flex-1 flex-col">
        <p className="eyebrow">{product.type}</p>
        <Link to={`/shop/${product.slug}`} className="mt-1 font-display text-lg text-navy hover:underline">
          {product.name}
        </Link>
        <div className="mt-2 flex items-center justify-between gap-3">
          <p className="text-sm text-charcoal">{formatCurrency(product.price, product.currency)}</p>
          <Button
            size="sm"
            variant="outline"
            disabled={soldOut}
            onClick={() => void handleAdd()}
            leftIcon={<ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />}
            aria-label={`Add ${product.name} to cart`}
          >
            Add
          </Button>
        </div>
      </div>
    </article>
  );
}
