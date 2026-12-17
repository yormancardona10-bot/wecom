import { useEffect, useState } from 'react';
import { Package } from 'lucide-react';

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  fallbackBrand?: string;
  loading?: 'lazy' | 'eager';
  decoding?: 'async' | 'sync' | 'auto';
}

export function ResilientImage({
  src,
  alt,
  className = '',
  fallbackTitle,
  fallbackBrand,
  loading = 'lazy',
  decoding = 'async',
}: ResilientImageProps) {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  if (hasError || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-[#F4F4F1] text-[#57534E] p-6 text-center ${className}`}
      >
        <div className="w-11 h-11 rounded-2xl bg-[#FFFFFF] border border-[#E6E6E2] flex items-center justify-center mb-2.5 shadow-xs">
          <Package className="w-5 h-5 text-[#1A1816]/70 stroke-[1.6]" aria-hidden="true" />
        </div>
        {fallbackBrand && (
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#57534E] mb-0.5 max-w-[180px] truncate">
            {fallbackBrand}
          </span>
        )}
        <span className="text-xs font-medium tracking-wide text-[#1A1816]/85 max-w-[180px] line-clamp-2">
          {fallbackTitle || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      decoding={decoding}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
}
