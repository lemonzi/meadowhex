/**
 * Cozy pastel storybook Canvas 2D renderer for Dorfromantik.
 * Crisp devicePixelRatio scaling, 2.5D wooden hex tiles, procedural illustrated
 * terrains, smooth camera, interactive ghost preview, quest badges, and juice.
 */

import {
  HEX_DIRS,
  axialToPixel,
  pixelToAxial,
  getEffectiveEdges,
  parseHexKey
} from './hex.js';
import { drawSprite } from './sprites.js';

export const HEX_SIZE = 54;

const MIN_ZOOM = 0.38;
const MAX_ZOOM = 2.4;
const TWO_PI = Math.PI * 2;
const SQRT3 = Math.sqrt(3);

// Precomputed pointy-top unit hex vertices (vertex i at i*60° - 30°).
// Edge d connects UNIT_VERTS[d] -> UNIT_VERTS[(d + 1) % 6], facing angle d*60° (E, SE, SW, W, NW, NE).
const UNIT_VERTS = Array.from({ length: 6 }, (_, i) => {
  const angle = (i * Math.PI) / 3 - Math.PI / 6;
  return { x: Math.cos(angle), y: Math.sin(angle) };
});

const UNIT_EDGE_MIDS = Array.from({ length: 6 }, (_, d) => {
  const a = UNIT_VERTS[d];
  const b = UNIT_VERTS[(d + 1) % 6];
  return { x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5 };
});

export const THEMES = {
  spring: {
    id: 'spring',
    bgStops: ['#f4eedf', '#efe8d8', '#e2d9c3'],
    cloudRgb: '116, 104, 82',
    terrainBase: {
      meadow: '#a0cf74',
      forest: '#588750',
      village: '#b7bcc6',
      field: '#e6b63c',
      river: '#98c47a',
      rail: '#9ec47c'
    },
    terrainAccent: {
      meadow: '#84b55c',
      forest: '#38683a',
      village: '#c83e32',
      field: '#d69824',
      river: '#3f96ba',
      rail: '#626b78'
    },
    meadowPatch: 'rgba(208, 236, 152, 0.46)',
    meadowShadow: 'rgba(92, 138, 62, 0.16)',
    meadowTuft: 'rgba(90, 134, 58, 0.56)',
    forestFloor: 'rgba(42, 74, 42, 0.24)',
    forestMoss: 'rgba(130, 174, 96, 0.34)',
    wildflowers: ['#fffdf4', '#f7cf48', '#f29cb0', '#b8a2e6', '#ffffff'],
    villageGround: {
      cobbleA: 'rgba(128, 136, 152, 0.48)',
      cobbleB: 'rgba(232, 236, 244, 0.52)',
      mortar: 'rgba(94, 102, 118, 0.34)',
      lane: 'rgba(148, 154, 168, 0.72)',
      curb: 'rgba(102, 110, 126, 0.72)',
      curbHi: 'rgba(240, 244, 250, 0.68)'
    },
    pine: { darkA: '#2f5e38', darkB: '#386a40', midA: '#437947', midB: '#4f884f', hi: '#78b064', trunk: '#6b4d37', snowCap: false },
    roundTree: { bodyA: '#4d8244', bodyB: '#5f944e', hi: '#8cc06a', trunk: '#70523b', birchTrunk: '#f2efe8' },
    cottage: {
      wall: '#fcfaf5',
      shade: '#dfe3ea',
      timber: '#5a504a',
      window: '#ffd45e',
      windowGlow: false,
      door: '#6c4936',
      chimney: '#8f5246',
      roofs: ['#c83e32', '#3f5d84', '#d8553b', '#4d6f96'],
      roofOutline: '#4a2420',
      snowRoof: false
    },
    field: {
      bandA: 'rgba(252, 218, 108, 0.36)',
      bandB: 'rgba(196, 134, 24, 0.26)',
      furrowDark: 'rgba(168, 112, 18, 0.56)',
      furrowLight: 'rgba(255, 242, 168, 0.55)',
      stalk: 'rgba(255, 232, 122, 0.72)',
      hay: '#d49a2c',
      hayHi: '#f4ce64',
      barn: '#b83c2e',
      barnTrim: '#fbf5ea',
      windmillCap: '#b84634'
    },
    river: {
      bank: '#c8be9d',
      bankDark: '#a89f80',
      water: '#3f96ba',
      deep: '#2e789c',
      inner: '#6ec4dc',
      pondHi: '#86d4e8',
      shimmer: 'rgba(235, 252, 255, 0.68)',
      lily: '#549654',
      lilyBloom: '#f9b8ca'
    },
    bevel: { base: '#b09b7c', light: '#cbb99a', dark: '#917d60', grain: 'rgba(84, 64, 42, 0.16)', stroke: 'rgba(78, 62, 42, 0.3)' },
    particles: ['#f4ebd4', '#e6b63c', '#98c47a', '#c83e32']
  },
  autumn: {
    id: 'autumn',
    bgStops: ['#f4e5cf', '#ebd5b8', '#d9bc97'],
    cloudRgb: '128, 92, 62',
    terrainBase: {
      meadow: '#bfb064',
      forest: '#875c3c',
      village: '#b3b0b8',
      field: '#db9024',
      river: '#b4a168',
      rail: '#b29e68'
    },
    terrainAccent: {
      meadow: '#a68c44',
      forest: '#b84a2c',
      village: '#a63228',
      field: '#be7012',
      river: '#3f7692',
      rail: '#62626c'
    },
    meadowPatch: 'rgba(232, 204, 126, 0.42)',
    meadowShadow: 'rgba(136, 108, 46, 0.18)',
    meadowTuft: 'rgba(138, 104, 46, 0.54)',
    forestFloor: 'rgba(86, 46, 26, 0.26)',
    forestMoss: 'rgba(182, 118, 56, 0.3)',
    wildflowers: ['#fff4d8', '#ee8e3e', '#d65238', '#f5c84c', '#c86448'],
    villageGround: {
      cobbleA: 'rgba(124, 122, 136, 0.48)',
      cobbleB: 'rgba(228, 226, 236, 0.5)',
      mortar: 'rgba(88, 86, 102, 0.36)',
      lane: 'rgba(144, 140, 152, 0.74)',
      curb: 'rgba(98, 94, 110, 0.72)',
      curbHi: 'rgba(238, 236, 244, 0.64)'
    },
    pine: { darkA: '#853526', darkB: '#9e4424', midA: '#c4542c', midB: '#db7824', hi: '#f4b43e', trunk: '#5c3c26', snowCap: false },
    roundTree: { bodyA: '#c4462c', bodyB: '#dc8024', hi: '#f7c248', trunk: '#63412b', birchTrunk: '#efe8de' },
    cottage: {
      wall: '#f8f4ee',
      shade: '#dad6de',
      timber: '#564744',
      window: '#ffd058',
      windowGlow: false,
      door: '#613c28',
      chimney: '#844638',
      roofs: ['#a63228', '#445878', '#c0442a', '#556988'],
      roofOutline: '#461e1a',
      snowRoof: false
    },
    field: {
      bandA: 'rgba(246, 184, 72, 0.38)',
      bandB: 'rgba(176, 98, 16, 0.28)',
      furrowDark: 'rgba(144, 78, 14, 0.56)',
      furrowLight: 'rgba(255, 218, 126, 0.52)',
      stalk: 'rgba(255, 208, 96, 0.7)',
      hay: '#c48224',
      hayHi: '#ebb84e',
      barn: '#9e2e24',
      barnTrim: '#f7efe2',
      windmillCap: '#963c28'
    },
    river: {
      bank: '#c8b694',
      bankDark: '#a29070',
      water: '#3f7692',
      deep: '#2c5a74',
      inner: '#68a0bc',
      pondHi: '#82b6d0',
      shimmer: 'rgba(228, 244, 252, 0.64)',
      lily: '#6b8648',
      lilyBloom: '#f6c496'
    },
    bevel: { base: '#a48664', light: '#bf9f7c', dark: '#846848', grain: 'rgba(78, 52, 30, 0.18)', stroke: 'rgba(80, 54, 32, 0.32)' },
    particles: ['#f5dfb8', '#e89b48', '#c85a32', '#f4c553']
  },
  winter: {
    id: 'winter',
    bgStops: ['#f2f6fa', '#e6eef5', '#d2dfeb'],
    cloudRgb: '110, 132, 158',
    terrainBase: {
      meadow: '#dce8f0',
      forest: '#9cb8c6',
      village: '#aeb8c8',
      field: '#dfd096',
      river: '#cfe0ec',
      rail: '#cddce8'
    },
    terrainAccent: {
      meadow: '#96b4c8',
      forest: '#2f6058',
      village: '#a8283c',
      field: '#c2aa5e',
      river: '#3b84b0',
      rail: '#5b6878'
    },
    meadowPatch: 'rgba(255, 255, 255, 0.62)',
    meadowShadow: 'rgba(132, 160, 184, 0.2)',
    meadowTuft: 'rgba(128, 158, 180, 0.5)',
    forestFloor: 'rgba(68, 102, 114, 0.24)',
    forestMoss: 'rgba(228, 242, 250, 0.42)',
    wildflowers: ['#ffffff', '#d4ecfa', '#b7dcf2', '#f7e6c4', '#e8f4fc'],
    villageGround: {
      cobbleA: 'rgba(116, 130, 152, 0.5)',
      cobbleB: 'rgba(232, 240, 250, 0.54)',
      mortar: 'rgba(84, 98, 120, 0.36)',
      lane: 'rgba(136, 148, 170, 0.74)',
      curb: 'rgba(92, 106, 128, 0.72)',
      curbHi: 'rgba(244, 250, 255, 0.72)'
    },
    pine: { darkA: '#28524c', darkB: '#326058', midA: '#40766c', midB: '#4c847a', hi: '#f0f8fd', trunk: '#59463c', snowCap: true },
    roundTree: { bodyA: '#547c80', bodyB: '#6a9498', hi: '#f2f9fd', trunk: '#604c42', birchTrunk: '#f4f7fa' },
    cottage: {
      wall: '#fbf9f6',
      shade: '#d6dee8',
      timber: '#565258',
      window: '#ffd86e',
      windowGlow: true,
      door: '#5a3c34',
      chimney: '#784448',
      roofs: ['#a8283c', '#3c587a', '#be384c', '#4c6d92'],
      roofOutline: '#461620',
      snowRoof: true
    },
    field: {
      bandA: 'rgba(248, 238, 194, 0.44)',
      bandB: 'rgba(192, 168, 98, 0.28)',
      furrowDark: 'rgba(154, 134, 72, 0.5)',
      furrowLight: 'rgba(255, 252, 236, 0.62)',
      stalk: 'rgba(250, 240, 190, 0.72)',
      hay: '#c4b072',
      hayHi: '#eae0b2',
      barn: '#9c2c3c',
      barnTrim: '#faf8f4',
      windmillCap: '#8e2e3e'
    },
    river: {
      bank: '#dde9f2',
      bankDark: '#b6cad8',
      water: '#3b84b0',
      deep: '#28668e',
      inner: '#74bce0',
      pondHi: '#9ad4ee',
      shimmer: 'rgba(242, 252, 255, 0.78)',
      lily: '#5a8a80',
      lilyBloom: '#eef8ff'
    },
    bevel: { base: '#a4b3c2', light: '#c2d0de', dark: '#8494a4', grain: 'rgba(58, 76, 94, 0.16)', stroke: 'rgba(62, 80, 98, 0.3)' },
    particles: ['#ffffff', '#d6ecfa', '#a8d1ea', '#ffd878']
  },
  blossom: {
    id: 'blossom',
    bgStops: ['#fbf2f0', '#f5e6e6', '#e8d4d8'],
    cloudRgb: '146, 110, 124',
    terrainBase: {
      meadow: '#a8d490',
      forest: '#6e9d72',
      village: '#c4c0ce',
      field: '#ecc24a',
      river: '#a2cc98',
      rail: '#a8cc96'
    },
    terrainAccent: {
      meadow: '#86b672',
      forest: '#e282a6',
      village: '#465888',
      field: '#d49c24',
      river: '#3daab2',
      rail: '#666478'
    },
    meadowPatch: 'rgba(248, 224, 234, 0.46)',
    meadowShadow: 'rgba(98, 144, 88, 0.16)',
    meadowTuft: 'rgba(102, 148, 90, 0.52)',
    forestFloor: 'rgba(58, 94, 68, 0.24)',
    forestMoss: 'rgba(248, 206, 222, 0.34)',
    wildflowers: ['#ffd4e4', '#ffb4ce', '#fffaf0', '#f8dc72', '#f09ebc'],
    villageGround: {
      cobbleA: 'rgba(136, 134, 154, 0.46)',
      cobbleB: 'rgba(240, 238, 248, 0.54)',
      mortar: 'rgba(100, 98, 118, 0.34)',
      lane: 'rgba(156, 152, 170, 0.72)',
      curb: 'rgba(110, 108, 128, 0.68)',
      curbHi: 'rgba(248, 246, 254, 0.68)'
    },
    pine: { darkA: '#427e62', darkB: '#4e8e6e', midA: '#5fa480', midB: '#f094b4', hi: '#ffd4e4', trunk: '#6b5048', snowCap: false },
    roundTree: { bodyA: '#ee94b4', bodyB: '#f5aec8', hi: '#ffe4ef', trunk: '#6c524a', birchTrunk: '#faf5f4' },
    cottage: {
      wall: '#fffaf8',
      shade: '#e2dce8',
      timber: '#5c5464',
      window: '#ffe078',
      windowGlow: false,
      door: '#5c4856',
      chimney: '#685b70',
      roofs: ['#c4445e', '#465888', '#d65c74', '#586ca0'],
      roofOutline: '#32304c',
      snowRoof: false
    },
    field: {
      bandA: 'rgba(255, 226, 122, 0.4)',
      bandB: 'rgba(212, 150, 32, 0.26)',
      furrowDark: 'rgba(176, 120, 22, 0.52)',
      furrowLight: 'rgba(255, 246, 184, 0.54)',
      stalk: 'rgba(255, 236, 136, 0.72)',
      hay: '#daa638',
      hayHi: '#f8d672',
      barn: '#c24658',
      barnTrim: '#fffaf6',
      windmillCap: '#54648c'
    },
    river: {
      bank: '#dfd2bc',
      bankDark: '#beae98',
      water: '#3daab2',
      deep: '#2a8892',
      inner: '#76d4d6',
      pondHi: '#96e4e4',
      shimmer: 'rgba(234, 255, 254, 0.72)',
      lily: '#569c6e',
      lilyBloom: '#ffc8dc'
    },
    bevel: { base: '#b6a2a2', light: '#cebabc', dark: '#988486', grain: 'rgba(84, 64, 72, 0.16)', stroke: 'rgba(88, 68, 76, 0.28)' },
    particles: ['#ffd6e4', '#ffb8d0', '#fff8ee', '#8fd6a8']
  },
  twilight: {
    id: 'twilight',
    bgStops: ['#e9e1ee', '#d9cee3', '#c0b3d0'],
    cloudRgb: '82, 70, 108',
    terrainBase: {
      meadow: '#749c7c',
      forest: '#3d6360',
      village: '#7e8296',
      field: '#ca9436',
      river: '#6f8e82',
      rail: '#748a82'
    },
    terrainAccent: {
      meadow: '#5c8266',
      forest: '#265056',
      village: '#9a3b58',
      field: '#b0781e',
      river: '#4c6696',
      rail: '#5a5e72'
    },
    meadowPatch: 'rgba(174, 198, 174, 0.36)',
    meadowShadow: 'rgba(48, 74, 62, 0.2)',
    meadowTuft: 'rgba(64, 102, 86, 0.56)',
    forestFloor: 'rgba(26, 50, 54, 0.3)',
    forestMoss: 'rgba(104, 152, 138, 0.28)',
    wildflowers: ['#ffe89e', '#d9c4f2', '#f7c59f', '#b4e0e8', '#fff5d6'],
    villageGround: {
      cobbleA: 'rgba(86, 92, 114, 0.54)',
      cobbleB: 'rgba(188, 194, 214, 0.42)',
      mortar: 'rgba(58, 62, 82, 0.42)',
      lane: 'rgba(104, 110, 132, 0.76)',
      curb: 'rgba(64, 68, 90, 0.74)',
      curbHi: 'rgba(202, 208, 226, 0.52)'
    },
    pine: { darkA: '#1f464c', darkB: '#28545a', midA: '#32666c', midB: '#3e747a', hi: '#6ca6a8', trunk: '#4a3e3a', snowCap: false },
    roundTree: { bodyA: '#366468', bodyB: '#467876', hi: '#7cb2ad', trunk: '#4e403c', birchTrunk: '#dcd8e2' },
    cottage: {
      wall: '#eeebf2',
      shade: '#c6c2d2',
      timber: '#4a4658',
      window: '#ffd659',
      windowGlow: true,
      door: '#483a48',
      chimney: '#644658',
      roofs: ['#9a3b58', '#425884', '#b44d68', '#526b9c'],
      roofOutline: '#321c30',
      snowRoof: false
    },
    field: {
      bandA: 'rgba(236, 184, 82, 0.36)',
      bandB: 'rgba(164, 102, 22, 0.28)',
      furrowDark: 'rgba(132, 78, 18, 0.54)',
      furrowLight: 'rgba(250, 214, 126, 0.46)',
      stalk: 'rgba(246, 206, 106, 0.66)',
      hay: '#be8830',
      hayHi: '#e4b456',
      barn: '#8e3848',
      barnTrim: '#ece6ec',
      windmillCap: '#7c4868'
    },
    river: {
      bank: '#b4aeb8',
      bankDark: '#8e8896',
      water: '#4c6696',
      deep: '#364d78',
      inner: '#7e98c8',
      pondHi: '#9cb2dc',
      shimmer: 'rgba(224, 234, 255, 0.7)',
      lily: '#3f746c',
      lilyBloom: '#f6d2e4'
    },
    bevel: { base: '#8a7e96', light: '#a69ab2', dark: '#6e627a', grain: 'rgba(46, 38, 62, 0.18)', stroke: 'rgba(50, 42, 66, 0.34)' },
    particles: ['#ffe38a', '#d9c4f2', '#9ab4e0', '#f7c59f']
  }
};

function getThemePalette(themeId) {
  return THEMES[themeId] || THEMES.spring;
}

// Deterministic fast PRNG (Mulberry32)
function mulberry32(seed) {
  let a = (seed >>> 0) || 1;
  return function rand() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(seed, salt) {
  let h = ((seed | 0) ^ Math.imul((salt | 0) + 1, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function wrap01(x) {
  return ((x % 1) + 1) % 1;
}

const LANDMARK_META = {
  windmill: { sprite: 'windmill', label: 'COZY WINDMILL' },
  ancient_oak: { sprite: 'ancient_oak', label: 'ANCIENT OAK' },
  watermill: { sprite: 'watermill', label: 'WATERMILL' },
  station: { sprite: 'station', label: 'TRAIN STATION' },
  tower: { sprite: 'tower', label: 'LOOKOUT TOWER' },
  castle: { sprite: 'castle', label: 'CASTLE KEEP' }
};

function easeOutBack(t) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function traceHexPath(ctx, cx, cy, size) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const x = cx + UNIT_VERTS[i].x * size;
    const y = cy + UNIT_VERTS[i].y * size;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

// ============================================================================
// Cached 96x96 Subtle Paper / Watercolor Grain Pattern
// ============================================================================

let paperGrainCanvas = null;
const paperGrainPatternCache = new WeakMap();

function getPaperGrainCanvas() {
  if (paperGrainCanvas) return paperGrainCanvas;
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
    return null;
  }
  const sz = 96;
  const c = document.createElement('canvas');
  c.width = sz;
  c.height = sz;
  const gctx = c.getContext('2d');
  if (!gctx) return null;

  const img = gctx.createImageData(sz, sz);
  const data = img.data;
  const rand = mulberry32(42197);
  for (let i = 0; i < data.length; i += 4) {
    const v = rand();
    const light = v > 0.5;
    const strength = Math.abs(v - 0.5) * 2;
    data[i] = light ? 252 : 34;
    data[i + 1] = light ? 246 : 30;
    data[i + 2] = light ? 232 : 28;
    data[i + 3] = Math.floor(strength * 195);
  }
  gctx.putImageData(img, 0, 0);

  // Delicate cold-press watercolor paper fibers
  gctx.strokeStyle = 'rgba(255, 250, 238, 0.34)';
  gctx.lineWidth = 1;
  for (let i = 0; i < 26; i++) {
    const x = rand() * sz;
    const y = rand() * sz;
    const len = 5 + rand() * 14;
    gctx.beginPath();
    gctx.moveTo(x, y);
    gctx.lineTo(x + len, y + (rand() - 0.5) * 3.5);
    gctx.stroke();
  }

  paperGrainCanvas = c;
  return paperGrainCanvas;
}

function getPaperGrainPattern(ctx) {
  if (!ctx || typeof ctx.createPattern !== 'function') return null;
  if (paperGrainPatternCache.has(ctx)) return paperGrainPatternCache.get(ctx);
  const c = getPaperGrainCanvas();
  if (!c) return null;
  const pattern = ctx.createPattern(c, 'repeat');
  paperGrainPatternCache.set(ctx, pattern);
  return pattern;
}

// ============================================================================
// Organic Curved Hex Wedge Paths & Biome Seam Blending
// ============================================================================

function computeSpokeCurves(cx, cy, size, edges, rotation, seed) {
  const cps = new Array(6);
  for (let i = 0; i < 6; i++) {
    const v = UNIT_VERTS[i];
    const prevT = edges[(i + 5) % 6] || 'meadow';
    const nextT = edges[i] || 'meadow';
    const mx = cx + v.x * size * 0.52;
    const my = cy + v.y * size * 0.52;
    if (prevT === nextT) {
      cps[i] = { x: mx, y: my, curved: false };
    } else {
      const origSpoke = ((i - rotation) % 6 + 6) % 6;
      const r = mulberry32(hashSeed(seed, origSpoke * 31 + 107))();
      // Subtle perpendicular wave so radial biome seams feel hand-painted & organic
      const offset = (r - 0.5) * size * 0.22;
      const nx = -v.y;
      const ny = v.x;
      cps[i] = {
        x: mx + nx * offset,
        y: my + ny * offset,
        curved: true
      };
    }
  }
  return cps;
}

function traceWedgePath(ctx, cx, cy, size, d, spokeCps = null) {
  const v0 = UNIT_VERTS[d];
  const v1 = UNIT_VERTS[(d + 1) % 6];
  // Slight angular expansion (1.035x) prevents subpixel seams between adjacent wedges
  const x0 = cx + v0.x * size * 1.035;
  const y0 = cy + v0.y * size * 1.035;
  const x1 = cx + v1.x * size * 1.035;
  const y1 = cy + v1.y * size * 1.035;
  const cp0 = spokeCps ? spokeCps[d] : null;
  const cp1 = spokeCps ? spokeCps[(d + 1) % 6] : null;

  ctx.beginPath();
  ctx.moveTo(cx, cy);
  if (cp0 && cp0.curved) {
    ctx.quadraticCurveTo(cp0.x, cp0.y, x0, y0);
  } else {
    ctx.lineTo(x0, y0);
  }
  ctx.lineTo(x1, y1);
  if (cp1 && cp1.curved) {
    ctx.quadraticCurveTo(cp1.x, cp1.y, cx, cy);
  } else {
    ctx.lineTo(cx, cy);
  }
  ctx.closePath();
}

function drawBiomeSeamProps(ctx, cx, cy, size, edges, spokeCps, rotation, seed, theme) {
  if (!Array.isArray(edges) || !spokeCps) return;
  const vg = theme.villageGround || THEMES.spring.villageGround;
  const p0 = { x: cx, y: cy };

  for (let i = 0; i < 6; i++) {
    const a = edges[(i + 5) % 6] || 'meadow';
    const b = edges[i] || 'meadow';
    if (a === b) continue;
    // Skip seams touching river/rail since those render on top across the hex
    if (a === 'river' || b === 'river' || a === 'rail' || b === 'rail') continue;

    const v = UNIT_VERTS[i];
    const p2 = { x: cx + v.x * size * 0.99, y: cy + v.y * size * 0.99 };
    const cp = spokeCps[i];
    const origSpoke = ((i - rotation) % 6 + 6) % 6;
    const rand = mulberry32(hashSeed(seed, origSpoke * 43 + 211));

    const hasVillage = a === 'village' || b === 'village';
    const hasField = a === 'field' || b === 'field';
    const hasForest = a === 'forest' || b === 'forest';

    if (hasVillage) {
      // Crisp low stone courtyard wall / slate curb along village edge
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = vg.curb;
      ctx.lineWidth = Math.max(2.0, size * 0.056);
      ctx.beginPath();
      const sStart = sampleQuadBezier(p0, cp, p2, 0.24);
      const sMid = sampleQuadBezier(p0, cp, p2, 0.62);
      const sEnd = sampleQuadBezier(p0, cp, p2, 0.98);
      ctx.moveTo(sStart.x, sStart.y);
      ctx.quadraticCurveTo(sMid.x, sMid.y, sEnd.x, sEnd.y);
      ctx.stroke();

      // Sunlit stone capstones
      ctx.strokeStyle = vg.curbHi;
      ctx.lineWidth = Math.max(1.0, size * 0.024);
      ctx.setLineDash([Math.max(2, size * 0.07), Math.max(1.6, size * 0.055)]);
      ctx.beginPath();
      ctx.moveTo(sStart.x, sStart.y - 0.7);
      ctx.quadraticCurveTo(sMid.x, sMid.y - 0.7, sEnd.x, sEnd.y - 0.7);
      ctx.stroke();
      ctx.setLineDash([]);

      // Tiny garden shrub dot straddling the wall
      if (rand() < 0.65) {
        const bp = sampleQuadBezier(p0, cp, p2, 0.45 + rand() * 0.3);
        ctx.fillStyle = theme.roundTree.bodyA;
        ctx.beginPath();
        ctx.arc(bp.x, bp.y, Math.max(0.5, size * 0.044), 0, TWO_PI);
        ctx.fill();
        ctx.fillStyle = theme.roundTree.hi;
        ctx.beginPath();
        ctx.arc(bp.x - size * 0.012, bp.y - size * 0.012, Math.max(0.5, size * 0.02), 0, TWO_PI);
        ctx.fill();
      }
      ctx.restore();
    } else if (hasField) {
      // Rustic wooden split-rail fence separating golden wheat from meadow/forest
      ctx.save();
      ctx.lineCap = 'round';
      const pts = [];
      for (let k = 0; k <= 3; k++) {
        pts.push(sampleQuadBezier(p0, cp, p2, 0.28 + k * 0.21));
      }
      // Shadow under fence
      ctx.strokeStyle = 'rgba(72, 52, 26, 0.22)';
      ctx.lineWidth = Math.max(1.4, size * 0.032);
      ctx.beginPath();
      ctx.moveTo(pts[0].x + 1, pts[0].y + 1.5);
      for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k].x + 1, pts[k].y + 1.5);
      ctx.stroke();

      // Two wooden rails
      ctx.strokeStyle = '#7e5836';
      ctx.lineWidth = Math.max(1.1, size * 0.022);
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y - size * 0.028);
      for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k].x, pts[k].y - size * 0.028);
      ctx.stroke();

      ctx.strokeStyle = '#9c7148';
      ctx.lineWidth = Math.max(0.9, size * 0.018);
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y - size * 0.055);
      for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k].x, pts[k].y - size * 0.055);
      ctx.stroke();

      // Vertical fence posts
      ctx.strokeStyle = '#624126';
      ctx.lineWidth = Math.max(1.3, size * 0.026);
      for (let k = 0; k < pts.length; k++) {
        ctx.beginPath();
        ctx.moveTo(pts[k].x, pts[k].y + size * 0.01);
        ctx.lineTo(pts[k].x, pts[k].y - size * 0.075);
        ctx.stroke();
      }
      ctx.restore();
    } else if (hasForest) {
      // Soft woodland shrubs, mossy pebbles & wildflower tufts along forest/meadow seam
      ctx.save();
      const shrubCount = 2 + Math.floor(rand() * 2);
      for (let k = 0; k < shrubCount; k++) {
        const sp = sampleQuadBezier(p0, cp, p2, 0.3 + k * 0.24 + (rand() - 0.5) * 0.08);
        const rad = Math.max(0.5, size * (0.042 + rand() * 0.024));
        ctx.fillStyle = 'rgba(34, 52, 34, 0.18)';
        ctx.beginPath();
        ctx.ellipse(sp.x + rad * 0.3, sp.y + rad * 0.35, Math.max(0.5, rad * 1.05), Math.max(0.5, rad * 0.55), 0, 0, TWO_PI);
        ctx.fill();

        ctx.fillStyle = k % 2 === 0 ? theme.roundTree.bodyA : theme.pine.midA;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, rad, 0, TWO_PI);
        ctx.fill();
        ctx.fillStyle = theme.roundTree.hi;
        ctx.beginPath();
        ctx.arc(sp.x - rad * 0.28, sp.y - rad * 0.25, Math.max(0.5, rad * 0.45), 0, TWO_PI);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}

function getBoardEntries(board) {
  if (!board) return [];
  if (board instanceof Map) return Array.from(board.entries());
  return Object.entries(board);
}

function getBoardTile(board, q, r) {
  if (!board) return null;
  const key = `${q},${r}`;
  if (board instanceof Map) return board.get(key) || null;
  return board[key] || null;
}

function getValidSpotCoords(validSpots) {
  if (!validSpots) return [];
  const list = [];
  const items = validSpots instanceof Set ? Array.from(validSpots) : validSpots;
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (typeof item === 'string') {
      list.push(parseHexKey(item));
    } else if (item && typeof item.q === 'number' && typeof item.r === 'number') {
      list.push(item);
    }
  }
  return list;
}

function sampleQuadBezier(p0, p1, p2, t) {
  const mt = 1 - t;
  const x = mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x;
  const y = mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y;
  const dx = 2 * mt * (p1.x - p0.x) + 2 * t * (p2.x - p1.x);
  const dy = 2 * mt * (p1.y - p0.y) + 2 * t * (p2.y - p1.y);
  return { x, y, dx, dy };
}

// ============================================================================
// Procedural Illustrated Terrain Drawing (Seeded Storybook Variants)
// ============================================================================

