import React, { useState } from 'react';
import { X, Volume2, VolumeX, Sparkles } from 'lucide-react';

export default function RankUpOverlay({ fromRank, toRank, onClose }) {
  const [muted, setMuted] = useState(false);

  if (!toRank) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 backdrop-blur-xl p-3 sm:p-6">
      <div
        className={`relative w-full max-w-4xl rounded-[28px] overflow-hidden border-2 bg-black shadow-2xl ${toRank.auraClass}`}
        style={{ borderColor: toRank.auraColor }}
      >
        <video
          src="/ranks/rank-up.mp4"
          autoPlay
          muted={muted}
          playsInline
          onEnded={onClose}
          className="w-full max-h-[80vh] object-contain bg-black"
        />

        {/* Top Bar Controls */}
        <div className="absolute top-4 left-4 right-4 flex items-center justify-between pointer-events-none">
          <div className="pointer-events-auto px-4 py-1.5 rounded-full bg-black/65 backdrop-blur-md border border-white/20 text-white text-xs font-extrabold flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-[#E5A035]" />
            <span>
              RANK UP{fromRank ? `: ${fromRank.rank} → ${toRank.rank}` : ` TO ${toRank.rank}`} •{' '}
              {toRank.auraName} Aura
            </span>
          </div>

          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              className="w-9 h-9 rounded-full bg-black/65 hover:bg-black/85 border border-white/20 text-white flex items-center justify-center cursor-pointer"
              title={muted ? 'Unmute' : 'Mute'}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full bg-white text-[#141414] text-xs font-bold hover:bg-[#E5A035] transition flex items-center gap-1 cursor-pointer"
            >
              <span>Skip</span>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
