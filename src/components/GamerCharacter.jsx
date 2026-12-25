import React from 'react';
import { RANK_TIERS } from '../utils/gamerRank';

export const CHARACTER_OUTFITS = RANK_TIERS.map((tier, idx) => ({
  id: `rank-${tier.rank.toLowerCase()}`,
  name: tier.auraName,
  minRankIdx: idx,
  minRank: tier.rank,
  video: tier.video,
  photo: tier.photo,
  auraColor: tier.auraColor,
  auraClass: tier.auraClass,
}));

export default function GamerCharacter({
  outfitId,
  rank,
  size = 'sm', // 'sm' | 'md' | 'lg'
  className = '',
}) {
  const matchedOutfit = outfitId
    ? CHARACTER_OUTFITS.find((o) => o.id === outfitId)
    : null;
  const activeVideo = matchedOutfit?.video || rank?.video || RANK_TIERS[0].video;
  const auraClass = rank?.auraClass || 'aura-f';
  const auraColor = rank?.auraColor || '#808080';

  const sizeMap = {
    sm: 'w-8 h-8 rounded-full',
    md: 'w-16 h-20 rounded-2xl',
    lg: 'w-24 h-32 rounded-2xl',
  };

  const useFullAura = size === 'lg';

  return (
    <div
      className={`relative overflow-hidden flex items-center justify-center shrink-0 bg-[#0B0E14] border-2 ${
        useFullAura ? auraClass : ''
      } ${sizeMap[size] || sizeMap.sm} ${className}`}
      style={{
        borderColor: auraColor,
        boxShadow: useFullAura
          ? undefined
          : `0 0 8px 1px ${auraColor}77, inset 0 0 10px ${auraColor}66`,
      }}
    >
      <video
        key={activeVideo}
        src={activeVideo}
        autoPlay
        loop
        muted
        playsInline
        className="relative z-10 w-full h-full object-contain"
      />
    </div>
  );
}
