import { useId, useRef, useState, type DragEvent } from 'react';
import { ImagePlus } from 'lucide-react';
import clsx from 'clsx';

export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;

export function validateImage(file: File): string | null {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) return `${file.name}: only JPEG, PNG or WebP images are allowed.`;
  if (file.size > MAX_IMAGE_BYTES) return `${file.name}: file is larger than 15MB.`;
  return null;
}

export function ImageDropzone({
  onFiles,
  multiple,
  label = 'Drop an image here, or browse',
  hint = 'JPEG, PNG or WebP, up to 15MB',
  disabled,
  error,
  onReject,
}: {
  onFiles: (files: File[]) => void;
  multiple?: boolean;
  label?: string;
  hint?: string;
  disabled?: boolean;
  error?: string;
  onReject?: (message: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const id = useId();

  const handle = (list: FileList | null) => {
    if (!list || !list.length) return;
    const good: File[] = [];
    const problems: string[] = [];
    Array.from(multiple ? list : [list[0]]).forEach((f) => {
      const err = validateImage(f);
      if (err) problems.push(err);
      else good.push(f);
    });
    if (problems.length) onReject?.(problems.join(' '));
    if (good.length) onFiles(good);
    if (inputRef.current) inputRef.current.value = '';
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    if (!disabled) handle(e.dataTransfer.files);
  };

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
        className={clsx(
          'flex flex-col items-center justify-center gap-2 border border-dashed px-4 py-8 text-center transition-colors',
          over ? 'border-navy bg-lime-tint' : 'border-muted-border bg-warm',
          error && 'border-red-600',
          disabled && 'opacity-50',
        )}
      >
        <ImagePlus className="h-7 w-7 text-muted" aria-hidden="true" />
        <p className="text-sm text-charcoal">
          {label.split(',')[0]}
          {label.includes(',') ? ',' : ''}{' '}
          <label htmlFor={id} className={clsx('cursor-pointer font-medium text-navy underline underline-offset-4', disabled && 'pointer-events-none')}>
            {label.includes(',') ? label.split(',').slice(1).join(',').trim() : 'browse'}
          </label>
        </p>
        <p className="text-xs text-muted">{hint}</p>
        <input
          ref={inputRef}
          id={id}
          type="file"
          accept={ACCEPTED_IMAGE_TYPES.join(',')}
          multiple={multiple}
          disabled={disabled}
          className="sr-only"
          onChange={(e) => handle(e.target.files)}
        />
      </div>
      {error && (
        <p role="alert" className="mt-1.5 text-xs text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

export function ProgressBar({ value, label = 'Upload progress' }: { value: number; label?: string }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs text-muted">
        <span>{label}</span>
        <span>{pct}%</span>
      </div>
      <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="h-1.5 w-full bg-ivory">
        <div className="h-full bg-lime transition-[width] duration-150" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
