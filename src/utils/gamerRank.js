export const RANK_TIERS = [
  {
    rank: 'E',
    auraName: 'Awakening',
    label: 'Beginner',
    minScore: 0,
    gameTitle: 'Terraria',
    photo: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/105600/header.jpg',
    badgeClass: 'bg-[#32CD32] text-[#141414]',
    auraColor: '#32CD32',
    auraSecondary: '#16A34A',
    auraEffect: 'Awakening • Small floating particles',
    auraClass: 'aura-e',
    description: 'Awakening aura — small green energy particles rise around your vault.',
  },
  {
    rank: 'D',
    auraName: 'Spirit',
    label: 'Rookie',
    minScore: 500,
    gameTitle: 'Portal 2',
    photo: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/620/header.jpg',
    badgeClass: 'bg-[#0088FF] text-white',
    auraColor: '#0088FF',
    auraSecondary: '#00D4FF',
    auraEffect: 'Spirit • Flowing energy',
    auraClass: 'aura-d',
    description: 'Spirit aura — steady flowing blue energy.',
  },
  {
    rank: 'C',
    auraName: 'Arcane',
    label: 'Explorer',
    minScore: 1500,
    gameTitle: "Assassin's Creed II",
    photo: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/33230/header.jpg',
    badgeClass: 'bg-[#A020F0] text-white',
    auraColor: '#A020F0',
    auraSecondary: '#D946EF',
    auraEffect: 'Arcane • Pulsating flames',
    auraClass: 'aura-c',
    description: 'Arcane aura — pulsating purple flames surround your profile.',
  },
  {
    rank: 'B',
    auraName: 'Bloodlust',
    label: 'Adventurer',
    minScore: 3000,
    gameTitle: "Assassin's Creed Valhalla",
    photo: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2208920/header.jpg',
    badgeClass: 'bg-[#FF1744] text-white',
    auraColor: '#FF1744',
    auraSecondary: '#FF5252',
    auraEffect: 'Bloodlust • Aggressive flames and sparks',
    auraClass: 'aura-b',
    description: 'Bloodlust aura — radiating aggressive crimson flames and sparks.',
  },
  {
    rank: 'A',
    auraName: 'Inferno',
    label: 'Veteran',
    minScore: 5000,
    gameTitle: 'Red Dead Redemption 2',
    photo: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1174180/header.jpg',
    badgeClass: 'bg-[#FF8C00] text-[#141414]',
    auraColor: '#FF8C00',
    auraSecondary: '#FFB300',
    auraEffect: 'Inferno • Explosive energy waves',
    auraClass: 'aura-a',
    description: 'Inferno aura — explosive orange energy waves.',
  },
  {
    rank: 'S',
    auraName: 'Divine',
    label: 'Elite',
    minScore: 10000,
    gameTitle: 'Dark Souls III',
    photo: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/374320/header.jpg',
    badgeClass: 'bg-[#FFD700] text-[#141414]',
    auraColor: '#FFD700',
    auraSecondary: '#FFF099',
    auraEffect: 'Divine • Golden lightning and divine glow',
    auraClass: 'aura-s',
    description: 'Divine aura — golden lightning and divine glow.',
  },
  {
    rank: 'SS',
    auraName: 'Abyssal',
    label: 'Master',
    minScore: 20000,
    gameTitle: 'Sekiro: Shadows Die Twice',
    photo: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/814380/header.jpg',
    badgeClass: 'bg-[#100010] text-[#FF003C] border border-[#FF003C]',
    auraColor: '#FF003C',
    auraSecondary: '#100010',
    auraEffect: 'Abyssal • Dark lightning and shadow flames',
    auraClass: 'aura-ss',
    description: 'Abyssal aura — dark lightning and crimson shadow flames.',
  },
  {
    rank: 'SSS',
    auraName: 'Transcendent',
    label: 'Legend',
    minScore: 50000,
    gameTitle: 'Devil May Cry 5',
    photo: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/601150/header.jpg',
    badgeClass: 'bg-gradient-to-r from-[#FF0080] via-[#FFFFFF] to-[#00E5FF] text-[#141414]',
    auraColor: '#FFFFFF',
    auraSecondary: '#FF0080',
    auraEffect: 'Transcendent • Cosmic energy, floating shards & reality distortion',
    auraClass: 'aura-sss',
    description: 'Transcendent (Devil Rank) — cosmic white + RGB rainbow reality distortion.',
  },
].map((tier, index) => {
  const code = tier.rank.toLowerCase();
  const base = '/ranks/aetherion/';
  return {
    ...tier,
    minGames: index * 3,
    outfitId: 'rank-' + code,
    poster: base + code + '.webp',
    video: base + code + '.mp4',
    promotion: index ? base + 'up-' + code + '.mp4' : null,
  };
});

