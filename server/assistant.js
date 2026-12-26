import { computeGamerRank, RANK_TIERS, REWARDS } from '../src/utils/gamerRank.js';

const normalize = value => String(value || '').normalize('NFKC').toLowerCase()
  .replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const includesPhrase = (text, phrase) => !!phrase && (' ' + text + ' ').includes(' ' + phrase + ' ');
const number = n => Number(n || 0).toLocaleString('en-US', {maximumFractionDigits: 1});
const hours = game => number(game.hoursPlayed) + ' h';
const nameOf = game => '**' + game.title + '**';
const progress = g => nameOf(g) + ' · ' + g.status + ' · ' + (g.progress || 0) + '% · ' + hours(g);
const byHours = (a,b) => b.hoursPlayed - a.hoursPlayed;
const sameGame = (a,b) => (a.steamAppId && Number(a.steamAppId) === Number(b.steamAppId))
  || normalize(a.title) === normalize(b.title);
const list = (rows, format, limit = 6) => rows.slice(0, limit).map(g => '• ' + format(g)).join('\n')
  + (rows.length > limit ? '\nAnd ' + (rows.length - limit) + ' more.' : '');

function mentionedGames(text, games) {
  // Prefer a complete title, including numbers and subtitles, over a shared first word.
  const full = games.filter(g => includesPhrase(text, normalize(g.title)));
  if (full.length) return full.filter(g => !full.some(other => other !== g &&
    normalize(other.title) !== normalize(g.title) && includesPhrase(normalize(other.title), normalize(g.title))));
  const words = text.split(' ').filter(w => w.length >= 4 &&
    !/^(game|games|playing|played|time|last|next|show|story|world|order|play|notes|open|first|dark|rank|session|progress|more|hours|help|review|level|about|with|reviews|after|what|have|like|most|best|when|where|into|wild|from)$/.test(w));
  if (!words.length) return [];
  const scored = games.map(g => [g, words.filter(w => includesPhrase(normalize(g.title), w)).length]);
  const best = Math.max(0, ...scored.map(([,score]) => score));
  return best ? scored.filter(([,score]) => score === best).map(([game]) => game) : [];
}

function rankAnswer(q, games) {
  const { current, next, score, completedCount, counts } = computeGamerRank(games);
  if (/\b(all ranks|rank list|rank chart|rank system|rank table|tiers|all auras)\b/.test(q)) {
    return list(RANK_TIERS, t => '**' + t.rank + ' · ' + t.label + '** — ' + number(t.minScore)
      + ' XP · ' + t.minGames + ' games · ' + t.auraName, 8);
  }
  const targetCode = q.match(/\b(?:rank|reach|unlock|to|get) (sss|ss|s|a|b|c|d|e)\b|\b(sss|ss|s|a|b|c|d|e) (?:rank|tier|aura)\b/);
  const target = RANK_TIERS.find(t => t.rank.toLowerCase() === (targetCode?.[1] || targetCode?.[2]));
  if (/\bauras?\b/.test(q)) {
    const tier = target || current;
    return '**' + tier.rank + ' · ' + tier.auraName + '**\n' + tier.description
      + '\nUnlock at ' + number(tier.minScore) + ' XP and ' + tier.minGames + ' distinct completed games.';
  }
  if (/\b(earn|gain|get|rewards?|breakdown|farm|increase|more|how to|fast|points)\b/.test(q) && !target) {
    return '**XP breakdown · ' + number(score) + ' XP**\n'
      + list(REWARDS, r => r.label + ' · +' + number(r.xp) + ' × ' + counts[r.key])
      + '\nEach reward counts once per game or named chapter. Mark a Played game “Journey finished” to earn the journey bonus.';
  }
  const headline = '**' + current.rank + ' · ' + current.label + '** — ' + number(score) + ' XP · ' + completedCount + ' distinct games completed.';
  const goal = target || next;
  if (!goal) return headline + '\nYou’ve unlocked the highest rank.';
  const xp = Math.max(0, goal.minScore - score);
  const left = Math.max(0, goal.minGames - completedCount);
  const needs = [xp && number(xp) + ' more XP', left && left + ' more distinct ' + (left === 1 ? 'game' : 'games') + ' marked Played'].filter(Boolean);
  return headline + '\n**' + goal.rank + ' · ' + goal.label + '** requires ' + number(goal.minScore) + ' XP and ' + goal.minGames + ' games.\n'
    + (needs.length ? 'You need ' + needs.join(' and ') + '.' : 'You’ve already unlocked this rank.');
}

