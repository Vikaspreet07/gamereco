import React from 'react';
import {
  Gamepad2,
  Play,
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

export default function JourneyHub({ theme = 'light', journeys, onSelectJourney, onOpenAdd, filter, setFilter }) {
  const isNight = theme === 'night';
  const playingCount = journeys.filter((j) => j.status === 'playing').length;
  const playedCount = journeys.filter((j) => j.status === 'played').length;
  const upcomingCount = journeys.filter((j) => j.status === 'upcoming').length;
  const totalHours = journeys.reduce((acc, j) => acc + (Number(j.hoursPlayed) || 0), 0);
  const totalLogs = journeys.reduce((acc, j) => acc + (j.logs?.length || 0), 0);
  const rated = journeys.filter((j) => j.rating > 0);
  const avgRating = rated.length
    ? (rated.reduce((a, j) => a + j.rating, 0) / rated.length).toFixed(1)
    : '—';

  const radialNodes = [
    { label: 'Playing', value: `${playingCount} active`, icon: Play, pos: 'top-2 left-1/2 -translate-x-1/2' },
    { label: 'Played', value: `${playedCount} done`, icon: CheckCircle2, pos: 'top-14 right-4 sm:right-14' },
    { label: 'Upcoming', value: `${upcomingCount} queued`, icon: Clock, pos: 'top-1/2 -translate-y-1/2 right-2 sm:right-6' },
    { label: 'Sessions', value: `${totalLogs} logs`, icon: BookOpen, pos: 'bottom-12 right-4 sm:right-14' },
    { label: 'Avg Score', value: `${avgRating} ★`, icon: Star, pos: 'bottom-2 left-1/2 -translate-x-1/2' },
    { label: 'Completed', value: `${journeys.length ? Math.round((playedCount / journeys.length) * 100) : 0}%`, icon: Trophy, pos: 'bottom-12 left-4 sm:left-14' },
    { label: 'Hours', value: `${totalHours} hrs`, icon: Timer, pos: 'top-1/2 -translate-y-1/2 left-2 sm:left-6' },
    { label: 'Vault', value: `${journeys.length} games`, icon: Gamepad2, pos: 'top-14 left-4 sm:left-14' },
  ];

  const visibleJourneys =
    filter === 'all' ? journeys : journeys.filter((j) => j.status === filter);

  return (
    <div
      className={`w-full h-full overflow-y-auto pt-20 pb-12 px-5 sm:px-10 transition-colors duration-500 ${
        isNight ? 'bg-[#0E0E10] text-white' : 'bg-[#F2F0EC] text-[#141414]'
      }`}
    >
      {/* Radial Hub Section (inspired by frames 00:11 - 00:18 of the video) */}
      <div className="max-w-5xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center mb-12">
          {/* Radial Diagram */}
          <div className="lg:col-span-6 relative h-[320px] sm:h-[360px] flex items-center justify-center">
            {/* Subtle radial connector rings */}
            <div className={`absolute w-52 h-52 sm:w-64 sm:h-64 rounded-full border ${isNight ? 'border-white/15' : 'border-[#D8D3C8]'}`} />
            <div className={`absolute w-32 h-32 rounded-full border border-dashed ${isNight ? 'border-white/15' : 'border-[#D8D3C8]'}`} />

            {/* Center Dark Shield Card */}
            <div className={`relative z-10 w-20 h-20 rounded-3xl shadow-xl overflow-hidden flex items-center justify-center ${isNight ? 'bg-[#0F1C2E] border border-white/15' : 'bg-[#0F1C2E]'}`}>
              <img src="/logo.png" alt="gamereco logo" className="w-14 h-14 object-contain" />
            </div>

            {/* 8 Floating White Cards */}
            {radialNodes.map((node) => {
              const Icon = node.icon;
              return (
                <div
                  key={node.label}
                  className={`absolute ${node.pos} z-10 w-24 sm:w-28 py-2.5 px-2 rounded-2xl shadow-sm border flex flex-col items-center text-center ${
                    isNight ? 'bg-[#17171B] border-white/10 text-white' : 'bg-white border-black/5 text-[#141414]'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 mb-1 ${isNight ? 'text-[#E5A035]' : 'text-[#141414]/70'}`} />
                  <div className="text-[11px] font-bold leading-tight">{node.label}</div>
                  <div className={`text-[10px] font-medium mt-0.5 ${isNight ? 'text-white/55' : 'text-[#141414]/55'}`}>{node.value}</div>
                </div>
              );
            })}
          </div>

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

          <div className="flex items-center gap-1.5 p-1 rounded-full bg-[#E5E1D8]">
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
                className={`px-4 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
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
                  className="group rounded-[24px] bg-white border border-black/8 overflow-hidden shadow-xs hover:shadow-xl transition duration-300 flex flex-col cursor-pointer"
                >
                  <div className="relative h-44 bg-[#141414] overflow-hidden">
                    {game.coverImage || game.heroImage ? (
                      <img
                        src={game.coverImage || game.heroImage}
                        alt={game.title}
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
