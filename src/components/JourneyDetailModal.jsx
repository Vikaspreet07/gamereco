import React, { useState } from 'react';
import {
  X,
  Play,
  CheckCircle2,
  Clock,
  Star,
  Plus,
  Trash2,
  Calendar,
  Timer,
  BookOpen,
} from 'lucide-react';
import { api } from '../api';

const STATUS_META = {
  playing: { label: 'Playing', icon: Play, badge: 'bg-[#E5A035] text-[#141414]' },
  played: { label: 'Played', icon: CheckCircle2, badge: 'bg-emerald-600 text-white' },
  upcoming: { label: 'Upcoming', icon: Clock, badge: 'bg-[#141414] text-white' },
};

export default function JourneyDetailModal({
  journey,
  isAuthenticated,
  onRequireAuth,
  onClose,
  onUpdated,
  onDeleted,
}) {
  const [status, setStatus] = useState(journey.status);
  const [review, setReview] = useState(journey.review || '');
  const [finished, setFinished] = useState(Boolean(journey.journeyFinished));
  const [chapter, setChapter] = useState(false);
  const [progress, setProgress] = useState(journey.progress ?? 0);
  const [hoursPlayed, setHoursPlayed] = useState(journey.hoursPlayed ?? 0);
  const [rating, setRating] = useState(journey.rating ?? 0);
  const [description, setDescription] = useState(journey.description || '');
  const [personalNotes, setPersonalNotes] = useState(journey.personalNotes || '');
  const [saving, setSaving] = useState(false);

  // New log form
  const [logTitle, setLogTitle] = useState('');
  const [logNote, setLogNote] = useState('');
  const [logHours, setLogHours] = useState('2');
  const [addingLog, setAddingLog] = useState(false);
  const [error, setError] = useState('');

  async function handleSaveStats() {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    setSaving(true);
    setError('');
    try {
      const data = await api.updateJourney(journey.id, {
        status,
        progress: status === 'upcoming' ? 0 : Number(progress),
        review,
        journeyFinished: status === 'played' && finished,
        hoursPlayed: Number(hoursPlayed),
        rating: Number(rating),
        description,
        personalNotes,
      });
      setFinished(Boolean(data.journey.journeyFinished));
      setProgress(data.journey.progress);
      onUpdated(data.journey);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleAddLog(e) {
    e.preventDefault();
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    if (!logTitle.trim() && !logNote.trim()) return;
    setAddingLog(true);
    setError('');
    try {
      const data = await api.addJourneyLog(journey.id, {
        title: logTitle,
        chapterCompleted: chapter,
        note: logNote,
        hoursAdded: Number(logHours) || 0,
      });
      setHoursPlayed(data.journey.hoursPlayed);
      setLogTitle('');
      setChapter(false);
      setLogNote('');
      setLogHours('2');
      onUpdated(data.journey);
    } catch (err) {
      setError(err.message);
    } finally {
      setAddingLog(false);
    }
  }

  async function handleDelete() {
    if (!isAuthenticated) {
      onRequireAuth();
      return;
    }
    try {
      await api.deleteJourney(journey.id);
      onDeleted(journey.id);
    } catch (err) {
      setError(err.message);
    }
  }

  const meta = STATUS_META[status] || STATUS_META.upcoming;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-md p-3 sm:p-6">
      <div className="relative w-full max-w-4xl max-h-[92vh] flex flex-col rounded-[28px] bg-[#F2F0EC] text-[#141414] shadow-2xl border border-white/80 overflow-hidden">
        {/* Hero Banner */}
        <div className="relative h-52 sm:h-60 w-full bg-[#141414] shrink-0">
          {journey.heroImage || journey.coverImage ? (
            <img
              src={journey.heroImage || journey.coverImage}
              alt={journey.title}
              className="w-full h-full object-cover"
            />
          ) : null}
          <div className="absolute inset-0 bg-gradient-to-t from-[#141414] via-black/35 to-black/20" />

          <button
            aria-label="Close game details"
            onClick={onClose}
            className="absolute top-4 right-4 w-9 h-9 rounded-full bg-black/45 hover:bg-black/70 backdrop-blur-md text-white flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="absolute bottom-5 left-6 right-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3 text-white">
            <div className="flex items-end gap-4">
              {journey.coverImage && (
                <img
                  src={journey.coverImage}
                  alt={journey.title}
                  className="w-28 h-16 object-cover rounded-xl border-2 border-white/80 shadow-lg hidden sm:block"
                />
              )}
              <div>
                <div className="flex items-center gap-2 mb-1.5">
                  <span className={`px-3 py-0.5 rounded-full text-[11px] font-bold ${meta.badge}`}>
                    {meta.label}
                  </span>
                  {journey.metacritic && (
                    <span className="px-2.5 py-0.5 rounded-full bg-white/15 backdrop-blur-md text-[11px] font-semibold">
                      Metacritic {journey.metacritic}
                    </span>
                  )}
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-none">
                  {journey.title}
                  <span className="text-[#E5A035]">.</span>
                </h2>
                <p className="text-xs text-white/75 mt-1.5">
                  {[journey.developer, journey.genre, journey.platform, journey.releaseDate]
                    .filter(Boolean)
                    .join(' • ')}
                </p>
              </div>
            </div>

            {isAuthenticated && (
              <button
                type="button"
                onClick={handleDelete}
                className="self-start sm:self-end px-3.5 py-2 rounded-full bg-white/12 hover:bg-red-500/80 text-white text-xs font-semibold flex items-center gap-1.5 backdrop-blur-md transition cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove</span>
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column: Controls & Metadata */}
          <div className="lg:col-span-5 space-y-4">
            {error && (
              <div className="px-4 py-2.5 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-700 text-xs font-medium">
                {error}
              </div>
            )}

            <div className="p-4 rounded-2xl bg-white border border-black/8 space-y-4">
              <div className="text-xs font-bold uppercase tracking-wider text-[#141414]/50">
                Journey Progress
              </div>

              {/* Status Pills */}
              <div className="grid grid-cols-3 gap-1.5">
                {Object.entries(STATUS_META).map(([key, info]) => {
                  const Icon = info.icon;
                  const active = status === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setStatus(key)}
                      className={`py-2 px-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                        active
                          ? 'bg-[#141414] text-white'
                          : 'bg-[#F2F0EC] text-[#141414]/70 hover:text-[#141414]'
                      }`}
                    >
                      <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#E5A035]' : ''}`} />
                      <span>{info.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#141414]/65 mb-1">
                    Hours Played
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={hoursPlayed}
                    onChange={(e) => setHoursPlayed(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#F2F0EC] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#E5A035]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#141414]/65 mb-1">
                    Your Rating
                  </label>
                  <div className="flex items-center gap-1 h-9 px-2 rounded-xl bg-[#F2F0EC]">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRating(star === rating ? 0 : star)}
                        className="cursor-pointer"
                      >
                        <Star
                          className={`w-4 h-4 ${
                            star <= rating ? 'fill-[#E5A035] text-[#E5A035]' : 'text-[#141414]/25'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {status !== 'upcoming' && (
                <div>
                  <div className="flex justify-between text-[11px] font-semibold text-[#141414]/65 mb-1">
                    <span>100% completion · +250 XP</span>
                    <span>{progress}%</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    aria-label="Game completion" value={progress}
                    onChange={(e) => setProgress(Number(e.target.value))}
                    className="w-full accent-[#E5A035]"
                  />
                </div>
              )}

              {status === 'played' && (
                <label className="flex gap-2 text-xs items-center font-semibold">
                  <input type="checkbox" checked={finished} onChange={e => setFinished(e.target.checked)} />
                  Journey finished · +1,000 XP
                </label>
              )}
              <label className="block text-xs font-semibold">
                Game review · +100 XP
                <textarea rows={3} maxLength={1500} value={review} onChange={e => setReview(e.target.value)}
                  placeholder="What did you think of the game?"
                  className="mt-2 w-full rounded-xl px-3 py-2 bg-[#F2F0EC] font-normal"/>
              </label>
              <div>
                <label className="block text-[11px] font-semibold text-[#141414]/65 mb-1">
                  Game Description
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#F2F0EC] text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#E5A035]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#141414]/65 mb-1">
                  Personal Notes / Build / Goal
                </label>
                <textarea
                  rows={2}
                  value={personalNotes}
                  onChange={(e) => setPersonalNotes(e.target.value)}
                  placeholder="Write your personal thoughts or goals..."
                  className="w-full px-3 py-2 rounded-xl bg-[#F2F0EC] text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#E5A035]"
                />
              </div>

              <button
                type="button"
                onClick={handleSaveStats}
                disabled={saving}
                className="w-full py-2.5 rounded-full bg-[#141414] hover:bg-[#262626] text-white text-xs font-semibold transition cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Saving...' : isAuthenticated ? 'Save Changes' : 'Log in to Save Changes'}
              </button>
            </div>
          </div>

          {/* Right Column: Journey Session Logs */}
          <div className="lg:col-span-7 flex flex-col gap-4">
            <form onSubmit={handleAddLog} className="p-4 rounded-2xl bg-white border border-black/8 space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold uppercase tracking-wider text-[#141414]/50 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-[#E5A035]" />
                  <span>Record a Play Session</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <input
                  type="text"
                  value={logTitle}
                  onChange={(e) => setLogTitle(e.target.value)}
                  required={chapter} maxLength={140}
                  placeholder={chapter ? 'Chapter name or number' : 'Milestone (e.g. Cleared Act II)'}
                  className="sm:col-span-3 px-3.5 py-2.5 rounded-xl bg-[#F2F0EC] text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#E5A035]"
                />
                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={logHours}
                    onChange={(e) => setLogHours(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#F2F0EC] text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#E5A035]"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-[#141414]/50">
                    hrs
                  </span>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold">
                <input type="checkbox" checked={chapter} onChange={e => setChapter(e.target.checked)} />
                Chapter completed · +50 XP per distinct chapter
              </label>
              <div className="flex gap-2.5">
                <input
                  type="text"
                  value={logNote}
                  onChange={(e) => setLogNote(e.target.value)}
                  placeholder="What happened in this session?"
                  className="min-w-0 flex-1 px-3.5 py-2.5 rounded-xl bg-[#F2F0EC] text-xs focus:outline-none focus:ring-2 focus:ring-[#E5A035]"
                />
                <button
                  type="submit"
                  disabled={addingLog}
                  className="px-4 py-2.5 rounded-xl bg-[#141414] hover:bg-[#262626] text-white text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5 text-[#E5A035]" />
                  <span>Log</span>
                </button>
              </div>
            </form>

            {/* Timeline */}
            <div className="flex-1 p-4 rounded-2xl bg-white border border-black/8">
              <div className="text-xs font-bold uppercase tracking-wider text-[#141414]/50 mb-3">
                Journey Timeline ({journey.logs?.length || 0})
              </div>

              {!journey.logs || journey.logs.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#141414]/50">
                  No play sessions logged yet. Record your first milestone above!
                </div>
              ) : (
                <div className="space-y-3">
                  {journey.logs.map((entry) => (
                    <div
                      key={entry.id}
                      className="p-3.5 rounded-2xl bg-[#F2F0EC]/75 border border-black/5 flex flex-col gap-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#141414]">{entry.chapterCompleted && '✓ Chapter · '}{entry.title}</span>
                        <div className="flex items-center gap-2 text-[11px] text-[#141414]/55">
                          {entry.hoursAdded > 0 && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white font-semibold text-[#141414]">
                              <Timer className="w-3 h-3 text-[#E5A035]" />+{entry.hoursAdded}h
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {entry.date}
                          </span>
                        </div>
                      </div>
                      {entry.note && <p className="text-xs text-[#141414]/75 leading-relaxed">{entry.note}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