function sagaAnswer(q, sagas) {
  const title = s => s.title.split(' — ')[0];
  const match = sagas.find(s => includesPhrase(q, normalize(title(s)).replace(/^the /, ''))
    || s.steps.some(step => includesPhrase(q, normalize(step.title))));
  if (!match) return 'Choose a series for its play order.\n' + list(sagas, title);
  const next = match.steps.find(step => !step.completed);
  return '**' + title(match) + '** · ' + match.steps.filter(s => s.completed).length + '/' + match.steps.length + ' checked off\n'
    + (next ? 'Next unchecked game — ' + next.title : 'Every step is complete.')
    + '\n' + match.steps.map(s => (s.completed ? '✓ ' : '') + s.order + '. ' + s.title + (s.hours ? ' · ~' + s.hours + ' h' : '')).join('\n');
}

const help = 'Try a question about your games, for example\n'
  + '• What’s my next rank?\n• How can I earn XP?\n• What did I play most?\n• Show my last session\n'
  + '• What should I play next?\n• Witcher play order\n• Find Portal 2\n'
  + 'For a specific game, ask “How far am I in Elden Ring?” or “Show my notes for Valhalla”.';

function gameInfo(game) {
  const facts = [game.genre, game.developer, game.releaseDate, game.platform, game.metacritic && 'Metacritic ' + game.metacritic + '/100'];
  return (game.status ? progress(game) : nameOf(game)) + '\n' + facts.filter(Boolean).join(' · ')
    + (game.description ? '\n' + game.description.slice(0, 450) : '');
}

function sessionAnswer(games) {
  const logs = games.flatMap(g => (g.logs || []).map(entry => ({...entry, game: g.title})))
    .sort((a,b) => String(b.date).localeCompare(String(a.date)));
  if (!logs.length) return 'No sessions logged yet. Open a journey and add a timeline entry.';
  return '**' + logs.length + ' logged ' + (logs.length === 1 ? 'session' : 'sessions') + '** · latest first\n'
    + list(logs, l => [l.date, l.game, l.title, l.hoursAdded && '+' + number(l.hoursAdded) + ' h'].filter(Boolean).join(' · '), 4)
    + (logs[0].note ? '\nLast note — ' + logs[0].note.slice(0, 250) : '');
}

