import { hexKey, parseHexKey, axialToPixel, hexNeighbors } from './hex.js';
import {
  createGame,
  TERRAIN_META,
  BIOME_THEMES,
  GAME_MODES,
  LANDMARKS,
  LANDMARK_LIST,
  CHALLENGES,
  getTodayDateKey,
} from './game.js';
import { createRenderer } from './renderer.js';
import { createAudio } from './audio.js';
import { getSpriteSvg } from './sprites.js';
import { LANDMARK_LORE, THEME_LORE, getRealmChapter } from './lore.js';

const DRAG_THRESHOLD_PX = 8;
const TILE_DRAG_THRESHOLD_PX = 10;
const TOUCH_DRAG_LIFT_Y = -48;
const ACTIVE_TILE_HEX_SIZE = 46;
const HEX_SIZE = 54;
const LOCK_IN_DIST = HEX_SIZE * 0.56;
const LOCK_OUT_DIST = HEX_SIZE * 0.76;

const VALID_TERRAIN_SPRITES = new Set(['meadow', 'forest', 'village', 'field', 'river', 'rail']);
const VALID_LANDMARK_SPRITES = new Set(['windmill', 'ancient_oak', 'watermill', 'station', 'tower', 'castle']);
const VALID_MODE_SPRITES = new Set(['classic', 'daily', 'quick', 'hardcore', 'creative']);

function getTerrainSpriteName(terrain) {
  return VALID_TERRAIN_SPRITES.has(terrain) ? terrain : 'meadow';
}

function getLandmarkSpriteName(landmarkId) {
  return VALID_LANDMARK_SPRITES.has(landmarkId) ? landmarkId : 'castle';
}

function getModeSpriteName(modeId) {
  return VALID_MODE_SPRITES.has(modeId) ? modeId : 'classic';
}

function createSpriteNode(name, size = 16, className = '') {
  const tpl = document.createElement('template');
  tpl.innerHTML = getSpriteSvg(name, { size, className }).trim();
  return tpl.content.firstElementChild || document.createTextNode('');
}

function setSpriteLabel(el, spriteName, text, { size = 16, className = '', position = 'before' } = {}) {
  if (!el) return;
  const nodes = [];
  if (position === 'after') {
    if (text) nodes.push(document.createTextNode(text));
    if (spriteName) nodes.push(createSpriteNode(spriteName, size, className));
  } else {
    if (spriteName) nodes.push(createSpriteNode(spriteName, size, className));
    if (text) nodes.push(document.createTextNode(text));
  }
  el.replaceChildren(...nodes);
}

function hydrateSprites(root = document) {
  const placeholders = root.querySelectorAll('[data-sprite]');
  for (const el of placeholders) {
    const name = el.dataset.sprite;
    if (!name) continue;
    const size = Number(el.dataset.size) || 18;
    const extraClass = el.dataset.spriteClass || '';
    el.replaceChildren(createSpriteNode(name, size, extraClass));
  }
}

const THEME_SWATCHES = {
  spring: ['#6a8f63', '#c8644c', '#d8b44c', '#5ba4c7'],
  autumn: ['#c45b35', '#d99a32', '#688296', '#8d5b3e'],
  winter: ['#4c6d63', '#8c3b47', '#7fa8c4', '#dce6ee'],
  blossom: ['#e59ab0', '#5a6382', '#6ab8b0', '#f5d2dc'],
  twilight: ['#3a6b68', '#e8b954', '#7484b5', '#4c3f70'],
};

const THEME_CHROME_COLORS = {
  spring: '#f2ebd9',
  autumn: '#efe1c9',
  winter: '#e7edf2',
  blossom: '#f4e7e5',
  twilight: '#ddd6e3',
};

const MODAL_DELAY_MS = 450;
const MODAL_CHAIN_GAP_MS = 180;
const UNLOCK_TILE_HEX_SIZE = 52;

const DEFAULT_THEMES = [
  { id: 'spring', name: 'Spring', unlockLabel: 'Unlocked' },
  { id: 'autumn', name: 'Autumn', unlockLabel: 'Complete 5 missions or 300 pts' },
  { id: 'winter', name: 'Winter', unlockLabel: 'Close 2 flags or 700 pts' },
  { id: 'blossom', name: 'Blossom', unlockLabel: '3 perfects or 1,200 pts' },
  { id: 'twilight', name: 'Twilight', unlockLabel: 'Score 1,500+ in one run' },
];

const MODE_SHORT_LABELS = {
  classic: 'Classic',
  daily: 'Daily',
  quick: 'Quick',
  hardcore: 'Hardcore',
  creative: 'Creative',
};

const canvas = document.getElementById('game-canvas');
const btnHudLevel = document.getElementById('btn-hud-level');
const scoreEl = document.getElementById('score-value');
const levelBadgeEl = document.getElementById('level-badge');
const missionProgressLabelEl = document.getElementById('mission-progress-label');
const levelProgressBarEl = document.getElementById('level-progress-bar');
const levelProgressFillEl = document.getElementById('level-progress-fill');
const hudSubBadgesEl = document.getElementById('hud-sub-badges');
const modeBadgeEl = document.getElementById('mode-badge');
const streakBadgeEl = document.getElementById('streak-badge');
const questsStripEl = document.getElementById('quests-strip');
const toastContainerEl = document.getElementById('toast-container');
const worldArrivalBannerEl = document.getElementById('world-arrival-banner');
const worldArrivalEyebrowEl = document.getElementById('world-arrival-eyebrow');
const worldArrivalNameEl = document.getElementById('world-arrival-name');
const worldArrivalSubtitleEl = document.getElementById('world-arrival-subtitle');
const microTutorialEl = document.getElementById('micro-tutorial');
const microTutorialIconEl = document.getElementById('micro-tutorial-icon');
const microTutorialDotsEl = document.getElementById('micro-tutorial-dots');
const microTutorialStepLabelEl = document.getElementById('micro-tutorial-step-label');
const microTutorialTextEl = document.getElementById('micro-tutorial-text');
const btnSkipTutorial = document.getElementById('btn-skip-tutorial');
const placementHintEl = document.getElementById('placement-hint');
const landmarkPillEl = document.getElementById('landmark-pill');

const bottomDockEl = document.querySelector('.bottom-dock');
const tilePedestalEl = document.getElementById('tile-pedestal');
const currentTileCanvas = document.getElementById('current-tile-canvas');
const tileRotateCueEl = document.getElementById('tile-rotate-cue');
const tilesLeftPillEl = document.getElementById('tiles-left-pill');
const tilesLeftEl = document.getElementById('tiles-left-value');

const btnHelp = document.getElementById('btn-help');
const btnSound = document.getElementById('btn-sound');
const btnRecenter = document.getElementById('btn-recenter');
const btnMenu = document.getElementById('btn-menu');
const btnCurrentTile = document.getElementById('btn-current-tile');
const btnPlace = document.getElementById('btn-place');
const placePtsEl = document.getElementById('place-pts');

const menuDialog = document.getElementById('menu-dialog');
const menuModeLabel = document.getElementById('menu-mode-label');
const btnMenuClose = document.getElementById('btn-menu-close');
const menuTabs = Array.from(document.querySelectorAll('.menu-tab'));
const menuPanels = {
  play: document.getElementById('panel-play'),
  progress: document.getElementById('panel-progress'),
  themes: document.getElementById('panel-themes'),
};
const metaThemeColorEl = document.getElementById('meta-theme-color');
const toggleAutoPlace = document.getElementById('toggle-auto-place');
const toggleShowTips = document.getElementById('toggle-show-tips');
const modesListEl = document.getElementById('modes-list');
const btnResume = document.getElementById('btn-resume');
const btnSavePostcardMenu = document.getElementById('btn-save-postcard-menu');
const btnRestartMode = document.getElementById('btn-restart-mode');
const btnMenuHelp = document.getElementById('btn-menu-help');

const bestClassicEl = document.getElementById('best-classic');
const bestDailyEl = document.getElementById('best-daily');
const bestQuickEl = document.getElementById('best-quick');
const bestHardcoreEl = document.getElementById('best-hardcore');
const landmarksRowEl = document.getElementById('landmarks-row');
const challengesListEl = document.getElementById('challenges-list');
const themesGridEl = document.getElementById('themes-grid');

const helpDialog = document.getElementById('help-dialog');
const btnHelpClose = document.getElementById('btn-help-close');
const btnHelpDone = document.getElementById('btn-help-done');
const btnReplayTutorial = document.getElementById('btn-replay-tutorial');
const btnResetTips = document.getElementById('btn-reset-tips');

const unlockDialog = document.getElementById('unlock-dialog');
const unlockEyebrowEl = document.getElementById('unlock-eyebrow');
const btnUnlockClose = document.getElementById('btn-unlock-close');
const unlockTileWrapEl = document.getElementById('unlock-tile-wrap');
const unlockTileCanvas = document.getElementById('unlock-tile-canvas');
const unlockSwatchWrapEl = document.getElementById('unlock-swatch-wrap');
const unlockSwatchesEl = document.getElementById('unlock-swatches');
const unlockSwatchCaptionEl = document.getElementById('unlock-swatch-caption');
const unlockEmblemWrapEl = document.getElementById('unlock-emblem-wrap');
const unlockEmblemEl = document.getElementById('unlock-emblem');
const unlockTitleEl = document.getElementById('unlock-title');
const unlockEpigraphEl = document.getElementById('unlock-epigraph');
const unlockDescEl = document.getElementById('unlock-desc');
const unlockBulletsEl = document.getElementById('unlock-bullets');
const unlockMetaEl = document.getElementById('unlock-meta');
const btnUnlockSecondary = document.getElementById('btn-unlock-secondary');
const btnUnlockOk = document.getElementById('btn-unlock-ok');

const gameoverDialog = document.getElementById('gameover-dialog');
const goModeBadgeEl = document.getElementById('go-mode-badge');
const goEpithetEl = document.getElementById('go-epithet');
const gameoverTitleEl = document.getElementById('gameover-title');
const gameoverEpitaphEl = document.getElementById('gameover-epitaph');
const gameoverNewBest = document.getElementById('gameover-new-best');
const goScoreEl = document.getElementById('go-score');
const goBestEl = document.getElementById('go-best');
const goLevelEl = document.getElementById('go-level');
const goLargestBiomeEl = document.getElementById('go-largest-biome');
const goMaxStreakEl = document.getElementById('go-max-streak');
const goQuestsEl = document.getElementById('go-quests');
const goFlagsEl = document.getElementById('go-flags');
const goPerfectsEl = document.getElementById('go-perfects');
const goUnlocksSectionEl = document.getElementById('go-unlocks-section');
const goUnlocksListEl = document.getElementById('go-unlocks-list');
const btnGoAgain = document.getElementById('btn-go-again');
const btnSavePostcardOver = document.getElementById('btn-save-postcard-over');
const btnGoDaily = document.getElementById('btn-go-daily');
const btnGoCreative = document.getElementById('btn-go-creative');

const game = createGame({ mode: 'classic' });
game.load();

const renderer = createRenderer(canvas);
const audio = createAudio();

let selectedSpot = null; // { q, r } | null
let sessionStartBest = game.getState().modeBestScore || game.getState().bestScore || 0;
let gameOverShown = false;
let activeMenuTab = 'play';

function getMatchCount(matchedEdges) {
  if (Array.isArray(matchedEdges)) return matchedEdges.length;
  return Number(matchedEdges) || 0;
}

function getThemeCatalog() {
  return Array.isArray(BIOME_THEMES) && BIOME_THEMES.length > 0 ? BIOME_THEMES : DEFAULT_THEMES;
}

function getModeCatalog() {
  return Array.isArray(GAME_MODES) && GAME_MODES.length > 0 ? GAME_MODES : [];
}

function getModeInfo(modeId) {
  const found = getModeCatalog().find((m) => m.id === modeId);
  if (found) return found;
  return { id: modeId || 'classic', name: MODE_SHORT_LABELS[modeId] || 'Classic', badge: '' };
}

function getLandmarkInfo(landmarkId) {
  if (!landmarkId) return null;
  if (LANDMARKS && LANDMARKS[landmarkId]) return LANDMARKS[landmarkId];
  if (Array.isArray(LANDMARK_LIST)) {
    return LANDMARK_LIST.find((l) => l.id === landmarkId) || null;
  }
  return null;
}

function syncThemeChrome(themeId) {
  const id = themeId || 'spring';
  document.documentElement.dataset.theme = id;
  const color = THEME_CHROME_COLORS[id] || THEME_CHROME_COLORS.spring;
  if (metaThemeColorEl) {
    metaThemeColorEl.setAttribute('content', color);
  }
}

function applyTheme(themeId) {
  const id = themeId || 'spring';
  syncThemeChrome(id);
  if (typeof renderer.setTheme === 'function') {
    renderer.setTheme(id);
  }
}

/**
 * Show a non-blocking celebratory toast banner below the top HUD.
 */
