import React, { useEffect, useRef, useState } from 'react';
import { Check, Lock, Play, RotateCcw, X } from 'lucide-react';
import { RANK_TIERS, REWARDS, LEADERBOARD_MS } from '../utils/gamerRank';
import { api } from '../api';
import GamerCharacter from './GamerCharacter';

export default function ProfileModal({
  theme, user, journeys, rankInfo, syncError, equipped, onSave, onPreview, previewOpen, onClose,
}) {
  const dialog = useRef(null);
  const [name, setName] = useState(user.characterName || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const { current, currentIdx, next, score, completedCount, totalHours, counts } = rankInfo;
  const [board, setBoard] = useState(null);
  const [boardError, setBoardError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function refresh() {
      try {
        const data = await api.leaderboard();
        if (!cancelled) {
          setBoard(data.entries);
          setBoardError(false);
        }
      } catch {
        if (!cancelled) setBoardError(true);
      }
    }
    refresh();
    const timer = setInterval(refresh, LEADERBOARD_MS);
    return () => { cancelled = true; clearInterval(timer); };
  }, []);
  const night = theme === 'night';
  const panel = night ? 'bg-white/5 border-white/15' : 'bg-white border-black/10';

  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);

  async function save(changes) {
    setSaving(true);
    setError('');
    try {
      await onSave(changes);
      if ('characterName' in changes) setName(changes.characterName);
    } catch {
      setError('Could not save your changes. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby="profile-title" onCancel={onClose}
      className={'m-auto w-[94vw] max-w-3xl max-h-[92dvh] overflow-y-auto overscroll-contain rounded-3xl backdrop:bg-black/75 ' +
        (night ? 'bg-[#17171B] text-white' : 'bg-[#F2F0EC] text-[#141414]')}>
      <header className="sticky top-0 z-20 flex items-center gap-4 px-5 py-3 bg-[#0b0e17] text-white">
        <h2 id="profile-title" className="font-bold flex-1 truncate">{user.name} · Rank profile</h2>
        <button aria-label="Close profile" onClick={onClose} className="p-2 rounded-full hover:bg-white/15"><X size={18}/></button>
      </header>
      <div className="relative flex items-center gap-4 p-5 sm:p-7 text-white bg-[#0b0e17] isolate">
        <img src={current.photo} alt="" onError={(e) => { e.currentTarget.hidden = true; }}
          className="absolute inset-0 -z-10 h-full w-full object-cover opacity-25" />
        <GamerCharacter rank={equipped} size="lg" animate={!previewOpen} />
        <div className="min-w-0 flex-1">
          <div className="text-xs font-bold text-[#ffce7a]">Rank {current.rank} · {current.label} · {score.toLocaleString()} XP</div>
          <h3 className="text-xl sm:text-3xl truncate font-extrabold mt-1">{user.characterName || equipped.auraName}</h3>
          <p className="text-xs mt-1 text-white/80">{equipped.auraName} aura · {current.gameTitle}</p>
          <button className="inline-flex items-center gap-2 text-xs font-bold rounded-full bg-white text-black px-3 py-2 mt-3"
            onClick={() => onPreview(equipped)}>
            <Play size={14}/> View aura
          </button>
        </div>
      </div>
      <div className="space-y-5 p-4 sm:p-6">
        <section className="space-y-3">
          <h3 className="font-bold">{next ? 'Next rank · ' + next.rank + ' ' + next.label : 'SSS · Maximum rank reached'}</h3>
          {next && [['XP', score, next.minScore], ['Completed games', completedCount, next.minGames]].map(([label, value, goal]) => (
            <div key={label}>
              <div className="flex justify-between text-xs font-bold mb-1.5">
                <span>{label}</span>
                <span>{value >= goal && '✓ '}{value.toLocaleString()} / {goal.toLocaleString()}</span>
              </div>
              <progress className="w-full block h-2 accent-[#dc9019]" aria-label={label} value={Math.min(value, goal)} max={goal}/>
            </div>
          ))}
          <p className="text-xs opacity-80">Each rank requires both XP and three more distinct games marked Played.</p>
          {syncError && <p role="status" className="text-xs font-bold">Rank sync failed. Retrying in a minute.</p>}
        </section>
        <dl className={'grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-2xl border ' + panel}>
          {[['Games', journeys.length], ['Completed', completedCount], ['Chapters', counts.chapters],
            ['Hours played', Number(totalHours.toFixed(2))]].map(([label,value]) => (
            <div key={label}>
              <dt className="text-xs opacity-75">{label}</dt>
              <dd className="text-xl font-bold">{value}</dd>
            </div>
          ))}
        </dl>
        <details className={'rounded-2xl border p-4 text-sm ' + panel}>
          <summary className="cursor-pointer font-bold">XP breakdown · {score.toLocaleString()} XP</summary>
          {REWARDS.map(({key, label, xp}) => (
            <div key={key} className="flex justify-between text-xs mt-3 gap-3">
              <span>{label}</span><span>{counts[key]} × {xp.toLocaleString()} XP</span>
            </div>
          ))}
          <p className="mt-3 text-xs opacity-75">Rewards reflect saved activity. Changes and removals can lower XP. Each game and named chapter counts once.</p>
        </details>
        <details className={'rounded-2xl border p-4 text-sm ' + panel}>
          <summary className="cursor-pointer font-bold">XP leaderboard</summary>
          <p className="my-2 text-xs opacity-75">Top 10 and your place · Updates every 5 minutes</p>
          {boardError ? <p role="status">Couldn’t refresh the leaderboard.</p> : !board && <p>Loading…</p>}
          {board?.map(row => (
            <div key={row.place} className={'flex justify-between gap-2 text-xs py-2 ' + (row.me ? 'font-bold' : '')}>
              <span>#{row.place} · {row.player}</span>
              <span>{row.rank} · {row.games} games · {row.xp.toLocaleString()} XP</span>
            </div>
          ))}
        </details>
        <form className="flex gap-2 items-end" onSubmit={(event) => {
          event.preventDefault();
          if (!saving) save({characterName: name.trim()});
        }}>
          <label className="flex-1 min-w-0 text-xs font-semibold">
            Character name
            <input maxLength={24} value={name} onChange={(e) => setName(e.target.value)}
              placeholder={equipped.auraName} className={'mt-1 block w-full px-3 py-2 rounded-xl text-base border ' + panel} />
          </label>
          <button disabled={saving || name.trim() === (user.characterName || '')}
            className="rounded-xl px-4 h-10 bg-[#E5A035] text-black font-bold text-sm disabled:opacity-50">Save</button>
        </form>
        {error && <p role="alert" className="text-sm font-bold">{error}</p>}
        <section>
          <div className="flex flex-wrap items-center justify-between mb-3 gap-2">
            <h3 className="font-bold">Aura collection</h3>
            <button disabled={saving || !user.outfitId} aria-pressed={!user.outfitId}
              onClick={() => save({outfitId: ''})} className="text-xs underline underline-offset-4 disabled:no-underline">
              {user.outfitId ? 'Follow my current rank' : 'Following current rank'}
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {RANK_TIERS.map((tier,i) => {
              const unlocked = i <= currentIdx;
              const selected = equipped === tier;
              return (
                <article key={tier.rank}
                  className={'rounded-2xl border overflow-hidden ' + panel + (selected ? ' ring-2 ring-[#E5A035]' : '')}>
                  <button className="relative w-full block bg-[#060914] disabled:cursor-default"
                    disabled={!unlocked} onClick={() => onPreview(tier)}
                    aria-label={'View rank ' + tier.rank + ' aura'}>
                    <img loading="lazy" src={tier.poster} alt="" width="360" height="448"
                      className={'mx-auto object-contain h-36 sm:h-48 w-full ' + (unlocked ? '' : 'opacity-45 grayscale')} />
                    <span className="absolute top-2 right-2 rounded-full bg-black/80 p-1.5 text-white">
                      {unlocked ? <Play size={14}/> : <Lock size={14}/>}
                    </span>
                  </button>
                  <div className="p-2 sm:p-3">
                    <h4 className="text-xs font-extrabold break-words">{tier.rank} · {tier.label}</h4>
                    <p className="text-[11px] opacity-75 mt-1">{tier.minScore.toLocaleString()} XP · {tier.minGames} games</p>
                    {unlocked && <div className="mt-2 flex items-center gap-1">
                      <button disabled={saving || selected} aria-pressed={selected}
                        aria-label={(selected ? 'Equipped ' : 'Equip ') + tier.auraName}
                        onClick={() => save({outfitId: tier.outfitId})}
                        className="min-w-0 flex-1 rounded-xl bg-[#E5A035] text-black text-xs py-2 font-bold flex gap-1 items-center justify-center">
                        {selected && <Check size={12}/>} {selected ? 'Equipped' : 'Equip'}
                      </button>
                      {i > 0 && <button title={'Replay rank up to ' + tier.rank} aria-label={'Replay rank up to ' + tier.rank}
                        onClick={() => onPreview(tier, RANK_TIERS[i-1])}
                        className="p-2 rounded-lg hover:bg-zinc-500/15"><RotateCcw size={15}/></button>}
                    </div>}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </dialog>
  );
}
