import React, { useState, useMemo } from 'react';
import {
  Search,
  Plus,
  Play,
  CheckCircle2,
  Clock,
  Star,
  ArrowUpRight,
  Library as LibraryIcon,
} from 'lucide-react';

const STATUS_BADGE = {
  playing: { label: 'Playing', bg: 'bg-[#E5A035] text-[#141414]', icon: Play },
  played: { label: 'Played', bg: 'bg-emerald-600 text-white', icon: CheckCircle2 },
  upcoming: { label: 'Upcoming', bg: 'bg-[#141414] text-white', icon: Clock },
};

export default function LibraryView({ theme, journeys, onSelectJourney, onOpenAdd }) {
  const isNight = theme === 'night';
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return journeys.filter((j) => {
      const matchesStatus = statusFilter === 'all' || j.status === statusFilter;
      const matchesQuery =
        !q ||
        j.title?.toLowerCase().includes(q) ||
        j.developer?.toLowerCase().includes(q) ||
        j.genre?.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [journeys, search, statusFilter]);

  return (
    <div
      className={`w-full h-full overflow-y-auto pt-5 pb-20 px-5 sm:px-10 transition-colors duration-500 ${
        isNight ? 'bg-[#0E0E10] text-white' : 'bg-[#F2F0EC] text-[#141414]'
      }`}
    >
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-7">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#E5A035] mb-1.5">
              <LibraryIcon className="w-3.5 h-3.5" />
              <span>Personal Collection</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
              Your Game Library<span className="text-[#E5A035]">.</span>
            </h1>
            <p className={`text-xs sm:text-sm mt-1 ${isNight ? 'text-white/60' : 'text-[#141414]/60'}`}>
              {journeys.length} total games across Playing, Played, and Upcoming.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenAdd}
            className={`self-start md:self-auto px-5 py-3 rounded-full text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
              isNight
                ? 'bg-[#E5A035] text-[#141414] hover:brightness-110'
                : 'bg-[#141414] text-white hover:bg-[#262626]'
            }`}
          >
            <Plus className="w-4 h-4" />
            <span>Add Game to Library</span>
          </button>
        </div>

        {/* Search & Filter Controls */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 mb-7">
          <div className="relative flex-1 max-w-md">
            <Search
              className={`w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 ${
                isNight ? 'text-white/45' : 'text-[#141414]/45'
              }`}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter your library by title, studio, or genre..."
              className={`w-full pl-11 pr-4 py-2.5 rounded-full text-xs sm:text-sm border focus:outline-none focus:ring-2 focus:ring-[#E5A035] ${
                isNight
                  ? 'bg-white/8 border-white/12 text-white placeholder:text-white/40'
                  : 'bg-white border-black/10 text-[#141414] placeholder:text-[#141414]/45'
              }`}
            />
          </div>

          <div
            className={`flex items-center gap-1 p-1 rounded-full ${
              isNight ? 'bg-white/8' : 'bg-[#E5E1D8]'
            }`}
          >
            {[
              { id: 'all', label: 'All' },
              { id: 'playing', label: 'Playing' },
              { id: 'played', label: 'Played' },
              { id: 'upcoming', label: 'Upcoming' },
            ].map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                    active
                      ? isNight
                        ? 'bg-[#E5A035] text-[#141414]'
                        : 'bg-white text-[#141414] shadow-xs'
                      : isNight
                      ? 'text-white/70 hover:text-white'
                      : 'text-[#141414]/65 hover:text-[#141414]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Library Grid */}
        {filtered.length === 0 ? (
          <div
            className={`rounded-3xl border p-12 text-center ${
              isNight ? 'bg-white/5 border-white/10' : 'bg-white border-black/8'
            }`}
          >
            <p className={`text-sm mb-4 ${isNight ? 'text-white/60' : 'text-[#141414]/60'}`}>
              No games match your filter.
            </p>
            <button
              type="button"
              onClick={onOpenAdd}
              className="px-5 py-2.5 rounded-full bg-[#E5A035] text-[#141414] text-xs font-bold cursor-pointer"
            >
              + Search &amp; Add a Game
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((game) => {
              const badge = STATUS_BADGE[game.status] || STATUS_BADGE.upcoming;
              const Icon = badge.icon;
              return (
                <div
                  key={game.id}
                  onClick={() => onSelectJourney(game)}
                  className={`group rounded-[24px] border overflow-hidden transition duration-300 flex flex-col cursor-pointer ${
                    isNight
                      ? 'bg-[#17171B] border-white/10 hover:border-[#E5A035]/60'
                      : 'bg-white border-black/8 shadow-xs hover:shadow-xl'
                  }`}
                >
                  <div className="relative h-44 cover-placeholder overflow-hidden">
                    {(game.coverImage || game.heroImage) && (
                      <img
                        src={game.coverImage || game.heroImage}
                        alt={game.title}
                        loading="lazy"
                        onError={(e) => { e.currentTarget.hidden = true; }}
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
                    <span
                      className={`absolute top-3 left-3 px-3 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1 ${badge.bg}`}
                    >
                      <Icon className="w-3 h-3" />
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
                        {[game.developer, game.genre].filter(Boolean).join(' · ') || game.platform}
                      </div>
                    </div>
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between">
                    <p
                      className={`text-xs line-clamp-2 leading-relaxed ${
                        isNight ? 'text-white/65' : 'text-[#141414]/65'
                      }`}
                    >
                      {game.description || 'No description added.'}
                    </p>

                    <div
                      className={`mt-4 pt-3 border-t flex items-center justify-between text-xs ${
                        isNight ? 'border-white/10' : 'border-black/6'
                      }`}
                    >
                      <span className="font-bold">
                        {game.hoursPlayed > 0
                          ? `${game.hoursPlayed} hrs`
                          : game.releaseDate || 'Planned'}
                      </span>
                      <span
                        className={`flex items-center gap-1 font-medium ${
                          isNight ? 'text-white/60' : 'text-[#141414]/60'
                        }`}
                      >
                        {game.rating > 0 ? (
                          <>
                            <Star className="w-3.5 h-3.5 fill-[#E5A035] text-[#E5A035]" />
                            {game.rating}/5
                          </>
                        ) : game.status === 'playing' ? (
                          `${game.progress}% complete`
                        ) : (
                          `${game.logs?.length || 0} logs`
                        )}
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