function showToast(message, variant = 'level', spriteName = 'sparkle') {
  if (!toastContainerEl || !message) return;

  while (toastContainerEl.children.length >= 3) {
    toastContainerEl.firstElementChild.remove();
  }

  const toast = document.createElement('div');
  toast.className = `toast-banner toast-banner--${variant}`;

  const iconSpan = document.createElement('span');
  iconSpan.className = 'toast-icon';
  iconSpan.setAttribute('aria-hidden', 'true');
  iconSpan.appendChild(createSpriteNode(spriteName || 'sparkle', 16));

  const textSpan = document.createElement('span');
  textSpan.textContent = message;

  toast.append(iconSpan, textSpan);
  toastContainerEl.appendChild(toast);

  window.setTimeout(() => {
    toast.classList.add('is-leaving');
    window.setTimeout(() => {
      toast.remove();
    }, 280);
  }, 2900);
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatDailyShortDate(dateKey) {
  if (!dateKey || typeof dateKey !== 'string') return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
  if (!match) return dateKey;
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const monthName = SHORT_MONTHS[monthIdx];
  return monthName && day > 0 ? `${monthName} ${day}` : dateKey;
}

function getWorldNameForState(state) {
  return (state && state.worldName) || 'Alderbrook';
}

function getChronicleForState(state) {
  const resolvedState = state || game.getState();
  if (typeof game.getChronicle === 'function') {
    const c = game.getChronicle();
    if (c) return c;
  }
  if (resolvedState && resolvedState.chronicle) {
    return resolvedState.chronicle;
  }
  const worldName = getWorldNameForState(resolvedState);
  return {
    headline: `The Chronicle of ${worldName}`,
    epithet: 'Peaceful Hamlet',
    epitaph: `${worldName} took shape beneath quiet skies, tile by gentle tile.`,
  };
}

let arrivalFadeTimer = null;
let arrivalHideTimer = null;

/**
 * Show a delicate, non-blocking storybook World Arrival Banner near top-center for ~3.2s.
 */
function showWorldArrivalBanner(state = game.getState()) {
  if (!worldArrivalBannerEl || !state) return;

  if (arrivalFadeTimer !== null) {
    window.clearTimeout(arrivalFadeTimer);
    arrivalFadeTimer = null;
  }
  if (arrivalHideTimer !== null) {
    window.clearTimeout(arrivalHideTimer);
    arrivalHideTimer = null;
  }

  const worldName = getWorldNameForState(state);
  const modeInfo = getModeInfo(state.mode);
  const chapter = getRealmChapter(state.level || 1);
  const subtitle = state.levelSubtitle || (chapter && chapter.subtitle) || 'A first chimney curls into the morning mist.';

  if (worldArrivalEyebrowEl) {
    if (state.mode === 'daily' && state.dailyDate) {
      worldArrivalEyebrowEl.textContent = `Daily Seed · ${formatDailyShortDate(state.dailyDate)}`;
    } else {
      worldArrivalEyebrowEl.textContent = `${modeInfo.name} Realm`;
    }
  }
  if (worldArrivalNameEl) {
    worldArrivalNameEl.textContent = worldName;
  }
  if (worldArrivalSubtitleEl) {
    worldArrivalSubtitleEl.textContent = subtitle;
  }

  worldArrivalBannerEl.classList.remove('is-visible', 'is-leaving');
  worldArrivalBannerEl.hidden = false;
  void worldArrivalBannerEl.offsetWidth;
  worldArrivalBannerEl.classList.add('is-visible');

  arrivalFadeTimer = window.setTimeout(() => {
    arrivalFadeTimer = null;
    worldArrivalBannerEl.classList.remove('is-visible');
    worldArrivalBannerEl.classList.add('is-leaving');
    arrivalHideTimer = window.setTimeout(() => {
      arrivalHideTimer = null;
      worldArrivalBannerEl.hidden = true;
      worldArrivalBannerEl.classList.remove('is-leaving');
    }, 560);
  }, 2650);
}

/**
 * Export a 1080x1350 framed storybook postcard PNG offline and trigger browser download.
 */
function handleSavePostcard() {
  if (typeof renderer.exportPostcard !== 'function') {
    showToast('Postcard export is not ready yet.', 'level', 'compass');
    return;
  }
  const state = game.getState();
  const chronicle = getChronicleForState(state);
  const worldName = getWorldNameForState(state);
  const dataUrl = renderer.exportPostcard(state, {
    worldName,
    headline: chronicle.headline,
    epithet: chronicle.epithet,
    epitaph: chronicle.epitaph,
  });
  if (!dataUrl || typeof dataUrl !== 'string') {
    showToast('Could not render postcard.', 'flag', 'compass');
    return;
  }

  const slug = worldName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'world';
  const filename = `meadowhex-${slug}.png`;

  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();

  showToast(`Postcard saved: ${worldName}`, 'landmark', 'sparkle');
}

/* ============================================================================
   Unified Queued Storybook Modal (#unlock-dialog) & Rule Discovery System
   ============================================================================ */

const SAMPLE_LANDMARK_EDGES = {
  windmill: ['field', 'field', 'field', 'meadow', 'field', 'meadow'],
  ancient_oak: ['forest', 'forest', 'forest', 'forest', 'meadow', 'forest'],
  watermill: ['river', 'field', 'field', 'river', 'field', 'meadow'],
  station: ['rail', 'village', 'village', 'rail', 'village', 'meadow'],
  tower: ['meadow', 'meadow', 'forest', 'meadow', 'meadow', 'meadow'],
  castle: ['village', 'village', 'village', 'meadow', 'village', 'village'],
};

const LANDMARK_FLAVOR = {
  windmill: 'Sails turn gently above golden grain fields, rewarding every placement.',
  ancient_oak: 'A towering woodland heart that counts double toward Forest missions.',
  watermill: 'Built beside rushing water and harvest fields for rich river harmony.',
  station: 'Connects cozy village rooftops with passing rails for bustling travel.',
  tower: 'A tranquil meadow vantage overlooking your expanding countryside.',
  castle: 'A proud hilltop keep that counts double toward Village missions.',
};

const THEME_FLAVOR = {
  spring: 'Sunlit green meadows, wildflowers, and warm terracotta roofs.',
  autumn: 'Amber maples, russet hills, and golden harvest light.',
  winter: 'Crisp evergreens, snow-dusted cottages, and icy blue streams.',
  blossom: 'Sakura pink canopies, calm slate roofs, and pastel breezes.',
  twilight: 'Deep teal pines, glowing lantern windows, and starlit dusk.',
};

const LEVEL_EMBLEMS = ['meadow', 'village', 'field', 'tower', 'castle', 'crown'];

const modalQueue = [];
const toastedQuestIds = new Set();
const sessionSeenTips = new Set();
let activeModal = null;
let modalTimer = null;
let secondaryActionHandler = null;

function buildSampleLandmarkTile(landmarkId) {
  const edges = SAMPLE_LANDMARK_EDGES[landmarkId] || [
    'meadow',
    'meadow',
    'meadow',
    'meadow',
    'meadow',
    'meadow',
  ];
  return {
    id: 9000 + Math.max(0, Object.keys(SAMPLE_LANDMARK_EDGES).indexOf(landmarkId)),
    edges: [...edges],
    rotation: 0,
    landmark: landmarkId,
  };
}

function cloneTileForPreview(tile) {
  if (!tile) return null;
  return {
    id: tile.id || 9500,
    edges: Array.isArray(tile.edges) ? [...tile.edges] : ['meadow', 'meadow', 'meadow', 'meadow', 'meadow', 'meadow'],
    rotation: Number(tile.rotation) || 0,
    landmark: tile.landmark || null,
    quest: tile.quest ? { ...tile.quest } : null,
  };
}

function getMissionProgressSnapshot(state) {
  const done =
    typeof state.totalMissionsDone === 'number'
      ? state.totalMissionsDone
      : (state.questsCompleted || 0) + (state.flagsClosed || 0);
  const next =
    typeof state.nextMilestoneMissions === 'number' && state.nextMilestoneMissions > 0
      ? state.nextMilestoneMissions
      : null;
  return { done, next };
}

function clearModalTimer() {
  if (modalTimer !== null) {
    window.clearTimeout(modalTimer);
    modalTimer = null;
  }
}

function renderUnlockModalContent(spec) {
  if (!unlockDialog || !spec) return;
  activeModal = spec;

  if (unlockEyebrowEl) {
    unlockEyebrowEl.className = `unlock-eyebrow unlock-eyebrow--${spec.variant || 'gold'}`;
    setSpriteLabel(unlockEyebrowEl, spec.eyebrowSprite || 'sparkle', spec.eyebrow || 'DISCOVERY', { size: 14 });
  }

  if (unlockTileWrapEl) unlockTileWrapEl.hidden = true;
  if (unlockSwatchWrapEl) unlockSwatchWrapEl.hidden = true;
  if (unlockEmblemWrapEl) unlockEmblemWrapEl.hidden = true;

  const visual = spec.visual || { type: 'emblem', sprite: 'sparkle' };
  if (visual.type === 'tile' && unlockTileWrapEl && unlockTileCanvas) {
    unlockTileWrapEl.hidden = false;
    const renderTile = () => {
      if (typeof renderer.renderTileToCanvas === 'function' && visual.tile) {
        renderer.renderTileToCanvas(unlockTileCanvas, visual.tile, UNLOCK_TILE_HEX_SIZE);
      }
    };
    renderTile();
    window.requestAnimationFrame(renderTile);
  } else if (visual.type === 'swatches' && unlockSwatchWrapEl && unlockSwatchesEl) {
    unlockSwatchWrapEl.hidden = false;
    const colors = Array.isArray(visual.colors) ? visual.colors : THEME_SWATCHES.spring;
    const frag = document.createDocumentFragment();
    for (const hex of colors.slice(0, 4)) {
      const dot = document.createElement('span');
      dot.className = 'unlock-swatch-dot';
      dot.style.backgroundColor = hex;
      frag.appendChild(dot);
    }
    unlockSwatchesEl.replaceChildren(frag);
    if (unlockSwatchCaptionEl) {
      unlockSwatchCaptionEl.textContent = visual.caption || 'Biome Palette';
    }
  } else if (unlockEmblemWrapEl && unlockEmblemEl) {
    unlockEmblemWrapEl.hidden = false;
    unlockEmblemEl.replaceChildren(createSpriteNode(visual.sprite || 'sparkle', 44));
  }

  if (unlockTitleEl) {
    if (spec.titleSprite) {
      setSpriteLabel(unlockTitleEl, spec.titleSprite, spec.title || '', { size: 22 });
    } else {
      unlockTitleEl.textContent = spec.title || '';
    }
  }

  if (unlockEpigraphEl) {
    unlockEpigraphEl.textContent = spec.epigraph || '';
    unlockEpigraphEl.hidden = !spec.epigraph;
  }

  if (unlockDescEl) {
    unlockDescEl.textContent = spec.desc || '';
    unlockDescEl.hidden = !spec.desc;
  }

  if (unlockBulletsEl) {
    const frag = document.createDocumentFragment();
    const bullets = Array.isArray(spec.bullets) ? spec.bullets : [];
    for (const b of bullets) {
      const li = document.createElement('li');
      if (typeof b === 'string') {
        li.textContent = b;
      } else if (b && typeof b === 'object') {
        if (b.leadSprite) {
          li.appendChild(createSpriteNode(b.leadSprite, 14));
          li.appendChild(document.createTextNode(' '));
        }
        if (b.lead) {
          const strong = document.createElement('strong');
          strong.textContent = `${b.lead} `;
          li.appendChild(strong);
        }
        li.appendChild(document.createTextNode(b.text || ''));
      }
      frag.appendChild(li);
    }
    unlockBulletsEl.replaceChildren(frag);
  }

  if (unlockMetaEl) {
    if (spec.meta) {
      if (spec.metaSprite) {
        setSpriteLabel(unlockMetaEl, spec.metaSprite, spec.meta, { size: 14 });
      } else {
        unlockMetaEl.textContent = spec.meta;
      }
      unlockMetaEl.classList.toggle('is-unlocked', Boolean(spec.metaUnlocked));
      unlockMetaEl.hidden = false;
    } else {
      unlockMetaEl.hidden = true;
      unlockMetaEl.textContent = '';
    }
  }

  secondaryActionHandler =
    spec.secondaryAction && typeof spec.secondaryAction.onClick === 'function'
      ? spec.secondaryAction.onClick
      : null;

  if (btnUnlockSecondary) {
    if (spec.secondaryAction && spec.secondaryAction.label) {
      if (spec.secondaryAction.sprite) {
        setSpriteLabel(btnUnlockSecondary, spec.secondaryAction.sprite, spec.secondaryAction.label, { size: 16 });
      } else {
        btnUnlockSecondary.textContent = spec.secondaryAction.label;
      }
      btnUnlockSecondary.hidden = false;
    } else {
      btnUnlockSecondary.hidden = true;
      btnUnlockSecondary.textContent = '';
    }
  }

  if (btnUnlockOk) {
    btnUnlockOk.textContent = spec.okLabel || 'Got it!';
  }

  if (!unlockDialog.open) {
    unlockDialog.showModal();
  }
}

function drainModalQueue() {
  if (!unlockDialog || activeModal || unlockDialog.open || modalQueue.length === 0) return;

  const state = game.getState();
  if (state.gameOver || (gameoverDialog && gameoverDialog.open)) {
    modalQueue.length = 0;
    return;
  }

  if ((menuDialog && menuDialog.open) || (helpDialog && helpDialog.open)) {
    return;
  }

  const nextSpec = modalQueue.shift();
  if (nextSpec) {
    renderUnlockModalContent(nextSpec);
  }
}

function scheduleNextModal(delayMs = MODAL_DELAY_MS) {
  if (!unlockDialog || activeModal || unlockDialog.open || modalQueue.length === 0) return;
  if (modalTimer !== null) return;
  modalTimer = window.setTimeout(() => {
    modalTimer = null;
    drainModalQueue();
  }, delayMs);
}

/**
 * Enqueue a storybook unlock or rule discovery modal.
 * Pass `{ immediate: true }` for user-initiated inspection taps.
 */
function enqueueModal(spec, { immediate = false } = {}) {
  if (!unlockDialog || !spec) return;

  if (immediate) {
    if (unlockDialog.open && activeModal && spec.id && activeModal.id === spec.id) {
      return;
    }
    clearModalTimer();
    renderUnlockModalContent(spec);
    return;
  }

  if (spec.id) {
    if (activeModal && activeModal.id === spec.id) return;
    if (modalQueue.some((item) => item.id === spec.id)) return;
  }

  modalQueue.push(spec);
  scheduleNextModal(MODAL_DELAY_MS);
}

function clearPendingGameplayModals() {
  clearModalTimer();
  modalQueue.length = 0;
}

function getChallengeForReward(rewardType, rewardId) {
  const list =
    typeof game.getChallengeProgress === 'function'
      ? game.getChallengeProgress()
      : CHALLENGES || [];
  return (
    list.find(
      (c) =>
        c.rewardType === rewardType &&
        (c.rewardId === rewardId || c.rewardLabel === rewardId)
    ) || null
  );
}

function buildLandmarkModalSpec(landmarkId, { isUnlockCelebration = false, profile = null } = {}) {
  const lm = getLandmarkInfo(landmarkId);
  if (!lm) return null;

  const resolvedProfile =
    profile || (typeof game.getProfile === 'function' ? game.getProfile() : {});
  const unlockedSet = new Set(
    Array.isArray(resolvedProfile.unlockedLandmarks) ? resolvedProfile.unlockedLandmarks : []
  );
  const isUnlocked = isUnlockCelebration || unlockedSet.has(lm.id);
  const terrainMeta = TERRAIN_META[lm.terrain] || { label: lm.terrain };
  const challenge = getChallengeForReward('landmark', lm.id);

  const bullets = [];
  if (lm.bonusPoints) {
    bullets.push({
      lead: `+${lm.bonusPoints} Bonus Points`,
      text: 'awarded immediately when placed on the board.',
    });
  }
  if (lm.missionWeight && lm.missionWeight > 1) {
    bullets.push({
      lead: `${lm.missionWeight}× Mission Power:`,
      text: `counts as ${lm.missionWeight} ${terrainMeta.label} tiles toward missions.`,
    });
  } else {
    bullets.push({
      leadSprite: getTerrainSpriteName(lm.terrain),
      lead: `${terrainMeta.label} Centerpiece:`,
      text: lm.desc || `Pairs naturally with ${terrainMeta.label} landscapes.`,
    });
  }
  bullets.push(
    isUnlocked
      ? {
          lead: 'Now in Your Deck:',
          text: 'this landmark can appear in future tile draws across your runs.',
        }
      : {
          lead: 'How to Unlock:',
          text: challenge
            ? `${challenge.desc} to add this landmark to your tile deck.`
            : 'Complete its Progress challenge to add it to your tile deck.',
        }
  );

  let meta = '';
  let metaSprite = '';
  let metaUnlocked = false;
  if (!isUnlockCelebration) {
    if (isUnlocked) {
      meta = 'Unlocked & active in your tile deck';
      metaSprite = 'place';
      metaUnlocked = true;
    } else if (challenge) {
      const cur = Math.min(challenge.current || 0, challenge.target || 0);
      meta = `Progress: ${cur.toLocaleString()} / ${(challenge.target || 0).toLocaleString()} (${challenge.name})`;
      metaSprite = 'lock';
    } else {
      meta = 'Locked — complete its challenge in Progress';
      metaSprite = 'lock';
    }
  }

  const lore = (LANDMARK_LORE && LANDMARK_LORE[lm.id]) || null;

  return {
    id: isUnlockCelebration ? `unlock_landmark_${lm.id}` : `inspect_landmark_${lm.id}`,
    eyebrowSprite: isUnlocked ? 'sparkle' : 'lock',
    eyebrow: isUnlockCelebration
      ? 'NEW LANDMARK'
      : isUnlocked
        ? 'LANDMARK'
        : 'LOCKED LANDMARK',
    variant: isUnlocked ? 'gold' : 'royal',
    visual: {
      type: 'tile',
      tile: buildSampleLandmarkTile(lm.id),
    },
    titleSprite: getLandmarkSpriteName(lm.id),
    title: lm.name,
    epigraph: (lore && lore.epigraph) || '',
    desc: (lore && lore.flavor) || LANDMARK_FLAVOR[lm.id] || lm.desc || 'A special landmark tile for your world.',
    bullets,
    meta,
    metaSprite,
    metaUnlocked,
    okLabel: isUnlockCelebration ? 'Awesome!' : 'Got it!',
  };
}

function buildThemeModalSpec(themeId) {
  const catalog = getThemeCatalog();
  const theme = catalog.find((t) => t.id === themeId) || {
    id: themeId,
    name: themeId,
    unlockLabel: 'Milestone achieved',
  };
  const colors = THEME_SWATCHES[theme.id] || THEME_SWATCHES.spring;
  const lore = (THEME_LORE && THEME_LORE[theme.id]) || null;

  return {
    id: `unlock_theme_${theme.id}`,
    eyebrowSprite: 'theme',
    eyebrow: 'THEME UNLOCKED',
    variant: 'sage',
    visual: {
      type: 'swatches',
      colors,
      caption: (lore && lore.tagline) || `${theme.name} Palette`,
    },
    title: `${theme.name} Theme`,
    epigraph: (lore && lore.epigraph) || '',
    desc: THEME_FLAVOR[theme.id] || 'A fresh seasonal palette for your entire hex landscape.',
    bullets: [
      { lead: 'Unlocked via:', text: theme.unlockLabel || 'Completing a world challenge.' },
      { lead: 'Switch Anytime:', text: 'find all unlocked palettes in Menu → Themes.' },
    ],
    secondaryAction: {
      sprite: 'theme',
      label: `Apply ${theme.name} Theme`,
      onClick: () => {
        if (typeof game.setTheme === 'function') {
          game.setTheme(theme.id);
        }
        applyTheme(theme.id);
        game.save();
        updateHud(game.getState());
        showToast(`${theme.name} Theme applied!`, 'theme', 'theme');
        unlockDialog.close();
      },
    },
    okLabel: 'Got it!',
  };
}

function buildBadgeModalSpec(badgeName) {
  const challenge = getChallengeForReward('badge', badgeName);
  return {
    id: `unlock_badge_${badgeName}`,
    eyebrowSprite: 'medal',
    eyebrow: 'CHALLENGE COMPLETE',
    variant: 'royal',
    visual: {
      type: 'emblem',
      sprite: 'medal',
    },
    title: badgeName,
    desc: challenge
      ? `You completed "${challenge.name}" and earned a permanent Mastery Badge!`
      : 'You earned a permanent Mastery Badge for your countryside profile!',
    bullets: [
      {
        lead: 'Achievement:',
        text: (challenge && challenge.desc) || 'Mastered an offline challenge milestone.',
      },
      {
        lead: 'Saved Offline:',
        text: 'recorded permanently in your Progress tab.',
      },
    ],
    okLabel: 'Celebrate!',
  };
}

function buildLevelUpModalSpec(lu, state) {
  const lvl = lu.level || state.level || 2;
  const chapter = getRealmChapter(lvl);
  const name = lu.name || state.levelName || (chapter && chapter.name) || 'Parish';
  const rewardTiles = lu.rewardTiles || 5;
  const sprite = LEVEL_EMBLEMS[Math.min(Math.max(0, lvl - 1), LEVEL_EMBLEMS.length - 1)] || 'level';
  const { done, next } = getMissionProgressSnapshot(state);

  const nextBullet = next
    ? {
        lead: 'Next Milestone:',
        text: `complete ${next} total missions & flags (currently ${done}/${next}) for the next World Level.`,
      }
    : {
        lead: 'Next Milestone:',
        text: `reach ${(state.nextMilestoneScore || 0).toLocaleString()} pts to advance further.`,
      };

  return {
    id: `level_up_${lvl}`,
    eyebrowSprite: 'level',
    eyebrow: 'REALM CHAPTER',
    variant: 'gold',
    visual: {
      type: 'emblem',
      sprite,
    },
    title: `Lv.${lvl} ${name}`,
    epigraph: (chapter && chapter.subtitle) || state.levelSubtitle || '',
    desc: `${getWorldNameForState(state)} has blossomed into a thriving ${name}!`,
    bullets: [
      { lead: `+${rewardTiles} Bonus Tiles`, text: 'added straight to your tile stack.' },
      nextBullet,
    ],
    okLabel: 'Keep Building!',
  };
}

function buildLevelInfoModalSpec(state) {
  const lvl = state.level || 1;
  const chapter = getRealmChapter(lvl);
  const lvlName = state.levelName || (chapter && chapter.name) || 'Hamlet';
  const sprite = LEVEL_EMBLEMS[Math.min(Math.max(0, lvl - 1), LEVEL_EMBLEMS.length - 1)] || 'level';
  const { done, next } = getMissionProgressSnapshot(state);
  const remaining = next !== null ? Math.max(0, next - done) : 0;

  return {
    id: 'inspect_level_info',
    eyebrowSprite: 'level',
    eyebrow: `${getWorldNameForState(state).toUpperCase()} · WORLD LEVEL`,
    variant: 'gold',
    visual: {
      type: 'emblem',
      sprite,
    },
    title: `Lv.${lvl} ${lvlName}`,
    epigraph: state.levelSubtitle || (chapter && chapter.subtitle) || '',
    desc: 'Complete missions and close flags to grow your realm and earn bonus tiles.',
    bullets: [
      next !== null
        ? {
            lead: `Mission Progress (${done}/${next}):`,
            text:
              remaining === 1
                ? '1 more mission or flag to reach the next World Level!'
                : `${remaining} more missions or flags to reach the next World Level.`,
          }
        : {
            lead: `Missions Completed: ${done}`,
            text: 'Every World Level milestone grants +5 Bonus Tiles.',
          },
      {
        lead: '+5 Bonus Tiles',
        text: 'earned every time you level up (Hamlet → Parish → Shire → Valley → Kingdom → Grand Realm).',
      },
      {
        lead: `Run Score: ${state.score.toLocaleString()} pts`,
        text: `Best in ${getModeInfo(state.mode).name}: ${(state.modeBestScore || state.bestScore || 0).toLocaleString()} pts.`,
      },
    ],
    okLabel: 'Got it!',
  };
}

function buildStreakInfoModalSpec(state) {
  const s = Number(state.streak) || 0;
  const activeBonus = s >= 2 ? Math.min(s, 6) * 5 : 10;
  return {
    id: 'inspect_streak_info',
    eyebrowSprite: 'streak',
    eyebrow: 'HARMONY STREAK',
    variant: 'coral',
    visual: {
      type: 'emblem',
      sprite: 'streak',
    },
    title: s >= 2 ? `Harmony Streak ×${s}` : 'Harmony Streaks',
    desc: 'Chain clean matching placements in a row to build momentum and bonus points.',
    bullets: [
      {
        lead: 'How to Build:',
        text: 'place a tile with 2+ matched edges and 0 mismatches (or 3+ matched edges).',
      },
      {
        lead: 'Streak Bonus:',
        text: `at ×2 up to ×6, earn +5 × streak (+10 to +30 pts)${s >= 2 ? ` — currently +${activeBonus} pts!` : '.'}`,
      },
      {
        lead: `Best Streak This Run: ×${state.maxStreak || s}`,
        text: 'Reach ×4 once to unlock the Lookout Tower landmark!',
      },
    ],
    okLabel: 'Got it!',
  };
}

function buildQuestDetailModalSpec(tile, quest) {
  const meta = TERRAIN_META[quest.terrain] || { label: quest.terrain };
  const partnerMeta = quest.partnerTerrain
    ? TERRAIN_META[quest.partnerTerrain] || { label: quest.partnerTerrain }
    : null;
  const title = quest.title || `${meta.label} Mission`;

  if (quest.type === 'flag') {
    const open = Number(quest.openEdges) || 0;
    return {
      id: `inspect_quest_${quest.id || 'flag'}`,
      eyebrowSprite: 'flag',
      eyebrow: 'FLAG MISSION',
      variant: 'coral',
      visual: { type: 'tile', tile: cloneTileForPreview(tile) },
      title,
      desc: `Close every open ${meta.label} edge in this cluster so no matching edges remain exposed.`,
      bullets: [
        { lead: `Progress: ${open} open`, text: open === 1 ? 'edge left to seal.' : 'edges left to seal.' },
        { lead: `Reward: +${quest.rewardTiles || 5} Tiles`, text: 'plus +50 pts per tile in the closed group (min 100 pts).' },
      ],
      okLabel: 'Got it!',
    };
  }

  if (quest.type === 'neighbor') {
    return {
      id: `inspect_quest_${quest.id || 'neighbor'}`,
      eyebrowSprite: 'harmony',
      eyebrow: 'HARMONY MISSION',
      variant: 'coral',
      visual: { type: 'tile', tile: cloneTileForPreview(tile) },
      title,
      desc: `Bring ${meta.label} and ${partnerMeta ? partnerMeta.label : 'its partner'} together side-by-side!`,
      bullets: [
        {
          lead: `Goal (${quest.current}/${quest.target}):`,
          text: `place ${quest.target} ${partnerMeta ? partnerMeta.label : 'partner'} tile${quest.target === 1 ? '' : 's'} bordering this ${meta.label} group.`,
        },
        { lead: `Reward: +${quest.rewardTiles || 4} Tiles`, text: 'plus +100 pts & +1 toward your next World Level.' },
      ],
      okLabel: 'Got it!',
    };
  }

  if (quest.type === 'surround') {
    return {
      id: `inspect_quest_${quest.id || 'surround'}`,
      eyebrowSprite: 'crown',
      eyebrow: 'CROWN RING MISSION',
      variant: 'gold',
      visual: { type: 'tile', tile: cloneTileForPreview(tile) },
      title,
      desc: 'Surround this highlighted hex with tiles on all 6 sides.',
      bullets: [
        { lead: `Progress: ${quest.current}/${quest.target || 6}`, text: 'neighboring hexes filled around this tile.' },
        { lead: `Reward: +${quest.rewardTiles || 5} Tiles`, text: 'plus +120 pts & +1 toward your next World Level.' },
      ],
      okLabel: 'Got it!',
    };
  }

  const isExact = quest.type === 'exact';
  return {
    id: `inspect_quest_${quest.id || 'mission'}`,
    eyebrowSprite: isExact ? 'exact' : 'target',
    eyebrow: isExact ? 'EXACT MISSION' : 'BIOME MISSION',
    variant: 'sage',
    visual: { type: 'tile', tile: cloneTileForPreview(tile) },
    title,
    desc: isExact
      ? `Grow this ${meta.label} group to exactly ${quest.target} tiles (without going over!).`
      : `Grow this ${meta.label} group to at least ${quest.target} connected tiles.`,
    bullets: [
      {
        leadSprite: getTerrainSpriteName(quest.terrain),
        lead: `Progress: ${quest.current}/${isExact ? `=${quest.target}` : quest.target}`,
        text: `${meta.label} tiles connected so far.`,
      },
      {
        lead: `Reward: +${quest.rewardTiles || (isExact ? 6 : 5)} Tiles`,
        text: 'plus +100 pts & +1 toward your next World Level.',
      },
    ],
    okLabel: 'Got it!',
  };
}

function findBoardTileWithQuestType(board, types) {
  if (!board || typeof board.values !== 'function') return null;
  const typeSet = new Set(Array.isArray(types) ? types : [types]);
  for (const tile of board.values()) {
    if (tile && tile.quest && tile.quest.status === 'active' && typeSet.has(tile.quest.type)) {
      return tile;
    }
  }
  return null;
}

/**
 * Queue contextual first-time rule discovery popups when `state.showTips` is enabled
 * and the player encounters a mechanic for the first time.
 */
function checkDiscoveryTips(state, placementResult = null) {
  if (!state || state.gameOver || state.showTips === false) return;

  const tryTip = (tipId, buildSpec) => {
    if (sessionSeenTips.has(tipId)) {
      return false;
    }
    if (typeof game.hasSeenTip === 'function' && game.hasSeenTip(tipId)) {
      sessionSeenTips.add(tipId);
      return false;
    }
    sessionSeenTips.add(tipId);
    if (typeof game.markTipSeen === 'function') {
      game.markTipSeen(tipId);
    }
    const spec = buildSpec();
    if (spec) {
      enqueueModal({ id: tipId, ...spec });
    }
    return true;
  };

  // 1. Perfect 6/6 fit
  if (placementResult && Array.isArray(placementResult.newPerfects) && placementResult.newPerfects.length > 0) {
    tryTip('tip_perfect', () => ({
      eyebrowSprite: 'compass',
      eyebrow: 'NEW RULE',
      variant: 'gold',
      visual: { type: 'emblem', sprite: 'perfect' },
      title: 'Perfect 6/6 Fit!',
      desc: 'You surrounded a tile so all 6 neighboring edges matched seamlessly!',
      bullets: [
        { lead: '+60 Bonus Points', text: 'and a shining golden star on the board.' },
        { lead: '+1 Bonus Tile', text: 'added straight to your tile stack.' },
        { lead: 'Unlock Goal:', text: 'score 3 Perfects to unlock the Blossom Theme!' },
      ],
    }));
  }

  // 2. Harmony Streak (>= 2)
  if (placementResult && (placementResult.streak || 0) >= 2) {
    tryTip('tip_streak', () => ({
      eyebrowSprite: 'compass',
      eyebrow: 'NEW RULE',
      variant: 'coral',
      visual: { type: 'emblem', sprite: 'streak' },
      title: 'Harmony Streak!',
      desc: 'Chaining clean matching placements builds a glowing Harmony Streak multiplier.',
      bullets: [
        { lead: 'Keep It Going:', text: 'place with 2+ matches & 0 mismatches (or 3+ matches).' },
        { lead: 'Streak Bonus:', text: 'earn +5 × streak bonus points (from ×2 up to ×6 = +30 pts).' },
        { leadSprite: 'streak', lead: 'Quick Info:', text: 'tap the streak pill in the top bar anytime.' },
      ],
    }));
  }

  // 3. Flag Mission
  const spawnedFlagTile =
    placementResult && Array.isArray(placementResult.spawnedFlags) && placementResult.spawnedFlags.length > 0
      ? state.board && state.board.get(placementResult.spawnedFlags[0].key)
      : null;
  const activeFlagTile = spawnedFlagTile || findBoardTileWithQuestType(state.board, 'flag');
  if (activeFlagTile) {
    tryTip('tip_flag', () => ({
      eyebrowSprite: 'compass',
      eyebrow: 'NEW RULE',
      variant: 'coral',
      visual: {
        type: 'tile',
        tile: cloneTileForPreview(activeFlagTile),
      },
      title: 'Flag Mission Appeared!',
      desc: 'A waving crimson Flag challenges you to completely seal off a biome cluster.',
      bullets: [
        { lead: 'Close All Open Edges:', text: 'cap every exposed edge of this biome until 0 open remain.' },
        { lead: 'Big Payoff:', text: 'earn +5 Bonus Tiles and +50 pts per tile in the closed group!' },
        { leadSprite: 'flag', lead: 'Jump & Highlight:', text: 'tap the flag chip below the top bar to spot open edges.' },
      ],
    }));
  }

  // 4. Harmony Pair (neighbor) Mission
  const currentQuest = state.currentTile && state.currentTile.quest;
  const neighborTile =
    currentQuest && currentQuest.type === 'neighbor'
      ? state.currentTile
      : findBoardTileWithQuestType(state.board, 'neighbor');
  if (neighborTile) {
    tryTip('tip_neighbor', () => ({
      eyebrowSprite: 'compass',
      eyebrow: 'NEW RULE',
      variant: 'coral',
      visual: {
        type: 'tile',
        tile: cloneTileForPreview(neighborTile),
      },
      title: 'Harmony Mission!',
      desc: 'Pair two complementary biomes side-by-side to create a lively countryside scene.',
      bullets: [
        { lead: 'Twin Icons:', text: 'place the requested partner biome bordering this tile’s group.' },
        { lead: 'Reward:', text: 'earn +4 Bonus Tiles, +100 pts, and advance your World Level!' },
        { lead: 'Tap Mission Chips:', text: 'jump straight to the group & see its title anytime.' },
      ],
    }));
  }

  // 5. Crown Ring (surround) Mission
  const surroundTile =
    currentQuest && currentQuest.type === 'surround'
      ? state.currentTile
      : findBoardTileWithQuestType(state.board, 'surround');
  if (surroundTile) {
    tryTip('tip_surround', () => ({
      eyebrowSprite: 'compass',
      eyebrow: 'NEW RULE',
      variant: 'gold',
      visual: {
        type: 'tile',
        tile: cloneTileForPreview(surroundTile),
      },
      title: 'Crown Ring Mission!',
      desc: 'A royal golden ring asks you to surround this hex on all 6 sides.',
      bullets: [
        { lead: 'Fill All 6 Neighbors:', text: 'each adjacent tile lights up a golden segment on the ring.' },
        { lead: 'Reward:', text: 'earn +5 Bonus Tiles, +120 pts, and advance your World Level!' },
      ],
    }));
  }

  // 6. Standard Min (N+) / Exact (=N) Mission
  const standardMissionTile =
    currentQuest && (currentQuest.type === 'min' || currentQuest.type === 'exact')
      ? state.currentTile
      : findBoardTileWithQuestType(state.board, ['min', 'exact']);
  if (standardMissionTile) {
    tryTip('tip_mission', () => ({
      eyebrowSprite: 'compass',
      eyebrow: 'NEW RULE',
      variant: 'sage',
      visual: {
        type: 'tile',
        tile: cloneTileForPreview(standardMissionTile),
      },
      title: 'Biome Missions!',
      desc: 'Tiles with floating mission bubbles give you fun goals that refill your tile stack.',
      bullets: [
        { lead: 'N+ & =N Goals:', text: 'grow the connected biome to reach the target for +5 tiles (+6 for exact =N) & +100 pts.' },
        { lead: 'Level Up Your World:', text: 'completing missions fills your top golden bar for +5 extra tiles!' },
        { lead: 'Tap Top Chips:', text: 'tap any mission chip below the top bar to jump & highlight its cluster.' },
      ],
    }));
  }

  // 7. River Tile Drawn
  if (state.currentTile && Array.isArray(state.currentTile.edges) && state.currentTile.edges.includes('river')) {
    tryTip('tip_river', () => ({
      eyebrowSprite: 'compass',
      eyebrow: 'NEW RULE',
      variant: 'river',
      visual: {
        type: 'tile',
        tile: cloneTileForPreview(state.currentTile),
      },
      title: 'Rivers Unlocked!',
      desc: 'Winding waterways now flow into your deck — connect them carefully!',
      bullets: [
        { lead: 'Strict Matching:', text: 'River edges must connect strictly River-to-River (tap or rotate to align).' },
        { lead: 'Living Waterways:', text: 'connect 3+ river tiles to see sailboats glide along your stream!' },
        { lead: 'Landmark Goal:', text: 'build a 5+ tile river to unlock the Watermill landmark.' },
      ],
    }));
  }

  // 8. Rail Tile Drawn
  if (state.currentTile && Array.isArray(state.currentTile.edges) && state.currentTile.edges.includes('rail')) {
    tryTip('tip_rail', () => ({
      eyebrowSprite: 'compass',
      eyebrow: 'NEW RULE',
      variant: 'royal',
      visual: {
        type: 'tile',
        tile: cloneTileForPreview(state.currentTile),
      },
      title: 'Railways Unlocked!',
      desc: 'Countryside train tracks have arrived to link your villages and valleys.',
      bullets: [
        { lead: 'Strict Matching:', text: 'Rail edges must connect strictly Rail-to-Rail — never into land or rivers.' },
        { lead: 'Miniature Trains:', text: 'connect 3+ railway tiles to watch steam trains chug along the line!' },
        { lead: 'Landmark Goal:', text: 'build a 5+ tile railway to unlock the Train Station landmark.' },
      ],
    }));
  }
}

/**
 * Trigger tactile micro-bounce animation on the active tile pedestal.
 */
function triggerTileBounce() {
  if (!btnCurrentTile) return;
  btnCurrentTile.classList.remove('is-bouncing');
  void btnCurrentTile.offsetWidth;
  btnCurrentTile.classList.add('is-bouncing');
}

/**
 * Return true when the active tile is currently off the dock pedestal
 * (either previewed on the board awaiting confirmation, being dragged, or out of tiles).
 */
function isPedestalEmpty(state = game.getState()) {
  if (!state || state.gameOver || !state.currentTile) return true;
  return Boolean(selectedSpot !== null || isDraggingTile);
}

/**
 * Render the single large active tile into the dock preview canvas at crisp DPR.
 */
function drawActiveTile(tile) {
  if (!currentTileCanvas) return;
  if (!tile) {
    const ctx = currentTileCanvas.getContext('2d');
    if (ctx) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, currentTileCanvas.width, currentTileCanvas.height);
    }
    return;
  }

  if (typeof renderer.renderTileToCanvas === 'function') {
    renderer.renderTileToCanvas(currentTileCanvas, tile, ACTIVE_TILE_HEX_SIZE);
  }
}

