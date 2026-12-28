/**
 * Core Dorfromantik game engine.
 * Pure ES module compatible with both browsers and Node.js 22.
 */

import {
  HEX_DIRS,
  hexKey,
  parseHexKey,
  hexNeighbors,
  oppositeDir,
  getEffectiveEdges,
} from './hex.js';
import {
  generateWorldName,
  getRealmChapter,
  pickMissionTitle,
  generateChronicle,
} from './lore.js';

export const TERRAINS = Object.freeze([
  'meadow',
  'forest',
  'village',
  'field',
  'river',
  'rail',
]);

export const TERRAIN_META = Object.freeze({
  meadow: Object.freeze({ label: 'Meadow', color: '#9bc47c', icon: '🌿' }),
  forest: Object.freeze({ label: 'Forest', color: '#4d7c4f', icon: '🌲' }),
  village: Object.freeze({ label: 'Village', color: '#d47455', icon: '🏠' }),
  field: Object.freeze({ label: 'Field', color: '#dfb354', icon: '🌾' }),
  river: Object.freeze({ label: 'River', color: '#5ba4c7', icon: '🌊' }),
  rail: Object.freeze({ label: 'Rail', color: '#8a7e72', icon: '🚂' }),
});

export const STORAGE_KEY = 'dorfromantik_mobile_save_v1';
export const BEST_SCORE_KEY = 'dorfromantik_mobile_best_v1';
export const PROFILE_STORAGE_KEY = 'meadowhex_profile_v1';

export const BIOME_THEMES = Object.freeze([
  Object.freeze({ id: 'spring', name: 'Spring', unlockLabel: 'Unlocked by default' }),
  Object.freeze({ id: 'autumn', name: 'Autumn', unlockLabel: '300 pts or 5 missions' }),
  Object.freeze({ id: 'winter', name: 'Winter', unlockLabel: '2 flags closed or 700 pts' }),
  Object.freeze({ id: 'blossom', name: 'Blossom', unlockLabel: '3 perfects or 1,200 pts' }),
  Object.freeze({ id: 'twilight', name: 'Twilight', unlockLabel: '1,500+ pts or 5 flags closed' }),
]);

export const GAME_MODES = Object.freeze([
  Object.freeze({
    id: 'classic',
    name: 'Classic',
    badge: '40 Tiles',
    tiles: 40,
    scoreMultiplier: 1,
    desc: 'Relaxed 40-tile journey with gradual rivers & rails',
  }),
  Object.freeze({
    id: 'daily',
    name: 'Daily Seed',
    badge: 'Daily',
    tiles: 40,
    scoreMultiplier: 1,
    desc: 'Same seeded deck for everyone today — beat your Daily Best',
  }),
  Object.freeze({
    id: 'quick',
    name: 'Quick',
    badge: '25 Tiles',
    tiles: 25,
    scoreMultiplier: 1,
    desc: 'Snappy 25-tile sprint with faster milestones & frequent quests',
  }),
  Object.freeze({
    id: 'hardcore',
    name: 'Hardcore',
    badge: '1.25×',
    tiles: 30,
    scoreMultiplier: 1.25,
    desc: '30 tiles, rivers & rails from tile 1, tighter missions, 1.25× score',
  }),
  Object.freeze({
    id: 'creative',
    name: 'Creative',
    badge: 'Endless',
    tiles: Infinity,
    scoreMultiplier: 1,
    desc: 'Endless tiles with no game over — build freely',
  }),
]);

export const LANDMARKS = Object.freeze({
  windmill: Object.freeze({
    id: 'windmill',
    name: 'Cozy Windmill',
    icon: '🌬️',
    terrain: 'field',
    bonusPoints: 25,
    missionWeight: 1,
    desc: '+25 pts on placement',
  }),
  ancient_oak: Object.freeze({
    id: 'ancient_oak',
    name: 'Ancient Oak',
    icon: '🌳',
    terrain: 'forest',
    bonusPoints: 20,
    missionWeight: 2,
    desc: 'Counts as 2 Forest tiles for missions',
  }),
  watermill: Object.freeze({
    id: 'watermill',
    name: 'Watermill',
    icon: '💧',
    terrain: 'river',
    bonusPoints: 30,
    missionWeight: 1,
    desc: '+30 pts; River & Field harmony',
  }),
  station: Object.freeze({
    id: 'station',
    name: 'Train Station',
    icon: '🚉',
    terrain: 'rail',
    bonusPoints: 30,
    missionWeight: 1,
    desc: '+30 pts; Rail & Village harmony',
  }),
  tower: Object.freeze({
    id: 'tower',
    name: 'Lookout Tower',
    icon: '🗼',
    terrain: 'meadow',
    bonusPoints: 25,
    missionWeight: 1,
    desc: '+25 pts on placement',
  }),
  castle: Object.freeze({
    id: 'castle',
    name: 'Castle Keep',
    icon: '🏰',
    terrain: 'village',
    bonusPoints: 30,
    missionWeight: 2,
    desc: 'Counts as 2 Village tiles for missions',
  }),
});

export const LANDMARK_LIST = Object.freeze(Object.values(LANDMARKS));

export const CHALLENGES = Object.freeze([
  Object.freeze({
    id: 'first_steps',
    name: 'First Steps',
    desc: 'Place 25 tiles total',
    target: 25,
    metric: 'totalTilesPlaced',
    rewardType: 'landmark',
    rewardId: 'windmill',
    rewardLabel: 'Cozy Windmill',
  }),
  Object.freeze({
    id: 'forest_keeper',
    name: 'Forest Keeper',
    desc: 'Grow a Forest of 8+ tiles',
    target: 8,
    metric: 'largestForest',
    rewardType: 'landmark',
    rewardId: 'ancient_oak',
    rewardLabel: 'Ancient Oak',
  }),
  Object.freeze({
    id: 'town_founder',
    name: 'Town Founder',
    desc: 'Complete 5 Missions',
    target: 5,
    metric: 'totalMissions',
    rewardType: 'theme',
    rewardId: 'autumn',
    rewardLabel: 'Autumn Theme',
  }),
  Object.freeze({
    id: 'master_closer',
    name: 'Master Closer',
    desc: 'Close 2 Flags',
    target: 2,
    metric: 'totalFlagsClosed',
    rewardType: 'theme',
    rewardId: 'winter',
    rewardLabel: 'Winter Theme',
  }),
  Object.freeze({
    id: 'perfectionist',
    name: 'Perfectionist',
    desc: 'Score 3 Perfect 6/6 placements',
    target: 3,
    metric: 'totalPerfects',
    rewardType: 'theme',
    rewardId: 'blossom',
    rewardLabel: 'Blossom Theme',
  }),
  Object.freeze({
    id: 'river_baron',
    name: 'River Baron',
    desc: 'Build a 5+ tile connected River',
    target: 5,
    metric: 'largestRiver',
    rewardType: 'landmark',
    rewardId: 'watermill',
    rewardLabel: 'Watermill',
  }),
  Object.freeze({
    id: 'rail_tycoon',
    name: 'Rail Tycoon',
    desc: 'Build a 5+ tile connected Railway',
    target: 5,
    metric: 'largestRail',
    rewardType: 'landmark',
    rewardId: 'station',
    rewardLabel: 'Train Station',
  }),
  Object.freeze({
    id: 'combo_crafter',
    name: 'Combo Crafter',
    desc: 'Reach a 4× Harmony Streak',
    target: 4,
    metric: 'maxStreakEver',
    rewardType: 'landmark',
    rewardId: 'tower',
    rewardLabel: 'Lookout Tower',
  }),
  Object.freeze({
    id: 'grand_cartographer',
    name: 'Grand Cartographer',
    desc: 'Score 1,500+ in one run',
    target: 1500,
    metric: 'bestScore',
    rewardType: 'theme',
    rewardId: 'twilight',
    rewardLabel: 'Twilight Theme',
  }),
  Object.freeze({
    id: 'flag_legend',
    name: 'Flag Legend',
    desc: 'Close 10 Flags total',
    target: 10,
    metric: 'totalFlagsClosed',
    rewardType: 'landmark',
    rewardId: 'castle',
    rewardLabel: 'Castle Keep',
  }),
  Object.freeze({
    id: 'daily_traveler',
    name: 'Daily Traveler',
    desc: 'Finish or score 200+ in Daily Seed',
    target: 200,
    metric: 'bestDailyScore',
    rewardType: 'badge',
    rewardId: 'Daily Traveler',
    rewardLabel: 'Daily Traveler',
  }),
  Object.freeze({
    id: 'architect',
    name: 'Grand Architect',
    desc: 'Score 1,000+ in Hardcore Mode',
    target: 1000,
    metric: 'bestHardcoreScore',
    rewardType: 'badge',
    rewardId: 'Grand Architect',
    rewardLabel: 'Grand Architect',
  }),
]);

const VALID_THEME_IDS = new Set(BIOME_THEMES.map((t) => t.id));
const VALID_MODE_IDS = new Set(GAME_MODES.map((m) => m.id));
const VALID_LANDMARK_IDS = new Set(Object.keys(LANDMARKS));
const VALID_CHALLENGE_IDS = new Set(CHALLENGES.map((c) => c.id));
const MODE_MAP = Object.freeze(Object.fromEntries(GAME_MODES.map((m) => [m.id, m])));

const LEVEL_THRESHOLDS_STANDARD = Object.freeze([0, 2, 5, 9, 14, 20]);
const LEVEL_STEP_STANDARD = 6;
const LEVEL_THRESHOLDS_QUICK = Object.freeze([0, 1, 3, 6, 10, 14]);
const LEVEL_STEP_QUICK = 4;
const LEVEL_UP_REWARD_TILES = 5;

const LAND_TERRAINS = ['meadow', 'forest', 'village', 'field'];
const QUEST_TERRAINS = ['forest', 'village', 'field', 'river', 'rail'];
const STRICT_TERRAINS = new Set(['river', 'rail']);

const NEXT_QUEUE_SIZE = 2;
const POINTS_PER_MATCHED_EDGE = 10;
const PERFECT_BONUS_POINTS = 60;
const PERFECT_BONUS_TILES = 1;
const DOUBLE_PERFECT_BONUS_POINTS = 50;
const DOUBLE_PERFECT_BONUS_TILES = 2;
const QUEST_REWARD_POINTS = 100;
const QUEST_REWARD_TILES = 5;
const EXACT_QUEST_REWARD_TILES = 6;
const NEIGHBOR_QUEST_REWARD_TILES = 4;
const NEIGHBOR_QUEST_REWARD_POINTS = 100;
const SURROUND_QUEST_REWARD_TILES = 5;
const SURROUND_QUEST_REWARD_POINTS = 120;
const FLAG_REWARD_TILES = 5;
const LANDMARK_SPAWN_CHANCE = 0.14;
const MISSION_BIAS_CHANCE = 0.22;