export function equippedTier(outfitId, currentIdx) {
  const index = RANK_TIERS.findIndex((tier) => tier.outfitId === outfitId);
  return RANK_TIERS[index >= 0 && index <= currentIdx ? index : currentIdx];
}

// One entry may pass several thresholds. Each clip begins at the preceding tier.
export function rankSteps(from, to) {
  const start = RANK_TIERS.findIndex((tier) => tier.rank === from?.rank);
  const end = RANK_TIERS.findIndex((tier) => tier.rank === to?.rank);
  if (start < 0 || end <= start) return [];
  return RANK_TIERS.slice(start + 1, end + 1);
}

export const REWARDS = [
  { key: 'chapters', label: 'Chapter completed', xp: 50 },
  { key: 'games', label: 'Game completed', xp: 500 },
  { key: 'journeys', label: 'Journey finished', xp: 1000 },
  { key: 'reviews', label: 'Review written', xp: 100 },
  { key: 'perfect', label: '100% completion', xp: 250 },
];

export const SYNC_MS = 60_000;
export const LEADERBOARD_MS = 300_000;

export function getTierIndex(xp, games) {
  return RANK_TIERS.findLastIndex(tier => xp >= tier.minScore && games >= tier.minGames);
}

function normalize(value) {
  return String(value || '').normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ');
}

// Rebuild from saved evidence. Repeated saves and edits never add a second reward.
export function computeGamerRank(journeys = []) {
  const earned = Object.fromEntries(REWARDS.map(({key}) => [key, new Set()]));
  let totalHours = 0;
  const titles = new Map();
  for (const game of journeys) {
    if (Number(game.steamAppId) > 0) titles.set(normalize(game.title), 'steam:' + Number(game.steamAppId));
  }
  for (const game of journeys) {
    totalHours += Math.max(0, Number(game.hoursPlayed) || 0);
    const title = normalize(game.title);
    const key = Number(game.steamAppId) > 0 ? 'steam:' + Number(game.steamAppId)
      : titles.get(title) || 'title:' + (title || game.id);
    if (game.status === 'played') {
      earned.games.add(key);
      if (game.journeyFinished === true) earned.journeys.add(key);
    }
    if (game.status !== 'upcoming' && Number(game.progress) === 100) earned.perfect.add(key);
    if (normalize(game.review)) earned.reviews.add(key);
    for (const log of game.logs || []) {
      if (log.chapterCompleted === true && normalize(log.title)) {
        earned.chapters.add(JSON.stringify([key, normalize(log.title)]));
      }
    }
  }
  const counts = Object.fromEntries(REWARDS.map(({key}) => [key, earned[key].size]));
  const score = REWARDS.reduce((sum, {key,xp}) => sum + xp * counts[key], 0);
  const currentIdx = getTierIndex(score, counts.games);
  return {
    score, counts, totalHours, currentIdx, completedCount: counts.games,
    current: RANK_TIERS[currentIdx], next: RANK_TIERS[currentIdx + 1] || null,
  };
}