function updateLandmarkPill(tile) {
  const lm = tile && tile.landmark ? getLandmarkInfo(tile.landmark) : null;
  if (btnCurrentTile) {
    btnCurrentTile.classList.toggle('is-landmark', Boolean(lm));
  }
  if (!landmarkPillEl) return;

  if (!lm) {
    landmarkPillEl.hidden = true;
    landmarkPillEl.textContent = '';
    return;
  }

  const bonus = lm.bonusPoints ? ` · +${lm.bonusPoints} pts` : '';
  const extra = lm.missionWeight && lm.missionWeight > 1 ? ` · ${lm.missionWeight}×` : '';
  setSpriteLabel(landmarkPillEl, getLandmarkSpriteName(lm.id), `${lm.name}${bonus}${extra}`, { size: 16 });
  landmarkPillEl.hidden = false;
}

/* ============================================================================
   Interactive 3-Step Micro-Tutorial Coachmark
   ============================================================================ */

const TUTORIAL_STEPS = {
  1: {
    id: 'rotate',
    sprite: 'rotate',
    text: 'Tap the tile to rotate it 60°',
  },
  2: {
    id: 'stage',
    sprite: 'classic',
    text: 'Drag the tile onto a glowing hex (or tap a hex)',
  },
  3: {
    id: 'place',
    sprite: 'place',
    text: 'Tap the tile on the board to spin, drag to move, or tap Place',
  },
};