const HARMONY_PAIRS = Object.freeze([
  Object.freeze({ terrain: 'village', partnerTerrain: 'field' }),
  Object.freeze({ terrain: 'field', partnerTerrain: 'village' }),
  Object.freeze({ terrain: 'village', partnerTerrain: 'forest' }),
  Object.freeze({ terrain: 'forest', partnerTerrain: 'village' }),
  Object.freeze({ terrain: 'field', partnerTerrain: 'river', requiresRiver: true }),
  Object.freeze({ terrain: 'river', partnerTerrain: 'field', requiresRiver: true }),
  Object.freeze({ terrain: 'village', partnerTerrain: 'rail', requiresRail: true }),
  Object.freeze({ terrain: 'rail', partnerTerrain: 'village', requiresRail: true }),
  Object.freeze({ terrain: 'river', partnerTerrain: 'forest', requiresRiver: true }),
  Object.freeze({ terrain: 'forest', partnerTerrain: 'river', requiresRiver: true }),
]);

/**
 * Local YYYY-MM-DD date string used to seed Daily Seed mode.
 */
export function getTodayDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Deterministic 32-bit FNV-1a hash from a date string (e.g. '2026-12-25') to a Mulberry32 seed.
 */
export function dateKeyToSeed(dateKey) {
  let h = 2166136261 >>> 0;
  const str = String(dateKey);
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function isNextDay(prevDateKey, nextDateKey) {
  if (!prevDateKey || !nextDateKey) return false;
  const p = String(prevDateKey).split('-').map(Number);
  const n = String(nextDateKey).split('-').map(Number);
  if (p.length !== 3 || n.length !== 3) return false;
  const t1 = Date.UTC(p[0], p[1] - 1, p[2]);
  const t2 = Date.UTC(n[0], n[1] - 1, n[2]);
  return t2 - t1 === 86400000;
}

function normalizeMode(modeId) {
  return VALID_MODE_IDS.has(modeId) ? modeId : 'classic';
}

function getModeConfig(modeId) {
  return MODE_MAP[normalizeMode(modeId)];
}

function getLevelName(level) {
  return getRealmChapter(level).name;
}

function getLevelInfo(totalMissionsDone, modeId = 'classic') {
  const safeMissions = Math.max(0, Number(totalMissionsDone) || 0);
  const thresholds = modeId === 'quick' ? LEVEL_THRESHOLDS_QUICK : LEVEL_THRESHOLDS_STANDARD;
  const stepAfterMax = modeId === 'quick' ? LEVEL_STEP_QUICK : LEVEL_STEP_STANDARD;
  const maxDefined = thresholds[thresholds.length - 1];

  if (safeMissions < maxDefined) {
    let level = 1;
    for (let i = 1; i < thresholds.length; i++) {
      if (safeMissions >= thresholds[i]) {
        level = i + 1;
      } else {
        break;
      }
    }
    const prevThreshold = thresholds[level - 1];
    const nextMilestoneMissions = thresholds[level];
    const span = Math.max(1, nextMilestoneMissions - prevThreshold);
    const levelProgress = Math.max(0, Math.min(1, (safeMissions - prevThreshold) / span));
    const chapter = getRealmChapter(level);
    return {
      level,
      levelName: chapter.name,
      levelSubtitle: chapter.subtitle,
      levelProgress,
      nextMilestoneMissions,
    };
  }

  const extraLevels = Math.floor((safeMissions - maxDefined) / stepAfterMax);
  const level = thresholds.length + extraLevels;
  const prevThreshold = maxDefined + extraLevels * stepAfterMax;
  const nextMilestoneMissions = prevThreshold + stepAfterMax;
  const levelProgress = Math.max(0, Math.min(1, (safeMissions - prevThreshold) / stepAfterMax));
  const chapter = getRealmChapter(level);
  return {
    level,
    levelName: chapter.name,
    levelSubtitle: chapter.subtitle,
    levelProgress,
    nextMilestoneMissions,
  };
}

function getDefaultStorage() {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    // Ignore restricted storage environments (e.g., private browsing or Node)
  }
  return null;
}

/**
 * Simple deterministic PRNG helper (Mulberry32) when a custom seed is provided,
 * falling back to Math.random otherwise.
 */
