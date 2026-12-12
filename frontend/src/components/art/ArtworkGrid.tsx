import clsx from 'clsx';
import type { Artwork } from '@/types/api';
import { ArtworkCard } from './ArtworkCard';
import { Skeleton } from '@/components/ui/Skeleton';

export interface ArtworkGridProps {
  artworks: Artwork[];
  showUpvote?: boolean;
  className?: string;
}

const cols = 'masonry columns-1 sm:columns-2 lg:columns-3';

export function ArtworkGrid({ artworks, showUpvote = true, className }: ArtworkGridProps) {
  return (
    <div className={clsx(cols, className)}>
      {artworks.map((a, i) => (
        <ArtworkCard key={a._id} artwork={a} showUpvote={showUpvote} priority={i < 3} />
      ))}
    </div>
  );
}

const heights = ['h-64', 'h-96', 'h-80', 'h-72', 'h-[26rem]', 'h-60'];
export function ArtworkGridSkeleton({ count = 6, className }: { count?: number; className?: string }) {
  return (
    <div className={clsx(cols, className)} aria-busy="true" aria-label="Loading artwork">
      {Array.from({ length: count }, (_, i) => (
        <div key={i}>
          <Skeleton className={heights[i % heights.length]} />
          <Skeleton className="mt-3 h-5 w-2/3" />
        </div>
      ))}
    </div>
  );
}
