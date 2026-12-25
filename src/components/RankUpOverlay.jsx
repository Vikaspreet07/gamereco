import React, { useState } from 'react';
import { X, Volume2, VolumeX, Sparkles, Trophy } from 'lucide-react';

export default function RankUpOverlay({ fromRank, toRank, onClose }) {
  const [muted, setMuted] = useState(false);

  if (!toRank) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/92 backdrop-blur-2xl p-3 sm:p-6">
      <div
        className={`relative w-full max-w-5xl rounded-[30px] overflow-hidden border-2 bg-black shadow-2xl ${toRank.auraClass}`}
        style={{ borderColor: toRank.auraColor }}
      >
        {/* High-clarity Rank-Up Video */}
        <video
          src="/ranks/rank-up.mp4"
          autoPlay
          muted={muted}
          playsInline
          preload="auto"
          onEnded={onClose}
          className="w-full aspect-video max-h-[82vh] object-cover bg-black"
        />

        {/* Top & Bottom Scrims for crisp text readability */}
        <div className="absolute inset-0 pointer-events-none bg-gradient-to-t from-black/90 via-transparent to-black/55" />

        {/* Top Bar Controls */}
        <div className="absolute top-4 left-4 right-4 flex items-center justify-between pointer-events-none">
          <div className="pointer-events-auto px-4 py-1.5 rounded-full bg-black/70 backdrop-blur-md border border-[#FFD700]/40 text-white text-xs font-extrabold flex items-center gap-2 shadow-lg">
            <Sparkles className="w-3.5 h-3.5 text-[#FFD700]" />
            <span>
              {fromRank ? `RANK ${fromRank.rank} → RANK ${toRank.rank}` : `RANK ${toRank.rank}`} •{' '}
              {toRank.auraName} Aura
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
              <span>Skip</span>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Bottom Animated Golden Congratulations Banner */}
        <div className="absolute bottom-5 left-5 right-5 flex flex-col items-center text-center pointer-events-none">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#FFD700]/15 border border-[#FFD700]/50 text-[#FFD700] text-[11px] font-extrabold uppercase tracking-[0.2em] mb-2 animate-pulse">
            <Trophy className="w-3.5 h-3.5" />
            <span>Rank Up Unlocked</span>
          </div>

          <h2 className="congrats-gold-text text-3xl sm:text-5xl font-black uppercase tracking-[0.12em] leading-none">
            CONGRATULATIONS!
          </h2>

          <p className="mt-2 text-xs sm:text-sm text-white/90 font-semibold drop-shadow">
            You ascended to <span className="text-[#FFD700] font-extrabold">Rank {toRank.rank}</span> —{' '}
            <span className="text-white font-bold">{toRank.auraName}</span> ({toRank.gameTitle})
          </p>

          <button
            type="button"
            onClick={onClose}
            className="pointer-events-auto mt-4 px-6 py-2.5 rounded-full bg-gradient-to-r from-[#FFD700] via-[#FFB300] to-[#FFD700] text-[#141414] text-xs font-black uppercase tracking-wider shadow-[0_0_24px_rgba(255,215,0,0.65)] hover:scale-105 transition cursor-pointer"
          >
            Claim Rank {toRank.rank}
          </button>
        </div>
      </div>
    </div>
  );
}