function createRng(seed) {
  if (typeof seed !== 'number') {
    return () => Math.random();
  }
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Pick the visual center terrain of a tile from its 6 edges.
 * Prefers the dominant land terrain unless river/rail occupies >= 3 edges.
 */
function pickCenterTerrain(edges) {
  const counts = new Map();
  for (const t of edges) {
    counts.set(t, (counts.get(t) || 0) + 1);
  }
  let best = edges[0] || 'meadow';
  let bestScore = -1;
  for (const [terrain, count] of counts.entries()) {
    const weight = STRICT_TERRAINS.has(terrain) ? (count >= 3 ? count + 0.5 : count - 1.5) : count;
    if (weight > bestScore) {
      bestScore = weight;
      best = terrain;
    }
  }
  return best;
}

function getTileTerrainWeight(tile, terrain) {
  const lm = tile?.landmark ? LANDMARKS[tile.landmark] : null;
  if (lm && lm.terrain === terrain && lm.missionWeight > 1) {
    return lm.missionWeight;
  }
  return 1;
}

function emptyLargestGroups() {
  return {
    meadow: 0,
    forest: 0,
    village: 0,
    field: 0,
    river: 0,
    rail: 0,
  };
}

function emptyRunUnlocks() {
  return {
    challenges: [],
    landmarks: [],
    themes: [],
    badges: [],
  };
}

/**
 * Compute connected terrain group starting from (startQ, startR) for a given terrain.
 * Traverses across adjacent placed tiles whose touching edges BOTH equal `terrain`.
 * Tiles with special mission-weight landmarks (`ancient_oak` for forest, `castle` for village)
 * contribute 2 to `size`.
 * Returns { keys: Set<string>, size: number, openEdges: number } where openEdges is
 * the count of edges of `terrain` on tiles in the group that still border an empty hex.
 */
export function getConnectedGroup(board, startQ, startR, terrain) {
  const startKey = hexKey(startQ, startR);
  const startTile = board.get(startKey);
  if (!startTile) {
    return { keys: new Set(), size: 0, openEdges: 0 };
  }

  const keys = new Set([startKey]);
  const queue = [{ q: startQ, r: startR, tile: startTile }];
  let openEdges = 0;
  let size = getTileTerrainWeight(startTile, terrain);

  while (queue.length > 0) {
    const { q, r, tile } = queue.shift();
    const eff = getEffectiveEdges(tile);

    for (let dir = 0; dir < 6; dir++) {
      if (eff[dir] !== terrain) continue;
      const nq = q + HEX_DIRS[dir].dq;
      const nr = r + HEX_DIRS[dir].dr;
      const nKey = hexKey(nq, nr);

      const neighbor = board.get(nKey);
      if (!neighbor) {
        openEdges += 1;
        continue;
      }

      if (keys.has(nKey)) continue;

      const nEff = getEffectiveEdges(neighbor);
      if (nEff[oppositeDir(dir)] === terrain) {
        keys.add(nKey);
        size += getTileTerrainWeight(neighbor, terrain);
        queue.push({ q: nq, r: nr, tile: neighbor });
      }
    }
  }

  return { keys, size, openEdges };
}

/**
 * Compute connected terrain group starting from (startQ, startR) for a given terrain.
 * Returns a Set of hexKey strings in the connected component.
 */
export function findTerrainGroup(board, startQ, startR, terrain) {
  return getConnectedGroup(board, startQ, startR, terrain).keys;
}

/**
 * Check if a placed tile at (q, r) is completely surrounded by 6 neighbors
 * and all 6 touching edges match their neighbor's opposite edge.
 */
function isTilePerfectOnBoard(board, q, r) {
  const tile = board.get(hexKey(q, r));
  if (!tile) return false;
  const eff = getEffectiveEdges(tile);

  for (let dir = 0; dir < 6; dir++) {
    const nq = q + HEX_DIRS[dir].dq;
    const nr = r + HEX_DIRS[dir].dr;
    const neighbor = board.get(hexKey(nq, nr));
    if (!neighbor) return false;
    const nEff = getEffectiveEdges(neighbor);
    if (eff[dir] !== nEff[oppositeDir(dir)]) return false;
  }
  return true;
}

/**
 * Create a new Dorfromantik game instance.
 */
export function createGame(options = {}) {
  const initialMode = normalizeMode(options.mode);
  const storage = options.storage !== undefined ? options.storage : getDefaultStorage();
  const baseRng = createRng(options.rngSeed);
  let rng = baseRng;

  let mode = initialMode;
  let dailyDate = mode === 'daily' ? options.dailyDate || getTodayDateKey() : null;
  let worldSeed = 1;
  let worldName = '';
  let board = new Map();
  let currentTile = null;
  let nextTiles = [];
  let tilesLeft = getModeConfig(mode).tiles;
  let score = 0;
  let profile = readProfile();
  let bestScore = Math.max(readBestScore(), profile.bestScore);
  profile.bestScore = bestScore;
  let tilesPlaced = 0;
  let questsCompleted = 0;
  let flagsClosed = 0;
  let perfects = 0;
  let doublePerfects = 0;
  let streak = 0;
  let maxStreak = 0;
  let largestGroups = emptyLargestGroups();
  let runUnlocks = emptyRunUnlocks();
  let runNewBest = false;
  let gameOver = false;

  let nextTileId = 1;
  let nextQuestId = 1;
  let tilesSinceLastQuest = 0;
  let cachedValidSpots = null;

  function randInt(max) {
    return Math.floor(rng() * max);
  }

  function pickRandom(arr) {
    return arr[randInt(arr.length)];
  }

  function defaultProfile() {
    return {
      bestScore: 0,
      bestScores: {
        classic: 0,
        daily: 0,
        quick: 0,
        hardcore: 0,
      },
      dailyBestByDate: {},
      dailyStreak: 0,
      lastDailyDate: null,
      dailyGamesFinished: 0,
      totalGames: 0,
      totalTilesPlaced: 0,
      totalMissions: 0,
      totalFlagsClosed: 0,
      totalPerfects: 0,
      maxStreakEver: 0,
      largestGroupsEver: emptyLargestGroups(),
      unlockedThemes: ['spring'],
      activeTheme: 'spring',
      autoPlace: false,
      showTips: true,
      seenTips: [],
      tutorialDone: false,
      unlockedChallenges: [],
      unlockedLandmarks: [],
      unlockedBadges: [],
    };
  }

  function readProfile() {
    const base = defaultProfile();
    if (!storage) return base;
    try {
      const raw = storage.getItem(PROFILE_STORAGE_KEY);
      if (!raw) return base;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return base;

      const unlockedThemes = Array.isArray(parsed.unlockedThemes)
        ? [...new Set(parsed.unlockedThemes.filter((id) => VALID_THEME_IDS.has(id)))]
        : [];
      if (!unlockedThemes.includes('spring')) unlockedThemes.unshift('spring');

      const activeTheme =
        typeof parsed.activeTheme === 'string' && unlockedThemes.includes(parsed.activeTheme)
          ? parsed.activeTheme
          : 'spring';

      const parsedBest = Math.max(0, Number(parsed.bestScore) || 0);
      const rawBestScores =
        parsed.bestScores && typeof parsed.bestScores === 'object' ? parsed.bestScores : {};
      const bestScores = {
        classic: Math.max(0, Number(rawBestScores.classic) || parsedBest),
        daily: Math.max(0, Number(rawBestScores.daily) || 0),
        quick: Math.max(0, Number(rawBestScores.quick) || 0),
        hardcore: Math.max(0, Number(rawBestScores.hardcore) || 0),
      };

      const dailyBestByDate = {};
      if (parsed.dailyBestByDate && typeof parsed.dailyBestByDate === 'object') {
        for (const [k, v] of Object.entries(parsed.dailyBestByDate)) {
          const num = Number(v);
          if (Number.isFinite(num) && num >= 0) {
            dailyBestByDate[k] = num;
          }
        }
      }

      const largestGroupsEver = emptyLargestGroups();
      if (parsed.largestGroupsEver && typeof parsed.largestGroupsEver === 'object') {
        for (const t of TERRAINS) {
          largestGroupsEver[t] = Math.max(0, Number(parsed.largestGroupsEver[t]) || 0);
        }
      }

      const unlockedChallenges = Array.isArray(parsed.unlockedChallenges)
        ? [...new Set(parsed.unlockedChallenges.filter((id) => VALID_CHALLENGE_IDS.has(id)))]
        : [];
      const unlockedLandmarks = Array.isArray(parsed.unlockedLandmarks)
        ? [...new Set(parsed.unlockedLandmarks.filter((id) => VALID_LANDMARK_IDS.has(id)))]
        : [];
      const unlockedBadges = Array.isArray(parsed.unlockedBadges)
        ? [...new Set(parsed.unlockedBadges.filter((b) => typeof b === 'string' && b.length > 0))]
        : [];
      const seenTips = Array.isArray(parsed.seenTips)
        ? [...new Set(parsed.seenTips.filter((id) => typeof id === 'string' && id.length > 0))]
        : [];
      const showTips = typeof parsed.showTips === 'boolean' ? parsed.showTips : true;
      const totalTilesPlaced = Math.max(0, Number(parsed.totalTilesPlaced) || 0);
      const tutorialDone =
        typeof parsed.tutorialDone === 'boolean'
          ? parsed.tutorialDone
          : Boolean(totalTilesPlaced > 0);

      return {
        bestScore: Math.max(parsedBest, bestScores.classic, bestScores.daily, bestScores.quick, bestScores.hardcore),
        bestScores,
        dailyBestByDate,
        dailyStreak: Math.max(0, Number(parsed.dailyStreak) || 0),
        lastDailyDate: typeof parsed.lastDailyDate === 'string' ? parsed.lastDailyDate : null,
        dailyGamesFinished: Math.max(0, Number(parsed.dailyGamesFinished) || 0),
        totalGames: Math.max(0, Number(parsed.totalGames) || 0),
        totalTilesPlaced,
        totalMissions: Math.max(0, Number(parsed.totalMissions) || 0),
        totalFlagsClosed: Math.max(0, Number(parsed.totalFlagsClosed) || 0),
        totalPerfects: Math.max(0, Number(parsed.totalPerfects) || 0),
        maxStreakEver: Math.max(0, Number(parsed.maxStreakEver) || 0),
        largestGroupsEver,
        unlockedThemes,
        activeTheme,
        autoPlace: Boolean(parsed.autoPlace),
        showTips,
        seenTips,
        tutorialDone,
        unlockedChallenges,
        unlockedLandmarks,
        unlockedBadges,
      };
    } catch {
      return base;
    }
  }

  function persistProfile() {
    if (!storage) return;
    try {
      storage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // Ignore storage quota errors
    }
  }

  function getChallengeMetricValue(metric) {
    switch (metric) {
      case 'totalTilesPlaced':
        return profile.totalTilesPlaced;
      case 'largestForest':
        return profile.largestGroupsEver.forest || 0;
      case 'totalMissions':
        return profile.totalMissions;
      case 'totalFlagsClosed':
        return profile.totalFlagsClosed;
      case 'totalPerfects':
        return profile.totalPerfects;
      case 'largestRiver':
        return profile.largestGroupsEver.river || 0;
      case 'largestRail':
        return profile.largestGroupsEver.rail || 0;
      case 'maxStreakEver':
        return profile.maxStreakEver || 0;
      case 'bestScore':
        return Math.max(score, bestScore, profile.bestScore);
      case 'bestDailyScore':
        return profile.dailyGamesFinished > 0
          ? Math.max(200, profile.bestScores.daily || 0)
          : profile.bestScores.daily || 0;
      case 'bestHardcoreScore':
        return profile.bestScores.hardcore || 0;
      default:
        return 0;
    }
  }

  function evaluateChallengesAndUnlocks() {
    const newlyUnlockedChallenges = [];
    const newlyUnlockedLandmarks = [];
    const newlyUnlockedThemes = [];
    const newlyUnlockedBadges = [];

    const unlockTheme = (themeId) => {
      if (VALID_THEME_IDS.has(themeId) && !profile.unlockedThemes.includes(themeId)) {
        profile.unlockedThemes.push(themeId);
        const meta = BIOME_THEMES.find((t) => t.id === themeId);
        if (meta) newlyUnlockedThemes.push({ ...meta });
      }
    };

    const unlockLandmark = (landmarkId) => {
      if (VALID_LANDMARK_IDS.has(landmarkId) && !profile.unlockedLandmarks.includes(landmarkId)) {
        profile.unlockedLandmarks.push(landmarkId);
        newlyUnlockedLandmarks.push({ ...LANDMARKS[landmarkId] });
      }
    };

    const unlockBadge = (badgeName) => {
      if (typeof badgeName === 'string' && badgeName && !profile.unlockedBadges.includes(badgeName)) {
        profile.unlockedBadges.push(badgeName);
        newlyUnlockedBadges.push(badgeName);
      }
    };

    for (const ch of CHALLENGES) {
      if (profile.unlockedChallenges.includes(ch.id)) continue;
      const current = getChallengeMetricValue(ch.metric);
      if (current >= ch.target) {
        profile.unlockedChallenges.push(ch.id);
        newlyUnlockedChallenges.push({ ...ch });
        if (ch.rewardType === 'landmark') {
          unlockLandmark(ch.rewardId);
        } else if (ch.rewardType === 'theme') {
          unlockTheme(ch.rewardId);
        } else if (ch.rewardType === 'badge') {
          unlockBadge(ch.rewardId);
        }
      }
    }

    // Generous fallback theme unlocks by score / milestone
    const topScore = Math.max(score, bestScore, profile.bestScore);
    if (topScore >= 300 || profile.totalMissions >= 2) unlockTheme('autumn');
    if (profile.totalFlagsClosed >= 1 || topScore >= 700) unlockTheme('winter');
    if (profile.totalPerfects >= 2 || topScore >= 1200) unlockTheme('blossom');
    if (profile.totalFlagsClosed >= 5 || topScore >= 2000) unlockTheme('twilight');

    return {
      newlyUnlockedChallenges,
      newlyUnlockedLandmarks,
      newlyUnlockedThemes,
      newlyUnlockedBadges,
    };
  }

  function getChallengeProgress() {
    return CHALLENGES.map((ch) => {
      const completed = profile.unlockedChallenges.includes(ch.id);
      const rawCurrent = getChallengeMetricValue(ch.metric);
      const current = completed ? Math.max(rawCurrent, ch.target) : Math.min(rawCurrent, ch.target);
      const pct = completed ? 1 : Math.max(0, Math.min(1, rawCurrent / Math.max(1, ch.target)));
      return {
        ...ch,
        current,
        target: ch.target,
        pct,
        completed,
      };
    });
  }

  function getProfile() {
    return {
      ...profile,
      bestScores: { ...profile.bestScores },
      dailyBestByDate: { ...profile.dailyBestByDate },
      largestGroupsEver: { ...profile.largestGroupsEver },
      unlockedThemes: [...profile.unlockedThemes],
      unlockedChallenges: [...profile.unlockedChallenges],
      unlockedLandmarks: [...profile.unlockedLandmarks],
      unlockedBadges: [...profile.unlockedBadges],
      seenTips: [...profile.seenTips],
    };
  }

  function setTheme(themeId) {
    if (!VALID_THEME_IDS.has(themeId) || !profile.unlockedThemes.includes(themeId)) {
      return false;
    }
    profile.activeTheme = themeId;
    persistProfile();
    return true;
  }

  function setAutoPlace(enabled) {
    profile.autoPlace = Boolean(enabled);
    persistProfile();
    return profile.autoPlace;
  }

  function hasSeenTip(tipId) {
    return typeof tipId === 'string' && profile.seenTips.includes(tipId);
  }

  function markTipSeen(tipId) {
    if (typeof tipId !== 'string' || tipId.length === 0) return false;
    if (!profile.seenTips.includes(tipId)) {
      profile.seenTips.push(tipId);
    }
    persistProfile();
    return true;
  }

  function setShowTips(enabled) {
    profile.showTips = Boolean(enabled);
    persistProfile();
    return profile.showTips;
  }

  function resetTips() {
    profile.seenTips = [];
    profile.showTips = true;
    persistProfile();
  }

  function setTutorialDone(done) {
    profile.tutorialDone = Boolean(done);
    persistProfile();
    return profile.tutorialDone;
  }

  function readBestScore() {
    if (!storage) return 0;
    try {
      const raw = storage.getItem(BEST_SCORE_KEY);
      const parsed = Number(raw);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    } catch {
      return 0;
    }
  }

  function persistBestScore() {
    if (!storage) return;
    try {
      storage.setItem(BEST_SCORE_KEY, String(bestScore));
    } catch {
      // Ignore storage quota errors
    }
  }

  function invalidateCache() {
    cachedValidSpots = null;
  }

  function makeSeed() {
    return Math.floor(rng() * 0x7fffffff) + 1;
  }

  function getGroupKeys(q, r, terrain) {
    return getConnectedGroup(board, q, r, terrain);
  }

  /**
   * Check whether an already-placed neighbor at (nq, nr) would become a 6/6 Perfect
   * if `hypotheticalTile` were placed at `(placedQ, placedR)`.
   */
  function wouldNeighborBecomePerfect(nq, nr, placedQ, placedR, placedEff) {
    const neighbor = board.get(hexKey(nq, nr));
    if (!neighbor || neighbor.isPerfect) return false;
    const nEff = getEffectiveEdges(neighbor);

    for (let dir = 0; dir < 6; dir++) {
      const adjQ = nq + HEX_DIRS[dir].dq;
      const adjR = nr + HEX_DIRS[dir].dr;
      if (adjQ === placedQ && adjR === placedR) {
        if (nEff[dir] !== placedEff[oppositeDir(dir)]) return false;
      } else {
        const adj = board.get(hexKey(adjQ, adjR));
        if (!adj) return false;
        const adjEff = getEffectiveEdges(adj);
        if (nEff[dir] !== adjEff[oppositeDir(dir)]) return false;
      }
    }
    return true;
  }

  /**
   * Read-only simulation of active quests/flags if `tile` were placed at `(q, r)`
   * without mutating `board` or any `tile.quest` objects.
   */
  function simulateQuestOutcomes(q, r, placedKey, tile) {
    let willCloseFlag = false;
    let willCompleteMission = false;
    let willFailExact = false;

    const simBoard = {
      has(k) {
        return k === placedKey || board.has(k);
      },
      get(k) {
        return k === placedKey ? tile : board.get(k);
      },
    };

    const activeEntries = [];
    for (const [k, t] of board.entries()) {
      if (t.quest && t.quest.status === 'active') {
        activeEntries.push([k, t]);
      }
    }
    if (tile.quest && tile.quest.status === 'active') {
      activeEntries.push([placedKey, tile]);
    }

    for (const [k, t] of activeEntries) {
      const quest = t.quest;
      const { q: qq, r: qr } = parseHexKey(k);

      if (quest.type === 'surround') {
        let filledNeighbors = 0;
        for (const { q: nq, r: nr } of hexNeighbors(qq, qr)) {
          if (simBoard.has(hexKey(nq, nr))) {
            filledNeighbors += 1;
          }
        }
        if (filledNeighbors >= quest.target) {
          willCompleteMission = true;
        }
        continue;
      }

      const group = getConnectedGroup(simBoard, qq, qr, quest.terrain);

      if (quest.type === 'neighbor') {
        const partner = quest.partnerTerrain;
        const partnerTileKeys = new Set();
        for (const gKey of group.keys) {
          const { q: gq, r: gr } = parseHexKey(gKey);
          for (const { q: nq, r: nr } of hexNeighbors(gq, gr)) {
            const nKey = hexKey(nq, nr);
            if (group.keys.has(nKey)) continue;
            const neighbor = simBoard.get(nKey);
            if (!neighbor) continue;
            if (
              (Array.isArray(neighbor.edges) && neighbor.edges.includes(partner)) ||
              neighbor.center === partner
            ) {
              partnerTileKeys.add(nKey);
            }
          }
        }
        if (partnerTileKeys.size >= quest.target) {
          willCompleteMission = true;
        }
        continue;
      }

      if (quest.type === 'flag') {
        if (group.openEdges === 0 && group.size > 0) {
          willCloseFlag = true;
        }
      } else if (quest.type === 'min') {
        if (group.size >= quest.target) {
          willCompleteMission = true;
        }
      } else if (quest.type === 'exact') {
        if (group.size === quest.target) {
          willCompleteMission = true;
        } else if (group.size > quest.target) {
          willFailExact = true;
        }
      }
    }

    return { willCloseFlag, willCompleteMission, willFailExact };
  }

  /**
   * Fast edge-only validity check used by frontier scans and deck generation.
   */
  function isValidPlacement(q, r, tile) {
    if (!tile) return false;
    const key = hexKey(q, r);
    if (board.has(key)) return false;

    const eff = getEffectiveEdges(tile);
    let adjacentCount = 0;

    for (const { q: nq, r: nr, dir } of hexNeighbors(q, r)) {
      const neighbor = board.get(hexKey(nq, nr));
      if (!neighbor) continue;
      adjacentCount += 1;

      const myEdge = eff[dir];
      const neighborEdge = getEffectiveEdges(neighbor)[oppositeDir(dir)];

      if (myEdge === 'river' || neighborEdge === 'river') {
        if (myEdge !== neighborEdge) return false;
      } else if (myEdge === 'rail' || neighborEdge === 'rail') {
        if (myEdge !== neighborEdge) return false;
      }
    }

    return adjacentCount > 0;
  }

  /**
   * Evaluate placement validity, edge matches, and strategic preview telegraphing for `tile` at `(q, r)`.
   */
  function canPlace(q, r, tile = currentTile) {
    if (!tile) {
      return {
        valid: false,
        reason: gameOver ? 'game_over' : 'no_tile',
        matchedEdges: [],
        mismatchedEdges: [],
        adjacentCount: 0,
        isImmediatePerfect: false,
        willCompletePerfect: false,
        willCompletePerfectCount: 0,
        willCloseFlag: false,
        willCompleteMission: false,
        willFailExact: false,
        estimatedPoints: 0,
      };
    }

    const key = hexKey(q, r);
    if (board.has(key)) {
      return {
        valid: false,
        reason: 'occupied',
        matchedEdges: [],
        mismatchedEdges: [],
        adjacentCount: 0,
        isImmediatePerfect: false,
        willCompletePerfect: false,
        willCompletePerfectCount: 0,
        willCloseFlag: false,
        willCompleteMission: false,
        willFailExact: false,
        estimatedPoints: 0,
      };
    }

    const eff = getEffectiveEdges(tile);
    const matchedEdges = [];
    const mismatchedEdges = [];
    let adjacentCount = 0;
    let firstMismatchReason = null;

    for (const { q: nq, r: nr, dir } of hexNeighbors(q, r)) {
      const neighbor = board.get(hexKey(nq, nr));
      if (!neighbor) continue;
      adjacentCount += 1;

      const myEdge = eff[dir];
      const nEff = getEffectiveEdges(neighbor);
      const neighborEdge = nEff[oppositeDir(dir)];

      if (myEdge === 'river' || neighborEdge === 'river') {
        if (myEdge === 'river' && neighborEdge === 'river') {
          matchedEdges.push(dir);
        } else {
          mismatchedEdges.push(dir);
          if (!firstMismatchReason) firstMismatchReason = 'river_mismatch';
        }
      } else if (myEdge === 'rail' || neighborEdge === 'rail') {
        if (myEdge === 'rail' && neighborEdge === 'rail') {
          matchedEdges.push(dir);
        } else {
          mismatchedEdges.push(dir);
          if (!firstMismatchReason) firstMismatchReason = 'rail_mismatch';
        }
      } else if (myEdge === neighborEdge) {
        matchedEdges.push(dir);
      }
    }

    if (adjacentCount === 0) {
      return {
        valid: false,
        reason: 'not_adjacent',
        matchedEdges: [],
        mismatchedEdges: [],
        adjacentCount: 0,
        isImmediatePerfect: false,
        willCompletePerfect: false,
        willCompletePerfectCount: 0,
        willCloseFlag: false,
        willCompleteMission: false,
        willFailExact: false,
        estimatedPoints: 0,
      };
    }

    const valid = mismatchedEdges.length === 0;
    const isImmediatePerfect = valid && adjacentCount === 6 && matchedEdges.length === 6;

    let perfectCount = isImmediatePerfect ? 1 : 0;
    if (valid) {
      for (const { q: nq, r: nr } of hexNeighbors(q, r)) {
        if (wouldNeighborBecomePerfect(nq, nr, q, r, eff)) {
          perfectCount += 1;
        }
      }
    }

    const willCompletePerfectCount = valid ? perfectCount : 0;
    const willCompletePerfect = willCompletePerfectCount > 0;
    const { willCloseFlag, willCompleteMission, willFailExact } = valid
      ? simulateQuestOutcomes(q, r, key, tile)
      : { willCloseFlag: false, willCompleteMission: false, willFailExact: false };

    const mult = getModeConfig(mode).scoreMultiplier;
    const lmBonus = tile.landmark && LANDMARKS[tile.landmark] ? LANDMARKS[tile.landmark].bonusPoints : 0;
    const doublePerfectBonus = willCompletePerfectCount >= 2 ? DOUBLE_PERFECT_BONUS_POINTS : 0;
    const rawEst =
      matchedEdges.length * POINTS_PER_MATCHED_EDGE +
      willCompletePerfectCount * PERFECT_BONUS_POINTS +
      doublePerfectBonus +
      lmBonus;
    const estimatedPoints = valid ? Math.round(rawEst * mult) : 0;

    return {
      valid,
      reason: valid ? null : firstMismatchReason,
      matchedEdges,
      mismatchedEdges,
      adjacentCount,
      isImmediatePerfect,
      willCompletePerfect,
      willCompletePerfectCount,
      willCloseFlag,
      willCompleteMission,
      willFailExact,
      estimatedPoints,
    };
  }

  /**
   * Collect all empty hexes adjacent to at least one placed tile.
   */
  function getFrontierCoords() {
    const seen = new Set();
    const frontier = [];
    for (const key of board.keys()) {
      const { q, r } = parseHexKey(key);
      for (const n of hexNeighbors(q, r)) {
        const nKey = hexKey(n.q, n.r);
        if (!board.has(nKey) && !seen.has(nKey)) {
          seen.add(nKey);
          frontier.push({ q: n.q, r: n.r, key: nKey });
        }
      }
    }
    return frontier;
  }

  /**
   * Check whether `tile` has at least one valid placement in any rotation (0..5).
   */
  function hasAnyValidPlacement(tile) {
    if (!tile) return false;
    const frontier = getFrontierCoords();
    for (const spot of frontier) {
      for (let rot = 0; rot < 6; rot++) {
        const probe = { ...tile, rotation: rot };
        if (isValidPlacement(spot.q, spot.r, probe)) {
          return true;
        }
      }
    }
    return false;
  }

  /**
   * Compute all frontier spots where `currentTile` can be placed in at least one rotation,
   * tagging each with `validNow` for the current rotation.
   */
  function computeValidSpots() {
    if (cachedValidSpots) return cachedValidSpots;
    if (!currentTile || gameOver) {
      cachedValidSpots = [];
      return cachedValidSpots;
    }

    const frontier = getFrontierCoords();
    const spots = [];

    for (const spot of frontier) {
      if (isValidPlacement(spot.q, spot.r, currentTile)) {
        spots.push({ q: spot.q, r: spot.r, key: spot.key, validNow: true });
        continue;
      }

      let validInSomeRotation = false;
      for (let rot = 0; rot < 6; rot++) {
        if (rot === currentTile.rotation) continue;
        if (isValidPlacement(spot.q, spot.r, { ...currentTile, rotation: rot })) {
          validInSomeRotation = true;
          break;
        }
      }
      if (validInSomeRotation) {
        spots.push({ q: spot.q, r: spot.r, key: spot.key, validNow: false });
      }
    }

    cachedValidSpots = spots;
    return cachedValidSpots;
  }

  function countActiveQuests() {
    let count = 0;
    for (const tile of board.values()) {
      if (tile.quest && tile.quest.status === 'active') {
        count += 1;
      }
    }
    if (currentTile?.quest?.status === 'active') count += 1;
    for (const t of nextTiles) {
      if (t?.quest?.status === 'active') count += 1;
    }
    return count;
  }

  function maybeCreateQuest(edges, opts = {}) {
    const activeCount = countActiveQuests();
    if (activeCount >= 4) return null;

    const isQuick = mode === 'quick';
    const isHardcore = mode === 'hardcore';
    const tileNumber = opts.tileNumber || tilesPlaced + 1;
    const allowRiver = Boolean(opts.allowRiver);
    const allowRail = Boolean(opts.allowRail);
    const forceStarterMission = tileNumber === 2 && activeCount === 0;

    const shouldSpawn =
      forceStarterMission ||
      (activeCount === 0 && tilesSinceLastQuest >= 1) ||
      (activeCount < 2 && tilesSinceLastQuest >= 2) ||
      (isQuick
        ? tilesSinceLastQuest >= 3 || (tilesSinceLastQuest >= 1 && rng() < 0.5)
        : tilesSinceLastQuest >= 3 || (tilesSinceLastQuest >= 1 && rng() < 0.42));

    if (!shouldSpawn) return null;

    const candidateTerrains = [...new Set(edges)].filter((t) => QUEST_TERRAINS.includes(t));
    if (candidateTerrains.length === 0) return null;

    const questTerrain = pickRandom(candidateTerrains);
    const isLinear = questTerrain === 'river' || questTerrain === 'rail';

    const eligiblePairs = HARMONY_PAIRS.filter(
      (p) =>
        p.terrain === questTerrain &&
        (!p.requiresRiver || allowRiver) &&
        (!p.requiresRail || allowRail)
    );

    if (forceStarterMission) {
      tilesSinceLastQuest = 0;
      if (eligiblePairs.length > 0 && rng() < 0.35) {
        const pair = pickRandom(eligiblePairs);
        return {
          id: `q_${nextQuestId++}`,
          title: pickMissionTitle('neighbor', pair.terrain, pair.partnerTerrain, rng),
          terrain: pair.terrain,
          partnerTerrain: pair.partnerTerrain,
          type: 'neighbor',
          target: 1,
          current: 0,
          status: 'active',
          rewardTiles: NEIGHBOR_QUEST_REWARD_TILES,
          rewardPoints: NEIGHBOR_QUEST_REWARD_POINTS,
        };
      }
      const starterTarget = 3 + randInt(2);
      return {
        id: `q_${nextQuestId++}`,
        title: pickMissionTitle('min', questTerrain, null, rng),
        terrain: questTerrain,
        type: 'min',
        target: starterTarget,
        current: 0,
        status: 'active',
        rewardTiles: QUEST_REWARD_TILES,
        rewardPoints: QUEST_REWARD_POINTS,
      };
    }

    const flagMinTiles = isQuick ? 3 : 5;
    const flagChance = isQuick ? 0.28 : 0.22;

    if (tilesPlaced >= flagMinTiles && rng() < flagChance) {
      const openEdges = edges.filter((e) => e === questTerrain).length;
      tilesSinceLastQuest = 0;
      return {
        id: `q_${nextQuestId++}`,
        title: pickMissionTitle('flag', questTerrain, null, rng),
        terrain: questTerrain,
        type: 'flag',
        target: 1,
        current: 0,
        openEdges,
        status: 'active',
        rewardTiles: FLAG_REWARD_TILES,
        rewardPoints: Math.max(100, 50),
      };
    }

    const typeRoll = rng();
    if (eligiblePairs.length > 0 && typeRoll < 0.26) {
      const pair = pickRandom(eligiblePairs);
      const target = isHardcore ? 2 : tilesPlaced < 8 ? 1 : rng() < 0.55 ? 1 : 2;
      tilesSinceLastQuest = 0;
      return {
        id: `q_${nextQuestId++}`,
        title: pickMissionTitle('neighbor', pair.terrain, pair.partnerTerrain, rng),
        terrain: pair.terrain,
        partnerTerrain: pair.partnerTerrain,
        type: 'neighbor',
        target,
        current: 0,
        status: 'active',
        rewardTiles: NEIGHBOR_QUEST_REWARD_TILES,
        rewardPoints: NEIGHBOR_QUEST_REWARD_POINTS,
      };
    }

    if (tilesPlaced >= 2 && typeRoll < 0.42) {
      tilesSinceLastQuest = 0;
      return {
        id: `q_${nextQuestId++}`,
        title: pickMissionTitle('surround', questTerrain, null, rng),
        terrain: questTerrain,
        type: 'surround',
        target: 6,
        current: 0,
        status: 'active',
        rewardTiles: SURROUND_QUEST_REWARD_TILES,
        rewardPoints: SURROUND_QUEST_REWARD_POINTS,
      };
    }

    const exactCutoff = isHardcore ? 0.68 : 0.58;
    const type = typeRoll < exactCutoff ? 'exact' : 'min';

    const missionsDone = questsCompleted + flagsClosed;
    let target;
    if (isLinear) {
      const scale = Math.min(3, Math.floor(missionsDone / 4));
      target = type === 'min' ? 3 + randInt(2) + scale + (isHardcore ? 1 : 0) : 3 + randInt(3);
    } else {
      const scale = Math.min(4, Math.floor(missionsDone / 3));
      target =
        type === 'min'
          ? 3 + randInt(3) + scale + (isHardcore ? 1 : 0)
          : 3 + randInt(3) + Math.min(2, Math.floor(missionsDone / 5));
    }

    tilesSinceLastQuest = 0;
    return {
      id: `q_${nextQuestId++}`,
      title: pickMissionTitle(type, questTerrain, null, rng),
      terrain: questTerrain,
      type,
      target,
      current: 0,
      status: 'active',
      rewardTiles: type === 'exact' ? EXACT_QUEST_REWARD_TILES : QUEST_REWARD_TILES,
      rewardPoints: QUEST_REWARD_POINTS,
    };
  }

  /**
   * Generate clustered land edges around the 6 hex sides.
   */
  function generateLandEdges() {
    const edges = new Array(6);
    const roll = rng();

    if (roll < 0.14) {
      const t = pickRandom(LAND_TERRAINS);
      edges.fill(t);
    } else if (roll < 0.62) {
      const t1 = pickRandom(LAND_TERRAINS);
      const others = LAND_TERRAINS.filter((t) => t !== t1);
      const t2 = pickRandom(others);
      const split = rng() < 0.55 ? 3 : 4;
      const offset = randInt(6);
      for (let i = 0; i < 6; i++) {
        edges[(i + offset) % 6] = i < split ? t1 : t2;
      }
    } else {
      const shuffled = [...LAND_TERRAINS].sort(() => rng() - 0.5);
      const [t1, t2, t3] = shuffled;
      const pattern = rng() < 0.5 ? [2, 2, 2] : [3, 2, 1];
      const offset = randInt(6);
      let idx = 0;
      const terrains = [t1, t2, t3];
      for (let p = 0; p < pattern.length; p++) {
        for (let k = 0; k < pattern[p]; k++) {
          edges[(idx + offset) % 6] = terrains[p];
          idx += 1;
        }
      }
    }

    return edges;
  }

  function generateLandmarkEdges(landmarkId) {
    const edges = new Array(6);
    const offset = randInt(6);

    if (landmarkId === 'watermill') {
      edges.fill('field');
      const offsets = rng() < 0.55 ? [0, 3] : [0, 2];
      for (const off of offsets) edges[(offset + off) % 6] = 'river';
      return edges;
    }

    if (landmarkId === 'station') {
      edges.fill('village');
      const offsets = rng() < 0.55 ? [0, 3] : [0, 2];
      for (const off of offsets) edges[(offset + off) % 6] = 'rail';
      return edges;
    }

    const primary = LANDMARKS[landmarkId].terrain;
    const secondary = primary === 'meadow' ? 'forest' : 'meadow';
    const primaryCount = rng() < 0.5 ? 4 : 5;
    for (let i = 0; i < 6; i++) {
      edges[(i + offset) % 6] = i < primaryCount ? primary : secondary;
    }
    return edges;
  }

  function getSpecialAllowances(tileNumber) {
    if (mode === 'hardcore') {
      return { allowRiver: true, allowRail: true };
    }
    if (mode === 'classic' || mode === 'daily') {
      return { allowRiver: tileNumber >= 4, allowRail: tileNumber >= 9 };
    }
    if (mode === 'quick') {
      return { allowRiver: tileNumber >= 3, allowRail: tileNumber >= 6 };
    }
    // creative
    return { allowRiver: tileNumber >= 2, allowRail: tileNumber >= 2 };
  }

  function getActiveMissionTerrains(allowRiver, allowRail) {
    const needed = new Set();
    for (const tile of board.values()) {
      const q = tile.quest;
      if (!q || q.status !== 'active') continue;
      if (q.type === 'neighbor' && q.partnerTerrain) {
        needed.add(q.partnerTerrain);
      } else if (q.type === 'min' || q.type === 'exact' || q.type === 'flag') {
        if (q.terrain) needed.add(q.terrain);
      }
    }
    return [...needed].filter((t) => {
      if (t === 'river' && !allowRiver) return false;
      if (t === 'rail' && !allowRail) return false;
      return TERRAINS.includes(t);
    });
  }

  /**
   * Generate a candidate tile (land, river, rail, or unlocked landmark) with natural clustering,
   * mode-appropriate biome pacing, and a gentle ~22% soft bias toward active board missions.
   */
  function generateCandidateTile(allowQuest = true) {
    const tileNumber = tilesPlaced + (currentTile ? 1 : 0) + nextTiles.length + 1;
    const { allowRiver, allowRail } = getSpecialAllowances(tileNumber);

    // Check for unlocked special landmark spawn (~14% chance)
    let landmark = null;
    let edges = null;

    if (profile.unlockedLandmarks.length > 0) {
      const eligible = profile.unlockedLandmarks.filter((id) => {
        if (id === 'watermill' && !allowRiver) return false;
        if (id === 'station' && !allowRail) return false;
        return VALID_LANDMARK_IDS.has(id);
      });
      if (eligible.length > 0 && rng() < LANDMARK_SPAWN_CHANCE) {
        landmark = pickRandom(eligible);
        edges = generateLandmarkEdges(landmark);
      }
    }

    if (!edges) {
      edges = generateLandEdges();
      const specialRoll = rng();
      let special = null;

      if (mode === 'hardcore') {
        if (specialRoll < 0.28) {
          special = specialRoll < 0.15 ? 'river' : 'rail';
        }
      } else if (allowRail && specialRoll < 0.22) {
        special = specialRoll < 0.13 ? 'river' : 'rail';
      } else if (allowRiver && !allowRail && specialRoll < 0.16) {
        special = 'river';
      }

      if (special) {
        const start = randInt(6);
        const shapeRoll = rng();
        let offsets;
        if (shapeRoll < 0.42) {
          offsets = [0, 3]; // straight
        } else if (shapeRoll < 0.78) {
          offsets = [0, 2]; // gentle curve
        } else if (shapeRoll < 0.92) {
          offsets = [0, 1]; // bend
        } else {
          offsets = [0, 2, 4]; // 3-way fork
        }
        for (const off of offsets) {
          edges[(start + off) % 6] = special;
        }
      }

      // Gentle ~22% soft bias toward including one terrain from an active board mission
      const missionTerrains = getActiveMissionTerrains(allowRiver, allowRail);
      if (missionTerrains.length > 0 && rng() < MISSION_BIAS_CHANCE) {
        const favored = pickRandom(missionTerrains);
        if (!edges.includes(favored)) {
          if (STRICT_TERRAINS.has(favored)) {
            if (!special) {
              const start = randInt(6);
              const offsets = rng() < 0.55 ? [0, 3] : [0, 2];
              for (const off of offsets) {
                edges[(start + off) % 6] = favored;
              }
            }
          } else {
            const start = randInt(6);
            let painted = 0;
            for (let i = 0; i < 6 && painted < 2; i++) {
              const idx = (start + i) % 6;
              if (!STRICT_TERRAINS.has(edges[idx])) {
                edges[idx] = favored;
                painted += 1;
              }
            }
          }
        }
      }
    }

    // Ensure tile 2 always carries at least one quest-eligible biome for the welcoming starter mission
    if (allowQuest && tileNumber === 2 && !edges.some((t) => QUEST_TERRAINS.includes(t))) {
      const start = randInt(6);
      const starterBiome = pickRandom(['forest', 'village', 'field']);
      edges[start] = starterBiome;
      edges[(start + 1) % 6] = starterBiome;
      edges[(start + 2) % 6] = starterBiome;
    }

    tilesSinceLastQuest += 1;
    const quest = allowQuest
      ? maybeCreateQuest(edges, { tileNumber, allowRiver, allowRail })
      : null;

    return {
      id: nextTileId++,
      edges,
      center: pickCenterTerrain(edges),
      rotation: 0,
      quest,
      landmark,
      seed: makeSeed(),
      placedAt: null,
      isPerfect: false,
    };
  }

  /**
   * Synthesize a tile guaranteed to fit a specific frontier spot's strict constraints.
   */
  function synthesizeGuaranteedPlayableTile() {
    const frontier = getFrontierCoords();
    const spot = frontier[0];
    const edges = generateLandEdges();

    if (spot) {
      for (const { q: nq, r: nr, dir } of hexNeighbors(spot.q, spot.r)) {
        const neighbor = board.get(hexKey(nq, nr));
        if (!neighbor) continue;
        const neighborEdge = getEffectiveEdges(neighbor)[oppositeDir(dir)];
        if (neighborEdge === 'river' || neighborEdge === 'rail') {
          edges[dir] = neighborEdge;
        }
      }
    }

    return {
      id: nextTileId++,
      edges,
      center: pickCenterTerrain(edges),
      rotation: 0,
      quest: null,
      landmark: null,
      seed: makeSeed(),
      placedAt: null,
      isPerfect: false,
    };
  }

  /**
   * Generate a tile that is guaranteed to have at least 1 valid placement on the current board.
   */
  function generatePlayableTile(allowQuest = true) {
    for (let attempt = 0; attempt < 24; attempt++) {
      const candidate = generateCandidateTile(allowQuest);
      if (hasAnyValidPlacement(candidate)) {
        return candidate;
      }
    }
    return synthesizeGuaranteedPlayableTile();
  }

  function refillQueue() {
    const desiredNextCount =
      mode === 'creative'
        ? NEXT_QUEUE_SIZE
        : Math.max(0, Math.min(NEXT_QUEUE_SIZE, tilesLeft - (currentTile ? 1 : 0)));

    while (nextTiles.length < desiredNextCount) {
      nextTiles.push(generatePlayableTile(true));
    }
    if (nextTiles.length > desiredNextCount) {
      nextTiles.length = desiredNextCount;
    }
  }

  function createStarterTile() {
    return {
      id: nextTileId++,
      edges: ['meadow', 'meadow', 'forest', 'forest', 'village', 'meadow'],
      center: 'meadow',
      rotation: 0,
      quest: null,
      landmark: null,
      seed: makeSeed(),
      placedAt: Date.now(),
      isPerfect: false,
    };
  }

  function newGame(targetMode = mode, runOptions = {}) {
    mode = normalizeMode(targetMode);
    if (mode === 'daily') {
      dailyDate = runOptions.dailyDate || options.dailyDate || getTodayDateKey();
      worldSeed = dateKeyToSeed(dailyDate);
      rng = createRng(worldSeed);
    } else {
      dailyDate = null;
      rng = baseRng;
      if (typeof runOptions.worldSeed === 'number' && Number.isFinite(runOptions.worldSeed)) {
        worldSeed = runOptions.worldSeed >>> 0;
      } else if (typeof options.rngSeed === 'number' && Number.isFinite(options.rngSeed)) {
        worldSeed = ((options.rngSeed >>> 0) + Math.imul(profile.totalGames + 1, 2654435761)) >>> 0;
      } else {
        worldSeed = (Math.floor(Math.random() * 0x7fffffff) + 1) >>> 0;
      }
    }
    worldName = generateWorldName(worldSeed);

    board = new Map();
    nextTileId = 1;
    nextQuestId = 1;
    tilesSinceLastQuest = 0;
    score = 0;
    tilesPlaced = 0;
    questsCompleted = 0;
    flagsClosed = 0;
    perfects = 0;
    doublePerfects = 0;
    streak = 0;
    maxStreak = 0;
    largestGroups = emptyLargestGroups();
    runUnlocks = emptyRunUnlocks();
    runNewBest = false;
    gameOver = false;
    tilesLeft = getModeConfig(mode).tiles;

    profile.totalGames += 1;
    persistProfile();

    board.set(hexKey(0, 0), createStarterTile());

    currentTile = null;
    nextTiles = [];
    currentTile = generatePlayableTile(false);
    refillQueue();
    invalidateCache();

    return getState();
  }

  function setMode(targetMode) {
    const normalized = normalizeMode(targetMode);
    if (normalized === mode && !gameOver) {
      return getState();
    }

    mode = normalized;
    if (mode === 'daily' && !dailyDate) {
      dailyDate = options.dailyDate || getTodayDateKey();
    }

    if (mode === 'creative') {
      tilesLeft = Infinity;
      gameOver = false;
      if (!currentTile) {
        currentTile = generatePlayableTile(true);
      }
      refillQueue();
    } else {
      if (!Number.isFinite(tilesLeft)) {
        tilesLeft = getModeConfig(mode).tiles;
      }
      if (tilesLeft <= 0) {
        gameOver = true;
        currentTile = null;
        nextTiles = [];
      } else {
        gameOver = false;
        if (!currentTile) {
          currentTile = generatePlayableTile(true);
        }
        refillQueue();
      }
    }

    invalidateCache();
    return getState();
  }

  function rotateCurrent(delta = 1) {
    if (!currentTile || gameOver) return null;
    currentTile.rotation = (((currentTile.rotation + delta) % 6) + 6) % 6;
    invalidateCache();
    return currentTile.rotation;
  }

  function hasActiveFlagInGroup(keys, terrain) {
    for (const k of keys) {
      const t = board.get(k);
      if (
        t?.quest &&
        t.quest.status === 'active' &&
        t.quest.type === 'flag' &&
        t.quest.terrain === terrain
      ) {
        return true;
      }
    }
    return false;
  }

  /**
   * Evaluate all active quests (bubble missions & flags) on the board after a placement.
   */
  function evaluateQuests(placedKey = null) {
    const completedQuests = [];
    const completedFlags = [];
    const spawnedFlags = [];
    const failedQuests = [];
    let questPoints = 0;
    let questTiles = 0;

    const activeEntries = [];
    for (const [key, tile] of board.entries()) {
      if (tile.quest && tile.quest.status === 'active') {
        activeEntries.push([key, tile]);
      }
    }

    for (const [key, tile] of activeEntries) {
      const quest = tile.quest;
      if (!quest || quest.status !== 'active') continue;

      const { q, r } = parseHexKey(key);

      if (quest.type === 'surround') {
        let filledNeighbors = 0;
        for (const { q: nq, r: nr } of hexNeighbors(q, r)) {
          if (board.has(hexKey(nq, nr))) {
            filledNeighbors += 1;
          }
        }
        quest.current = filledNeighbors;
        if (quest.current >= quest.target) {
          quest.status = 'completed';
          questsCompleted += 1;
          questPoints += quest.rewardPoints;
          questTiles += quest.rewardTiles;
          completedQuests.push({ ...quest, q, r, key });
        }
        continue;
      }

      const group = getConnectedGroup(board, q, r, quest.terrain);

      if (quest.type === 'neighbor') {
        const partner = quest.partnerTerrain;
        const partnerTileKeys = new Set();
        for (const gKey of group.keys) {
          const { q: gq, r: gr } = parseHexKey(gKey);
          for (const { q: nq, r: nr } of hexNeighbors(gq, gr)) {
            const nKey = hexKey(nq, nr);
            if (group.keys.has(nKey)) continue;
            const neighbor = board.get(nKey);
            if (!neighbor) continue;
            if (
              (Array.isArray(neighbor.edges) && neighbor.edges.includes(partner)) ||
              neighbor.center === partner
            ) {
              partnerTileKeys.add(nKey);
            }
          }
        }
        quest.current = partnerTileKeys.size;
        if (quest.current >= quest.target) {
          quest.status = 'completed';
          questsCompleted += 1;
          questPoints += quest.rewardPoints;
          questTiles += quest.rewardTiles;
          completedQuests.push({ ...quest, q, r, key });
        }
        continue;
      }

      quest.current = group.size;

      if (quest.type === 'flag') {
        quest.target = group.size;
        quest.openEdges = group.openEdges;
        quest.rewardPoints = Math.max(100, group.size * 50);

        if (group.openEdges === 0 && group.size > 0) {
          quest.status = 'completed';
          flagsClosed += 1;
          questPoints += quest.rewardPoints;
          questTiles += quest.rewardTiles;
          const completed = { ...quest, q, r, key };
          completedQuests.push(completed);
          completedFlags.push(completed);
        }
      } else if (quest.type === 'min') {
        if (quest.current >= quest.target) {
          quest.status = 'completed';
          questsCompleted += 1;
          questPoints += quest.rewardPoints;
          questTiles += quest.rewardTiles;
          completedQuests.push({ ...quest, q, r, key });

          const flagMinTiles = mode === 'quick' ? 3 : 5;
          const flagConvertChance = mode === 'quick' ? 0.55 : 0.45;
          if (
            tilesPlaced >= flagMinTiles &&
            group.openEdges > 0 &&
            !hasActiveFlagInGroup(group.keys, quest.terrain) &&
            countActiveQuests() < 5 &&
            rng() < flagConvertChance
          ) {
            let flagHostKey = null;
            if (placedKey && group.keys.has(placedKey) && !board.get(placedKey)?.quest) {
              flagHostKey = placedKey;
            } else {
              for (const k of group.keys) {
                if (!board.get(k)?.quest) {
                  flagHostKey = k;
                  break;
                }
              }
            }
            if (flagHostKey) {
              const hostTile = board.get(flagHostKey);
              const flagQuest = {
                id: `q_${nextQuestId++}`,
                title: pickMissionTitle('flag', quest.terrain, null, rng),
                terrain: quest.terrain,
                type: 'flag',
                target: group.size,
                current: group.size,
                openEdges: group.openEdges,
                status: 'active',
                rewardTiles: FLAG_REWARD_TILES,
                rewardPoints: Math.max(100, group.size * 50),
              };
              hostTile.quest = flagQuest;
              const hostCoords = parseHexKey(flagHostKey);
              spawnedFlags.push({ ...flagQuest, q: hostCoords.q, r: hostCoords.r, key: flagHostKey });
            }
          }
        }
      } else if (quest.type === 'exact') {
        if (quest.current === quest.target) {
          quest.status = 'completed';
          questsCompleted += 1;
          questPoints += quest.rewardPoints;
          questTiles += quest.rewardTiles;
          completedQuests.push({ ...quest, q, r, key });
        } else if (quest.current > quest.target) {
          quest.status = 'failed';
          failedQuests.push({ ...quest, q, r, key });
        }
      }
    }

    return { completedQuests, completedFlags, spawnedFlags, failedQuests, questPoints, questTiles };
  }

  /**
   * Place `currentTile` at `(q, r)` if valid, updating score, streaks, landmarks,
   * quests, perfects, milestones, challenges, meta-progression unlocks, and tile stack.
   */
  function placeTile(q, r) {
    if (gameOver || !currentTile) {
      return {
        ok: false,
        reason: gameOver ? 'game_over' : 'no_tile',
        pointsGained: 0,
        tilesGained: 0,
        matchedEdges: [],
        completedQuests: [],
        completedFlags: [],
        spawnedFlags: [],
        failedQuests: [],
        newPerfects: [],
        isDoublePerfect: false,
        levelUps: [],
        streak,
        streakBonus: 0,
        landmarkBonus: 0,
        newlyUnlockedChallenges: [],
        newlyUnlockedLandmarks: [],
        newlyUnlockedThemes: [],
        newlyUnlockedBadges: [],
        isNewBest: false,
        gameOver,
      };
    }

    const check = canPlace(q, r, currentTile);
    if (!check.valid) {
      return {
        ok: false,
        reason: check.reason,
        pointsGained: 0,
        tilesGained: 0,
        matchedEdges: check.matchedEdges,
        completedQuests: [],
        completedFlags: [],
        spawnedFlags: [],
        failedQuests: [],
        newPerfects: [],
        isDoublePerfect: false,
        levelUps: [],
        streak,
        streakBonus: 0,
        landmarkBonus: 0,
        newlyUnlockedChallenges: [],
        newlyUnlockedLandmarks: [],
        newlyUnlockedThemes: [],
        newlyUnlockedBadges: [],
        isNewBest: false,
        gameOver,
      };
    }

    const scoreMultiplier = getModeConfig(mode).scoreMultiplier;
    const prevLevel = getLevelInfo(questsCompleted + flagsClosed, mode).level;

    const placedTile = currentTile;
    placedTile.placedAt = Date.now();
    const key = hexKey(q, r);
    board.set(key, placedTile);
    tilesPlaced += 1;

    if (mode !== 'creative') {
      tilesLeft = Math.max(0, tilesLeft - 1);
    }

    const edgePoints = check.matchedEdges.length * POINTS_PER_MATCHED_EDGE;
    let perfectPoints = 0;
    let tilesGained = 0;

    // Harmony Streak Combo
    if (
      (check.matchedEdges.length >= 2 && check.mismatchedEdges.length === 0) ||
      check.matchedEdges.length >= 3
    ) {
      streak += 1;
    } else {
      streak = 0;
    }
    if (streak > maxStreak) {
      maxStreak = streak;
    }
    const rawStreakBonus = streak >= 2 ? Math.min(streak, 6) * 5 : 0;
    const streakBonus = Math.round(rawStreakBonus * scoreMultiplier);

    // Special Landmark placement bonus
    const rawLandmarkBonus =
      placedTile.landmark && LANDMARKS[placedTile.landmark]
        ? LANDMARKS[placedTile.landmark].bonusPoints
        : 0;
    const landmarkBonus = Math.round(rawLandmarkBonus * scoreMultiplier);

    // Check Perfect 6/6 on the newly placed tile AND all 6 of its neighbors
    const newPerfects = [];
    const perfectCandidates = [{ q, r }, ...hexNeighbors(q, r).map((n) => ({ q: n.q, r: n.r }))];
    for (const pos of perfectCandidates) {
      const pKey = hexKey(pos.q, pos.r);
      const candidate = board.get(pKey);
      if (!candidate || candidate.isPerfect) continue;
      if (isTilePerfectOnBoard(board, pos.q, pos.r)) {
        candidate.isPerfect = true;
        perfects += 1;
        perfectPoints += PERFECT_BONUS_POINTS;
        tilesGained += PERFECT_BONUS_TILES;
        newPerfects.push({ q: pos.q, r: pos.r, key: pKey, tile: candidate });
      }
    }

    // Double / Multi-Perfect Celebration Bonus
    const isDoublePerfect = newPerfects.length >= 2;
    if (isDoublePerfect) {
      doublePerfects += 1;
      perfectPoints += DOUBLE_PERFECT_BONUS_POINTS;
      tilesGained += DOUBLE_PERFECT_BONUS_TILES;
    }

    // Evaluate all active quests (bubbles & flags) across connected terrain groups
    const {
      completedQuests,
      completedFlags,
      spawnedFlags,
      failedQuests,
      questPoints,
      questTiles,
    } = evaluateQuests(key);
    tilesGained += questTiles;

    const scaledCorePoints = Math.round((edgePoints + perfectPoints + questPoints) * scoreMultiplier);
    const pointsGained = scaledCorePoints + streakBonus + landmarkBonus;

    score += pointsGained;

    // Check in-run mission-driven level milestones
    const newLevel = getLevelInfo(questsCompleted + flagsClosed, mode).level;
    const levelUps = [];
    if (newLevel > prevLevel) {
      for (let lvl = prevLevel + 1; lvl <= newLevel; lvl++) {
        tilesGained += LEVEL_UP_REWARD_TILES;
        levelUps.push({
          level: lvl,
          name: getLevelName(lvl),
          rewardTiles: LEVEL_UP_REWARD_TILES,
        });
      }
    }

    if (mode !== 'creative' && tilesGained > 0) {
      tilesLeft += tilesGained;
    }

    const willEndGame = mode !== 'creative' && tilesLeft <= 0;

    // Track largest connected groups for each terrain touched by this placement
    const placedTerrains = new Set(placedTile.edges);
    for (const t of placedTerrains) {
      const g = getConnectedGroup(board, q, r, t);
      if (g.size > (largestGroups[t] || 0)) {
        largestGroups[t] = g.size;
      }
      if (g.size > (profile.largestGroupsEver[t] || 0)) {
        profile.largestGroupsEver[t] = g.size;
      }
    }

    // Per-mode best scores & Daily Seed streak tracking
    let isNewBest = false;
    if (mode === 'daily') {
      const dKey = dailyDate || getTodayDateKey();
      if (profile.lastDailyDate !== dKey) {
        if (isNextDay(profile.lastDailyDate, dKey)) {
          profile.dailyStreak = (profile.dailyStreak || 0) + 1;
        } else {
          profile.dailyStreak = 1;
        }
        profile.lastDailyDate = dKey;
      }
      const prevDailyBest = profile.dailyBestByDate[dKey] || 0;
      if (score > prevDailyBest) {
        profile.dailyBestByDate[dKey] = score;
        isNewBest = true;
      }
      if (score > (profile.bestScores.daily || 0)) {
        profile.bestScores.daily = score;
      }
      if (willEndGame) {
        profile.dailyGamesFinished = (profile.dailyGamesFinished || 0) + 1;
      }
    } else if (mode !== 'creative') {
      const prevModeBest = profile.bestScores[mode] || 0;
      if (score > prevModeBest) {
        profile.bestScores[mode] = score;
        isNewBest = true;
      }
    }

    if (isNewBest) {
      runNewBest = true;
    }

    if (score > bestScore) {
      bestScore = score;
      persistBestScore();
    }

    // Update persistent meta-progression profile & evaluate challenges/unlocks
    profile.totalTilesPlaced += 1;
    profile.totalMissions += completedQuests.length;
    profile.totalFlagsClosed += completedFlags.length;
    profile.totalPerfects += newPerfects.length;
    if (streak > (profile.maxStreakEver || 0)) {
      profile.maxStreakEver = streak;
    }
    if (bestScore > profile.bestScore) {
      profile.bestScore = bestScore;
    }

    const {
      newlyUnlockedChallenges,
      newlyUnlockedLandmarks,
      newlyUnlockedThemes,
      newlyUnlockedBadges,
    } = evaluateChallengesAndUnlocks();

    if (newlyUnlockedChallenges.length) runUnlocks.challenges.push(...newlyUnlockedChallenges);
    if (newlyUnlockedLandmarks.length) runUnlocks.landmarks.push(...newlyUnlockedLandmarks);
    if (newlyUnlockedThemes.length) runUnlocks.themes.push(...newlyUnlockedThemes);
    if (newlyUnlockedBadges.length) runUnlocks.badges.push(...newlyUnlockedBadges);

    persistProfile();

    // Advance tile stack
    if (willEndGame) {
      currentTile = null;
      nextTiles = [];
      gameOver = true;
    } else {
      let next = nextTiles.shift() || generatePlayableTile(true);
      if (!hasAnyValidPlacement(next)) {
        next = generatePlayableTile(true);
      }
      currentTile = next;
      refillQueue();
    }

    invalidateCache();

    return {
      ok: true,
      q,
      r,
      key,
      tile: placedTile,
      pointsGained,
      tilesGained,
      matchedEdges: check.matchedEdges,
      completedQuests,
      completedFlags,
      spawnedFlags,
      failedQuests,
      newPerfects,
      isDoublePerfect,
      levelUps,
      streak,
      streakBonus,
      landmarkBonus,
      newlyUnlockedChallenges,
      newlyUnlockedLandmarks,
      newlyUnlockedThemes,
      newlyUnlockedBadges,
      isNewBest,
      gameOver,
    };
  }

  function getModeBestScore() {
    if (mode === 'daily') {
      const dKey = dailyDate || getTodayDateKey();
      return profile.dailyBestByDate[dKey] || 0;
    }
    if (mode === 'creative') {
      return bestScore;
    }
    return profile.bestScores[mode] || 0;
  }

  function getChronicle() {
    const totalMissionsDone = questsCompleted + flagsClosed;
    const levelInfo = getLevelInfo(totalMissionsDone, mode);
    const landmarksPlaced = [];
    for (const t of board.values()) {
      if (t && t.landmark) {
        landmarksPlaced.push(t.landmark);
      }
    }
    return generateChronicle({
      worldName,
      mode,
      score,
      tilesPlaced,
      levelName: levelInfo.levelName,
      totalMissionsDone,
      flagsClosed,
      perfects,
      maxStreak,
      largestGroups: { ...largestGroups },
      landmarksPlaced,
    });
  }

  function getState() {
    const totalMissionsDone = questsCompleted + flagsClosed;
    const levelInfo = getLevelInfo(totalMissionsDone, mode);
    const modeCfg = getModeConfig(mode);
    return {
      mode,
      dailyDate,
      worldSeed,
      worldName,
      scoreMultiplier: modeCfg.scoreMultiplier,
      board,
      currentTile,
      nextTiles,
      tilesLeft,
      score,
      bestScore,
      modeBestScore: getModeBestScore(),
      tilesPlaced,
      questsCompleted,
      flagsClosed,
      totalMissionsDone,
      perfects,
      doublePerfects,
      streak,
      maxStreak,
      largestGroups: { ...largestGroups },
      runUnlocks: {
        challenges: [...runUnlocks.challenges],
        landmarks: [...runUnlocks.landmarks],
        themes: [...runUnlocks.themes],
        badges: [...runUnlocks.badges],
      },
      runNewBest,
      gameOver,
      validSpots: computeValidSpots(),
      level: levelInfo.level,
      levelName: levelInfo.levelName,
      levelSubtitle: levelInfo.levelSubtitle,
      levelProgress: levelInfo.levelProgress,
      nextMilestoneMissions: levelInfo.nextMilestoneMissions,
      chronicle: getChronicle(),
      activeTheme: profile.activeTheme,
      autoPlace: Boolean(profile.autoPlace),
      showTips: Boolean(profile.showTips),
      tutorialDone: Boolean(profile.tutorialDone),
      profile: getProfile(),
    };
  }

  function serialize() {
    return {
      version: 1,
      mode,
      dailyDate,
      worldSeed,
      worldName,
      board: Array.from(board.entries()),
      currentTile,
      nextTiles,
      tilesLeft: tilesLeft === Infinity ? 'Infinity' : tilesLeft,
      score,
      bestScore,
      tilesPlaced,
      questsCompleted,
      flagsClosed,
      perfects,
      doublePerfects,
      streak,
      maxStreak,
      largestGroups,
      runUnlocks,
      runNewBest,
      gameOver,
      nextTileId,
      nextQuestId,
      tilesSinceLastQuest,
    };
  }

  function save() {
    const payload = serialize();
    if (!storage) return payload;
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(payload));
      persistBestScore();
      persistProfile();
    } catch {
      // Ignore storage failures
    }
    return payload;
  }

  function load() {
    if (!storage) return false;
    try {
      const raw = storage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      if (!data || data.version !== 1 || !Array.isArray(data.board) || data.board.length === 0) {
        return false;
      }

      mode = normalizeMode(data.mode);
      dailyDate =
        mode === 'daily'
          ? typeof data.dailyDate === 'string' && data.dailyDate
            ? data.dailyDate
            : getTodayDateKey()
          : null;
      board = new Map(data.board);
      if (typeof data.worldSeed === 'number' && Number.isFinite(data.worldSeed)) {
        worldSeed = data.worldSeed >>> 0;
      } else if (mode === 'daily' && dailyDate) {
        worldSeed = dateKeyToSeed(dailyDate);
      } else {
        const starterTile = board.get(hexKey(0, 0));
        worldSeed =
          starterTile && typeof starterTile.seed === 'number' && Number.isFinite(starterTile.seed)
            ? starterTile.seed >>> 0
            : 1;
      }
      worldName =
        typeof data.worldName === 'string' && data.worldName.trim().length > 0
          ? data.worldName.trim()
          : generateWorldName(worldSeed);
      currentTile = data.currentTile || null;
      nextTiles = Array.isArray(data.nextTiles) ? data.nextTiles : [];
      tilesLeft = data.tilesLeft === 'Infinity' ? Infinity : Number(data.tilesLeft);
      if (!Number.isFinite(tilesLeft) && mode !== 'creative') {
        tilesLeft = getModeConfig(mode).tiles;
      }
      score = Number(data.score) || 0;
      bestScore = Math.max(readBestScore(), profile.bestScore, Number(data.bestScore) || 0, score);
      profile.bestScore = bestScore;
      tilesPlaced = Number(data.tilesPlaced) || 0;
      questsCompleted = Number(data.questsCompleted) || 0;
      flagsClosed = Number(data.flagsClosed) || 0;
      perfects = Number(data.perfects) || 0;
      doublePerfects = Math.max(0, Number(data.doublePerfects) || 0);
      streak = Math.max(0, Number(data.streak) || 0);
      maxStreak = Math.max(streak, Number(data.maxStreak) || 0);
      largestGroups = emptyLargestGroups();
      if (data.largestGroups && typeof data.largestGroups === 'object') {
        for (const t of TERRAINS) {
          largestGroups[t] = Math.max(0, Number(data.largestGroups[t]) || 0);
        }
      }
      runUnlocks = emptyRunUnlocks();
      if (data.runUnlocks && typeof data.runUnlocks === 'object') {
        if (Array.isArray(data.runUnlocks.challenges)) runUnlocks.challenges = [...data.runUnlocks.challenges];
        if (Array.isArray(data.runUnlocks.landmarks)) runUnlocks.landmarks = [...data.runUnlocks.landmarks];
        if (Array.isArray(data.runUnlocks.themes)) runUnlocks.themes = [...data.runUnlocks.themes];
        if (Array.isArray(data.runUnlocks.badges)) runUnlocks.badges = [...data.runUnlocks.badges];
      }
      runNewBest = Boolean(data.runNewBest);
      gameOver = Boolean(data.gameOver);
      nextTileId = Number(data.nextTileId) || board.size + nextTiles.length + 2;
      nextQuestId = Number(data.nextQuestId) || 1;
      tilesSinceLastQuest = Number(data.tilesSinceLastQuest) || 0;

      if (!gameOver && !currentTile && (mode === 'creative' || tilesLeft > 0)) {
        currentTile = generatePlayableTile(true);
      }
      if (!gameOver) {
        refillQueue();
      }
      invalidateCache();
      return true;
    } catch {
      return false;
    }
  }

  // Initialize fresh game on creation
  newGame(initialMode);

  return {
    getState,
    getChronicle,
    rotateCurrent,
    canPlace,
    placeTile,
    getGroupKeys,
    getProfile,
    getChallengeProgress,
    setTheme,
    setAutoPlace,
    hasSeenTip,
    markTipSeen,
    setShowTips,
    resetTips,
    setTutorialDone,
    setMode,
    newGame,
    save,
    load,
  };
}
