import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Gamepad2,
  Plus,
  Play,
  CheckCircle2,
  Clock,
  LogOut,
  User,
  Sparkles,
  ArrowUpRight,
  LayoutGrid,
  Sun,
  Moon,
  Library,
  Compass,
  FolderKanban,
} from 'lucide-react';
import { api, getStoredToken, setStoredToken } from './api';
import { computeGamerRank } from './utils/gamerRank';
import AuthModal from './components/AuthModal';
import AddJourneyModal from './components/AddJourneyModal';
import JourneyDetailModal from './components/JourneyDetailModal';
import JourneyHub from './components/JourneyHub';
import WelcomeView from './components/WelcomeView';
import LibraryView from './components/LibraryView';
import SagasView from './components/SagasView';
import ProfileModal from './components/ProfileModal';
import RankUpOverlay from './components/RankUpOverlay';
import GamerCharacter from './components/GamerCharacter';
import AiAssistant from './components/AiAssistant';

const STATUS_ICON = {
  playing: Play,
  played: CheckCircle2,
  upcoming: Clock,
};

const STATUS_LABEL = {
  playing: 'Playing Now',
  played: 'Played',
  upcoming: 'Upcoming',
};

export default function App() {
  const [user, setUser] = useState(null);
  const [journeys, setJourneys] = useState([]);
  const [isDemo, setIsDemo] = useState(true);
  const [loading, setLoading] = useState(true);

  // Navigation & view state
  const [viewMode, setViewMode] = useState('welcome'); // 'welcome' | 'hero' | 'library' | 'hub'
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'playing' | 'played' | 'upcoming'
  const [activeId, setActiveId] = useState(null);
  const [theme, setTheme] = useState(() => localStorage.getItem('gamereco_theme') || 'light');

  function toggleTheme() {
    setTheme((prev) => {
      const next = prev === 'light' ? 'night' : 'light';
      localStorage.setItem('gamereco_theme', next);
      return next;
    });
  }

  // Modals
  const [authModal, setAuthModal] = useState(null); // null | 'login' | 'signup'
  const [showAddModal, setShowAddModal] = useState(false);
  const [detailJourney, setDetailJourney] = useState(null);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [rankUpEvent, setRankUpEvent] = useState(null);
  const prevRankRef = useRef({ userId: null, rankIdx: null });
  const [outfitId, setOutfitId] = useState(
    () => localStorage.getItem('gamereco_character_outfit') || ''
  );
  const [characterName, setCharacterName] = useState(
    () => localStorage.getItem('gamereco_character_name') || ''
  );

  function handleChangeOutfit(nextId) {
    setOutfitId(nextId);
    localStorage.setItem('gamereco_character_outfit', nextId);
  }

  function handleChangeCharacterName(nextName) {
    setCharacterName(nextName);
    localStorage.setItem('gamereco_character_name', nextName);
  }

  const rankInfo = useMemo(() => computeGamerRank(journeys), [journeys]);

  useEffect(() => {
    if (!user || loading) {
      prevRankRef.current = { userId: null, rankIdx: null };
      return;
    }
    const prev = prevRankRef.current;
    if (prev.userId === user.id && prev.rankIdx !== null && rankInfo.currentIdx > prev.rankIdx) {
      setRankUpEvent({
        fromRank: { rank: ['F', 'E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'][prev.rankIdx] },
        toRank: rankInfo.current,
      });
    }
    prevRankRef.current = { userId: user.id, rankIdx: rankInfo.currentIdx };
  }, [user, loading, rankInfo]);

  async function loadSessionAndJourneys() {
    setLoading(true);
    try {
      try {
        const meData = await api.me();
        setUser(meData.user);
      } catch {
        setStoredToken(null);
        setUser(null);
      }
      const data = await api.getJourneys();
      const list = data.journeys || [];
      setJourneys(list);
      setIsDemo(Boolean(data.isDemo));
      if (list.length > 0) {
        setActiveId((prev) => (list.some((j) => j.id === prev) ? prev : list[0].id));
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSessionAndJourneys();
  }, []);

  const filteredJourneys = useMemo(() => {
    if (statusFilter === 'all') return journeys;
    return journeys.filter((j) => j.status === statusFilter);
  }, [journeys, statusFilter]);

  const activeJourney = useMemo(() => {
    return (
      filteredJourneys.find((j) => j.id === activeId) ||
      filteredJourneys[0] ||
      journeys[0] ||
      null
    );
  }, [filteredJourneys, journeys, activeId]);

  const totalHours = useMemo(
    () => journeys.reduce((sum, j) => sum + (Number(j.hoursPlayed) || 0), 0),
    [journeys]
  );

  async function handleLogout() {
    try {
      await api.logout();
    } catch {
      // ignore
    }
    setStoredToken(null);
    setUser(null);
    await loadSessionAndJourneys();
  }

  async function handleAuthSuccess(loggedInUser) {
    setUser(loggedInUser);
    setAuthModal(null);
    const data = await api.getJourneys();
    const list = data.journeys || [];
    setJourneys(list);
    setIsDemo(Boolean(data.isDemo));
    if (list.length > 0) setActiveId(list[0].id);
  }

  function handleJourneyCreated(newJourney) {
    setJourneys((prev) => [newJourney, ...prev]);
    setActiveId(newJourney.id);
    setStatusFilter('all');
    setShowAddModal(false);
  }

  function handleJourneyUpdated(updated) {
    setJourneys((prev) => prev.map((j) => (j.id === updated.id ? updated : j)));
    setDetailJourney(updated);
  }

  function handleJourneyDeleted(deletedId) {
    setJourneys((prev) => {
      const next = prev.filter((j) => j.id !== deletedId);
      if (activeId === deletedId) {
        setActiveId(next[0]?.id || null);
      }
      return next;
    });
    setDetailJourney(null);
  }

  const heroBg =
    activeJourney?.heroImage ||
    activeJourney?.coverImage ||
    'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2208920/header.jpg';

  const isLightHeader = viewMode !== 'hero' && theme === 'light';
  const isNight = theme === 'night';

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#181715] p-2 sm:p-4 flex items-center justify-center">
      {/* Ambient Blurred Outer Backdrop (matching the video's outer frame glow) */}
      <div
        className="absolute inset-0 bg-cover bg-center scale-110 blur-3xl opacity-55 transition-all duration-700 pointer-events-none"
        style={{ backgroundImage: `url(${heroBg})` }}
      />
      <div className="absolute inset-0 bg-black/25 pointer-events-none" />

      {/* Ambient Rank Aura Color Screen Glow */}
      <div
        className="absolute inset-0 pointer-events-none transition-all duration-1000 opacity-35"
        style={{
          background: `radial-gradient(circle at 50% 50%, ${rankInfo.current.auraColor}33 0%, transparent 70%)`,
        }}
      />

      {/* Main White-Bordered Rounded App Frame with Animated Rank Aura */}
      <div
        className={`relative z-10 w-full h-full max-w-[1440px] rounded-[26px] sm:rounded-[34px] border-[3px] sm:border-[4px] border-white/95 overflow-hidden bg-[#141414] transition-all duration-700 ${rankInfo.current.auraClass}`}
      >
        {/* Top-Center Signature White Notch */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 z-30 pointer-events-auto">
          <button
            type="button"
            onClick={() => setViewMode('welcome')}
            className={`px-6 sm:px-8 pt-1.5 pb-2.5 rounded-b-[22px] shadow-md flex items-center gap-2 cursor-pointer transition ${
              isNight && viewMode !== 'hero'
                ? 'bg-[#17171B] text-white hover:bg-[#1F1F24] border-x border-b border-white/15'
                : 'bg-white text-[#141414] hover:bg-[#FAF9F6]'
            }`}
            title="gamereco Welcome"
          >
            <img
              src="/logo.png"
              alt="gamereco logo"
              className="w-6 h-6 rounded-lg object-cover bg-[#0F1C2E]"
            />
            <span className="text-xs sm:text-sm font-extrabold tracking-tight">gamereco</span>
          </button>
        </div>

        {/* Top Navigation Bar */}
        <header className="absolute top-4 left-4 right-4 sm:top-5 sm:left-6 sm:right-6 z-30 flex items-center justify-between gap-3 pointer-events-none">
          {/* Top-Left Pill Nav */}
          <nav
            className={`pointer-events-auto flex items-center gap-1 p-1 rounded-full backdrop-blur-md border transition overflow-x-auto no-scrollbar max-w-[60vw] sm:max-w-none ${
              isLightHeader
                ? 'bg-white/90 border-black/10 text-[#141414] shadow-sm'
                : 'bg-black/35 border-white/15 text-white'
            }`}
          >
            <button
              type="button"
              onClick={() => setViewMode('welcome')}
              className={`px-3 sm:px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer shrink-0 ${
                viewMode === 'welcome'
                  ? isLightHeader
                    ? 'bg-[#141414] text-white'
                    : 'bg-white text-[#141414] shadow-xs'
                  : isLightHeader
                  ? 'text-[#141414]/70 hover:text-[#141414]'
                  : 'text-white/80 hover:text-white hover:bg-white/10'
              }`}
            >
              <Compass className="w-3.5 h-3.5 text-[#E5A035]" />
              <span>Welcome</span>
            </button>

            {[
              { id: 'all', label: 'Journeys' },
              { id: 'playing', label: 'Playing' },
              { id: 'played', label: 'Played' },
              { id: 'upcoming', label: 'Upcoming' },
            ].map((item) => {
              const active = viewMode === 'hero' && statusFilter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setViewMode('hero');
                    setStatusFilter(item.id);
                  }}
                  className={`px-3 sm:px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer shrink-0 ${
                    active
                      ? isLightHeader
                        ? 'bg-[#141414] text-white'
                        : 'bg-white text-[#141414] shadow-xs'
                      : isLightHeader
                      ? 'text-[#141414]/70 hover:text-[#141414]'
                      : 'text-white/80 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setViewMode('library')}
              className={`px-3 sm:px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer shrink-0 ${
                viewMode === 'library'
                  ? isLightHeader
                    ? 'bg-[#141414] text-white'
                    : 'bg-white text-[#141414] shadow-xs'
                  : isLightHeader
                  ? 'text-[#141414]/70 hover:text-[#141414]'
                  : 'text-white/80 hover:text-white hover:bg-white/10'
              }`}
            >
              <Library className="w-3.5 h-3.5 text-[#E5A035]" />
              <span className="hidden sm:inline">Library</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('sagas')}
              className={`px-3 sm:px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer shrink-0 ${
                viewMode === 'sagas'
                  ? isLightHeader
                    ? 'bg-[#141414] text-white'
                    : 'bg-white text-[#141414] shadow-xs'
                  : isLightHeader
                  ? 'text-[#141414]/70 hover:text-[#141414]'
                  : 'text-white/80 hover:text-white hover:bg-white/10'
              }`}
            >
              <FolderKanban className="w-3.5 h-3.5 text-[#E5A035]" />
              <span className="hidden sm:inline">Sagas</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode(viewMode === 'hub' ? 'hero' : 'hub')}
              className={`px-3 sm:px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer shrink-0 ${
                viewMode === 'hub'
                  ? 'bg-[#E5A035] text-[#141414] shadow-xs'
                  : isLightHeader
                  ? 'text-[#141414]/70 hover:text-[#141414]'
                  : 'text-white/85 hover:text-white hover:bg-white/10'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Hub</span>
            </button>
          </nav>

          {/* Top-Right Actions (Theme Toggle + Add Journey + Login / Sign up) */}
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              title={isNight ? 'Switch to Light Mode' : 'Switch to Night Mode'}
              className={`w-9 h-9 rounded-full flex items-center justify-center backdrop-blur-md border transition cursor-pointer ${
                isLightHeader
                  ? 'bg-white border-black/10 text-[#141414] hover:bg-black/5'
                  : 'bg-black/35 border-white/20 text-white hover:bg-white/15'
              }`}
            >
              {isNight ? <Sun className="w-4 h-4 text-[#E5A035]" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className={`px-3.5 sm:px-4 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 backdrop-blur-md border transition cursor-pointer ${
                isLightHeader
                  ? 'bg-white border-black/10 text-[#141414] hover:bg-[#E5A035] hover:border-[#E5A035]'
                  : 'bg-black/35 border-white/20 text-white hover:bg-white hover:text-[#141414]'
              }`}
            >
              <Plus className="w-3.5 h-3.5 text-[#E5A035]" />
              <span className="hidden sm:inline">Add Journey</span>
            </button>

            {user ? (
              <div
                className={`flex items-center gap-1.5 p-1 pl-1.5 rounded-full backdrop-blur-md border ${
                  isLightHeader
                    ? 'bg-white border-black/10 text-[#141414]'
                    : 'bg-black/35 border-white/15 text-white'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setShowProfileModal(true)}
                  className="flex items-center gap-2 pr-1.5 rounded-full hover:opacity-85 transition cursor-pointer"
                  title={`Rank ${rankInfo.current.rank} (${rankInfo.current.label}) — Click to customize Character & Clothes`}
                >
                  <GamerCharacter
                    outfitId={outfitId}
                    rank={rankInfo.current}
                    size="sm"
                  />
                  <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-black leading-none ${rankInfo.current.badgeClass}`}>
                    {rankInfo.current.rank}
                  </span>
                  <span className="text-xs font-semibold max-w-[90px] truncate hidden md:inline">
                    {characterName.trim() || rankInfo.current.auraName}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Log out"
                  className="px-3 py-1.5 rounded-full bg-[#141414] text-white text-[11px] font-semibold hover:bg-[#2a2a2a] flex items-center gap-1 transition cursor-pointer"
                >
                  <LogOut className="w-3 h-3" />
                  <span className="hidden sm:inline">Log out</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setAuthModal('login')}
                  className={`px-3.5 sm:px-4 py-2 rounded-full text-xs font-semibold backdrop-blur-md border transition cursor-pointer ${
                    isLightHeader
                      ? 'bg-white border-black/10 text-[#141414] hover:bg-black/5'
                      : 'bg-black/30 border-white/15 text-white hover:bg-white/15'
                  }`}
                >
                  Log in
                </button>
                <button
                  type="button"
                  onClick={() => setAuthModal('signup')}
                  className="px-4 sm:px-5 py-2 rounded-full bg-[#111111] hover:bg-[#262626] text-white text-xs font-semibold shadow-md transition cursor-pointer border border-white/15"
                >
                  Sign up
                </button>
              </div>
            )}
          </div>
        </header>

        {/* VIEW 1: WELCOME PAGE + GAMER WATCH */}
        {viewMode === 'welcome' ? (
          <WelcomeView
            theme={theme}
            journeys={journeys}
            user={user}
            onEnterJourneys={() => setViewMode('hero')}
            onOpenLibrary={() => setViewMode('library')}
            onOpenAdd={() => setShowAddModal(true)}
            onSelectJourney={(g) => setDetailJourney(g)}
          />
        ) : viewMode === 'library' ? (
          /* VIEW 2: LIBRARY */
          <LibraryView
            theme={theme}
            journeys={journeys}
            onSelectJourney={(g) => setDetailJourney(g)}
            onOpenAdd={() => setShowAddModal(true)}
          />
        ) : viewMode === 'sagas' ? (
          /* VIEW 3: COMPLETE JOURNEY FOLDERS (SAGAS) */
          <SagasView
            theme={theme}
            isAuthenticated={Boolean(user)}
            onRequireAuth={() => setAuthModal('signup')}
            onStartStepGame={(newJourney) => {
              setJourneys((prev) => [newJourney, ...prev]);
              setActiveId(newJourney.id);
              setViewMode('hero');
              setStatusFilter('playing');
            }}
          />
        ) : viewMode === 'hub' ? (
          /* VIEW 3: HUB (Light or Night Canvas) */
          <JourneyHub
            theme={theme}
            journeys={journeys}
            filter={statusFilter}
            setFilter={setStatusFilter}
            onSelectJourney={(g) => setDetailJourney(g)}
            onOpenAdd={() => setShowAddModal(true)}
          />
        ) : (
          /* VIEW 2: VIDEO-THEMED HERO STAGE & GLASSMORPHIC DOCK */
          <div className="relative w-full h-full flex flex-col justify-between">
            {/* Full-Bleed Atmospheric Game Hero Artwork */}
            {activeJourney ? (
              <img
                key={activeJourney.id}
                src={heroBg}
                alt={activeJourney.title}
                onError={(e) => {
                  if (activeJourney.coverImage && e.currentTarget.src !== activeJourney.coverImage) {
                    e.currentTarget.src = activeJourney.coverImage;
                  }
                }}
                className="absolute inset-0 w-full h-full object-cover transition-opacity duration-700"
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-[#201E1B] to-[#111111]" />
            )}

            {/* Editorial Scrims for Legibility */}
            <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/25 to-black/75" />

            {/* Demo Banner Hint if not logged in */}
            {isDemo && !user && (
              <div className="relative z-20 pt-16 sm:pt-18 flex justify-center pointer-events-none">
                <button
                  type="button"
                  onClick={() => setAuthModal('signup')}
                  className="pointer-events-auto px-3.5 py-1 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/20 text-white/90 text-[11px] font-medium flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Sparkles className="w-3 h-3 text-[#E5A035]" />
                  <span>Showcase Vault — Sign up or Log in to record your own journeys</span>
                </button>
              </div>
            )}

            {/* Center Hero Headline (Frames 00:01 - 00:10) */}
            <div className="relative z-20 flex-1 flex flex-col items-center justify-center text-center px-6 max-w-4xl mx-auto">
              {loading ? (
                <div className="text-white/75 text-sm font-medium">Loading your vault...</div>
              ) : activeJourney ? (
                <>
                  <h1 className="text-4xl sm:text-6xl md:text-7xl font-extrabold tracking-tight text-white leading-[1.03] drop-shadow-lg">
                    {activeJourney.title}
                    <span className="text-[#E5A035]">.</span>
                  </h1>

                  <p className="mt-4 text-sm sm:text-base text-white/85 max-w-xl leading-relaxed line-clamp-2 drop-shadow">
                    {activeJourney.description ||
                      `${activeJourney.developer || 'Game'} • ${activeJourney.platform || 'PC'}`}
                  </p>

                  {/* Floating Glassmorphic Status Pill (like "Dwelling $450K covered" in video) */}
                  <button
                    type="button"
                    onClick={() => setDetailJourney(activeJourney)}
                    className="mt-7 px-4 py-2 rounded-full bg-black/45 hover:bg-black/65 backdrop-blur-md border border-white/20 text-white text-xs font-semibold flex items-center gap-2.5 shadow-lg transition cursor-pointer group"
                  >
                    <span className="w-2 h-2 rounded-full bg-[#E5A035]" />
                    <span>{STATUS_LABEL[activeJourney.status] || 'Journey'}</span>
                    <span className="text-white/50">•</span>
                    <span>
                      {activeJourney.hoursPlayed > 0
                        ? `${activeJourney.hoursPlayed} hrs logged`
                        : activeJourney.releaseDate || 'Planned'}
                    </span>
                    {activeJourney.status === 'playing' && (
                      <>
                        <span className="text-white/50">•</span>
                        <span>{activeJourney.progress}% complete</span>
                      </>
                    )}
                    <ArrowUpRight className="w-3.5 h-3.5 text-[#E5A035] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition" />
                  </button>
                </>
              ) : (
                <div className="text-center">
                  <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-white">
                    Start your first journey<span className="text-[#E5A035]">.</span>
                  </h1>
                  <p className="mt-3 text-sm text-white/75 max-w-md mx-auto">
                    Search any game like Assassin&apos;s Creed or Elden Ring to pull its original artwork and track your progress.
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowAddModal(true)}
                    className="mt-6 px-6 py-3 rounded-full bg-[#E5A035] text-[#141414] text-xs font-bold hover:brightness-105 transition cursor-pointer"
                  >
                    + Add Your First Game
                  </button>
                </div>
              )}
            </div>

            {/* Bottom Bar: Left Stats + Right Expandable Glassmorphic Game Dock */}
            <div className="relative z-20 px-5 sm:px-8 pb-5 sm:pb-7 flex flex-col md:flex-row md:items-end justify-between gap-5">
              {/* Bottom-Left Stat & Overlapping Thumbnails (like "2,300+ families covered") */}
              <div className="text-white shrink-0">
                <div className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-none">
                  {journeys.length}
                  <span className="text-[#E5A035]">+</span>
                </div>
                <div className="text-xs text-white/75 mt-1 font-medium">
                  {totalHours} hrs across your vault
                </div>
                <div className="flex items-center -space-x-2.5 mt-3">
                  {journeys.slice(0, 4).map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setActiveId(g.id)}
                      className="w-9 h-9 rounded-full border-2 border-white overflow-hidden bg-[#141414] shadow-md hover:scale-110 transition cursor-pointer"
                      title={g.title}
                    >
                      {g.coverImage ? (
                        <img src={g.coverImage} alt={g.title} className="w-full h-full object-cover" />
                      ) : (
                        <Gamepad2 className="w-4 h-4 m-auto text-white/70" />
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* Bottom-Right Expandable Glassmorphic Card Dock */}
              <div className="flex items-end gap-2.5 overflow-x-auto no-scrollbar pb-1 max-w-full">
                {filteredJourneys.map((game) => {
                  const isActive = activeJourney?.id === game.id;
                  const Icon = STATUS_ICON[game.status] || Clock;

                  if (isActive) {
                    return (
                      <div
                        key={game.id}
                        onClick={() => setDetailJourney(game)}
                        className="relative shrink-0 w-[250px] sm:w-[275px] h-[126px] rounded-2xl overflow-hidden border border-white/35 bg-black/45 backdrop-blur-xl shadow-2xl cursor-pointer group transition-all duration-300"
                      >
                        {game.coverImage && (
                          <img
                            src={game.coverImage}
                            alt={game.title}
                            className="absolute inset-0 w-full h-full object-cover opacity-55 group-hover:scale-105 transition duration-500"
                          />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/20" />
                        <div className="relative h-full p-3.5 flex flex-col justify-between text-white">
                          <div className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 backdrop-blur-md text-[10px] font-bold">
                              <Icon className="w-3 h-3 text-[#E5A035]" />
                              {STATUS_LABEL[game.status]}
                            </span>
                            <span className="text-[11px] font-semibold text-white/80 group-hover:text-[#E5A035] transition">
                              Open Log →
                            </span>
                          </div>

                          <div>
                            <div className="text-sm font-extrabold leading-tight line-clamp-1">
                              {game.title}
                            </div>
                            <div className="flex items-center justify-between mt-1 text-[11px] text-white/75">
                              <span className="truncate max-w-[140px]">
                                {game.developer || game.genre}
                              </span>
                              <span className="font-bold text-white">
                                {game.hoursPlayed > 0 ? `${game.hoursPlayed} hrs` : game.releaseDate || 'Queued'}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <button
                      key={game.id}
                      type="button"
                      onClick={() => setActiveId(game.id)}
                      className="relative shrink-0 w-[96px] sm:w-[110px] h-[112px] rounded-2xl overflow-hidden border border-white/20 bg-black/35 backdrop-blur-md hover:border-white/50 transition-all duration-300 cursor-pointer group text-left"
                    >
                      {game.coverImage && (
                        <img
                          src={game.coverImage}
                          alt={game.title}
                          className="absolute inset-0 w-full h-full object-cover opacity-75 group-hover:scale-105 transition duration-300"
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
                      <div className="relative h-full p-2.5 flex flex-col justify-end text-white">
                        <Icon className="w-3.5 h-3.5 text-[#E5A035] mb-1" />
                        <div className="text-[11px] font-bold leading-tight line-clamp-1">
                          {game.title}
                        </div>
                      </div>
                    </button>
                  );
                })}

                {/* Quick + Add Card at end of dock */}
                <button
                  type="button"
                  onClick={() => setShowAddModal(true)}
                  className="shrink-0 w-[86px] h-[112px] rounded-2xl border border-dashed border-white/35 bg-black/25 hover:bg-black/45 backdrop-blur-md text-white/80 hover:text-white flex flex-col items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Plus className="w-5 h-5 text-[#E5A035]" />
                  <span className="text-[11px] font-semibold">Add</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modals */}
      {showProfileModal && user && (
        <ProfileModal
          theme={theme}
          user={user}
          journeys={journeys}
          outfitId={outfitId}
          onChangeOutfit={handleChangeOutfit}
          characterName={characterName}
          onChangeCharacterName={handleChangeCharacterName}
          onPreviewRankUp={() => {
            setShowProfileModal(false);
            setRankUpEvent({ fromRank: null, toRank: rankInfo.current });
          }}
          onClose={() => setShowProfileModal(false)}
        />
      )}

      {rankUpEvent && (
        <RankUpOverlay
          fromRank={rankUpEvent.fromRank}
          toRank={rankUpEvent.toRank}
          onClose={() => setRankUpEvent(null)}
        />
      )}

      {authModal && (
        <AuthModal
          initialMode={authModal}
          onClose={() => setAuthModal(null)}
          onSuccess={handleAuthSuccess}
        />
      )}

      {showAddModal && (
        <AddJourneyModal
          isAuthenticated={Boolean(user)}
          onRequireAuth={() => {
            setShowAddModal(false);
            setAuthModal('signup');
          }}
          onClose={() => setShowAddModal(false)}
          onCreated={handleJourneyCreated}
        />
      )}

      {detailJourney && (
        <JourneyDetailModal
          journey={detailJourney}
          isAuthenticated={Boolean(user)}
          onRequireAuth={() => {
            setDetailJourney(null);
            setAuthModal('login');
          }}
          onClose={() => setDetailJourney(null)}
          onUpdated={handleJourneyUpdated}
          onDeleted={handleJourneyDeleted}
        />
      )}

      <AiAssistant
        theme={theme}
        isAuthenticated={Boolean(user)}
        onRequireAuth={() => setAuthModal('signup')}
        onQuickAddGame={(newJourney) => {
          setJourneys((prev) => [newJourney, ...prev]);
          setActiveId(newJourney.id);
        }}
      />
    </div>
  );
}