let tutorialStep = 0; // 0 = inactive/done, 1 = rotate, 2 = stage, 3 = place

function isTutorialActive() {
  return tutorialStep >= 1 && tutorialStep <= 3;
}

function setTutorialDoneSafe(done) {
  if (typeof game.setTutorialDone === 'function') {
    game.setTutorialDone(Boolean(done));
  }
  game.save();
}

function syncTutorialUI(state = game.getState()) {
  const active = isTutorialActive() && state && !state.gameOver && Boolean(state.currentTile);

  if (!active) {
    if (microTutorialEl) microTutorialEl.hidden = true;
    if (tilePedestalEl) tilePedestalEl.classList.remove('tutorial-spotlight');
    if (btnPlace) btnPlace.classList.remove('tutorial-spotlight');
    if (tileRotateCueEl) tileRotateCueEl.hidden = true;
    if (placementHintEl) placementHintEl.hidden = false;
    return;
  }

  const cfg = TUTORIAL_STEPS[tutorialStep] || TUTORIAL_STEPS[1];

  if (placementHintEl) {
    placementHintEl.hidden = true;
  }

  if (microTutorialEl) {
    microTutorialEl.dataset.step = String(tutorialStep);
    microTutorialEl.hidden = false;
  }
  if (microTutorialIconEl) {
    microTutorialIconEl.replaceChildren(createSpriteNode(cfg.sprite, 20));
  }
  if (microTutorialStepLabelEl) {
    microTutorialStepLabelEl.textContent = `${tutorialStep}/3`;
  }
  if (microTutorialTextEl) {
    microTutorialTextEl.textContent = cfg.text;
  }
  if (microTutorialDotsEl) {
    for (const dot of microTutorialDotsEl.querySelectorAll('.micro-tutorial-dot')) {
      const dotStep = Number(dot.dataset.step) || 0;
      dot.classList.toggle('is-active', dotStep === tutorialStep);
      dot.classList.toggle('is-done', dotStep < tutorialStep);
    }
  }

  const showPedestalSpotlight = tutorialStep === 1 && !isPedestalEmpty(state);
  if (tilePedestalEl) {
    tilePedestalEl.classList.toggle('tutorial-spotlight', showPedestalSpotlight);
  }
  if (tileRotateCueEl) {
    tileRotateCueEl.hidden = !showPedestalSpotlight;
  }
  if (btnPlace) {
    btnPlace.classList.toggle('tutorial-spotlight', tutorialStep === 3);
  }
}

function startTutorial() {
  const state = game.getState();
  if (!state || state.gameOver || !state.currentTile) {
    tutorialStep = 0;
    syncTutorialUI(state);
    return;
  }
  tutorialStep = 1;
  syncTutorialUI(state);
}

function completeTutorial({ showCompletionToast = true } = {}) {
  const wasActive = isTutorialActive();
  tutorialStep = 0;
  setTutorialDoneSafe(true);
  syncTutorialUI(game.getState());
  if (showCompletionToast && wasActive) {
    showToast("You're ready — happy building!", 'level', 'sparkle');
  }
}

/**
 * Synchronize the dock pedestal slot (.is-empty), tile canvas, landmark pill, and accessible label.
 */
function syncPedestalState(state = game.getState()) {
  const empty = isPedestalEmpty(state);
  if (tilePedestalEl) {
    tilePedestalEl.classList.toggle('is-empty', empty);
  }
  if (btnCurrentTile) {
    if (selectedSpot !== null && state && state.currentTile && !state.gameOver) {
      btnCurrentTile.setAttribute('aria-label', 'Tile placed on board, tap to pick back up');
      btnCurrentTile.setAttribute('title', 'Tap to pick tile back up');
    } else {
      btnCurrentTile.setAttribute('aria-label', 'Current tile, tap to rotate 60 degrees or drag onto the board');
      btnCurrentTile.setAttribute('title', 'Tap to rotate, drag to place');
    }
  }
  const visibleTile = empty ? null : state.currentTile;
  updateLandmarkPill(visibleTile);
  drawActiveTile(visibleTile);
}

function getFriendlyInvalidReason(reason) {
  if (!reason) return 'Rotate to match neighbors';
  const lower = String(reason).toLowerCase();
  if (lower.includes('river')) return 'River edges must connect to rivers — tap to rotate';
  if (lower.includes('rail')) return 'Rail edges must connect to rails — tap to rotate';
  if (lower.includes('occupied')) return 'That hex is already occupied';
  if (lower.includes('adjacent')) return 'Place next to an existing tile';
  return 'Rotate to fit this hex';
}

function updatePreview(state = game.getState()) {
  if (!selectedSpot || !state.currentTile || state.gameOver) {
    renderer.setPreview(null);
    btnPlace.disabled = true;
    btnPlace.classList.remove('is-ready', 'is-perfect');
    placePtsEl.hidden = true;
    placementHintEl.className = 'placement-hint';
    placementHintEl.textContent = state.gameOver
      ? 'World complete!'
      : state.autoPlace
        ? 'Tap or drag onto a glowing hex to place'
        : 'Tap or drag a tile onto a glowing hex';
    syncPedestalState(state);
    syncTutorialUI(state);
    return;
  }

  if (tutorialStep === 1 || tutorialStep === 2) {
    tutorialStep = 3;
  }

  const placementInfo = game.canPlace(selectedSpot.q, selectedSpot.r, state.currentTile);
  renderer.setPreview({
    q: selectedSpot.q,
    r: selectedSpot.r,
    tile: state.currentTile,
    placementInfo,
  });

  if (placementInfo.valid) {
    const matchCount = getMatchCount(placementInfo.matchedEdges);
    const isPerfect = Boolean(
      placementInfo.willCompletePerfect || placementInfo.isImmediatePerfect
    );
    const mult = state.scoreMultiplier || 1;
    const lm = getLandmarkInfo(state.currentTile.landmark);
    const lmBonus = lm && lm.bonusPoints ? Math.round(lm.bonusPoints * mult) : 0;
    const baseEstimated =
      typeof placementInfo.estimatedPoints === 'number'
        ? placementInfo.estimatedPoints
        : Math.round((matchCount * 10 + (isPerfect ? 60 : 0)) * mult) + lmBonus;

    btnPlace.disabled = false;
    btnPlace.classList.add('is-ready');
    btnPlace.classList.toggle('is-perfect', isPerfect);

    if (baseEstimated > 0) {
      placePtsEl.hidden = false;
      if (isPerfect) {
        setSpriteLabel(placePtsEl, 'perfect', `+${baseEstimated}`, { size: 12 });
      } else {
        placePtsEl.textContent = `+${baseEstimated}`;
      }
    } else {
      placePtsEl.hidden = true;
    }

    const perfectCount = Number(placementInfo.willCompletePerfectCount) || (isPerfect ? 1 : 0);
    if (perfectCount >= 2) {
      placementHintEl.className = 'placement-hint is-perfect';
      setSpriteLabel(placementHintEl, 'perfect', `Double Perfect! +${baseEstimated} pts`, { size: 14 });
    } else if (isPerfect) {
      placementHintEl.className = 'placement-hint is-perfect';
      setSpriteLabel(placementHintEl, 'perfect', `Perfect 6/6 fit! +${baseEstimated} pts`, { size: 14 });
    } else if (placementInfo.willCloseFlag) {
      placementHintEl.className = 'placement-hint is-perfect';
      setSpriteLabel(placementHintEl, 'flag', `Closes Flag! +5 tiles · +${baseEstimated} pts`, { size: 14 });
    } else if (placementInfo.willCompleteMission) {
      placementHintEl.className = 'placement-hint is-valid';
      setSpriteLabel(placementHintEl, 'target', `Completes Mission! +${baseEstimated} pts`, { size: 14 });
    } else if (placementInfo.willFailExact) {
      placementHintEl.className = 'placement-hint is-caution';
      setSpriteLabel(placementHintEl, 'exact', 'Overshoots =N mission — tap to rotate', { size: 14 });
    } else if (matchCount > 0) {
      const edgeWord = matchCount === 1 ? 'match' : 'matches';
      placementHintEl.className = 'placement-hint is-valid';
      placementHintEl.textContent = `+${baseEstimated} pts · ${matchCount} ${edgeWord} — Tap Place`;
    } else {
      placementHintEl.className = 'placement-hint is-valid';
      placementHintEl.textContent = 'Tap again to rotate, or tap Place';
    }
  } else {
    btnPlace.disabled = true;
    btnPlace.classList.remove('is-ready', 'is-perfect');
    placePtsEl.hidden = true;
    placementHintEl.className = 'placement-hint is-invalid';
    placementHintEl.textContent = getFriendlyInvalidReason(placementInfo.reason);
  }
  syncPedestalState(state);
  syncTutorialUI(state);
}

