import React, { useState } from 'react';
import { X, Volume2, VolumeX, Sparkles, Trophy } from 'lucide-react';

export default function RankUpOverlay({ fromRank, toRank, onClose }) {
  const [muted, setMuted] = useState(false);

  if (!toRank) return null;

  // Only show the full-screen golden CONGRATULATIONS! when the character actually ranked up
  const isRankUpdated = Boolean(fromRank);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/95 backdrop-blur-2xl p-2 sm:p-5">
      <div
        className={`relative w-full h-full max-w-6xl max-h-[92vh] rounded-[28px] overflow-hidden border-2 bg-black shadow-2xl flex items-center justify-center ${toRank.auraClass}`}
        style={{ borderColor: toRank.auraColor }}
      >
        {/* User's Current Rank Video (no cropping) */}
        <video
          key={toRank.video}
          src={toRank.video || '/ranks/full.mp4'}
          autoPlay
          loop={!isRankUpdated}
          muted={muted}
          playsInline
          preload="auto"
          onEnded={isRankUpdated ? onClose : undefined}
          className="w-full h-full object-contain bg-black"
        />

        {/* Top Bar Controls */}
        <div className="absolute top-4 left-4 right-4 flex items-center justify-between pointer-events-none z-20">
          <div className="pointer-events-auto px-4 py-1.5 rounded-full bg-black/70 backdrop-blur-md border border-[#FFD700]/40 text-white text-xs font-extrabold flex items-center gap-2 shadow-lg">
            <Sparkles className="w-3.5 h-3.5 text-[#FFD700]" />
            <span>
              {isRankUpdated
                ? `RANK ${fromRank.rank} → RANK ${toRank.rank} • ${toRank.auraName} Aura`
                : `RANK ${toRank.rank} • ${toRank.auraName} Aura`}
            </span>
          </div>

          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              className="w-9 h-9 rounded-full bg-black/70 hover:bg-black/90 border border-white/20 text-white flex items-center justify-center cursor-pointer transition"
              title={muted ? 'Unmute' : 'Mute'}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full bg-white/95 text-[#141414] text-xs font-bold hover:bg-[#FFD700] transition flex items-center gap-1 cursor-pointer shadow-lg"
            >
              <span>Close</span>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Full-screen Golden Congratulations — ONLY when character rank is updated */}
        {isRankUpdated && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center text-center px-6 bg-black/35 pointer-events-none">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-black/65 border border-[#FFD700]/60 text-[#FFD700] text-xs font-extrabold uppercase tracking-[0.22em] mb-3 animate-pulse">
              <Trophy className="w-4 h-4" />
              <span>Character Updated</span>
            </div>

            <h2 className="congrats-gold-text text-4xl sm:text-6xl md:text-7xl font-black uppercase tracking-[0.14em] leading-none">
              CONGRATULATIONS!
            </h2>

            <p className="mt-3 text-sm sm:text-base text-white/95 font-semibold drop-shadow-lg">
              Your character evolved to{' '}
              <span className="text-[#FFD700] font-extrabold">Rank {toRank.rank}</span> —{' '}
              <span className="text-white font-bold">{toRank.auraName}</span>
            </p>

            <button
              type="button"
              onClick={onClose}
              className="pointer-events-auto mt-6 px-7 py-3 rounded-full bg-gradient-to-r from-[#FFD700] via-[#FFB300] to-[#FFD700] text-[#141414] text-xs sm:text-sm font-black uppercase tracking-wider shadow-[0_0_28px_rgba(255,215,0,0.75)] hover:scale-105 transition cursor-pointer"
            >
              Claim {toRank.auraName} (Rank {toRank.rank})
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