export async function answerAssistant({ message, contextId, journeys, catalog, sagas, search }) {
  const q = normalize(message);
  const inVault = game => journeys.find(j => sameGame(game, j));
  const library = [...journeys, ...catalog.filter(g => !inVault(g))];
  const playing = journeys.filter(j => j.status === 'playing');
  const played = journeys.filter(j => j.status === 'played');
  const queue = journeys.filter(j => j.status === 'upcoming');
  const answer = (reply, suggestions = [], focus) => ({
    reply,
    suggestions: suggestions.slice(0, 3).map(g => ({
      title: g.title, steamAppId: g.steamAppId, coverImage: g.coverImage, genre: g.genre,
      inVault: !!inVault(g),
    })),
    contextId: focus?.id || null,
  });
  const previous = contextId ? journeys.find(j => j.id === contextId) : null;
  const games = mentionedGames(q, library);
  const followUp = /\b(it|its|that game|this game|that one|this one)\b/.test(q)
    || /^(and |what about )?(hours|progress|notes|rating|my notes|sessions|details|review|how long|tell me more)$/.test(q);
  const game = games.length === 1 ? games[0] : !games.length && followUp ? previous : null;
  const vaultGame = game && inVault(game);

  if (/^(hi|hey|hello|hello there|hey gamereco|help|commands|menu|what can you do|how to use|how do i use gamereco)$/.test(q)) return answer(help);
  if (/^(thanks|thank you|ok|okay|cool)$/.test(q)) return answer('You’re welcome! Ask me about your next rank or pick another question below.');
  if (/\b(how (do i|can i|to)|help me) (add|track|log|save|create)\b/.test(q)) {
    return answer('Choose **Add journey**, search for a game and select its status. Open its card to update hours, progress, notes or chapters. Save your changes to update your rank.');
  }
  if (/\b(sagas?|play order|story order|release order|order to play|which order|what order|where (do i |to |should i )?start|series order)\b/.test(q)) {
    return answer(sagaAnswer(q, sagas));
  }
  if (/\b(how long|how many hours|time to)\b/.test(q) && /\b(beat|finish|complete)\b/.test(q)) {
    const steps = sagas.flatMap(s => s.steps);
    const matches = mentionedGames(q, steps);
    const step = matches.length === 1 ? matches[0] : game && steps.find(s => sameGame(game,s));
    return answer(step?.hours ? nameOf(step) + ' takes about **' + step.hours + ' hours** according to the saga guide. Your time may vary.'
      : 'I don’t have a completion estimate for that title. Try the full name of a game in Sagas.', [], vaultGame);
  }
  if (/\b(ranks?|xp|auras?|tiers?|level up|rewards?|promotion|rankings?|sss|ss)\b/.test(q) && !/^(search|find) /.test(q)) {
    return answer(rankAnswer(q, journeys));
  }
  if (/\b(compare|vs|versus)\b/.test(q)) {
    const names = q.replace(/^compare /, '').split(/ (?:and|vs|versus|with) /);
    const pair = names.map(part => mentionedGames(part, journeys));
    if (pair.length !== 2 || pair.some(p => p.length !== 1) || pair[0][0] === pair[1][0]) {
      return answer('Name two different games from your vault, like “Compare Valhalla and Elden Ring”.');
    }
    return answer(pair.map(([g]) => progress(g) + (g.rating ? ' · ' + g.rating + '/5' : ' · unrated')).join('\n'));
  }
  if (/\b(recommend|suggest|recommendations|suggestions|play next|should i play|what to play|pick a game|something like|games like|similar to|what next)\b/.test(q)) {
    const similar = /\b(like|similar to)\b/.test(q);
    if (similar && !game) return answer('Name one game in your vault so I can match its genre.');
    const genre = q.match(/\b(rpg|adventure|action|strategy|racing|sports|horror|puzzle|open world|shooter|simulation|indie)\b/)?.[1];
    const tags = (g) => normalize(g.genre).split(' ').filter(Boolean);
    const source = similar ? game : [...played].sort((a,b) => b.rating - a.rating).find(g => g.rating > 0);
    const sourceTags = new Set(tags(source || {}));
    const similarity = g => {
      const other = new Set(tags(g));
      const common = [...other].filter(t => sourceTags.has(t)).length;
      return common / (sourceTags.size + other.size - common || 1);
    };
    const eligible = g => (!genre || includesPhrase(normalize(g.genre), genre))
      && (!similar || (!sameGame(game,g) && similarity(g) > 0));
    const picks = [...queue, ...catalog.filter(g => !inVault(g))].filter(eligible)
      .sort((a,b) => similarity(b) - similarity(a) || Number(!!inVault(b)) - Number(!!inVault(a)));
    const pick = !similar && !genre && queue.length ? queue[0] : picks[0];
    if (!pick) return answer('No matching games in your queue or the built-in collection. Try “Find” followed by a game title to search Steam.');
    const reason = source && similarity(pick) ? 'It shares a genre with ' + nameOf(source) + '.'
      : inVault(pick) ? 'It’s already in your Upcoming queue.' : 'It’s a pick from the built-in collection.';
    return answer('Try ' + nameOf(pick) + (pick.genre ? ' · ' + pick.genre : '') + '. ' + reason, [pick], inVault(pick));
  }

  const query = message.trim().match(/^(?:please\s+)?(?:find|play|search(?: steam)?(?: for)?|look up|add|(?:give|show) me (?:info|information|details) (?:about|on|for)|tell me about|who developed|who made|details (?:of|for)|about|release date (?:of|for))\s+(.+?)[?.!]*$/i)?.[1]?.trim()
    || message.trim().match(/^when (?:was|did) (.+?) (?:release|come out|released)[?.!]*$/i)?.[1];
  const searchOnly = /^(please )?(find|search|look up|add) /.test(q);
  const lookup = async () => {
    // Never forward general chat, notes or account information to a store search.
    if (!query || query.length > 100 || /[@\n]|https?:|\b(password|email|otp|token|account|notes|sessions?|vault|secret|phone|address)\b/i.test(query)) {
      return answer('Use **Find** followed by just a game title, like “Find Portal 2”.');
    }
    let hits = [];
    let offline = false;
    try { hits = await search(query); } catch { offline = true; }
    if (!hits.length) hits = library.filter(g => includesPhrase(normalize(g.title), normalize(query))).slice(0,3);
    if (!hits.length) return answer(offline ? 'Steam is unavailable and I couldn’t find that title locally. Try again later.'
      : 'No matching game found. Try a shorter title or check the spelling.');
    return answer((offline ? 'From the local collection\n' : '') + gameInfo(hits[0]), hits, inVault(hits[0]));
  };
  if (searchOnly && !/\b(my|vault|games like|next game|longest|highest|most played)\b/.test(q)) return lookup();

  if (games.length > 1) return answer('Which game did you mean? Try the full title.\n' + list(games, nameOf));
  if ((game && !vaultGame || (!game && /\b(it|its|that game|this game)\b/.test(q))) && /\b(notes?|reviews?|sessions?|progress|my hours|my rating)\b/.test(q)) {
    return answer('Choose a game from your vault first. Ask “What am I playing?” to see your current games.');
  }
  if (/\b(logs?|sessions?|timeline|last played|recent activity|last play|where did i (stop|leave off)|last time)\b/.test(q)) {
    return answer(sessionAnswer(vaultGame ? [vaultGame] : journeys), [], vaultGame);
  }
  if (/\b(notes?|reviews?|build|goals?)\b/.test(q)) {
    const field = /\breviews?\b/.test(q) ? 'review' : 'personalNotes';
    const entries = (vaultGame ? [vaultGame] : journeys).filter(g => g[field]?.trim());
    return answer(entries.length ? list(entries, g => nameOf(g) + ' — ' + g[field].slice(0,350), 4)
      : 'Nothing saved here yet. Open your game to add a review or personal notes.', [], vaultGame);
  }
  if (game) {
    if (/\b(tips?|help|guide|where to go|what to do)\b/.test(q)) {
      return answer((game.status ? progress(game) : nameOf(game)) + '\n' + (game.personalNotes || game.logs?.[0]?.note
        || 'No saved tips yet. Add your next goal to Personal Notes so I can remind you later.'), [], vaultGame);
    }
    if (vaultGame && /\b(hours?|time|progress|how far|played|rating|score|status|rate|finished|completed|done)\b/.test(q)) {
      return answer(progress(game) + (game.rating ? ' · ' + game.rating + '/5' : ' · unrated'), [], game);
    }
    return answer(gameInfo(game), [game], vaultGame);
  }
  if (/\b(most played|longest|most time|most hours|played (the )?most|top games by hours)\b/.test(q)) {
    const ranked = journeys.filter(g => g.hoursPlayed > 0).sort(byHours);
    return answer(ranked.length ? '**Most played**\n' + list(ranked, g => nameOf(g) + ' · ' + hours(g), 5) : 'No playtime logged yet.', [], ranked[0]);
  }
  if (/\b(ratings?|rated|favourites?|favorites?|best games?|top games?|average score|avg score|highest score)\b/.test(q)) {
    const rated = journeys.filter(g => g.rating > 0).sort((a,b) => a.rating - b.rating);
    if (!/\b(lowest|worst)\b/.test(q)) rated.reverse();
    return answer(rated.length ? '**Average rating · ' + (rated.reduce((n,g) => n + g.rating,0)/rated.length).toFixed(1)
      + '/5**\n' + list(rated, g => nameOf(g) + ' · ' + g.rating + '/5', 5) : 'No ratings yet. Rate a game in your journey to see it here.', [], rated[0]);
  }
  if (/\b(closest|almost|nearly|finish next|resume|continue|left to finish)\b/.test(q)) {
    const closest = playing.filter(g => g.progress < 100).sort((a,b) => b.progress - a.progress)[0];
    return closest ? answer(progress(closest) + '\n' + number(100 - closest.progress) + '% left.' + (closest.personalNotes ? '\n' + closest.personalNotes : ''), [], closest)
      : answer('No unfinished game in Playing. Pick a game from Upcoming to start.');
  }
  if (/\b(completion rate|completion percentage|percent complete|summary|summarize|summarise|stats|statistics|overview|hours?|playtime|time spent|time have i|time did i)\b/.test(q)) {
    const total = computeGamerRank(journeys).totalHours;
    return answer('**' + journeys.length + ' games · ' + number(total) + ' hours**\n' + playing.length + ' Playing · '
      + played.length + ' Played · ' + queue.length + ' Upcoming\n' + (journeys.length ? Math.round(100*played.length/journeys.length) : 0)
      + '% marked Played' + (playing.length ? '\n' + list(playing,progress,3) : ''));
  }
  const group = [
    [/\b(playing|active|progress|in progress|currently)\b/, 'Playing', playing],
    [/\b(upcoming|queue|queued|backlog|wishlist|planned|next up)\b/, 'Upcoming', queue],
    [/\b(played|finished|completed|beat|done)\b/, 'Played', played],
    [/\b(vault|library|journeys|my games|how many games|list games)\b/, 'Library', journeys],
  ].find(([pattern]) => pattern.test(q));
  if (group) {
    const [,label,items] = group;
    return answer('**' + label + ' · ' + items.length + '**\n' + (items.length ? list(items, progress) : 'No games here yet.'), [], items.length === 1 ? items[0] : null);
  }
  if (query) return lookup();
  return answer('I couldn’t match that question. To search Steam, type **Find** followed by the title.\n\n' + help);
}