function drawMeadowDetails(ctx, cx, cy, size, d, rand, theme, spokeCps, now = 0) {
  const mid = UNIT_EDGE_MIDS[d];
  const v0 = UNIT_VERTS[d];
  const v1 = UNIT_VERTS[(d + 1) % 6];
  const variant = Math.floor(rand() * 4); // 0: wildflowers, 1: grazing sheep, 2: fieldstone & fence, 3: lone shade tree
  const props = [];

  // Soft dappled sunlight contour & rolling pasture shadow
  ctx.save();
  traceWedgePath(ctx, cx, cy, size, d, spokeCps);
  ctx.clip();

  const px = cx + mid.x * size * (0.48 + rand() * 0.16);
  const py = cy + mid.y * size * (0.48 + rand() * 0.16);
  ctx.fillStyle = theme.meadowPatch;
  ctx.beginPath();
  ctx.ellipse(px, py, Math.max(0.5, size * 0.28), Math.max(0.5, size * 0.18), rand() * Math.PI, 0, TWO_PI);
  ctx.fill();

  ctx.fillStyle = theme.meadowShadow || 'rgba(84, 128, 56, 0.15)';
  ctx.beginPath();
  ctx.ellipse(
    cx + mid.x * size * 0.72,
    cy + mid.y * size * 0.72,
    Math.max(0.5, size * 0.2),
    Math.max(0.5, size * 0.12),
    rand() * Math.PI,
    0,
    TWO_PI
  );
  ctx.fill();

  // Gentle grass tufts
  ctx.strokeStyle = theme.meadowTuft;
  ctx.lineWidth = Math.max(1, size * 0.022);
  ctx.lineCap = 'round';
  const tuftCount = 3 + Math.floor(rand() * 2);
  for (let i = 0; i < tuftCount; i++) {
    const r = 0.34 + rand() * 0.48;
    const u = 0.18 + rand() * 0.64;
    const tx = cx + (v0.x * (1 - u) + v1.x * u) * size * r;
    const ty = cy + (v0.y * (1 - u) + v1.y * u) * size * r;
    const h = size * (0.055 + rand() * 0.025);
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(tx - h * 0.45, ty - h);
    ctx.moveTo(tx, ty);
    ctx.lineTo(tx + h * 0.45, ty - h * 0.88);
    ctx.stroke();
  }

  const palette = theme.wildflowers;

  if (variant === 0) {
    // Variant 0: Clustered wildflowers (daisies, buttercups, lavender)
    const clusterCount = 2 + Math.floor(rand() * 2);
    for (let c = 0; c < clusterCount; c++) {
      const cr = 0.36 + rand() * 0.44;
      const cu = 0.2 + rand() * 0.6;
      const fx0 = cx + (v0.x * (1 - cu) + v1.x * cu) * size * cr;
      const fy0 = cy + (v0.y * (1 - cu) + v1.y * cu) * size * cr;
      const col = palette[Math.floor(rand() * palette.length)];
      const dots = 3 + Math.floor(rand() * 3);
      for (let k = 0; k < dots; k++) {
        const fx = fx0 + (rand() - 0.5) * size * 0.14;
        const fy = fy0 + (rand() - 0.5) * size * 0.11;
        const rad = Math.max(1.1, size * (0.028 + rand() * 0.014));
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(fx, fy, rad, 0, TWO_PI);
        ctx.fill();
        if (col === '#fffdf4' || col === '#ffffff' || col === '#fffaf0') {
          ctx.fillStyle = '#f4c542';
          ctx.beginPath();
          ctx.arc(fx, fy, Math.max(0.5, rad * 0.46), 0, TWO_PI);
          ctx.fill();
        }
      }
    }
  } else if (variant === 1) {
    // Variant 1: Tiny grazing white sheep flock with gentle living graze bob
    const sheepCount = 2 + Math.floor(rand() * 3);
    const flockR = 0.46 + rand() * 0.2;
    const flockU = 0.34 + rand() * 0.32;
    const fx0 = cx + (v0.x * (1 - flockU) + v1.x * flockU) * size * flockR;
    const fy0 = cy + (v0.y * (1 - flockU) + v1.y * flockU) * size * flockR;
    const tNow = now || 0;
    for (let i = 0; i < sheepCount; i++) {
      const sx = fx0 + (rand() - 0.5) * size * 0.26;
      const syBase = fy0 + (rand() - 0.5) * size * 0.18;
      const dir = rand() > 0.5 ? 1 : -1;
      const sr = Math.max(1.8, size * (0.044 + rand() * 0.012));
      const phase = rand() * TWO_PI;
      const bodyBob = Math.sin(tNow * 0.0024 + phase) * sr * 0.11;
      const grazeDip = Math.max(0, Math.sin(tNow * 0.0017 + phase * 1.9)) * sr * 0.36;
      const sy = syBase + bodyBob;

      // Ground shadow
      ctx.fillStyle = 'rgba(42, 62, 34, 0.22)';
      ctx.beginPath();
      ctx.ellipse(sx + sr * 0.25, syBase + sr * 0.55, Math.max(0.5, sr * 1.15), Math.max(0.5, sr * 0.52), 0, 0, TWO_PI);
      ctx.fill();

      // Fluffy cream wool body (2 overlapping puffs)
      ctx.fillStyle = '#fcfaf2';
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, TWO_PI);
      ctx.arc(sx - dir * sr * 0.55, sy + sr * 0.06, Math.max(0.5, sr * 0.82), 0, TWO_PI);
      ctx.fill();

      // Subtle shaded underbelly
      ctx.fillStyle = 'rgba(196, 190, 174, 0.45)';
      ctx.beginPath();
      ctx.arc(sx - dir * sr * 0.2, sy + sr * 0.32, Math.max(0.5, sr * 0.58), 0, TWO_PI);
      ctx.fill();

      // Tiny dark sheep head gently nodding down to graze
      ctx.fillStyle = '#3b3736';
      ctx.beginPath();
      ctx.arc(
        sx + dir * (sr * 0.92 + grazeDip * 0.25),
        sy - sr * 0.08 + grazeDip,
        Math.max(0.6, sr * 0.48),
        0,
        TWO_PI
      );
      ctx.fill();
    }
  } else if (variant === 2) {
    // Variant 2: Mossy fieldstone & wooden pasture fence
    const r = 0.5 + rand() * 0.2;
    const u = 0.32 + rand() * 0.36;
    const bx = cx + (v0.x * (1 - u) + v1.x * u) * size * r;
    const by = cy + (v0.y * (1 - u) + v1.y * u) * size * r;
    const br = Math.max(1.5, size * 0.068);

    // Mossy fieldstone
    ctx.fillStyle = 'rgba(48, 56, 44, 0.22)';
    ctx.beginPath();
    ctx.ellipse(bx + br * 0.25, by + br * 0.45, Math.max(0.5, br * 1.15), Math.max(0.5, br * 0.55), 0, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = '#9aa1a8';
    ctx.beginPath();
    ctx.ellipse(bx, by, Math.max(0.5, br * 1.05), Math.max(0.5, br * 0.72), -0.15, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = '#c4cbd2';
    ctx.beginPath();
    ctx.ellipse(bx - br * 0.25, by - br * 0.2, Math.max(0.5, br * 0.52), Math.max(0.5, br * 0.32), -0.2, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = theme.roundTree.bodyA;
    ctx.beginPath();
    ctx.arc(bx + br * 0.38, by - br * 0.16, Math.max(0.5, br * 0.36), 0, TWO_PI);
    ctx.fill();

    // Short rustic pasture fence segment nearby
    const fx = bx - size * 0.14;
    const fy = by + size * 0.08;
    const fw = size * 0.22;
    ctx.strokeStyle = '#7e5938';
    ctx.lineWidth = Math.max(1.1, size * 0.024);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(fx, fy - size * 0.03);
    ctx.lineTo(fx + fw, fy - size * 0.06);
    ctx.moveTo(fx, fy - size * 0.065);
    ctx.lineTo(fx + fw, fy - size * 0.095);
    ctx.stroke();
    ctx.strokeStyle = '#624226';
    for (let p = 0; p < 3; p++) {
      const px2 = fx + (fw * p) / 2;
      const py2 = fy - size * (0.03 * p * 0.5);
      ctx.beginPath();
      ctx.moveTo(px2, py2);
      ctx.lineTo(px2, py2 - size * 0.085);
      ctx.stroke();
    }
  } else {
    // Variant 3: Lone picturesque shade tree with soft shadow & wildflowers
    const r = 0.52 + rand() * 0.16;
    const u = 0.35 + rand() * 0.3;
    const tx = cx + (v0.x * (1 - u) + v1.x * u) * size * r;
    const ty = cy + (v0.y * (1 - u) + v1.y * u) * size * r;
    props.push({
      type: 'roundTree',
      x: tx,
      y: ty,
      scale: 0.92 + rand() * 0.2,
      shade: 0.8
    });
    for (let i = 0; i < 3; i++) {
      const fx = tx + (rand() - 0.5) * size * 0.24;
      const fy = ty + size * 0.04 + (rand() - 0.5) * size * 0.12;
      ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
      ctx.beginPath();
      ctx.arc(fx, fy, Math.max(1, size * 0.026), 0, TWO_PI);
      ctx.fill();
    }
  }

  ctx.restore();
  return props;
}

function drawFieldDetails(ctx, cx, cy, size, d, rand, now, theme, spokeCps) {
  const v0 = UNIT_VERTS[d];
  const v1 = UNIT_VERTS[(d + 1) % 6];
  const mid = UNIT_EDGE_MIDS[d];
  const f = theme.field;
  const variant = Math.floor(rand() * 5); // 0: hay bales, 1: sunflowers, 2: red barn + fence, 3: scarecrow + pumpkins, 4: wheat sheaves
  const props = [];

  ctx.save();
  traceWedgePath(ctx, cx, cy, size, d, spokeCps);
  ctx.clip();

  // High-contrast alternating plowed golden furrow bands
  const angle = (d * Math.PI) / 3 + (rand() > 0.5 ? 0.38 : -0.38);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const spacing = Math.max(4.6, size * 0.115);
  const bend = size * 0.095;

  let bandIdx = 0;
  for (let offset = -size * 1.05; offset <= size * 1.05; offset += spacing) {
    const ox = cx + mid.x * size * 0.45 - sin * offset;
    const oy = cy + mid.y * size * 0.45 + cos * offset;
    const xA = ox - cos * size * 0.9;
    const yA = oy - sin * size * 0.9;
    const xB = ox + cos * size * 0.9;
    const yB = oy + sin * size * 0.9;
    const mx = ox - sin * bend;
    const my = oy + cos * bend;

    // Alternating sunlit / rich amber plowed strip
    ctx.strokeStyle = bandIdx % 2 === 0 ? f.bandA : f.bandB;
    ctx.lineWidth = spacing * 0.88;
    ctx.lineCap = 'butt';
    ctx.beginPath();
    ctx.moveTo(xA, yA);
    ctx.quadraticCurveTo(mx, my, xB, yB);
    ctx.stroke();

    // Crisp plowed furrow groove
    ctx.strokeStyle = f.furrowDark;
    ctx.lineWidth = Math.max(1.15, size * 0.026);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(xA, yA);
    ctx.quadraticCurveTo(mx, my, xB, yB);
    ctx.stroke();

    // Sunlit ridge crest
    ctx.strokeStyle = f.furrowLight;
    ctx.lineWidth = Math.max(0.8, size * 0.016);
    ctx.beginPath();
    ctx.moveTo(xA, yA - 1.1);
    ctx.quadraticCurveTo(mx, my - 1.1, xB, yB - 1.1);
    ctx.stroke();
    bandIdx++;
  }

  // Gently swaying golden wheat stalks
  const wind = Math.sin((now || 0) * 0.0024 + d * 1.1) * size * 0.022;
  ctx.strokeStyle = f.stalk || 'rgba(255, 232, 122, 0.7)';
  ctx.lineWidth = Math.max(0.9, size * 0.018);
  ctx.lineCap = 'round';
  const stalkCount = 5 + Math.floor(rand() * 3);
  for (let i = 0; i < stalkCount; i++) {
    const r = 0.3 + rand() * 0.56;
    const u = 0.14 + rand() * 0.72;
    const sx = cx + (v0.x * (1 - u) + v1.x * u) * size * r;
    const sy = cy + (v0.y * (1 - u) + v1.y * u) * size * r;
    const sh = size * (0.06 + rand() * 0.03);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx + wind * 0.5, sy - sh * 0.55, sx + wind, sy - sh);
    ctx.stroke();
  }

  // Seeded Field Micro-Scene Variants
  if (variant === 0) {
    // Variant 0: Rolled golden hay bales (2-3 bales)
    const baleCount = 2 + Math.floor(rand() * 2);
    for (let i = 0; i < baleCount; i++) {
      const r = 0.42 + (i * 0.16) + rand() * 0.12;
      const u = 0.24 + (i * 0.24) + rand() * 0.16;
      const bx = cx + (v0.x * (1 - u) + v1.x * u) * size * Math.min(0.82, r);
      const by = cy + (v0.y * (1 - u) + v1.y * u) * size * Math.min(0.82, r);
      const rx = Math.max(1.2, size * 0.062);
      const ry = Math.max(1.0, size * 0.042);

      ctx.fillStyle = 'rgba(112, 74, 18, 0.28)';
      ctx.beginPath();
      ctx.ellipse(bx + size * 0.02, by + size * 0.032, rx * 1.08, ry * 0.9, 0, 0, TWO_PI);
      ctx.fill();
      ctx.fillStyle = f.hay;
      ctx.beginPath();
      ctx.ellipse(bx, by, rx, ry, 0, 0, TWO_PI);
      ctx.fill();
      ctx.fillStyle = f.hayHi;
      ctx.beginPath();
      ctx.arc(bx - rx * 0.34, by - ry * 0.08, Math.max(0.8, ry * 0.78), 0, TWO_PI);
      ctx.fill();
      ctx.strokeStyle = 'rgba(138, 92, 22, 0.45)';
      ctx.lineWidth = Math.max(0.6, size * 0.012);
      ctx.beginPath();
      ctx.arc(bx - rx * 0.34, by - ry * 0.08, Math.max(0.5, ry * 0.42), 0, TWO_PI);
      ctx.stroke();
    }
  } else if (variant === 1) {
    // Variant 1: Bright sunflower / wildflower strip
    const count = 4 + Math.floor(rand() * 3);
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count;
      const r = 0.52 + (rand() - 0.5) * 0.14;
      const u = 0.18 + t * 0.64;
      const sx = cx + (v0.x * (1 - u) + v1.x * u) * size * r;
      const sy = cy + (v0.y * (1 - u) + v1.y * u) * size * r;
      const rad = Math.max(1.4, size * 0.044);

      ctx.fillStyle = '#4f823a';
      ctx.beginPath();
      ctx.ellipse(sx, sy + rad * 0.8, Math.max(0.6, rad * 0.85), Math.max(0.5, rad * 0.42), 0, 0, TWO_PI);
      ctx.fill();
      ctx.fillStyle = '#ffda38';
      ctx.beginPath();
      ctx.arc(sx, sy, rad, 0, TWO_PI);
      ctx.fill();
      ctx.fillStyle = '#5c3818';
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(0.6, rad * 0.52), 0, TWO_PI);
      ctx.fill();
    }
  } else if (variant === 2) {
    // Variant 2: Rustic red wooden barn with split-rail fence (prop depth-sorted)
    const bx = cx + mid.x * size * 0.56;
    const by = cy + mid.y * size * 0.56;
    props.push({
      type: 'barn',
      x: bx,
      y: by,
      scale: 0.92 + rand() * 0.14
    });
  } else if (variant === 3) {
    // Variant 3: Tiny scarecrow & pumpkin patch dots
    const sx = cx + mid.x * size * 0.54;
    const sy = cy + mid.y * size * 0.54;
    props.push({
      type: 'scarecrow',
      x: sx,
      y: sy,
      scale: 0.92 + rand() * 0.16
    });
    const pumpkins = 3 + Math.floor(rand() * 2);
    for (let i = 0; i < pumpkins; i++) {
      const px = sx + (rand() - 0.5) * size * 0.28;
      const py = sy + size * 0.04 + (rand() - 0.5) * size * 0.16;
      const pr = Math.max(1.2, size * (0.036 + rand() * 0.012));
      ctx.fillStyle = 'rgba(104, 62, 16, 0.24)';
      ctx.beginPath();
      ctx.ellipse(px + pr * 0.2, py + pr * 0.45, Math.max(0.5, pr * 1.05), Math.max(0.5, pr * 0.5), 0, 0, TWO_PI);
      ctx.fill();
      ctx.fillStyle = i % 2 === 0 ? '#e87624' : '#f28c2c';
      ctx.beginPath();
      ctx.ellipse(px, py, Math.max(0.5, pr * 1.1), Math.max(0.5, pr * 0.82), 0, 0, TWO_PI);
      ctx.fill();
      ctx.fillStyle = '#4e7a34';
      ctx.fillRect(px - pr * 0.16, py - pr * 1.05, Math.max(0.8, pr * 0.32), Math.max(0.8, pr * 0.36));
    }
  } else {
    // Variant 4: Tied golden wheat sheaves + rustic fence post
    const sheafCount = 2 + Math.floor(rand() * 2);
    for (let i = 0; i < sheafCount; i++) {
      const r = 0.44 + i * 0.14;
      const u = 0.26 + i * 0.24 + (rand() - 0.5) * 0.1;
      const sx = cx + (v0.x * (1 - u) + v1.x * u) * size * Math.min(0.82, r);
      const sy = cy + (v0.y * (1 - u) + v1.y * u) * size * Math.min(0.82, r);
      const sh = size * 0.11;
      ctx.fillStyle = 'rgba(116, 78, 16, 0.24)';
      ctx.beginPath();
      ctx.ellipse(sx + sh * 0.2, sy + sh * 0.14, Math.max(0.5, sh * 0.55), Math.max(0.5, sh * 0.24), 0, 0, TWO_PI);
      ctx.fill();
      ctx.fillStyle = f.hayHi;
      ctx.beginPath();
      ctx.moveTo(sx - sh * 0.42, sy + sh * 0.08);
      ctx.lineTo(sx - sh * 0.18, sy - sh * 0.45);
      ctx.lineTo(sx - sh * 0.36, sy - sh);
      ctx.lineTo(sx + sh * 0.36, sy - sh);
      ctx.lineTo(sx + sh * 0.18, sy - sh * 0.45);
      ctx.lineTo(sx + sh * 0.42, sy + sh * 0.08);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#9c5c18';
      ctx.lineWidth = Math.max(0.9, size * 0.018);
      ctx.beginPath();
      ctx.moveTo(sx - sh * 0.22, sy - sh * 0.45);
      ctx.lineTo(sx + sh * 0.22, sy - sh * 0.45);
      ctx.stroke();
    }
  }

  ctx.restore();
  return props;
}

function drawForestGroundDetails(ctx, cx, cy, size, d, rand, theme, spokeCps) {
  const mid = UNIT_EDGE_MIDS[d];
  ctx.save();
  traceWedgePath(ctx, cx, cy, size, d, spokeCps);
  ctx.clip();

  // Deep shaded moss-emerald woodland floor dappling
  ctx.fillStyle = theme.forestFloor || 'rgba(34, 62, 34, 0.24)';
  ctx.beginPath();
  ctx.ellipse(
    cx + mid.x * size * 0.56,
    cy + mid.y * size * 0.56,
    Math.max(0.5, size * 0.34),
    Math.max(0.5, size * 0.22),
    rand() * Math.PI,
    0,
    TWO_PI
  );
  ctx.fill();

  ctx.fillStyle = theme.forestMoss || 'rgba(126, 170, 92, 0.3)';
  ctx.beginPath();
  ctx.ellipse(
    cx + mid.x * size * (0.4 + rand() * 0.22),
    cy + mid.y * size * (0.4 + rand() * 0.22),
    Math.max(0.5, size * 0.18),
    Math.max(0.5, size * 0.12),
    rand() * Math.PI,
    0,
    TWO_PI
  );
  ctx.fill();
  ctx.restore();
}

function collectForestProps(cx, cy, size, d, rand) {
  const v0 = UNIT_VERTS[d];
  const v1 = UNIT_VERTS[(d + 1) % 6];
  const mid = UNIT_EDGE_MIDS[d];
  const variant = Math.floor(rand() * 4); // 0: pine cluster, 1: birch & oak mix, 2: mossy boulder + mushrooms, 3: fallen timber / woodpile
  const props = [];

  if (variant === 0) {
    // Variant 0: Layered multi-height pine clusters with sunlit tips
    const count = 5 + Math.floor(rand() * 2);
    for (let i = 0; i < count; i++) {
      const r = 0.28 + rand() * 0.56;
      const u = 0.15 + rand() * 0.7;
      props.push({
        type: 'pine',
        x: cx + (v0.x * (1 - u) + v1.x * u) * size * r,
        y: cy + (v0.y * (1 - u) + v1.y * u) * size * r,
        scale: 0.74 + rand() * 0.52,
        shade: rand()
      });
    }
  } else if (variant === 1) {
    // Variant 1: Mixed white-trunk birch & rounded oak canopies
    const count = 4 + Math.floor(rand() * 2);
    for (let i = 0; i < count; i++) {
      const r = 0.3 + rand() * 0.54;
      const u = 0.16 + rand() * 0.68;
      props.push({
        type: i % 2 === 0 ? 'birchTree' : 'roundTree',
        x: cx + (v0.x * (1 - u) + v1.x * u) * size * r,
        y: cy + (v0.y * (1 - u) + v1.y * u) * size * r,
        scale: 0.82 + rand() * 0.38,
        shade: rand()
      });
    }
  } else if (variant === 2) {
    // Variant 2: Mossy boulder clearing with tiny red-capped mushrooms + framing trees
    const gx = cx + mid.x * size * 0.54;
    const gy = cy + mid.y * size * 0.54;
    props.push({
      type: 'mossyClearing',
      x: gx,
      y: gy,
      scale: 0.95 + rand() * 0.15
    });
    for (let i = 0; i < 3; i++) {
      const u = i === 0 ? 0.18 : i === 1 ? 0.82 : 0.5;
      const r = i === 2 ? 0.8 : 0.44 + rand() * 0.28;
      props.push({
        type: i === 2 ? 'roundTree' : 'pine',
        x: cx + (v0.x * (1 - u) + v1.x * u) * size * r,
        y: cy + (v0.y * (1 - u) + v1.y * u) * size * r,
        scale: 0.8 + rand() * 0.34,
        shade: rand()
      });
    }
  } else {
    // Variant 3: Fallen timber / woodpile details nestled among trees
    const lx = cx + mid.x * size * 0.54;
    const ly = cy + mid.y * size * 0.54;
    props.push({
      type: 'woodpile',
      x: lx,
      y: ly,
      scale: 0.95 + rand() * 0.15
    });
    for (let i = 0; i < 3; i++) {
      const u = i === 0 ? 0.2 : i === 1 ? 0.8 : 0.48;
      const r = i === 2 ? 0.78 : 0.4 + rand() * 0.26;
      props.push({
        type: rand() < 0.45 ? 'birchTree' : 'pine',
        x: cx + (v0.x * (1 - u) + v1.x * u) * size * r,
        y: cy + (v0.y * (1 - u) + v1.y * u) * size * r,
        scale: 0.78 + rand() * 0.36,
        shade: rand()
      });
    }
  }
  return props;
}

function drawVillageGroundDetails(ctx, cx, cy, size, d, rand, theme, spokeCps, villageProps) {
  const v0 = UNIT_VERTS[d];
  const v1 = UNIT_VERTS[(d + 1) % 6];
  const mid = UNIT_EDGE_MIDS[d];
  const vg = theme.villageGround || THEMES.spring.villageGround;

  ctx.save();
  traceWedgePath(ctx, cx, cy, size, d, spokeCps);
  ctx.clip();

  // Crisp slate-grey stone pavers & mortar courses (cool stone masonry, zero yellow/tan!)
  const paverCount = 14 + Math.floor(rand() * 5);
  for (let i = 0; i < paverCount; i++) {
    const r = 0.2 + rand() * 0.72;
    const u = 0.08 + rand() * 0.84;
    const px = cx + (v0.x * (1 - u) + v1.x * u) * size * r;
    const py = cy + (v0.y * (1 - u) + v1.y * u) * size * r;
    const pw = Math.max(2.2, size * (0.068 + rand() * 0.036));
    const ph = Math.max(1.6, size * (0.044 + rand() * 0.022));
    ctx.fillStyle = i % 2 === 0 ? vg.cobbleA : vg.cobbleB;
    ctx.strokeStyle = vg.mortar || 'rgba(84, 92, 108, 0.34)';
    ctx.lineWidth = Math.max(0.55, size * 0.011);
    ctx.beginPath();
    ctx.roundRect(px - pw * 0.5, py - ph * 0.5, pw, ph, Math.max(0.5, ph * 0.28));
    ctx.fill();
    ctx.stroke();
  }

  // Cobbled slate lane connecting cottages & leading toward the wedge edge
  const buildings = Array.isArray(villageProps)
    ? villageProps.filter((p) => p.type === 'cottage' || p.type === 'townhouse')
    : [];
  const edgeX = cx + mid.x * size * 0.98;
  const edgeY = cy + mid.y * size * 0.98;
  const startX = cx + mid.x * size * 0.12;
  const startY = cy + mid.y * size * 0.12;

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = vg.mortar || 'rgba(84, 92, 108, 0.34)';
  ctx.lineWidth = Math.max(2.8, size * 0.155);
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  if (buildings.length >= 2) {
    const c0 = buildings[0];
    const c1 = buildings[buildings.length - 1];
    ctx.quadraticCurveTo(c0.x, c0.y + size * 0.04, (c0.x + c1.x) * 0.5, (c0.y + c1.y) * 0.5 + size * 0.04);
    ctx.quadraticCurveTo(c1.x, c1.y + size * 0.04, edgeX, edgeY);
  } else {
    const bend = (rand() - 0.5) * size * 0.16;
    const mx = cx + mid.x * size * 0.52 - mid.y * bend;
    const my = cy + mid.y * size * 0.52 + mid.x * bend;
    ctx.quadraticCurveTo(mx, my, edgeX, edgeY);
  }
  ctx.stroke();

  ctx.strokeStyle = vg.lane;
  ctx.lineWidth = Math.max(2.0, size * 0.12);
  ctx.stroke();

  // Pale dove-slate stepping stones along the lane
  ctx.strokeStyle = vg.cobbleB;
  ctx.lineWidth = Math.max(1.0, size * 0.046);
  ctx.setLineDash([Math.max(1.6, size * 0.055), Math.max(2, size * 0.075)]);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.restore();
}

function collectVillageProps(cx, cy, size, d, rand) {
  const v0 = UNIT_VERTS[d];
  const v1 = UNIT_VERTS[(d + 1) % 6];
  const mid = UNIT_EDGE_MIDS[d];
  const variant = Math.floor(rand() * 5); // 0: red cottages, 1: twin townhouses, 2: plaza well + market awning, 3: cottage + lantern + pots, 4: inn cottage + pots
  const props = [];

  if (variant === 0) {
    // Variant 0: Half-timbered red-roofed cottages with chimney smoke
    const count = 2 + Math.floor(rand() * 2);
    for (let i = 0; i < count; i++) {
      const r = 0.38 + (i / count) * 0.34 + rand() * 0.1;
      const u = 0.22 + ((i + 0.5) / count) * 0.56 + (rand() - 0.5) * 0.14;
      props.push({
        type: 'cottage',
        x: cx + (v0.x * (1 - u) + v1.x * u) * size * r,
        y: cy + (v0.y * (1 - u) + v1.y * u) * size * r,
        scale: 0.98 + rand() * 0.24,
        roofVariant: i % 2 === 0 ? 0 : 2, // crimson-terracotta shades
        hasChimney: true
      });
    }
  } else if (variant === 1) {
    // Variant 1: Narrow slate-blue & terracotta twin townhouses
    const r = 0.54 + rand() * 0.14;
    const tx = cx + mid.x * size * r;
    const ty = cy + mid.y * size * r;
    const spread = size * 0.135;
    props.push({
      type: 'townhouse',
      x: tx - spread,
      y: ty + size * 0.02,
      scale: 0.96 + rand() * 0.14,
      roofVariant: 1, // slate-blue
      hasChimney: rand() < 0.65
    });
    props.push({
      type: 'townhouse',
      x: tx + spread,
      y: ty - size * 0.01,
      scale: 1.02 + rand() * 0.14,
      roofVariant: 0, // crimson-terracotta
      hasChimney: true
    });
  } else if (variant === 2) {
    // Variant 2: Cobbled plaza with stone well/fountain & striped market awning
    const px = cx + mid.x * size * 0.54;
    const py = cy + mid.y * size * 0.54;
    props.push({
      type: 'stoneWell',
      x: px - size * 0.1,
      y: py + size * 0.03,
      scale: 0.95 + rand() * 0.12
    });
    props.push({
      type: 'marketStall',
      x: px + size * 0.13,
      y: py - size * 0.03,
      scale: 0.95 + rand() * 0.12,
      stripeColor: rand() > 0.5 ? '#c83e32' : '#3f5d84'
    });
  } else if (variant === 3) {
    // Variant 3: Cozy cottage with warm lantern post & terracotta flower pots
    const bx = cx + mid.x * size * 0.56;
    const by = cy + mid.y * size * 0.56;
    props.push({
      type: 'cottage',
      x: bx - size * 0.04,
      y: by - size * 0.02,
      scale: 1.08 + rand() * 0.14,
      roofVariant: Math.floor(rand() * 4),
      hasChimney: true
    });
    props.push({
      type: 'lanternPost',
      x: bx + size * 0.16,
      y: by + size * 0.06,
      scale: 1.0
    });
    props.push({
      type: 'flowerPot',
      x: bx - size * 0.16,
      y: by + size * 0.07,
      scale: 1.0
    });
  } else {
    // Variant 4: Twin cottages (mixed slate-blue & terracotta) + terracotta flower pot
    for (let i = 0; i < 2; i++) {
      const r = 0.42 + i * 0.24;
      const u = i === 0 ? 0.34 : 0.66;
      props.push({
        type: 'cottage',
        x: cx + (v0.x * (1 - u) + v1.x * u) * size * r,
        y: cy + (v0.y * (1 - u) + v1.y * u) * size * r,
        scale: 0.95 + rand() * 0.2,
        roofVariant: i === 0 ? 1 : 0,
        hasChimney: i === 1
      });
    }
    props.push({
      type: 'flowerPot',
      x: cx + mid.x * size * 0.32,
      y: cy + mid.y * size * 0.32 + size * 0.06,
      scale: 0.95
    });
  }

  return props;
}

// ============================================================================
// 2.5D Miniature Props (Trees, Cottages, Townhouses, Barns, Wells, Chapels...)
// ============================================================================

function drawPineTree(ctx, x, y, size, scale, shade, theme, now = 0) {
  const s = size * 0.17 * scale;
  const p = theme.pine;
  const sway = Math.sin((now || 0) * 0.0022 + x * 0.045 + y * 0.03) * 0.6;
  const swayLow = sway * 0.28;
  const swayMid = sway * 0.65;
  const swayTop = sway;

  // Soft drop shadow
  ctx.fillStyle = 'rgba(28, 44, 34, 0.25)';
  ctx.beginPath();
  ctx.ellipse(x + s * 0.28, y + s * 0.16, Math.max(0.5, s * 0.66), Math.max(0.5, s * 0.3), 0, 0, TWO_PI);
  ctx.fill();

  // Trunk
  ctx.fillStyle = p.trunk;
  ctx.fillRect(x - s * 0.12, y - s * 0.18, s * 0.24, s * 0.32);

  // Three-tiered conifer silhouette for richer miniature depth
  const darkCol = shade > 0.5 ? p.darkA : p.darkB;
  const midCol = shade > 0.5 ? p.midA : p.midB;

  ctx.fillStyle = darkCol;
  ctx.beginPath();
  ctx.moveTo(x + swayLow, y - s * 1.12);
  ctx.lineTo(x - s * 0.68, y - s * 0.1);
  ctx.lineTo(x + s * 0.68, y - s * 0.1);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = midCol;
  ctx.beginPath();
  ctx.moveTo(x + swayMid, y - s * 1.48);
  ctx.lineTo(x - s * 0.56 + swayLow * 0.5, y - s * 0.5);
  ctx.lineTo(x + s * 0.56 + swayLow * 0.5, y - s * 0.5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = midCol;
  ctx.beginPath();
  ctx.moveTo(x + swayTop, y - s * 1.76);
  ctx.lineTo(x - s * 0.38 + swayMid * 0.6, y - s * 0.94);
  ctx.lineTo(x + s * 0.38 + swayMid * 0.6, y - s * 0.94);
  ctx.closePath();
  ctx.fill();

  // Sunlit left highlight or winter snow cap
  ctx.fillStyle = p.hi;
  if (p.snowCap) {
    ctx.beginPath();
    ctx.moveTo(x + swayTop, y - s * 1.77);
    ctx.lineTo(x - s * 0.34 + swayMid * 0.6, y - s * 1.08);
    ctx.quadraticCurveTo(x + swayMid * 0.6, y - s * 0.94, x + s * 0.34 + swayMid * 0.6, y - s * 1.08);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(x + swayTop, y - s * 1.76);
    ctx.lineTo(x - s * 0.32 + swayMid * 0.6, y - s * 0.86);
    ctx.lineTo(x + s * 0.04 + swayMid * 0.6, y - s * 0.92);
    ctx.closePath();
    ctx.fill();
  }
}

function drawRoundTree(ctx, x, y, size, scale, shade, theme, now = 0) {
  const s = size * 0.155 * scale;
  const rt = theme.roundTree;
  const sway = Math.sin((now || 0) * 0.002 + x * 0.04 + y * 0.032) * 0.6;
  ctx.fillStyle = 'rgba(28, 44, 34, 0.22)';
  ctx.beginPath();
  ctx.ellipse(x + s * 0.26, y + s * 0.15, Math.max(0.5, s * 0.68), Math.max(0.5, s * 0.3), 0, 0, TWO_PI);
  ctx.fill();

  ctx.fillStyle = rt.trunk;
  ctx.fillRect(x - s * 0.11, y - s * 0.32, s * 0.22, s * 0.44);

  // Layered canopy clusters
  ctx.fillStyle = shade > 0.5 ? rt.bodyA : rt.bodyB;
  ctx.beginPath();
  ctx.arc(x - s * 0.22 + sway * 0.65, y - s * 0.66, Math.max(0.5, s * 0.48), 0, TWO_PI);
  ctx.arc(x + s * 0.24 + sway * 0.65, y - s * 0.64, Math.max(0.5, s * 0.46), 0, TWO_PI);
  ctx.arc(x + sway * 0.9, y - s * 0.84, Math.max(0.5, s * 0.56), 0, TWO_PI);
  ctx.fill();

  ctx.fillStyle = rt.hi;
  ctx.beginPath();
  ctx.arc(x - s * 0.2 + sway, y - s * 0.96, Math.max(0.5, s * 0.32), 0, TWO_PI);
  ctx.fill();
}

function drawBirchTree(ctx, x, y, size, scale, shade, theme, now = 0) {
  const s = size * 0.16 * scale;
  const rt = theme.roundTree;
  const sway = Math.sin((now || 0) * 0.0024 + x * 0.048 + y * 0.028) * 0.6;
  ctx.fillStyle = 'rgba(28, 44, 34, 0.2)';
  ctx.beginPath();
  ctx.ellipse(x + s * 0.24, y + s * 0.14, Math.max(0.5, s * 0.56), Math.max(0.5, s * 0.24), 0, 0, TWO_PI);
  ctx.fill();

  // Slender white birch trunk with tiny dark bark dashes
  ctx.fillStyle = rt.birchTrunk || '#f2efe8';
  ctx.fillRect(x - s * 0.085, y - s * 0.62, s * 0.17, s * 0.72);
  ctx.strokeStyle = '#524b46';
  ctx.lineWidth = Math.max(0.6, s * 0.055);
  ctx.beginPath();
  ctx.moveTo(x - s * 0.07, y - s * 0.15);
  ctx.lineTo(x + s * 0.04, y - s * 0.15);
  ctx.moveTo(x - s * 0.03, y - s * 0.36);
  ctx.lineTo(x + s * 0.08, y - s * 0.36);
  ctx.stroke();

  // Airy birch crown
  ctx.fillStyle = shade > 0.5 ? rt.bodyB : rt.bodyA;
  ctx.beginPath();
  ctx.arc(x + sway * 0.9, y - s * 0.92, Math.max(0.5, s * 0.52), 0, TWO_PI);
  ctx.arc(x - s * 0.22 + sway * 0.7, y - s * 0.76, Math.max(0.5, s * 0.34), 0, TWO_PI);
  ctx.arc(x + s * 0.2 + sway * 0.7, y - s * 0.78, Math.max(0.5, s * 0.32), 0, TWO_PI);
  ctx.fill();

  ctx.fillStyle = rt.hi;
  ctx.beginPath();
  ctx.arc(x - s * 0.14 + sway, y - s * 1.06, Math.max(0.5, s * 0.28), 0, TWO_PI);
  ctx.fill();
}

function drawMossyClearing(ctx, x, y, size, scale, theme) {
  const s = size * 0.14 * scale;
  // Two rounded mossy boulders
  ctx.fillStyle = 'rgba(28, 40, 32, 0.24)';
  ctx.beginPath();
  ctx.ellipse(x + s * 0.15, y + s * 0.22, Math.max(0.5, s * 0.88), Math.max(0.5, s * 0.36), 0, 0, TWO_PI);
  ctx.fill();

  ctx.fillStyle = '#8b949c';
  ctx.beginPath();
  ctx.ellipse(x - s * 0.22, y, Math.max(0.5, s * 0.56), Math.max(0.5, s * 0.4), -0.1, 0, TWO_PI);
  ctx.fill();
  ctx.fillStyle = '#b4bdc6';
  ctx.beginPath();
  ctx.ellipse(x - s * 0.34, y - s * 0.14, Math.max(0.5, s * 0.28), Math.max(0.5, s * 0.18), -0.2, 0, TWO_PI);
  ctx.fill();
  // Moss cap
  ctx.fillStyle = theme.roundTree.bodyA;
  ctx.beginPath();
  ctx.ellipse(x - s * 0.1, y - s * 0.22, Math.max(0.5, s * 0.28), Math.max(0.5, s * 0.14), 0.1, 0, TWO_PI);
  ctx.fill();

  // Tiny red-capped white-spotted toadstool mushrooms!
  const mush = [
    { dx: 0.38, dy: 0.08, r: 0.22 },
    { dx: 0.62, dy: 0.18, r: 0.17 }
  ];
  for (const m of mush) {
    const mx = x + m.dx * s;
    const my = y + m.dy * s;
    const mr = Math.max(0.8, m.r * s);
    ctx.fillStyle = '#f6efe0';
    ctx.fillRect(mx - mr * 0.32, my - mr * 0.4, mr * 0.64, mr * 0.72);
    ctx.fillStyle = '#d63e34';
    ctx.beginPath();
    ctx.arc(mx, my - mr * 0.4, mr, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(mx - mr * 0.32, my - mr * 0.78, Math.max(0.5, mr * 0.22), 0, TWO_PI);
    ctx.arc(mx + mr * 0.28, my - mr * 0.7, Math.max(0.5, mr * 0.18), 0, TWO_PI);
    ctx.fill();
  }
}

function drawWoodpile(ctx, x, y, size, scale) {
  const s = size * 0.15 * scale;
  ctx.fillStyle = 'rgba(34, 28, 22, 0.24)';
  ctx.beginPath();
  ctx.ellipse(x + s * 0.12, y + s * 0.18, Math.max(0.5, s * 0.78), Math.max(0.5, s * 0.3), 0, 0, TWO_PI);
  ctx.fill();

  // Stacked firewood logs with pale cut ends
  const logs = [
    { dx: -0.34, dy: 0 },
    { dx: 0, dy: 0 },
    { dx: 0.34, dy: 0 },
    { dx: -0.17, dy: -0.26 },
    { dx: 0.17, dy: -0.26 }
  ];
  for (const l of logs) {
    const lx = x + l.dx * s;
    const ly = y + l.dy * s;
    ctx.fillStyle = '#6c492e';
    ctx.fillRect(lx - s * 0.16, ly - s * 0.14, s * 0.56, s * 0.26);
    ctx.fillStyle = '#e2c598';
    ctx.strokeStyle = '#5e3d24';
    ctx.lineWidth = Math.max(0.6, s * 0.045);
    ctx.beginPath();
    ctx.arc(lx - s * 0.14, ly - s * 0.01, Math.max(0.6, s * 0.14), 0, TWO_PI);
    ctx.fill();
    ctx.stroke();
  }
}

function drawCottage(ctx, x, y, size, scale, roofVariant, hasChimney, now, theme) {
  const s = size * 0.185 * scale;
  const w = s * 1.34;
  const h = s * 0.88;
  const cot = theme.cottage;

  // Crisp ground shadow for strong 2.5D pop against cool dove-slate cobblestone
  ctx.fillStyle = 'rgba(34, 38, 52, 0.3)';
  ctx.beginPath();
  ctx.ellipse(x + s * 0.22, y + s * 0.14, Math.max(0.5, w * 0.72), Math.max(0.5, s * 0.35), 0, 0, TWO_PI);
  ctx.fill();

  // Bright whitewashed plaster wall
  ctx.fillStyle = cot.wall;
  ctx.fillRect(x - w * 0.5, y - h, w, h);

  // Shaded right side wall
  ctx.fillStyle = cot.shade;
  ctx.fillRect(x + w * 0.16, y - h, w * 0.34, h);

  // Subtle under-eave shadow band
  ctx.fillStyle = 'rgba(42, 46, 62, 0.18)';
  ctx.fillRect(x - w * 0.5, y - h, w, h * 0.16);

  // Half-timber framing (horizontal beam + crisp outline)
  ctx.strokeStyle = cot.timber;
  ctx.lineWidth = Math.max(0.9, s * 0.085);
  ctx.strokeRect(x - w * 0.5, y - h, w, h);
  ctx.beginPath();
  ctx.moveTo(x - w * 0.5, y - h * 0.46);
  ctx.lineTo(x + w * 0.16, y - h * 0.46);
  ctx.stroke();

  // Warm glowing window (softly breathing candlelight in twilight & winter themes)
  const winX = x - w * 0.32;
  const winY = y - h * 0.66;
  const winW = w * 0.22;
  const winH = h * 0.3;
  if (cot.windowGlow) {
    const candleT = (now || 0) * 0.0026 + x * 0.071 + y * 0.053;
    const breath = 0.8 + 0.14 * Math.sin(candleT) + 0.06 * Math.sin(candleT * 2.7 + 1.15);
    const glowR = Math.max(0.5, s * (0.64 + 0.18 * breath));
    const gx = winX + winW * 0.5;
    const gy = winY + winH * 0.5;
    const grad = ctx.createRadialGradient(gx, gy, Math.max(0.1, s * 0.04), gx, gy, glowR);
    grad.addColorStop(0, `rgba(255, 224, 112, ${(0.52 + 0.24 * breath).toFixed(3)})`);
    grad.addColorStop(0.55, `rgba(255, 198, 74, ${(0.22 * breath).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(255, 192, 64, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(gx, gy, glowR, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = cot.window;
    ctx.fillRect(winX, winY, winW, winH);
    ctx.fillStyle = `rgba(255, 248, 206, ${(0.28 + 0.24 * breath).toFixed(3)})`;
    ctx.fillRect(winX + winW * 0.14, winY + winH * 0.14, winW * 0.72, winH * 0.72);
  } else {
    ctx.fillStyle = cot.window;
    ctx.fillRect(winX, winY, winW, winH);
  }
  ctx.fillStyle = cot.door;
  ctx.fillRect(x + w * 0.02, y - h * 0.48, w * 0.16, h * 0.48);

  // Chimney & gentle multi-wisp rising smoke
  if (hasChimney) {
    ctx.fillStyle = cot.chimney;
    ctx.fillRect(x + w * 0.16, y - h * 1.62, w * 0.18, h * 0.52);
    const tBase = (now || 0) * 0.00042 + (x * 0.037 + y * 0.019);
    for (let k = 0; k < 3; k++) {
      const puff = wrap01(tBase + k / 3);
      const sway = Math.sin(puff * 5.2 + k) * s * 0.18 + puff * s * 0.22;
      const py = y - h * 1.68 - puff * s * 1.05;
      const rad = Math.max(0.5, s * (0.11 + puff * 0.19));
      const alpha = Math.max(0, Math.sin(puff * Math.PI) * 0.42);
      ctx.fillStyle = `rgba(255, 252, 246, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x + w * 0.25 + sway, py, rad, 0, TWO_PI);
      ctx.fill();
    }
  }

  // Bold crimson-terracotta or slate-blue pitched roof
  const roofColors = cot.roofs;
  ctx.fillStyle = roofColors[roofVariant % roofColors.length];
  ctx.beginPath();
  ctx.moveTo(x - w * 0.66, y - h * 0.9);
  ctx.lineTo(x, y - h * 1.78);
  ctx.lineTo(x + w * 0.66, y - h * 0.9);
  ctx.closePath();
  ctx.fill();

  // Sunlit left roof highlight or winter snow dusting
  if (cot.snowRoof) {
    ctx.fillStyle = 'rgba(246, 251, 255, 0.88)';
    ctx.beginPath();
    ctx.moveTo(x - w * 0.66, y - h * 0.9);
    ctx.lineTo(x, y - h * 1.78);
    ctx.lineTo(x + w * 0.48, y - h * 1.12);
    ctx.quadraticCurveTo(x, y - h * 1.24, x - w * 0.66, y - h * 0.9);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(255, 236, 214, 0.28)';
    ctx.beginPath();
    ctx.moveTo(x - w * 0.66, y - h * 0.9);
    ctx.lineTo(x, y - h * 1.78);
    ctx.lineTo(x - w * 0.06, y - h * 0.9);
    ctx.closePath();
    ctx.fill();
  }

  // Crisp roof ridge & eave outline
  ctx.save();
  ctx.strokeStyle = cot.roofOutline || '#4a2420';
  ctx.lineWidth = Math.max(0.95, s * 0.085);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x - w * 0.66, y - h * 0.9);
  ctx.lineTo(x, y - h * 1.78);
  ctx.lineTo(x + w * 0.66, y - h * 0.9);
  ctx.closePath();
  ctx.stroke();

  // Warm sunlit rim highlight along left roof slope
  ctx.strokeStyle = 'rgba(255, 246, 218, 0.58)';
  ctx.lineWidth = Math.max(0.75, s * 0.06);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - w * 0.58, y - h * 0.96);
  ctx.lineTo(x - w * 0.03, y - h * 1.71);
  ctx.stroke();
  ctx.restore();
}

