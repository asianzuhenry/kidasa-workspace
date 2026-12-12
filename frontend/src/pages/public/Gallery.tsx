import { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import clsx from 'clsx';
import { Seo } from '@/lib/seo';
import { useArtworkCategories, useArtworkList, useArtworkTags } from '@/hooks/useCatalog';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useUrlFilters } from '@/hooks/useUrlFilters';
import { ArtworkGrid, ArtworkGridSkeleton } from '@/components/art/ArtworkGrid';
import { Reveal } from '@/components/art/Reveal';
import { Button, EmptyState, ErrorState, Input, Pagination, Select, Tabs } from '@/components/ui';

const LIMIT = 12;
const SORTS = [
  { value: 'recent', label: 'Most recent' },
  { value: 'popular', label: 'Most popular' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'title', label: 'Title A to Z' },
];

type TabId = 'all' | 'featured' | 'popular' | 'recent';

export default function Gallery() {
  const { get, update, clearAll } = useUrlFilters();
  const category = get('category');
  const tag = get('tag');
  const sort = get('sort');
  const featured = get('featured') === 'true';
  const qParam = get('q');
  const page = Math.max(1, Number(get('page')) || 1);

  const [search, setSearch] = useState(qParam);
  const debounced = useDebouncedValue(search, 350);
  useEffect(() => {
    if (debounced.trim() !== qParam) update({ q: debounced.trim() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const categories = useArtworkCategories();
  const tags = useArtworkTags();
  const list = useArtworkList({ q: qParam, category, tag, sort: sort || undefined, featured, page, limit: LIMIT });

  const tab: TabId = featured ? 'featured' : sort === 'popular' ? 'popular' : sort === 'recent' ? 'recent' : 'all';
  const onTab = (id: string) => {
    update({
      featured: id === 'featured' ? 'true' : undefined,
      sort: id === 'popular' ? 'popular' : id === 'recent' ? 'recent' : undefined,
    });
  };

  const total = list.data?.meta.total ?? 0;
  const hasFilters = !!(qParam || category || tag || featured || sort);
  const activeCategory = categories.data?.find((c) => c.slug === category);

  const chip = (active: boolean) =>
    clsx(
      'whitespace-nowrap border px-3.5 py-1.5 text-sm transition-colors',
      active ? 'border-navy bg-navy text-warm' : 'border-muted-border bg-white text-navy hover:border-navy',
    );

  return (
    <>
      <Seo
        title={activeCategory ? `${activeCategory.name} gallery` : 'Gallery'}
        description="Browse original artwork from KIDASA WORKSPACE. Search by category, tag or popularity."
      />
      <section className="bg-ivory">
        <div className="container py-14 md:py-20">
          <Reveal>
            <p className="eyebrow">The collection</p>
            <h1 className="mt-3">Gallery</h1>
            <p className="mt-4 max-w-xl text-charcoal/80">Explore the work. Save what moves you with an upvote, and enquire on anything you would like to live with.</p>
          </Reveal>
        </div>
      </section>

      <section className="container py-10 md:py-14">
        <Tabs
          ariaLabel="Gallery views"
          idPrefix="gallery"
          value={tab}
          onChange={onTab}
          tabs={[
            { id: 'all', label: 'All' },
            { id: 'featured', label: 'Featured' },
            { id: 'popular', label: 'Popular' },
            { id: 'recent', label: 'Recently added' },
          ]}
        />

        <div className="mt-6 grid gap-4 md:grid-cols-[1fr_auto]">
          <form role="search" onSubmit={(e) => { e.preventDefault(); update({ q: search.trim() }); }} className="relative">
            <label htmlFor="gallery-search" className="sr-only">Search artwork</label>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
            <Input id="gallery-search" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by title, description or tag" className="pl-10" />
          </form>
          <div className="flex items-center gap-2">
            <label htmlFor="gallery-sort" className="text-sm text-muted">Sort</label>
            <Select id="gallery-sort" value={sort || 'recent'} onChange={(e) => update({ sort: e.target.value === 'recent' ? undefined : e.target.value })} className="min-w-44">
              {SORTS.map((s) => (
                <option key={s.value} value={s.value}>{s.label}</option>
              ))}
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

        <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Filter by tag">
          {tags.data && tags.data.length > 0 && <span className="eyebrow mr-1">Tags</span>}
          {tags.data?.slice(0, 14).map((t) => (
            <button
              key={t.tag}
              type="button"
              aria-pressed={tag === t.tag}
              onClick={() => update({ tag: tag === t.tag ? undefined : t.tag })}
              className={clsx('text-sm transition-colors', tag === t.tag ? 'font-medium text-navy underline underline-offset-4' : 'text-muted hover:text-navy')}
            >
              #{t.tag}
            </button>
          ))}
          {tag && !tags.data?.some((t) => t.tag === tag) && (
            <button type="button" onClick={() => update({ tag: undefined })} className="text-sm font-medium text-navy underline underline-offset-4">#{tag}</button>
          )}
        </div>

        <div className="mt-8 flex items-center justify-between border-b border-muted-border pb-3 text-sm text-muted" aria-live="polite">
          <p>
            {list.isLoading ? 'Loading...' : `${total} ${total === 1 ? 'artwork' : 'artworks'}`}
            {qParam && <> for &ldquo;{qParam}&rdquo;</>}
          </p>
          {hasFilters && (
            <button type="button" onClick={() => { setSearch(''); clearAll(); }} className="inline-flex items-center gap-1 text-navy hover:underline">
              <X className="h-3.5 w-3.5" aria-hidden="true" /> Clear filters
            </button>
          )}
        </div>

        <div className={clsx('mt-8 transition-opacity', list.isFetching && !list.isLoading && 'opacity-60')}>
          {list.isLoading ? (
            <ArtworkGridSkeleton count={9} />
          ) : list.isError ? (
            <ErrorState onRetry={() => void list.refetch()} />
          ) : list.data && list.data.data.length > 0 ? (
            <ArtworkGrid artworks={list.data.data} />
          ) : (
            <EmptyState
              title="No artwork found"
              description={hasFilters ? 'Try a different search or remove some filters.' : 'The gallery is empty for now. Please check back soon.'}
              action={hasFilters ? <Button variant="outline" onClick={() => { setSearch(''); clearAll(); }}>Clear filters</Button> : undefined}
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
