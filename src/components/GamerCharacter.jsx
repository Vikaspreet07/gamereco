import React from 'react';

export const CHARACTER_OUTFITS = [
  {
    id: 'rank-video',
    name: 'Rank Animation',
    minRankIdx: 0,
    minRank: 'F',
    bodyColor: '#141414',
    trimColor: '#E5A035',
    capeColor: '#141414',
    visorColor: '#E5A035',
    style: 'video',
  },
  {
    id: 'starter-hoodie',
    name: 'Starter Hoodie',
    minRankIdx: 0,
    minRank: 'F',
    bodyColor: '#3F3F46',
    trimColor: '#E5A035',
    capeColor: '#27272A',
    visorColor: '#E5A035',
    style: 'hoodie',
  },
  {
    id: 'emerald-scout',
    name: 'Emerald Scout',
    minRankIdx: 1,
    minRank: 'E',
    bodyColor: '#15803D',
    trimColor: '#32CD32',
    capeColor: '#14532D',
    visorColor: '#86EFAC',
    style: 'cloak',
  },
  {
    id: 'cyber-jacket',
    name: 'Cyber Jacket',
    minRankIdx: 2,
    minRank: 'D',
    bodyColor: '#0369A1',
    trimColor: '#00D4FF',
    capeColor: '#0C4A6E',
    visorColor: '#38BDF8',
    style: 'cyber',
  },
  {
    id: 'assassin-cloak',
    name: 'Assassin Robe',
    minRankIdx: 3,
    minRank: 'C',
    bodyColor: '#F4F4F5',
    trimColor: '#DC2626',
    capeColor: '#E4E4E7',
    visorColor: '#A020F0',
    style: 'hood',
  },
  {
    id: 'viking-armor',
    name: 'Viking Armor',
    minRankIdx: 4,
    minRank: 'B',
    bodyColor: '#44403C',
    trimColor: '#FF1744',
    capeColor: '#7F1D1D',
    visorColor: '#FCA5A5',
    style: 'armor',
  },
  {
    id: 'outlaw-duster',
    name: 'Outlaw Duster',
    minRankIdx: 5,
    minRank: 'A',
    bodyColor: '#78350F',
    trimColor: '#FF8C00',
    capeColor: '#451A03',
    visorColor: '#FDBA74',
    style: 'coat',
  },
  {
    id: 'sun-knight',
    name: 'Golden Paladin',
    minRankIdx: 6,
    minRank: 'S',
    bodyColor: '#CA8A04',
    trimColor: '#FFD700',
    capeColor: '#FEF08A',
    visorColor: '#FFFFFF',
    style: 'armor',
  },
  {
    id: 'shadow-shinobi',
    name: 'Shadow Shinobi',
    minRankIdx: 7,
    minRank: 'SS',
    bodyColor: '#100010',
    trimColor: '#FF003C',
    capeColor: '#2A0010',
    visorColor: '#FF003C',
    style: 'hood',
  },
  {
    id: 'devil-hunter',
    name: 'Devil Hunter Coat',
    minRankIdx: 8,
    minRank: 'SSS',
    bodyColor: '#F8FAFC',
    trimColor: '#FF0080',
    capeColor: '#00E5FF',
    visorColor: '#00E5FF',
    style: 'coat',
  },
];

export default function GamerCharacter({
  outfitId = 'starter-hoodie',
  rank,
  size = 'sm', // 'sm' | 'md' | 'lg'
  className = '',
}) {
  const outfit =
    CHARACTER_OUTFITS.find((o) => o.id === outfitId) || CHARACTER_OUTFITS[0];
  const auraClass = rank?.auraClass || 'aura-f';
  const auraColor = rank?.auraColor || '#808080';

  const sizeMap = {
    sm: 'w-8 h-8',
    md: 'w-14 h-14',
    lg: 'w-24 h-24',
  };

  // Keep sm/md aura tightly contained so it never overflows navbar pills or cards
  const useFullAura = size === 'lg';

  return (
    <div
      className={`relative rounded-full overflow-hidden flex items-center justify-center shrink-0 bg-[#0F1218] border-2 ${
        useFullAura ? auraClass : ''
      } ${sizeMap[size] || sizeMap.sm} ${className}`}
      style={{
        borderColor: auraColor,
        boxShadow: useFullAura
          ? undefined
          : `0 0 8px 1px ${auraColor}77, inset 0 0 10px ${auraColor}66`,
      }}
    >
      {/* Subtle internal aura pulse */}
      <div
        className="absolute inset-0 rounded-full pointer-events-none opacity-35 animate-pulse"
        style={{
          background: `radial-gradient(circle at 50% 60%, ${auraColor}66 0%, transparent 72%)`,
        }}
      />
      {outfit.style === 'video' && rank?.video ? (
        <video
          key={rank.video}
          src={rank.video}
          autoPlay
          loop
          muted
          playsInline
          className="relative z-10 w-full h-full object-cover"
        />
      ) : (
        <svg
          viewBox="0 0 64 64"
          className="relative z-10 w-[84%] h-[84%]"
          aria-label={outfit.name}
        >
        {/* Back Cape / Cloak */}
        {(outfit.style === 'cloak' || outfit.style === 'hood' || outfit.style === 'coat') && (
          <path
            d="M16 32 L10 56 L54 56 L48 32 Z"
            fill={outfit.capeColor}
            opacity="0.9"
          />
        )}

        {/* Torso / Clothes */}
        <path
          d="M18 35 C18 30, 46 30, 46 35 L49 56 L15 56 Z"
          fill={outfit.bodyColor}
        />

        {/* Outfit Trim / Chest Emblem */}
        <path
          d="M27 33 L32 45 L37 33"
          fill="none"
          stroke={outfit.trimColor}
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Armor Pauldrons */}
        {outfit.style === 'armor' && (
          <>
            <ellipse cx="18" cy="36" rx="5.5" ry="4" fill={outfit.trimColor} />
            <ellipse cx="46" cy="36" rx="5.5" ry="4" fill={outfit.trimColor} />
          </>
        )}

        {/* Head */}
        <circle cx="32" cy="21" r="10.5" fill="#FDE68A" />

        {/* Hood / Helmet / Hair */}
        {outfit.style === 'hood' ? (
          <path
            d="M19 23 C19 10, 45 10, 45 23 C42 16, 22 16, 19 23 Z"
            fill={outfit.bodyColor}
            stroke={outfit.trimColor}
            strokeWidth="1.5"
          />
        ) : outfit.style === 'armor' ? (
          <path
            d="M20 20 C20 9, 44 9, 44 20 L40 16 L24 16 Z"
            fill={outfit.trimColor}
          />
        ) : (
          <path
            d="M21 19 C21 9, 43 9, 43 19 C39 14, 25 14, 21 19 Z"
            fill="#18181B"
          />
        )}

        {/* Glowing Gamer Eyes / Visor */}
        {outfit.style === 'cyber' ? (
          <rect
            x="23"
            y="18.5"
            width="18"
            height="4.5"
            rx="2"
            fill={outfit.visorColor}
          />
        ) : (
          <>
            <circle cx="28" cy="21.5" r="1.8" fill={outfit.visorColor} />
            <circle cx="36" cy="21.5" r="1.8" fill={outfit.visorColor} />
          </>
        )}
        </svg>
      )}
    </div>
  );
}
