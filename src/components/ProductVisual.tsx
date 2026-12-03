import React, { useEffect, useState } from 'react';
import type { IllustrationKey } from '../types/marketplace';
import { sanitizeImageUrl } from '../utils/security';

interface ProductVisualProps {
  imageUrl?: string;
  illustrationKey?: IllustrationKey;
  alt: string;
  className?: string;
  priority?: boolean;
}

const renderIllustrationSvg = (key: IllustrationKey = 'textile') => {
  switch (key) {
    case 'honey':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
          <rect width="400" height="300" fill="#F6F3EA" />
          <circle cx="200" cy="150" r="95" fill="#EBF3EF" />
          <path d="M155 110H245L255 215C255 227 245 236 233 236H167C155 236 145 227 145 215L155 110Z" fill="#C59B38" />
          <rect x="148" y="88" width="104" height="22" rx="6" fill="#0B3B2C" />
          <rect x="164" y="142" width="72" height="52" rx="4" fill="#FAFBF9" />
          <path d="M185 162L200 152L215 162V178L200 188L185 178V162Z" stroke="#0B3B2C" strokeWidth="2.5" fill="#FBF6E9" />
          <path d="M115 245H285" stroke="#0B3B2C" strokeOpacity="0.2" strokeWidth="2" />
        </svg>
      );
    case 'dates':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
          <rect width="400" height="300" fill="#F3EFE6" />
          <rect x="90" y="95" width="220" height="125" rx="10" fill="#0B3B2C" />
          <rect x="104" y="109" width="192" height="97" rx="6" fill="#FBF6E9" />
          <ellipse cx="150" cy="156" rx="22" ry="13" transform="rotate(-18 150 156)" fill="#8B5A2B" />
          <ellipse cx="200" cy="148" rx="22" ry="13" transform="rotate(10 200 148)" fill="#7A4B22" />
          <ellipse cx="248" cy="160" rx="22" ry="13" transform="rotate(-12 248 160)" fill="#996433" />
          <ellipse cx="176" cy="176" rx="20" ry="12" transform="rotate(14 176 176)" fill="#7A4B22" />
          <ellipse cx="226" cy="176" rx="20" ry="12" transform="rotate(-8 226 176)" fill="#8B5A2B" />
          <rect x="150" y="82" width="100" height="16" rx="3" fill="#C59B38" />
        </svg>
      );
    case 'solar':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
          <rect width="400" height="300" fill="#EDF3F0" />
          <circle cx="305" cy="70" r="32" fill="#C59B38" fillOpacity="0.85" />
          <polygon points="105,195 155,105 295,105 245,195" fill="#0B3B2C" />
          <line x1="150" y1="105" x2="100" y2="195" stroke="#FAFBF9" strokeOpacity="0.3" strokeWidth="2" />
          <line x1="198" y1="105" x2="148" y2="195" stroke="#FAFBF9" strokeOpacity="0.4" strokeWidth="2" />
          <line x1="246" y1="105" x2="196" y2="195" stroke="#FAFBF9" strokeOpacity="0.4" strokeWidth="2" />
          <line x1="130" y1="150" x2="270" y2="150" stroke="#FAFBF9" strokeOpacity="0.4" strokeWidth="2" />
          <rect x="115" y="210" width="170" height="22" rx="4" fill="#111C17" fillOpacity="0.1" />
          <path d="M165 195L160 220M235 195L240 220" stroke="#0B3B2C" strokeWidth="4" />
        </svg>
      );
    case 'tailoring':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
          <rect width="400" height="300" fill="#F4F5F2" />
          <path d="M150 75L200 95L250 75L278 130L252 142L242 118V228H158V118L148 142L122 130L150 75Z" fill="#0B3B2C" />
          <path d="M178 86L200 128L222 86" stroke="#C59B38" strokeWidth="3" fill="none" />
          <line x1="200" y1="128" x2="200" y2="228" stroke="#C59B38" strokeWidth="2" strokeDasharray="5 5" />
          <circle cx="290" cy="210" r="24" stroke="#C59B38" strokeWidth="3" fill="#FAFBF9" />
          <circle cx="290" cy="210" r="6" fill="#0B3B2C" />
        </svg>
      );
    case 'courier':
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
          <rect width="400" height="300" fill="#EDF2EF" />
          <rect x="110" y="95" width="180" height="125" rx="8" fill="#FFFFFF" stroke="#0B3B2C" strokeWidth="3" />
          <path d="M110 135H290" stroke="#0B3B2C" strokeWidth="2" />
          <rect x="180" y="95" width="40" height="125" fill="#C59B38" fillOpacity="0.25" />
          <circle cx="200" cy="158" r="18" fill="#0B3B2C" />
          <path d="M192 158L198 164L210 151" stroke="#FFFFFF" strokeWidth="2.5" fill="none" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 400 300" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
          <rect width="400" height="300" fill="#F3F5F2" />
          <rect x="115" y="75" width="170" height="150" rx="8" fill="#0B3B2C" />
          <polygon points="200,98 250,150 200,202 150,150" fill="none" stroke="#C59B38" strokeWidth="3" />
          <polygon points="200,122 228,150 200,178 172,150" fill="#FBF6E9" />
          <circle cx="200" cy="150" r="6" fill="#0B3B2C" />
        </svg>
      );
  }
};

export const ProductVisual: React.FC<ProductVisualProps> = ({
  imageUrl,
  illustrationKey,
  alt,
  className = '',
  priority = false,
}) => {
  const [failed, setFailed] = useState(false);
  const safeImageUrl = sanitizeImageUrl(imageUrl, { allowBlob: true, allowRelativeAsset: true });

  useEffect(() => {
    setFailed(false);
  }, [safeImageUrl]);

  if (safeImageUrl && !failed) {
    return (
      <img
        src={safeImageUrl}
        alt={alt}
        referrerPolicy="no-referrer"
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        fetchPriority={priority ? 'high' : undefined}
        onError={() => setFailed(true)}
        className={`w-full h-full object-cover ${className}`}
      />
    );
  }

  return (
    <div
      role="img"
      aria-label={alt}
      className={`w-full h-full flex items-center justify-center bg-[#F3F5F2] ${className}`}
    >
      {renderIllustrationSvg(illustrationKey)}
    </div>
  );
};