function drawTownhouse(ctx, x, y, size, scale, roofVariant, hasChimney, now, theme) {
  const s = size * 0.175 * scale;
  const w = s * 0.96;
  const h = s * 1.24;
  const cot = theme.cottage;

  ctx.fillStyle = 'rgba(34, 38, 52, 0.3)';
  ctx.beginPath();
  ctx.ellipse(x + s * 0.18, y + s * 0.12, Math.max(0.5, w * 0.72), Math.max(0.5, s * 0.3), 0, 0, TWO_PI);
  ctx.fill();

  // Tall narrow whitewashed townhouse facade
  ctx.fillStyle = cot.wall;
  ctx.fillRect(x - w * 0.5, y - h, w, h);
  ctx.fillStyle = cot.shade;
  ctx.fillRect(x + w * 0.18, y - h, w * 0.32, h);
  ctx.strokeStyle = cot.timber;
  ctx.lineWidth = Math.max(0.85, s * 0.08);
  ctx.strokeRect(x - w * 0.5, y - h, w, h);

  // Two stacked storybook windows + arched door
  ctx.fillStyle = cot.window;
  ctx.fillRect(x - w * 0.28, y - h * 0.84, w * 0.24, h * 0.2);
  ctx.fillRect(x - w * 0.28, y - h * 0.52, w * 0.24, h * 0.2);
  ctx.fillStyle = cot.door;
  ctx.fillRect(x + w * 0.02, y - h * 0.34, w * 0.22, h * 0.34);

  if (hasChimney) {
    ctx.fillStyle = cot.chimney;
    ctx.fillRect(x + w * 0.14, y - h * 1.5, w * 0.2, h * 0.42);
    const puff = wrap01((now || 0) * 0.00038 + x * 0.03);
    ctx.fillStyle = `rgba(255, 252, 246, ${(Math.sin(puff * Math.PI) * 0.38).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x + w * 0.24 + puff * s * 0.2, y - h * 1.56 - puff * s * 0.8, Math.max(0.5, s * (0.1 + puff * 0.16)), 0, TWO_PI);
    ctx.fill();
  }

  // Steep pitched gable roof
  const roofColors = cot.roofs;
  ctx.fillStyle = roofColors[roofVariant % roofColors.length];
  ctx.beginPath();
  ctx.moveTo(x - w * 0.62, y - h * 0.94);
  ctx.lineTo(x, y - h * 1.66);
  ctx.lineTo(x + w * 0.62, y - h * 0.94);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = cot.roofOutline || '#4a2420';
  ctx.lineWidth = Math.max(0.9, s * 0.08);
  ctx.stroke();
}

function drawStoneWell(ctx, x, y, size, scale, theme) {
  const s = size * 0.16 * scale;
  ctx.fillStyle = 'rgba(34, 38, 52, 0.26)';
  ctx.beginPath();
  ctx.ellipse(x + s * 0.15, y + s * 0.14, Math.max(0.5, s * 0.62), Math.max(0.5, s * 0.28), 0, 0, TWO_PI);
  ctx.fill();

  // Circular stone basin
  ctx.fillStyle = '#8b93a2';
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.5, s * 0.56), Math.max(0.5, s * 0.34), 0, 0, TWO_PI);
  ctx.fill();
  ctx.strokeStyle = '#5a6272';
  ctx.lineWidth = Math.max(0.7, s * 0.06);
  ctx.stroke();

  // Shimmering turquoise water inside well
  ctx.fillStyle = (theme && theme.river && theme.river.inner) || '#6ec4dc';
  ctx.beginPath();
  ctx.ellipse(x, y - s * 0.06, Math.max(0.5, s * 0.38), Math.max(0.5, s * 0.2), 0, 0, TWO_PI);
  ctx.fill();

  // Subtle water specular glint & sunlit stone curb rim
  ctx.fillStyle = 'rgba(255, 252, 242, 0.72)';
  ctx.beginPath();
  ctx.arc(x - s * 0.14, y - s * 0.08, Math.max(0.5, s * 0.08), 0, TWO_PI);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 248, 228, 0.58)';
  ctx.lineWidth = Math.max(0.65, s * 0.055);
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.5, s * 0.54), Math.max(0.5, s * 0.32), 0, Math.PI * 1.05, Math.PI * 1.75);
  ctx.stroke();

  // Twin wooden posts & pitched miniature shingle roof
  ctx.strokeStyle = '#684830';
  ctx.lineWidth = Math.max(0.9, s * 0.085);
  ctx.beginPath();
  ctx.moveTo(x - s * 0.36, y - s * 0.08);
  ctx.lineTo(x - s * 0.36, y - s * 0.64);
  ctx.moveTo(x + s * 0.36, y - s * 0.08);
  ctx.lineTo(x + s * 0.36, y - s * 0.64);
  ctx.stroke();

  ctx.fillStyle = theme.cottage.roofs[1] || '#3f5d84';
  ctx.beginPath();
  ctx.moveTo(x - s * 0.56, y - s * 0.56);
  ctx.lineTo(x, y - s * 0.96);
  ctx.lineTo(x + s * 0.56, y - s * 0.56);
  ctx.closePath();
  ctx.fill();

  // Warm sunlit rim highlight on well roof
  ctx.strokeStyle = 'rgba(255, 246, 220, 0.56)';
  ctx.lineWidth = Math.max(0.65, s * 0.055);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - s * 0.5, y - s * 0.59);
  ctx.lineTo(x - s * 0.02, y - s * 0.92);
  ctx.stroke();
}

function drawMarketStall(ctx, x, y, size, scale, stripeColor) {
  const s = size * 0.16 * scale;
  const w = s * 1.16;
  ctx.fillStyle = 'rgba(34, 38, 52, 0.24)';
  ctx.beginPath();
  ctx.ellipse(x + s * 0.14, y + s * 0.14, Math.max(0.5, w * 0.58), Math.max(0.5, s * 0.24), 0, 0, TWO_PI);
  ctx.fill();

  // Wooden counter & posts
  ctx.fillStyle = '#8b623c';
  ctx.fillRect(x - w * 0.44, y - s * 0.34, w * 0.88, s * 0.34);
  ctx.strokeStyle = '#5e4026';
  ctx.lineWidth = Math.max(0.8, s * 0.07);
  ctx.beginPath();
  ctx.moveTo(x - w * 0.4, y - s * 0.34);
  ctx.lineTo(x - w * 0.4, y - s * 0.72);
  ctx.moveTo(x + w * 0.4, y - s * 0.34);
  ctx.lineTo(x + w * 0.4, y - s * 0.72);
  ctx.stroke();

  // Striped market awning (4 alternating cream & crimson/blue stripes)
  const stripes = 4;
  const sw = w / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? (stripeColor || '#c83e32') : '#fffaf0';
    ctx.fillRect(x - w * 0.5 + i * sw, y - s * 0.92, sw + 0.3, s * 0.32);
  }
  ctx.strokeStyle = 'rgba(54, 40, 34, 0.45)';
  ctx.lineWidth = Math.max(0.65, s * 0.05);
  ctx.strokeRect(x - w * 0.5, y - s * 0.92, w, s * 0.32);
}

function drawLanternPost(ctx, x, y, size, scale, now) {
  const s = size * 0.15 * scale;
  const pulse = 0.82 + 0.18 * Math.sin((now || 0) * 0.005 + x * 0.08);
  ctx.strokeStyle = '#3a3f4c';
  ctx.lineWidth = Math.max(1.0, s * 0.09);
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.05);
  ctx.lineTo(x, y - s * 0.92);
  ctx.lineTo(x + s * 0.24, y - s * 0.92);
  ctx.stroke();

  const lx = x + s * 0.24;
  const ly = y - s * 0.82;
  const glowR = Math.max(0.5, s * 0.52 * pulse);
  const grad = ctx.createRadialGradient(lx, ly, Math.max(0.1, s * 0.04), lx, ly, glowR);
  grad.addColorStop(0, 'rgba(255, 226, 112, 0.78)');
  grad.addColorStop(1, 'rgba(255, 200, 68, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(lx, ly, glowR, 0, TWO_PI);
  ctx.fill();

  ctx.fillStyle = '#ffe278';
  ctx.beginPath();
  ctx.arc(lx, ly, Math.max(0.6, s * 0.14), 0, TWO_PI);
  ctx.fill();
}

function drawFlowerPot(ctx, x, y, size, scale, theme) {
  const s = size * 0.14 * scale;
  ctx.fillStyle = '#c45b3e';
  ctx.fillRect(x - s * 0.24, y - s * 0.24, s * 0.48, s * 0.3);
  ctx.fillStyle = '#5a8e48';
  ctx.beginPath();
  ctx.arc(x, y - s * 0.34, Math.max(0.6, s * 0.26), 0, TWO_PI);
  ctx.fill();
  ctx.fillStyle = (theme && theme.wildflowers && theme.wildflowers[2]) || '#f29cb0';
  ctx.beginPath();
  ctx.arc(x - s * 0.08, y - s * 0.4, Math.max(0.5, s * 0.12), 0, TWO_PI);
  ctx.arc(x + s * 0.1, y - s * 0.34, Math.max(0.5, s * 0.11), 0, TWO_PI);
  ctx.fill();
}

function drawVillageChapel(ctx, x, y, size, scale, theme) {
  const s = size * 0.22 * scale;
  const cot = theme.cottage;
  ctx.fillStyle = 'rgba(34, 38, 52, 0.32)';
  ctx.beginPath();
  ctx.ellipse(x + s * 0.18, y + s * 0.12, Math.max(0.5, s * 0.92), Math.max(0.5, s * 0.36), 0, 0, TWO_PI);
  ctx.fill();

  // Nave body
  ctx.fillStyle = cot.wall;
  ctx.fillRect(x - s * 0.72, y - s * 0.68, s * 1.12, s * 0.68);
  ctx.strokeStyle = cot.timber;
  ctx.lineWidth = Math.max(0.8, s * 0.065);
  ctx.strokeRect(x - s * 0.72, y - s * 0.68, s * 1.12, s * 0.68);

  // Nave roof (terracotta)
  ctx.fillStyle = cot.roofs[0] || '#c83e32';
  ctx.beginPath();
  ctx.moveTo(x - s * 0.8, y - s * 0.66);
  ctx.lineTo(x - s * 0.2, y - s * 1.14);
  ctx.lineTo(x + s * 0.42, y - s * 0.66);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = cot.roofOutline || '#4a2420';
  ctx.stroke();

  // Tall whitewashed bell-tower on right
  const tx = x + s * 0.34;
  ctx.fillStyle = cot.wall;
  ctx.fillRect(tx - s * 0.28, y - s * 1.32, s * 0.56, s * 1.32);
  ctx.fillStyle = cot.shade;
  ctx.fillRect(tx + s * 0.08, y - s * 1.32, s * 0.2, s * 1.32);
  ctx.strokeStyle = cot.timber;
  ctx.strokeRect(tx - s * 0.28, y - s * 1.32, s * 0.56, s * 1.32);

  // Arched belfry window + golden bell dot
  ctx.fillStyle = '#3b4252';
  ctx.beginPath();
  ctx.roundRect(tx - s * 0.11, y - s * 1.16, s * 0.22, s * 0.3, [s * 0.11, s * 0.11, 0, 0]);
  ctx.fill();
  ctx.fillStyle = '#f2c852';
  ctx.beginPath();
  ctx.arc(tx, y - s * 0.96, Math.max(0.5, s * 0.06), 0, TWO_PI);
  ctx.fill();

  // Tall slate-blue spire
  ctx.fillStyle = cot.roofs[1] || '#3f5d84';
  ctx.beginPath();
  ctx.moveTo(tx - s * 0.34, y - s * 1.3);
  ctx.lineTo(tx, y - s * 2.02);
  ctx.lineTo(tx + s * 0.34, y - s * 1.3);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = cot.roofOutline || '#2e384c';
  ctx.stroke();

  // Golden finial cross
  ctx.strokeStyle = '#f2c852';
  ctx.lineWidth = Math.max(0.8, s * 0.055);
  ctx.beginPath();
  ctx.moveTo(tx, y - s * 2.02);
  ctx.lineTo(tx, y - s * 2.24);
  ctx.moveTo(tx - s * 0.09, y - s * 2.15);
  ctx.lineTo(tx + s * 0.09, y - s * 2.15);
  ctx.stroke();
}

function drawRedBarn(ctx, x, y, size, scale, theme) {
  const s = size * 0.18 * scale;
  const w = s * 1.38;
  const h = s * 0.86;
  const f = theme.field;

  ctx.fillStyle = 'rgba(92, 58, 18, 0.28)';
  ctx.beginPath();
  ctx.ellipse(x + s * 0.2, y + s * 0.14, Math.max(0.5, w * 0.72), Math.max(0.5, s * 0.32), 0, 0, TWO_PI);
  ctx.fill();

  // Crimson wooden barn walls
  ctx.fillStyle = f.barn || '#b83c2e';
  ctx.fillRect(x - w * 0.5, y - h, w, h);
  ctx.fillStyle = 'rgba(42, 16, 12, 0.18)';
  ctx.fillRect(x + w * 0.18, y - h, w * 0.32, h);

  // Gambrel barn roof
  ctx.fillStyle = '#54463e';
  ctx.beginPath();
  ctx.moveTo(x - w * 0.62, y - h * 0.88);
  ctx.lineTo(x - w * 0.36, y - h * 1.44);
  ctx.lineTo(x, y - h * 1.72);
  ctx.lineTo(x + w * 0.36, y - h * 1.44);
  ctx.lineTo(x + w * 0.62, y - h * 0.88);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#362b24';
  ctx.lineWidth = Math.max(0.8, s * 0.07);
  ctx.stroke();

  // Crisp white X-braced barn doors
  const dw = w * 0.42;
  const dh = h * 0.62;
  ctx.strokeStyle = f.barnTrim || '#fbf5ea';
  ctx.lineWidth = Math.max(0.85, s * 0.075);
  ctx.strokeRect(x - dw * 0.5, y - dh, dw, dh);
  ctx.beginPath();
  ctx.moveTo(x - dw * 0.5, y - dh);
  ctx.lineTo(x + dw * 0.5, y);
  ctx.moveTo(x + dw * 0.5, y - dh);
  ctx.lineTo(x - dw * 0.5, y);
  ctx.stroke();

  // Little split-rail fence wing beside barn
  const fx = x + w * 0.56;
  ctx.strokeStyle = '#7c5634';
  ctx.lineWidth = Math.max(0.9, s * 0.075);
  ctx.beginPath();
  ctx.moveTo(fx, y - s * 0.18);
  ctx.lineTo(fx + s * 0.55, y - s * 0.18);
  ctx.moveTo(fx, y - s * 0.36);
  ctx.lineTo(fx + s * 0.55, y - s * 0.36);
  ctx.moveTo(fx + s * 0.25, y + s * 0.04);
  ctx.lineTo(fx + s * 0.25, y - s * 0.44);
  ctx.moveTo(fx + s * 0.52, y + s * 0.04);
  ctx.lineTo(fx + s * 0.52, y - s * 0.44);
  ctx.stroke();
}

function drawScarecrow(ctx, x, y, size, scale) {
  const s = size * 0.15 * scale;
  ctx.fillStyle = 'rgba(92, 62, 18, 0.22)';
  ctx.beginPath();
  ctx.ellipse(x + s * 0.12, y + s * 0.1, Math.max(0.5, s * 0.38), Math.max(0.5, s * 0.16), 0, 0, TWO_PI);
  ctx.fill();

  // Wooden post & outstretched arms
  ctx.strokeStyle = '#6c492c';
  ctx.lineWidth = Math.max(1.0, s * 0.1);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.05);
  ctx.lineTo(x, y - s * 0.92);
  ctx.moveTo(x - s * 0.48, y - s * 0.62);
  ctx.lineTo(x + s * 0.48, y - s * 0.62);
  ctx.stroke();

  // Patchwork coat
  ctx.fillStyle = '#48688c';
  ctx.fillRect(x - s * 0.2, y - s * 0.66, s * 0.4, s * 0.36);

  // Burlap head & straw hat
  ctx.fillStyle = '#e8cf9c';
  ctx.beginPath();
  ctx.arc(x, y - s * 0.84, Math.max(0.6, s * 0.18), 0, TWO_PI);
  ctx.fill();
  ctx.fillStyle = '#d99e32';
  ctx.beginPath();
  ctx.ellipse(x, y - s * 0.96, Math.max(0.6, s * 0.34), Math.max(0.5, s * 0.09), 0, 0, TWO_PI);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - s * 0.18, y - s * 0.96);
  ctx.lineTo(x, y - s * 1.24);
  ctx.lineTo(x + s * 0.18, y - s * 0.96);
  ctx.closePath();
  ctx.fill();
}

function drawWindmill(ctx, x, y, size, scale, phase, now, theme) {
  const s = size * 0.175 * scale;
  // Shadow
  ctx.fillStyle = 'rgba(84, 62, 24, 0.25)';
  ctx.beginPath();
  ctx.ellipse(x + s * 0.25, y + s * 0.12, Math.max(0.5, s * 0.58), Math.max(0.5, s * 0.25), 0, 0, TWO_PI);
  ctx.fill();

  // Tapered timber tower
  ctx.fillStyle = '#f2e6cf';
  ctx.beginPath();
  ctx.moveTo(x - s * 0.42, y + s * 0.06);
  ctx.lineTo(x - s * 0.25, y - s * 1.15);
  ctx.lineTo(x + s * 0.25, y - s * 1.15);
  ctx.lineTo(x + s * 0.42, y + s * 0.06);
  ctx.closePath();
  ctx.fill();

  // Sunlit warm left-edge highlight along tower
  ctx.fillStyle = 'rgba(255, 250, 232, 0.52)';
  ctx.beginPath();
  ctx.moveTo(x - s * 0.4, y + s * 0.04);
  ctx.lineTo(x - s * 0.24, y - s * 1.13);
  ctx.lineTo(x - s * 0.08, y - s * 1.13);
  ctx.lineTo(x - s * 0.16, y + s * 0.04);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#75563b';
  ctx.lineWidth = Math.max(0.75, s * 0.065);
  ctx.stroke();

  // Roof cap + warm sunlit rim arc
  ctx.fillStyle = theme.field.windmillCap;
  ctx.beginPath();
  ctx.arc(x, y - s * 1.12, Math.max(0.5, s * 0.3), Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 244, 212, 0.58)';
  ctx.lineWidth = Math.max(0.7, s * 0.055);
  ctx.beginPath();
  ctx.arc(x, y - s * 1.12, Math.max(0.5, s * 0.27), Math.PI * 1.08, Math.PI * 1.62);
  ctx.stroke();

  // Rotating 4-blade canvas sails with gentle breeze gust & ±0.6px sway
  const hubY = y - s * 1.05;
  const gust = Math.sin((now || 0) * 0.0014 + phase) * 0.08;
  const sailSway = Math.sin((now || 0) * 0.0026 + phase + x * 0.03) * 0.55;
  const angle = phase + (now || 0) * 0.0012 + gust;
  ctx.save();
  ctx.translate(x + sailSway * 0.4, hubY);
  ctx.rotate(angle);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.strokeStyle = '#75573c';
    ctx.lineWidth = Math.max(1, s * 0.09);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -s * 0.96);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 250, 238, 0.94)';
    ctx.fillRect(s * 0.04, -s * 0.92, s * 0.26, s * 0.68);
    // Warm sunlit sail edge
    ctx.fillStyle = 'rgba(255, 242, 198, 0.55)';
    ctx.fillRect(s * 0.04, -s * 0.92, s * 0.07, s * 0.68);
  }
  ctx.fillStyle = '#75573c';
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(0.5, s * 0.12), 0, TWO_PI);
  ctx.fill();
  ctx.restore();
}

function drawRiverNetwork(ctx, cx, cy, size, riverDirs, now, theme, seed = 1) {
  if (riverDirs.length === 0) return;

  const rv = theme.river;
  const rand = mulberry32(hashSeed(seed, 503));
  const bankWidth = size * 0.36;
  const waterWidth = size * 0.25;
  const deepWidth = size * 0.165;
  const innerWidth = size * 0.095;
  const center = { x: cx, y: cy };

  const edgePoints = riverDirs.map((d) => ({
    x: cx + UNIT_EDGE_MIDS[d].x * size * 1.04,
    y: cy + UNIT_EDGE_MIDS[d].y * size * 1.04
  }));

  const curves = [];
  if (edgePoints.length === 1) {
    const p0 = edgePoints[0];
    curves.push({ p0, p1: { x: (p0.x + cx) * 0.5, y: (p0.y + cy) * 0.5 }, p2: center });
  } else if (edgePoints.length === 2) {
    curves.push({ p0: edgePoints[0], p1: center, p2: edgePoints[1] });
  } else {
    for (let i = 0; i < edgePoints.length; i++) {
      const p0 = edgePoints[i];
      curves.push({ p0, p1: { x: (p0.x + cx) * 0.5, y: (p0.y + cy) * 0.5 }, p2: center });
    }
  }

  const drawPaths = (strokeStyle, lineWidth, dash = null, dashOffset = 0) => {
    ctx.save();
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (dash) {
      ctx.setLineDash(dash);
      ctx.lineDashOffset = dashOffset;
    }
    for (const c of curves) {
      ctx.beginPath();
      ctx.moveTo(c.p0.x, c.p0.y);
      ctx.quadraticCurveTo(c.p1.x, c.p1.y, c.p2.x, c.p2.y);
      ctx.stroke();
    }
    ctx.restore();
  };

  // Pebbled / sandy banks
  drawPaths(rv.bank, bankWidth);

  // Pebbled shallows along bank edges
  ctx.save();
  for (const c of curves) {
    for (let i = 0; i < 6; i++) {
      const t = 0.16 + rand() * 0.68;
      const sp = sampleQuadBezier(c.p0, c.p1, c.p2, t);
      const len = Math.hypot(sp.dx, sp.dy) || 1;
      const nx = -sp.dy / len;
      const ny = sp.dx / len;
      const side = rand() > 0.5 ? 1 : -1;
      const dist = waterWidth * 0.52 + rand() * (bankWidth - waterWidth) * 0.36;
      ctx.fillStyle = i % 2 === 0 ? (rv.bankDark || '#a49b82') : 'rgba(248, 244, 234, 0.72)';
      ctx.beginPath();
      ctx.arc(sp.x + nx * side * dist, sp.y + ny * side * dist, Math.max(0.8, size * (0.018 + rand() * 0.014)), 0, TWO_PI);
      ctx.fill();
    }
  }
  ctx.restore();

  // Layered cerulean/turquoise water: outer water -> deeper center channel -> bright sunlit core
  drawPaths(rv.water, waterWidth);
  drawPaths(rv.deep || rv.water, deepWidth);
  drawPaths(rv.inner, innerWidth);

  // Cozy spring pond if single-edge river
  if (edgePoints.length === 1) {
    ctx.fillStyle = rv.bank;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(0.5, size * 0.25), 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = rv.water;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(0.5, size * 0.19), 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = rv.deep || rv.water;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(0.5, size * 0.14), 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = rv.pondHi;
    ctx.beginPath();
    ctx.arc(cx - size * 0.03, cy - size * 0.03, Math.max(0.5, size * 0.095), 0, TWO_PI);
    ctx.fill();
  }

  // Animated gentle water shimmer streaks
  const shimmerOffset = -((now || 0) * 0.018);
  drawPaths(
    rv.shimmer,
    Math.max(1.2, size * 0.036),
    [size * 0.12, size * 0.24],
    shimmerOffset
  );

  // Floating lily pads with occasional tiny pink blooms
  ctx.save();
  const lilyCount = 1 + Math.floor(rand() * 3);
  for (let i = 0; i < lilyCount; i++) {
    const c = curves[i % curves.length];
    const sp = sampleQuadBezier(c.p0, c.p1, c.p2, 0.25 + rand() * 0.5);
    const len = Math.hypot(sp.dx, sp.dy) || 1;
    const nx = -sp.dy / len;
    const ny = sp.dx / len;
    const off = (rand() - 0.5) * waterWidth * 0.52;
    const lx = sp.x + nx * off;
    const ly = sp.y + ny * off;
    const lr = Math.max(1.2, size * (0.036 + rand() * 0.014));
    const notch = rand() * TWO_PI;

    // Subtle animated concentric water ripple ring around lily pad
    const ripplePhase = wrap01((now || 0) * 0.00042 + i * 0.37 + seed * 0.13);
    const rippleAlpha = Math.sin(ripplePhase * Math.PI) * 0.34;
    if (rippleAlpha > 0.02) {
      ctx.strokeStyle = `rgba(235, 252, 255, ${rippleAlpha.toFixed(3)})`;
      ctx.lineWidth = Math.max(0.65, size * 0.013);
      ctx.beginPath();
      ctx.arc(lx, ly, Math.max(0.5, lr * (1.18 + ripplePhase * 1.15)), 0, TWO_PI);
      ctx.stroke();
    }

    ctx.fillStyle = rv.lily || '#549654';
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.arc(lx, ly, lr, notch + 0.35, notch + TWO_PI - 0.35);
    ctx.closePath();
    ctx.fill();
    if (rand() < 0.45) {
      ctx.fillStyle = rv.lilyBloom || '#f9b8ca';
      ctx.beginPath();
      ctx.arc(lx, ly, Math.max(0.6, lr * 0.44), 0, TWO_PI);
      ctx.fill();
    }
  }

  // Bank reeds & cattails
  const reedClusters = 2 + Math.floor(rand() * 2);
  for (let i = 0; i < reedClusters; i++) {
    const c = curves[i % curves.length];
    const sp = sampleQuadBezier(c.p0, c.p1, c.p2, 0.22 + rand() * 0.56);
    const len = Math.hypot(sp.dx, sp.dy) || 1;
    const nx = -sp.dy / len;
    const ny = sp.dx / len;
    const side = i % 2 === 0 ? 1 : -1;
    const rx = sp.x + nx * side * (waterWidth * 0.62);
    const ry = sp.y + ny * side * (waterWidth * 0.62);
    ctx.strokeStyle = '#4e7c44';
    ctx.lineWidth = Math.max(0.9, size * 0.018);
    ctx.lineCap = 'round';
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.moveTo(rx + k * size * 0.018, ry);
      ctx.lineTo(rx + k * size * 0.026, ry - size * (0.08 + (k === 0 ? 0.025 : 0)));
      ctx.stroke();
    }
    // Tiny brown cattail head
    ctx.fillStyle = '#6c482e';
    ctx.beginPath();
    ctx.ellipse(rx, ry - size * 0.095, Math.max(0.6, size * 0.014), Math.max(0.8, size * 0.028), 0, 0, TWO_PI);
    ctx.fill();
  }

  // Occasional tiny wooden footbridge across narrow 2-edge bends
  if (edgePoints.length === 2 && rand() < 0.36) {
    const c = curves[0];
    const sp = sampleQuadBezier(c.p0, c.p1, c.p2, 0.5);
    const angle = Math.atan2(sp.dy, sp.dx);
    const bridgeLen = bankWidth * 0.92;
    const bridgeW = size * 0.13;
    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.rotate(angle + Math.PI * 0.5);
    // Bridge shadow on water
    ctx.fillStyle = 'rgba(22, 48, 66, 0.28)';
    ctx.fillRect(-bridgeLen * 0.5 + 1.5, -bridgeW * 0.5 + 2.2, bridgeLen, bridgeW);
    // Wooden deck planks
    ctx.fillStyle = '#9e7248';
    ctx.fillRect(-bridgeLen * 0.5, -bridgeW * 0.5, bridgeLen, bridgeW);
    ctx.strokeStyle = '#6c492c';
    ctx.lineWidth = Math.max(0.7, size * 0.014);
    for (let px = -bridgeLen * 0.4; px <= bridgeLen * 0.4; px += size * 0.055) {
      ctx.beginPath();
      ctx.moveTo(px, -bridgeW * 0.5);
      ctx.lineTo(px, bridgeW * 0.5);
      ctx.stroke();
    }
    // Crisp wooden handrails
    ctx.strokeStyle = '#5e3d24';
    ctx.lineWidth = Math.max(1.1, size * 0.022);
    ctx.beginPath();
    ctx.moveTo(-bridgeLen * 0.5, -bridgeW * 0.5);
    ctx.lineTo(bridgeLen * 0.5, -bridgeW * 0.5);
    ctx.moveTo(-bridgeLen * 0.5, bridgeW * 0.5);
    ctx.lineTo(bridgeLen * 0.5, bridgeW * 0.5);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function drawRailNetwork(ctx, cx, cy, size, railDirs, seed = 1) {
  if (railDirs.length === 0) return;

  const rand = mulberry32(hashSeed(seed, 719));
  const center = { x: cx, y: cy };
  const edgePoints = railDirs.map((d) => ({
    x: cx + UNIT_EDGE_MIDS[d].x * size * 1.04,
    y: cy + UNIT_EDGE_MIDS[d].y * size * 1.04
  }));

  const curves = [];
  if (edgePoints.length === 1) {
    const p0 = edgePoints[0];
    curves.push({
      p0,
      p1: { x: (p0.x + center.x) * 0.5, y: (p0.y + center.y) * 0.5 },
      p2: center
    });
  } else if (edgePoints.length === 2) {
    curves.push({ p0: edgePoints[0], p1: center, p2: edgePoints[1] });
  } else {
    for (let i = 0; i < edgePoints.length; i++) {
      const p0 = edgePoints[i];
      curves.push({
        p0,
        p1: { x: (p0.x + center.x) * 0.5, y: (p0.y + center.y) * 0.5 },
        p2: center
      });
    }
  }

  ctx.save();
  // Crushed-stone gravel ballast embankment (shaded outer lip + lighter crushed gravel)
  ctx.strokeStyle = '#7e7974';
  ctx.lineWidth = size * 0.255;
  ctx.lineCap = 'round';
  for (const c of curves) {
    ctx.beginPath();
    ctx.moveTo(c.p0.x, c.p0.y);
    ctx.quadraticCurveTo(c.p1.x, c.p1.y, c.p2.x, c.p2.y);
    ctx.stroke();
  }

  ctx.strokeStyle = '#aba69e';
  ctx.lineWidth = size * 0.21;
  for (const c of curves) {
    ctx.beginPath();
    ctx.moveTo(c.p0.x, c.p0.y);
    ctx.quadraticCurveTo(c.p1.x, c.p1.y, c.p2.x, c.p2.y);
    ctx.stroke();
  }

  // Crushed gravel stone speckles
  for (const c of curves) {
    for (let i = 0; i < 10; i++) {
      const sp = sampleQuadBezier(c.p0, c.p1, c.p2, 0.1 + rand() * 0.8);
      const len = Math.hypot(sp.dx, sp.dy) || 1;
      const nx = -sp.dy / len;
      const ny = sp.dx / len;
      const off = (rand() - 0.5) * size * 0.18;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(84, 80, 76, 0.45)' : 'rgba(232, 228, 220, 0.52)';
      ctx.beginPath();
      ctx.arc(sp.x + nx * off, sp.y + ny * off, Math.max(0.6, size * 0.014), 0, TWO_PI);
      ctx.fill();
    }
  }

  // Crisp wooden sleepers perpendicular to curve
  const sleeperHalf = size * 0.098;
  for (const c of curves) {
    const steps = edgePoints.length === 2 ? 12 : 7;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const s = sampleQuadBezier(c.p0, c.p1, c.p2, t);
      const len = Math.hypot(s.dx, s.dy) || 1;
      const nx = -s.dy / len;
      const ny = s.dx / len;
      ctx.strokeStyle = '#68482e';
      ctx.lineWidth = Math.max(1.7, size * 0.044);
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.moveTo(s.x - nx * sleeperHalf, s.y - ny * sleeperHalf);
      ctx.lineTo(s.x + nx * sleeperHalf, s.y + ny * sleeperHalf);
      ctx.stroke();
    }
  }

  // Gleaming twin steel rails
  const gauge = size * 0.052;
  for (const side of [-1, 1]) {
    for (const c of curves) {
      const segs = 14;
      ctx.strokeStyle = '#47505c';
      ctx.lineWidth = Math.max(1.3, size * 0.03);
      ctx.beginPath();
      for (let i = 0; i <= segs; i++) {
        const s = sampleQuadBezier(c.p0, c.p1, c.p2, i / segs);
        const len = Math.hypot(s.dx, s.dy) || 1;
        const nx = (-s.dy / len) * gauge * side;
        const ny = (s.dx / len) * gauge * side;
        if (i === 0) ctx.moveTo(s.x + nx, s.y + ny);
        else ctx.lineTo(s.x + nx, s.y + ny);
      }
      ctx.stroke();

      // Bright metallic rail specular highlight
      ctx.strokeStyle = 'rgba(232, 240, 248, 0.78)';
      ctx.lineWidth = Math.max(0.65, size * 0.012);
      ctx.stroke();
    }
  }

  // Occasional miniature red/white crossing post or semaphore signal alongside the track
  if (curves.length > 0 && rand() < 0.45) {
    const c = curves[0];
    const sp = sampleQuadBezier(c.p0, c.p1, c.p2, 0.42 + rand() * 0.2);
    const len = Math.hypot(sp.dx, sp.dy) || 1;
    const nx = -sp.dy / len;
    const ny = sp.dx / len;
    const side = rand() > 0.5 ? 1 : -1;
    const px = sp.x + nx * side * size * 0.16;
    const py = sp.y + ny * side * size * 0.16;
    const ph = size * 0.22;

    // Post shadow
    ctx.fillStyle = 'rgba(34, 34, 42, 0.25)';
    ctx.beginPath();
    ctx.ellipse(px + size * 0.02, py + size * 0.015, Math.max(0.5, size * 0.045), Math.max(0.5, size * 0.02), 0, 0, TWO_PI);
    ctx.fill();

    // Striped red/white signal mast
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1.3, size * 0.028);
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px, py - ph);
    ctx.stroke();
    ctx.strokeStyle = '#c83e32';
    ctx.setLineDash([Math.max(1.5, size * 0.04), Math.max(1.5, size * 0.04)]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Semaphore signal arm
    ctx.fillStyle = '#d43c32';
    ctx.fillRect(px, py - ph * 0.92, size * 0.1, Math.max(1.5, size * 0.036));
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(px + size * 0.055, py - ph * 0.92, size * 0.022, Math.max(1.5, size * 0.036));
  }

  // Little wooden buffer stop for 1-edge rail dead end
  if (edgePoints.length === 1) {
    ctx.fillStyle = '#7c5234';
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(0.5, size * 0.082), 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = '#c83e32';
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(0.5, size * 0.042), 0, TWO_PI);
    ctx.fill();
  }
  ctx.restore();
}

// ============================================================================
// Bespoke 2.5D Landmark Illustrations & Golden Shimmer Ring
// ============================================================================

function drawLandmarkShimmerRing(ctx, cx, cy, size, seed, now) {
  const pulse = 0.72 + 0.28 * Math.sin((now || 0) * 0.0036 + (seed || 0) * 0.13);
  const outerR = Math.max(0.5, size * 0.48);
  const ringR = Math.max(0.5, size * (0.38 + 0.025 * pulse));

  ctx.save();
  // Warm golden radial aura on the tile floor
  const glow = ctx.createRadialGradient(cx, cy, Math.max(0.5, size * 0.06), cx, cy, outerR);
  glow.addColorStop(0, `rgba(255, 232, 132, ${(0.34 * pulse).toFixed(3)})`);
  glow.addColorStop(0.65, `rgba(244, 198, 72, ${(0.18 * pulse).toFixed(3)})`);
  glow.addColorStop(1, 'rgba(244, 198, 72, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, TWO_PI);
  ctx.fill();

  // Crisp subtle golden shimmer ring
  ctx.strokeStyle = `rgba(242, 192, 62, ${(0.58 * pulse).toFixed(3)})`;
  ctx.lineWidth = Math.max(1.2, size * 0.032);
  ctx.beginPath();
  ctx.arc(cx, cy, ringR, 0, TWO_PI);
  ctx.stroke();

  // Orbiting tiny golden highlight arc
  const arcPhase = wrap01((now || 0) * 0.00028 + (seed || 0) * 0.07) * TWO_PI;
  ctx.strokeStyle = `rgba(255, 250, 212, ${(0.78 * pulse).toFixed(3)})`;
  ctx.lineWidth = Math.max(1, size * 0.024);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, ringR, arcPhase, arcPhase + 0.85);
  ctx.stroke();
  ctx.restore();
}

function drawLandmarkWindmill(ctx, cx, cy, size, seed, now, theme) {
  const s = size * 0.34;
  const baseY = cy + size * 0.24;

  // Soft ground shadow
  ctx.fillStyle = 'rgba(64, 48, 30, 0.26)';
  ctx.beginPath();
  ctx.ellipse(cx + s * 0.2, baseY + s * 0.06, s * 0.72, s * 0.28, 0, 0, TWO_PI);
  ctx.fill();

  // Stone base plinth
  ctx.fillStyle = '#9a8f7e';
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.56, baseY);
  ctx.lineTo(cx - s * 0.48, baseY - s * 0.38);
  ctx.lineTo(cx + s * 0.48, baseY - s * 0.38);
  ctx.lineTo(cx + s * 0.56, baseY);
  ctx.closePath();
  ctx.fill();

  // Tapered cream plaster & timber tower
  ctx.fillStyle = '#f5ead6';
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.48, baseY - s * 0.36);
  ctx.lineTo(cx - s * 0.3, baseY - s * 1.48);
  ctx.lineTo(cx + s * 0.3, baseY - s * 1.48);
  ctx.lineTo(cx + s * 0.48, baseY - s * 0.36);
  ctx.closePath();
  ctx.fill();

  // Right-side shading
  ctx.fillStyle = 'rgba(180, 156, 126, 0.38)';
  ctx.beginPath();
  ctx.moveTo(cx + s * 0.06, baseY - s * 1.48);
  ctx.lineTo(cx + s * 0.3, baseY - s * 1.48);
  ctx.lineTo(cx + s * 0.48, baseY - s * 0.36);
  ctx.lineTo(cx + s * 0.14, baseY - s * 0.36);
  ctx.closePath();
  ctx.fill();

  // Half-timber horizontal bands & outline
  ctx.strokeStyle = '#7c5b3e';
  ctx.lineWidth = Math.max(0.9, s * 0.075);
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.48, baseY - s * 0.36);
  ctx.lineTo(cx - s * 0.3, baseY - s * 1.48);
  ctx.lineTo(cx + s * 0.3, baseY - s * 1.48);
  ctx.lineTo(cx + s * 0.48, baseY - s * 0.36);
  ctx.closePath();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx - s * 0.42, baseY - s * 0.72);
  ctx.lineTo(cx + s * 0.42, baseY - s * 0.72);
  ctx.moveTo(cx - s * 0.36, baseY - s * 1.12);
  ctx.lineTo(cx + s * 0.36, baseY - s * 1.12);
  ctx.stroke();

  // Arched wooden door + warm window
  ctx.fillStyle = '#6f4b30';
  ctx.beginPath();
  ctx.roundRect(cx - s * 0.14, baseY - s * 0.42, s * 0.28, s * 0.42, [s * 0.14, s * 0.14, 0, 0]);
  ctx.fill();
  ctx.fillStyle = '#ffd666';
  ctx.fillRect(cx - s * 0.1, baseY - s * 0.98, s * 0.2, s * 0.2);

  // Conical roof cap
  ctx.fillStyle = (theme && theme.field && theme.field.windmillCap) || '#be5a42';
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.38, baseY - s * 1.44);
  ctx.quadraticCurveTo(cx, baseY - s * 1.98, cx + s * 0.38, baseY - s * 1.44);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#723a29';
  ctx.lineWidth = Math.max(0.8, s * 0.06);
  ctx.stroke();

  // 4 rotating wooden lattice sails
  const hubX = cx;
  const hubY = baseY - s * 1.42;
  const phase = wrap01((now || 0) * 0.00022 + (seed || 0) * 0.11) * TWO_PI;

  ctx.save();
  ctx.translate(hubX, hubY);
  ctx.rotate(phase);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    // Main wooden spar
    ctx.strokeStyle = '#6e4c30';
    ctx.lineWidth = Math.max(1.2, s * 0.085);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -s * 1.16);
    ctx.stroke();

    // Cream sail cloth backing
    ctx.fillStyle = 'rgba(255, 250, 234, 0.9)';
    ctx.fillRect(s * 0.05, -s * 1.12, s * 0.32, s * 0.8);

    // Wooden lattice frame & cross-rungs
    ctx.strokeStyle = '#8b6340';
    ctx.lineWidth = Math.max(0.7, s * 0.045);
    ctx.strokeRect(s * 0.05, -s * 1.12, s * 0.32, s * 0.8);
    for (let r = 1; r <= 3; r++) {
      const ry = -s * 0.32 - (s * 0.8 * r) / 4;
      ctx.beginPath();
      ctx.moveTo(s * 0.05, ry);
      ctx.lineTo(s * 0.37, ry);
      ctx.stroke();
    }
  }
  // Golden center hub boss
  ctx.fillStyle = '#e5b246';
  ctx.strokeStyle = '#6e4c30';
  ctx.lineWidth = Math.max(0.8, s * 0.06);
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(0.5, s * 0.14), 0, TWO_PI);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawLandmarkAncientOak(ctx, cx, cy, size, seed, now) {
  const s = size * 0.36;
  const baseY = cy + size * 0.24;

  // Wide dappled canopy shadow
  ctx.fillStyle = 'rgba(34, 52, 34, 0.26)';
  ctx.beginPath();
  ctx.ellipse(cx + s * 0.12, baseY + s * 0.06, s * 0.98, s * 0.38, 0, 0, TWO_PI);
  ctx.fill();

  // Grand gnarled trunk with flared roots
  ctx.fillStyle = '#6c4930';
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.54, baseY + s * 0.05);
  ctx.quadraticCurveTo(cx - s * 0.28, baseY - s * 0.16, cx - s * 0.24, baseY - s * 0.72);
  ctx.lineTo(cx - s * 0.42, baseY - s * 0.96);
  ctx.lineTo(cx + s * 0.4, baseY - s * 0.94);
  ctx.lineTo(cx + s * 0.24, baseY - s * 0.7);
  ctx.quadraticCurveTo(cx + s * 0.3, baseY - s * 0.16, cx + s * 0.56, baseY + s * 0.04);
  ctx.quadraticCurveTo(cx + s * 0.14, baseY - s * 0.04, cx, baseY + s * 0.08);
  ctx.quadraticCurveTo(cx - s * 0.16, baseY - s * 0.04, cx - s * 0.54, baseY + s * 0.05);
  ctx.closePath();
  ctx.fill();

  // Warm bark highlight & hollow knot
  ctx.strokeStyle = '#926745';
  ctx.lineWidth = Math.max(0.9, s * 0.065);
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.12, baseY - s * 0.12);
  ctx.quadraticCurveTo(cx - s * 0.14, baseY - s * 0.45, cx - s * 0.08, baseY - s * 0.72);
  ctx.stroke();

  ctx.fillStyle = '#3d281a';
  ctx.beginPath();
  ctx.ellipse(cx + s * 0.04, baseY - s * 0.34, Math.max(0.5, s * 0.08), Math.max(0.5, s * 0.11), 0, 0, TWO_PI);
  ctx.fill();

  // Layered lush golden-emerald canopy puffs
  const darkPuffs = [
    { x: -0.58, y: -0.96, r: 0.46 },
    { x: 0.58, y: -0.94, r: 0.45 },
    { x: 0, y: -0.88, r: 0.56 }
  ];
  ctx.fillStyle = '#2d6844';
  for (const p of darkPuffs) {
    ctx.beginPath();
    ctx.arc(cx + p.x * s, baseY + p.y * s, Math.max(0.5, p.r * s), 0, TWO_PI);
    ctx.fill();
  }

  const midPuffs = [
    { x: -0.48, y: -1.24, r: 0.46 },
    { x: 0.48, y: -1.22, r: 0.45 },
    { x: 0, y: -1.36, r: 0.54 }
  ];
  ctx.fillStyle = '#489352';
  for (const p of midPuffs) {
    ctx.beginPath();
    ctx.arc(cx + p.x * s, baseY + p.y * s, Math.max(0.5, p.r * s), 0, TWO_PI);
    ctx.fill();
  }

  // Sunlit golden-emerald crown highlights
  const goldPuffs = [
    { x: -0.26, y: -1.46, r: 0.34 },
    { x: 0.24, y: -1.42, r: 0.3 },
    { x: -0.02, y: -1.62, r: 0.32 }
  ];
  ctx.fillStyle = '#a4c958';
  for (const p of goldPuffs) {
    ctx.beginPath();
    ctx.arc(cx + p.x * s, baseY + p.y * s, Math.max(0.5, p.r * s), 0, TWO_PI);
    ctx.fill();
  }

  ctx.fillStyle = '#e7cf62';
  ctx.beginPath();
  ctx.arc(cx - s * 0.14, baseY - s * 1.66, Math.max(0.5, s * 0.2), 0, TWO_PI);
  ctx.fill();

  // Softly twinkling golden firefly dots around the canopy
  const tBase = (now || 0) * 0.00055 + (seed || 0) * 0.17;
  for (let i = 0; i < 6; i++) {
    const phase = wrap01(tBase + i / 6);
    const orbit = (i * 1.15) + phase * TWO_PI;
    const fx = cx + Math.cos(orbit) * s * (0.68 + (i % 2) * 0.24);
    const fy = baseY - s * 1.24 + Math.sin(orbit * 1.3 + i) * s * 0.44;
    const twinkle = 0.25 + 0.75 * Math.sin(phase * Math.PI);
    const haloR = Math.max(0.5, s * (0.13 + 0.06 * twinkle));
    ctx.fillStyle = `rgba(255, 232, 118, ${(0.38 * twinkle).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(fx, fy, haloR, 0, TWO_PI);
    ctx.fill();

    ctx.fillStyle = `rgba(255, 252, 214, ${(0.95 * twinkle).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(fx, fy, Math.max(0.5, s * 0.065), 0, TWO_PI);
    ctx.fill();
  }
}

function drawLandmarkWatermill(ctx, cx, cy, size, seed, now, theme) {
  const s = size * 0.34;
  const baseY = cy + size * 0.22;
  const cot = (theme && theme.cottage) || THEMES.spring.cottage;

  // Ground & water shadow
  ctx.fillStyle = 'rgba(42, 62, 74, 0.24)';
  ctx.beginPath();
  ctx.ellipse(cx + s * 0.05, baseY + s * 0.06, s * 0.96, s * 0.32, 0, 0, TWO_PI);
  ctx.fill();

  // Tiny shimmering millstream pool under wheel
  ctx.fillStyle = (theme && theme.river && theme.river.water) || '#57a6c4';
  ctx.beginPath();
  ctx.ellipse(cx + s * 0.5, baseY + s * 0.02, s * 0.48, s * 0.2, 0, 0, TWO_PI);
  ctx.fill();

  // Cozy cottage body (shifted slightly left)
  const houseX = cx - s * 0.22;
  const hw = s * 1.12;
  const hh = s * 0.76;

  ctx.fillStyle = cot.wall || '#f8f0e2';
  ctx.fillRect(houseX - hw * 0.5, baseY - hh, hw, hh);
  ctx.fillStyle = cot.shade || '#e5d8c3';
  ctx.fillRect(houseX + hw * 0.15, baseY - hh, hw * 0.35, hh);
  ctx.strokeStyle = cot.timber || '#7d5b40';
  ctx.lineWidth = Math.max(0.9, s * 0.065);
  ctx.strokeRect(houseX - hw * 0.5, baseY - hh, hw, hh);

  // Warm window & door
  ctx.fillStyle = '#ffd566';
  ctx.fillRect(houseX - hw * 0.34, baseY - hh * 0.65, hw * 0.24, hh * 0.32);
  ctx.fillStyle = cot.door || '#734f36';
  ctx.fillRect(houseX + hw * 0.04, baseY - hh * 0.5, hw * 0.18, hh * 0.5);

  // Chimney
  ctx.fillStyle = cot.chimney || '#b06d55';
  ctx.fillRect(houseX - hw * 0.34, baseY - hh * 1.62, hw * 0.16, hh * 0.54);

  // Cozy pitched roof
  ctx.fillStyle = (cot.roofs && cot.roofs[0]) || '#cc644a';
  ctx.beginPath();
  ctx.moveTo(houseX - hw * 0.64, baseY - hh * 0.92);
  ctx.lineTo(houseX, baseY - hh * 1.68);
  ctx.lineTo(houseX + hw * 0.64, baseY - hh * 0.92);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(78, 42, 32, 0.45)';
  ctx.lineWidth = Math.max(0.8, s * 0.055);
  ctx.stroke();

  // Rotating wooden waterwheel on the right wall
  const wheelX = cx + s * 0.5;
  const wheelY = baseY - s * 0.36;
  const wheelR = Math.max(0.5, s * 0.44);
  const wheelAngle = wrap01((now || 0) * 0.00035 + (seed || 0) * 0.09) * TWO_PI;

  ctx.save();
  ctx.translate(wheelX, wheelY);
  ctx.rotate(wheelAngle);

  // 8 wooden spokes & paddles
  ctx.strokeStyle = '#6f4b2f';
  ctx.lineWidth = Math.max(1.1, s * 0.07);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * wheelR * 1.12, Math.sin(a) * wheelR * 1.12);
    ctx.stroke();
  }

  // Outer wheel rim
  ctx.strokeStyle = '#8b603b';
  ctx.lineWidth = Math.max(1.4, s * 0.095);
  ctx.beginPath();
  ctx.arc(0, 0, wheelR, 0, TWO_PI);
  ctx.stroke();

  // Center axle hub
  ctx.fillStyle = '#d9a441';
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(0.5, s * 0.11), 0, TWO_PI);
  ctx.fill();
  ctx.restore();

  // Splashing tiny water droplets arcing off the bottom of the waterwheel
  const splashBase = (now || 0) * 0.0011 + (seed || 0) * 0.23;
  for (let i = 0; i < 5; i++) {
    const t = wrap01(splashBase + i / 5);
    const dir = (i % 2 === 0 ? 1 : -1) * (0.4 + (i * 0.18));
    const dx = wheelX + dir * t * s * 0.56;
    const dy = baseY + s * 0.02 - Math.sin(t * Math.PI) * s * 0.34;
    const alpha = Math.max(0, Math.sin(t * Math.PI) * 0.88);
    ctx.fillStyle = `rgba(232, 250, 255, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(dx, dy, Math.max(0.5, s * (0.075 * (1 - t * 0.35))), 0, TWO_PI);
    ctx.fill();
  }
}

function drawLandmarkStation(ctx, cx, cy, size, _seed, _now) {
  const s = size * 0.34;
  const baseY = cy + size * 0.22;

  // Platform shadow
  ctx.fillStyle = 'rgba(62, 48, 36, 0.24)';
  ctx.beginPath();
  ctx.ellipse(cx + s * 0.08, baseY + s * 0.08, s * 1.08, s * 0.3, 0, 0, TWO_PI);
  ctx.fill();

  // Stone platform base
  ctx.fillStyle = '#c8bfb0';
  ctx.fillRect(cx - s * 0.96, baseY - s * 0.12, s * 1.92, s * 0.18);
  ctx.fillStyle = '#9e9485';
  ctx.fillRect(cx - s * 0.96, baseY + s * 0.02, s * 1.92, s * 0.06);

  // Main charming station building
  const bw = s * 1.48;
  const bh = s * 0.82;
  ctx.fillStyle = '#f9efe0';
  ctx.fillRect(cx - bw * 0.5, baseY - bh - s * 0.1, bw, bh);
  ctx.fillStyle = '#e7d9c3';
  ctx.fillRect(cx + bw * 0.22, baseY - bh - s * 0.1, bw * 0.28, bh);
  ctx.strokeStyle = '#8b6a4e';
  ctx.lineWidth = Math.max(0.9, s * 0.06);
  ctx.strokeRect(cx - bw * 0.5, baseY - bh - s * 0.1, bw, bh);

  // Arched station windows & central entrance
  ctx.fillStyle = '#ffda72';
  for (const wx of [-0.46, 0.46]) {
    ctx.beginPath();
    ctx.roundRect(cx + wx * s - s * 0.12, baseY - s * 0.66, s * 0.24, s * 0.3, [s * 0.12, s * 0.12, 0, 0]);
    ctx.fill();
  }
  ctx.fillStyle = '#6e4c34';
  ctx.beginPath();
  ctx.roundRect(cx - s * 0.15, baseY - s * 0.56, s * 0.3, s * 0.44, [s * 0.14, s * 0.14, 0, 0]);
  ctx.fill();

  // Platform canopy awning + slender posts in front
  ctx.strokeStyle = '#6c5848';
  ctx.lineWidth = Math.max(0.9, s * 0.055);
  for (const px of [-0.78, -0.32, 0.32, 0.78]) {
    ctx.beginPath();
    ctx.moveTo(cx + px * s, baseY - s * 0.12);
    ctx.lineTo(cx + px * s, baseY - s * 0.54);
    ctx.stroke();
  }
  ctx.fillStyle = '#d46a4e';
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.96, baseY - s * 0.52);
  ctx.lineTo(cx - s * 0.84, baseY - s * 0.68);
  ctx.lineTo(cx + s * 0.84, baseY - s * 0.68);
  ctx.lineTo(cx + s * 0.96, baseY - s * 0.52);
  ctx.closePath();
  ctx.fill();

  // Terracotta pitched main roof
  ctx.fillStyle = '#c85b42';
  ctx.beginPath();
  ctx.moveTo(cx - bw * 0.58, baseY - bh - s * 0.08);
  ctx.lineTo(cx - bw * 0.38, baseY - bh - s * 0.52);
  ctx.lineTo(cx + bw * 0.38, baseY - bh - s * 0.52);
  ctx.lineTo(cx + bw * 0.58, baseY - bh - s * 0.08);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#7e3626';
  ctx.lineWidth = Math.max(0.8, s * 0.055);
  ctx.stroke();

  // Central gable dormer holding the tiny round station clock
  ctx.fillStyle = '#f9efe0';
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.32, baseY - bh - s * 0.08);
  ctx.lineTo(cx, baseY - bh - s * 0.66);
  ctx.lineTo(cx + s * 0.32, baseY - bh - s * 0.08);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#c85b42';
  ctx.lineWidth = Math.max(1.2, s * 0.085);
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.35, baseY - bh - s * 0.08);
  ctx.lineTo(cx, baseY - bh - s * 0.68);
  ctx.lineTo(cx + s * 0.35, baseY - bh - s * 0.08);
  ctx.stroke();

  // Tiny round station clock
  const clockY = baseY - bh - s * 0.28;
  const clockR = Math.max(0.5, s * 0.17);
  ctx.fillStyle = '#fffdf7';
  ctx.strokeStyle = '#b48224';
  ctx.lineWidth = Math.max(1, s * 0.06);
  ctx.beginPath();
  ctx.arc(cx, clockY, clockR, 0, TWO_PI);
  ctx.fill();
  ctx.stroke();

  // Clock hands (10:10 cozy smile)
  ctx.strokeStyle = '#3b3026';
  ctx.lineWidth = Math.max(0.8, s * 0.045);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, clockY);
  ctx.lineTo(cx - clockR * 0.48, clockY - clockR * 0.32);
  ctx.moveTo(cx, clockY);
  ctx.lineTo(cx + clockR * 0.56, clockY - clockR * 0.45);
  ctx.stroke();
}

