import React, { useState } from 'react';
import { GameRecoBrand } from './GameRecoBrand';
import useReducedMotion from './useReducedMotion';
import {
  Gamepad2,
  Play,
  Pause,
  CheckCircle2,
  Clock,
  Timer,
  Star,
  BookOpen,
  Trophy,
  Plus,
  ArrowUpRight,
} from 'lucide-react';

const STATUS_BADGE = {
  playing: { label: 'Playing', bg: 'bg-[#E5A035] text-[#141414]' },
  played: { label: 'Played', bg: 'bg-emerald-600 text-white' },
  upcoming: { label: 'Upcoming', bg: 'bg-[#141414] text-white' },
};

export default function JourneyHub({ theme = 'light', tier, journeys, onSelectJourney, onOpenAdd, filter, setFilter }) {
  const isNight = theme === 'night';
  const reduced = useReducedMotion();
  const [paused, setPaused] = useState(false);
  const playingCount = journeys.filter((j) => j.status === 'playing').length;
  const playedCount = journeys.filter((j) => j.status === 'played').length;
  const upcomingCount = journeys.filter((j) => j.status === 'upcoming').length;
  const totalHours = Number(journeys.reduce((acc, j) => acc + (Number(j.hoursPlayed) || 0), 0).toFixed(2));
  const totalLogs = journeys.reduce((acc, j) => acc + (j.logs?.length || 0), 0);
  const rated = journeys.filter((j) => j.rating > 0);
  const avgRating = rated.length
    ? (rated.reduce((a, j) => a + Number(j.rating), 0) / rated.length).toFixed(1)
    : '—';

  const radialNodes = [
    { label: 'Playing', value: `${playingCount} active`, icon: Play },
    { label: 'Played', value: `${playedCount} done`, icon: CheckCircle2 },
    { label: 'Upcoming', value: `${upcomingCount} queued`, icon: Clock },
    { label: 'Sessions', value: `${totalLogs} logs`, icon: BookOpen },
    { label: 'Avg Score', value: `${avgRating} ★`, icon: Star },
    { label: 'Completed', value: `${journeys.length ? Math.round((playedCount / journeys.length) * 100) : 0}%`, icon: Trophy },
    { label: 'Hours', value: `${totalHours} hrs`, icon: Timer },
    { label: 'Vault', value: `${journeys.length} games`, icon: Gamepad2 },
  ];

  const visibleJourneys =
    filter === 'all' ? journeys : journeys.filter((j) => j.status === filter);

  return (
    <div
      className={`w-full h-full overflow-y-auto pt-4 pb-20 px-3 sm:px-10 transition-colors duration-500 ${
        isNight ? 'bg-[#0E0E10] text-white' : 'bg-[#F2F0EC] text-[#141414]'
      }`}
    >
      {/* Radial Hub Section (inspired by frames 00:11 - 00:18 of the video) */}
      <div className="max-w-6xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-center mb-10">
          <section aria-label="Journey statistics" className="lg:col-span-6">
            <div className={'hub-orbit' + (isNight ? ' hub-night' : '') + (paused || reduced ? ' is-paused' : '')}>
              <div className="hub-track" aria-hidden="true" />
              <dl className="hub-wheel">
                {radialNodes.map(({label, value, icon: Icon}, i) => {
                  const angle = (i / radialNodes.length) * Math.PI * 2;
                  return (
                    <div key={label} className="hub-stat" style={{
                      left: (50 + 37 * Math.sin(angle)) + '%',
                      top: (50 - 37 * Math.cos(angle)) + '%',
                    }}>
                      <dt><Icon aria-hidden="true" />{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  );
                })}
              </dl>
              <button type="button" className="hub-core" disabled={reduced}
                aria-label={reduced ? 'Gamereco' : paused ? 'Resume orbit' : 'Pause orbit'}
                title={reduced ? 'Gamereco' : paused ? 'Resume orbit' : 'Pause orbit'}
                onClick={() => setPaused(!paused)}>
                <GameRecoBrand neon={isNight} tier={isNight ? tier : null} />
                {!reduced && <i>{paused ? <Play /> : <Pause />}</i>}
              </button>
            </div>
          </section>

          {/* Summary Typography Block (inspired by frame 00:17) */}
          <div className="lg:col-span-6 text-center lg:text-left">
            <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full border text-xs font-semibold mb-4 ${isNight ? 'bg-white/8 border-white/15 text-white/80' : 'bg-white border-black/8 text-[#141414]/75'}`}>
              <span>All your journeys, one vault</span>
            </div>

            <div className="text-5xl sm:text-7xl font-extrabold tracking-tight leading-none">
              {totalHours}
              <span className={`text-xl sm:text-2xl font-semibold ml-2 ${isNight ? 'text-white/50' : 'text-[#141414]/50'}`}>hrs</span>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-center lg:justify-start gap-2.5">
              <span className="px-3.5 py-1.5 rounded-full bg-[#E5A035] text-[#141414] text-xs font-bold">
                {playingCount} Playing Now
              </span>
              <span className={`text-xs font-medium ${isNight ? 'text-white/60' : 'text-[#141414]/65'}`}>
                {playedCount} completed · {upcomingCount} upcoming
              </span>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center lg:justify-start gap-3">
              <button
                type="button"
                onClick={onOpenAdd}
                className="px-6 py-3 rounded-full bg-[#141414] hover:bg-[#262626] text-white text-xs font-semibold flex items-center gap-2 transition cursor-pointer"
              >
                <Plus className="w-4 h-4 text-[#E5A035]" />
                <span>Add New Game Journey</span>
              </button>
            </div>
          </div>
        </div>

        {/* Filter Bar + Collection Grid */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <h3 className="text-xl font-extrabold tracking-tight">
            Your Game Library<span className="text-[#E5A035]">.</span>
          </h3>

          <div className="flex items-center gap-0.5 sm:gap-1.5 p-1 rounded-full bg-[#E5E1D8]">
            {[
              { id: 'all', label: 'All' },
              { id: 'playing', label: 'Playing' },
              { id: 'played', label: 'Played' },
              { id: 'upcoming', label: 'Upcoming' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-2 sm:px-4 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold transition cursor-pointer ${
                  filter === tab.id
                    ? 'bg-white text-[#141414] shadow-xs'
                    : 'text-[#141414]/65 hover:text-[#141414]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {visibleJourneys.length === 0 ? (
          <div className="rounded-3xl bg-white border border-black/8 p-12 text-center">
            <p className="text-sm text-[#141414]/60 mb-4">No games in this category yet.</p>
            <button
              type="button"
              onClick={onOpenAdd}
              className="px-5 py-2.5 rounded-full bg-[#141414] text-white text-xs font-semibold cursor-pointer"
            >
              + Search &amp; Add a Game
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {visibleJourneys.map((game) => {
              const badge = STATUS_BADGE[game.status] || STATUS_BADGE.upcoming;
              return (
                <div
                  key={game.id}
                  onClick={() => onSelectJourney(game)}
                  className="group rounded-[24px] text-[#141414] bg-white border border-black/8 overflow-hidden shadow-xs hover:shadow-xl transition duration-300 flex flex-col cursor-pointer"
                >
                  <div className="relative h-44 cover-placeholder overflow-hidden">
                    {game.coverImage || game.heroImage ? (
                      <img
                        src={game.coverImage || game.heroImage}
                        alt={game.title}
                        loading="lazy"
                        onError={(e) => { e.currentTarget.hidden = true; }}
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                      />
                    ) : null}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                    <span
                      className={`absolute top-3 left-3 px-3 py-1 rounded-full text-[11px] font-bold ${badge.bg}`}
                    >
                      {badge.label}
                    </span>
                    <span className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/15 backdrop-blur-md text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition">
                      <ArrowUpRight className="w-4 h-4" />
                    </span>
                    <div className="absolute bottom-3 left-4 right-4 text-white">
                      <div className="text-base font-extrabold leading-tight line-clamp-1">
                        {game.title}
                      </div>
                      <div className="text-[11px] text-white/75 mt-0.5">
                        {game.developer || game.platform}
                      </div>
                    </div>
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between">
                    <p className="text-xs text-[#141414]/65 line-clamp-2 leading-relaxed">
                      {game.description || 'No description added.'}
                    </p>

                    <div className="mt-4 pt-3 border-t border-black/6 flex items-center justify-between text-xs">
                      <span className="font-bold text-[#141414]">
                        {game.hoursPlayed > 0 ? `${game.hoursPlayed} hrs` : game.releaseDate || 'Planned'}
                      </span>
                      <span className="text-[#141414]/55 font-medium">
                        {game.status === 'playing'
                          ? `${game.progress}% complete`
                          : game.rating > 0
                          ? `${game.rating}/5 ★`
                          : `${game.logs?.length || 0} logs`}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
