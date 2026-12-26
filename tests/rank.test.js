import test from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { computeGamerRank, equippedTier, rankSteps, getTierIndex, SYNC_MS, LEADERBOARD_MS, RANK_TIERS } from '../src/utils/gamerRank.js';

test('all rank loops, portraits and promotions are present and unique', () => {
  const urls = new Set();
  assert.deepEqual(RANK_TIERS.map(t => t.rank), ['E','D','C','B','A','S','SS','SSS']);
  for (const [index, tier] of RANK_TIERS.entries()) {
    assert.equal(Boolean(tier.promotion), index > 0);
    for (const url of [tier.poster, tier.video, tier.promotion].filter(Boolean)) {
      const size = statSync(new URL('../public' + url, import.meta.url)).size;
      assert.ok(size > 1000 && size <= 200000, url);
      assert.ok(!urls.has(url));
      urls.add(url);
    }
  }
});

test('each promotion needs both XP and three additional distinct games', () => {
  assert.deepEqual(RANK_TIERS.map(t => t.minScore), [0,500,1500,3000,5000,10000,20000,50000]);
  assert.deepEqual(RANK_TIERS.map(t => t.label), ['Beginner','Rookie','Explorer','Adventurer','Veteran','Elite','Master','Legend']);
  for (const [i,t] of RANK_TIERS.entries()) {
    assert.equal(t.minGames, i * 3);
    assert.equal(getTierIndex(t.minScore, i * 3), i);
    if (i) {
      assert.equal(getTierIndex(t.minScore - 1, 100), i - 1);
      assert.equal(getTierIndex(100000, i * 3 - 1), i - 1);
    }
  }
  assert.equal(SYNC_MS, 60000);
  assert.equal(LEADERBOARD_MS, 300000);
});

test('each activity earns its own reward once per game or named chapter', () => {
  const game = { title: 'My Game', status: 'played', progress: 100, journeyFinished: true,
    review: 'Great!', logs: [{title:'Act I',chapterCompleted:true},{title:' ACT  i ',chapterCompleted:true}] };
  const result = computeGamerRank([game,{...game,title:' my  GAME ', steamAppId:12},{...game,title:'Alias',steamAppId:12}]);
  assert.deepEqual(result.counts,{chapters:1,games:1,journeys:1,reviews:1,perfect:1});
  assert.equal(result.score, 1900);
  assert.equal(computeGamerRank([{...game, review:' ', progress:99, journeyFinished:false, logs:[]}]).score,500);
  assert.equal(computeGamerRank([{...game, status:'playing', review:' ', progress:70}]).score,50);
  assert.equal(computeGamerRank([{title:'X',personalNotes:'notes',logs:[{title:'day 1'}],hoursPlayed:200}]).score,0);
  assert.equal(computeGamerRank([game,{...game,title:'Second'}]).current.rank,'E');
  assert.equal(computeGamerRank([game,{...game,title:'Second'},{...game,title:'Third'}]).current.rank,'D');
});

test('multi-level jumps include each intermediate promotion exactly once', () => {
  const [e,d,c,b] = RANK_TIERS;
  assert.deepEqual(rankSteps(e,b),[d,c,b]);
  assert.deepEqual(rankSteps(null,c),[]);
  assert.deepEqual(rankSteps(c,c),[]);
  assert.deepEqual(rankSteps(d,e),[]);
});

test('only unlocked outfits can override the current tier', () => {
  const [e,d,c] = RANK_TIERS;
  assert.equal(equippedTier(e.outfitId,1),e);
  assert.equal(equippedTier(c.outfitId,1),d);
  assert.equal(equippedTier('',1),d);
  assert.equal(equippedTier('unknown',1),d);
});
