import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, SkipForward, X } from 'lucide-react';
import { rankSteps } from '../utils/gamerRank';
import { Shield } from './GameRecoBrand';
import RankCrystals from './RankCrystals';
import useReducedMotion from './useReducedMotion';

export default function RankUpOverlay({ fromRank, toRank, onClose }) {
  const dialog = useRef(null);
  const video = useRef(null);
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(true);
  const [compact, setCompact] = useState(() => {
    const network = globalThis.navigator?.connection;
    return Boolean(network?.saveData || ['slow-2g', '2g', '3g'].includes(network?.effectiveType));
  });
  const [failed, setFailed] = useState(false);
  const steps = rankSteps(fromRank, toRank);
  const promoted = steps.length > 0;
  const still = reduced || failed;
  const tier = still ? toRank : steps[index] || toRank;
  const clip = promoted ? tier.promotion : tier.video;
  const videoUrl = compact ? clip : clip.replace('/aetherion/', '/aetherion/hd/');
  const previous = still ? fromRank : steps[index - 1] || fromRank;
  const hasNext = !still && index + 1 < steps.length;
  const title = promoted
    ? 'Rank ' + previous.rank + ' → ' + tier.rank + ' · ' + tier.label
    : 'Rank ' + tier.rank + ' · ' + tier.auraName;

  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);

  function advance() {
    if (hasNext) setIndex(index + 1);
    else onClose();
  }

  function toggle() {
    const player = video.current;
    if (player.paused) player.play().catch(() => setFailed(true));
    else player.pause();
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="rank-title"
      onCancel={onClose}
      className="m-auto max-h-none max-w-none rounded-3xl bg-[#060914] text-white backdrop:bg-black/85"
    >
      <section
        className="overflow-hidden rounded-3xl border"
        style={{
          width: 'min(94vw, 530px, calc((96dvh - 66px) * 0.80357))',
          borderColor: tier.auraColor,
        }}
      >
        <header className="rank-heading flex items-center gap-1 px-2 h-14">
          <Shield key={tier.rank} neon tier={tier} celebrating={promoted && !still} paused={paused} />
          <h2 id="rank-title" aria-live="polite" className="flex-1 min-w-0 pl-1 truncate text-xs sm:text-sm font-bold">
            {title}
          </h2>
          {!still && (
            <button className="p-2 hover:bg-white/15 rounded-full" type="button" onClick={toggle} aria-label={paused ? 'Play' : 'Pause'}>
              {paused ? <Play size={18} /> : <Pause size={18} />}
            </button>
          )}
          {hasNext && (
            <button className="p-2 hover:bg-white/15 rounded-full" type="button" onClick={advance} aria-label="Next rank">
              <SkipForward size={18} />
            </button>
          )}
          <button type="button" onClick={onClose} aria-label="Close rank animation" className="p-2 bg-white/10 hover:bg-white/20 rounded-full">
            <X size={18} />
          </button>
        </header>
        <div className="relative aspect-[900/1120]">
          {still ? (
            <>
              <img src={tier.poster} alt={title} className="w-full h-full object-contain" />
              {promoted && (
                <p className="absolute bottom-[14%] w-full bg-black/85 py-2 text-center text-[#ffda65] text-sm sm:text-2xl font-black">
                  CONGRATULATIONS
                </p>
              )}
            </>
          ) : (
            <React.Fragment key={videoUrl}>
              <video
                ref={video}
                src={videoUrl}
                poster={(previous || tier).poster}
                className="w-full h-full object-contain"
                aria-label={promoted ? 'Congratulations! ' + title : title}
                muted playsInline autoPlay loop={!promoted}
                onPlaying={() => setPaused(false)}
                onPause={() => setPaused(true)}
                onEnded={promoted ? advance : undefined}
                onError={() => compact ? setFailed(true) : setCompact(true)}
              />
              {promoted && <RankCrystals videoRef={video} />}
            </React.Fragment>
          )}
        </div>
      </section>
    </dialog>
  );
}
