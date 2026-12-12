import { useState, type CSSProperties } from 'react';
import clsx from 'clsx';

export interface ProtectedImageProps {
  src: string;
  alt: string;
  /** Intrinsic dimensions: used to reserve an aspect-ratio box and avoid layout shift */
  width?: number;
  height?: number;
  /** Override aspect ratio (width / height), e.g. 4 / 5 */
  ratio?: number;
  blurDataUrl?: string;
  /** Eager-load above-the-fold images */
  priority?: boolean;
  sizes?: string;
  srcSet?: string;
  /** object-fit; default cover when `ratio` is forced, contain otherwise irrelevant (box matches image) */
  fit?: 'cover' | 'contain';
  className?: string;
  imgClassName?: string;
  onClick?: () => void;
}

export function ProtectedImage({
  src,
  alt,
  width,
  height,
  ratio,
  blurDataUrl,
  priority,
  sizes,
  srcSet,
  fit = 'cover',
  className,
  imgClassName,
  onClick,
}: ProtectedImageProps) {
  const [loaded, setLoaded] = useState(false);
  const [errored, setErrored] = useState(false);
  const aspect = ratio ?? (width && height ? width / height : undefined);
  const style: CSSProperties = {
    ...(aspect ? { aspectRatio: String(aspect) } : {}),
    ...(blurDataUrl ? { backgroundImage: `url(${blurDataUrl})`, backgroundSize: 'cover' } : {}),
  };

  return (
    <div className={clsx('relative overflow-hidden bg-ivory', !aspect && 'min-h-32', className)} style={style} onClick={onClick}>
      {!errored ? (
        <img
          src={src}
          srcSet={srcSet}
          sizes={sizes}
          alt={alt}
          width={width}
          height={height}
          draggable={false}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          onContextMenu={(e) => e.preventDefault()}
          onDragStart={(e) => e.preventDefault()}
          onLoad={() => setLoaded(true)}
          onError={() => setErrored(true)}
          className={clsx(
            'protected-img block w-full transition-[opacity,filter] duration-500 ease-out',
            aspect ? 'absolute inset-0 h-full' : 'h-auto',
            fit === 'cover' ? 'object-cover' : 'object-contain',
            loaded ? 'opacity-100 blur-0' : 'opacity-0 blur-md',
            imgClassName,
          )}
        />
      ) : (
        <div className="absolute inset-0 flex items-center justify-center text-xs text-muted" role="img" aria-label={alt}>
          Image unavailable
        </div>
      )}
    </div>
  );
}
