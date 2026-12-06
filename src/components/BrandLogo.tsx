import React, {useState} from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({size = 'md', className = ''}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const dims =
    size === 'sm' ? 'h-9 w-9' : size === 'lg' ? 'h-16 w-16' : 'h-11 w-11';

  const imgSrc =
    typeof window !== 'undefined' && window.location.protocol === 'file:'
      ? './pwa-192x192.png'
      : '/pwa-192x192.png';

  if (imgFailed) {
    return (
      <div
        className={`${dims} ${className} flex shrink-0 items-center justify-center rounded-xl bg-blue-900 text-white shadow-sm`}
        aria-label="Trust Mobile Logo"
      >
        <svg viewBox="0 0 64 64" className="h-4/5 w-4/5" fill="none">
          <rect x="18" y="8" width="28" height="48" rx="4" stroke="#FFFFFF" strokeWidth="2.5" />
          <path
            d="M32 18L44 23V33C44 40 39 46 32 49C25 46 20 40 20 33V23L32 18Z"
            fill="#0F276B"
            stroke="#10B981"
            strokeWidth="2.5"
          />
          <path
            d="M36 28L28 36"
            stroke="#FFFFFF"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>
      </div>
    );
  }

  return (
    <img
      src={imgSrc}
      alt="TRUST MOBILE SERVICING & TRAINING CENTER Logo"
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className={`${dims} ${className} shrink-0 rounded-xl object-cover border border-blue-800/30 shadow-sm`}
    />
  );
};
