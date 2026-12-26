import React, { useState, useEffect } from 'react';
import {
  Play,
  ArrowRight,
  Compass,
  Library,
  Sparkles,
  Timer,
  Trophy,
  Flame,
  Plus,
  Watch,
} from 'lucide-react';

export default function WelcomeView({
  theme,
  journeys,
  user,
  onEnterJourneys,
  onOpenLibrary,
  onOpenAdd,
  onSelectJourney,
}) {
  const isNight = theme === 'night';
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const playingGames = journeys.filter((j) => j.status === 'playing');
  const playedGames = journeys.filter((j) => j.status === 'played');
  const upcomingGames = journeys.filter((j) => j.status === 'upcoming');
  const totalHours = journeys.reduce((sum, j) => sum + (Number(j.hoursPlayed) || 0), 0);
  const featured = playingGames[0] || journeys[0] || null;

  const formattedTime = now.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  return (
    <div
      className={`relative w-full h-full overflow-y-auto transition-colors duration-500 ${
        isNight ? 'bg-[#0E0E10] text-white' : 'bg-[#F2F0EC] text-[#141414]'
      }`}
    >
      {/* Subtle atmospheric background glow from featured game */}
      {featured?.heroImage && (
        <div
          className={`absolute inset-0 bg-cover bg-center pointer-events-none transition-opacity duration-700 ${
            isNight ? 'opacity-20' : 'opacity-10'
          }`}
          style={{ backgroundImage: `url(${featured.heroImage})` }}
        />
      )}
      <div
        className={`absolute inset-0 pointer-events-none ${
          isNight
            ? 'bg-gradient-to-b from-[#0E0E10]/70 via-[#0E0E10]/85 to-[#0E0E10]'
            : 'bg-gradient-to-b from-[#F2F0EC]/75 via-[#F2F0EC]/85 to-[#F2F0EC]'
        }`}
      />

      <div className="relative z-10 max-w-6xl mx-auto px-5 sm:px-10 pt-5 pb-20 min-h-full flex flex-col justify-between gap-10">
        {/* Hero Welcome Section */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left: Gamer Copy & CTAs */}
          <div className="lg:col-span-7 space-y-5">
            <div
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold border ${
                isNight
                  ? 'bg-white/8 border-white/15 text-white/90'
                  : 'bg-white border-black/10 text-[#141414]/80 shadow-xs'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-[#E5A035]" />
              <span>
                {user ? `Welcome back, ${user.name}` : 'For Gamers Who Live Every Story'}
              </span>
            </div>

            <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight leading-[1.03]">
              Every world you conquer
              <br />
              deserves a legend<span className="text-[#E5A035]">.</span>
            </h1>

            <p
              className={`text-sm sm:text-base max-w-xl leading-relaxed ${
                isNight ? 'text-white/70' : 'text-[#141414]/70'
              }`}
            >
              Built for true gamers—chronicle the titles you&apos;ve mastered, track the realms
              you&apos;re exploring tonight, and line up the upcoming releases waiting on your
              horizon.
            </p>

            {/* Primary Action Pills */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onEnterJourneys}
                className={`px-6 py-3.5 rounded-full text-xs sm:text-sm font-bold flex items-center gap-2 transition cursor-pointer shadow-lg ${
                  isNight
                    ? 'bg-[#E5A035] text-[#141414] hover:brightness-110'
                    : 'bg-[#141414] text-white hover:bg-[#262626]'
                }`}
              >
                <Compass className="w-4 h-4" />
                <span>Explore Journeys</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onOpenLibrary}
                className={`px-5 py-3.5 rounded-full text-xs sm:text-sm font-semibold flex items-center gap-2 border transition cursor-pointer ${
                  isNight
                    ? 'bg-white/10 border-white/15 text-white hover:bg-white/15'
                    : 'bg-white border-black/10 text-[#141414] hover:bg-black/5'
                }`}
              >
                <Library className="w-4 h-4 text-[#E5A035]" />
                <span>Open Library</span>
              </button>

              <button
                type="button"
                onClick={onOpenAdd}
                className={`px-5 py-3.5 rounded-full text-xs sm:text-sm font-semibold flex items-center gap-2 border transition cursor-pointer ${
                  isNight
                    ? 'bg-transparent border-white/20 text-white/85 hover:text-white hover:border-white/40'
                    : 'bg-transparent border-black/15 text-[#141414]/80 hover:text-[#141414] hover:border-black/30'
                }`}
              >
                <Plus className="w-4 h-4 text-[#E5A035]" />
                <span>Add Game</span>
              </button>
            </div>
          </div>

          {/* Right: GAMER WATCH — Centerpiece Widget */}
          <div className="lg:col-span-5">
            <div
              className={`relative rounded-[28px] p-5 sm:p-6 border shadow-2xl overflow-hidden transition-colors ${
                isNight
                  ? 'bg-[#17171B]/95 border-white/15 text-white'
                  : 'bg-white/95 border-black/10 text-[#141414]'
              }`}
            >
              {/* Gamer Watch Header */}
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-[#E5A035] text-[#141414] flex items-center justify-center shadow-sm">
                    <Watch className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-extrabold uppercase tracking-wider">
                      Gamer Watch
                    </div>
                    <div
                      className={`text-[11px] ${
                        isNight ? 'text-white/55' : 'text-[#141414]/55'
                      }`}
                    >
                      Live Pulse &amp; Active Quest
                    </div>
                  </div>
                </div>

                <div
                  className={`px-3 py-1 rounded-full text-xs font-mono font-bold flex items-center gap-1.5 ${
                    isNight ? 'bg-white/10 text-[#E5A035]' : 'bg-[#F2F0EC] text-[#141414]'
                  }`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span>{formattedTime}</span>
                </div>
              </div>

              {/* Active Game Spotlight inside Gamer Watch */}
              {featured ? (
                <div
                  onClick={() => onSelectJourney(featured)}
                  className="group relative h-44 rounded-2xl overflow-hidden cover-placeholder cursor-pointer mb-4"
                >
                  <img
                    key={featured.id}
                    src={featured.heroImage || featured.coverImage || undefined}
                    alt={featured.title}
                    onError={(e) => {
                      if (featured.coverImage && e.currentTarget.getAttribute('src') !== featured.coverImage) {
                        e.currentTarget.src = featured.coverImage;
                      } else {
                        e.currentTarget.hidden = true;
                      }
                    }}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-transparent" />
                  <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#E5A035] text-[#141414] text-[10px] font-extrabold flex items-center gap-1">
                    <Play className="w-3 h-3 fill-current" />
                    <span>{featured.status === 'playing' ? 'ON WATCH NOW' : 'FEATURED'}</span>
                  </div>
                  <div className="absolute bottom-3.5 left-4 right-4 text-white">
                    <div className="text-lg font-extrabold leading-tight line-clamp-1">
                      {featured.title}
                    </div>
                    <div className="flex items-center justify-between text-xs text-white/80 mt-1">
                      <span>{featured.developer || featured.platform}</span>
                      <span className="font-bold text-[#E5A035]">
                        {featured.hoursPlayed} hrs · {featured.progress}%
                      </span>
                    </div>
                  </div>
                </div>
              ) : null}

              {/* 3 Gamer Watch Telemetry Tiles */}
              <div className="grid grid-cols-3 gap-2.5">
                <div
                  className={`p-3 rounded-2xl border ${
                    isNight ? 'bg-white/5 border-white/10' : 'bg-[#F2F0EC] border-black/5'
                  }`}
                >
                  <Timer className="w-4 h-4 text-[#E5A035] mb-1.5" />
                  <div className="text-lg font-extrabold leading-none">{totalHours}h</div>
                  <div
                    className={`text-[10px] mt-1 font-medium ${
                      isNight ? 'text-white/55' : 'text-[#141414]/60'
                    }`}
                  >
                    Hours Logged
                  </div>
                </div>

                <div
                  className={`p-3 rounded-2xl border ${
                    isNight ? 'bg-white/5 border-white/10' : 'bg-[#F2F0EC] border-black/5'
                  }`}
                >
                  <Flame className="w-4 h-4 text-[#E5A035] mb-1.5" />
                  <div className="text-lg font-extrabold leading-none">{playingGames.length}</div>
                  <div
                    className={`text-[10px] mt-1 font-medium ${
                      isNight ? 'text-white/55' : 'text-[#141414]/60'
                    }`}
                  >
                    Active Quests
                  </div>
                </div>

                <div
                  className={`p-3 rounded-2xl border ${
                    isNight ? 'bg-white/5 border-white/10' : 'bg-[#F2F0EC] border-black/5'
                  }`}
                >
                  <Trophy className="w-4 h-4 text-[#E5A035] mb-1.5" />
                  <div className="text-lg font-extrabold leading-none">{playedGames.length}</div>
                  <div
                    className={`text-[10px] mt-1 font-medium ${
                      isNight ? 'text-white/55' : 'text-[#141414]/60'
                    }`}
                  >
                    Conquered
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Gamer Watch Strip: Quick Preview of Upcoming & Recent */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              title: 'Playing Now',
              count: playingGames.length,
              subtitle: playingGames[0]?.title || 'Start a new quest',
              onClick: onEnterJourneys,
            },
            {
              title: 'Vault Library',
              count: journeys.length,
              subtitle: 'Browse all games with original art',
              onClick: onOpenLibrary,
            },
            {
              title: 'Upcoming Radar',
              count: upcomingGames.length,
              subtitle: upcomingGames[0]?.title || 'Queue your next release',
              onClick: onOpenLibrary,
            },
          ].map((card) => (
            <button
              key={card.title}
              type="button"
              onClick={card.onClick}
              className={`text-left p-4 rounded-2xl border transition flex items-center justify-between cursor-pointer group ${
                isNight
                  ? 'bg-white/5 border-white/10 hover:border-[#E5A035]/60'
                  : 'bg-white/80 border-black/8 hover:border-[#E5A035]'
              }`}
            >
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#E5A035]">
                  {card.title}
                </div>
                <div className="text-sm font-bold mt-1 line-clamp-1">{card.subtitle}</div>
              </div>
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-extrabold shrink-0 ${
                  isNight ? 'bg-white/10 text-white' : 'bg-[#F2F0EC] text-[#141414]'
                }`}
              >
                {card.count}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
