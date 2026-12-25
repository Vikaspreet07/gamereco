import React, { useState, useEffect } from 'react';
import {
  X,
  Search,
  Loader2,
  Play,
  CheckCircle2,
  Clock,
  Sparkles,
  Image as ImageIcon,
  Plus,
  ArrowLeft,
} from 'lucide-react';
import { api } from '../api';

const STATUS_OPTIONS = [
  { id: 'playing', label: 'Playing Now', icon: Play },
  { id: 'played', label: 'Played', icon: CheckCircle2 },
  { id: 'upcoming', label: 'Upcoming', icon: Clock },
];

export default function AddJourneyModal({ isAuthenticated, onRequireAuth, onClose, onCreated }) {
  const [tab, setTab] = useState('search'); // 'search' | 'custom'
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [selectedGame, setSelectedGame] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  // Editable journey fields
  const [title, setTitle] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [heroImage, setHeroImage] = useState('');
  const [description, setDescription] = useState('');
  const [developer, setDeveloper] = useState('');
  const [genre, setGenre] = useState('');
  const [platform, setPlatform] = useState('PC / Steam');
  const [releaseDate, setReleaseDate] = useState('');
  const [metacritic, setMetacritic] = useState('');
  const [steamAppId, setSteamAppId] = useState(null);

  const [status, setStatus] = useState('playing');
  const [hoursPlayed, setHoursPlayed] = useState(0);
  const [progress, setProgress] = useState(15);
  const [personalNotes, setPersonalNotes] = useState('');
  const [initialLog, setInitialLog] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Load initial popular suggestions
  useEffect(() => {
    let active = true;
    async function loadInitial() {
      setSearching(true);
      try {
        const data = await api.searchGames('');
        if (active) setResults(data.results || []);
      } catch {
        // ignore
      } finally {
        if (active) setSearching(false);
      }
    }
    loadInitial();
    return () => {
      active = false;
    };
  }, []);

  // Debounced live search
  useEffect(() => {
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const data = await api.searchGames(query);
        setResults(data.results || []);
      } catch {
        // ignore
      } finally {
        setSearching(false);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [query]);

  async function handleSelectResult(item) {
    setSelectedGame(item);
    setTitle(item.title || '');
    setCoverImage(item.coverImage || '');
    setHeroImage(item.heroImage || item.coverImage || '');
    setDescription(item.description || '');
    setDeveloper(item.developer || '');
    setGenre(item.genre || '');
    setPlatform(item.platform || 'PC');
    setReleaseDate(item.releaseDate || '');
    setMetacritic(item.metacritic || '');
    setSteamAppId(item.steamAppId || null);

    // Fetch full details if description or hero screenshot is missing
    if (item.steamAppId && (!item.description || item.heroImage === item.coverImage)) {
      setLoadingDetails(true);
      try {
        const res = await api.getGameDetails(item.steamAppId);
        if (res.game) {
          setTitle(res.game.title || item.title);
          setCoverImage(res.game.coverImage || item.coverImage);
          setHeroImage(res.game.heroImage || res.game.coverImage || item.coverImage);
          setDescription(res.game.description || item.description || '');
          setDeveloper(res.game.developer || item.developer || '');
          setGenre(res.game.genre || item.genre || '');
          setPlatform(res.game.platform || item.platform || 'PC');
          setReleaseDate(res.game.releaseDate || item.releaseDate || '');
          setMetacritic(res.game.metacritic || item.metacritic || '');
        }
      } catch {
        // keep basic info
      } finally {
        setLoadingDetails(false);
      }
    }
  }

  function resetToSearch() {
    setSelectedGame(null);
    setError('');
  }

  async function handleCreate(e) {
    e.preventDefault();
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    if (!title.trim()) {
      setError('Please enter a game title.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const data = await api.createJourney({
        steamAppId,
        title,
        coverImage,
        heroImage: heroImage || coverImage,
        description,
        personalNotes,
        developer,
        genre,
        platform,
        releaseDate,
        metacritic: metacritic ? Number(metacritic) : null,
        status,
        hoursPlayed: Number(hoursPlayed) || 0,
        progress: status === 'played' ? 100 : status === 'upcoming' ? 0 : Number(progress) || 0,
        initialLog,
      });
      onCreated(data.journey);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const showForm = tab === 'custom' || selectedGame !== null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-md p-3 sm:p-6">
      <div className="relative w-full max-w-3xl max-h-[90vh] flex flex-col rounded-[28px] bg-[#F2F0EC] text-[#141414] shadow-2xl border border-white/80 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-white/75 border-b border-black/8">
          <div className="flex items-center gap-3">
            {selectedGame && tab === 'search' && (
              <button
                type="button"
                onClick={resetToSearch}
                className="w-8 h-8 rounded-full bg-[#F2F0EC] hover:bg-[#E5E1D8] flex items-center justify-center transition cursor-pointer"
                title="Back to search"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div>
              <h2 className="text-lg font-extrabold tracking-tight">
                {selectedGame ? 'Configure Journey' : 'Add a Game Journey'}
                <span className="text-[#E5A035]">.</span>
              </h2>
              <p className="text-xs text-[#141414]/60">
                Search any title (like Assassin&apos;s Creed) to auto-load original art &amp; game data
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-[#F2F0EC] hover:bg-[#E5E1D8] flex items-center justify-center text-[#141414]/70 hover:text-[#141414] transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {!showForm ? (
            <>
              {/* Search / Custom Tabs */}
              <div className="flex flex-col sm:flex-row gap-3 mb-5">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#141414]/45 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    autoFocus
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search games... e.g. Assassin's Creed, Elden Ring, GTA"
                    className="w-full pl-11 pr-10 py-3 rounded-full bg-white border border-black/10 text-sm focus:outline-none focus:ring-2 focus:ring-[#E5A035] shadow-xs"
                  />
                  {searching && (
                    <Loader2 className="w-4 h-4 text-[#E5A035] animate-spin absolute right-4 top-1/2 -translate-y-1/2" />
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setTab('custom')}
                  className="px-5 py-3 rounded-full bg-[#141414] text-white text-xs font-semibold hover:bg-[#2a2a2a] transition flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Custom Game</span>
                </button>
              </div>

              {/* Search Results Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {results.map((item) => (
                  <button
                    key={item.steamAppId || item.title}
                    type="button"
                    onClick={() => handleSelectResult(item)}
                    className="group text-left rounded-2xl bg-white border border-black/8 hover:border-[#E5A035] overflow-hidden shadow-xs hover:shadow-md transition flex flex-col cursor-pointer"
                  >
                    <div className="relative h-32 w-full bg-[#1A1A1A] overflow-hidden">
                      <img
                        src={item.coverImage}
                        alt={item.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
                      {item.metacritic && (
                        <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-[#E5A035] text-[#141414] text-[10px] font-bold">
                          {item.metacritic} Meta
                        </span>
                      )}
                      <div className="absolute bottom-2.5 left-3 right-3 text-white">
                        <div className="text-sm font-bold leading-tight line-clamp-1">{item.title}</div>
                        <div className="text-[11px] text-white/75 mt-0.5">
                          {item.developer || 'Game'} {item.releaseDate ? `• ${item.releaseDate}` : ''}
                        </div>
                      </div>
                    </div>
                    <div className="p-3 flex-1 flex flex-col justify-between">
                      <p className="text-xs text-[#141414]/65 line-clamp-2">
                        {item.description || 'Click to load full game data & original artwork.'}
                      </p>
                      <div className="mt-2.5 flex items-center justify-between">
                        <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#F2F0EC] text-[#141414]/75">
                          {item.genre || 'Action'}
                        </span>
                        <span className="text-xs font-semibold text-[#141414] group-hover:text-[#C57D14] transition">
                          Select →
                        </span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>

              {!searching && results.length === 0 && (
                <div className="text-center py-12 text-sm text-[#141414]/60">
                  No games matched &ldquo;{query}&rdquo;. Try another title or click <b>Custom Game</b>.
                </div>
              )}
            </>
          ) : (
            <form onSubmit={handleCreate} className="space-y-5">
              {/* Preview Banner with Original Photo */}
              <div className="relative h-44 rounded-2xl overflow-hidden bg-[#141414] border border-black/10">
                {heroImage || coverImage ? (
                  <img
                    src={heroImage || coverImage}
                    alt={title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center text-white/40 gap-2">
                    <ImageIcon className="w-8 h-8" />
                    <span className="text-xs">Paste an image URL below for game cover art</span>
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                {loadingDetails && (
                  <div className="absolute top-3 right-3 px-3 py-1 rounded-full bg-black/60 backdrop-blur-md text-white text-xs flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E5A035]" />
                    <span>Loading full game data...</span>
                  </div>
                )}
                <div className="absolute bottom-3.5 left-4 right-4 text-white flex items-end justify-between gap-3">
                  <div>
                    <div className="text-xl font-extrabold tracking-tight">{title || 'Untitled Game'}</div>
                    <div className="text-xs text-white/75">
                      {[developer, genre, releaseDate].filter(Boolean).join(' • ') || 'Original Game Data'}
                    </div>
                  </div>
                  {coverImage && (
                    <img
                      src={coverImage}
                      alt="Cover"
                      className="w-24 h-12 object-cover rounded-lg border border-white/40 shadow-md hidden sm:block"
                    />
                  )}
                </div>
              </div>

              {error && (
                <div className="px-4 py-2.5 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-700 text-xs font-medium">
                  {error}
                </div>
              )}

              {/* Journey Status Picker */}
              <div>
                <label className="block text-xs font-semibold text-[#141414]/70 mb-2">
                  Journey Status
                </label>
                <div className="grid grid-cols-3 gap-2.5">
                  {STATUS_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const active = status === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setStatus(opt.id)}
                        className={`py-3 px-3 rounded-2xl border text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer ${
                          active
                            ? 'bg-[#141414] text-white border-[#141414] shadow-sm'
                            : 'bg-white text-[#141414]/75 border-black/8 hover:border-black/25'
                        }`}
                      >
                        <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#E5A035]' : ''}`} />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Game Title + Platform */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#141414]/70 mb-1.5">Game Title</label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Assassin's Creed Mirage"
                    className="w-full px-4 py-2.5 rounded-2xl bg-white border border-black/10 text-sm focus:outline-none focus:ring-2 focus:ring-[#E5A035]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#141414]/70 mb-1.5">Platform</label>
                  <input
                    type="text"
                    value={platform}
                    onChange={(e) => setPlatform(e.target.value)}
                    placeholder="PC / PS5 / Xbox"
                    className="w-full px-4 py-2.5 rounded-2xl bg-white border border-black/10 text-sm focus:outline-none focus:ring-2 focus:ring-[#E5A035]"
                  />
                </div>
              </div>

              {tab === 'custom' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-[#141414]/70 mb-1.5">
                      Cover Photo URL
                    </label>
                    <input
                      type="url"
                      value={coverImage}
                      onChange={(e) => {
                        setCoverImage(e.target.value);
                        if (!heroImage) setHeroImage(e.target.value);
                      }}
                      placeholder="https://..."
                      className="w-full px-4 py-2.5 rounded-2xl bg-white border border-black/10 text-sm focus:outline-none focus:ring-2 focus:ring-[#E5A035]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#141414]/70 mb-1.5">
                      Developer / Genre
                    </label>
                    <input
                      type="text"
                      value={developer}
                      onChange={(e) => setDeveloper(e.target.value)}
                      placeholder="e.g. Ubisoft"
                      className="w-full px-4 py-2.5 rounded-2xl bg-white border border-black/10 text-sm focus:outline-none focus:ring-2 focus:ring-[#E5A035]"
                    />
                  </div>
                </div>
              )}

              {/* Game Small Description */}
              <div>
                <label className="block text-xs font-semibold text-[#141414]/70 mb-1.5">
                  Game Description (editable)
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short overview of the game..."
                  className="w-full px-4 py-2.5 rounded-2xl bg-white border border-black/10 text-sm focus:outline-none focus:ring-2 focus:ring-[#E5A035]"
                />
              </div>

              {/* Hours / Progress / First Note */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[#141414]/70 mb-1.5">
                    Hours Played
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={hoursPlayed}
                    onChange={(e) => setHoursPlayed(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-2xl bg-white border border-black/10 text-sm focus:outline-none focus:ring-2 focus:ring-[#E5A035]"
                  />
                </div>
                {status === 'playing' && (
                  <div>
                    <label className="block text-xs font-semibold text-[#141414]/70 mb-1.5">
                      Progress ({progress}%)
                    </label>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={progress}
                      onChange={(e) => setProgress(Number(e.target.value))}
                      className="w-full accent-[#E5A035] mt-2"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#141414]/70 mb-1.5">
                  First Journey Note (optional)
                </label>
                <input
                  type="text"
                  value={initialLog}
                  onChange={(e) => setInitialLog(e.target.value)}
                  placeholder="e.g. Starting my stealth playthrough in Baghdad!"
                  className="w-full px-4 py-2.5 rounded-2xl bg-white border border-black/10 text-sm focus:outline-none focus:ring-2 focus:ring-[#E5A035]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                {tab === 'custom' && (
                  <button
                    type="button"
                    onClick={() => setTab('search')}
                    className="px-5 py-3 rounded-full bg-white text-xs font-semibold text-[#141414]/75 hover:text-[#141414] cursor-pointer"
                  >
                    Back to Search
                  </button>
                )}
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-7 py-3 rounded-full bg-[#141414] hover:bg-[#262626] text-white text-sm font-semibold flex items-center gap-2 transition cursor-pointer disabled:opacity-60"
                >
                  <Sparkles className="w-4 h-4 text-[#E5A035]" />
                  <span>{submitting ? 'Saving...' : isAuthenticated ? 'Add to My Journeys' : 'Log in & Save'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
