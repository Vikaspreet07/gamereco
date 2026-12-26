import React, { useState, useEffect } from 'react';
import {
  FolderKanban,
  Search,
  CheckSquare,
  Square,
  Play,
  Plus,
  Sparkles,
  Clock,
  Loader2,
  Compass,
  X,
} from 'lucide-react';
import { OrbitLoader } from './VaultMotion';
import { api } from '../api';

export default function SagasView({
  theme = 'light',
  isAuthenticated,
  onRequireAuth,
  onStartStepGame,
}) {
  const isNight = theme === 'night';
  const [sagas, setSagas] = useState([]);
  const [activeSagaId, setActiveSagaId] = useState(null);
  const [loading, setLoading] = useState(true);

  // "How to start" search state
  const [guideQuery, setGuideQuery] = useState('');
  const [searchingGuide, setSearchingGuide] = useState(false);
  const [searchedGuide, setSearchedGuide] = useState(null);

  // Custom folder modal state
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newHowToStart, setNewHowToStart] = useState('');
  const [newStepsText, setNewStepsText] = useState(
    '1. First Game - 15\n2. Second Game - 20\n3. Finale - 25'
  );
  const [creating, setCreating] = useState(false);
  const [startingOrder, setStartingOrder] = useState(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const data = await api.getSagas();
        const list = data.sagas || [];
        if (active) {
          setSagas(list);
          if (list.length > 0) setActiveSagaId(list[0].id);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const activeSaga = sagas.find((s) => s.id === activeSagaId) || sagas[0] || null;

  async function handleSearchGuide(e) {
    e.preventDefault();
    if (!guideQuery.trim()) return;
    setSearchingGuide(true);
    try {
      const res = await api.getSagaGuide(guideQuery.trim());
      setSearchedGuide(res.guide || null);
    } finally {
      setSearchingGuide(false);
    }
  }

  async function handleSaveGuideAsFolder() {
    if (!searchedGuide) return;
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    try {
      const res = await api.createSaga({
        title: searchedGuide.title,
        subtitle: searchedGuide.subtitle,
        howToStart: searchedGuide.howToStart,
        coverImage: searchedGuide.coverImage,
        steps: searchedGuide.steps,
      });
      setSagas((prev) => [res.saga, ...prev]);
      setActiveSagaId(res.saga.id);
      setSearchedGuide(null);
      setGuideQuery('');
    } catch {
      // ignore
    }
  }

  async function handleToggleStep(sagaId, step) {
    const nextCompleted = !step.completed;
    // Optimistic update
    setSagas((prev) =>
      prev.map((s) =>
        s.id === sagaId
          ? {
              ...s,
              steps: s.steps.map((st) =>
                st.order === step.order ? { ...st, completed: nextCompleted } : st
              ),
            }
          : s
      )
    );

    if (isAuthenticated) {
      try {
        await api.toggleSagaStep(sagaId, step.order, nextCompleted);
      } catch {
        // ignore
      }
    }
  }

  async function handleStartStep(step) {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    setStartingOrder(step.order);
    try {
      let details = {
        title: step.title,
        steamAppId: step.steamAppId || null,
        coverImage: step.steamAppId
          ? `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${step.steamAppId}/header.jpg`
          : activeSaga?.coverImage || '',
        heroImage: step.steamAppId
          ? `https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/${step.steamAppId}/header.jpg`
          : activeSaga?.coverImage || '',
      };
      if (step.steamAppId) {
        try {
          const res = await api.getGameDetails(step.steamAppId);
          if (res.game) details = res.game;
        } catch {
          // fallback
        }
      }
      const created = await api.createJourney({
        ...details,
        status: 'playing',
        hoursPlayed: 0,
        progress: 5,
        initialLog: `Started Step ${step.order} of ${activeSaga?.title || 'Saga'} (~${step.hours} hrs story).`,
      });
      onStartStepGame(created.journey);
    } finally {
      setStartingOrder(null);
    }
  }

  async function handleCreateCustomSaga(e) {
    e.preventDefault();
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    if (!newTitle.trim()) return;
    setCreating(true);
    try {
      const parsedSteps = newStepsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line, idx) => {
          const cleaned = line.replace(/^\d+[\).\s-]*/, '');
          const parts = cleaned.split('-');
          const hrs = parseInt(parts[parts.length - 1], 10);
          const title = Number.isFinite(hrs) && parts.length > 1
            ? parts.slice(0, -1).join('-').trim()
            : cleaned;
          return {
            order: idx + 1,
            title: title || `Game ${idx + 1}`,
            hours: Number.isFinite(hrs) ? hrs : 15,
            completed: false,
          };
        });

      const res = await api.createSaga({
        title: newTitle.trim(),
        howToStart: newHowToStart.trim(),
        steps: parsedSteps,
      });
      setSagas((prev) => [res.saga, ...prev]);
      setActiveSagaId(res.saga.id);
      setShowCreate(false);
      setNewTitle('');
      setNewHowToStart('');
    } finally {
      setCreating(false);
    }
  }

  const totalHours = activeSaga?.steps?.reduce((sum, s) => sum + (Number(s.hours) || 0), 0) || 0;
  const completedSteps = activeSaga?.steps?.filter((s) => s.completed).length || 0;
  const totalSteps = activeSaga?.steps?.length || 0;
  const pct = totalSteps ? Math.round((completedSteps / totalSteps) * 100) : 0;

  return (
    <div
      className={`w-full h-full overflow-y-auto pt-5 pb-20 px-5 sm:px-10 transition-colors duration-500 ${
        isNight ? 'bg-[#0E0E10] text-white' : 'bg-[#F2F0EC] text-[#141414]'
      }`}
    >
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header + "How to Start" Franchise Search */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#E5A035] mb-1.5">
              <FolderKanban className="w-3.5 h-3.5" />
              <span>Complete Story Folders</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
              Game Sagas &amp; Play Order<span className="text-[#E5A035]">.</span>
            </h1>
            <p className={`text-xs sm:text-sm mt-1 ${isNight ? 'text-white/60' : 'text-[#141414]/60'}`}>
              Play multi-game stories step-by-step like a movie series, or search how to start any franchise.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <form onSubmit={handleSearchGuide} className="relative flex-1 sm:w-72">
              <Search
                className={`w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 ${
                  isNight ? 'text-white/45' : 'text-[#141414]/45'
                }`}
              />
              <input
                type="text"
                value={guideQuery}
                onChange={(e) => setGuideQuery(e.target.value)}
                placeholder="How to start... e.g. God of War, GTA"
                className={`w-full pl-10 pr-16 py-2.5 rounded-full text-xs border focus:outline-none focus:ring-2 focus:ring-[#E5A035] ${
                  isNight
                    ? 'bg-white/8 border-white/15 text-white placeholder:text-white/40'
                    : 'bg-white border-black/10 text-[#141414]'
                }`}
              />
              <button
                type="submit"
                disabled={searchingGuide}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 px-3 py-1 rounded-full bg-[#E5A035] text-[#141414] text-[11px] font-bold cursor-pointer"
              >
                {searchingGuide ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Search'}
              </button>
            </form>

            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className={`px-4 py-2.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                isNight
                  ? 'bg-white/10 text-white hover:bg-white/15 border border-white/15'
                  : 'bg-[#141414] text-white hover:bg-[#262626]'
              }`}
            >
              <Plus className="w-3.5 h-3.5 text-[#E5A035]" />
              <span>New Folder</span>
            </button>
          </div>
        </div>

        {/* Search Result Preview Card ("How to Start" Guide) */}
        {searchedGuide && (
          <div
            className={`rounded-3xl p-5 border shadow-lg ${
              isNight ? 'bg-[#17171B] border-[#E5A035]/40' : 'bg-white border-[#E5A035]/50'
            }`}
          >
            <div className="flex items-start justify-between gap-4 mb-3">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#E5A035] flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5" />
                  <span>How to Start Guide</span>
                </div>
                <h3 className="text-lg font-extrabold mt-0.5">{searchedGuide.title}</h3>
                <p className={`text-xs mt-1 ${isNight ? 'text-white/70' : 'text-[#141414]/70'}`}>
                  {searchedGuide.howToStart}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSearchedGuide(null)}
                className="opacity-60 hover:opacity-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-2 mb-4">
              {searchedGuide.steps.map((st) => (
                <span
                  key={st.order}
                  className={`px-3 py-1 rounded-full text-xs font-semibold border ${
                    isNight ? 'bg-white/5 border-white/10' : 'bg-[#F2F0EC] border-black/5'
                  }`}
                >
                  {st.order}. {st.title} ({st.hours} hrs)
                </span>
              ))}
            </div>

            <button
              type="button"
              onClick={handleSaveGuideAsFolder}
              className="px-4 py-2 rounded-full bg-[#E5A035] text-[#141414] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Save as Complete Journey Folder</span>
            </button>
          </div>
        )}

        {/* Main Split: Left Saga Folders + Right Step-by-Step Checklist */}
        {loading ? (
          <OrbitLoader compact label="Loading journey folders" />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Folder List */}
            <div className="lg:col-span-4 space-y-3">
              {sagas.map((saga) => {
                const selected = activeSaga?.id === saga.id;
                const done = saga.steps.filter((s) => s.completed).length;
                const hrs = saga.steps.reduce((acc, s) => acc + (Number(s.hours) || 0), 0);
                return (
                  <button
                    key={saga.id}
                    type="button"
                    onClick={() => setActiveSagaId(saga.id)}
                    className={`w-full text-left rounded-2xl p-3.5 border transition flex items-center gap-3.5 cursor-pointer ${
                      selected
                        ? isNight
                          ? 'bg-[#17171B] border-[#E5A035] shadow-lg'
                          : 'bg-white border-[#141414] shadow-md'
                        : isNight
                        ? 'bg-white/5 border-white/10 hover:border-white/25'
                        : 'bg-white/75 border-black/8 hover:border-black/25'
                    }`}
                  >
                    <img
                      src={saga.coverImage}
                      alt={saga.title}
                      className="w-16 h-16 rounded-xl object-cover shrink-0 bg-[#141414]"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-extrabold leading-tight line-clamp-1">
                        {saga.title}
                      </div>
                      <div
                        className={`text-[11px] mt-1 flex items-center gap-2 ${
                          isNight ? 'text-white/60' : 'text-[#141414]/60'
                        }`}
                      >
                        <span>
                          {done}/{saga.steps.length} games
                        </span>
                        <span>•</span>
                        <span>{hrs} hrs</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active Saga Step-by-Step Checklist */}
            {activeSaga && (
              <div
                className={`lg:col-span-8 rounded-[28px] border overflow-hidden ${
                  isNight ? 'bg-[#17171B] border-white/12' : 'bg-white border-black/8 shadow-sm'
                }`}
              >
                {/* Saga Hero Banner */}
                <div className="relative h-44 bg-[#141414]">
                  <img
                    src={activeSaga.coverImage}
                    alt={activeSaga.title}
                    className="w-full h-full object-cover opacity-70"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />
                  <div className="absolute bottom-4 left-6 right-6 text-white">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                        {activeSaga.title}
                      </h2>
                      <span className="px-3 py-1 rounded-full bg-[#E5A035] text-[#141414] text-xs font-extrabold">
                        {totalHours} hrs total · {pct}% done
                      </span>
                    </div>
                    <p className="text-xs text-white/80 mt-1 line-clamp-2">
                      {activeSaga.howToStart}
                    </p>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className={`h-1.5 w-full ${isNight ? 'bg-white/10' : 'bg-black/8'}`}>
                  <div
                    className="h-full bg-[#E5A035] transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>

                {/* Step-by-Step Game List */}
                <div className="p-5 space-y-2.5">
                  {activeSaga.steps.map((step) => (
                    <div
                      key={step.order}
                      className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 transition ${
                        step.completed
                          ? isNight
                            ? 'bg-emerald-500/10 border-emerald-500/25'
                            : 'bg-emerald-50 border-emerald-200'
                          : isNight
                          ? 'bg-white/5 border-white/10'
                          : 'bg-[#F2F0EC]/75 border-black/5'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleStep(activeSaga.id, step)}
                        className="flex items-center gap-3 text-left flex-1 min-w-0 cursor-pointer"
                      >
                        {step.completed ? (
                          <CheckSquare className="w-5 h-5 text-emerald-500 shrink-0" />
                        ) : (
                          <Square
                            className={`w-5 h-5 shrink-0 ${
                              isNight ? 'text-white/45' : 'text-[#141414]/40'
                            }`}
                          />
                        )}
                        <div className="min-w-0">
                          <div
                            className={`text-sm font-bold leading-tight ${
                              step.completed ? 'line-through opacity-65' : ''
                            }`}
                          >
                            {step.order}. {step.title}
                          </div>
                          <div
                            className={`text-[11px] mt-0.5 flex items-center gap-1 ${
                              isNight ? 'text-white/55' : 'text-[#141414]/55'
                            }`}
                          >
                            <Clock className="w-3 h-3 text-[#E5A035]" />
                            <span>{step.hours} hrs</span>
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleStartStep(step)}
                        disabled={startingOrder === step.order}
                        className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold flex items-center gap-1.5 transition cursor-pointer shrink-0 ${
                          isNight
                            ? 'bg-white/10 hover:bg-[#E5A035] hover:text-[#141414] text-white'
                            : 'bg-[#141414] hover:bg-[#E5A035] hover:text-[#141414] text-white'
                        }`}
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>{startingOrder === step.order ? 'Adding...' : 'Start Playing'}</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Create Custom Saga Folder Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4">
          <div
            className={`w-full max-w-lg rounded-[28px] p-6 border shadow-2xl ${
              isNight ? 'bg-[#17171B] border-white/15 text-white' : 'bg-[#F2F0EC] border-white text-[#141414]'
            }`}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-extrabold">Create Complete Journey Folder</h3>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateCustomSaga} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold mb-1">Folder / Series Name</label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Dark Souls Complete Trilogy"
                  className={`w-full px-4 py-2.5 rounded-2xl text-sm border focus:outline-none focus:ring-2 focus:ring-[#E5A035] ${
                    isNight ? 'bg-white/8 border-white/15 text-white' : 'bg-white border-black/10'
                  }`}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">How to Start Note</label>
                <input
                  type="text"
                  value={newHowToStart}
                  onChange={(e) => setNewHowToStart(e.target.value)}
                  placeholder="e.g. Play in release order starting with DS1 Remastered"
                  className={`w-full px-4 py-2.5 rounded-2xl text-sm border focus:outline-none focus:ring-2 focus:ring-[#E5A035] ${
                    isNight ? 'bg-white/8 border-white/15 text-white' : 'bg-white border-black/10'
                  }`}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  Games in Order (one per line: Name - Hours)
                </label>
                <textarea
                  rows={5}
                  value={newStepsText}
                  onChange={(e) => setNewStepsText(e.target.value)}
                  className={`w-full px-4 py-2.5 rounded-2xl text-xs font-mono border focus:outline-none focus:ring-2 focus:ring-[#E5A035] ${
                    isNight ? 'bg-white/8 border-white/15 text-white' : 'bg-white border-black/10'
                  }`}
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 rounded-full text-xs font-semibold opacity-70 hover:opacity-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-5 py-2.5 rounded-full bg-[#E5A035] text-[#141414] text-xs font-bold cursor-pointer"
                >
                  {creating ? 'Creating...' : 'Create Folder'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