function drawLandmarkTower(ctx, cx, cy, size, seed, now) {
  const s = size * 0.34;
  const baseY = cy + size * 0.26;

  // Ground shadow
  ctx.fillStyle = 'rgba(54, 46, 36, 0.28)';
  ctx.beginPath();
  ctx.ellipse(cx + s * 0.2, baseY + s * 0.05, s * 0.68, s * 0.25, 0, 0, TWO_PI);
  ctx.fill();

  // Tall tapered stone watchtower body
  ctx.fillStyle = '#cec6b8';
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.48, baseY);
  ctx.lineTo(cx - s * 0.34, baseY - s * 1.48);
  ctx.lineTo(cx + s * 0.34, baseY - s * 1.48);
  ctx.lineTo(cx + s * 0.48, baseY);
  ctx.closePath();
  ctx.fill();

  // Shaded right face for 2.5D volume
  ctx.fillStyle = '#afa696';
  ctx.beginPath();
  ctx.moveTo(cx + s * 0.08, baseY - s * 1.48);
  ctx.lineTo(cx + s * 0.34, baseY - s * 1.48);
  ctx.lineTo(cx + s * 0.48, baseY);
  ctx.lineTo(cx + s * 0.14, baseY);
  ctx.closePath();
  ctx.fill();

  // Stone outline & subtle masonry courses
  ctx.strokeStyle = '#736a5c';
  ctx.lineWidth = Math.max(0.9, s * 0.065);
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.48, baseY);
  ctx.lineTo(cx - s * 0.34, baseY - s * 1.48);
  ctx.lineTo(cx + s * 0.34, baseY - s * 1.48);
  ctx.lineTo(cx + s * 0.48, baseY);
  ctx.closePath();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(115, 106, 92, 0.36)';
  ctx.lineWidth = Math.max(0.7, s * 0.04);
  for (let k = 1; k <= 3; k++) {
    const yy = baseY - s * (k * 0.36);
    const halfW = s * (0.48 - k * 0.032);
    ctx.beginPath();
    ctx.moveTo(cx - halfW, yy);
    ctx.lineTo(cx + halfW, yy);
    ctx.stroke();
  }

  // Timber door & narrow arrow slit
  ctx.fillStyle = '#6b4a30';
  ctx.beginPath();
  ctx.roundRect(cx - s * 0.14, baseY - s * 0.4, s * 0.28, s * 0.4, [s * 0.14, s * 0.14, 0, 0]);
  ctx.fill();
  ctx.fillStyle = '#473d34';
  ctx.fillRect(cx - s * 0.05, baseY - s * 1.05, s * 0.1, s * 0.28);

  // Battlements crown
  const crownY = baseY - s * 1.48;
  ctx.fillStyle = '#dcd4c6';
  ctx.fillRect(cx - s * 0.46, crownY - s * 0.16, s * 0.92, s * 0.2);
  ctx.strokeStyle = '#736a5c';
  ctx.lineWidth = Math.max(0.8, s * 0.055);
  ctx.strokeRect(cx - s * 0.46, crownY - s * 0.16, s * 0.92, s * 0.2);

  // 4 crenellation merlons
  const merlons = [-0.44, -0.18, 0.06, 0.3];
  for (const mx of merlons) {
    ctx.fillStyle = '#dcd4c6';
    ctx.fillRect(cx + mx * s, crownY - s * 0.3, s * 0.15, s * 0.16);
    ctx.strokeRect(cx + mx * s, crownY - s * 0.3, s * 0.15, s * 0.16);
  }

  // Warm glowing beacon lantern at the top
  const lanternY = crownY - s * 0.46;
  const pulse = 0.78 + 0.22 * Math.sin((now || 0) * 0.0055 + (seed || 0) * 0.19);
  const haloR = Math.max(0.5, s * (0.68 + 0.14 * pulse));

  const glow = ctx.createRadialGradient(cx, lanternY, Math.max(0.5, s * 0.06), cx, lanternY, haloR);
  glow.addColorStop(0, `rgba(255, 232, 118, ${(0.88 * pulse).toFixed(3)})`);
  glow.addColorStop(0.5, `rgba(255, 186, 62, ${(0.38 * pulse).toFixed(3)})`);
  glow.addColorStop(1, 'rgba(255, 168, 42, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, lanternY, haloR, 0, TWO_PI);
  ctx.fill();

  // Iron lantern frame + cap
  ctx.strokeStyle = '#4e443c';
  ctx.lineWidth = Math.max(0.9, s * 0.06);
  ctx.strokeRect(cx - s * 0.14, lanternY - s * 0.12, s * 0.28, s * 0.26);
  ctx.fillStyle = '#ffdf6b';
  ctx.fillRect(cx - s * 0.11, lanternY - s * 0.09, s * 0.22, s * 0.2);
  ctx.fillStyle = '#fffce6';
  ctx.beginPath();
  ctx.arc(cx, lanternY, Math.max(0.5, s * 0.08 * pulse), 0, TWO_PI);
  ctx.fill();

  ctx.fillStyle = '#4e443c';
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.2, lanternY - s * 0.12);
  ctx.lineTo(cx, lanternY - s * 0.28);
  ctx.lineTo(cx + s * 0.2, lanternY - s * 0.12);
  ctx.closePath();
  ctx.fill();
}

