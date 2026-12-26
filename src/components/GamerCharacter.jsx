import React, { useState } from 'react';
import useReducedMotion from './useReducedMotion';

export default function GamerCharacter({ rank, size = 'sm', animate = true }) {
  const reduced = useReducedMotion();
  const [failed, setFailed] = useState(null);
  const large = size === 'lg';
  return (
    <div
      className={'relative overflow-hidden shrink-0 bg-[#060914] border-2 ' + (
        large ? 'w-20 h-25 sm:w-24 sm:h-30 rounded-2xl ' + rank.auraClass : 'w-8 h-8 rounded-full'
      )}
      style={{ borderColor: rank.auraColor }}
    >
      {large && animate && !reduced && failed !== rank.video ? (
        <video
          key={rank.video} src={rank.video} poster={rank.poster}
          onError={() => setFailed(rank.video)}
          autoPlay loop muted playsInline aria-label={rank.auraName + ' aura'}
          className="w-full h-full object-contain"
        />
      ) : (
        <img
          src={rank.poster} alt={rank.auraName + ' aura'}
          className={large ? 'w-full h-full object-contain' : 'w-full h-full object-cover scale-[2.6] origin-[50%_21%]'}
        />
      )}
    </div>
  );
}
