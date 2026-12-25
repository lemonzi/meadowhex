/**
 * MeadowHex — Storybook Prose, World-Naming & Chronicle Generator
 *
 * Pure ES module providing deterministic pastoral world names, realm chapter
 * progression, poetic mission titles, landmark and seasonal theme lore, and
 * bespoke end-of-run Chronicles. Strictly free of Unicode emojis.
 */

const WORLD_PREFIXES = Object.freeze([
  'Alder',
  'Amber',
  'Aspen',
  'Birch',
  'Bramble',
  'Briar',
  'Cinder',
  'Clover',
  'Copper',
  'Elder',
  'Fern',
  'Gold',
  'Hazel',
  'Heather',
  'Honey',
  'Ivy',
  'Linden',
  'Maple',
  'Meadow',
  'Misty',
  'Moss',
  'Oak',
  'Rowan',
  'Silver',
  'Sun',
  'Thistle',
  'Willow',
  'Wren',
]);

const WORLD_SUFFIXES = Object.freeze([
  'brook',
  'cliff',
  'cove',
  'crest',
  'croft',
  'dale',
  'dell',
  'fen',
  'field',
  'ford',
  'glade',
  'glen',
  'haven',
  'hearth',
  'hill',
  'hollow',
  'mere',
  'mill',
  'reach',
  'ridge',
  'shire',
  'stead',
  'vale',
  'wick',
  'wood',
]);

const AWKWARD_WORLD_PAIRS = new Set([
  'Fern:fen',
  'Meadow:field',
  'Moss:shire',
  'Moss:stead',
]);

/**
 * Deterministic 32-bit integer hash (SplitMix32-style avalanche) so adjacent
 * seeds (e.g. daily date seeds) scatter cleanly across the name space.
 */