function drawLandmarkCastle(ctx, cx, cy, size, seed, now) {
  const s = size * 0.34;
  const baseY = cy + size * 0.24;

  // Ground shadow
  ctx.fillStyle = 'rgba(54, 44, 38, 0.28)';
  ctx.beginPath();
  ctx.ellipse(cx + s * 0.1, baseY + s * 0.06, s * 1.05, s * 0.32, 0, 0, TWO_PI);
  ctx.fill();

  // Central fortified stone keep wall
  ctx.fillStyle = '#dcd4c6';
  ctx.fillRect(cx - s * 0.62, baseY - s * 0.96, s * 1.24, s * 0.96);
  ctx.fillStyle = '#c2b9a9';
  ctx.fillRect(cx + s * 0.22, baseY - s * 0.96, s * 0.4, s * 0.96);
  ctx.strokeStyle = '#6f665a';
  ctx.lineWidth = Math.max(0.9, s * 0.06);
  ctx.strokeRect(cx - s * 0.62, baseY - s * 0.96, s * 1.24, s * 0.96);

  // Central wall crenellations
  for (let i = -2; i <= 2; i++) {
    ctx.fillStyle = '#e5ded2';
    ctx.fillRect(cx + i * s * 0.22 - s * 0.07, baseY - s * 1.08, s * 0.14, s * 0.14);
    ctx.strokeRect(cx + i * s * 0.22 - s * 0.07, baseY - s * 1.08, s * 0.14, s * 0.14);
  }

  // Arched portcullis gate
  ctx.fillStyle = '#4e3c2e';
  ctx.beginPath();
  ctx.roundRect(cx - s * 0.22, baseY - s * 0.5, s * 0.44, s * 0.5, [s * 0.22, s * 0.22, 0, 0]);
  ctx.fill();
  ctx.strokeStyle = '#8b7355';
  ctx.lineWidth = Math.max(0.7, s * 0.04);
  ctx.beginPath();
  ctx.moveTo(cx, baseY - s * 0.48);
  ctx.lineTo(cx, baseY);
  ctx.moveTo(cx - s * 0.2, baseY - s * 0.24);
  ctx.lineTo(cx + s * 0.2, baseY - s * 0.24);
  ctx.stroke();

  // Twin crenellated turrets (left & right)
  const drawTurret = (tx, h) => {
    const tw = s * 0.44;
    ctx.fillStyle = '#e4ddd0';
    ctx.fillRect(tx - tw * 0.5, baseY - h, tw, h);
    ctx.fillStyle = '#bfb5a4';
    ctx.fillRect(tx + tw * 0.1, baseY - h, tw * 0.4, h);
    ctx.strokeStyle = '#6f665a';
    ctx.lineWidth = Math.max(0.8, s * 0.055);
    ctx.strokeRect(tx - tw * 0.5, baseY - h, tw, h);

    // Warm lit turret window
    ctx.fillStyle = '#ffd766';
    ctx.beginPath();
    ctx.roundRect(tx - s * 0.07, baseY - h * 0.68, s * 0.14, s * 0.22, [s * 0.07, s * 0.07, 0, 0]);
    ctx.fill();

    // Turret crown crenellations
    const cw = tw * 1.18;
    ctx.fillStyle = '#ece6da';
    ctx.fillRect(tx - cw * 0.5, baseY - h - s * 0.1, cw, s * 0.12);
    ctx.strokeRect(tx - cw * 0.5, baseY - h - s * 0.1, cw, s * 0.12);
    for (const mx of [-0.22, 0, 0.22]) {
      ctx.fillStyle = '#ece6da';
      ctx.fillRect(tx + mx * s - s * 0.06, baseY - h - s * 0.22, s * 0.12, s * 0.13);
      ctx.strokeRect(tx + mx * s - s * 0.06, baseY - h - s * 0.22, s * 0.12, s * 0.13);
    }

    // Royal slate-blue spire roof
    ctx.fillStyle = '#4c6282';
    ctx.beginPath();
    ctx.moveTo(tx - tw * 0.52, baseY - h - s * 0.22);
    ctx.lineTo(tx, baseY - h - s * 0.66);
    ctx.lineTo(tx + tw * 0.52, baseY - h - s * 0.22);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#34445c';
    ctx.stroke();
  };

  drawTurret(cx - s * 0.64, s * 1.22);
  drawTurret(cx + s * 0.64, s * 1.32);

  // Waving royal crimson-and-gold pennant atop the right (tallest) turret
  const poleX = cx + s * 0.64;
  const poleBaseY = baseY - s * 1.98;
  const poleTopY = poleBaseY - s * 0.36;
  const phase = (now || 0) * 0.0065 + (seed || 0) * 0.13;

  ctx.strokeStyle = '#8a6222';
  ctx.lineWidth = Math.max(1, s * 0.06);
  ctx.beginPath();
  ctx.moveTo(poleX, poleBaseY);
  ctx.lineTo(poleX, poleTopY);
  ctx.stroke();

  const wave1 = Math.sin(phase) * s * 0.08;
  const wave2 = Math.sin(phase - 1.7) * s * 0.12;
  ctx.fillStyle = '#c83e4d';
  ctx.beginPath();
  ctx.moveTo(poleX, poleTopY + s * 0.02);
  ctx.quadraticCurveTo(poleX + s * 0.28, poleTopY - s * 0.02 + wave1, poleX + s * 0.56, poleTopY + s * 0.1 + wave2);
  ctx.quadraticCurveTo(poleX + s * 0.28, poleTopY + s * 0.22 + wave1, poleX, poleTopY + s * 0.22);
  ctx.closePath();
  ctx.fill();

  // Golden trim stripe on pennant
  ctx.strokeStyle = '#f8d264';
  ctx.lineWidth = Math.max(0.7, s * 0.04);
  ctx.beginPath();
  ctx.moveTo(poleX + s * 0.02, poleTopY + s * 0.12);
  ctx.quadraticCurveTo(poleX + s * 0.28, poleTopY + s * 0.1 + wave1, poleX + s * 0.5, poleTopY + s * 0.1 + wave2);
  ctx.stroke();
}

function drawLandmarkCenterpiece(ctx, cx, cy, size, landmarkId, seed, now, theme) {
  ctx.save();
  if (landmarkId === 'windmill') {
    drawLandmarkWindmill(ctx, cx, cy, size, seed, now, theme);
  } else if (landmarkId === 'ancient_oak') {
    drawLandmarkAncientOak(ctx, cx, cy, size, seed, now, theme);
  } else if (landmarkId === 'watermill') {
    drawLandmarkWatermill(ctx, cx, cy, size, seed, now, theme);
  } else if (landmarkId === 'station') {
    drawLandmarkStation(ctx, cx, cy, size, seed, now, theme);
  } else if (landmarkId === 'tower') {
    drawLandmarkTower(ctx, cx, cy, size, seed, now, theme);
  } else if (landmarkId === 'castle') {
    drawLandmarkCastle(ctx, cx, cy, size, seed, now, theme);
  }
  ctx.restore();
}

// ============================================================================
// Complete 2.5D Hex Tile Drawing
// ============================================================================

