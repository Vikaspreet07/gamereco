import test from 'node:test';
import assert from 'node:assert/strict';
import { answerAssistant } from '../server/assistant.js';
import { SEED_JOURNEYS } from '../server/db.js';
import { DEFAULT_SAGAS } from '../server/sagas.js';

const catalog = [{title: 'Cyberpunk 2077', genre: 'RPG', steamAppId:1091500}];
const ask = (message, extra = {}) => answerAssistant({
  journeys: SEED_JOURNEYS, catalog, sagas: DEFAULT_SAGAS, message,
  search: async () => { throw new Error('offline'); }, ...extra,
});

test('summary, status filters, completion, playtime and ratings use actual journeys', async () => {
  for (const [message, pattern] of [
    ['Summarize my vault', /258 hours/], ['How many hours have I played?', /258 hours/],
    ['What am I playing?', /Valhalla.*64%/], ['Show completed games', /Played · 2/],
    ['My backlog', /Shadows/], ['Most played games', /ELDEN RING.*118 h/],
    ['My average rating', /4.8\/5/], ['My last session', /Ravensthorpe/],
    ['What should I finish next?', /36% left/], ['How do I add a game?', /Add journey/],
    ['What can you do?', /next rank/],
  ]) assert.match((await ask(message)).reply, pattern, message);
  assert.match((await ask('stats', {journeys:[]})).reply, /0 games · 0 hours/);
  assert.match((await ask('Last session',{journeys:[]})).reply, /No sessions/);
});

test('XP, distinct game gates, rewards and auras use the shared rank rules', async () => {
  assert.match((await ask('My next rank')).reply, /1 more distinct game marked Played/);
  assert.match((await ask('How do I earn XP?')).reply, /Journey finished · \+1,000/);
  assert.match((await ask('How do I reach SSS?')).reply, /50,000 XP and 21 games/);
  assert.match((await ask('Show all ranks')).reply, /SSS · Legend/);
  assert.match((await ask('My aura')).reply, /Awakening/);
  assert.match((await ask('Next rank',{journeys:[]})).reply, /500 more XP and 3 more distinct games/);
});

test('titles, comparisons and follow-ups stay within the current vault', async () => {
  const first = await ask('How far am I in Valhalla?');
  assert.match(first.reply, /64%/);
  assert.match((await ask('What about its hours?', {contextId:first.contextId})).reply, /46 h/);
  assert.match((await ask('Show my notes for it', {contextId:first.contextId})).reply, /Valhalla/);
  assert.match((await ask('My notes')).reply, /East Anglia/);
  assert.doesNotMatch((await ask('Show my notes for it',{journeys:[],contextId:first.contextId})).reply,/Valhalla/);
  assert.match((await ask('Compare Valhalla and Elden Ring')).reply,/46 h[\s\S]+118 h/);
  assert.match((await ask("My progress in Assassin's Creed")).reply,/Which game/);
  const details = await ask('Tell me about Elden Ring');
  assert.equal(details.suggestions[0].inVault,true);
  assert.equal(details.suggestions[0].personalNotes,undefined);
});

test('recommendations, games like a title and saga order use real source data', async () => {
  assert.match((await ask('What should I play next?')).reply,/Shadows/);
  assert.equal((await ask('Recommend an RPG')).suggestions[0].title,'Cyberpunk 2077');
  assert.match((await ask('Games like Elden Ring')).reply,/Cyberpunk/);
  assert.match((await ask('Witcher play order')).reply,/1\. The Witcher/);
  assert.match((await ask('Show sagas')).reply,/God of War/);
  assert.match((await ask('How long to beat Red Dead Redemption 2?')).reply,/50 hours/);
  assert.match((await ask('Recommend a racing game')).reply,/No matching/);
});

test('only a title lookup calls the store and offline search never returns unrelated games', async () => {
  const queries = [];
  const search = async term => { queries.push(term); return [{title:'Portal 2', developer:'Valve'}]; };
  for (const q of ['Help', 'I need help with my password', 'my private notes', 'Search my account', 'Find a@b.com', 'Next rank', 'unknown question?']) {
    await ask(q, {search});
  }
  const result = await ask('Search Steam for Portal 2?', {search});
  assert.match(result.reply,/Valve/);
  assert.deepEqual(queries,['Portal 2']);
  assert.match((await ask('Find Elden Ring')).reply,/ELDEN RING/);
  assert.equal((await ask('Find Nonexistent Game')).suggestions.length,0);
});
