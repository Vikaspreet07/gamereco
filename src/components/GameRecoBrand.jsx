import React from 'react';

// Keep the mark scalable at favicon, navigation and celebration sizes.
export function Shield({ neon = false, tier, celebrating = false, paused = false }) {
  return (
    <img alt="" aria-hidden="true" width="40" height="45" draggable={false}
      src={neon ? '/gamereco.svg#neon' : '/gamereco.svg'}
      className={'gr-shield' + (neon ? ' is-neon' : '') + (tier ? ' is-ranked' : '') + (celebrating ? ' is-promoted' : '')}
      style={tier ? {
        '--gr-aura': tier.auraColor, '--gr-flare': tier.auraSecondary,
        animationPlayState: paused ? 'paused' : 'running',
      } : undefined}
    />
  );
}

export function GameRecoBrand({ neon = false, tier }) {
  return (
    <span className={'gr-brand' + (neon ? ' is-neon' : '')}>
      <Shield neon={neon} tier={tier} />
      <span className="gr-wordmark" role="img" aria-label="GameReco"/>
    </span>
  );
}
