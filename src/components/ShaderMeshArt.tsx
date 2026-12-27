import React, { useState } from 'react';
import type { MediaAsset } from '../types/rustnet';

interface ShaderMeshArtProps {
  className?: string;
}

export const ShaderMeshArt: React.FC<ShaderMeshArtProps> = ({ className = '' }) => {
  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br from-[#0F172A] via-[#1E1B4B] to-[#312E81] ${className}`}
      aria-label="Iridescent Glass Wave Mesh"
    >
      <svg
        viewBox="0 0 800 600"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full block"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="rn-mesh-a" cx="22%" cy="28%" r="65%">
            <stop offset="0%" stopColor="#60A5FA" stopOpacity="0.92" />
            <stop offset="55%" stopColor="#4F46E5" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#0F172A" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="rn-mesh-b" cx="78%" cy="26%" r="60%">
            <stop offset="0%" stopColor="#A855F7" stopOpacity="0.9" />
            <stop offset="55%" stopColor="#7E22CE" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#0F172A" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="rn-mesh-c" cx="55%" cy="82%" r="65%">
            <stop offset="0%" stopColor="#EC4899" stopOpacity="0.88" />
            <stop offset="50%" stopColor="#6366F1" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#0F172A" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="rn-wave-1" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#93C5FD" stopOpacity="0.65" />
            <stop offset="50%" stopColor="#C084FC" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#F472B6" stopOpacity="0.6" />
          </linearGradient>
          <linearGradient id="rn-wave-2" x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.5" />
            <stop offset="50%" stopColor="#818CF8" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#E879F9" stopOpacity="0.5" />
          </linearGradient>
        </defs>
        <rect width="800" height="600" fill="#0B0E17" />
        <rect width="800" height="600" fill="url(#rn-mesh-a)" />
        <rect width="800" height="600" fill="url(#rn-mesh-b)" />
        <rect width="800" height="600" fill="url(#rn-mesh-c)" />
        <path
          d="M-40,380 C120,200 280,470 460,260 C620,70 720,300 860,180 L860,640 L-40,640 Z"
          fill="url(#rn-wave-1)"
          opacity="0.55"
        />
        <path
          d="M-40,260 C150,430 310,120 490,340 C640,510 730,220 860,340 L860,640 L-40,640 Z"
          fill="url(#rn-wave-2)"
          opacity="0.5"
        />
        <path
          d="M-40,420 C160,270 300,520 470,310 C620,130 740,330 860,220"
          fill="none"
          stroke="#E0E7FF"
          strokeOpacity="0.45"
          strokeWidth="2"
        />
        <path
          d="M-40,310 C150,460 320,160 500,360 C650,530 740,250 860,370"
          fill="none"
          stroke="#F5D0FE"
          strokeOpacity="0.35"
          strokeWidth="1.5"
        />
        <circle cx="240" cy="210" r="110" fill="#60A5FA" opacity="0.14" />
        <circle cx="580" cy="390" r="130" fill="#EC4899" opacity="0.14" />
      </svg>
    </div>
  );
};

interface MediaImageProps {
  asset: MediaAsset;
  className?: string;
  altOverride?: string;
}

export const MediaImage: React.FC<MediaImageProps> = ({ asset, className = '', altOverride }) => {
  const [failed, setFailed] = useState(false);

  if (asset.isShaderMesh || failed || !asset.src) {
    return <ShaderMeshArt className={className} />;
  }

  return (
    <img
      src={asset.src}
      alt={altOverride || asset.alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading="lazy"
    />
  );
};
