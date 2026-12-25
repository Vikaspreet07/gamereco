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
    badgeClass: 'bg-[#808080] text-white',
    auraColor: '#808080',
    auraSecondary: '#525252',
    auraEffect: 'Faint smoke',
    auraClass: 'aura-f',
    description: 'Low-spec starter PC journey. Add and play games to climb the ranks.',
  },
  {
    rank: 'E',
    label: 'Initiate',
    minScore: 30,
    gameTitle: 'Terraria',
    photo: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/105600/header.jpg',
    badgeClass: 'bg-[#32CD32] text-[#141414]',
    auraColor: '#32CD32',
    auraSecondary: '#16A34A',
    auraEffect: 'Small floating particles',
    auraClass: 'aura-e',
    description: 'First spark of power. Small green energy particles rise around your vault.',
  },
  {
    rank: 'D',
    label: 'Apprentice',
    minScore: 80,
    gameTitle: 'Portal 2',
    photo: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/620/header.jpg',
    badgeClass: 'bg-[#0088FF] text-white',
    auraColor: '#0088FF',
    auraSecondary: '#00D4FF',
    auraEffect: 'Flowing energy',
    auraClass: 'aura-d',
    description: 'Classic PC adventurer with steady flowing blue energy.',
  },
  {
    rank: 'C',
    label: 'Adventurer',
    minScore: 150,
    gameTitle: "Assassin's Creed II",
    photo: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/33230/header.jpg',
    badgeClass: 'bg-[#A020F0] text-white',
    auraColor: '#A020F0',
    auraSecondary: '#D946EF',
    auraEffect: 'Pulsating flames',
    auraClass: 'aura-c',
    description: 'Story explorer. Pulsating purple flames surround your profile.',
  },
  {
    rank: 'B',
    label: 'Veteran',
    minScore: 250,
    gameTitle: "Assassin's Creed Valhalla",
    photo: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2208920/header.jpg',
    badgeClass: 'bg-[#FF1744] text-white',
    auraColor: '#FF1744',
    auraSecondary: '#FF5252',
    auraEffect: 'Aggressive flames and sparks',
    auraClass: 'aura-b',
    description: 'Seasoned warrior radiating aggressive crimson flames and sparks.',
  },
  {
    rank: 'A',
    label: 'Elite',
    minScore: 380,
    gameTitle: 'Red Dead Redemption 2',
    photo: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1174180/header.jpg',
    badgeClass: 'bg-[#FF8C00] text-[#141414]',
    auraColor: '#FF8C00',
    auraSecondary: '#FFB300',
    auraEffect: 'Explosive energy waves',
    auraClass: 'aura-a',
    description: 'High-tier AAA connoisseur with explosive orange energy waves.',
  },
  {
    rank: 'S',
    label: 'Legend',
    minScore: 540,
    gameTitle: 'Dark Souls III',
    photo: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/374320/header.jpg',
    badgeClass: 'bg-[#FFD700] text-[#141414]',
    auraColor: '#FFD700',
    auraSecondary: '#FFF099',
    auraEffect: 'Golden lightning and divine glow',
    auraClass: 'aura-s',
    description: 'Fearless challenger surrounded by golden lightning and divine glow.',
  },
  {
    rank: 'SS',
    label: 'Mythic',
    minScore: 740,
    gameTitle: 'Sekiro: Shadows Die Twice',
    photo: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/814380/header.jpg',
    badgeClass: 'bg-[#100010] text-[#FF003C] border border-[#FF003C]',
    auraColor: '#FF003C',
    auraSecondary: '#100010',
    auraEffect: 'Dark lightning and shadow flames',
    auraClass: 'aura-ss',
    description: 'Master of precision. Dark lightning and crimson shadow flames.',
  },
  {
    rank: 'SSS',
    label: 'Devil Rank',
    minScore: 980,
    gameTitle: 'Devil May Cry 5',
    photo: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/601150/header.jpg',
    badgeClass: 'bg-gradient-to-r from-[#FF0080] via-[#FFFFFF] to-[#00E5FF] text-[#141414]',
    auraColor: '#FFFFFF',
    auraSecondary: '#FF0080',
    auraEffect: 'Cosmic energy, floating shards & reality distortion',
    auraClass: 'aura-sss',
    description: 'Supreme Devil Rank — cosmic white + RGB rainbow reality distortion.',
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
