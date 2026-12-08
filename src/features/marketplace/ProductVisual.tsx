import { useEffect, useState } from 'react';
import { Package } from 'lucide-react';
import { resolveProductImageSrc } from './demoMarketplaceSeed';

interface ProductVisualProps {
  imageUrl: string | null | undefined;
  productName: string;
  category: string;
  className?: string;
}

export function ProductVisual({
  imageUrl,
  productName,
  category,
  className = 'aspect-[4/3] w-full',
}: ProductVisualProps) {
  const resolvedSrc = resolveProductImageSrc(imageUrl);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [resolvedSrc]);

  if (resolvedSrc && !failed) {
    return (
      <div className={`overflow-hidden bg-slate-100 ${className}`}>
        <img
          src={resolvedSrc}
          alt={productName}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
        />
      </div>
    );
  }

  return (
    <div
      className={`flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-slate-100 via-slate-50 to-emerald-50/60 px-4 text-center ${className}`}
    >
      <Package className="h-7 w-7 text-emerald-800/70" aria-hidden="true" />
      <p className="text-xs font-semibold text-slate-800 line-clamp-2 max-w-[200px]">
        {productName}
      </p>
      <p className="text-[11px] text-slate-500">{category}</p>
    </div>
  );
}
