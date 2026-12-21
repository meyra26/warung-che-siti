import { useState } from 'react';
import { UtensilsCrossed } from 'lucide-react';

interface DishMediaProps {
  slug: string;
  name: string;
  imageUrl: string | null;
  soldOut: boolean;
}

function CustomDishIllustration({ slug, name }: { slug: string; name: string }) {
  if (slug === 'nasi-tumpang') {
    return (
      <div
        className="w-full h-full bg-gradient-to-br from-emerald-50 via-slate-50 to-amber-50 flex items-center justify-center p-4"
        role="img"
        aria-label={name}
      >
        <svg viewBox="0 0 180 135" className="w-full h-full max-w-[170px]" aria-hidden="true">
          <ellipse cx="90" cy="112" rx="54" ry="11" fill="#e2e8f0" />
          <path
            d="M90 18 L134 102 C136 107 132 112 126 112 L54 112 C48 112 44 107 46 102 Z"
            fill="#15803d"
            stroke="#166534"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path
            d="M90 18 L112 112 L68 112 Z"
            fill="#22c55e"
            opacity="0.35"
          />
          <path
            d="M68 78 Q90 86 112 78"
            fill="none"
            stroke="#fde68a"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M76 54 Q90 61 104 54"
            fill="none"
            stroke="#bbf7d0"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <circle cx="90" cy="18" r="4" fill="#166534" />
        </svg>
      </div>
    );
  }

  if (slug === 'kopi-o-ais') {
    return (
      <div
        className="w-full h-full bg-gradient-to-br from-slate-100 via-slate-50 to-stone-100 flex items-center justify-center p-4"
        role="img"
        aria-label={name}
      >
        <svg viewBox="0 0 180 135" className="w-full h-full max-w-[170px]" aria-hidden="true">
          <ellipse cx="90" cy="118" rx="40" ry="7" fill="#cbd5e1" />
          <path
            d="M62 28 L118 28 L110 112 C109 116 105 118 100 118 L80 118 C75 118 71 116 70 112 Z"
            fill="#ffffff"
            stroke="#94a3b8"
            strokeWidth="2.5"
          />
          <path
            d="M65 48 L115 48 L109 110 C108 113 105 115 100 115 L80 115 C75 115 72 113 71 110 Z"
            fill="#291810"
          />
          <rect x="74" y="53" width="14" height="14" rx="3" fill="#e2e8f0" opacity="0.85" transform="rotate(-10 81 60)" />
          <rect x="93" y="57" width="13" height="13" rx="3" fill="#f1f5f9" opacity="0.85" transform="rotate(12 99 63)" />
          <rect x="81" y="72" width="14" height="14" rx="3" fill="#cbd5e1" opacity="0.7" transform="rotate(5 88 79)" />
          <path d="M101 12 L94 95" stroke="#1d4ed8" strokeWidth="4" strokeLinecap="round" />
        </svg>
      </div>
    );
  }

  return (
    <div
      className="w-full h-full bg-slate-100 flex flex-col items-center justify-center gap-2 p-4 text-slate-500"
      role="img"
      aria-label={name}
    >
      <UtensilsCrossed className="w-7 h-7 text-slate-400" strokeWidth={1.75} />
      <span className="text-xs font-medium text-slate-600 text-center line-clamp-1">
        {name}
      </span>
    </div>
  );
}

export function DishMedia({ slug, name, imageUrl, soldOut }: DishMediaProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-slate-100">
      {imageUrl && !imgFailed ? (
        <img
          src={imageUrl}
          alt={name}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className={`w-full h-full object-cover transition-transform duration-200 ${
            soldOut ? 'grayscale opacity-65' : 'group-hover:scale-[1.02]'
          }`}
        />
      ) : (
        <div className={`w-full h-full ${soldOut ? 'grayscale opacity-65' : ''}`}>
          <CustomDishIllustration slug={slug} name={name} />
        </div>
      )}

      {soldOut && (
        <div className="absolute inset-0 bg-slate-900/35 flex items-end p-3">
          <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-red-600 text-white text-xs font-semibold tracking-tight shadow-sm">
            Sold Out
          </span>
        </div>
      )}
    </div>
  );
}
