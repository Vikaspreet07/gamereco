import React from 'react';
import { X, Flame, Trophy, Timer, Gamepad2, Lock, CheckCircle2, Shirt, Play } from 'lucide-react';
import { RANK_TIERS, computeGamerRank, isDifficultGame } from '../utils/gamerRank';
import GamerCharacter, { CHARACTER_OUTFITS } from './GamerCharacter';

export default function ProfileModal({
  theme = 'light',
  user,
  journeys,
  outfitId,
  onChangeOutfit,
  characterName,
  onChangeCharacterName,
  onPreviewRankUp,
  onClose,
}) {
  const isNight = theme === 'night';
  const rankInfo = computeGamerRank(journeys);
  const { current, next, score, difficultCount, completedCount, totalHours, progressPct, currentIdx } =
    rankInfo;
  const difficultGames = journeys.filter(isDifficultGame);
  const displayCharacterName = characterName?.trim() || current.auraName;
  const equippedOutfit = CHARACTER_OUTFITS.find((o) => o.id === outfitId);
  const bannerVideo = equippedOutfit?.video || current.video;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-md p-3 sm:p-6">
      <div
        className={`relative w-full max-w-3xl max-h-[90vh] flex flex-col rounded-[28px] border shadow-2xl overflow-hidden ${current.auraClass} ${
          isNight
            ? 'bg-[#17171B] border-white/15 text-white'
            : 'bg-[#F2F0EC] border-white/80 text-[#141414]'
        }`}
      >
        {/* Top Hero Banner with Full-Body Rank Character Animation Video */}
        <div className="relative h-64 sm:h-72 bg-[#0B0E14] shrink-0 overflow-hidden">
          {bannerVideo ? (
            <video
              key={bannerVideo}
              src={bannerVideo}
              autoPlay
              loop
              muted
              playsInline
              poster={current.photo}
              className="w-full h-full object-contain bg-[#0B0E14]"
            />
          ) : (
            <img
              src={current.photo}
              alt={current.gameTitle}
              className="w-full h-full object-contain bg-[#0B0E14]"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-black/25 pointer-events-none" />

          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 w-9 h-9 rounded-full bg-black/50 hover:bg-black/75 text-white flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="absolute bottom-5 left-6 right-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4 text-white">
            <div className="flex items-center gap-4">
              <div className="relative">
                <GamerCharacter outfitId={outfitId} rank={current} size="lg" />
                <span
                  className={`absolute -bottom-1 -right-1 px-2.5 py-0.5 rounded-full text-xs font-black shadow-md ${current.badgeClass}`}
                >
                  {current.rank}
                </span>
              </div>

              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#E5A035]">
                  Rank {current.rank} • {current.auraName}
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-none mt-1">
                  {displayCharacterName}
                </h2>
                <p className="text-xs text-white/75 mt-1">
                  Player: <b>{user.name}</b> • Character: <b>{current.auraName}</b> • Emblem:{' '}
                  <b>{current.gameTitle}</b>
                </p>
              </div>
            </div>

            <div className="text-left sm:text-right flex flex-col sm:items-end gap-1.5">
              <div className="text-2xl font-black text-[#E5A035] leading-none">{score} PTS</div>
              <div className="text-[11px] text-white/70">
                {next ? `${next.minScore - score} pts to Rank ${next.rank}` : 'MAX DEVIL RANK'}
              </div>
              {onPreviewRankUp && (
                <button
                  type="button"
                  onClick={onPreviewRankUp}
                  className="px-3 py-1 rounded-full bg-white/15 hover:bg-[#E5A035] hover:text-[#141414] text-white text-[11px] font-bold flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Play className="w-3 h-3 fill-current" />
                  <span>Play Rank-Up Animation</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Progress to Next Rank */}
          <div
            className={`p-4 rounded-2xl border ${
              isNight ? 'bg-white/5 border-white/10' : 'bg-white border-black/8'
            }`}
          >
            <div className="flex items-center justify-between text-xs font-bold mb-2">
              <span>Rank Progress ({current.rank} → {next ? next.rank : 'SSS MAX'})</span>
              <span className="text-[#E5A035]">{progressPct}%</span>
            </div>
            <div className={`h-2.5 rounded-full overflow-hidden ${isNight ? 'bg-white/10' : 'bg-black/8'}`}>
              <div
                className="h-full bg-[#E5A035] transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <p className={`text-[11px] mt-2 ${isNight ? 'text-white/60' : 'text-[#141414]/60'}`}>
              {current.description}
            </p>
          </div>

          {/* 4 Telemetry Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Total Games', value: journeys.length, icon: Gamepad2 },
              { label: 'Completed', value: completedCount, icon: Trophy },
              { label: 'Difficult Games', value: difficultCount, icon: Flame },
              { label: 'Hours Played', value: `${totalHours}h`, icon: Timer },
            ].map((stat) => {
              const Icon = stat.icon;
              return (
                <div
                  key={stat.label}
                  className={`p-3.5 rounded-2xl border ${
                    isNight ? 'bg-white/5 border-white/10' : 'bg-white border-black/8'
                  }`}
                >
                  <Icon className="w-4 h-4 text-[#E5A035] mb-1.5" />
                  <div className="text-xl font-extrabold leading-none">{stat.value}</div>
                  <div
                    className={`text-[11px] mt-1 font-medium ${
                      isNight ? 'text-white/55' : 'text-[#141414]/60'
                    }`}
                  >
                    {stat.label}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Difficult Games Played */}
          {difficultGames.length > 0 && (
            <div
              className={`p-4 rounded-2xl border ${
                isNight ? 'bg-white/5 border-white/10' : 'bg-white border-black/8'
              }`}
            >
              <div className="text-xs font-extrabold uppercase tracking-wider text-[#E5A035] mb-2">
                Hardcore / Difficult Games Boosting Your Rank
              </div>
              <div className="flex flex-wrap gap-2">
                {difficultGames.map((g) => (
                  <span
                    key={g.id}
                    className={`px-3 py-1 rounded-full text-xs font-semibold border ${
                      isNight ? 'bg-white/8 border-white/15' : 'bg-[#F2F0EC] border-black/8'
                    }`}
                  >
                    {g.title} ({g.status})
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Character Name & Animated Video Selection */}
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
              <div className="text-xs font-extrabold uppercase tracking-wider opacity-60 flex items-center gap-1.5">
                <Shirt className="w-3.5 h-3.5 text-[#E5A035]" />
                <span>Animated Rank Characters (Select Character)</span>
              </div>
              <input
                type="text"
                maxLength={24}
                value={characterName}
                onChange={(e) => onChangeCharacterName(e.target.value)}
                placeholder={`Character name (default: ${current.auraName})`}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border focus:outline-none focus:ring-2 focus:ring-[#E5A035] sm:w-64 ${
                  isNight
                    ? 'bg-white/8 border-white/15 text-white placeholder:text-white/40'
                    : 'bg-white border-black/10 text-[#141414]'
                }`}
              />
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
              {CHARACTER_OUTFITS.map((item) => {
                const unlocked = item.minRankIdx <= currentIdx;
                const equipped = (outfitId || `rank-${current.rank.toLowerCase()}`) === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => unlocked && onChangeOutfit(item.id)}
                    className={`p-2.5 rounded-2xl border text-center flex flex-col items-center gap-2 transition ${
                      equipped
                        ? 'border-[#E5A035] ring-2 ring-[#E5A035]/40 bg-[#E5A035]/10 cursor-pointer'
                        : unlocked
                        ? isNight
                          ? 'border-white/15 bg-white/5 hover:border-white/35 cursor-pointer'
                          : 'border-black/10 bg-white hover:border-black/30 cursor-pointer'
                        : isNight
                        ? 'border-white/8 bg-white/3 opacity-45 cursor-not-allowed'
                        : 'border-black/5 bg-white/50 opacity-50 cursor-not-allowed'
                    }`}
                  >
                    <GamerCharacter outfitId={item.id} rank={current} size="md" />
                    <div>
                      <div className="text-[11px] font-bold leading-tight">{item.name}</div>
                      <div className="text-[10px] font-semibold text-[#E5A035] mt-0.5">
                        {equipped ? 'Equipped' : unlocked ? 'Equip' : `Rank ${item.minRank}`}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Full Rank Evolution Ladder (F -> SSS) */}
          <div>
            <div className="text-xs font-extrabold uppercase tracking-wider opacity-60 mb-3">
              Rank Photo &amp; Aura Evolution (F → E → D → C → B → A → S → SS → SSS)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {RANK_TIERS.map((tier, idx) => {
                const unlocked = idx <= currentIdx;
                const isCurrent = idx === currentIdx;
                return (
                  <div
                    key={tier.rank}
                    className={`rounded-2xl border overflow-hidden transition ${
                      isCurrent
                        ? 'border-[#E5A035] ring-2 ring-[#E5A035]/40'
                        : unlocked
                        ? isNight
                          ? 'border-white/15 bg-white/5'
                          : 'border-black/10 bg-white'
                        : isNight
                        ? 'border-white/8 bg-white/3 opacity-50'
                        : 'border-black/5 bg-white/50 opacity-55'
                    }`}
                  >
                    <div className="relative h-32 bg-[#0B0E14]">
                      {unlocked && tier.video ? (
                        <video
                          src={tier.video}
                          autoPlay
                          loop
                          muted
                          playsInline
                          poster={tier.photo}
                          className="w-full h-full object-contain bg-[#0B0E14]"
                        />
                      ) : (
                        <img
                          src={tier.photo}
                          alt={tier.gameTitle}
                          className={`w-full h-full object-cover ${unlocked ? '' : 'grayscale'}`}
                        />
                      )}
                      <span
                        className={`absolute top-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-black ${tier.badgeClass}`}
                      >
                        {tier.rank}
                      </span>
                      <span className="absolute top-2 right-2">
                        {unlocked ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <Lock className="w-3.5 h-3.5 text-white/75" />
                        )}
                      </span>
                    </div>
                    <div className="p-2.5">
                      <div className="text-xs font-extrabold leading-tight">
                        {tier.rank} — {tier.auraName || tier.label}
                      </div>
                      <div className="text-[10px] opacity-65 truncate mt-0.5">{tier.gameTitle}</div>
                      <div className="text-[10px] font-bold text-[#E5A035] mt-1">
                        {tier.minScore}+ pts
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
