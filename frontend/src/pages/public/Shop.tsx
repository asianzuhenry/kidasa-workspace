import { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import clsx from 'clsx';
import { Seo } from '@/lib/seo';
import { useProductCategories, useProductList } from '@/hooks/useCatalog';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useUrlFilters } from '@/hooks/useUrlFilters';
import { ProductCard } from '@/components/shop/ProductCard';
import { Reveal } from '@/components/art/Reveal';
import { Button, EmptyState, ErrorState, Input, Pagination, Select, Skeleton } from '@/components/ui';

const LIMIT = 12;
const SORTS = [
  { value: 'recent', label: 'Newest' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'name', label: 'Name A to Z' },
];
const TYPES = [
  { value: 'original', label: 'Original artwork' },
  { value: 'print', label: 'Art prints' },
  { value: 'commission', label: 'Commissions' },
];
const AVAILABILITY = [
  { value: 'available', label: 'In stock' },
  { value: 'made_to_order', label: 'Made to order' },
  { value: 'sold_out', label: 'Sold out' },
];

export default function Shop() {
  const { get, update, clearAll } = useUrlFilters();
  const category = get('category');
  const type = get('type');
  const availability = get('availability');
  const sort = get('sort');
  const minPrice = get('minPrice');
  const maxPrice = get('maxPrice');
  const qParam = get('q');
  const page = Math.max(1, Number(get('page')) || 1);

  const [search, setSearch] = useState(qParam);
  const debounced = useDebouncedValue(search, 350);
  useEffect(() => {
    if (debounced.trim() !== qParam) update({ q: debounced.trim() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const [min, setMin] = useState(minPrice);
  const [max, setMax] = useState(maxPrice);
  const dMin = useDebouncedValue(min, 500);
  const dMax = useDebouncedValue(max, 500);
  useEffect(() => {
    if (dMin !== minPrice || dMax !== maxPrice) update({ minPrice: dMin || undefined, maxPrice: dMax || undefined });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dMin, dMax]);

  const categories = useProductCategories();
  const list = useProductList({
    q: qParam,
    category,
    type,
    availability,
    minPrice: minPrice ? Number(minPrice) : undefined,
    maxPrice: maxPrice ? Number(maxPrice) : undefined,
    sort: sort || undefined,
    page,
    limit: LIMIT,
  });

  const total = list.data?.meta.total ?? 0;
  const hasFilters = !!(qParam || category || type || availability || minPrice || maxPrice || sort);
  const reset = () => {
    setSearch('');
    setMin('');
    setMax('');
    clearAll();
  };
  const chip = (active: boolean) =>
    clsx(
      'whitespace-nowrap border px-3.5 py-1.5 text-sm transition-colors',
      active ? 'border-navy bg-navy text-warm' : 'border-muted-border bg-white text-navy hover:border-navy',
    );

  return (
    <>
      <Seo title="Shop" description="Original artwork, fine art prints and custom commissions from KIDASA WORKSPACE." />
      <section className="bg-ivory">
        <div className="container py-14 md:py-20">
          <Reveal>
            <p className="eyebrow">The shop</p>
            <h1 className="mt-3">Take a piece home</h1>
            <p className="mt-4 max-w-xl text-charcoal/80">Original work, prints and commissions, each prepared and fulfilled personally by the artist.</p>
          </Reveal>
        </div>
      </section>

      <section className="container py-10 md:py-14">
        <div className="grid gap-4 md:grid-cols-[1fr_auto]">
          <form role="search" onSubmit={(e) => { e.preventDefault(); update({ q: search.trim() }); }} className="relative">
            <label htmlFor="shop-search" className="sr-only">Search products</label>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
            <Input id="shop-search" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search products" className="pl-10" />
          </form>
          <div className="flex items-center gap-2">
            <label htmlFor="shop-sort" className="text-sm text-muted">Sort</label>
            <Select id="shop-sort" value={sort || 'recent'} onChange={(e) => update({ sort: e.target.value === 'recent' ? undefined : e.target.value })} className="min-w-48">
              {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </Select>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Filter by category">
          <button type="button" className={chip(!category)} aria-pressed={!category} onClick={() => update({ category: undefined })}>All categories</button>
          {categories.data?.map((c) => (
            <button key={c._id} type="button" className={chip(category === c.slug)} aria-pressed={category === c.slug} onClick={() => update({ category: category === c.slug ? undefined : c.slug })}>
              {c.name}
            </button>
          ))}
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="shop-type" className="mb-1 block text-xs text-muted">Type</label>
            <Select id="shop-type" value={type} onChange={(e) => update({ type: e.target.value || undefined })}>
              <option value="">All types</option>
              {TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </Select>
          </div>
          <div>
            <label htmlFor="shop-availability" className="mb-1 block text-xs text-muted">Availability</label>
            <Select id="shop-availability" value={availability} onChange={(e) => update({ availability: e.target.value || undefined })}>
              <option value="">Any availability</option>
              {AVAILABILITY.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </Select>
          </div>
          <div>
            <label htmlFor="shop-min" className="mb-1 block text-xs text-muted">Min price (UGX)</label>
            <Input id="shop-min" type="number" inputMode="numeric" min={0} step={1000} value={min} onChange={(e) => setMin(e.target.value)} placeholder="0" />
          </div>
          <div>
            <label htmlFor="shop-max" className="mb-1 block text-xs text-muted">Max price (UGX)</label>
            <Input id="shop-max" type="number" inputMode="numeric" min={0} step={1000} value={max} onChange={(e) => setMax(e.target.value)} placeholder="Any" />
          </div>
        </div>

        <div className="mt-8 flex items-center justify-between border-b border-muted-border pb-3 text-sm text-muted" aria-live="polite">
          <p>
            {list.isLoading ? 'Loading...' : `${total} ${total === 1 ? 'product' : 'products'}`}
            {qParam && <> for &ldquo;{qParam}&rdquo;</>}
          </p>
          {hasFilters && (
            <button type="button" onClick={reset} className="inline-flex items-center gap-1 text-navy hover:underline">
              <X className="h-3.5 w-3.5" aria-hidden="true" /> Clear filters
            </button>
          )}
        </div>

        <div className={clsx('mt-8 transition-opacity', list.isFetching && !list.isLoading && 'opacity-60')}>
          {list.isLoading ? (
            <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i}>
                  <Skeleton className="aspect-[4/5] w-full" />
                  <Skeleton className="mt-4 h-4 w-2/3" />
                  <Skeleton className="mt-2 h-4 w-1/3" />
                </div>
              ))}
            </div>
          ) : list.isError ? (
            <ErrorState onRetry={() => void list.refetch()} />
          ) : list.data && list.data.data.length > 0 ? (
            <div className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
              {list.data.data.map((p) => <ProductCard key={p._id} product={p} />)}
            </div>
          ) : (
            <EmptyState
              title="No products found"
              description={hasFilters ? 'Try a different search or remove some filters.' : 'The shop is being stocked. Please check back soon.'}
              action={hasFilters ? <Button variant="outline" onClick={reset}>Clear filters</Button> : undefined}
            />
          )}
        </div>

        {list.data && (
          <Pagination className="mt-12" page={list.data.meta.page} totalPages={list.data.meta.totalPages} onPageChange={(p) => { update({ page: String(p) }); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
        )}
      </section>
    </>
  );
}