function formatQuestGoalSummary(quest) {
  const meta = TERRAIN_META[quest.terrain] || { label: quest.terrain };
  if (quest.type === 'flag') {
    const open = Number(quest.openEdges) || 0;
    return `Close ${open} open ${meta.label} ${open === 1 ? 'edge' : 'edges'} (+${quest.rewardTiles || 5} tiles)`;
  }
  if (quest.type === 'neighbor') {
    const pMeta = TERRAIN_META[quest.partnerTerrain] || { label: quest.partnerTerrain || 'partner' };
    return `Place ${quest.target} ${pMeta.label} bordering ${meta.label} (${quest.current}/${quest.target})`;
  }
  if (quest.type === 'surround') {
    return `Surround all 6 sides (${quest.current}/${quest.target || 6})`;
  }
  if (quest.type === 'exact') {
    return `Reach exactly ${quest.target} ${meta.label} tiles (${quest.current}/=${quest.target})`;
  }
  return `Grow ${meta.label} to ${quest.target}+ tiles (${quest.current}/${quest.target})`;
}

function renderQuestStrip(state) {
  const activeQuests = [];
  if (state.board && typeof state.board.entries === 'function') {
    for (const [key, tile] of state.board.entries()) {
      if (tile && tile.quest && tile.quest.status === 'active') {
        activeQuests.push({ key, tile, quest: tile.quest });
      }
    }
  }

  if (activeQuests.length === 0) {
    questsStripEl.hidden = true;
    questsStripEl.replaceChildren();
    return;
  }

  const TYPE_ORDER = { flag: 0, surround: 1, neighbor: 2, exact: 3, min: 4 };
  activeQuests.sort((a, b) => {
    const ao = TYPE_ORDER[a.quest.type] ?? 5;
    const bo = TYPE_ORDER[b.quest.type] ?? 5;
    return ao - bo;
  });

  questsStripEl.hidden = false;
  const fragment = document.createDocumentFragment();

  for (const { key, tile, quest } of activeQuests) {
    const terrainSprite = getTerrainSpriteName(quest.terrain);
    const chip = document.createElement('button');
    chip.type = 'button';

    const titlePrefix = quest.title ? `${quest.title} — ` : '';
    const goalSummary = formatQuestGoalSummary(quest);
    chip.title = `${titlePrefix}${goalSummary}`;

    let toastVariant = 'level';
    let toastSprite = terrainSprite;

    if (quest.type === 'flag') {
      chip.className = 'quest-chip quest-chip--flag';
      toastVariant = 'flag';
      toastSprite = 'flag';
      const openCount = Number(quest.openEdges) || 0;

      const flagSpan = document.createElement('span');
      flagSpan.className = 'quest-chip-icon quest-chip-flag-wave';
      flagSpan.setAttribute('aria-hidden', 'true');
      flagSpan.appendChild(createSpriteNode('flag', 15));

      const terrainSpan = document.createElement('span');
      terrainSpan.className = 'quest-chip-icon';
      terrainSpan.setAttribute('aria-hidden', 'true');
      terrainSpan.appendChild(createSpriteNode(terrainSprite, 15));

      const labelSpan = document.createElement('span');
      labelSpan.textContent = `${openCount} open`;

      const rewardSpan = document.createElement('span');
      rewardSpan.className = 'quest-chip-reward';
      rewardSpan.textContent = `+${quest.rewardTiles || 5}`;

      chip.append(flagSpan, terrainSpan, labelSpan, rewardSpan);
    } else if (quest.type === 'neighbor') {
      chip.className = 'quest-chip quest-chip--neighbor';
      toastVariant = 'flag';
      toastSprite = 'harmony';
      const partnerSprite = getTerrainSpriteName(quest.partnerTerrain);

      const pairIcon = document.createElement('span');
      pairIcon.className = 'quest-chip-icon';
      pairIcon.setAttribute('aria-hidden', 'true');
      pairIcon.append(
        createSpriteNode('harmony', 15),
        createSpriteNode(terrainSprite, 14),
        document.createTextNode('+'),
        createSpriteNode(partnerSprite, 14)
      );

      const progressSpan = document.createElement('span');
      progressSpan.textContent = `${quest.current}/${quest.target}`;

      const rewardSpan = document.createElement('span');
      rewardSpan.className = 'quest-chip-reward';
      rewardSpan.textContent = `+${quest.rewardTiles || 4}`;

      chip.append(pairIcon, progressSpan, rewardSpan);
    } else if (quest.type === 'surround') {
      chip.className = 'quest-chip quest-chip--surround';
      toastVariant = 'landmark';
      toastSprite = 'crown';

      const starIcon = document.createElement('span');
      starIcon.className = 'quest-chip-icon';
      starIcon.setAttribute('aria-hidden', 'true');
      starIcon.appendChild(createSpriteNode('crown', 15));

      const progressSpan = document.createElement('span');
      progressSpan.textContent = `${quest.current}/${quest.target || 6}`;

      const rewardSpan = document.createElement('span');
      rewardSpan.className = 'quest-chip-reward';
      rewardSpan.textContent = `+${quest.rewardTiles || 5}`;

      chip.append(starIcon, progressSpan, rewardSpan);
    } else {
      const isExact = quest.type === 'exact';
      chip.className = isExact ? 'quest-chip quest-chip--exact' : 'quest-chip quest-chip--bubble';
      toastVariant = 'theme';
      toastSprite = isExact ? 'exact' : terrainSprite;

      const iconSpan = document.createElement('span');
      iconSpan.className = 'quest-chip-icon';
      iconSpan.setAttribute('aria-hidden', 'true');
      if (isExact) {
        iconSpan.append(createSpriteNode('exact', 14), createSpriteNode(terrainSprite, 14));
      } else {
        iconSpan.appendChild(createSpriteNode(terrainSprite, 15));
      }

      const progressSpan = document.createElement('span');
      progressSpan.textContent = isExact
        ? `${quest.current}/=${quest.target}`
        : `${quest.current}/${quest.target}`;

      const rewardSpan = document.createElement('span');
      rewardSpan.className = 'quest-chip-reward';
      rewardSpan.textContent = `+${quest.rewardTiles || (isExact ? 6 : 5)}`;

      chip.append(iconSpan, progressSpan, rewardSpan);
    }

    const questToastKey =
      quest.id != null ? String(quest.id) : `${key}:${quest.type}:${quest.terrain}`;

    let longPressTimer = null;
    let didLongPress = false;
    let pressStartX = 0;
    let pressStartY = 0;

    const cancelLongPress = () => {
      if (longPressTimer !== null) {
        window.clearTimeout(longPressTimer);
        longPressTimer = null;
      }
    };

    chip.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      didLongPress = false;
      pressStartX = e.clientX;
      pressStartY = e.clientY;
      cancelLongPress();
      longPressTimer = window.setTimeout(() => {
        longPressTimer = null;
        if (!chip.isConnected) return;
        didLongPress = true;
        enqueueModal(buildQuestDetailModalSpec(tile, quest), { immediate: true });
      }, 450);
    });
    chip.addEventListener('pointermove', (e) => {
      if (longPressTimer === null) return;
      if (Math.hypot(e.clientX - pressStartX, e.clientY - pressStartY) >= DRAG_THRESHOLD_PX) {
        cancelLongPress();
      }
    });
    chip.addEventListener('pointerup', cancelLongPress);
    chip.addEventListener('pointercancel', cancelLongPress);
    chip.addEventListener('pointerleave', cancelLongPress);

    chip.addEventListener('click', () => {
      cancelLongPress();
      if (didLongPress) {
        didLongPress = false;
        return;
      }
      const { q, r } = parseHexKey(key);
      if (typeof renderer.centerOn === 'function') {
        renderer.centerOn(q, r);
      }
      if (typeof renderer.highlightGroup === 'function') {
        if (quest.type === 'surround') {
          renderer.highlightGroup(new Set([key]));
        } else if (typeof game.getGroupKeys === 'function') {
          const group = game.getGroupKeys(q, r, quest.terrain);
          if (group && group.keys) {
            renderer.highlightGroup(group.keys);
          }
        }
      }
      if (!toastedQuestIds.has(questToastKey)) {
        toastedQuestIds.add(questToastKey);
        const bannerTitle = quest.title ? `${quest.title}: ` : '';
        showToast(`${bannerTitle}${goalSummary}`, toastVariant, toastSprite);
      }
    });

    fragment.appendChild(chip);
  }

  questsStripEl.replaceChildren(fragment);
}

/* ============================================================================
   3-Tab Menu Modal Rendering (Play | Progress | Themes)
   ============================================================================ */

function switchMenuTab(tabId) {
  if (!menuPanels[tabId]) return;
  activeMenuTab = tabId;

  for (const btn of menuTabs) {
    const isSelected = btn.dataset.tab === tabId;
    btn.classList.toggle('is-active', isSelected);
    btn.setAttribute('aria-selected', String(isSelected));
  }

  for (const [id, panel] of Object.entries(menuPanels)) {
    if (panel) {
      panel.hidden = id !== tabId;
    }
  }
}

function renderModesList(state, profile) {
  if (!modesListEl) return;
  const modes = getModeCatalog();
  const todayKey = typeof getTodayDateKey === 'function' ? getTodayDateKey() : '';
  const dailyBest = (profile.dailyBestByDate && profile.dailyBestByDate[todayKey]) || 0;
  const dailyStreak = profile.dailyStreak || 0;

  const fragment = document.createDocumentFragment();
  for (const mode of modes) {
    const isActive = state.mode === mode.id;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `mode-card${isActive ? ' is-active' : ''}`;
    btn.dataset.mode = mode.id;
    btn.setAttribute('aria-pressed', String(isActive));

    const topRow = document.createElement('div');
    topRow.className = 'mode-card-top';

    const titleWrap = document.createElement('span');
    titleWrap.className = 'mode-card-title-wrap';
    titleWrap.appendChild(createSpriteNode(getModeSpriteName(mode.id), 17));

    const titleSpan = document.createElement('span');
    titleSpan.className = 'mode-card-title';
    titleSpan.textContent = mode.name;

    titleWrap.appendChild(titleSpan);

    const badgeSpan = document.createElement('span');
    badgeSpan.className = 'mode-card-badge';
    if (isActive) {
      setSpriteLabel(badgeSpan, 'place', 'Active', { size: 12 });
    } else {
      badgeSpan.textContent = mode.badge || '';
    }

    topRow.append(titleWrap, badgeSpan);

    const descSpan = document.createElement('span');
    descSpan.className = 'mode-card-desc';
    descSpan.textContent = mode.desc || '';

    btn.append(topRow, descSpan);

    if (mode.id === 'daily') {
      const metaRow = document.createElement('div');
      metaRow.className = 'mode-card-meta';

      const datePill = document.createElement('span');
      datePill.className = 'mode-meta-pill';
      setSpriteLabel(datePill, 'daily', todayKey, { size: 13 });

      const bestPill = document.createElement('span');
      bestPill.className = 'mode-meta-pill';
      bestPill.textContent = `Best: ${dailyBest.toLocaleString()}`;

      const streakPill = document.createElement('span');
      streakPill.className = 'mode-meta-pill';
      setSpriteLabel(streakPill, 'streak', `${dailyStreak}d streak`, { size: 13 });

      metaRow.append(datePill, bestPill, streakPill);
      btn.appendChild(metaRow);
    }

    btn.addEventListener('click', () => {
      menuDialog.close();
      startNewWorld(mode.id);
    });

    fragment.appendChild(btn);
  }

  modesListEl.replaceChildren(fragment);
}

function renderProgressTab(state, profile) {
  const bests = profile.bestScores || {};
  if (bestClassicEl) bestClassicEl.textContent = (bests.classic || profile.bestScore || 0).toLocaleString();
  if (bestDailyEl) bestDailyEl.textContent = (bests.daily || 0).toLocaleString();
  if (bestQuickEl) bestQuickEl.textContent = (bests.quick || 0).toLocaleString();
  if (bestHardcoreEl) bestHardcoreEl.textContent = (bests.hardcore || 0).toLocaleString();

  // Unlocked Landmarks chip row (6 landmarks — tappable to inspect!)
  if (landmarksRowEl) {
    const unlockedLm = new Set(Array.isArray(profile.unlockedLandmarks) ? profile.unlockedLandmarks : []);
    const list = Array.isArray(LANDMARK_LIST) ? LANDMARK_LIST : Object.values(LANDMARKS || {});
    const lmFrag = document.createDocumentFragment();
    for (const lm of list) {
      const isUnlocked = unlockedLm.has(lm.id);
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `landmark-chip ${isUnlocked ? 'is-unlocked' : 'is-locked'}`;
      chip.dataset.landmarkId = lm.id;
      chip.title = `${lm.name} — tap to inspect`;
      setSpriteLabel(chip, isUnlocked ? getLandmarkSpriteName(lm.id) : 'lock', lm.name, { size: 15 });
      chip.addEventListener('click', () => {
        const latestProfile =
          typeof game.getProfile === 'function' ? game.getProfile() : profile;
        const spec = buildLandmarkModalSpec(lm.id, {
          isUnlockCelebration: false,
          profile: latestProfile,
        });
        if (spec) {
          enqueueModal(spec, { immediate: true });
        }
      });
      lmFrag.appendChild(chip);
    }
    landmarksRowEl.replaceChildren(lmFrag);
  }

  // 12 Challenges list
  if (challengesListEl) {
    const progressItems =
      typeof game.getChallengeProgress === 'function'
        ? game.getChallengeProgress()
        : (CHALLENGES || []).map((ch) => ({
            ...ch,
            current: 0,
            pct: 0,
            completed: false,
          }));

    const chFrag = document.createDocumentFragment();
    for (const ch of progressItems) {
      const card = document.createElement('div');
      card.className = `challenge-card${ch.completed ? ' is-done' : ''}`;

      const top = document.createElement('div');
      top.className = 'challenge-top';

      const name = document.createElement('span');
      name.className = 'challenge-name';
      if (ch.completed) {
        setSpriteLabel(name, 'place', ch.name, { size: 13 });
      } else {
        name.textContent = ch.name;
      }

      const count = document.createElement('span');
      count.className = 'challenge-count';
      const curVal = Math.min(ch.current || 0, ch.target || 0);
      count.textContent = ch.completed
        ? 'Completed'
        : `${curVal.toLocaleString()} / ${(ch.target || 0).toLocaleString()}`;

      top.append(name, count);

      const desc = document.createElement('div');
      desc.className = 'challenge-desc';
      desc.textContent = ch.desc || '';

      const track = document.createElement('div');
      track.className = 'challenge-progress-track';
      const fill = document.createElement('div');
      fill.className = 'challenge-progress-fill';
      const pct = ch.completed ? 100 : Math.max(0, Math.min(100, Math.round((ch.pct || 0) * 100)));
      fill.style.width = `${pct}%`;
      track.appendChild(fill);

      const reward = document.createElement('span');
      reward.className = 'challenge-reward-tag';
      const prefix = ch.completed ? 'Unlocked: ' : 'Unlocks: ';
      reward.textContent = `${prefix}${ch.rewardLabel || ch.rewardId}`;

      card.append(top, desc, track, reward);
      chFrag.appendChild(card);
    }
    challengesListEl.replaceChildren(chFrag);
  }
}

