import { useState } from 'react';
import clsx from 'clsx';

interface LogoProps {
  className?: string;
  /** Height utility for the logo (the official logo is stacked, so it needs more height than a wordmark) */
  heightClass?: string;
}

/**
 * The official logo file (/brand/logo.png, 226 x 194) is used UNMODIFIED. It has wide white margins and an
 * opaque white background, so it is shown through a CSS crop to the artwork's bounding box (no pixels are
 * edited) and blended into light backgrounds with mix-blend-mode: multiply.
 *
 * If you replace logo.png with a different export, update LOGO_BOX below (x, y, width, height of the artwork
 * inside the image, in pixels, plus the full image size), or set it to the full image to disable cropping.
 */
const LOGO_BOX = { imgW: 226, imgH: 194, x: 67, y: 22, w: 86, h: 147 };

export function Logo({ className, heightClass = 'h-14' }: LogoProps) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <span className={clsx('inline-flex items-baseline font-display text-lg font-medium tracking-[0.14em] text-navy', className)}>
        KIDASA WORKSPACE
        <span aria-hidden="true" className="ml-1 inline-block h-1.5 w-1.5 rounded-full bg-lime" />
      </span>
    );
  }
  const { imgW, x, y, w, h, imgH } = LOGO_BOX;
  return (
    <span
      className={clsx('relative block overflow-hidden dark:bg-[#ffffff] dark:ring-4 dark:ring-[#ffffff]', heightClass, className)}
      style={{ aspectRatio: `${w} / ${h}` }}
    >
      <img
        src="/brand/logo.png"
        alt="KIDASA WORKSPACE"
        draggable={false}
        onError={() => setFailed(true)}
        className="absolute max-w-none mix-blend-multiply dark:mix-blend-normal"
        style={{
          width: `${(imgW / w) * 100}%`,
          height: `${(imgH / h) * 100}%`,
          left: `${-(x / w) * 100}%`,
          top: `${-(y / h) * 100}%`,
        }}
      />
    </span>
  );
}