function drawHexTile(ctx, cx, cy, size, tile, now, options = {}) {
  if (!tile) return;

  const {
    elevation = 0,
    scale = 1,
    alpha = 1,
    showShadow = true,
    isPreview = false,
    depthScale = 1,
    theme = THEMES.spring,
    neighborMask = null
  } = options;

  const s = size * scale;
  const depth = s * 0.135 * depthScale;
  const drawY = cy - elevation;
  const edges = getEffectiveEdges(tile);
  const rotation = tile.rotation || 0;
  const seed = tile.seed || 1;
  const baseColors = theme.terrainBase;
  const bev = theme.bevel;

  ctx.save();
  if (alpha < 1) ctx.globalAlpha = alpha;

  // 1. Soft ground drop shadow & Neighbor Contact Shadows (Ambient Occlusion on frontier edges)
  if (showShadow) {
    ctx.save();
    const shadowOffsetY = depth + 3 + elevation * 0.65;
    const shadowScale = 1 + elevation * 0.004;
    ctx.fillStyle = isPreview
      ? 'rgba(72, 60, 42, 0.18)'
      : 'rgba(74, 62, 44, 0.22)';
    traceHexPath(ctx, cx + 2, cy + shadowOffsetY, s * shadowScale);
    ctx.fill();

    // Soft warm parchment drop shadow along edges facing an empty frontier hex
    if (neighborMask && !isPreview && elevation < 2) {
      for (let d = 0; d < 6; d++) {
        if (neighborMask[d]) continue;
        const va = UNIT_VERTS[d];
        const vb = UNIT_VERTS[(d + 1) % 6];
        const mid = UNIT_EDGE_MIDS[d];
        const ax = cx + va.x * s;
        const ay = drawY + va.y * s + depth * 0.65;
        const bx = cx + vb.x * s;
        const by = drawY + vb.y * s + depth * 0.65;
        const outX = mid.x * s * 0.14 + 2.2;
        const outY = mid.y * s * 0.14 + 3.6;

        ctx.fillStyle = 'rgba(76, 58, 36, 0.13)';
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(bx, by);
        ctx.lineTo(bx + outX, by + outY);
        ctx.lineTo(ax + outX, ay + outY);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // 2. Richer textured 2.5D wooden tile-side thickness underneath the tile
  ctx.save();
  traceHexPath(ctx, cx, drawY + depth, s);
  ctx.fillStyle = bev.base;
  ctx.fill();

  const v1 = UNIT_VERTS[1];
  const v2 = UNIT_VERTS[2];
  const v3 = UNIT_VERTS[3];

  // Sunlit bottom-left wood face (v2 -> v3)
  ctx.fillStyle = bev.light;
  ctx.beginPath();
  ctx.moveTo(cx + v2.x * s, drawY + v2.y * s);
  ctx.lineTo(cx + v3.x * s, drawY + v3.y * s);
  ctx.lineTo(cx + v3.x * s, drawY + v3.y * s + depth);
  ctx.lineTo(cx + v2.x * s, drawY + v2.y * s + depth);
  ctx.closePath();
  ctx.fill();

  // Shaded bottom-right wood face (v1 -> v2)
  ctx.fillStyle = bev.dark;
  ctx.beginPath();
  ctx.moveTo(cx + v1.x * s, drawY + v1.y * s);
  ctx.lineTo(cx + v2.x * s, drawY + v2.y * s);
  ctx.lineTo(cx + v2.x * s, drawY + v2.y * s + depth);
  ctx.lineTo(cx + v1.x * s, drawY + v1.y * s + depth);
  ctx.closePath();
  ctx.fill();

  // Subtle vertical woodgrain striations along both visible side faces
  ctx.strokeStyle = bev.grain || 'rgba(72, 54, 36, 0.16)';
  ctx.lineWidth = Math.max(0.65, s * 0.013);
  for (let k = 1; k <= 4; k++) {
    const t = k / 5;
    const lx = cx + (v2.x + (v3.x - v2.x) * t) * s;
    const ly = drawY + (v2.y + (v3.y - v2.y) * t) * s;
    ctx.beginPath();
    ctx.moveTo(lx, ly + 0.5);
    ctx.lineTo(lx, ly + depth - 0.5);
    ctx.stroke();

    const rx = cx + (v1.x + (v2.x - v1.x) * t) * s;
    const ry = drawY + (v1.y + (v2.y - v1.y) * t) * s;
    ctx.beginPath();
    ctx.moveTo(rx, ry + 0.5);
    ctx.lineTo(rx, ry + depth - 0.5);
    ctx.stroke();
  }

  // Crisp center front corner crease
  ctx.strokeStyle = 'rgba(255, 248, 232, 0.25)';
  ctx.lineWidth = Math.max(0.7, s * 0.014);
  ctx.beginPath();
  ctx.moveTo(cx + v2.x * s, drawY + v2.y * s);
  ctx.lineTo(cx + v2.x * s, drawY + v2.y * s + depth);
  ctx.stroke();

  ctx.strokeStyle = bev.stroke;
  ctx.lineWidth = Math.max(0.8, s * 0.018);
  traceHexPath(ctx, cx, drawY + depth, s);
  ctx.stroke();
  ctx.restore();

  // 3. Top face clipped to hex
  ctx.save();
  traceHexPath(ctx, cx, drawY, s);
  ctx.clip();

  // Base fill from center terrain
  const centerTerrain = tile.center || edges[0] || 'meadow';
  ctx.fillStyle = baseColors[centerTerrain] || baseColors.meadow;
  ctx.fillRect(cx - s * 1.1, drawY - s * 1.1, s * 2.2, s * 2.2);

  // Organic curved spoke control points between different biomes
  const spokeCps = computeSpokeCurves(cx, drawY, s, edges, rotation, seed);

  // Paint each of the 6 terrain wedges using organic curved borders
  let fieldEdgeCount = 0;
  let villageEdgeCount = 0;
  for (let d = 0; d < 6; d++) {
    const t = edges[d] || 'meadow';
    if (t === 'field') fieldEdgeCount++;
    if (t === 'village') villageEdgeCount++;
    ctx.fillStyle = baseColors[t] || baseColors.meadow;
    traceWedgePath(ctx, cx, drawY, s, d, spokeCps);
    ctx.fill();
  }

  // Soft organic center blend circle
  if (centerTerrain !== 'river' && centerTerrain !== 'rail') {
    ctx.fillStyle = baseColors[centerTerrain] || baseColors.meadow;
    ctx.beginPath();
    ctx.arc(cx, drawY, Math.max(0.5, s * 0.3), 0, TWO_PI);
    ctx.fill();
  }

  // Draw ground details and collect 2.5D props
  const props = [];
  const riverDirs = [];
  const railDirs = [];

  for (let d = 0; d < 6; d++) {
    const t = edges[d] || 'meadow';
    const origIdx = ((d - rotation) % 6 + 6) % 6;
    const rand = mulberry32(hashSeed(seed, origIdx * 17 + 3));

    if (t === 'meadow') {
      const meadowProps = drawMeadowDetails(ctx, cx, drawY, s, d, rand, theme, spokeCps, now);
      for (const p of meadowProps) props.push(p);
    } else if (t === 'field') {
      const fieldProps = drawFieldDetails(ctx, cx, drawY, s, d, rand, now, theme, spokeCps);
      for (const p of fieldProps) props.push(p);
    } else if (t === 'forest') {
      drawForestGroundDetails(ctx, cx, drawY, s, d, rand, theme, spokeCps);
      const forestProps = collectForestProps(cx, drawY, s, d, rand);
      for (const p of forestProps) props.push(p);
    } else if (t === 'village') {
      const villageProps = collectVillageProps(cx, drawY, s, d, rand);
      drawVillageGroundDetails(ctx, cx, drawY, s, d, rand, theme, spokeCps, villageProps);
      for (const p of villageProps) props.push(p);
    } else if (t === 'river') {
      riverDirs.push(d);
    } else if (t === 'rail') {
      railDirs.push(d);
    }
  }

  // Seam-straddling micro-props (stone curbs, split-rail fences, woodland bushes)
  drawBiomeSeamProps(ctx, cx, drawY, s, edges, spokeCps, rotation, seed, theme);

  // Centerpiece diorama accents when center has no river/rail and no landmark
  if (!tile.landmark && riverDirs.length === 0 && railDirs.length === 0) {
    const cRand = mulberry32(hashSeed(seed, 999));
    if (villageEdgeCount >= 3) {
      // Charming miniature village bell-tower / chapel on 3+ village-edge tiles
      props.push({
        type: 'chapel',
        x: cx,
        y: drawY + s * 0.12,
        scale: 1.04
      });
    } else if (fieldEdgeCount >= 3) {
      // Spinning wooden windmill on 3+ field-edge tiles
      props.push({
        type: 'windmill',
        x: cx,
        y: drawY + s * 0.1,
        phase: cRand() * TWO_PI,
        scale: 1.06
      });
    } else if (centerTerrain === 'forest') {
      props.push({
        type: cRand() < 0.35 ? 'birchTree' : 'pine',
        x: cx + (cRand() - 0.5) * s * 0.18,
        y: drawY + (cRand() - 0.5) * s * 0.14,
        scale: 1.08,
        shade: cRand()
      });
    } else if (centerTerrain === 'village') {
      props.push({
        type: 'cottage',
        x: cx,
        y: drawY + s * 0.08,
        scale: 1.12,
        roofVariant: Math.floor(cRand() * 4),
        hasChimney: true
      });
    } else if (
      centerTerrain === 'field' &&
      props.every((p) => p.type !== 'windmill') &&
      cRand() < 0.36
    ) {
      props.push({
        type: 'windmill',
        x: cx,
        y: drawY + s * 0.08,
        phase: cRand() * TWO_PI,
        scale: 1.02
      });
    }
  }

  // Draw rivers and rails smoothly across the hex
  if (riverDirs.length > 0) {
    drawRiverNetwork(ctx, cx, drawY, s, riverDirs, now, theme, seed);
  }
  if (railDirs.length > 0) {
    drawRailNetwork(ctx, cx, drawY, s, railDirs, seed);
  }

  // Sort vertical props back-to-front by Y so depth overlaps naturally
  props.sort((a, b) => a.y - b.y);
  for (const p of props) {
    if (p.type === 'pine') {
      drawPineTree(ctx, p.x, p.y, s, p.scale, p.shade, theme, now);
    } else if (p.type === 'roundTree') {
      drawRoundTree(ctx, p.x, p.y, s, p.scale, p.shade, theme, now);
    } else if (p.type === 'birchTree') {
      drawBirchTree(ctx, p.x, p.y, s, p.scale, p.shade, theme, now);
    } else if (p.type === 'mossyClearing') {
      drawMossyClearing(ctx, p.x, p.y, s, p.scale, theme);
    } else if (p.type === 'woodpile') {
      drawWoodpile(ctx, p.x, p.y, s, p.scale);
    } else if (p.type === 'cottage') {
      drawCottage(ctx, p.x, p.y, s, p.scale, p.roofVariant, p.hasChimney, now, theme);
    } else if (p.type === 'townhouse') {
      drawTownhouse(ctx, p.x, p.y, s, p.scale, p.roofVariant, p.hasChimney, now, theme);
    } else if (p.type === 'stoneWell') {
      drawStoneWell(ctx, p.x, p.y, s, p.scale, theme);
    } else if (p.type === 'marketStall') {
      drawMarketStall(ctx, p.x, p.y, s, p.scale, p.stripeColor);
    } else if (p.type === 'lanternPost') {
      drawLanternPost(ctx, p.x, p.y, s, p.scale, now);
    } else if (p.type === 'flowerPot') {
      drawFlowerPot(ctx, p.x, p.y, s, p.scale, theme);
    } else if (p.type === 'chapel') {
      drawVillageChapel(ctx, p.x, p.y, s, p.scale, theme);
    } else if (p.type === 'barn') {
      drawRedBarn(ctx, p.x, p.y, s, p.scale, theme);
    } else if (p.type === 'scarecrow') {
      drawScarecrow(ctx, p.x, p.y, s, p.scale);
    } else if (p.type === 'windmill') {
      drawWindmill(ctx, p.x, p.y, s, p.scale, p.phase, now, theme);
    }
  }

  // Subtle warm golden shimmer ring on Landmark tiles
  if (tile.landmark) {
    drawLandmarkShimmerRing(ctx, cx, drawY, s, seed, now);
  }

  // Directional miniature lighting: top-left warm sunlit glow & bottom-right soft shade
  const lightGrad = ctx.createLinearGradient(cx - s * 0.9, drawY - s * 0.9, cx + s * 0.9, drawY + s * 0.9);
  lightGrad.addColorStop(0, 'rgba(255, 248, 224, 0.16)');
  lightGrad.addColorStop(0.48, 'rgba(255, 250, 236, 0)');
  lightGrad.addColorStop(1, 'rgba(34, 40, 62, 0.14)');
  ctx.fillStyle = lightGrad;
  ctx.fillRect(cx - s * 1.1, drawY - s * 1.1, s * 2.2, s * 2.2);

  // Subtle cached paper/watercolor grain texture overlay (globalAlpha: 0.045)
  const grainPat = getPaperGrainPattern(ctx);
  if (grainPat) {
    ctx.save();
    ctx.globalAlpha = 0.045;
    ctx.fillStyle = grainPat;
    ctx.fillRect(cx - s * 1.1, drawY - s * 1.1, s * 2.2, s * 2.2);
    ctx.restore();
  }

  // Subtle soft seam-blending bevel on shared neighbor edges & crisp sunlit rim on open edges
  if (neighborMask) {
    ctx.lineCap = 'round';
    for (let d = 0; d < 6; d++) {
      const va = UNIT_VERTS[d];
      const vb = UNIT_VERTS[(d + 1) % 6];
      const isSunlitSide = d === 3 || d === 4 || d === 5;
      if (neighborMask[d]) {
        // Soft nestled seam-blending bevel so connected clusters meld seamlessly
        ctx.strokeStyle = isSunlitSide
          ? 'rgba(255, 252, 238, 0.18)'
          : 'rgba(62, 48, 32, 0.11)';
        ctx.lineWidth = Math.max(1.8, s * 0.052);
        ctx.beginPath();
        ctx.moveTo(cx + va.x * s * 0.985, drawY + va.y * s * 0.985);
        ctx.lineTo(cx + vb.x * s * 0.985, drawY + vb.y * s * 0.985);
        ctx.stroke();
      } else if (isSunlitSide) {
        // Crisp sunlit rim highlight on exposed top-left frontier edges
        ctx.strokeStyle = 'rgba(255, 252, 240, 0.56)';
        ctx.lineWidth = Math.max(1.3, s * 0.034);
        ctx.beginPath();
        ctx.moveTo(cx + va.x * s, drawY + va.y * s);
        ctx.lineTo(cx + vb.x * s, drawY + vb.y * s);
        ctx.stroke();
      }
    }
  } else {
    // Crisp warm top-left sunlit rim highlight inside the hex
    ctx.strokeStyle = 'rgba(255, 252, 240, 0.54)';
    ctx.lineWidth = Math.max(1.3, s * 0.034);
    ctx.beginPath();
    ctx.moveTo(cx + UNIT_VERTS[3].x * s, drawY + UNIT_VERTS[3].y * s);
    ctx.lineTo(cx + UNIT_VERTS[4].x * s, drawY + UNIT_VERTS[4].y * s);
    ctx.lineTo(cx + UNIT_VERTS[5].x * s, drawY + UNIT_VERTS[5].y * s);
    ctx.lineTo(cx + UNIT_VERTS[0].x * s, drawY + UNIT_VERTS[0].y * s);
    ctx.stroke();
  }

  ctx.restore(); // end hex clip

  // 4. Outer top-face border (softer on shared seams, crisp on frontier / perfect / landmark)
  if (neighborMask && !tile.isPerfect && !tile.landmark) {
    ctx.lineCap = 'round';
    for (let d = 0; d < 6; d++) {
      const va = UNIT_VERTS[d];
      const vb = UNIT_VERTS[(d + 1) % 6];
      ctx.strokeStyle = neighborMask[d]
        ? 'rgba(84, 70, 52, 0.13)'
        : 'rgba(84, 70, 52, 0.34)';
      ctx.lineWidth = neighborMask[d] ? Math.max(0.75, s * 0.015) : Math.max(1.05, s * 0.022);
      ctx.beginPath();
      ctx.moveTo(cx + va.x * s, drawY + va.y * s);
      ctx.lineTo(cx + vb.x * s, drawY + vb.y * s);
      ctx.stroke();
    }
  } else {
    traceHexPath(ctx, cx, drawY, s);
    ctx.strokeStyle = tile.isPerfect
      ? 'rgba(232, 184, 62, 0.85)'
      : tile.landmark
        ? 'rgba(235, 190, 72, 0.78)'
        : 'rgba(84, 70, 52, 0.28)';
    ctx.lineWidth = tile.isPerfect || tile.landmark ? Math.max(1.8, s * 0.042) : Math.max(1, s * 0.02);
    ctx.stroke();
  }

  // 4b. Bespoke 2.5D Landmark centerpiece illustration (map, preview, and dock tile)
  if (tile.landmark) {
    drawLandmarkCenterpiece(ctx, cx, drawY, s, tile.landmark, seed, now, theme);
  }

  // 5. Golden crown/star shimmer on Perfect tiles
  if (tile.isPerfect && !isPreview) {
    const twinkle = 0.72 + 0.28 * Math.sin((now || 0) * 0.004 + (tile.seed || 0));
    const sx = cx + s * 0.48;
    const sy = drawY - s * 0.48;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.fillStyle = `rgba(255, 232, 128, ${twinkle})`;
    ctx.strokeStyle = 'rgba(186, 126, 22, 0.85)';
    ctx.lineWidth = 1.2;
    drawStar(ctx, 0, 0, 5, s * 0.145 * (0.9 + twinkle * 0.15), s * 0.068);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function drawStar(ctx, cx, cy, spikes, outerR, innerR) {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.closePath();
}

// ============================================================================
// Living World: Connected River Boats & Miniature Trains
// ============================================================================

function buildTerrainChains(board, terrain) {
  if (!board) return [];
  const entries = getBoardEntries(board);
  const tileMap = new Map();
  for (let i = 0; i < entries.length; i++) {
    const [key, tile] = entries[i];
    if (!tile) continue;
    const edges = getEffectiveEdges(tile);
    if (edges.includes(terrain)) {
      const coord = parseHexKey(key);
      tileMap.set(key, { key, q: coord.q, r: coord.r, edges });
    }
  }

  const visited = new Set();
  const chains = [];

  for (const [startKey, startNode] of tileMap.entries()) {
    if (visited.has(startKey)) continue;

    // BFS to collect connected component
    const comp = [];
    const queue = [startNode];
    visited.add(startKey);
    const adj = new Map();

    while (queue.length > 0) {
      const node = queue.shift();
      comp.push(node);
      const neighbors = [];
      for (let d = 0; d < 6; d++) {
        if (node.edges[d] !== terrain) continue;
        const nq = node.q + HEX_DIRS[d].dq;
        const nr = node.r + HEX_DIRS[d].dr;
        const nKey = `${nq},${nr}`;
        const nNode = tileMap.get(nKey);
        if (!nNode) continue;
        if (nNode.edges[(d + 3) % 6] === terrain) {
          neighbors.push({ node: nNode, dir: d });
          if (!visited.has(nKey)) {
            visited.add(nKey);
            queue.push(nNode);
          }
        }
      }
      adj.set(node.key, neighbors);
    }

    if (comp.length < 3) continue;

    // Pick an endpoint (degree 1) if one exists, else first node, and find longest simple path
    let start = comp.find((n) => (adj.get(n.key) || []).length === 1) || comp[0];
    let bestPath = [];
    const seen = new Set();

    function dfs(node, path) {
      if (path.length > bestPath.length) {
        bestPath = path.slice();
      }
      const nexts = adj.get(node.key) || [];
      for (let i = 0; i < nexts.length; i++) {
        const nxt = nexts[i].node;
        if (seen.has(nxt.key)) continue;
        seen.add(nxt.key);
        path.push(nxt);
        dfs(nxt, path);
        path.pop();
        seen.delete(nxt.key);
      }
    }

    seen.add(start.key);
    dfs(start, [start]);

    // Second pass from far end for longer diameter
    if (bestPath.length >= 2) {
      const farEnd = bestPath[bestPath.length - 1];
      seen.clear();
      seen.add(farEnd.key);
      bestPath = [];
      dfs(farEnd, [farEnd]);
    }

    if (bestPath.length < 3) continue;

    // Build smooth world-space polyline through centers & shared edge midpoints
    const pts = [];
    for (let i = 0; i < bestPath.length; i++) {
      const cur = axialToPixel(bestPath[i].q, bestPath[i].r, HEX_SIZE);
      pts.push({ x: cur.x, y: cur.y });
      if (i + 1 < bestPath.length) {
        const nxt = axialToPixel(bestPath[i + 1].q, bestPath[i + 1].r, HEX_SIZE);
        pts.push({ x: (cur.x + nxt.x) * 0.5, y: (cur.y + nxt.y) * 0.5 });
      }
    }

    const cumDist = [0];
    let totalLen = 0;
    for (let i = 1; i < pts.length; i++) {
      totalLen += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      cumDist.push(totalLen);
    }

    if (totalLen > 10) {
      chains.push({
        pts,
        cumDist,
        totalLen,
        seed: hashSeed(bestPath[0].q * 31 + bestPath[0].r * 17, comp.length)
      });
    }
  }

  return chains;
}

function samplePolyline(chain, dist) {
  const { pts, cumDist, totalLen } = chain;
  const d = clamp(dist, 0, totalLen);
  let idx = 0;
  while (idx < cumDist.length - 2 && cumDist[idx + 1] < d) {
    idx++;
  }
  const segLen = Math.max(0.0001, cumDist[idx + 1] - cumDist[idx]);
  const t = clamp((d - cumDist[idx]) / segLen, 0, 1);
  const p0 = pts[idx];
  const p1 = pts[idx + 1];
  const x = p0.x + (p1.x - p0.x) * t;
  const y = p0.y + (p1.y - p0.y) * t;
  const angle = Math.atan2(p1.y - p0.y, p1.x - p0.x);
  return { x, y, angle };
}

function drawDriftingBoat(ctx, chain, now) {
  const speed = 15; // px/sec
  const cycle = Math.max(1, chain.totalLen * 2);
  const raw = ((((now || 0) * 0.001 * speed + (chain.seed % 100)) % cycle) + cycle) % cycle;
  const forward = raw <= chain.totalLen;
  const dist = forward ? raw : cycle - raw;
  const pos = samplePolyline(chain, dist);
  const heading = forward ? pos.angle : pos.angle + Math.PI;
  const bob = Math.sin(now * 0.0045 + chain.seed) * 1.1;

  ctx.save();
  ctx.translate(pos.x, pos.y + bob);
  ctx.rotate(heading);

  // Gentle animated concentric water ripple rings around hull
  for (let k = 0; k < 2; k++) {
    const rPhase = wrap01((now || 0) * 0.00072 + k * 0.5 + chain.seed * 0.13);
    const rAlpha = Math.sin(rPhase * Math.PI) * 0.36;
    if (rAlpha > 0.02) {
      ctx.strokeStyle = `rgba(240, 252, 255, ${rAlpha.toFixed(3)})`;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.ellipse(-1, 0, Math.max(0.5, 6.2 + rPhase * 6.8), Math.max(0.5, 2.7 + rPhase * 3.4), 0, 0, TWO_PI);
      ctx.stroke();
    }
  }

  // Gentle water wake V-ripples behind boat
  ctx.strokeStyle = 'rgba(240, 252, 255, 0.55)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-6, 0);
  ctx.lineTo(-14, -4.2);
  ctx.moveTo(-6, 0);
  ctx.lineTo(-14, 4.2);
  ctx.stroke();

  // Drop shadow on water
  ctx.fillStyle = 'rgba(30, 62, 82, 0.25)';
  ctx.beginPath();
  ctx.ellipse(1, 2.2, 7.2, 3.3, 0, 0, TWO_PI);
  ctx.fill();

  // Warm wooden hull
  ctx.fillStyle = '#8b5736';
  ctx.beginPath();
  ctx.moveTo(8, 0);
  ctx.quadraticCurveTo(3, 4.2, -6.5, 3);
  ctx.lineTo(-7.5, 0);
  ctx.lineTo(-6.5, -3);
  ctx.quadraticCurveTo(3, -4.2, 8, 0);
  ctx.closePath();
  ctx.fill();

  // Lighter wooden deck inset
  ctx.fillStyle = '#c48d5a';
  ctx.beginPath();
  ctx.ellipse(0, 0, 4.4, 1.9, 0, 0, TWO_PI);
  ctx.fill();

  // Tiny cream sail billowing gently
  const sailBillow = Math.sin(now * 0.003 + chain.seed) * 1.2;
  ctx.fillStyle = '#fff9ec';
  ctx.strokeStyle = 'rgba(130, 96, 62, 0.45)';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(1.5, -0.5);
  ctx.quadraticCurveTo(4.5 + sailBillow, -4.5, -1, -6.8);
  ctx.lineTo(-1.5, -0.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

function drawMiniatureTrain(ctx, chain, now) {
  const speed = 22; // px/sec
  const cycle = Math.max(1, chain.totalLen * 2);
  const raw = ((((now || 0) * 0.001 * speed + (chain.seed % 120)) % cycle) + cycle) % cycle;
  const forward = raw <= chain.totalLen;
  const headDist = forward ? raw : cycle - raw;
  const dirSign = forward ? 1 : -1;

  // Draw 2 tiny wooden carriages trailing behind the locomotive
  const carColors = ['#b85842', '#527868'];
  for (let c = 2; c >= 1; c--) {
    const cDist = clamp(headDist - dirSign * (c * 13), 0, chain.totalLen);
    const cPos = samplePolyline(chain, cDist);
    const cAngle = forward ? cPos.angle : cPos.angle + Math.PI;
    ctx.save();
    ctx.translate(cPos.x, cPos.y);
    ctx.rotate(cAngle);
    ctx.fillStyle = 'rgba(42, 34, 28, 0.25)';
    ctx.fillRect(-4.5, -2.2, 10, 6.2);
    ctx.fillStyle = carColors[(c - 1) % carColors.length];
    ctx.beginPath();
    ctx.roundRect(-5, -3.2, 10, 6.4, 1.6);
    ctx.fill();
    ctx.fillStyle = '#f2dfc0';
    ctx.fillRect(-3.4, -2, 6.8, 4);
    ctx.restore();
  }

  // Draw steam locomotive at headDist
  const pos = samplePolyline(chain, headDist);
  const heading = forward ? pos.angle : pos.angle + Math.PI;
  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.rotate(heading);

  // Shadow
  ctx.fillStyle = 'rgba(34, 28, 24, 0.3)';
  ctx.fillRect(-6, -2.8, 13, 7.2);

  // Locomotive boiler & cab
  ctx.fillStyle = '#3b4f4a';
  ctx.beginPath();
  ctx.roundRect(-6.2, -3.6, 12.6, 7.2, 2);
  ctx.fill();
  ctx.fillStyle = '#b9483b';
  ctx.fillRect(-6.2, -3.4, 4.8, 6.8);
  ctx.fillStyle = '#f5cb62';
  ctx.beginPath();
  ctx.arc(3.8, 0, 1.6, 0, TWO_PI);
  ctx.fill();

  ctx.restore();

  // Rising white chugging steam puffs in world space
  const puffPhase = ((((now || 0) * 0.0022 + chain.seed) % 1) + 1) % 1;
  for (let k = 0; k < 2; k++) {
    const t = (((puffPhase + k * 0.5) % 1) + 1) % 1;
    const px = pos.x + Math.cos(heading) * 3 - Math.cos(heading) * t * 9;
    const py = pos.y + Math.sin(heading) * 3 - t * 14;
    const alpha = Math.max(0, (1 - t) * 0.65);
    ctx.fillStyle = `rgba(255, 253, 248, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(px, py, Math.max(0.5, 2 + t * 3.2), 0, TWO_PI);
    ctx.fill();
  }
}

// ============================================================================
// Quest & Flag Badge Drawing
// ============================================================================

function drawTerrainMiniIcon(ctx, terrain, x, y, r, theme) {
  const accent = (theme && theme.terrainAccent) || THEMES.spring.terrainAccent;
  ctx.save();
  ctx.translate(x, y);
  if (terrain === 'forest') {
    ctx.fillStyle = accent.forest || '#3f6e40';
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.9);
    ctx.lineTo(-r * 0.7, r * 0.45);
    ctx.lineTo(r * 0.7, r * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#6f513b';
    ctx.fillRect(-r * 0.16, r * 0.42, r * 0.32, r * 0.38);
  } else if (terrain === 'village') {
    ctx.fillStyle = '#f8f0e2';
    ctx.fillRect(-r * 0.55, -r * 0.05, r * 1.1, r * 0.72);
    ctx.fillStyle = accent.village || '#cc644a';
    ctx.beginPath();
    ctx.moveTo(-r * 0.75, 0);
    ctx.lineTo(0, -r * 0.82);
    ctx.lineTo(r * 0.75, 0);
    ctx.closePath();
    ctx.fill();
  } else if (terrain === 'field') {
    ctx.fillStyle = accent.field || '#e0b13f';
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.15, r * 0.36, r * 0.68, 0.25, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = '#9c711c';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-r * 0.2, r * 0.75);
    ctx.lineTo(r * 0.2, -r * 0.75);
    ctx.stroke();
  } else if (terrain === 'river') {
    ctx.strokeStyle = accent.river || '#4898b8';
    ctx.lineWidth = Math.max(2, r * 0.35);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-r * 0.65, r * 0.15);
    ctx.quadraticCurveTo(-r * 0.2, -r * 0.45, r * 0.1, r * 0.1);
    ctx.quadraticCurveTo(r * 0.4, r * 0.55, r * 0.7, -r * 0.15);
    ctx.stroke();
  } else if (terrain === 'rail') {
    ctx.strokeStyle = '#6e523a';
    ctx.lineWidth = 1.6;
    for (let dy = -r * 0.45; dy <= r * 0.45; dy += r * 0.45) {
      ctx.beginPath();
      ctx.moveTo(-r * 0.62, dy);
      ctx.lineTo(r * 0.62, dy);
      ctx.stroke();
    }
    ctx.strokeStyle = '#4f5760';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-r * 0.35, -r * 0.72);
    ctx.lineTo(-r * 0.35, r * 0.72);
    ctx.moveTo(r * 0.35, -r * 0.72);
    ctx.lineTo(r * 0.35, r * 0.72);
    ctx.stroke();
  } else {
    // Meadow flower
    ctx.fillStyle = '#f5ce62';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.55, 0, TWO_PI);
    ctx.fill();
    ctx.fillStyle = '#fff9e6';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.24, 0, TWO_PI);
    ctx.fill();
  }
  ctx.restore();
}

function drawFlagBadge(ctx, cx, cy, size, quest, now, theme) {
  if (!quest) return;
  const accentMap = (theme && theme.terrainAccent) || THEMES.spring.terrainAccent;
  const flagColor = accentMap[quest.terrain] || '#cc644a';

  // Completed flag: gleaming tiny golden crown on planted victory marker!
  if (quest.status === 'completed') {
    const twinkle = 0.78 + 0.22 * Math.sin((now || 0) * 0.0045 + cx * 0.05);
    const sx = cx;
    const sy = cy - size * 0.26;
    ctx.save();
    ctx.fillStyle = 'rgba(255, 220, 96, 0.3)';
    ctx.beginPath();
    ctx.arc(sx, sy, Math.max(0.5, 11 * twinkle), 0, TWO_PI);
    ctx.fill();
    drawSprite(ctx, 'crown', sx, sy, 16);
    ctx.restore();
    return;
  }

  if (quest.status !== 'active') return;

  const baseX = cx - size * 0.06;
  const baseY = cy - size * 0.1;
  const poleH = size * 0.92;
  const topY = baseY - poleH;
  const phase = (now || 0) * 0.0058 + cx * 0.04 + cy * 0.03;

  ctx.save();

  // Soft ground shadow under flagpole
  ctx.fillStyle = 'rgba(56, 44, 30, 0.28)';
  ctx.beginPath();
  ctx.ellipse(baseX + 4, baseY + 1.5, 8, 3.4, 0, 0, TWO_PI);
  ctx.fill();

  // Wooden flagpole
  ctx.strokeStyle = '#6e4c32';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(baseX, baseY);
  ctx.lineTo(baseX, topY);
  ctx.stroke();

  // Light wood highlight along pole
  ctx.strokeStyle = '#a87d56';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(baseX - 0.6, baseY - 2);
  ctx.lineTo(baseX - 0.6, topY + 2);
  ctx.stroke();

  // Animated sine-wave fluttering pennant cloth
  const flagLen = 28;
  const flagH = 16;
  const segs = 7;
  const topPts = [];
  const botPts = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const fx = baseX + 1.5 + t * flagLen;
    const wave = Math.sin(phase - t * 3.4) * (3.4 * t);
    const taper = 1 - t * 0.65;
    topPts.push({ x: fx, y: topY + 3 + wave });
    botPts.push({ x: fx, y: topY + 3 + flagH * taper + wave * 0.9 });
  }

  ctx.fillStyle = flagColor;
  ctx.strokeStyle = 'rgba(72, 46, 28, 0.45)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(topPts[0].x, topPts[0].y);
  for (let i = 1; i <= segs; i++) ctx.lineTo(topPts[i].x, topPts[i].y);
  for (let i = segs; i >= 0; i--) ctx.lineTo(botPts[i].x, botPts[i].y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Soft sunlit cloth highlight stripe
  ctx.strokeStyle = 'rgba(255, 250, 236, 0.42)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(topPts[0].x + 1, topPts[0].y + 3.2);
  for (let i = 1; i <= segs - 1; i++) {
    ctx.lineTo(topPts[i].x, topPts[i].y + 3.2);
  }
  ctx.stroke();

  // Golden finial ball at top of flagpole
  ctx.fillStyle = '#f7ca54';
  ctx.strokeStyle = '#9c6a14';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(baseX, topY, 3.3, 0, TWO_PI);
  ctx.fill();
  ctx.stroke();

  // Compact badge showing open edges remaining (flag sprite + count)
  const openEdges = typeof quest.openEdges === 'number' ? quest.openEdges : 0;
  const nearClose = openEdges > 0 && openEdges <= 2;
  const label = String(openEdges);
  ctx.font = '800 11px "Nunito", "Quicksand", system-ui, -apple-system, sans-serif';
  const textW = ctx.measureText(label).width;
  const iconSize = 13;
  const iconGap = 3;
  const contentW = iconSize + iconGap + textW;
  const pillW = Math.max(38, contentW + 14);
  const pillH = 20;
  const px = baseX + 14;
  const py = topY - 12;

  ctx.fillStyle = 'rgba(64, 52, 36, 0.22)';
  ctx.beginPath();
  ctx.roundRect(px - pillW * 0.5, py - pillH * 0.5 + 2, pillW, pillH, 10);
  ctx.fill();

  ctx.fillStyle = nearClose ? '#fff4d4' : '#fffaf0';
  ctx.strokeStyle = nearClose ? '#e0a224' : flagColor;
  ctx.lineWidth = nearClose ? 2 : 1.5;
  ctx.beginPath();
  ctx.roundRect(px - pillW * 0.5, py - pillH * 0.5, pillW, pillH, 10);
  ctx.fill();
  ctx.stroke();

  const contentLeft = px - contentW * 0.5;
  drawSprite(ctx, 'flag', contentLeft + iconSize * 0.5, py, iconSize);

  ctx.fillStyle = '#4a3d2d';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, contentLeft + iconSize + iconGap, py + 0.5);

  ctx.restore();
}

function drawNeighborBadge(ctx, cx, cy, size, quest, now, theme) {
  if (!quest || quest.status !== 'active') return;

  const accentMap = (theme && theme.terrainAccent) || THEMES.spring.terrainAccent;
  const bob = Math.sin((now || 0) * 0.0038 + cx * 0.03) * 2.4;
  const bx = cx;
  const by = cy - size * 0.8 + bob;
  const terrainA = quest.terrain || 'village';
  const terrainB = quest.partnerTerrain || 'forest';
  const current = quest.current || 0;
  const target = Math.max(1, quest.target || 1);
  const progress = clamp(current / target, 0, 1);
  const nearDone = progress >= 0.85;
  const label = `${current}/${target}`;

  ctx.save();
  ctx.font = '800 12px "Nunito", "Quicksand", system-ui, -apple-system, sans-serif';
  const textW = ctx.measureText(label).width;
  const pillH = 28;
  const radius = pillH * 0.5;
  const leftBlockW = 54; // twin medallions + '+' connector
  const pillW = Math.max(78, leftBlockW + textW + 12);
  const left = bx - pillW * 0.5;
  const top = by - pillH * 0.5;

  const borderCol = nearDone ? '#dfb140' : '#c78279';
  const sageAccent = '#7aa07c';

  // Speech-bubble drop shadow
  ctx.fillStyle = 'rgba(64, 48, 40, 0.24)';
  ctx.beginPath();
  ctx.roundRect(left, top + 2.5, pillW, pillH, radius);
  ctx.fill();

  // Warm rose-gold / sage parchment body
  const bgGrad = ctx.createLinearGradient(left, top, left + pillW, top + pillH);
  if (nearDone) {
    bgGrad.addColorStop(0, '#fff8e1');
    bgGrad.addColorStop(1, '#fcecd0');
  } else {
    bgGrad.addColorStop(0, '#fff9f5');
    bgGrad.addColorStop(0.55, '#fdf3ee');
    bgGrad.addColorStop(1, '#f3f7f1');
  }
  ctx.fillStyle = bgGrad;
  ctx.strokeStyle = borderCol;
  ctx.lineWidth = nearDone ? 2 : 1.75;
  ctx.beginPath();
  ctx.roundRect(left, top, pillW, pillH, radius);
  ctx.fill();
  ctx.stroke();

  // Subtle top sage-rose inner highlight
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(left + 1.5, top + 1.5, pillW - 3, pillH - 3, Math.max(1, radius - 1.5));
  ctx.stroke();

  // Pointed speech-bubble tail pointing down to tile
  ctx.fillStyle = nearDone ? '#fdf1d4' : '#fbf2ec';
  ctx.beginPath();
  ctx.moveTo(bx - 5.5, top + pillH - 1.5);
  ctx.lineTo(bx, top + pillH + 7.5);
  ctx.lineTo(bx + 5.5, top + pillH - 1.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = borderCol;
  ctx.lineWidth = nearDone ? 2 : 1.65;
  ctx.beginPath();
  ctx.moveTo(bx - 5, top + pillH - 0.5);
  ctx.lineTo(bx, top + pillH + 7.5);
  ctx.lineTo(bx + 5, top + pillH - 0.5);
  ctx.stroke();

  // Twin circular medallions with circular progress arcs
  const iconAX = left + 14.5;
  const plusX = left + 27.5;
  const iconBX = left + 40.5;
  const ringR = Math.max(0.5, 9.2);
  const discR = Math.max(0.5, 8.1);

  const drawPairNode = (nx, terrain, fallbackCol) => {
    // Soft medallion backdrop
    ctx.fillStyle = 'rgba(255, 252, 246, 0.94)';
    ctx.beginPath();
    ctx.arc(nx, by, discR, 0, TWO_PI);
    ctx.fill();

    // Base progress ring track
    ctx.strokeStyle = 'rgba(122, 160, 124, 0.28)';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.arc(nx, by, ringR, 0, TWO_PI);
    ctx.stroke();

    // Active progress arc
    if (progress > 0) {
      ctx.strokeStyle = nearDone ? '#e0a92b' : (accentMap[terrain] || fallbackCol);
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(nx, by, ringR, -Math.PI / 2, -Math.PI / 2 + TWO_PI * progress);
      ctx.stroke();
    }

    drawSprite(ctx, terrain || 'meadow', nx, by, 13);
  };

  drawPairNode(iconAX, terrainA, borderCol);
  drawPairNode(iconBX, terrainB, sageAccent);

  // Crisp '+' harmony connector between the two icons
  ctx.strokeStyle = nearDone ? '#c68b18' : '#b86f66';
  ctx.lineWidth = 1.9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(plusX - 2.6, by);
  ctx.lineTo(plusX + 2.6, by);
  ctx.moveTo(plusX, by - 2.6);
  ctx.lineTo(plusX, by + 2.6);
  ctx.stroke();

  // Progress count label (current/target)
  ctx.fillStyle = '#4a3a30';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, left + leftBlockW, by + 0.5);

  ctx.restore();
}

function drawSurroundBadge(ctx, cx, cy, size, quest, now, theme) {
  if (!quest || quest.status !== 'active') return;

  const bob = Math.sin((now || 0) * 0.004 + cx * 0.03) * 2.4;
  const bx = cx;
  const by = cy - size * 0.82 + bob;
  const target = Math.max(1, quest.target || 6);
  const current = clamp(Math.floor(quest.current || 0), 0, target);
  const nearDone = current >= target - 1;
  const shimmerPhase = ((((now || 0) * 0.00075 + cx * 0.01) % 1) + 1) % 1;
  const pulse = 0.85 + 0.15 * Math.sin(shimmerPhase * TWO_PI);

  const outerR = Math.max(0.5, 19.5);
  const ringR = Math.max(0.5, 14.5);
  const innerR = Math.max(0.5, 10.2);

  ctx.save();

  // Soft emblem drop shadow
  ctx.fillStyle = 'rgba(72, 52, 18, 0.26)';
  ctx.beginPath();
  ctx.arc(bx, by + 2.8, outerR, 0, TWO_PI);
  ctx.fill();

  // Subtle golden aura when near completion
  if (nearDone) {
    ctx.fillStyle = `rgba(255, 212, 74, ${(0.24 * pulse).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(bx, by, Math.max(0.5, outerR + 3.5), 0, TWO_PI);
    ctx.fill();
  }

  // Royal-gold circular medallion body
  const medGrad = ctx.createRadialGradient(bx - 5, by - 6, 2, bx, by, outerR);
  medGrad.addColorStop(0, '#fffbef');
  medGrad.addColorStop(0.65, '#fbedc2');
  medGrad.addColorStop(1, '#edd082');
  ctx.fillStyle = medGrad;
  ctx.strokeStyle = nearDone ? '#dfa018' : '#b8821c';
  ctx.lineWidth = nearDone ? 2.2 : 1.9;
  ctx.beginPath();
  ctx.arc(bx, by, outerR, 0, TWO_PI);
  ctx.fill();
  ctx.stroke();

  // Inner soft cream star well
  ctx.fillStyle = 'rgba(255, 252, 240, 0.82)';
  ctx.beginPath();
  ctx.arc(bx, by, innerR, 0, TWO_PI);
  ctx.fill();

  // 6-segment golden crown ring (1 segment per placed neighbor)
  const segCount = 6;
  const segSpan = TWO_PI / segCount;
  const gap = 0.22;
  const startBase = -Math.PI / 2;

  for (let s = 0; s < segCount; s++) {
    const a0 = startBase + s * segSpan + gap * 0.5;
    const a1 = startBase + (s + 1) * segSpan - gap * 0.5;
    const lit = s < current;

    ctx.lineCap = 'round';
    if (lit) {
      // Rich royal-gold lit segment
      ctx.strokeStyle = nearDone ? '#e59d12' : '#d99316';
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.arc(bx, by, ringR, a0, a1);
      ctx.stroke();

      // Sunlit specular highlight along lit segment
      ctx.strokeStyle = 'rgba(255, 248, 200, 0.85)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(bx, by, ringR, a0 + 0.04, a1 - 0.04);
      ctx.stroke();
    } else {
      // Unlit bronze-parchment segment
      ctx.strokeStyle = 'rgba(138, 108, 48, 0.24)';
      ctx.lineWidth = 3.1;
      ctx.beginPath();
      ctx.arc(bx, by, ringR, a0, a1);
      ctx.stroke();
    }
  }

  // Center golden crown emblem
  if (current > 0) {
    ctx.fillStyle = 'rgba(255, 214, 72, 0.34)';
    ctx.beginPath();
    ctx.arc(bx, by - 0.5, Math.max(0.5, 7.8 * pulse), 0, TWO_PI);
    ctx.fill();
  }
  drawSprite(ctx, 'crown', bx, by - 0.5, 16);

  // Compact current/6 pill tucked at the bottom rim
  const label = `${current}/${target}`;
  ctx.font = '800 10.5px "Nunito", "Quicksand", system-ui, -apple-system, sans-serif';
  const textW = ctx.measureText(label).width;
  const pillW = Math.max(30, textW + 10);
  const pillH = 15;
  const pillY = by + outerR - 2;

  ctx.fillStyle = 'rgba(64, 46, 16, 0.22)';
  ctx.beginPath();
  ctx.roundRect(bx - pillW * 0.5, pillY - pillH * 0.5 + 1.5, pillW, pillH, 7.5);
  ctx.fill();

  ctx.fillStyle = nearDone ? '#fff6d2' : '#fffaf0';
  ctx.strokeStyle = nearDone ? '#dfa018' : '#b8821c';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(bx - pillW * 0.5, pillY - pillH * 0.5, pillW, pillH, 7.5);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#5a3d0a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, bx, pillY + 0.5);

  ctx.restore();
}

function drawQuestBadge(ctx, cx, cy, size, quest, now, theme) {
  if (!quest) return;
  if (quest.type === 'flag') {
    drawFlagBadge(ctx, cx, cy, size, quest, now, theme);
    return;
  }
  if (quest.type === 'neighbor') {
    drawNeighborBadge(ctx, cx, cy, size, quest, now, theme);
    return;
  }
  if (quest.type === 'surround') {
    drawSurroundBadge(ctx, cx, cy, size, quest, now, theme);
    return;
  }
  if (quest.status !== 'active') return;

  const accentMap = (theme && theme.terrainAccent) || THEMES.spring.terrainAccent;
  const bob = Math.sin((now || 0) * 0.0038 + cx * 0.03) * 2.4;
  const bx = cx;
  const by = cy - size * 0.78 + bob;
  const isExact = quest.type === 'exact';
  const current = quest.current || 0;
  const target = quest.target || 1;
  const label = isExact ? (current > 0 ? `${current}/=${target}` : `=${target}`) : `${current}/${target}`;
  const progress = clamp(current / Math.max(1, target), 0, 1);

  ctx.save();
  ctx.font = '800 12px "Nunito", "Quicksand", system-ui, -apple-system, sans-serif';
  const textW = ctx.measureText(label).width;
  const pillW = Math.max(56, textW + 34);
  const pillH = 26;
  const radius = pillH * 0.5;
  const nearDone = progress >= 0.85;
  const strokeCol = nearDone ? '#dfb140' : (accentMap[quest.terrain] || '#8a7a60');

  // Speech-bubble drop shadow
  ctx.fillStyle = 'rgba(64, 52, 36, 0.22)';
  ctx.beginPath();
  ctx.roundRect(bx - pillW * 0.5, by - pillH * 0.5 + 2.5, pillW, pillH, radius);
  ctx.fill();

  // Speech-bubble body + pointed tail
  ctx.fillStyle = nearDone ? '#fff7dc' : '#fffaf0';
  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = nearDone ? 2 : 1.7;
  ctx.beginPath();
  ctx.roundRect(bx - pillW * 0.5, by - pillH * 0.5, pillW, pillH, radius);
  ctx.fill();
  ctx.stroke();

  // Pointed speech-bubble tail pointing down to tile
  ctx.fillStyle = nearDone ? '#fff7dc' : '#fffaf0';
  ctx.beginPath();
  ctx.moveTo(bx - 5.5, by + pillH * 0.5 - 1.5);
  ctx.lineTo(bx, by + pillH * 0.5 + 7.5);
  ctx.lineTo(bx + 5.5, by + pillH * 0.5 - 1.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = strokeCol;
  ctx.lineWidth = nearDone ? 2 : 1.6;
  ctx.beginPath();
  ctx.moveTo(bx - 5, by + pillH * 0.5 - 0.5);
  ctx.lineTo(bx, by + pillH * 0.5 + 7.5);
  ctx.lineTo(bx + 5, by + pillH * 0.5 - 0.5);
  ctx.stroke();

  // Circular progress ring around terrain mini icon
  const iconX = bx - pillW * 0.5 + 14;
  const iconY = by;
  ctx.strokeStyle = 'rgba(138, 122, 96, 0.2)';
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.arc(iconX, iconY, 9.6, 0, TWO_PI);
  ctx.stroke();

  if (progress > 0) {
    ctx.strokeStyle = nearDone ? '#e0a92b' : (accentMap[quest.terrain] || '#6ea858');
    ctx.beginPath();
    ctx.arc(iconX, iconY, 9.6, -Math.PI / 2, -Math.PI / 2 + TWO_PI * progress);
    ctx.stroke();
  }

  drawSprite(ctx, quest.terrain || 'meadow', iconX, iconY, 14);

  // Progress label
  ctx.fillStyle = '#4a3d2d';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, iconX + 13.5, by + 0.5);

  ctx.restore();
}

// ============================================================================
// Preview Edge Feedback Arcs
// ============================================================================

function computeEdgeFeedback(q, r, tile, placementInfo, board) {
  const matched = new Set();
  const mismatched = new Set();

  if (placementInfo && Array.isArray(placementInfo.matchedEdges)) {
    for (const item of placementInfo.matchedEdges) {
      matched.add(typeof item === 'number' ? item : item.dir);
    }
  }
  if (placementInfo && Array.isArray(placementInfo.mismatchedEdges)) {
    for (const item of placementInfo.mismatchedEdges) {
      mismatched.add(typeof item === 'number' ? item : item.dir);
    }
  }

  // Fallback: if placementInfo didn't supply direction arrays, compute directly from board
  if (matched.size === 0 && mismatched.size === 0 && board && tile) {
    const edges = getEffectiveEdges(tile);
    for (let d = 0; d < 6; d++) {
      const nq = q + HEX_DIRS[d].dq;
      const nr = r + HEX_DIRS[d].dr;
      const neighbor = getBoardTile(board, nq, nr);
      if (!neighbor) continue;
      const myEdge = edges[d];
      const nEdges = getEffectiveEdges(neighbor);
      const theirEdge = nEdges[(d + 3) % 6];
      const strictMismatch =
        (myEdge === 'river' && theirEdge !== 'river') ||
        (myEdge !== 'river' && theirEdge === 'river') ||
        (myEdge === 'rail' && theirEdge !== 'rail') ||
        (myEdge !== 'rail' && theirEdge === 'rail');
      if (strictMismatch) {
        mismatched.add(d);
      } else if (myEdge === theirEdge) {
        matched.add(d);
      }
    }
  }

  return { matched, mismatched };
}

function drawEdgeGlowArc(ctx, cx, cy, size, dir, color, glowColor, now) {
  const v0 = UNIT_VERTS[dir];
  const v1 = UNIT_VERTS[(dir + 1) % 6];
  const mid = UNIT_EDGE_MIDS[dir];
  const pulse = 0.8 + 0.2 * Math.sin((now || 0) * 0.008 + dir);

  const x0 = cx + v0.x * size * 0.96;
  const y0 = cy + v0.y * size * 0.96;
  const x1 = cx + v1.x * size * 0.96;
  const y1 = cy + v1.y * size * 0.96;
  const ctrlX = cx + mid.x * size * 1.18;
  const ctrlY = cy + mid.y * size * 1.18;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = glowColor;
  ctx.lineWidth = size * 0.16 * pulse;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(ctrlX, ctrlY, x1, y1);
  ctx.stroke();

  ctx.strokeStyle = color;
  ctx.lineWidth = size * 0.075;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(ctrlX, ctrlY, x1, y1);
  ctx.stroke();
  ctx.restore();
}

// ============================================================================
// Cartographer's Parchment Tabletop Watermark (Compass Rose & Elevation Arcs)
// ============================================================================

function drawCartographerBackdrop(targetCtx, w, h, theme) {
  if (!targetCtx || w <= 0 || h <= 0) return;
  const isWinter = theme && theme.id === 'winter';
  const isTwilight = theme && theme.id === 'twilight';
  const inkRgb = isWinter
    ? '74, 96, 118'
    : isTwilight
      ? '76, 62, 102'
      : '110, 88, 60';

  targetCtx.save();

  // 1. Delicate curving topographic elevation contour arcs in opposite corners
  const contourStroke = `rgba(${inkRgb}, 0.045)`;
  targetCtx.strokeStyle = contourStroke;
  targetCtx.lineCap = 'round';

  const drawCornerContours = (ox, oy, baseR, startA, endA, count) => {
    for (let i = 0; i < count; i++) {
      const r = baseR + i * Math.min(w, h) * 0.075;
      targetCtx.lineWidth = i % 2 === 0 ? 1.15 : 0.85;
      targetCtx.setLineDash(i % 2 === 1 ? [6, 8] : []);
      targetCtx.beginPath();
      const steps = 28;
      for (let s = 0; s <= steps; s++) {
        const u = s / steps;
        const a = startA + (endA - startA) * u;
        const wave = Math.sin(u * Math.PI * 3 + i * 1.1) * (6 + i * 2.2);
        const px = ox + Math.cos(a) * (r + wave);
        const py = oy + Math.sin(a) * (r + wave * 0.7);
        if (s === 0) targetCtx.moveTo(px, py);
        else targetCtx.lineTo(px, py);
      }
      targetCtx.stroke();
    }
    targetCtx.setLineDash([]);
  };

  drawCornerContours(-w * 0.06, -h * 0.04, Math.min(w, h) * 0.18, 0.08, Math.PI * 0.48, 4);
  drawCornerContours(w * 1.06, h * 1.04, Math.min(w, h) * 0.2, Math.PI * 1.05, Math.PI * 1.48, 4);

  // 2. Subtle hand-drawn cartographer's compass rose watermark
  const rx = w * 0.84;
  const ry = h * 0.24;
  const rad = clamp(Math.min(w, h) * 0.135, 42, 92);

  targetCtx.save();
  targetCtx.translate(rx, ry);

  // Faint radiating rhumb lines extending out into the parchment
  targetCtx.strokeStyle = `rgba(${inkRgb}, 0.032)`;
  targetCtx.lineWidth = 0.8;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    targetCtx.beginPath();
    targetCtx.moveTo(Math.cos(a) * rad * 1.08, Math.sin(a) * rad * 1.08);
    targetCtx.lineTo(Math.cos(a) * rad * 2.5, Math.sin(a) * rad * 2.5);
    targetCtx.stroke();
  }

  // Outer graduated compass ring & inner hairline ring
  targetCtx.strokeStyle = `rgba(${inkRgb}, 0.045)`;
  targetCtx.lineWidth = 1.25;
  targetCtx.beginPath();
  targetCtx.arc(0, 0, rad, 0, TWO_PI);
  targetCtx.stroke();

  targetCtx.lineWidth = 0.85;
  targetCtx.beginPath();
  targetCtx.arc(0, 0, rad * 0.88, 0, TWO_PI);
  targetCtx.stroke();

  // Degree tick marks around the perimeter
  for (let i = 0; i < 32; i++) {
    const a = (i * TWO_PI) / 32;
    const inner = i % 4 === 0 ? rad * 0.82 : rad * 0.88;
    targetCtx.beginPath();
    targetCtx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
    targetCtx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    targetCtx.stroke();
  }

  // 4 intercardinal (NE, SE, SW, NW) slender needles
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const tipX = Math.cos(a) * rad * 0.66;
    const tipY = Math.sin(a) * rad * 0.66;
    const lx = Math.cos(a - Math.PI / 2) * rad * 0.1;
    const ly = Math.sin(a - Math.PI / 2) * rad * 0.1;
    const rx2 = Math.cos(a + Math.PI / 2) * rad * 0.1;
    const ry2 = Math.sin(a + Math.PI / 2) * rad * 0.1;

    targetCtx.fillStyle = `rgba(${inkRgb}, 0.045)`;
    targetCtx.beginPath();
    targetCtx.moveTo(0, 0);
    targetCtx.lineTo(tipX, tipY);
    targetCtx.lineTo(lx, ly);
    targetCtx.closePath();
    targetCtx.fill();

    targetCtx.strokeStyle = `rgba(${inkRgb}, 0.045)`;
    targetCtx.lineWidth = 0.9;
    targetCtx.beginPath();
    targetCtx.moveTo(0, 0);
    targetCtx.lineTo(tipX, tipY);
    targetCtx.lineTo(rx2, ry2);
    targetCtx.closePath();
    targetCtx.stroke();
  }

  // 4 cardinal (N, E, S, W) classic shaded compass star needles
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 - Math.PI / 2;
    const len = i === 0 ? rad * 1.04 : rad * 0.92;
    const tipX = Math.cos(a) * len;
    const tipY = Math.sin(a) * len;
    const lx = Math.cos(a - Math.PI / 2) * rad * 0.15;
    const ly = Math.sin(a - Math.PI / 2) * rad * 0.15;
    const rx2 = Math.cos(a + Math.PI / 2) * rad * 0.15;
    const ry2 = Math.sin(a + Math.PI / 2) * rad * 0.15;

    targetCtx.fillStyle = `rgba(${inkRgb}, 0.055)`;
    targetCtx.beginPath();
    targetCtx.moveTo(0, 0);
    targetCtx.lineTo(tipX, tipY);
    targetCtx.lineTo(lx, ly);
    targetCtx.closePath();
    targetCtx.fill();

    targetCtx.strokeStyle = `rgba(${inkRgb}, 0.05)`;
    targetCtx.lineWidth = 1.0;
    targetCtx.beginPath();
    targetCtx.moveTo(0, 0);
    targetCtx.lineTo(tipX, tipY);
    targetCtx.lineTo(rx2, ry2);
    targetCtx.closePath();
    targetCtx.stroke();
  }

  // Center jewel eyelet
  targetCtx.fillStyle = `rgba(${inkRgb}, 0.05)`;
  targetCtx.beginPath();
  targetCtx.arc(0, 0, rad * 0.06, 0, TWO_PI);
  targetCtx.fill();

  // Delicate serif cardinal letters (N, E, S, W)
  targetCtx.fillStyle = `rgba(${inkRgb}, 0.06)`;
  targetCtx.font = `600 ${Math.round(rad * 0.22)}px Georgia, "Iowan Old Style", serif`;
  targetCtx.textAlign = 'center';
  targetCtx.textBaseline = 'middle';
  targetCtx.fillText('N', 0, -rad * 1.2);
  targetCtx.fillText('S', 0, rad * 1.18);
  targetCtx.fillText('E', rad * 1.18, 0);
  targetCtx.fillText('W', -rad * 1.18, 0);

  targetCtx.restore();
  targetCtx.restore();
}

const BIOME_PARTICLE_STYLES = {
  forest: { colors: ['#5fa052', '#8fd16a', '#3f7640', '#b7e288'], shape: 'leaf' },
  field: { colors: ['#f7da74', '#e6b63c', '#fff0a8', '#d69824'], shape: 'chaff' },
  river: { colors: ['#6ec4dc', '#3f96ba', '#bceeff', '#e6f9ff'], shape: 'circle' },
  village: { colors: ['#d96b43', '#c83e32', '#ffd45e', '#f5e4c8'], shape: 'sparkle' },
  rail: { colors: ['#d8cfc0', '#8d99ab', '#f2e8d4', '#b88c5a'], shape: 'circle' },
  meadow: { colors: ['#b5dc82', '#f7cf48', '#fffdf4', '#8bc45f'], shape: 'leaf' }
};

// ============================================================================
// Main Renderer Factory
// ============================================================================

export function createRenderer(canvas) {
  const ctx = canvas ? canvas.getContext('2d') : null;

  let width = 800;
  let height = 600;
  let dpr = 1;

  // Active biome theme ('spring' | 'autumn' | 'winter' | 'blossom' | 'twilight')
  let activeThemeId = 'spring';

  // Camera in world coordinates (point shown at screen center)
  const camera = { x: 0, y: 0, zoom: 1.0 };
  let cameraTarget = null; // { x, y } for smooth centerOn glides
  const cameraImpulse = { x: 0, y: 0, vx: 0, vy: 0 };

  let preview = null;
  let dragGhost = null;
  const dragSpring = {
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    ox: 0,
    oy: 0,
    lift: 1,
    settled: true,
    wasLocked: false
  };
  let rafId = null;
  let lastFrameTime = 0;

  // Connected-group golden pulse highlight (from tapping HUD mission/flag chips)
  let groupHighlight = null; // { keys: Set<string>, startTime: number, duration: number }

  // Cached river/rail chains (3+ tiles) for drifting boats & miniature trains
  let lastBoardFingerprint = '';
  let riverChains = [];
  let railChains = [];

  // Visual juice pools
  const particles = [];
  const shockwaves = [];
  const popups = [];

  // Drifting translucent storybook cloud shadows in world space
  const clouds = Array.from({ length: 7 }, (_, i) => {
    const r = mulberry32(101 + i * 73);
    return {
      x: (r() - 0.5) * 1800,
      y: (r() - 0.5) * 1400,
      rx: 130 + r() * 140,
      ry: 70 + r() * 65,
      vx: 6 + r() * 8,
      vy: 1.5 + r() * 3,
      alpha: 0.032 + r() * 0.025
    };
  });

  // 3 tiny drifting bird flocks (3-4 delicate V-wing silhouettes) gliding lazily over the landscape
  const birdFlocks = Array.from({ length: 3 }, (_, fIdx) => {
    const r = mulberry32(523 + fIdx * 131);
    const angle = -0.35 + (r() - 0.5) * 0.55;
    const speed = 22 + r() * 12;
    const birdCount = 3 + (fIdx % 2);
    const birds = Array.from({ length: birdCount }, (_, bIdx) => ({
      ox: bIdx === 0 ? 0 : -bIdx * (9 + r() * 5),
      oy: bIdx === 0 ? 0 : (bIdx % 2 === 1 ? -1 : 1) * (6 + bIdx * 4 + r() * 3),
      scale: 0.78 + r() * 0.34,
      phase: r() * TWO_PI,
      flapSpeed: 0.0075 + r() * 0.0025
    }));
    return {
      x: (r() - 0.5) * 1300,
      y: (r() - 0.5) * 1000,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      heading: angle,
      birds
    };
  });

  // ~14 softly drifting sunlit dandelion / pollen motes across the viewport
  const pollenMotes = Array.from({ length: 14 }, (_, i) => {
    const r = mulberry32(811 + i * 97);
    return {
      u: r(),
      v: r(),
      vu: 0.008 + r() * 0.011,
      vv: -0.004 - r() * 0.006,
      amp: 6 + r() * 10,
      freq: 0.0008 + r() * 0.0009,
      phase: r() * TWO_PI,
      radius: 1.4 + r() * 1.5,
      alpha: 0.24 + r() * 0.24
    };
  });

  function setTheme(themeId) {
    if (themeId && THEMES[themeId]) {
      activeThemeId = themeId;
    }
  }

  function getTheme() {
    return activeThemeId;
  }

  function highlightGroup(keysSet, durationMs = 2200) {
    const raw = keysSet && keysSet.keys instanceof Set ? keysSet.keys : keysSet;
    const set = raw instanceof Set ? new Set(raw) : Array.isArray(raw) ? new Set(raw) : new Set();
    if (set.size === 0) {
      groupHighlight = null;
      return;
    }
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    groupHighlight = {
      keys: set,
      startTime: now,
      duration: Math.max(400, Number(durationMs) || 2200)
    };
  }

  function refreshLivingChains(board) {
    if (!board) {
      if (lastBoardFingerprint !== '') {
        lastBoardFingerprint = '';
        riverChains = [];
        railChains = [];
      }
      return;
    }
    const entries = getBoardEntries(board);
    let fp = `${entries.length}`;
    if (entries.length > 0) {
      const first = entries[0];
      const last = entries[entries.length - 1];
      fp += `:${first[0]}:${last[0]}:${(last[1] && last[1].id) || 0}`;
    }
    if (fp === lastBoardFingerprint) return;
    lastBoardFingerprint = fp;
    riverChains = buildTerrainChains(board, 'river');
    railChains = buildTerrainChains(board, 'rail');
  }

  function resize() {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : null;
    const cssW = Math.max(1, Math.round((rect && rect.width) || canvas.clientWidth || window.innerWidth || 800));
    const cssH = Math.max(1, Math.round((rect && rect.height) || canvas.clientHeight || window.innerHeight || 600));
    dpr = Math.min(2.5, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
    width = cssW;
    height = cssH;
    const targetW = Math.round(cssW * dpr);
    const targetH = Math.round(cssH * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
  }

  function setCamera({ x, y, zoom } = {}) {
    cameraTarget = null;
    if (typeof x === 'number' && Number.isFinite(x)) camera.x = x;
    if (typeof y === 'number' && Number.isFinite(y)) camera.y = y;
    if (typeof zoom === 'number' && Number.isFinite(zoom)) {
      camera.zoom = clamp(zoom, MIN_ZOOM, MAX_ZOOM);
    }
  }

  function getCamera() {
    return { x: camera.x, y: camera.y, zoom: camera.zoom };
  }

  function panBy(dx, dy) {
    cameraTarget = null;
    camera.x -= dx / camera.zoom;
    camera.y -= dy / camera.zoom;
  }

  function screenToWorld(sx, sy) {
    return {
      x: (sx - width * 0.5) / camera.zoom + camera.x,
      y: (sy - height * 0.5) / camera.zoom + camera.y
    };
  }

  function worldToHex(wx, wy) {
    return pixelToAxial(wx, wy, HEX_SIZE);
  }

  function zoomAt(factor, sx = width * 0.5, sy = height * 0.5) {
    cameraTarget = null;
    const before = screenToWorld(sx, sy);
    camera.zoom = clamp(camera.zoom * factor, MIN_ZOOM, MAX_ZOOM);
    camera.x = before.x - (sx - width * 0.5) / camera.zoom;
    camera.y = before.y - (sy - height * 0.5) / camera.zoom;
  }

  function centerOn(q = 0, r = 0) {
    const pos = axialToPixel(q, r, HEX_SIZE);
    cameraTarget = { x: pos.x, y: pos.y };
  }

  function setPreview(previewOrNull) {
    preview = previewOrNull || null;
  }

  function setDragGhost(dragOrNull) {
    if (!dragOrNull || typeof dragOrNull !== 'object') {
      dragGhost = null;
      dragSpring.active = false;
      dragSpring.vx = 0;
      dragSpring.vy = 0;
      dragSpring.ox = 0;
      dragSpring.oy = 0;
      dragSpring.lift = 1;
      dragSpring.settled = true;
      dragSpring.wasLocked = false;
      return;
    }
    dragGhost = dragOrNull;
    if (
      !dragSpring.active &&
      typeof dragOrNull.pointerWorldX === 'number' &&
      typeof dragOrNull.pointerWorldY === 'number' &&
      Number.isFinite(dragOrNull.pointerWorldX) &&
      Number.isFinite(dragOrNull.pointerWorldY)
    ) {
      dragSpring.active = true;
      dragSpring.x = dragOrNull.pointerWorldX;
      dragSpring.y = dragOrNull.pointerWorldY;
      dragSpring.vx = 0;
      dragSpring.vy = 0;
      dragSpring.ox = 0;
      dragSpring.oy = 0;
      dragSpring.lift = 1;
      dragSpring.settled = true;
      dragSpring.wasLocked = false;
    }
  }

  function spawnParticles(
    wx,
    wy,
    count,
    palette,
    speed = 55,
    life = 750,
    sizeMin = 2.5,
    sizeMax = 5.5,
    shape = null
  ) {
    for (let i = 0; i < count; i++) {
      const angle = (TWO_PI * i) / count + (Math.random() - 0.5) * 0.6;
      const spd = speed * (0.45 + Math.random() * 0.85);
      const resolvedShape = shape || (Math.random() < 0.45 ? 'sparkle' : 'circle');
      particles.push({
        x: wx + (Math.random() - 0.5) * 16,
        y: wy + (Math.random() - 0.5) * 16,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 18,
        rot: Math.random() * TWO_PI,
        vrot: (Math.random() - 0.5) * 7.5,
        life: 0,
        maxLife: life * (0.75 + Math.random() * 0.45),
        size: sizeMin + Math.random() * (sizeMax - sizeMin),
        color: palette[Math.floor(Math.random() * palette.length)],
        shape: resolvedShape,
        sparkle: resolvedShape === 'sparkle'
      });
    }
  }

  function spawnShockwave(wx, wy, startR = HEX_SIZE * 0.48, endR = HEX_SIZE * 1.28, color = 'rgba(246, 236, 212, 0.58)', lineWidth = 3.2, maxLife = 440) {
    shockwaves.push({
      x: wx,
      y: wy,
      startR,
      endR,
      color,
      lineWidth,
      life: 0,
      maxLife
    });
  }

  function triggerCameraImpulse(strength = 2.2) {
    const s = clamp(Number(strength) || 2.0, 0.8, 2.5);
    cameraImpulse.vy = Math.max(cameraImpulse.vy, s * 17);
    cameraImpulse.vx += (Math.random() - 0.5) * s * 9;
  }

  function spawnPopup(wx, wy, text, color = '#4a3d2d', bg = 'rgba(255, 250, 238, 0.94)', delay = 0, sprite = null) {
    popups.push({
      x: wx,
      y: wy,
      text,
      sprite,
      color,
      bg,
      life: -delay,
      maxLife: 1350
    });
  }

  function pickDominantBiome(tile) {
    if (!tile) return null;
    const edges = Array.isArray(tile.edges) ? tile.edges : [];
    const counts = {};
    for (let i = 0; i < edges.length; i++) {
      const t = edges[i];
      if (!t || t === 'meadow') continue;
      counts[t] = (counts[t] || 0) + 1;
    }
    let best = null;
    let bestCount = 0;
    for (const key of Object.keys(counts)) {
      if (counts[key] > bestCount) {
        best = key;
        bestCount = counts[key];
      }
    }
    return best || (tile.center && tile.center !== 'meadow' ? tile.center : 'meadow');
  }

  function triggerPlacementEffect(effectData = {}) {
    const q = typeof effectData.q === 'number' ? effectData.q : 0;
    const r = typeof effectData.r === 'number' ? effectData.r : 0;
    const pos = axialToPixel(q, r, HEX_SIZE);
    const theme = getThemePalette(activeThemeId);

    // Subtle soft dust-ring shockwave on every tile placement
    spawnShockwave(pos.x, pos.y, HEX_SIZE * 0.46, HEX_SIZE * 1.24, 'rgba(248, 238, 214, 0.62)', 3.2, 420);

    // Biome-themed tactile particle burst (leaves, golden chaff, cerulean droplets, warm terracotta sparks)
    const dominantBiome = pickDominantBiome(effectData.tile);
    const biomeStyle = (dominantBiome && BIOME_PARTICLE_STYLES[dominantBiome]) || null;
    spawnParticles(
      pos.x,
      pos.y,
      10,
      biomeStyle ? biomeStyle.colors : theme.particles,
      72,
      720,
      2.6,
      5.6,
      biomeStyle ? biomeStyle.shape : null
    );
    // Secondary warm theme dust puffs
    spawnParticles(
      pos.x,
      pos.y,
      6,
      theme.particles,
      52,
      560,
      2.0,
      4.2,
      'circle'
    );

    const pts = effectData.pointsGained ?? effectData.points ?? 0;
    if (pts > 0) {
      spawnPopup(pos.x, pos.y - 24, `+${pts}`, '#4b6c36', 'rgba(255, 251, 240, 0.95)', 0, null);
    }

    // Landmark placement bonus popup + golden sparkle burst
    const landmarkId = effectData.landmark || (effectData.tile && effectData.tile.landmark) || null;
    const landmarkBonus = Number(effectData.landmarkBonus || 0);
    if (landmarkId || landmarkBonus > 0) {
      const meta = (landmarkId && LANDMARK_META[landmarkId]) || {
        sprite: 'sparkle',
        label: (effectData.landmarkName && String(effectData.landmarkName).toUpperCase()) || 'LANDMARK'
      };
      spawnParticles(
        pos.x,
        pos.y - 10,
        28,
        ['#ffd85c', '#fff4b8', '#f5b82e', '#ffffff', '#f7c552'],
        115,
        1040,
        3.2,
        7
      );
      const lmLabel = landmarkBonus > 0 ? `${meta.label} +${landmarkBonus}` : meta.label;
      spawnPopup(
        pos.x,
        pos.y - 46,
        lmLabel,
        '#7c4804',
        'rgba(255, 245, 200, 0.98)',
        70,
        meta.sprite || 'sparkle'
      );
    }

    // Harmony Streak popup + ember sparkle burst when streak >= 2
    const streak = Number(effectData.streak || 0);
    const streakBonus = Number(effectData.streakBonus || 0);
    if (streak >= 2) {
      spawnParticles(
        pos.x,
        pos.y - 6,
        14 + Math.min(streak, 6) * 2,
        ['#ff9f43', '#ffd85c', '#ff6b6b', '#fff3b0'],
        88,
        820,
        2.6,
        5.8
      );
      const streakLabel = streakBonus > 0 ? `×${streak} STREAK +${streakBonus}` : `×${streak} STREAK`;
      spawnPopup(
        pos.x,
        pos.y - (landmarkId || landmarkBonus > 0 ? 72 : 46),
        streakLabel,
        '#9c3608',
        'rgba(255, 240, 214, 0.97)',
        100,
        'streak'
      );
    }

    // Perfect 6/6 & Double Perfect celebration
    const perfects = effectData.newPerfects;
    const perfectList = Array.isArray(perfects)
      ? perfects
      : typeof perfects === 'number' && perfects > 0
        ? [{ q, r }]
        : [];
    const isDoublePerfect = Boolean(effectData.isDoublePerfect || perfectList.length >= 2);
    if (perfectList.length > 0) {
      triggerCameraImpulse(isDoublePerfect ? 2.5 : 1.9);
      spawnShockwave(
        pos.x,
        pos.y,
        HEX_SIZE * 0.65,
        HEX_SIZE * (isDoublePerfect ? 2.05 : 1.65),
        'rgba(246, 200, 68, 0.78)',
        isDoublePerfect ? 4.4 : 3.6,
        620
      );
      perfectList.forEach((p, idx) => {
        const coord = typeof p === 'string' ? parseHexKey(p) : p;
        const pPos = axialToPixel(coord.q ?? q, coord.r ?? r, HEX_SIZE);
        spawnParticles(
          pPos.x,
          pPos.y,
          26,
          ['#ffd85c', '#fff3b0', '#f5b82e', '#ffffff'],
          105,
          950,
          3,
          6.5,
          'sparkle'
        );
        spawnPopup(
          pPos.x,
          pPos.y - 52 - idx * 24,
          'PERFECT! +1 Tile',
          '#9e6409',
          'rgba(255, 246, 206, 0.97)',
          120,
          'perfect'
        );
      });
      if (isDoublePerfect) {
        spawnPopup(
          pos.x,
          pos.y - 82,
          'DOUBLE PERFECT! +2 Bonus',
          '#7d4204',
          'rgba(255, 242, 186, 0.99)',
          160,
          'perfect'
        );
      }
    }

    // Flag closed celebration (supports both effectData.completedFlags and flag items inside completedQuests)
    const completedQuests = Array.isArray(effectData.completedQuests) ? effectData.completedQuests : [];
    const completedFlags = Array.isArray(effectData.completedFlags) ? effectData.completedFlags : [];
    const seenQuestIds = new Set();

    if (completedFlags.length > 0 || completedQuests.some((qu) => qu && qu.type === 'flag')) {
      triggerCameraImpulse(2.4);
      spawnShockwave(pos.x, pos.y, HEX_SIZE * 0.6, HEX_SIZE * 1.95, 'rgba(232, 114, 62, 0.72)', 4.0, 600);
    }

    completedFlags.forEach((flag, idx) => {
      if (flag && flag.id !== undefined) seenQuestIds.add(flag.id);
      const fCoord =
        typeof flag.q === 'number' && typeof flag.r === 'number'
          ? { q: flag.q, r: flag.r }
          : { q, r };
      const fPos = axialToPixel(fCoord.q, fCoord.r, HEX_SIZE);
      const rewardTiles = flag.rewardTiles ?? 5;
      spawnParticles(
        fPos.x,
        fPos.y - 16,
        34,
        ['#ffd85c', '#fff4b8', '#f5a623', '#ffffff', '#f7c552'],
        125,
        1120,
        3.5,
        7.5
      );
      spawnPopup(
        fPos.x,
        fPos.y - 72 - idx * 26,
        `FLAG CLOSED! +${rewardTiles} Tiles`,
        '#8a4b06',
        'rgba(255, 244, 194, 0.98)',
        160,
        'flag'
      );
    });

    // Bubble mission completion celebration
    completedQuests.forEach((quest, idx) => {
      if (quest && quest.id !== undefined && seenQuestIds.has(quest.id)) return;
      const isFlag = quest && quest.type === 'flag';
      const isNeighbor = quest && quest.type === 'neighbor';
      const isSurround = quest && quest.type === 'surround';
      const isExact = quest && quest.type === 'exact';
      const qCoord =
        typeof quest.q === 'number' && typeof quest.r === 'number'
          ? { q: quest.q, r: quest.r }
          : { q, r };
      const qPos = axialToPixel(qCoord.q, qCoord.r, HEX_SIZE);
      const defaultReward = isNeighbor ? 4 : 5;
      const rewardTiles = quest.rewardTiles ?? defaultReward;
      const titleUpper =
        quest && typeof quest.title === 'string' && quest.title.trim()
          ? quest.title.trim().toUpperCase()
          : '';

      let particleCount = 28;
      let palette = ['#ffd85c', '#8fd16a', '#fff6d1', '#f4a261'];
      let popupSprite = isExact ? 'exact' : 'target';
      let popupText = titleUpper
        ? `${titleUpper}! +${rewardTiles} Tiles`
        : `MISSION +${rewardTiles} Tiles`;
      let textColor = '#7d4f0a';
      let bgColor = 'rgba(255, 244, 198, 0.98)';

      if (isFlag) {
        particleCount = 34;
        palette = ['#ffd85c', '#fff4b8', '#f5a623', '#ffffff'];
        popupSprite = 'flag';
        popupText = `${titleUpper || 'FLAG CLOSED'}! +${rewardTiles} Tiles`;
      } else if (isNeighbor) {
        particleCount = 32;
        palette = ['#e8998d', '#8fd16a', '#ffd85c', '#fff4e6'];
        popupSprite = 'harmony';
        popupText = `${titleUpper || 'HARMONY PAIR'}! +${rewardTiles} Tiles`;
        textColor = '#6e342d';
        bgColor = 'rgba(255, 242, 236, 0.98)';
      } else if (isSurround) {
        particleCount = 36;
        palette = ['#ffd84d', '#fff6c2', '#f0a51a', '#ffffff'];
        popupSprite = 'crown';
        popupText = `${titleUpper || 'CROWN RING'}! +${rewardTiles} Tiles`;
        textColor = '#7a4c06';
        bgColor = 'rgba(255, 246, 204, 0.98)';
      }

      spawnParticles(
        qPos.x,
        qPos.y - 12,
        particleCount,
        palette,
        isSurround ? 128 : 115,
        isSurround ? 1120 : 1050,
        3.2,
        isSurround ? 7.4 : 7
      );
      spawnPopup(
        qPos.x,
        qPos.y - 68 - idx * 26,
        popupText,
        textColor,
        bgColor,
        200,
        popupSprite
      );
    });

    // Level-up celebration burst
    const levelUps = Array.isArray(effectData.levelUps) ? effectData.levelUps : [];
    levelUps.forEach((lu, idx) => {
      spawnParticles(
        pos.x,
        pos.y - 22,
        30,
        ['#ffe066', '#ffffff', '#9be27a', '#f7b267'],
        130,
        1150,
        3.2,
        7.2
      );
      const lvlLabel = lu && lu.name ? `Lv.${lu.level} ${lu.name}! +${lu.rewardTiles ?? 5} Tiles` : 'LEVEL UP!';
      spawnPopup(
        pos.x,
        pos.y - 96 - idx * 26,
        lvlLabel,
        '#5a4212',
        'rgba(255, 249, 214, 0.98)',
        260,
        'level'
      );
    });

    // Challenge & Landmark unlock celebration bursts
    const unlockedLandmarks = Array.isArray(effectData.newlyUnlockedLandmarks)
      ? effectData.newlyUnlockedLandmarks
      : [];
    const unlockedChallenges = Array.isArray(effectData.newlyUnlockedChallenges)
      ? effectData.newlyUnlockedChallenges
      : [];

    unlockedLandmarks.forEach((lm, idx) => {
      const id = typeof lm === 'string' ? lm : lm && lm.id;
      const meta = (id && LANDMARK_META[id]) || null;
      const spriteName = (meta && meta.sprite) || 'sparkle';
      const name = (lm && lm.name) || (meta && meta.label) || id || 'LANDMARK';
      spawnParticles(
        pos.x,
        pos.y - 24,
        34,
        ['#ffd85c', '#9be27a', '#ffffff', '#f7b267', '#ffe885'],
        135,
        1220,
        3.5,
        7.5
      );
      spawnPopup(
        pos.x,
        pos.y - 114 - idx * 26,
        `UNLOCKED: ${name}`,
        '#6e3f04',
        'rgba(255, 248, 206, 0.98)',
        300 + idx * 80,
        spriteName
      );
    });

    unlockedChallenges.forEach((ch, idx) => {
      const chName = typeof ch === 'string' ? ch : (ch && ch.name) || 'Challenge Complete';
      spawnParticles(
        pos.x,
        pos.y - 26,
        28,
        ['#ffd85c', '#74c69d', '#f4a261', '#ffffff', '#e76f51'],
        128,
        1180,
        3.2,
        7.0
      );
      spawnPopup(
        pos.x,
        pos.y - 116 - (unlockedLandmarks.length + idx) * 26,
        `${chName}!`,
        '#5a3a08',
        'rgba(255, 248, 210, 0.98)',
        340 + idx * 80,
        'medal'
      );
    });
  }

  /**
   * Renders any tile cleanly onto an external HUD preview canvas (or 2D context)
   * at ultra-crisp DPR with tactile 3D wooden tile thickness.
   */
  function renderTileToCanvas(canvasOrCtx, tile, size) {
    if (!canvasOrCtx || !tile) return;

    let targetCtx = canvasOrCtx;
    let cssW = 112;
    let cssH = 112;

    if (typeof canvasOrCtx.getContext === 'function') {
      const c = canvasOrCtx;
      const localDpr = Math.min(3, (typeof window !== 'undefined' && window.devicePixelRatio) || 1);
      const rect = c.getBoundingClientRect ? c.getBoundingClientRect() : null;
      cssW = Math.max(1, Math.round((rect && rect.width) || c.clientWidth || c.width || 112));
      cssH = Math.max(1, Math.round((rect && rect.height) || c.clientHeight || c.height || 112));
      const targetW = Math.round(cssW * localDpr);
      const targetH = Math.round(cssH * localDpr);
      if (c.width !== targetW || c.height !== targetH) {
        c.width = targetW;
        c.height = targetH;
      }
      targetCtx = c.getContext('2d');
      targetCtx.setTransform(localDpr, 0, 0, localDpr, 0, 0);
      targetCtx.clearRect(0, 0, cssW, cssH);
    } else if (canvasOrCtx.canvas) {
      cssW = canvasOrCtx.canvas.width;
      cssH = canvasOrCtx.canvas.height;
      targetCtx.clearRect(0, 0, cssW, cssH);
    }

    const fitSize = size || Math.min(cssW, cssH) * 0.42;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const theme = getThemePalette(activeThemeId);
    drawHexTile(targetCtx, cssW * 0.5, cssH * 0.455, fitSize, tile, now, {
      elevation: 0,
      scale: 1,
      alpha: 1,
      showShadow: true,
      isPreview: false,
      depthScale: 1.18,
      theme
    });
  }

  function updateEffects(dtSec) {
    // Smooth centerOn camera glide
    if (cameraTarget) {
      const k = 1 - Math.exp(-8.5 * dtSec);
      camera.x += (cameraTarget.x - camera.x) * k;
      camera.y += (cameraTarget.y - camera.y) * k;
      if (Math.hypot(cameraTarget.x - camera.x, cameraTarget.y - camera.y) < 0.5) {
        camera.x = cameraTarget.x;
        camera.y = cameraTarget.y;
        cameraTarget = null;
      }
    }

    // Damped spring micro-impulse bounce (±2.5px)
    if (
      Math.abs(cameraImpulse.x) > 0.01 ||
      Math.abs(cameraImpulse.y) > 0.01 ||
      Math.abs(cameraImpulse.vx) > 0.05 ||
      Math.abs(cameraImpulse.vy) > 0.05
    ) {
      const kImp = 260;
      const cImp = 19;
      const ax = -cameraImpulse.x * kImp - cameraImpulse.vx * cImp;
      const ay = -cameraImpulse.y * kImp - cameraImpulse.vy * cImp;
      cameraImpulse.vx += ax * dtSec;
      cameraImpulse.vy += ay * dtSec;
      cameraImpulse.x = clamp(cameraImpulse.x + cameraImpulse.vx * dtSec, -2.5, 2.5);
      cameraImpulse.y = clamp(cameraImpulse.y + cameraImpulse.vy * dtSec, -2.5, 2.5);
    } else {
      cameraImpulse.x = 0;
      cameraImpulse.y = 0;
      cameraImpulse.vx = 0;
      cameraImpulse.vy = 0;
    }

    // Drift clouds gently
    for (const c of clouds) {
      c.x += c.vx * dtSec;
      c.y += c.vy * dtSec;
      if (c.x - camera.x > 1100) c.x = camera.x - 1100;
      if (c.y - camera.y > 900) c.y = camera.y - 900;
    }

    // Drift miniature bird flocks lazily across the sky
    for (let i = 0; i < birdFlocks.length; i++) {
      const f = birdFlocks[i];
      f.x += f.vx * dtSec;
      f.y += f.vy * dtSec;
      if (f.x - camera.x > 980) f.x = camera.x - 980;
      if (f.x - camera.x < -980) f.x = camera.x + 980;
      if (f.y - camera.y > 780) f.y = camera.y - 780;
      if (f.y - camera.y < -780) f.y = camera.y + 780;
    }

    // Drift sunlit dandelion / pollen motes gently across viewport
    for (let i = 0; i < pollenMotes.length; i++) {
      const m = pollenMotes[i];
      m.u = wrap01(m.u + m.vu * dtSec);
      m.v = wrap01(m.v + m.vv * dtSec);
    }

    // Step zero-lag 1:1 free drag & crisp tactile soft-lock spring physics
    if (
      dragGhost &&
      dragGhost.tile &&
      typeof dragGhost.pointerWorldX === 'number' &&
      typeof dragGhost.pointerWorldY === 'number' &&
      Number.isFinite(dragGhost.pointerWorldX) &&
      Number.isFinite(dragGhost.pointerWorldY)
    ) {
      const pointerX = dragGhost.pointerWorldX;
      const pointerY = dragGhost.pointerWorldY;

      if (!dragSpring.active) {
        dragSpring.active = true;
        dragSpring.x = pointerX;
        dragSpring.y = pointerY;
        dragSpring.vx = 0;
        dragSpring.vy = 0;
        dragSpring.ox = 0;
        dragSpring.oy = 0;
        dragSpring.lift = 1;
        dragSpring.settled = true;
        dragSpring.wasLocked = false;
      }

      const lockHex = dragGhost.lockHex;
      const isLocked = Boolean(
        lockHex && typeof lockHex.q === 'number' && typeof lockHex.r === 'number'
      );
      let targetLift = 1.0;

      if (isLocked) {
        const hexCenter = axialToPixel(lockHex.q, lockHex.r, HEX_SIZE);
        // Tactile magnetic blend: elastic spring tension toward pointer before releasing lock
        const targetX = hexCenter.x + (pointerX - hexCenter.x) * 0.28;
        const targetY = hexCenter.y + (pointerY - hexCenter.y) * 0.28;
        targetLift = 0.35;

        if (!dragSpring.wasLocked) {
          dragSpring.vx = 0;
          dragSpring.vy = 0;
        }
        dragSpring.ox = 0;
        dragSpring.oy = 0;
        dragSpring.settled = false;
        dragSpring.wasLocked = true;

        const stiffness = 780;
        const damping = 52;
        const subSteps = Math.max(1, Math.ceil(dtSec / 0.004));
        const subDt = dtSec / subSteps;
        for (let s = 0; s < subSteps; s++) {
          const ax = (targetX - dragSpring.x) * stiffness - dragSpring.vx * damping;
          const ay = (targetY - dragSpring.y) * stiffness - dragSpring.vy * damping;
          dragSpring.vx += ax * subDt;
          dragSpring.vy += ay * subDt;
          dragSpring.x += dragSpring.vx * subDt;
          dragSpring.y += dragSpring.vy * subDt;
        }
      } else {
        if (dragSpring.wasLocked) {
          // Just popped out of a soft lock: spring the release offset to 0 while tracking pointer 1:1
          dragSpring.ox = dragSpring.x - pointerX;
          dragSpring.oy = dragSpring.y - pointerY;
          dragSpring.vx = 0;
          dragSpring.vy = 0;
          dragSpring.settled = false;
          dragSpring.wasLocked = false;
        }

        if (dragSpring.settled) {
          // Zero-lag 1:1 tracking at any zoom level
          dragSpring.x = pointerX;
          dragSpring.y = pointerY;
          dragSpring.vx = 0;
          dragSpring.vy = 0;
          dragSpring.ox = 0;
          dragSpring.oy = 0;
        } else {
          // Ultra-crisp critically-damped release pop (~50ms) collapsing offset to 0 with zero trailing lag
          const stiffness = 1800;
          const damping = 85;
          const subSteps = Math.max(1, Math.ceil(dtSec / 0.004));
          const subDt = dtSec / subSteps;
          for (let s = 0; s < subSteps; s++) {
            const ax = -dragSpring.ox * stiffness - dragSpring.vx * damping;
            const ay = -dragSpring.oy * stiffness - dragSpring.vy * damping;
            dragSpring.vx += ax * subDt;
            dragSpring.vy += ay * subDt;
            dragSpring.ox += dragSpring.vx * subDt;
            dragSpring.oy += dragSpring.vy * subDt;
          }

          const snapEps = 0.5 / Math.max(MIN_ZOOM, camera.zoom);
          if (Math.hypot(dragSpring.ox, dragSpring.oy) <= snapEps) {
            dragSpring.ox = 0;
            dragSpring.oy = 0;
            dragSpring.vx = 0;
            dragSpring.vy = 0;
            dragSpring.settled = true;
          }
          dragSpring.x = pointerX + dragSpring.ox;
          dragSpring.y = pointerY + dragSpring.oy;
        }
      }

      const liftK = 1 - Math.exp(-22 * dtSec);
      dragSpring.lift += (targetLift - dragSpring.lift) * liftK;
    }

    // Update shockwaves
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i];
      sw.life += dtSec * 1000;
      if (sw.life >= sw.maxLife) {
        shockwaves.splice(i, 1);
      }
    }

    // Update particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += dtSec * 1000;
      if (p.life >= p.maxLife) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dtSec;
      p.y += p.vy * dtSec;
      if (typeof p.rot === 'number' && typeof p.vrot === 'number') {
        p.rot += p.vrot * dtSec;
      }
      p.vx *= Math.pow(0.18, dtSec);
      p.vy = p.vy * Math.pow(0.25, dtSec) + 28 * dtSec;
    }

    // Update floating score/quest popups
    for (let i = popups.length - 1; i >= 0; i--) {
      const pop = popups[i];
      pop.life += dtSec * 1000;
      if (pop.life >= pop.maxLife) {
        popups.splice(i, 1);
      }
    }
  }

  function drawBackground(theme) {
    const cx = width * 0.5;
    const cy = height * 0.5;
    const radius = Math.max(width, height) * 0.78;
    const grad = ctx.createRadialGradient(cx, cy, radius * 0.08, cx, cy, radius);
    grad.addColorStop(0, theme.bgStops[0]);
    grad.addColorStop(0.55, theme.bgStops[1]);
    grad.addColorStop(1, theme.bgStops[2]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Subtle cached 96x96 paper/watercolor grain overlay
    const grainPat = getPaperGrainPattern(ctx);
    if (grainPat) {
      ctx.save();
      ctx.globalAlpha = 0.045;
      ctx.fillStyle = grainPat;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    // Ultra-subtle hand-drawn cartographer's compass rose & elevation contour arcs
    drawCartographerBackdrop(ctx, width, height, theme);
  }

  function drawCloudShadows(theme) {
    ctx.save();
    for (const c of clouds) {
      ctx.fillStyle = `rgba(${theme.cloudRgb}, ${c.alpha})`;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, c.rx, c.ry, -0.15, 0, TWO_PI);
      ctx.ellipse(c.x + c.rx * 0.42, c.y - c.ry * 0.18, c.rx * 0.65, c.ry * 0.68, 0, 0, TWO_PI);
      ctx.ellipse(c.x - c.rx * 0.38, c.y + c.ry * 0.14, c.rx * 0.58, c.ry * 0.6, 0, 0, TWO_PI);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBirdFlocks(theme, now) {
    const isTwilight = theme && theme.id === 'twilight';
    const isWinter = theme && theme.id === 'winter';
    const birdStroke = isTwilight
      ? 'rgba(236, 224, 248, 0.58)'
      : isWinter
        ? 'rgba(64, 82, 102, 0.52)'
        : 'rgba(66, 52, 38, 0.54)';
    const tNow = now || 0;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < birdFlocks.length; i++) {
      const f = birdFlocks[i];
      const cosH = Math.cos(f.heading);
      const sinH = Math.sin(f.heading);
      for (let b = 0; b < f.birds.length; b++) {
        const bird = f.birds[b];
        const bx = f.x + bird.ox * cosH - bird.oy * sinH;
        const by = f.y + bird.ox * sinH + bird.oy * cosH;
        const flap = Math.sin(tNow * bird.flapSpeed + bird.phase);
        const span = 5.4 * bird.scale;
        const wingLift = flap * 3.1 * bird.scale;

        // Soft sky-cast shadow gliding over landscape below
        ctx.strokeStyle = 'rgba(42, 34, 24, 0.11)';
        ctx.lineWidth = 1.2 * bird.scale;
        ctx.beginPath();
        ctx.moveTo(bx + 12 - span, by + 22 - wingLift * 0.6);
        ctx.quadraticCurveTo(bx + 12 - span * 0.4, by + 22 - 1.5 - wingLift, bx + 12, by + 22);
        ctx.quadraticCurveTo(bx + 12 + span * 0.4, by + 22 - 1.5 - wingLift, bx + 12 + span, by + 22 - wingLift * 0.6);
        ctx.stroke();

        // Delicate V-wing silhouette
        ctx.strokeStyle = birdStroke;
        ctx.lineWidth = 1.45 * bird.scale;
        ctx.beginPath();
        ctx.moveTo(bx - span, by - wingLift);
        ctx.quadraticCurveTo(bx - span * 0.42, by - 2.1 * bird.scale - wingLift * 0.65, bx, by);
        ctx.quadraticCurveTo(bx + span * 0.42, by - 2.1 * bird.scale - wingLift * 0.65, bx + span, by - wingLift);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawPollenMotes(theme, now) {
    ctx.save();
    const isWinter = theme && theme.id === 'winter';
    const isBlossom = theme && theme.id === 'blossom';
    const isTwilight = theme && theme.id === 'twilight';
    const haloRgb = isWinter
      ? '230, 245, 255'
      : isBlossom
        ? '255, 224, 236'
        : isTwilight
          ? '255, 226, 134'
          : '255, 244, 198';
    const coreRgb = isWinter
      ? '255, 255, 255'
      : isBlossom
        ? '255, 244, 248'
        : isTwilight
          ? '255, 240, 172'
          : '255, 251, 228';

    for (let i = 0; i < pollenMotes.length; i++) {
      const m = pollenMotes[i];
      const wobbleX = Math.sin((now || 0) * m.freq + m.phase) * m.amp;
      const wobbleY = Math.cos((now || 0) * m.freq * 0.8 + m.phase) * (m.amp * 0.65);
      const mx = m.u * width + wobbleX;
      const my = m.v * height + wobbleY;
      const twinkle = 0.65 + 0.35 * Math.sin((now || 0) * 0.002 + m.phase * 1.7);
      const a = m.alpha * twinkle;

      // Soft warm outer glow
      ctx.fillStyle = `rgba(${haloRgb}, ${(a * 0.42).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(mx, my, Math.max(0.5, m.radius * 2.3), 0, TWO_PI);
      ctx.fill();

      // Sunlit mote core
      ctx.fillStyle = `rgba(${coreRgb}, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(mx, my, Math.max(0.5, m.radius), 0, TWO_PI);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawStrategicPreviewHalo(wx, wy, info, isValid, now) {
    if (!isValid || !info) return;
    const t = now || 0;
    const pulse = 0.68 + 0.32 * Math.sin(t * 0.009);
    const isDoublePerfect = (info.willCompletePerfectCount || 0) >= 2;
    const isPerfect = Boolean(info.willCompletePerfect || info.isImmediatePerfect || (info.willCompletePerfectCount || 0) >= 1);

    ctx.save();
    if (info.willCloseFlag) {
      // Radiant golden-crimson pulsing halo for Flag closure
      traceHexPath(ctx, wx, wy, HEX_SIZE * 1.13);
      ctx.strokeStyle = `rgba(218, 72, 54, ${(0.52 * pulse).toFixed(3)})`;
      ctx.lineWidth = 7.5;
      ctx.stroke();

      traceHexPath(ctx, wx, wy, HEX_SIZE * 1.07);
      ctx.strokeStyle = `rgba(255, 212, 74, ${(0.78 + 0.22 * pulse).toFixed(3)})`;
      ctx.lineWidth = 3.4;
      ctx.stroke();
    } else if (isDoublePerfect || isPerfect) {
      // Radiant golden halo (double ring for Double Perfect!)
      if (isDoublePerfect) {
        traceHexPath(ctx, wx, wy, HEX_SIZE * 1.15);
        ctx.strokeStyle = `rgba(255, 216, 86, ${(0.45 * pulse).toFixed(3)})`;
        ctx.lineWidth = 7;
        ctx.stroke();
      }
      traceHexPath(ctx, wx, wy, HEX_SIZE * 1.09);
      ctx.strokeStyle = `rgba(246, 200, 68, ${(0.65 + 0.3 * Math.sin(t * 0.009)).toFixed(3)})`;
      ctx.lineWidth = 5;
      ctx.stroke();
    } else if (info.willCompleteMission) {
      // Warm sunlit-gold pulsing halo for Mission completion
      traceHexPath(ctx, wx, wy, HEX_SIZE * 1.1);
      ctx.strokeStyle = `rgba(242, 194, 58, ${(0.58 + 0.28 * pulse).toFixed(3)})`;
      ctx.lineWidth = 5.2;
      ctx.stroke();
    } else if (info.willFailExact) {
      // Gentle warm-amber caution ring so the player never accidentally breaks an =N mission
      traceHexPath(ctx, wx, wy, HEX_SIZE * 1.09);
      ctx.setLineDash([7, 5]);
      ctx.strokeStyle = `rgba(224, 134, 42, ${(0.66 + 0.26 * pulse).toFixed(3)})`;
      ctx.lineWidth = 3.8;
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  function resolveStrategicPreviewPill(info, isValid, estPoints) {
    if (!isValid) {
      return { text: 'Blocked', style: 'invalid', sprite: null };
    }
    if (info && (info.willCompletePerfectCount || 0) >= 2) {
      return { text: 'DOUBLE PERFECT!', style: 'double_perfect', sprite: 'perfect' };
    }
    if (info && info.willCloseFlag) {
      return { text: 'FLAG +5', style: 'flag', sprite: 'flag' };
    }
    if (info && info.willCompleteMission) {
      return { text: 'MISSION +5', style: 'mission', sprite: 'target' };
    }
    if (info && info.willFailExact) {
      return { text: 'OVERSHOOTS =N', style: 'caution', sprite: 'exact' };
    }
    const isPerfect = Boolean(
      info && (info.willCompletePerfect || info.isImmediatePerfect || (info.willCompletePerfectCount || 0) >= 1)
    );
    if (isPerfect) {
      return { text: `PERFECT! +${estPoints}`, style: 'perfect', sprite: 'perfect' };
    }
    if (estPoints > 0) {
      return { text: `+${estPoints}`, style: 'normal', sprite: null };
    }
    return { text: '+0', style: 'normal', sprite: null };
  }

  function drawPreviewScorePill(wx, wy, text, styleOrIsPerfect, isValid, sprite = null) {
    const style =
      typeof styleOrIsPerfect === 'string'
        ? styleOrIsPerfect
        : !isValid
          ? 'invalid'
          : styleOrIsPerfect
            ? 'perfect'
            : 'normal';

    ctx.save();
    ctx.font = '800 13px "Nunito", "Quicksand", system-ui, -apple-system, sans-serif';
    const tw = ctx.measureText(text).width;
    const hasSprite = Boolean(sprite);
    const iconSize = 15;
    const iconGap = 5;
    const contentW = hasSprite ? iconSize + iconGap + tw : tw;
    const pw = Math.max(44, contentW + 20);
    const ph = 25;

    // Soft shadow
    ctx.fillStyle = 'rgba(54, 42, 28, 0.22)';
    ctx.beginPath();
    ctx.roundRect(wx - pw * 0.5, wy - ph * 0.5 + 2.5, pw, ph, 12.5);
    ctx.fill();

    // Pill fill, border & text ink by strategic style
    let fill = 'rgba(255, 252, 242, 0.96)';
    let stroke = '#6da84c';
    let ink = '#3d6329';
    let lw = 1.7;

    if (style === 'invalid') {
      fill = 'rgba(255, 236, 234, 0.96)';
      stroke = '#e05850';
      ink = '#b83730';
    } else if (style === 'flag') {
      fill = 'rgba(255, 242, 224, 0.98)';
      stroke = '#d64e38';
      ink = '#96281c';
      lw = 2.2;
    } else if (style === 'double_perfect' || style === 'perfect') {
      fill = 'rgba(255, 245, 198, 0.98)';
      stroke = '#e0a21e';
      ink = '#8c5306';
      lw = 2.2;
    } else if (style === 'mission') {
      fill = 'rgba(255, 248, 212, 0.98)';
      stroke = '#d99e24';
      ink = '#7d4f0a';
      lw = 2.1;
    } else if (style === 'caution') {
      fill = 'rgba(255, 242, 216, 0.98)';
      stroke = '#d98424';
      ink = '#994b08';
      lw = 2.1;
    }

    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.roundRect(wx - pw * 0.5, wy - ph * 0.5, pw, ph, 12.5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = ink;
    ctx.textBaseline = 'middle';
    if (hasSprite) {
      const leftX = wx - contentW * 0.5;
      drawSprite(ctx, sprite, leftX + iconSize * 0.5, wy, iconSize);
      ctx.textAlign = 'left';
      ctx.fillText(text, leftX + iconSize + iconGap, wy + 0.5);
    } else {
      ctx.textAlign = 'center';
      ctx.fillText(text, wx, wy + 0.5);
    }
    ctx.restore();
  }

  function render(state, now = performance.now()) {
    if (!ctx) return;

    if (state && state.activeTheme && THEMES[state.activeTheme]) {
      activeThemeId = state.activeTheme;
    }
    const theme = getThemePalette(activeThemeId);

    const dtSec = lastFrameTime ? Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000)) : 0.016;
    lastFrameTime = now;
    updateEffects(dtSec);

    // Clear expired group highlight
    let highlightAlpha = 0;
    if (groupHighlight) {
      const elapsed = now - groupHighlight.startTime;
      if (elapsed >= groupHighlight.duration) {
        groupHighlight = null;
      } else {
        const progress = elapsed / groupHighlight.duration;
        const fadeIn = clamp(elapsed / 180, 0, 1);
        const fadeOut = progress > 0.72 ? clamp((1 - progress) / 0.28, 0, 1) : 1;
        const pulseWave = 0.72 + 0.28 * Math.sin(elapsed * 0.011);
        highlightAlpha = fadeIn * fadeOut * pulseWave;
      }
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 1. Theme-matched radial vignette background
    drawBackground(theme);

    // Compute visible world bounds for culling
    const halfW = (width * 0.5) / camera.zoom + HEX_SIZE * 2.5;
    const halfH = (height * 0.5) / camera.zoom + HEX_SIZE * 2.5;
    const minX = camera.x - halfW;
    const maxX = camera.x + halfW;
    const minY = camera.y - halfH;
    const maxY = camera.y + halfH;

    // 2. Enter world space (with subtle ±2.5px damped camera micro-impulse)
    ctx.save();
    ctx.translate(width * 0.5 + cameraImpulse.x, height * 0.5 + cameraImpulse.y);
    ctx.scale(camera.zoom, camera.zoom);
    ctx.translate(-camera.x, -camera.y);

    // Subtle drifting cloud shadows
    drawCloudShadows(theme);

    // 3. Valid empty placement slots (soft dotted frontier hexes)
    const validSpots = getValidSpotCoords(state && state.validSpots);
    const pulse = 0.72 + 0.28 * Math.sin(now * 0.003);
    const activeLockHex = dragGhost && dragGhost.lockHex ? dragGhost.lockHex : null;
    ctx.save();
    for (let i = 0; i < validSpots.length; i++) {
      const spot = validSpots[i];
      const pos = axialToPixel(spot.q, spot.r, HEX_SIZE);
      if (pos.x < minX || pos.x > maxX || pos.y < minY || pos.y > maxY) continue;

      const isLockedTarget = activeLockHex && activeLockHex.q === spot.q && activeLockHex.r === spot.r;
      const isSelected = (!dragGhost && preview && preview.q === spot.q && preview.r === spot.r) || isLockedTarget;
      const validNow = spot.validNow !== false;
      traceHexPath(ctx, pos.x, pos.y, HEX_SIZE * 0.94);
      ctx.fillStyle = isSelected
        ? 'rgba(255, 250, 232, 0.48)'
        : validNow
          ? `rgba(255, 252, 242, ${0.24 * pulse})`
          : `rgba(250, 242, 224, ${0.13 * pulse})`;
      ctx.fill();

      ctx.setLineDash([6, 5]);
      ctx.strokeStyle = isSelected
        ? 'rgba(130, 168, 92, 0.88)'
        : validNow
          ? `rgba(116, 138, 94, ${0.48 * pulse})`
          : `rgba(176, 146, 98, ${0.32 * pulse})`;
      ctx.lineWidth = isSelected ? 2.4 : validNow ? 1.7 : 1.3;
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();

    // 4. Placed hex tiles (sorted back-to-front by Y for crisp 2.5D overlap)
    const board = state && state.board;
    refreshLivingChains(board);
    const entries = getBoardEntries(board);
    const visibleTiles = [];
    for (let i = 0; i < entries.length; i++) {
      const [key, tile] = entries[i];
      if (!tile) continue;
      const coord = parseHexKey(key);
      const pos = axialToPixel(coord.q, coord.r, HEX_SIZE);
      if (pos.x < minX || pos.x > maxX || pos.y < minY || pos.y > maxY) continue;
      visibleTiles.push({ key, q: coord.q, r: coord.r, x: pos.x, y: pos.y, tile });
    }

    visibleTiles.sort((a, b) => a.y - b.y || a.x - b.x);

    for (let i = 0; i < visibleTiles.length; i++) {
      const item = visibleTiles[i];
      const tile = item.tile;

      // Drop-in bounce animation for newly placed tiles
      let elevation = 0;
      let scale = 1;
      if (typeof tile.placedAt === 'number') {
        const age = now - tile.placedAt;
        if (age >= 0 && age < 420) {
          const t = age / 420;
          const eased = easeOutBack(t);
          elevation = Math.max(0, (1 - eased) * 24);
          scale = 1 + (1 - easeOutCubic(t)) * 0.08;
        }
      }

      // Compute 6-edge neighbor presence for ambient occlusion & seam-blending bevels
      const neighborMask = [
        Boolean(getBoardTile(board, item.q + HEX_DIRS[0].dq, item.r + HEX_DIRS[0].dr)),
        Boolean(getBoardTile(board, item.q + HEX_DIRS[1].dq, item.r + HEX_DIRS[1].dr)),
        Boolean(getBoardTile(board, item.q + HEX_DIRS[2].dq, item.r + HEX_DIRS[2].dr)),
        Boolean(getBoardTile(board, item.q + HEX_DIRS[3].dq, item.r + HEX_DIRS[3].dr)),
        Boolean(getBoardTile(board, item.q + HEX_DIRS[4].dq, item.r + HEX_DIRS[4].dr)),
        Boolean(getBoardTile(board, item.q + HEX_DIRS[5].dq, item.r + HEX_DIRS[5].dr))
      ];

      drawHexTile(ctx, item.x, item.y, HEX_SIZE, tile, now, {
        elevation,
        scale,
        alpha: 1,
        showShadow: true,
        isPreview: false,
        theme,
        neighborMask
      });
    }

    // 4b. Connected-group golden-white border glow (from highlightGroup)
    if (groupHighlight && highlightAlpha > 0.01) {
      ctx.save();
      for (let i = 0; i < visibleTiles.length; i++) {
        const item = visibleTiles[i];
        if (!groupHighlight.keys.has(item.key)) continue;
        traceHexPath(ctx, item.x, item.y, HEX_SIZE * 0.99);
        ctx.fillStyle = `rgba(255, 246, 200, ${(0.22 * highlightAlpha).toFixed(3)})`;
        ctx.fill();

        ctx.strokeStyle = `rgba(255, 224, 118, ${(0.75 * highlightAlpha).toFixed(3)})`;
        ctx.lineWidth = 7;
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 255, 245, ${(0.95 * highlightAlpha).toFixed(3)})`;
        ctx.lineWidth = 2.8;
        ctx.stroke();
      }
      ctx.restore();
    }

    // 4c. Living world details: drifting boats, miniature trains & gliding sky bird flocks
    for (let i = 0; i < riverChains.length; i++) {
      drawDriftingBoat(ctx, riverChains[i], now);
    }
    for (let i = 0; i < railChains.length; i++) {
      drawMiniatureTrain(ctx, railChains[i], now);
    }
    drawBirdFlocks(theme, now);

    // 5. Interactive tap-selected ghost preview tile (when not dragging)
    if (!dragGhost && preview && preview.tile && typeof preview.q === 'number' && typeof preview.r === 'number') {
      const pPos = axialToPixel(preview.q, preview.r, HEX_SIZE);
      const bob = 8 + Math.sin(now * 0.0052) * 3;
      const info = preview.placementInfo || null;
      const isValid = info ? info.valid !== false : true;
      const isPerfect = Boolean(
        info &&
          (info.willCompletePerfect || info.isImmediatePerfect || (info.willCompletePerfectCount || 0) >= 1) &&
          isValid
      );

      // Strategic telegraph halo (Flag / Double Perfect / Perfect / Mission / Overshoot caution)
      drawStrategicPreviewHalo(pPos.x, pPos.y - bob, info, isValid, now);

      drawHexTile(ctx, pPos.x, pPos.y, HEX_SIZE, preview.tile, now, {
        elevation: bob,
        scale: 1.01,
        alpha: isValid ? 0.93 : 0.72,
        showShadow: true,
        isPreview: true,
        theme
      });

      // Soft coral tint overlay when invalid
      if (!isValid) {
        ctx.save();
        traceHexPath(ctx, pPos.x, pPos.y - bob, HEX_SIZE * 1.01);
        ctx.fillStyle = 'rgba(232, 93, 86, 0.22)';
        ctx.fill();
        ctx.restore();
      }

      // Edge glow arcs
      const { matched, mismatched } = computeEdgeFeedback(
        preview.q,
        preview.r,
        preview.tile,
        info,
        board
      );

      for (const dir of matched) {
        drawEdgeGlowArc(
          ctx,
          pPos.x,
          pPos.y - bob,
          HEX_SIZE,
          dir,
          '#8ad452',
          'rgba(247, 217, 102, 0.48)',
          now
        );
      }

      for (const dir of mismatched) {
        drawEdgeGlowArc(
          ctx,
          pPos.x,
          pPos.y - bob,
          HEX_SIZE,
          dir,
          '#e85d56',
          'rgba(232, 93, 86, 0.42)',
          now
        );
      }

      // Strategic floating score / mission / overshoot pill directly above the previewed hex
      const estPoints =
        info && typeof info.estimatedPoints === 'number'
          ? info.estimatedPoints
          : matched.size * 10 + (isPerfect ? 60 : 0);
      const pillY = pPos.y - bob - HEX_SIZE * 1.02;
      const pill = resolveStrategicPreviewPill(info, isValid, estPoints);
      drawPreviewScorePill(pPos.x, pillY, pill.text, pill.style, isValid, pill.sprite);
    }

    // 5b. Silky soft-lock spring-tension dragged tile (unified world-space rendering)
    if (dragGhost && dragGhost.tile && dragSpring.active) {
      drawWorldDragGhost(dragGhost, board, now, theme);
    }

    // 6. Floating quest bubbles & fluttering flags (drawn above all tiles so they never clip)
    for (let i = 0; i < visibleTiles.length; i++) {
      const item = visibleTiles[i];
      const qst = item.tile.quest;
      if (qst && (qst.status === 'active' || (qst.type === 'flag' && qst.status === 'completed'))) {
        drawQuestBadge(ctx, item.x, item.y, HEX_SIZE, qst, now, theme);
      }
    }

    // 7a. Soft tactile dust-ring & celebration shockwaves
    for (let i = 0; i < shockwaves.length; i++) {
      const sw = shockwaves[i];
      const t = clamp(sw.life / sw.maxLife, 0, 1);
      const rNow = sw.startR + (sw.endR - sw.startR) * easeOutCubic(t);
      const alpha = (1 - t) * (1 - t);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = Math.max(0.8, sw.lineWidth * (1 - t * 0.55));
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, Math.max(0.5, rNow), 0, TWO_PI);
      ctx.stroke();
      ctx.restore();
    }

    // 7b. Biome-themed particles (leaves, golden chaff, cerulean droplets, warm sparks)
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const t = clamp(p.life / p.maxLife, 0, 1);
      const alpha = 1 - t * t;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      if (p.shape === 'sparkle' || p.sparkle) {
        drawStar(ctx, p.x, p.y, 4, p.size * (1.1 - t * 0.4), p.size * 0.42);
        ctx.fill();
      } else if (p.shape === 'leaf') {
        const s = Math.max(0.6, p.size * (1 - t * 0.3));
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot || 0);
        ctx.beginPath();
        ctx.ellipse(0, 0, s * 1.15, s * 0.56, 0, 0, TWO_PI);
        ctx.fill();
      } else if (p.shape === 'chaff') {
        const s = Math.max(0.6, p.size * (1 - t * 0.3));
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot || 0);
        ctx.beginPath();
        ctx.ellipse(0, 0, s * 1.35, s * 0.34, 0, 0, TWO_PI);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.5, p.size * (1 - t * 0.35)), 0, TWO_PI);
        ctx.fill();
      }
      ctx.restore();
    }

    // 8. Floating score & quest popups (crisp inline vector sprite + text)
    for (let i = 0; i < popups.length; i++) {
      const pop = popups[i];
      if (pop.life < 0) continue;
      const t = clamp(pop.life / pop.maxLife, 0, 1);
      const rise = easeOutCubic(t) * 44;
      const alpha = t < 0.72 ? 1 : 1 - (t - 0.72) / 0.28;
      const scalePop = t < 0.14 ? 0.75 + (t / 0.14) * 0.3 : 1.05 - Math.min(0.05, (t - 0.14) * 0.2);

      ctx.save();
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.translate(pop.x, pop.y - rise);
      ctx.scale(scalePop, scalePop);
      ctx.font = '800 14px "Nunito", "Quicksand", system-ui, -apple-system, sans-serif';
      const tw = ctx.measureText(pop.text).width;
      const hasSprite = Boolean(pop.sprite);
      const iconSize = 16;
      const iconGap = 5;
      const contentW = hasSprite ? iconSize + iconGap + tw : tw;
      const pw = contentW + 18;
      const ph = 26;

      ctx.fillStyle = 'rgba(64, 52, 36, 0.16)';
      ctx.beginPath();
      ctx.roundRect(-pw * 0.5, -ph * 0.5 + 2, pw, ph, 13);
      ctx.fill();

      ctx.fillStyle = pop.bg;
      ctx.strokeStyle = 'rgba(182, 154, 108, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(-pw * 0.5, -ph * 0.5, pw, ph, 13);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = pop.color;
      ctx.textBaseline = 'middle';
      if (hasSprite) {
        const leftX = -contentW * 0.5;
        drawSprite(ctx, pop.sprite, leftX + iconSize * 0.5, 0, iconSize);
        ctx.textAlign = 'left';
        ctx.fillText(pop.text, leftX + iconSize + iconGap, 0.5);
      } else {
        ctx.textAlign = 'center';
        ctx.fillText(pop.text, 0, 0.5);
      }
      ctx.restore();
    }

    ctx.restore(); // exit world space

    // 9. Gentle sunlit drifting dandelion / pollen motes in screen space
    drawPollenMotes(theme, now);
  }

  function drawWorldDragGhost(ghost, board, now, theme) {
    const lockHex =
      ghost.lockHex && typeof ghost.lockHex.q === 'number' && typeof ghost.lockHex.r === 'number'
        ? ghost.lockHex
        : null;
    const info = lockHex ? lockHex.placementInfo || null : null;
    const isValid = lockHex ? (info ? info.valid !== false : true) : true;
    const isPerfect = Boolean(
      lockHex &&
        info &&
        (info.willCompletePerfect || info.isImmediatePerfect || (info.willCompletePerfectCount || 0) >= 1) &&
        isValid
    );

    const gx = dragSpring.x;
    const gy = dragSpring.y;
    const lift = clamp(dragSpring.lift, 0, 1.25);
    const scale = 1.0 + 0.07 * lift;
    const elevation = 4 + 13 * lift;
    const scaledRadius = HEX_SIZE * scale;
    const drawY = gy - elevation;
    const pulse = 0.8 + 0.2 * Math.sin((now || 0) * 0.0075);

    let hexCenter = null;
    let feedback = null;

    // 1. When soft-locked, render strategic telegraph halo & matching/mismatching edge arcs on lockHex
    if (lockHex) {
      hexCenter = axialToPixel(lockHex.q, lockHex.r, HEX_SIZE);
      feedback = computeEdgeFeedback(lockHex.q, lockHex.r, ghost.tile, info, board);

      drawStrategicPreviewHalo(hexCenter.x, hexCenter.y, info, isValid, now);

      for (const dir of feedback.matched) {
        drawEdgeGlowArc(
          ctx,
          hexCenter.x,
          hexCenter.y,
          HEX_SIZE,
          dir,
          '#8ad452',
          'rgba(247, 217, 102, 0.48)',
          now
        );
      }

      for (const dir of feedback.mismatched) {
        drawEdgeGlowArc(
          ctx,
          hexCenter.x,
          hexCenter.y,
          HEX_SIZE,
          dir,
          '#e85d56',
          'rgba(232, 93, 86, 0.42)',
          now
        );
      }
    }

    ctx.save();

    // 2. Soft floating drop shadow directly below the spring-animated tile
    ctx.save();
    const shadowAlpha = 0.16 + 0.13 * lift;
    const shadowOffsetY = HEX_SIZE * 0.14 + 5 + lift * 10;
    ctx.fillStyle = `rgba(48, 36, 22, ${shadowAlpha.toFixed(3)})`;
    traceHexPath(ctx, gx + 2 + lift * 2, gy + shadowOffsetY, scaledRadius * (0.96 + 0.03 * lift));
    ctx.fill();
    ctx.restore();

    // 3. Subtle golden ring (or soft coral if soft-locked onto an invalid placement)
    ctx.save();
    traceHexPath(ctx, gx, drawY, scaledRadius * 1.065);
    ctx.strokeStyle = !isValid
      ? `rgba(232, 93, 86, ${(0.34 * pulse).toFixed(3)})`
      : `rgba(246, 204, 82, ${(0.34 * pulse).toFixed(3)})`;
    ctx.lineWidth = 4.8;
    ctx.stroke();

    traceHexPath(ctx, gx, drawY, scaledRadius * 1.035);
    ctx.strokeStyle = !isValid
      ? `rgba(232, 93, 86, ${(0.84 * pulse).toFixed(3)})`
      : `rgba(245, 198, 72, ${(0.84 * pulse).toFixed(3)})`;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();

    // 4. ONE unified spring-animated 2.5D hex tile
    drawHexTile(ctx, gx, gy, HEX_SIZE, ghost.tile, now, {
      elevation,
      scale,
      alpha: !isValid ? 0.8 : 0.96,
      showShadow: false,
      isPreview: true,
      depthScale: 1.04 + 0.12 * lift,
      theme
    });

    // Soft coral tint overlay when invalid
    if (!isValid) {
      ctx.save();
      traceHexPath(ctx, gx, drawY, scaledRadius);
      ctx.fillStyle = 'rgba(232, 93, 86, 0.22)';
      ctx.fill();
      ctx.restore();
    }

    // Quest badge on freely dragged tile (hide when soft-locked so the +pts pill is crisp & unobstructed)
    if (!lockHex) {
      const qst = ghost.tile.quest;
      if (qst && (qst.status === 'active' || qst.type === 'flag')) {
        drawQuestBadge(ctx, gx, drawY, scaledRadius, qst, now, theme);
      }
    }

    ctx.restore();

    // 5. Strategic floating pill on lockHex when soft-locked
    if (lockHex && hexCenter && feedback) {
      const estPoints =
        info && typeof info.estimatedPoints === 'number'
          ? info.estimatedPoints
          : feedback.matched.size * 10 + (isPerfect ? 60 : 0);
      const pillY = hexCenter.y - elevation - HEX_SIZE * 1.02;
      const pill = resolveStrategicPreviewPill(info, isValid, estPoints);
      drawPreviewScorePill(hexCenter.x, pillY, pill.text, pill.style, isValid, pill.sprite);
    }
  }

  /**
   * Synchronously exports a framed 1080x1350 (4:5 portrait) Storybook Postcard PNG data URL.
   * 100% offline, zero external URLs.
   */
  function exportPostcard(state, { worldName, epithet, epitaph } = {}) {
    if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
      return '';
    }

    const W = 1080;
    const H = 1350;
    const offscreen = document.createElement('canvas');
    offscreen.width = W;
    offscreen.height = H;
    const pCtx = offscreen.getContext('2d');
    if (!pCtx) return '';

    const themeId = (state && state.activeTheme && THEMES[state.activeTheme]) ? state.activeTheme : activeThemeId;
    const theme = getThemePalette(themeId);
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();

    // 1. Warm linen parchment outer mat
    const matGrad = pCtx.createRadialGradient(W * 0.5, H * 0.42, 80, W * 0.5, H * 0.5, H * 0.72);
    matGrad.addColorStop(0, '#fbf6ea');
    matGrad.addColorStop(0.65, '#f2e8d4');
    matGrad.addColorStop(1, '#e5d7bc');
    pCtx.fillStyle = matGrad;
    pCtx.fillRect(0, 0, W, H);

    const grainPat = getPaperGrainPattern(pCtx);
    if (grainPat) {
      pCtx.save();
      pCtx.globalAlpha = 0.055;
      pCtx.fillStyle = grainPat;
      pCtx.fillRect(0, 0, W, H);
      pCtx.restore();
    }

    // 2. Fine antique-brass double outer frame with corner diamonds
    pCtx.save();
    pCtx.strokeStyle = 'rgba(138, 108, 66, 0.55)';
    pCtx.lineWidth = 2.5;
    pCtx.strokeRect(26, 26, W - 52, H - 52);

    pCtx.strokeStyle = 'rgba(138, 108, 66, 0.28)';
    pCtx.lineWidth = 1.25;
    pCtx.strokeRect(36, 36, W - 72, H - 72);

    const drawCornerDiamond = (cx, cy) => {
      pCtx.fillStyle = 'rgba(154, 120, 72, 0.55)';
      pCtx.beginPath();
      pCtx.moveTo(cx, cy - 5);
      pCtx.lineTo(cx + 5, cy);
      pCtx.lineTo(cx, cy + 5);
      pCtx.lineTo(cx - 5, cy);
      pCtx.closePath();
      pCtx.fill();
    };
    drawCornerDiamond(36, 36);
    drawCornerDiamond(W - 36, 36);
    drawCornerDiamond(36, H - 36);
    drawCornerDiamond(W - 36, H - 36);
    pCtx.restore();

    // 3. Top illustrated diorama viewport (960 x 940 centered at x=60, y=58)
    const vpX = 60;
    const vpY = 58;
    const vpW = 960;
    const vpH = 940;

    pCtx.save();
    pCtx.beginPath();
    pCtx.roundRect(vpX, vpY, vpW, vpH, 10);
    pCtx.clip();

    // Active theme parchment sky/tabletop inside viewport
    const bgGrad = pCtx.createRadialGradient(
      vpX + vpW * 0.5,
      vpY + vpH * 0.48,
      vpW * 0.08,
      vpX + vpW * 0.5,
      vpY + vpH * 0.5,
      Math.max(vpW, vpH) * 0.72
    );
    bgGrad.addColorStop(0, theme.bgStops[0]);
    bgGrad.addColorStop(0.58, theme.bgStops[1]);
    bgGrad.addColorStop(1, theme.bgStops[2]);
    pCtx.fillStyle = bgGrad;
    pCtx.fillRect(vpX, vpY, vpW, vpH);

    if (grainPat) {
      pCtx.save();
      pCtx.globalAlpha = 0.045;
      pCtx.fillStyle = grainPat;
      pCtx.fillRect(vpX, vpY, vpW, vpH);
      pCtx.restore();
    }

    pCtx.save();
    pCtx.translate(vpX, vpY);
    drawCartographerBackdrop(pCtx, vpW, vpH, theme);
    pCtx.restore();

    // Auto-fit & center the entire built hex landscape
    const board = state && state.board;
    const entries = getBoardEntries(board);
    const placedTiles = [];
    let minBX = Infinity;
    let maxBX = -Infinity;
    let minBY = Infinity;
    let maxBY = -Infinity;

    for (let i = 0; i < entries.length; i++) {
      const [key, tile] = entries[i];
      if (!tile) continue;
      const coord = parseHexKey(key);
      const pos = axialToPixel(coord.q, coord.r, HEX_SIZE);
      placedTiles.push({ key, q: coord.q, r: coord.r, x: pos.x, y: pos.y, tile });
      if (pos.x < minBX) minBX = pos.x;
      if (pos.x > maxBX) maxBX = pos.x;
      if (pos.y < minBY) minBY = pos.y;
      if (pos.y > maxBY) maxBY = pos.y;
    }

    if (placedTiles.length > 0) {
      placedTiles.sort((a, b) => a.y - b.y || a.x - b.x);
      const padX = HEX_SIZE * 1.55;
      const padTop = HEX_SIZE * 1.95;
      const padBottom = HEX_SIZE * 1.45;
      const worldW = Math.max(HEX_SIZE * 3, maxBX - minBX + padX * 2);
      const worldH = Math.max(HEX_SIZE * 3, maxBY - minBY + padTop + padBottom);
      const centerX = (minBX + maxBX) * 0.5;
      const centerY = (minBY - padTop + maxBY + padBottom) * 0.5;
      const fitZoom = clamp(Math.min((vpW - 56) / worldW, (vpH - 56) / worldH), 0.24, 1.55);

      pCtx.save();
      pCtx.translate(vpX + vpW * 0.5, vpY + vpH * 0.5);
      pCtx.scale(fitZoom, fitZoom);
      pCtx.translate(-centerX, -centerY);

      for (let i = 0; i < placedTiles.length; i++) {
        const item = placedTiles[i];
        const neighborMask = [
          Boolean(getBoardTile(board, item.q + HEX_DIRS[0].dq, item.r + HEX_DIRS[0].dr)),
          Boolean(getBoardTile(board, item.q + HEX_DIRS[1].dq, item.r + HEX_DIRS[1].dr)),
          Boolean(getBoardTile(board, item.q + HEX_DIRS[2].dq, item.r + HEX_DIRS[2].dr)),
          Boolean(getBoardTile(board, item.q + HEX_DIRS[3].dq, item.r + HEX_DIRS[3].dr)),
          Boolean(getBoardTile(board, item.q + HEX_DIRS[4].dq, item.r + HEX_DIRS[4].dr)),
          Boolean(getBoardTile(board, item.q + HEX_DIRS[5].dq, item.r + HEX_DIRS[5].dr))
        ];
        drawHexTile(pCtx, item.x, item.y, HEX_SIZE, item.tile, now, {
          elevation: 0,
          scale: 1,
          alpha: 1,
          showShadow: true,
          isPreview: false,
          theme,
          neighborMask
        });
      }

      // Boats & miniature trains along built chains
      const postcardRivers = buildTerrainChains(board, 'river');
      const postcardRails = buildTerrainChains(board, 'rail');
      for (let i = 0; i < postcardRivers.length; i++) {
        drawDriftingBoat(pCtx, postcardRivers[i], now);
      }
      for (let i = 0; i < postcardRails.length; i++) {
        drawMiniatureTrain(pCtx, postcardRails[i], now);
      }

      // Fluttering flags & active mission medallions
      for (let i = 0; i < placedTiles.length; i++) {
        const item = placedTiles[i];
        const qst = item.tile.quest;
        if (qst && (qst.status === 'active' || (qst.type === 'flag' && qst.status === 'completed'))) {
          drawQuestBadge(pCtx, item.x, item.y, HEX_SIZE, qst, now, theme);
        }
      }

      pCtx.restore();
    }

    // Subtle sunlit inner diorama vignette around viewport edges
    const vig = pCtx.createRadialGradient(
      vpX + vpW * 0.5,
      vpY + vpH * 0.5,
      vpW * 0.34,
      vpX + vpW * 0.5,
      vpY + vpH * 0.5,
      vpW * 0.72
    );
    vig.addColorStop(0, 'rgba(62, 46, 26, 0)');
    vig.addColorStop(1, 'rgba(62, 46, 26, 0.14)');
    pCtx.fillStyle = vig;
    pCtx.fillRect(vpX, vpY, vpW, vpH);

    pCtx.restore(); // exit viewport clip

    // Crisp antique-brass viewport border
    pCtx.save();
    pCtx.strokeStyle = 'rgba(128, 98, 58, 0.45)';
    pCtx.lineWidth = 2;
    pCtx.beginPath();
    pCtx.roundRect(vpX, vpY, vpW, vpH, 10);
    pCtx.stroke();
    pCtx.restore();

    // 4. Bottom editorial serif caption plaque (y = 1000..1314)
    const displayWorldName =
      (typeof worldName === 'string' && worldName.trim()) ||
      (state && typeof state.worldName === 'string' && state.worldName.trim()) ||
      'MeadowHex';
    const displayEpithet =
      (typeof epithet === 'string' && epithet.trim()) ||
      (state && state.chronicle && state.chronicle.epithet) ||
      'Pastoral Realm';
    const displayEpitaph =
      (typeof epitaph === 'string' && epitaph.trim()) ||
      (state && state.chronicle && state.chronicle.epitaph) ||
      'A quiet tapestry of woodland, sunlit fields, and winding streams woven by hand.';

    // Decorative brass divider with centered compass emblem
    pCtx.save();
    pCtx.strokeStyle = 'rgba(138, 108, 66, 0.36)';
    pCtx.lineWidth = 1.25;
    pCtx.beginPath();
    pCtx.moveTo(140, 1028);
    pCtx.lineTo(508, 1028);
    pCtx.moveTo(572, 1028);
    pCtx.lineTo(940, 1028);
    pCtx.stroke();
    drawSprite(pCtx, 'compass', W * 0.5, 1028, 22);

    // "Greetings from [worldName]" in editorial serif
    pCtx.fillStyle = '#3d3124';
    pCtx.font = '700 40px Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", serif';
    pCtx.textAlign = 'center';
    pCtx.textBaseline = 'middle';
    pCtx.fillText(`Greetings from ${displayWorldName}`, W * 0.5, 1076, 920);

    // Epithet subtitle
    pCtx.fillStyle = '#8c6239';
    pCtx.font = '800 16px "Nunito", "Quicksand", system-ui, -apple-system, sans-serif';
    pCtx.fillText(`-  ${displayEpithet.toUpperCase()}  -`, W * 0.5, 1116, 880);

    // Wrapped 1-3 line poetic epitaph (never clips rich 2-sentence chronicles)
    pCtx.fillStyle = '#564534';
    pCtx.font = 'italic 21px Georgia, "Iowan Old Style", "Palatino Linotype", "Book Antiqua", serif';
    const maxLineW = 860;
    const words = displayEpitaph.split(/\s+/).filter(Boolean);
    const lines = [];
    let currentLine = '';
    for (let i = 0; i < words.length; i++) {
      const testLine = currentLine ? `${currentLine} ${words[i]}` : words[i];
      if (pCtx.measureText(testLine).width > maxLineW && currentLine) {
        if (lines.length === 2) {
          lines.push(`${currentLine.replace(/[.,;:!?-]+$/, '')}...`);
          currentLine = '';
          break;
        }
        lines.push(currentLine);
        currentLine = words[i];
      } else {
        currentLine = testLine;
      }
    }
    if (currentLine && lines.length < 3) {
      lines.push(currentLine);
    }
    const lineH = 28;
    const epitaphCenterY = 1182;
    const epitaphStartY = epitaphCenterY - ((lines.length - 1) * lineH) * 0.5;
    for (let i = 0; i < lines.length; i++) {
      pCtx.fillText(lines[i], W * 0.5, epitaphStartY + i * lineH, maxLineW + 20);
    }

    // Clean stats ribbon pill
    const levelName = (state && state.levelName) || 'Hamlet';
    const tilesPlaced = Number((state && state.tilesPlaced) || Math.max(0, placedTiles.length - 1));
    const totalMissionsDone = Number((state && state.totalMissionsDone) || 0);
    const score = Number((state && state.score) || 0);
    const statsText = `${levelName}  ·  ${tilesPlaced} Tiles  ·  ${totalMissionsDone} Missions  ·  ${score} pts`;

    pCtx.font = '800 18px "Nunito", "Quicksand", system-ui, -apple-system, sans-serif';
    const stW = Math.min(900, pCtx.measureText(statsText).width + 52);
    const stH = 42;
    const stY = 1262;
    pCtx.fillStyle = 'rgba(255, 252, 244, 0.86)';
    pCtx.strokeStyle = 'rgba(138, 108, 66, 0.34)';
    pCtx.lineWidth = 1.4;
    pCtx.beginPath();
    pCtx.roundRect(W * 0.5 - stW * 0.5, stY - stH * 0.5, stW, stH, 21);
    pCtx.fill();
    pCtx.stroke();

    pCtx.fillStyle = '#4a3a28';
    pCtx.fillText(statsText, W * 0.5, stY + 0.5, stW - 24);
    pCtx.restore();

    return offscreen.toDataURL('image/png');
  }

  function startLoop(getState) {
    stopLoop();
    if (typeof requestAnimationFrame === 'undefined') return;
    const tick = (now) => {
      const state = typeof getState === 'function' ? getState() : null;
      render(state, now);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
  }

  function stopLoop() {
    if (rafId !== null && typeof cancelAnimationFrame !== 'undefined') {
      cancelAnimationFrame(rafId);
    }
    rafId = null;
  }

  // Initial resize if attached to a live canvas
  if (canvas) {
    resize();
  }

  return {
    resize,
    setTheme,
    getTheme,
    highlightGroup,
    setCamera,
    getCamera,
    panBy,
    zoomAt,
    screenToWorld,
    worldToHex,
    centerOn,
    setPreview,
    setDragGhost,
    triggerPlacementEffect,
    renderTileToCanvas,
    exportPostcard,
    render,
    startLoop,
    stopLoop
  };
}