function renderThemesGrid(state, profile) {
  if (!themesGridEl) return;

  const unlockedSet = new Set(
    Array.isArray(profile.unlockedThemes) && profile.unlockedThemes.length > 0
      ? profile.unlockedThemes
      : ['spring']
  );
  const activeTheme = state.activeTheme || profile.activeTheme || 'spring';
  const themes = getThemeCatalog();

  const fragment = document.createDocumentFragment();
  for (const theme of themes) {
    const isUnlocked = unlockedSet.has(theme.id);
    const isActive = activeTheme === theme.id;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `theme-card${isActive ? ' is-active' : ''}${isUnlocked ? '' : ' is-locked'}`;
    btn.disabled = !isUnlocked;
    btn.setAttribute('aria-pressed', String(isActive));

    const topRow = document.createElement('div');
    topRow.className = 'theme-card-top';

    const nameSpan = document.createElement('span');
    nameSpan.className = 'theme-name';
    if (isUnlocked) {
      nameSpan.textContent = theme.name;
    } else {
      setSpriteLabel(nameSpan, 'lock', theme.name, { size: 13 });
    }

    const swatchRow = document.createElement('span');
    swatchRow.className = 'theme-swatch-row';
    swatchRow.setAttribute('aria-hidden', 'true');
    const colors = THEME_SWATCHES[theme.id] || THEME_SWATCHES.spring;
    for (const hex of colors) {
      const dot = document.createElement('span');
      dot.className = 'theme-dot';
      dot.style.backgroundColor = hex;
      swatchRow.appendChild(dot);
    }

    topRow.append(nameSpan, swatchRow);

    const themeLore = (THEME_LORE && THEME_LORE[theme.id]) || null;
    const epigraphSpan = document.createElement('span');
    epigraphSpan.className = 'theme-epigraph';
    epigraphSpan.textContent = (themeLore && (themeLore.tagline || themeLore.epigraph)) || '';

    const statusSpan = document.createElement('span');
    statusSpan.className = 'theme-status';
    if (isActive) {
      setSpriteLabel(statusSpan, 'place', 'Active', { size: 12 });
    } else if (isUnlocked) {
      statusSpan.textContent = 'Tap to switch';
    } else {
      statusSpan.textContent = theme.unlockLabel || 'Locked';
    }

    if (epigraphSpan.textContent) {
      btn.append(topRow, epigraphSpan, statusSpan);
    } else {
      btn.append(topRow, statusSpan);
    }

    if (isUnlocked) {
      btn.addEventListener('click', () => {
        if (typeof game.setTheme === 'function') {
          const ok = game.setTheme(theme.id);
          if (ok === false) return;
        }
        applyTheme(theme.id);
        game.save();
        const updated = game.getState();
        const updatedProfile = typeof game.getProfile === 'function' ? game.getProfile() : {};
        renderThemesGrid(updated, updatedProfile);
        drawActiveTile(updated.currentTile);
      });
    }

    fragment.appendChild(btn);
  }

  themesGridEl.replaceChildren(fragment);
}

function updateMenuContent(state) {
  const profile =
    typeof game.getProfile === 'function' ? game.getProfile() : state.profile || {};
  const modeInfo = getModeInfo(state.mode);
  const worldName = getWorldNameForState(state);

  if (menuModeLabel) {
    const modeTitle =
      state.mode === 'daily' && state.dailyDate
        ? `Daily ${formatDailyShortDate(state.dailyDate)}`
        : modeInfo.name;
    const worldSpan = document.createElement('span');
    worldSpan.className = 'menu-world-name';
    worldSpan.textContent = worldName;
    menuModeLabel.replaceChildren(worldSpan, document.createTextNode(` · ${modeTitle}`));
  }

  if (toggleAutoPlace) {
    toggleAutoPlace.checked = Boolean(state.autoPlace);
  }
  if (toggleShowTips) {
    toggleShowTips.checked = state.showTips !== false;
  }

  renderModesList(state, profile);
  renderProgressTab(state, profile);
  renderThemesGrid(state, profile);
}

/* ============================================================================
   Rich Game Over / Run Summary Modal
   ============================================================================ */

function getLargestBiomeInfo(largestGroups) {
  if (!largestGroups || typeof largestGroups !== 'object') return null;
  let bestTerrain = null;
  let bestSize = 0;
  for (const [terrain, size] of Object.entries(largestGroups)) {
    const n = Number(size) || 0;
    if (n > bestSize) {
      bestSize = n;
      bestTerrain = terrain;
    }
  }
  if (!bestTerrain || bestSize <= 0) return null;
  const meta = TERRAIN_META[bestTerrain] || { label: bestTerrain };
  return {
    sprite: getTerrainSpriteName(bestTerrain),
    label: `${bestSize} ${meta.label}`,
  };
}

function renderRunUnlocks(runUnlocks) {
  if (!goUnlocksSectionEl || !goUnlocksListEl) return;
  const chips = [];
  if (runUnlocks) {
    const catalog = getThemeCatalog();
    if (Array.isArray(runUnlocks.landmarks)) {
      for (const id of runUnlocks.landmarks) {
        const lm = getLandmarkInfo(id);
        chips.push({
          sprite: getLandmarkSpriteName(lm ? lm.id : id),
          label: lm ? lm.name : id,
        });
      }
    }
    if (Array.isArray(runUnlocks.themes)) {
      for (const id of runUnlocks.themes) {
        const th = catalog.find((t) => t.id === id);
        chips.push({
          sprite: 'theme',
          label: `${(th && th.name) || id} Theme`,
        });
      }
    }
    if (Array.isArray(runUnlocks.challenges)) {
      for (const id of runUnlocks.challenges) {
        const ch = (CHALLENGES || []).find((c) => c.id === id);
        chips.push({
          sprite: 'medal',
          label: (ch && ch.name) || id,
        });
      }
    }
    if (Array.isArray(runUnlocks.badges)) {
      for (const badge of runUnlocks.badges) {
        chips.push({
          sprite: 'medal',
          label: badge,
        });
      }
    }
  }

  if (chips.length === 0) {
    goUnlocksSectionEl.hidden = true;
    goUnlocksListEl.replaceChildren();
    return;
  }

  const frag = document.createDocumentFragment();
  for (const item of chips) {
    const chip = document.createElement('span');
    chip.className = 'go-unlock-chip';
    setSpriteLabel(chip, item.sprite, item.label, { size: 14 });
    frag.appendChild(chip);
  }
  goUnlocksListEl.replaceChildren(frag);
  goUnlocksSectionEl.hidden = false;
}

function showGameOverModal(state) {
  if (gameOverShown) return;
  gameOverShown = true;
  clearPendingGameplayModals();

  const modeInfo = getModeInfo(state.mode);
  if (goModeBadgeEl) {
    const modeLabel =
      state.mode === 'daily' && state.dailyDate
        ? `Daily Seed · ${formatDailyShortDate(state.dailyDate)}`
        : modeInfo.name;
    setSpriteLabel(goModeBadgeEl, getModeSpriteName(state.mode), modeLabel, { size: 14 });
  }

  const chronicle = getChronicleForState(state);
  if (gameoverTitleEl) {
    gameoverTitleEl.textContent = chronicle.headline || `The Chronicle of ${getWorldNameForState(state)}`;
  }
  if (goEpithetEl) {
    goEpithetEl.textContent = chronicle.epithet || '';
    goEpithetEl.hidden = !chronicle.epithet;
  }
  if (gameoverEpitaphEl) {
    gameoverEpitaphEl.textContent =
      chronicle.epitaph || 'A peaceful world complete — what a lovely landscape!';
  }

  goScoreEl.textContent = state.score.toLocaleString();
  const modeBest = state.modeBestScore || state.bestScore || 0;
  goBestEl.textContent = modeBest.toLocaleString();
  if (goLevelEl) {
    goLevelEl.textContent = `Lv.${state.level || 1} ${state.levelName || 'Hamlet'}`;
  }
  if (goLargestBiomeEl) {
    const largest = getLargestBiomeInfo(state.largestGroups);
    if (largest) {
      setSpriteLabel(goLargestBiomeEl, largest.sprite, largest.label, { size: 15 });
    } else {
      goLargestBiomeEl.textContent = '—';
    }
  }
  if (goMaxStreakEl) {
    const ms = state.maxStreak || 0;
    if (ms >= 2) {
      setSpriteLabel(goMaxStreakEl, 'streak', `×${ms}`, { size: 15 });
    } else {
      goMaxStreakEl.textContent = String(ms);
    }
  }
  goQuestsEl.textContent = String(state.questsCompleted || 0);
  if (goFlagsEl) goFlagsEl.textContent = String(state.flagsClosed || 0);
  goPerfectsEl.textContent = String(state.perfects || 0);

  const isNewBest = Boolean(
    state.runNewBest ||
      (state.score > 0 && state.score >= modeBest && state.score > sessionStartBest)
  );
  gameoverNewBest.hidden = !isNewBest;

  renderRunUnlocks(state.runUnlocks);

  if (btnGoDaily) {
    btnGoDaily.hidden = state.mode === 'daily';
  }

  audio.playGameOver();

  if (!gameoverDialog.open) {
    gameoverDialog.showModal();
  }
}

/* ============================================================================
   Main HUD Update
   ============================================================================ */

function updateHud(state = game.getState()) {
  if (scoreEl) {
    scoreEl.textContent = `${state.score.toLocaleString()} pts`;
  }

  const lvl = state.level || 1;
  const lvlName = state.levelName || 'Hamlet';
  if (levelBadgeEl) {
    levelBadgeEl.textContent = `Lv.${lvl} ${lvlName}`;
  }

  const { done, next } = getMissionProgressSnapshot(state);
  if (missionProgressLabelEl) {
    setSpriteLabel(
      missionProgressLabelEl,
      'target',
      next !== null ? `${done}/${next}` : `${done}`,
      { size: 14, position: 'after' }
    );
  }

  const progress = Math.max(0, Math.min(1, Number(state.levelProgress) || 0));
  const pct = Math.round(progress * 100);
  if (levelProgressFillEl) {
    levelProgressFillEl.style.width = `${pct}%`;
  }
  if (levelProgressBarEl) {
    levelProgressBarEl.setAttribute('aria-valuenow', String(pct));
  }

  // Compact Mode badge (hidden in Classic) & Harmony Streak pill (hidden when streak < 2)
  const showModeBadge = Boolean(state.mode && state.mode !== 'classic');
  if (modeBadgeEl) {
    modeBadgeEl.hidden = !showModeBadge;
    if (showModeBadge) {
      modeBadgeEl.textContent = MODE_SHORT_LABELS[state.mode] || state.mode;
      modeBadgeEl.className = `mode-badge mode-badge--${state.mode}`;
    }
  }

  const streakVal = Number(state.streak) || 0;
  const showStreakBadge = streakVal >= 2;
  if (streakBadgeEl) {
    streakBadgeEl.hidden = !showStreakBadge;
    if (showStreakBadge) {
      setSpriteLabel(streakBadgeEl, 'streak', `×${streakVal}`, { size: 13 });
    }
  }

  if (hudSubBadgesEl) {
    hudSubBadgesEl.hidden = !showModeBadge && !showStreakBadge;
  }

  const isCreative = state.mode === 'creative' || !Number.isFinite(state.tilesLeft);
  tilesLeftEl.textContent = isCreative ? '∞' : String(state.tilesLeft);
  if (tilesLeftPillEl) {
    tilesLeftPillEl.classList.toggle('is-low', !isCreative && state.tilesLeft <= 5);
  }

  if (state.activeTheme) {
    applyTheme(state.activeTheme);
  }

  updateMenuContent(state);
  renderQuestStrip(state);
  updatePreview(state);

  if (state.gameOver) {
    showGameOverModal(state);
  }
}

function rotateTile(delta = 1, bounce = true) {
  const state = game.getState();
  if (state.gameOver || !state.currentTile) return;
  game.rotateCurrent(delta);
  audio.playRotate();
  const updated = game.getState();
  if (bounce && !isPedestalEmpty(updated)) {
    triggerTileBounce();
  }
  if (tutorialStep === 1) {
    tutorialStep = selectedSpot !== null ? 3 : 2;
  }
  updatePreview(updated);
}

function pickUpPreviewTile() {
  if (!selectedSpot) return;
  selectedSpot = null;
  if (tutorialStep === 3) {
    tutorialStep = 2;
  }
  audio.playRotate();
  updatePreview(game.getState());
  triggerTileBounce();
}