function hashSeed(seed) {
  let h;
  if (typeof seed === 'number' && Number.isFinite(seed)) {
    h = Math.trunc(seed) >>> 0;
  } else if (typeof seed === 'string' && seed.length > 0) {
    h = 2166136261 >>> 0;
    for (let i = 0; i < seed.length; i++) {
      h ^= seed.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
  } else {
    h = 0x9e3779b9 >>> 0;
  }
  h = (h + 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

function isAwkwardPair(prefix, suffix) {
  if (AWKWARD_WORLD_PAIRS.has(`${prefix}:${suffix}`)) return true;
  const lastChar = prefix[prefix.length - 1].toLowerCase();
  const firstChar = suffix[0].toLowerCase();
  if (lastChar === firstChar) return true;
  return false;
}

/**
 * Deterministically generate a pastoral storybook world name from a numeric
 * (or string) seed. Draws from 28 prefixes x 25 suffixes (600+ clean names).
 */
export function generateWorldName(seed = 1) {
  const h1 = hashSeed(seed);
  const h2 = hashSeed(h1 ^ 0x51f15e1d);

  const prefixIdx = h1 % WORLD_PREFIXES.length;
  const prefix = WORLD_PREFIXES[prefixIdx];

  let suffixIdx = h2 % WORLD_SUFFIXES.length;
  for (let step = 0; step < WORLD_SUFFIXES.length; step++) {
    const candidate = WORLD_SUFFIXES[(suffixIdx + step) % WORLD_SUFFIXES.length];
    if (!isAwkwardPair(prefix, candidate)) {
      return `${prefix}${candidate}`;
    }
  }

  return `${prefix}${WORLD_SUFFIXES[suffixIdx]}`;
}

export const REALM_CHAPTERS = Object.freeze([
  Object.freeze({
    level: 1,
    name: 'Hamlet',
    subtitle: 'A first chimney curls into the morning mist.',
  }),
  Object.freeze({
    level: 2,
    name: 'Parish',
    subtitle: 'Footpaths link cottage to orchard, bell to bell.',
  }),
  Object.freeze({
    level: 3,
    name: 'Shire',
    subtitle: 'Golden sheaves sway beneath turning timber sails.',
  }),
  Object.freeze({
    level: 4,
    name: 'Valley',
    subtitle: 'Boats drift where the river bends past mossy stone.',
  }),
  Object.freeze({
    level: 5,
    name: 'Kingdom',
    subtitle: 'Iron rails sing through quiet woodland passes.',
  }),
  Object.freeze({
    level: 6,
    name: 'Grand Realm',
    subtitle: 'A tapestry of hearth and horizon, woven by hand.',
  }),
]);

const GRAND_REALM_SUBTITLES = Object.freeze([
  'Lanterns glow from ridge to riverbend across a timeless shire.',
  'Seasons turn softly over orchards, bridges, and stone keeps.',
  'Every footpath remembers the hand that laid its quiet borders.',
  'Song and chimney smoke rise together into an endless sky.',
]);

function toRoman(num) {
  const n = Math.max(1, Math.floor(num));
  const table = [
    [1000, 'M'],
    [900, 'CM'],
    [500, 'D'],
    [400, 'CD'],
    [100, 'C'],
    [90, 'XC'],
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let remaining = n;
  let out = '';
  for (const [value, numeral] of table) {
    while (remaining >= value) {
      out += numeral;
      remaining -= value;
    }
  }
  return out;
}

/**
 * Resolve realm chapter metadata for any positive integer level.
 * Levels 1..6 return REALM_CHAPTERS entries; levels 7+ scale cleanly
 * as "Grand Realm II", "Grand Realm III", etc.
 */
export function getRealmChapter(level = 1) {
  const normalized = Number.isFinite(Number(level)) ? Math.max(1, Math.floor(Number(level))) : 1;
  if (normalized <= REALM_CHAPTERS.length) {
    return REALM_CHAPTERS[normalized - 1];
  }
  const tier = normalized - REALM_CHAPTERS.length + 1;
  const subtitle = GRAND_REALM_SUBTITLES[(tier - 2) % GRAND_REALM_SUBTITLES.length];
  return Object.freeze({
    level: normalized,
    name: `Grand Realm ${toRoman(tier)}`,
    subtitle,
  });
}

const MISSION_TITLE_POOLS = Object.freeze({
  min: Object.freeze({
    forest: Object.freeze([
      'Whispering Copse',
      'Mossy Hollow',
      'Elder Pine Ridge',
      'Amberwood Canopy',
      'Fernshade Grove',
      'Deepwood Sanctuary',
    ]),
    village: Object.freeze([
      'Lantern Quarter',
      'Cobblehearth',
      'Red-Roof Hamlet',
      'Belltower Square',
      'Chimney Row',
      'Gable End',
    ]),
    field: Object.freeze([
      'Sunlit Furrows',
      'Amber Harvest',
      'Millstone Acres',
      'Honeywheat Terrace',
      'Barley Rise',
      'Golden Patchwork',
    ]),
    river: Object.freeze([
      'Silverbrook Bend',
      'Reedwater Reach',
      'Willow Run',
      'Pebbleford Drift',
      'Kingfisher Reach',
    ]),
    rail: Object.freeze([
      'Timberline Express',
      'Highland Spur',
      'Ironbrook Crossing',
      'Cindertrack Pass',
      'Signalbox Run',
    ]),
    meadow: Object.freeze([
      'Clover Downs',
      'Larkspur Green',
      'Sunwarm Pasture',
      'Buttercup Slope',
      'Windblown Commons',
    ]),
  }),
  exact: Object.freeze({
    forest: Object.freeze([
      'Pocket Grove',
      'Sheltered Glade',
      'Quiet Thicket',
      'Lantern Copse',
      'Birchwood Stand',
    ]),
    village: Object.freeze([
      'Quiet Crossroads',
      'Courtyard Cluster',
      'Tucked-Away Lane',
      'Candlelit Corner',
      'Hearthside Nook',
    ]),
    field: Object.freeze([
      'Bespoke Terrace',
      'Walled Orchard',
      'Stone-Bound Acre',
      'Sun-Drenched Plot',
      'Hedgerow Patch',
    ]),
    river: Object.freeze([
      'Stillwater Cove',
      'Mirror Pond',
      'Stone-Arch Pool',
      'Heron Eddy',
      'Fernbank Basin',
    ]),
    rail: Object.freeze([
      'Wayside Siding',
      'Quarry Switch',
      'Lantern Halt',
      'Timber Turnout',
      'Watchman Loop',
    ]),
    meadow: Object.freeze([
      'Measured Green',
      'Shepherd Fold',
      'Quiet Clearing',
      'Wildflower Ring',
      'Sunlit Dell',
    ]),
  }),
  flag: Object.freeze({
    forest: Object.freeze([
      'Crown the Glade',
      'Seal the Timberland',
      'Frame the Deepwood',
      'Close the Canopy',
      'Bound the Old Woods',
    ]),
    village: Object.freeze([
      'Enclose the Hearth',
      'Ring the Parish',
      'Gather the Rooftops',
      'Set the Town Bounds',
      'Complete the Hamlet',
    ]),
    field: Object.freeze([
      'Frame the Valley',
      'Hedgerow Harvest',
      'Fence the Furrows',
      'Gather the Sheaves',
      'Seal the Harvest',
    ]),
    river: Object.freeze([
      'Bank the Silverbrook',
      'Bridge the Headwaters',
      'Harbor the Bend',
      'Quiet the Current',
      'Trace the Estuary',
    ]),
    rail: Object.freeze([
      'Complete the Circuit',
      'Close the Iron Loop',
      'Anchor the Line',
      'Join the Terminus',
      'Seal the Branchline',
    ]),
    meadow: Object.freeze([
      'Seal the Shire',
      'Border the Commons',
      'Embrace the Pasture',
      'Frame the Green',
      'Close the Clearing',
    ]),
  }),
  neighbor: Object.freeze({
    'field+river': Object.freeze([
      'Mill by the Weir',
      'Irrigated Furrows',
      'Waterwheel Acres',
      'Brookside Barley',
      'Floodplain Harvest',
    ]),
    'rail+village': Object.freeze([
      'Whistle-Stop Town',
      'Stationmaster Row',
      'Ironhorse Hamlet',
      'Platform & Gables',
      'Depot Commons',
    ]),
    'forest+village': Object.freeze([
      'Cottages in the Pines',
      'Woodsman Parish',
      'Hearth & Canopy',
      'Timber-Edge Hamlet',
      'Lanterns Under Boughs',
    ]),
    'field+village': Object.freeze([
      'Market & Harvest',
      'Farmstead Hamlet',
      'Threshing Square',
      'Granary Lane',
      'Millers & Cottagers',
    ]),
    'forest+river': Object.freeze([
      'Waterside Timber',
      'Willowbank Woods',
      'Moss & Current',
      'Drifting Leaves',
      'Riverbend Pines',
    ]),
    'field+forest': Object.freeze([
      'Orchard Edge',
      'Clearing & Furrow',
      'Woodland Pasture',
      'Hedgerow Timber',
      'Acorn & Wheat',
    ]),
    'rail+river': Object.freeze([
      'Trestle Crossing',
      'Iron & Current',
      'Viaduct Bend',
      'Bridgewater Line',
      'Steam Over Stone',
    ]),
    'forest+rail': Object.freeze([
      'Timberline Spur',
      'Pine-Shadow Track',
      'Deepwood Express',
      'Bough & Rail',
      'Woodland Switchback',
    ]),
    'field+rail': Object.freeze([
      'Grain Car Siding',
      'Harvest Line',
      'Silo & Track',
      'Meadowline Freight',
      'Golden Whistle-Stop',
    ]),
    default: Object.freeze([
      'Kindred Borders',
      'Meeting of Ways',
      'Neighboring Hearths',
      'Joined Horizons',
      'Shared Boundary',
    ]),
  }),
  surround: Object.freeze([
    'Crown Ring',
    'Heart of the Shire',
    'Keystone Square',
    'Sixfold Hearth',
    'Lantern at the Center',
    'Woven Crossroads',
  ]),
  fallback: Object.freeze([
    'Quiet Calling',
    'Wayfarer Task',
    'Shire Errand',
    'Gentle Promise',
  ]),
});

function pickFromPool(pool, rng) {
  if (!pool || pool.length === 0) return 'Quiet Calling';
  const rollFn = typeof rng === 'function' ? rng : Math.random;
  const raw = Number(rollFn());
  const clamped = Number.isFinite(raw) ? Math.min(0.999999999, Math.max(0, raw)) : 0;
  return pool[Math.floor(clamped * pool.length)];
}

/**
 * Pick a poetic mission title for the given mission type, primary terrain,
 * optional partner terrain (for neighbor missions), and RNG function.
 */
export function pickMissionTitle(type, terrain, partnerTerrain = null, rng = Math.random) {
  if (type === 'surround') {
    return pickFromPool(MISSION_TITLE_POOLS.surround, rng);
  }
  if (type === 'neighbor') {
    const pairKey =
      terrain && partnerTerrain ? [String(terrain), String(partnerTerrain)].sort().join('+') : '';
    const pool = MISSION_TITLE_POOLS.neighbor[pairKey] || MISSION_TITLE_POOLS.neighbor.default;
    return pickFromPool(pool, rng);
  }
  const byType = MISSION_TITLE_POOLS[type];
  if (byType && terrain && byType[terrain]) {
    return pickFromPool(byType[terrain], rng);
  }
  return pickFromPool(MISSION_TITLE_POOLS.fallback, rng);
}

export const LANDMARK_LORE = Object.freeze({
  windmill: Object.freeze({
    epigraph: 'Canvas to the breeze, grain to the hearth.',
    flavor: 'Its timber sails turn slow and steady, measuring the afternoon in golden flour.',
  }),
  ancient_oak: Object.freeze({
    epigraph: 'Rooted before the first footpath was trodden.',
    flavor: 'Generations of songbirds shelter beneath its broad boughs, anchoring the deep woods.',
  }),
  watermill: Object.freeze({
    epigraph: 'Where current meets timber, the valley hums.',
    flavor: 'Moss-clad paddles drink the silver stream, binding harvest field to flowing water.',
  }),
  station: Object.freeze({
    epigraph: 'A brass bell, a plume of steam, a warm welcome.',
    flavor: 'Travelers step onto swept platforms where iron rails meet lantern-lit gables.',
  }),
  tower: Object.freeze({
    epigraph: 'High stone watching over quiet pastures.',
    flavor: 'From its windy parapet, every winding lane and distant orchard lies in view.',
  }),
  castle: Object.freeze({
    epigraph: 'Old banners, enduring stone, gentle shelter.',
    flavor: 'Crowned in weathered stone, its banners gather every hearth for miles.',
  }),
});

export const THEME_LORE = Object.freeze({
  spring: Object.freeze({
    tagline: 'First Clover & Morning Dew',
    epigraph: 'Fresh leaves unfurl along warm lanes as the meadow wakes to birdsong.',
  }),
  autumn: Object.freeze({
    tagline: 'Amber Leaves & Harvest Hearth',
    epigraph: 'Orchards glow in copper and russet while chimney smoke drifts over reaped fields.',
  }),
  winter: Object.freeze({
    tagline: 'Hushed Snow & Candlelight',
    epigraph: 'Frost softens every roofline, and warm windows shine bright against the quiet dusk.',
  }),
  blossom: Object.freeze({
    tagline: 'Petal Drift & Sunlit Breezes',
    epigraph: 'Soft pink canopies scatter petals across stone bridges and sleeping brooks.',
  }),
  twilight: Object.freeze({
    tagline: 'Lantern Glow & Indigo Sky',
    epigraph: 'Evening settles in velvet blue while fireflies and hearth-lights trace the shire.',
  }),
});

const BIOME_CHRONICLE_META = Object.freeze({
  forest: Object.freeze({
    epithet: 'Woodland Sanctuary',
    grandEpithet: 'Ancient Canopy',
    grandThreshold: 12,
    describe: (n) => `a whispering woodland of ${n} linked tiles`,
  }),
  river: Object.freeze({
    epithet: 'River Kingdom',
    grandEpithet: 'Silverwater Realm',
    grandThreshold: 9,
    describe: (n) => `a winding silver river stretching across ${n} bends`,
  }),
  field: Object.freeze({
    epithet: 'Golden Breadbasket',
    grandEpithet: 'Amber Heartland',
    grandThreshold: 12,
    describe: (n) => `sunlit harvest fields spanning ${n} golden tiles`,
  }),
  rail: Object.freeze({
    epithet: 'Iron Frontier',
    grandEpithet: 'Grand Railway',
    grandThreshold: 9,
    describe: (n) => `an iron branchline threading ${n} scenic passes`,
  }),
  village: Object.freeze({
    epithet: 'Hearthstone Shire',
    grandEpithet: 'Lantern Commonwealth',
    grandThreshold: 12,
    describe: (n) => `a welcoming cluster of ${n} lantern-lit village tiles`,
  }),
  meadow: Object.freeze({
    epithet: 'Emerald Commons',
    grandEpithet: 'Sunlit Pastures',
    grandThreshold: 12,
    describe: (n) => `open clover meadows across ${n} tranquil tiles`,
  }),
});

const BIOME_PRIORITY = Object.freeze(['forest', 'village', 'field', 'river', 'rail', 'meadow']);

function countLandmarks(landmarksPlaced) {
  if (typeof landmarksPlaced === 'number' && Number.isFinite(landmarksPlaced)) {
    return Math.max(0, Math.floor(landmarksPlaced));
  }
  if (Array.isArray(landmarksPlaced)) {
    return landmarksPlaced.length;
  }
  if (landmarksPlaced && typeof landmarksPlaced === 'object') {
    return Object.values(landmarksPlaced).reduce(
      (sum, val) => sum + (typeof val === 'number' && Number.isFinite(val) ? val : val ? 1 : 0),
      0
    );
  }
  return 0;
}

function findDominantBiome(largestGroups) {
  if (!largestGroups || typeof largestGroups !== 'object') {
    return { terrain: null, size: 0 };
  }
  let bestTerrain = null;
  let bestSize = 0;
  for (const terrain of BIOME_PRIORITY) {
    const size = Math.max(0, Math.floor(Number(largestGroups[terrain]) || 0));
    if (size > bestSize) {
      bestSize = size;
      bestTerrain = terrain;
    }
  }
  return { terrain: bestTerrain, size: bestSize };
}

/**
 * Generate a bespoke storybook Chronicle summary for a completed (or ongoing) run.
 *
 * @param {object} stats
 * @returns {{ headline: string, epithet: string, epitaph: string }}
 */
export function generateChronicle(stats = {}) {
  const {
    worldName,
    mode = 'classic',
    score = 0,
    tilesPlaced = 0,
    levelName,
    totalMissionsDone = 0,
    flagsClosed = 0,
    perfects = 0,
    maxStreak = 0,
    largestGroups = {},
    landmarksPlaced = 0,
  } = stats || {};

  const safeName =
    typeof worldName === 'string' && worldName.trim().length > 0
      ? worldName.trim()
      : 'Unnamed Shire';
  const safeTiles = Math.max(0, Math.floor(Number(tilesPlaced) || 0));
  const safeScore = Math.max(0, Math.floor(Number(score) || 0));
  const safeMissions = Math.max(0, Math.floor(Number(totalMissionsDone) || 0));
  const safeFlags = Math.max(0, Math.floor(Number(flagsClosed) || 0));
  const safePerfects = Math.max(0, Math.floor(Number(perfects) || 0));
  const safeStreak = Math.max(0, Math.floor(Number(maxStreak) || 0));
  const safeLandmarks = countLandmarks(landmarksPlaced);
  const safeLevel =
    typeof levelName === 'string' && levelName.trim().length > 0
      ? levelName.trim()
      : REALM_CHAPTERS[0].name;

  const headline = `The Chronicle of ${safeName}`;
  const { terrain: domTerrain, size: domSize } = findDominantBiome(largestGroups);

  let epithet = 'Peaceful Hamlet';
  if (domTerrain && domSize >= 3 && BIOME_CHRONICLE_META[domTerrain]) {
    const meta = BIOME_CHRONICLE_META[domTerrain];
    epithet = domSize >= meta.grandThreshold ? meta.grandEpithet : meta.epithet;
  } else if (safeTiles >= 12) {
    epithet = 'Quiet Crossroads';
  }

  let opening;
  if (safeTiles === 0) {
    opening = `${safeName} waits in morning stillness, a blank parchment ready for its first footpath.`;
  } else if (domTerrain && domSize >= 3 && BIOME_CHRONICLE_META[domTerrain]) {
    const modePhrase =
      mode === 'creative'
        ? 'Shaped without haste'
        : mode === 'hardcore'
          ? 'Carved against brisk winds'
          : mode === 'daily'
            ? 'Charted under the shared sun of the day'
            : `Grown into a proud ${safeLevel}`;
    opening = `${modePhrase}, ${safeName} took root around ${BIOME_CHRONICLE_META[domTerrain].describe(domSize)} across ${safeTiles} hand-placed ${safeTiles === 1 ? 'tile' : 'tiles'}.`;
  } else {
    opening = `${safeName} blossomed into a gentle ${safeLevel} of ${safeTiles} hand-placed ${safeTiles === 1 ? 'tile' : 'tiles'}.`;
  }

  const highlights = [];
  if (safeLandmarks > 0) {
    highlights.push(
      `${safeLandmarks} storied ${safeLandmarks === 1 ? 'landmark' : 'landmarks'} raised upon its hills`
    );
  }
  if (safeFlags > 0) {
    highlights.push(
      `${safeFlags} ${safeFlags === 1 ? 'border' : 'borders'} lovingly enclosed`
    );
  }
  if (safeStreak >= 3) {
    highlights.push(`an unbroken harmony streak of ${safeStreak}`);
  } else if (safePerfects > 0) {
    highlights.push(
      `${safePerfects} flawless six-sided ${safePerfects === 1 ? 'fit' : 'fits'}`
    );
  } else if (safeMissions > 0) {
    highlights.push(
      `${safeMissions} ${safeMissions === 1 ? 'calling' : 'callings'} fulfilled`
    );
  }

  let closing = '';
  if (highlights.length >= 2) {
    closing = `Travelers still speak of its ${highlights[0]} and ${highlights[1]}.`;
  } else if (highlights.length === 1) {
    closing = `Its keepsake tale remembers ${highlights[0]}.`;
  } else if (safeScore > 0) {
    closing = `Every quiet tile settled into place, leaving a serene mark of ${safeScore.toLocaleString('en-US')} points.`;
  }

  const epitaph = closing ? `${opening} ${closing}` : opening;

  return { headline, epithet, epitaph };
}
