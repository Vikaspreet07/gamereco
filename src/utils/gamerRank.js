const HARDCORE_KEYWORDS = [
  'elden ring',
  'dark souls',
  'sekiro',
  'bloodborne',
  'demon',
  'lies of p',
  'nioh',
  'hollow knight',
  'cuphead',
  'armored core',
  'sifu',
  'monster hunter',
  'returnal',
  'devil may cry',
  'celeste',
  'hades',
  'doom eternal',
  'ghostrunner',
  'ninja gaiden',
  'black myth',
  'wukong',
];

export const RANK_TIERS = [
  {
    rank: 'F',
    label: 'Rookie',
    minScore: 0,
    gameTitle: 'Stardew Valley',
    photo: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/413150/header.jpg',
    badgeClass: 'bg-zinc-600 text-white',
    description: 'Low-spec starter PC journey. Add and play games to climb the ranks.',
  },
  {
    rank: 'D',
    label: 'Apprentice',
    minScore: 50,
    gameTitle: 'Portal 2',
    photo: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/620/header.jpg',
    badgeClass: 'bg-stone-500 text-white',
    description: 'Classic PC adventurer. Your library is starting to take shape.',
  },
  {
    rank: 'C',
    label: 'Adventurer',
    minScore: 120,
    gameTitle: "Assassin's Creed II",
    photo: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/33230/header.jpg',
    badgeClass: 'bg-sky-600 text-white',
    description: 'Story explorer. Completing campaigns and logging real hours.',
  },
  {
    rank: 'B',
    label: 'Veteran',
    minScore: 220,
    gameTitle: "Assassin's Creed Valhalla",
    photo: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2208920/header.jpg',
    badgeClass: 'bg-emerald-600 text-white',
    description: 'Seasoned warrior across massive open-world sagas.',
  },
  {
    rank: 'A',
    label: 'Elite',
    minScore: 350,
    gameTitle: 'Red Dead Redemption 2',
    photo: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1174180/header.jpg',
    badgeClass: 'bg-indigo-600 text-white',
    description: 'High-tier AAA connoisseur with serious story completions.',
  },
  {
    rank: 'S',
    label: 'Legend',
    minScore: 500,
    gameTitle: 'Dark Souls III',
    photo: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/374320/header.jpg',
    badgeClass: 'bg-[#E5A035] text-[#141414]',
    description: 'Fearless challenger conquering demanding worlds.',
  },
  {
    rank: 'SS',
    label: 'Mythic',
    minScore: 700,
    gameTitle: 'Sekiro: Shadows Die Twice',
    photo: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/814380/header.jpg',
    badgeClass: 'bg-orange-600 text-white',
    description: 'Master of precision, high-difficulty bosses, and deep sagas.',
  },
  {
    rank: 'SSS',
    label: 'Devil Rank',
    minScore: 950,
    gameTitle: 'Devil May Cry 5',
    photo: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/601150/header.jpg',
    badgeClass: 'bg-gradient-to-r from-red-600 via-[#E5A035] to-red-600 text-white',
    description: 'Supreme Devil Rank — conquered the hardest games in the world.',
  },
];

export function isDifficultGame(game) {
  const title = String(game?.title || '').toLowerCase();
  const genre = String(game?.genre || '').toLowerCase();
  const notes = String(game?.personalNotes || '').toLowerCase();
  return (
    HARDCORE_KEYWORDS.some((kw) => title.includes(kw)) ||
    genre.includes('souls') ||
    notes.includes('hard') ||
    notes.includes('nightmare') ||
    notes.includes('difficult')
  );
}

export function computeGamerRank(journeys = []) {
  let score = 0;
  let difficultCount = 0;
  let completedCount = 0;
  let totalHours = 0;

  for (const g of journeys) {
    const hrs = Math.max(0, Number(g.hoursPlayed) || 0);
    totalHours += hrs;

    const hard = isDifficultGame(g);
    if (hard) difficultCount += 1;

    if (g.status === 'played') {
      completedCount += 1;
      score += hard ? 180 : 95;
    } else if (g.status === 'playing') {
      score += hard ? 110 : 55;
    } else {
      score += 15;
    }

    score += Math.min(120, Math.round(hrs * 1.5));
  }

  // Bonus for conquering multiple difficult games
  score += difficultCount * 60;

  let currentIdx = 0;
  for (let i = 0; i < RANK_TIERS.length; i += 1) {
    if (score >= RANK_TIERS[i].minScore) {
      currentIdx = i;
    }
  }

  const current = RANK_TIERS[currentIdx];
  const next = RANK_TIERS[currentIdx + 1] || null;
  const progressPct = next
    ? Math.min(
        100,
        Math.round(((score - current.minScore) / (next.minScore - current.minScore)) * 100)
      )
    : 100;

  return {
    score,
    difficultCount,
    completedCount,
    totalHours,
    current,
    next,
    progressPct,
    currentIdx,
  };
}