function commitPlacement(targetQ, targetR) {
  const spot =
    typeof targetQ === 'number' && typeof targetR === 'number'
      ? { q: targetQ, r: targetR }
      : selectedSpot;
  if (!spot) return;
  const state = game.getState();
  if (state.gameOver || !state.currentTile) return;

  const { q, r } = spot;
  const placedLandmarkId = state.currentTile.landmark || null;
  const check = game.canPlace(q, r, state.currentTile);
  if (!check.valid) {
    audio.playInvalid();
    updatePreview(state);
    return;
  }

  const result = game.placeTile(q, r);
  if (!result || !result.ok) {
    audio.playInvalid();
    return;
  }

  audio.playPlace(getMatchCount(result.matchedEdges), result.streak || 0);

  if (placedLandmarkId && typeof audio.playLandmark === 'function') {
    audio.playLandmark();
  }

  if (result.isDoublePerfect) {
    if (typeof audio.playDoublePerfect === 'function') {
      audio.playDoublePerfect();
    } else {
      audio.playPerfect();
    }
    const perfectCount = Array.isArray(result.newPerfects) ? result.newPerfects.length : 2;
    showToast(
      perfectCount > 2
        ? `Multi-Perfect ×${perfectCount}! +50 pts & +2 Bonus Tiles`
        : 'Double Perfect! +50 pts & +2 Bonus Tiles',
      'landmark',
      'perfect'
    );
  } else if (result.newPerfects && result.newPerfects.length > 0) {
    audio.playPerfect();
  }

  const completedQuests = Array.isArray(result.completedQuests) ? result.completedQuests : [];
  const completedFlags =
    Array.isArray(result.completedFlags) && result.completedFlags.length > 0
      ? result.completedFlags
      : completedQuests.filter((qItem) => qItem && qItem.type === 'flag');
  const completedBubbles = completedQuests.filter((qItem) => qItem && qItem.type !== 'flag');

  if (completedFlags.length > 0) {
    if (typeof audio.playFlagClosed === 'function') {
      audio.playFlagClosed();
    } else {
      audio.playQuestComplete();
    }
    for (const flag of completedFlags) {
      const reward = flag.rewardTiles || 5;
      showToast(`Flag Closed! +${reward} Tiles`, 'flag', 'flag');
    }
  } else if (completedBubbles.length > 0) {
    audio.playQuestComplete();
  }

  if (Array.isArray(result.levelUps) && result.levelUps.length > 0) {
    if (typeof audio.playLevelUp === 'function') {
      audio.playLevelUp();
    } else {
      audio.playQuestComplete();
    }
    for (const lu of result.levelUps) {
      const reward = lu.rewardTiles || 5;
      showToast(`Lv.${lu.level} ${lu.name}! +${reward} Tiles`, 'level', 'level');
    }
  }

  const hasChallengeOrLandmarkUnlock =
    (Array.isArray(result.newlyUnlockedChallenges) && result.newlyUnlockedChallenges.length > 0) ||
    (Array.isArray(result.newlyUnlockedLandmarks) && result.newlyUnlockedLandmarks.length > 0);

  if (hasChallengeOrLandmarkUnlock && typeof audio.playChallengeUnlock === 'function') {
    audio.playChallengeUnlock();
  }

  if (Array.isArray(result.newlyUnlockedChallenges) && result.newlyUnlockedChallenges.length > 0) {
    for (const item of result.newlyUnlockedChallenges) {
      const chId = typeof item === 'string' ? item : item && item.id;
      const found = (CHALLENGES || []).find((c) => c.id === chId);
      const label = (typeof item === 'object' && item && item.name) || (found && found.name) || chId;
      if (label) {
        showToast(`Challenge Complete: ${label}!`, 'challenge', 'medal');
      }
    }
  }

  if (Array.isArray(result.newlyUnlockedLandmarks) && result.newlyUnlockedLandmarks.length > 0) {
    for (const item of result.newlyUnlockedLandmarks) {
      const lmId = typeof item === 'string' ? item : item && item.id;
      const lm = getLandmarkInfo(lmId);
      const label = (typeof item === 'object' && item && item.name) || (lm && lm.name) || lmId;
      if (label) {
        showToast(`Landmark Unlocked: ${label}!`, 'landmark', getLandmarkSpriteName(lm ? lm.id : lmId));
      }
    }
  }

  if (Array.isArray(result.newlyUnlockedThemes) && result.newlyUnlockedThemes.length > 0) {
    const catalog = getThemeCatalog();
    for (const item of result.newlyUnlockedThemes) {
      const themeId = typeof item === 'string' ? item : item && item.id;
      const found = catalog.find((t) => t.id === themeId);
      const label = (typeof item === 'object' && item && item.name) || (found && found.name) || themeId;
      if (label) {
        showToast(`${label} Theme Unlocked!`, 'theme', 'theme');
      }
    }
  }

  if (typeof renderer.triggerPlacementEffect === 'function') {
    renderer.triggerPlacementEffect({
      ...result,
      landmark: result.landmark || placedLandmarkId,
    });
  }

  selectedSpot = null;
  renderer.setPreview(null);
  if (isTutorialActive()) {
    completeTutorial({ showCompletionToast: true });
  }
  game.save();
  const updatedState = game.getState();
  updateHud(updatedState);

  // Queue celebratory unlock modals & first-time rule discovery popups (skip if Game Over)
  if (!updatedState.gameOver) {
    if (Array.isArray(result.newlyUnlockedLandmarks)) {
      for (const item of result.newlyUnlockedLandmarks) {
        const lmId = typeof item === 'string' ? item : item && item.id;
        const spec = buildLandmarkModalSpec(lmId, { isUnlockCelebration: true });
        if (spec) enqueueModal(spec);
      }
    }

    if (Array.isArray(result.newlyUnlockedThemes)) {
      for (const item of result.newlyUnlockedThemes) {
        const themeId = typeof item === 'string' ? item : item && item.id;
        if (themeId) enqueueModal(buildThemeModalSpec(themeId));
      }
    }

    if (Array.isArray(result.newlyUnlockedBadges)) {
      for (const badge of result.newlyUnlockedBadges) {
        if (badge) enqueueModal(buildBadgeModalSpec(badge));
      }
    }

    if (Array.isArray(result.levelUps) && result.levelUps.length > 0) {
      const topLevelUp = result.levelUps[result.levelUps.length - 1];
      enqueueModal(buildLevelUpModalSpec(topLevelUp, updatedState));
    }

    checkDiscoveryTips(updatedState, result);
  }
}

function startNewWorld(mode) {
  gameOverShown = false;
  selectedSpot = null;
  toastedQuestIds.clear();
  clearPendingGameplayModals();
  renderer.setPreview(null);
  game.newGame(mode);
  const nextState = game.getState();
  sessionStartBest = nextState.modeBestScore || nextState.bestScore || 0;
  game.save();
  if (typeof renderer.centerOn === 'function') {
    renderer.centerOn(0, 0);
  }
  updateHud(nextState);
  if (!nextState.gameOver && !nextState.tutorialDone) {
    startTutorial();
  } else {
    syncTutorialUI(nextState);
  }
  showWorldArrivalBanner(nextState);
  checkDiscoveryTips(nextState);
}

function switchToCreative() {
  gameOverShown = false;
  selectedSpot = null;
  renderer.setPreview(null);
  game.setMode('creative');
  game.save();
  const nextState = game.getState();
  updateHud(nextState);
  showWorldArrivalBanner(nextState);
}

/* ============================================================================
   Touch & Pointer Gesture Controller (Pan, Pinch-Zoom, Tap-to-Select/Rotate)
   ============================================================================ */

const activePointers = new Map();
let didDrag = false;
let wasPinching = false;
let prevPinchDist = 0;
let prevPinchMid = null;
let previewDragPointerId = null;
let previewDragOriginSpot = null; // { q, r } | null
let previewDragPointerType = 'mouse';
let isDraggingPreviewTile = false;

function getPinchMetrics() {
  const pts = Array.from(activePointers.values());
  const dx = pts[1].x - pts[0].x;
  const dy = pts[1].y - pts[0].y;
  return {
    dist: Math.hypot(dx, dy),
    midX: (pts[0].x + pts[1].x) * 0.5,
    midY: (pts[0].y + pts[1].y) * 0.5,
  };
}

function cancelPreviewTileDrag(restorePreview = true) {
  const wasDragging = isDraggingPreviewTile;
  const originSpot = previewDragOriginSpot;
  previewDragPointerId = null;
  previewDragOriginSpot = null;
  isDraggingPreviewTile = false;

  if (wasDragging) {
    isDraggingTile = false;
    dragLockHex = null;
    if (tilePedestalEl) {
      tilePedestalEl.classList.remove('is-dragging');
    }
    setDragGhostSafe(null);
    if (restorePreview) {
      selectedSpot = originSpot;
      updatePreview();
    }
  }
}

function handleCanvasTap(clientX, clientY) {
  const state = game.getState();
  if (state.gameOver || !state.currentTile) return;

  const rect = canvas.getBoundingClientRect();
  const sx = clientX - rect.left;
  const sy = clientY - rect.top;
  const world = renderer.screenToWorld(sx, sy);
  const { q, r } = renderer.worldToHex(world.x, world.y);
  const key = hexKey(q, r);

  if (state.board.has(key)) {
    selectedSpot = null;
    updatePreview(state);
    return;
  }

  const isFrontierSpot = state.validSpots.some((spot) => spot.key === key);
  const directCheck = game.canPlace(q, r, state.currentTile);

  if (isFrontierSpot || directCheck.adjacentCount > 0) {
    if (state.autoPlace) {
      if (directCheck.valid) {
        commitPlacement(q, r);
      } else if (selectedSpot && selectedSpot.q === q && selectedSpot.r === r) {
        rotateTile(1, true);
      } else {
        selectedSpot = { q, r };
        audio.playInvalid();
        updatePreview(state);
      }
    } else if (selectedSpot && selectedSpot.q === q && selectedSpot.r === r) {
      rotateTile(1, true);
    } else {
      selectedSpot = { q, r };
      audio.playRotate();
      updatePreview(state);
    }
  } else {
    selectedSpot = null;
    updatePreview(state);
  }
}

canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;

  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {
    // Ignore capture errors on synthetic events
  }

  activePointers.set(e.pointerId, {
    x: e.clientX,
    y: e.clientY,
    startX: e.clientX,
    startY: e.clientY,
  });

  if (activePointers.size === 1) {
    didDrag = false;
    wasPinching = false;
    prevPinchDist = 0;
    prevPinchMid = null;
    previewDragPointerId = null;
    previewDragOriginSpot = null;
    isDraggingPreviewTile = false;

    const state = game.getState();
    if (
      selectedSpot !== null &&
      dragPointerId === null &&
      !state.gameOver &&
      state.currentTile
    ) {
      const rect = canvas.getBoundingClientRect();
      const world = renderer.screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
      const hex = renderer.worldToHex(world.x, world.y);
      if (hex.q === selectedSpot.q && hex.r === selectedSpot.r) {
        previewDragPointerId = e.pointerId;
        previewDragOriginSpot = { q: selectedSpot.q, r: selectedSpot.r };
        previewDragPointerType = e.pointerType || 'mouse';
      }
    }
  } else if (activePointers.size === 2) {
    if (previewDragPointerId !== null) {
      cancelPreviewTileDrag(true);
    }
    wasPinching = true;
    didDrag = true;
    const metrics = getPinchMetrics();
    prevPinchDist = metrics.dist;
    prevPinchMid = { x: metrics.midX, y: metrics.midY };
  }
});

canvas.addEventListener('pointermove', (e) => {
  const ptr = activePointers.get(e.pointerId);
  if (!ptr) return;

  const dx = e.clientX - ptr.x;
  const dy = e.clientY - ptr.y;
  ptr.x = e.clientX;
  ptr.y = e.clientY;

  if (activePointers.size === 1 && !wasPinching) {
    if (e.pointerId === previewDragPointerId) {
      const state = game.getState();
      if (state.gameOver || !state.currentTile) {
        cancelPreviewTileDrag(false);
        return;
      }

      if (!isDraggingPreviewTile) {
        const moved = Math.hypot(ptr.x - ptr.startX, ptr.y - ptr.startY);
        if (moved <= TILE_DRAG_THRESHOLD_PX) return;

        isDraggingPreviewTile = true;
        isDraggingTile = true;
        didDrag = true;
        if (tilePedestalEl) {
          tilePedestalEl.classList.add('is-dragging');
        }
        if (typeof audio.playPickup === 'function') {
          audio.playPickup();
        }
        if (previewDragOriginSpot) {
          const originInfo = game.canPlace(
            previewDragOriginSpot.q,
            previewDragOriginSpot.r,
            state.currentTile
          );
          dragLockHex =
            originInfo && originInfo.adjacentCount > 0
              ? {
                  q: previewDragOriginSpot.q,
                  r: previewDragOriginSpot.r,
                  placementInfo: originInfo,
                }
              : null;
        } else {
          dragLockHex = null;
        }
        syncPedestalState(state);
      }

      updateTileDragGhost(e.clientX, e.clientY, previewDragPointerType, state);
      return;
    }

    const moved = Math.hypot(ptr.x - ptr.startX, ptr.y - ptr.startY);
    if (moved >= DRAG_THRESHOLD_PX) {
      didDrag = true;
    }
    if (didDrag) {
      renderer.panBy(dx, dy);
    }
  } else if (activePointers.size === 2) {
    const metrics = getPinchMetrics();
    if (prevPinchMid) {
      renderer.panBy(metrics.midX - prevPinchMid.x, metrics.midY - prevPinchMid.y);
    }
    if (prevPinchDist > 8 && metrics.dist > 8) {
      const rect = canvas.getBoundingClientRect();
      const factor = metrics.dist / prevPinchDist;
      renderer.zoomAt(factor, metrics.midX - rect.left, metrics.midY - rect.top);
    }
    prevPinchDist = metrics.dist;
    prevPinchMid = { x: metrics.midX, y: metrics.midY };
  }
});

function handlePointerEnd(e, isCancel) {
  const ptr = activePointers.get(e.pointerId);
  activePointers.delete(e.pointerId);

  if (activePointers.size < 2) {
    prevPinchDist = 0;
    prevPinchMid = null;
  }

  if (e.pointerId === previewDragPointerId) {
    try {
      canvas.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore release errors on synthetic events
    }

    const wasDragging = isDraggingPreviewTile;
    const originSpot = previewDragOriginSpot;
    const pointerType = previewDragPointerType;

    previewDragPointerId = null;
    previewDragOriginSpot = null;
    isDraggingPreviewTile = false;

    if (wasDragging) {
      const state = game.getState();
      let finalLockHex = null;
      if (!isCancel && !state.gameOver && state.currentTile) {
        const aim = getDragAim(e.clientX, e.clientY, pointerType);
        finalLockHex = updateDragLock(aim.pointerWorld, aim.isOverDock, state);
      }

      isDraggingTile = false;
      dragLockHex = null;
      if (tilePedestalEl) {
        tilePedestalEl.classList.remove('is-dragging');
      }
      setDragGhostSafe(null);

      if (isCancel) {
        selectedSpot = originSpot;
        updatePreview(state);
        return;
      }

      if (state.gameOver || !state.currentTile) {
        updatePreview(state);
        return;
      }

      if (finalLockHex !== null) {
        if (finalLockHex.placementInfo && finalLockHex.placementInfo.valid) {
          if (state.autoPlace) {
            commitPlacement(finalLockHex.q, finalLockHex.r);
          } else {
            selectedSpot = { q: finalLockHex.q, r: finalLockHex.r };
            audio.playRotate();
            updatePreview(state);
          }
        } else {
          audio.playInvalid();
          selectedSpot = originSpot;
          updatePreview(state);
        }
        return;
      }

      // Released in open space (far from any frontier hex) — pull tile back into the dock
      selectedSpot = null;
      audio.playRotate();
      updatePreview(state);
      triggerTileBounce();
      return;
    }
  }

  if (!isCancel && ptr && !didDrag && !wasPinching && activePointers.size === 0) {
    handleCanvasTap(e.clientX, e.clientY);
  }
}

canvas.addEventListener('pointerup', (e) => handlePointerEnd(e, false));
canvas.addEventListener('pointercancel', (e) => handlePointerEnd(e, true));

canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
    renderer.zoomAt(factor, e.clientX - rect.left, e.clientY - rect.top);
  },
  { passive: false }
);

/* ============================================================================
   Active Tile Pedestal: Tap-to-Rotate & Soft-Lock Proximity Drag-to-Place
   ============================================================================ */

let dragPointerId = null;
let dragStartX = 0;
let dragStartY = 0;
let dragPointerType = 'mouse';
let isDraggingTile = false;
let priorSelectedSpot = null;
let dragLockHex = null; // null | { q, r, placementInfo }
let suppressNextTileClick = false;

function getDragAim(clientX, clientY, pointerType) {
  const rect = canvas.getBoundingClientRect();
  const yOffset = pointerType === 'touch' ? TOUCH_DRAG_LIFT_Y : 0;
  const aimX = clientX - rect.left;
  const aimY = clientY - rect.top + yOffset;

  let isOverDock = false;
  if (bottomDockEl) {
    const dockRect = bottomDockEl.getBoundingClientRect();
    isOverDock =
      clientX >= dockRect.left &&
      clientX <= dockRect.right &&
      clientY >= dockRect.top &&
      clientY <= dockRect.bottom;
  }

  const pointerWorld = renderer.screenToWorld(aimX, aimY);
  return {
    aimX,
    aimY,
    pointerWorld,
    isOverDock,
  };
}

function findClosestFrontierHex(worldX, worldY, state) {
  const nearest = renderer.worldToHex(worldX, worldY);
  const candidates = [nearest, ...hexNeighbors(nearest.q, nearest.r)];

  let best = null;
  for (const cand of candidates) {
    const key = hexKey(cand.q, cand.r);
    if (state.board.has(key)) continue;
    const placementInfo = game.canPlace(cand.q, cand.r, state.currentTile);
    if (!placementInfo || placementInfo.adjacentCount <= 0) continue;

    const center = axialToPixel(cand.q, cand.r, HEX_SIZE);
    const dist = Math.hypot(worldX - center.x, worldY - center.y);
    if (!best || dist < best.dist) {
      best = { q: cand.q, r: cand.r, placementInfo, dist };
    }
  }
  return best;
}

