import { Link } from 'react-router-dom';
import clsx from 'clsx';
import type { Artwork } from '@/types/api';
import { ProtectedImage } from './ProtectedImage';
import { UpvoteButton } from './UpvoteButton';

export interface ArtworkCardProps {
  artwork: Artwork;
  /** Show upvote button (default true) */
  showUpvote?: boolean;
  priority?: boolean;
  className?: string;
}

export function ArtworkCard({ artwork, showUpvote = true, priority, className }: ArtworkCardProps) {
  const category = typeof artwork.category === 'object' && artwork.category ? artwork.category.name : undefined;
  return (
    <figure className={clsx('group', className)}>
      <Link to={`/gallery/${artwork.slug}`} className="block" aria-label={`View ${artwork.title}`}>
        <ProtectedImage
          src={artwork.image.thumbUrl}
          alt={artwork.title}
          width={artwork.image.width}
          height={artwork.image.height}
          blurDataUrl={artwork.image.blurDataUrl}
          priority={priority}
          sizes="(min-width:1024px) 33vw, (min-width:640px) 50vw, 100vw"
          imgClassName="transition-transform duration-500 ease-out group-hover:scale-[1.02]"
        />
      </Link>
      <figcaption className="mt-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link to={`/gallery/${artwork.slug}`} className="block truncate font-display text-lg text-navy hover:underline">
            {artwork.title}
          </Link>
          {category && <p className="eyebrow mt-0.5">{category}</p>}
        </div>
        {showUpvote && (
          <UpvoteButton size="sm" artworkId={artwork._id} count={artwork.upvoteCount} hasUpvoted={artwork.hasUpvoted} />
        )}
      </figcaption>
    </figure>
  );
}
