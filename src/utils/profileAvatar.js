const CHARACTER_AVATARS = [
  {
    keywords: ['ezio', 'altair', 'altaïr', 'assassin', 'creed', 'connor', 'edward', 'bayek', 'kassandra', 'eivor', 'basim', 'naoe', 'yasuke', 'vikas'],
    title: "Assassin's Creed",
    url: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2208920/header.jpg',
  },
  {
    keywords: ['geralt', 'witcher', 'ciri', 'yennefer'],
    title: 'The Witcher 3',
    url: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/292030/header.jpg',
  },
  {
    keywords: ['arthur', 'morgan', 'john', 'marston', 'red', 'dead', 'cowboy'],
    title: 'Red Dead Redemption 2',
    url: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1174180/header.jpg',
  },
  {
    keywords: ['elden', 'tarnished', 'malenia', 'souls', 'dark'],
    title: 'ELDEN RING',
    url: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1245620/header.jpg',
  },
  {
    keywords: ['kratos', 'atreus', 'god', 'war', 'sparta'],
    title: 'God of War',
    url: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1593500/header.jpg',
  },
  {
    keywords: ['cyber', 'punk', 'night', 'johnny', 'silverhand'],
    title: 'Cyberpunk 2077',
    url: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1091500/header.jpg',
  },
  {
    keywords: ['master', 'chief', 'halo', 'spartan'],
    title: 'Halo Infinite',
    url: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/1240440/header.jpg',
  },
  {
    keywords: ['leon', 'resident', 'evil', 'chris', 'jill'],
    title: 'Resident Evil 4',
    url: 'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/2050650/header.jpg',
  },
];

/**
 * Matches a player's profile name to the best-fitting iconic game artwork.
 */
export function getProfileAvatarForName(name = '') {
  const lower = String(name || '').trim().toLowerCase();
  for (const entry of CHARACTER_AVATARS) {
    if (entry.keywords.some((kw) => lower.includes(kw))) {
      return entry.url;
    }
  }
  // Deterministic fallback across curated game artworks based on name hash
  let hash = 0;
  for (let i = 0; i < lower.length; i += 1) {
    hash = (hash * 31 + lower.charCodeAt(i)) >>> 0;
  }
  return CHARACTER_AVATARS[hash % CHARACTER_AVATARS.length].url;
}