function updateDragLock(pointerWorld, isOverDock, state) {
  if (isOverDock) {
    dragLockHex = null;
    return null;
  }

  const best = findClosestFrontierHex(pointerWorld.x, pointerWorld.y, state);

  if (dragLockHex === null) {
    if (best && best.dist <= LOCK_IN_DIST) {
      dragLockHex = { q: best.q, r: best.r, placementInfo: best.placementInfo };
    }
    return dragLockHex;
  }

  const lockKey = hexKey(dragLockHex.q, dragLockHex.r);
  const lockCenter = axialToPixel(dragLockHex.q, dragLockHex.r, HEX_SIZE);
  const lockDist = Math.hypot(pointerWorld.x - lockCenter.x, pointerWorld.y - lockCenter.y);

  // Switch if another frontier hex is closer and within LOCK_IN_DIST
  if (
    best &&
    (best.q !== dragLockHex.q || best.r !== dragLockHex.r) &&
    best.dist <= LOCK_IN_DIST &&
    best.dist < lockDist
  ) {
    dragLockHex = { q: best.q, r: best.r, placementInfo: best.placementInfo };
    return dragLockHex;
  }

  // Maintain elastic soft-lock within LOCK_OUT_DIST
  if (lockDist <= LOCK_OUT_DIST && !state.board.has(lockKey)) {
    const placementInfo = game.canPlace(dragLockHex.q, dragLockHex.r, state.currentTile);
    if (placementInfo && placementInfo.adjacentCount > 0) {
      dragLockHex = { q: dragLockHex.q, r: dragLockHex.r, placementInfo };
      return dragLockHex;
    }
  }

  // Stretched past LOCK_OUT_DIST — pop free cleanly
  dragLockHex = null;
  return null;
}

function setDragGhostSafe(dragOrNull) {
  if (typeof renderer.setDragGhost === 'function') {
    renderer.setDragGhost(dragOrNull);
  }
}

function updateTileDragGhost(clientX, clientY, pointerType, state) {
  if (state.gameOver || !state.currentTile) return;

  const aim = getDragAim(clientX, clientY, pointerType);
  const prevLockQ = dragLockHex ? dragLockHex.q : null;
  const prevLockR = dragLockHex ? dragLockHex.r : null;
  const lockHex = updateDragLock(aim.pointerWorld, aim.isOverDock, state);
  if (lockHex && (lockHex.q !== prevLockQ || lockHex.r !== prevLockR)) {
    if (typeof audio.playSnap === 'function') {
      audio.playSnap();
    }
  }

  // Clear tap-preview while dragging so renderer never double-draws
  renderer.setPreview(null);
  setDragGhostSafe({
    pointerWorldX: aim.pointerWorld.x,
    pointerWorldY: aim.pointerWorld.y,
    tile: state.currentTile,
    lockHex,
  });
}

if (tilePedestalEl) {
  tilePedestalEl.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (dragPointerId !== null || previewDragPointerId !== null) return;

    const state = game.getState();
    if (state.gameOver || !state.currentTile) return;

    e.stopPropagation();
    suppressNextTileClick = true;

    dragPointerId = e.pointerId;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    dragPointerType = e.pointerType || 'mouse';
    isDraggingTile = false;
    dragLockHex = null;
    priorSelectedSpot = selectedSpot ? { q: selectedSpot.q, r: selectedSpot.r } : null;

    try {
      tilePedestalEl.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors on synthetic events
    }
  });

  tilePedestalEl.addEventListener('pointermove', (e) => {
    if (e.pointerId !== dragPointerId) return;

    const state = game.getState();
    if (!isDraggingTile) {
      const moved = Math.hypot(e.clientX - dragStartX, e.clientY - dragStartY);
      if (moved <= TILE_DRAG_THRESHOLD_PX) return;
      isDraggingTile = true;
      tilePedestalEl.classList.add('is-dragging');
      if (typeof audio.playPickup === 'function') {
        audio.playPickup();
      }
      syncPedestalState(state);
    }

    updateTileDragGhost(e.clientX, e.clientY, dragPointerType, state);
  });

  const finishTileDrag = (e, isCancel) => {
    if (e.pointerId !== dragPointerId) return;

    try {
      tilePedestalEl.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore release errors on synthetic events
    }

    const wasDragging = isDraggingTile;
    const pointerType = dragPointerType;
    const savedPriorSpot = priorSelectedSpot;

    const state = game.getState();
    let finalLockHex = null;
    if (wasDragging && !isCancel && !state.gameOver && state.currentTile) {
      const aim = getDragAim(e.clientX, e.clientY, pointerType);
      finalLockHex = updateDragLock(aim.pointerWorld, aim.isOverDock, state);
    }

    dragPointerId = null;
    isDraggingTile = false;
    dragLockHex = null;
    priorSelectedSpot = null;
    tilePedestalEl.classList.remove('is-dragging');
    setDragGhostSafe(null);

    window.setTimeout(() => {
      suppressNextTileClick = false;
    }, 0);

    if (isCancel) {
      selectedSpot = savedPriorSpot;
      updatePreview();
      return;
    }

    if (!wasDragging) {
      if (selectedSpot !== null) {
        pickUpPreviewTile();
      } else {
        rotateTile(1, true);
      }
      return;
    }

    if (state.gameOver || !state.currentTile) {
      updatePreview(state);
      return;
    }

    if (finalLockHex !== null) {
      if (finalLockHex.placementInfo && finalLockHex.placementInfo.valid) {
        if (state.autoPlace) {
          commitPlacement(finalLockHex.q, finalLockHex.r);
        } else {
          selectedSpot = { q: finalLockHex.q, r: finalLockHex.r };
          audio.playRotate();
          updatePreview(state);
        }
      } else {
        audio.playInvalid();
        selectedSpot = null;
        updatePreview(state);
      }
      return;
    }

    // Released in open space / far from any frontier hex: cancel cleanly
    selectedSpot = savedPriorSpot;
    updatePreview(state);
  };

  tilePedestalEl.addEventListener('pointerup', (e) => finishTileDrag(e, false));
  tilePedestalEl.addEventListener('pointercancel', (e) => finishTileDrag(e, true));
}

/* ============================================================================
   Button, Modal, Tab, and Keyboard Wiring
   ============================================================================ */

btnCurrentTile.addEventListener('click', () => {
  if (suppressNextTileClick) {
    suppressNextTileClick = false;
    return;
  }
  if (selectedSpot !== null) {
    pickUpPreviewTile();
  } else {
    rotateTile(1, true);
  }
});
btnPlace.addEventListener('click', () => commitPlacement());

if (btnSkipTutorial) {
  btnSkipTutorial.addEventListener('click', () => {
    completeTutorial({ showCompletionToast: false });
  });
}

if (toggleAutoPlace) {
  toggleAutoPlace.addEventListener('change', () => {
    const enabled = Boolean(toggleAutoPlace.checked);
    if (typeof game.setAutoPlace === 'function') {
      game.setAutoPlace(enabled);
    }
    updateHud(game.getState());
  });
}

if (toggleShowTips) {
  toggleShowTips.addEventListener('change', () => {
    const enabled = Boolean(toggleShowTips.checked);
    if (typeof game.setShowTips === 'function') {
      game.setShowTips(enabled);
    }
    if (!enabled) {
      clearPendingGameplayModals();
    }
    game.save();
    updateHud(game.getState());
  });
}

if (btnHudLevel) {
  btnHudLevel.addEventListener('click', () => {
    enqueueModal(buildLevelInfoModalSpec(game.getState()), { immediate: true });
  });
}

if (levelProgressBarEl) {
  levelProgressBarEl.addEventListener('click', () => {
    enqueueModal(buildLevelInfoModalSpec(game.getState()), { immediate: true });
  });
}

if (streakBadgeEl) {
  streakBadgeEl.addEventListener('click', (e) => {
    e.stopPropagation();
    enqueueModal(buildStreakInfoModalSpec(game.getState()), { immediate: true });
  });
}

if (btnUnlockClose) {
  btnUnlockClose.addEventListener('click', () => {
    if (unlockDialog && unlockDialog.open) unlockDialog.close();
  });
}

if (btnUnlockOk) {
  btnUnlockOk.addEventListener('click', () => {
    if (unlockDialog && unlockDialog.open) unlockDialog.close();
  });
}

if (btnUnlockSecondary) {
  btnUnlockSecondary.addEventListener('click', () => {
    if (typeof secondaryActionHandler === 'function') {
      secondaryActionHandler();
    }
  });
}

if (unlockDialog) {
  unlockDialog.addEventListener('close', () => {
    const finished = activeModal;
    activeModal = null;
    secondaryActionHandler = null;
    if (finished && typeof finished.onClose === 'function') {
      finished.onClose();
    }
    if (modalQueue.length > 0) {
      scheduleNextModal(MODAL_CHAIN_GAP_MS);
    }
  });
}

btnSound.addEventListener('click', () => {
  const nextMuted = !audio.isMuted();
  audio.setMuted(nextMuted);
  btnSound.classList.toggle('is-muted', nextMuted);
  btnSound.setAttribute('aria-pressed', String(nextMuted));
});

btnRecenter.addEventListener('click', () => {
  if (typeof renderer.centerOn === 'function') {
    renderer.centerOn(0, 0);
  }
});

for (const tabBtn of menuTabs) {
  tabBtn.addEventListener('click', () => {
    const target = tabBtn.dataset.tab;
    if (target) {
      switchMenuTab(target);
      updateMenuContent(game.getState());
    }
  });
}

function openHelpDialog() {
  if (menuDialog.open) {
    menuDialog.close();
  }
  if (helpDialog && !helpDialog.open) {
    helpDialog.showModal();
  }
}

if (btnHelp) {
  btnHelp.addEventListener('click', () => openHelpDialog());
}

if (btnMenuHelp) {
  btnMenuHelp.addEventListener('click', () => openHelpDialog());
}

if (btnHelpClose) {
  btnHelpClose.addEventListener('click', () => helpDialog.close());
}

if (btnHelpDone) {
  btnHelpDone.addEventListener('click', () => helpDialog.close());
}

if (btnReplayTutorial) {
  btnReplayTutorial.addEventListener('click', () => {
    setTutorialDoneSafe(false);
    if (helpDialog && helpDialog.open) {
      helpDialog.close();
    }
    if (selectedSpot !== null) {
      selectedSpot = null;
      renderer.setPreview(null);
      updatePreview(game.getState());
    }
    startTutorial();
  });
}

if (btnResetTips) {
  btnResetTips.addEventListener('click', () => {
    sessionSeenTips.clear();
    toastedQuestIds.clear();
    if (typeof game.resetTips === 'function') {
      game.resetTips();
    }
    game.save();
    updateHud(game.getState());
    if (helpDialog && helpDialog.open) {
      helpDialog.close();
    }
    showToast('Rule discovery tips reset!', 'level', 'compass');
  });
}

if (menuDialog) {
  menuDialog.addEventListener('close', () => {
    if (modalQueue.length > 0) {
      scheduleNextModal(220);
    }
  });
}

if (helpDialog) {
  helpDialog.addEventListener('close', () => {
    if (modalQueue.length > 0) {
      scheduleNextModal(220);
    }
  });
}

btnMenu.addEventListener('click', () => {
  switchMenuTab(activeMenuTab);
  updateHud(game.getState());
  if (!menuDialog.open) {
    menuDialog.showModal();
  }
});

btnMenuClose.addEventListener('click', () => menuDialog.close());
btnResume.addEventListener('click', () => menuDialog.close());

if (btnRestartMode) {
  btnRestartMode.addEventListener('click', () => {
    const mode = game.getState().mode || 'classic';
    menuDialog.close();
    startNewWorld(mode);
  });
}

if (btnSavePostcardMenu) {
  btnSavePostcardMenu.addEventListener('click', () => {
    handleSavePostcard();
  });
}

if (btnGoAgain) {
  btnGoAgain.addEventListener('click', () => {
    const mode = game.getState().mode || 'classic';
    gameoverDialog.close();
    startNewWorld(mode);
  });
}

if (btnSavePostcardOver) {
  btnSavePostcardOver.addEventListener('click', () => {
    handleSavePostcard();
  });
}

if (btnGoDaily) {
  btnGoDaily.addEventListener('click', () => {
    gameoverDialog.close();
    startNewWorld('daily');
  });
}

if (btnGoCreative) {
  btnGoCreative.addEventListener('click', () => {
    gameoverDialog.close();
    switchToCreative();
  });
}

// Fallback light-dismiss for browsers without native <dialog closedby="any">
if (!('closedBy' in HTMLDialogElement.prototype)) {
  const isOutsideDialog = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = isOutsideDialog(e, dialog);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && isOutsideDialog(e, dialog)) {
        dialog.close();
      }
    });
  }
}

window.addEventListener('keydown', (e) => {
  if (
    menuDialog.open ||
    gameoverDialog.open ||
    (helpDialog && helpDialog.open) ||
    (unlockDialog && unlockDialog.open)
  ) {
    return;
  }
  if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;

  if (e.key === '?' || e.key === 'h' || e.key === 'H') {
    e.preventDefault();
    openHelpDialog();
  } else if (e.key === 'r' || e.key === 'R' || e.code === 'Space') {
    e.preventDefault();
    rotateTile(1, true);
  } else if (e.key === 'Enter') {
    if (selectedSpot) {
      e.preventDefault();
      commitPlacement();
    }
  } else if (e.key === 'Escape') {
    if (selectedSpot) {
      e.preventDefault();
      pickUpPreviewTile();
    }
  } else if (e.key === 'c' || e.key === 'C') {
    if (typeof renderer.centerOn === 'function') {
      renderer.centerOn(0, 0);
    }
  }
});

let viewportResizeRaf = null;
function scheduleViewportResize() {
  renderer.resize();
  syncPedestalState(game.getState());
  if (viewportResizeRaf !== null) {
    window.cancelAnimationFrame(viewportResizeRaf);
  }
  viewportResizeRaf = window.requestAnimationFrame(() => {
    viewportResizeRaf = null;
    renderer.resize();
    syncPedestalState(game.getState());
  });
}

window.addEventListener('resize', scheduleViewportResize);
window.addEventListener('orientationchange', scheduleViewportResize);

/* ============================================================================
   Boot Renderer & Initial UI
   ============================================================================ */

hydrateSprites();
const initialState = game.getState();
applyTheme(initialState.activeTheme || 'spring');
renderer.resize();
if (typeof renderer.centerOn === 'function') {
  renderer.centerOn(0, 0);
}
updateHud(initialState);
if (!initialState.gameOver && !initialState.tutorialDone) {
  startTutorial();
} else {
  syncTutorialUI(initialState);
}
if (!initialState.gameOver) {
  showWorldArrivalBanner(initialState);
}
checkDiscoveryTips(initialState);
renderer.startLoop(() => game.getState());

// Register offline-first PWA Service Worker only on HTTPS or localhost
if (
  'serviceWorker' in navigator &&
  (window.location.protocol === 'https:' ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1')
) {
  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloadingForSw = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController && !reloadingForSw) {
      reloadingForSw = true;
      window.location.reload();
    }
  });

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js')
      .then((reg) => {
        if (reg && typeof reg.update === 'function') {
          reg.update().catch(() => {
            // Silently ignore offline update check failures
          });
        }
      })
      .catch(() => {
        // Silently ignore registration failures in restricted or standalone contexts
      });
  });
}
