/**
 * MeadowHex Storybook Sprite Library
 * 100% offline, zero-emoji vector SVG + synchronous Canvas 2D sprite renderer.
 *
 * Art direction: Warm illustrated board-game aesthetic with consistent dark-ink
 * outlines (#3d3124), rich storybook pastel fills, and subtle specular highlights
 * legible from 14px-24px HUD chips up to 36px-56px modal emblems.
 *
 * Pure ES module compatible with both browsers and Node.js 22.
 */

const TWO_PI = Math.PI * 2;
const KAPPA = 0.5522847498;

// Shared storybook palette aligned with MeadowHex themes
const INK = '#3d3124';
const WARM_WHITE = '#fffdf7';
const CREAM = '#fbf4e4';
const PAPER = '#f2e6ce';
const SHADE = '#e2d4b8';

const GRASS_LIGHT = '#b5dc82';
const GRASS_MID = '#8bc45f';
const GRASS_DARK = '#5b9444';
const SAGE = '#7eb886';
const SAGE_LIGHT = '#a7d6ad';

const PINE_LIGHT = '#6ea85c';
const PINE_MID = '#488047';
const PINE_DARK = '#2f5e38';

const ROOF_RED = '#d4493b';
const ROOF_LIGHT = '#eb6b5b';
const ROOF_DARK = '#a93226';
const TERRACOTTA = '#d96b43';
const TIMBER = '#8c6244';
const TIMBER_LIGHT = '#ab7d5b';
const TIMBER_DARK = '#65442d';

const GOLD_BRIGHT = '#ffe480';
const GOLD_MID = '#f0bc3a';
const GOLD_DEEP = '#cf8c1d';
const WHEAT_LIGHT = '#f7da74';
const WHEAT_MID = '#e4ae34';

const WATER_LIGHT = '#8fd7f0';
const WATER_MID = '#479ec4';
const WATER_DEEP = '#2d7496';

const STONE_LIGHT = '#e0dbd0';
const STONE_MID = '#bbb4a6';
const STONE_DARK = '#8c8578';

const STEEL_LIGHT = '#d5dde8';
const STEEL_MID = '#8d99ab';
const STEEL_DARK = '#5b6575';

const CRIMSON = '#d9483b';
const CRIMSON_LIGHT = '#f07163';
const ROSE = '#f29cb0';
const FLAME_OUTER = '#e8602c';
const FLAME_MID = '#f7a62d';
const FLAME_CORE = '#fff19e';

const DEFAULT_SW = 1.45;

// Helper constructors for compact, readable vector shape lists in 24x24 space
const c = (cx, cy, r, fill, stroke = INK, sw = DEFAULT_SW, opacity = 1) => ({
  t: 'circle', cx, cy, r, fill, stroke, sw, opacity
});
const e = (cx, cy, rx, ry, fill, stroke = INK, sw = DEFAULT_SW, rot = 0, opacity = 1) => ({
  t: 'ellipse', cx, cy, rx, ry, fill, stroke, sw, rot, opacity
});
const r = (x, y, w, h, rx, fill, stroke = INK, sw = DEFAULT_SW, rot = 0, opacity = 1) => ({
  t: 'rect', x, y, w, h, rx, fill, stroke, sw, rot, opacity
});
const l = (x1, y1, x2, y2, stroke = INK, sw = DEFAULT_SW, opacity = 1) => ({
  t: 'line', x1, y1, x2, y2, stroke, sw, opacity
});
const p = (pts, fill, stroke = INK, sw = DEFAULT_SW, close = true, opacity = 1) => ({
  t: 'poly', pts, fill, stroke, sw, close, opacity
});
const path = (cmds, fill, stroke = INK, sw = DEFAULT_SW, opacity = 1) => ({
  t: 'curve', cmds, fill, stroke, sw, opacity
});

/**
 * All 40 handcrafted vector sprites in 24x24 viewBox coordinates.
 * Every sprite is rendered identically by both getSpriteSvg() and drawSprite().
 */
const SPRITE_DEFS = Object.freeze({
  // =========================================================================
  // BIOMES (6)
  // =========================================================================
  meadow: [
    e(12, 19.8, 8.6, 2.2, INK, 'none', 0, 0, 0.14),
    path([['M', 3.5, 19.6], ['Q', 12, 15.2, 20.5, 19.6], ['Q', 12, 21.4, 3.5, 19.6], ['Z']], GRASS_MID, INK, 1.35),
    // Grass tufts
    path([['M', 6.5, 18.8], ['Q', 4.6, 13.8, 3.8, 10.6], ['Q', 7.2, 13.4, 8.8, 18.4], ['Z']], GRASS_LIGHT, INK, 1.25),
    path([['M', 10.2, 18.4], ['Q', 10.6, 11.8, 12.2, 8.2], ['Q', 13.6, 12.6, 13.4, 18.4], ['Z']], GRASS_MID, INK, 1.25),
    path([['M', 15.2, 18.6], ['Q', 17.6, 13.6, 20.0, 11.0], ['Q', 19.2, 15.0, 17.5, 18.8], ['Z']], GRASS_LIGHT, INK, 1.25),
    // Wildflower stems
    path([['M', 8.5, 18.4], ['Q', 7.8, 13.4, 7.6, 9.8]], 'none', GRASS_DARK, 1.3),
    path([['M', 14.4, 18.4], ['Q', 15.2, 12.6, 15.8, 8.4]], 'none', GRASS_DARK, 1.3),
    // Left rose blossom
    c(6.2, 9.2, 1.7, ROSE, INK, 1.05),
    c(9.0, 9.2, 1.7, ROSE, INK, 1.05),
    c(7.6, 7.7, 1.7, ROSE, INK, 1.05),
    c(7.6, 10.6, 1.7, ROSE, INK, 1.05),
    c(7.6, 9.2, 1.35, GOLD_BRIGHT, INK, 1.0),
    // Right daisy blossom
    c(14.1, 7.4, 1.9, WARM_WHITE, INK, 1.05),
    c(17.5, 7.4, 1.9, WARM_WHITE, INK, 1.05),
    c(15.8, 5.6, 1.9, WARM_WHITE, INK, 1.05),
    c(15.8, 9.2, 1.9, WARM_WHITE, INK, 1.05),
    c(15.8, 7.4, 1.65, GOLD_MID, INK, 1.05),
    c(15.3, 6.9, 0.55, GOLD_BRIGHT, 'none', 0, 0.9)
  ],

  forest: [
    e(12, 20.2, 8.4, 2.0, INK, 'none', 0, 0, 0.16),
    // Back rounded oak tree (left)
    r(6.6, 14.2, 2.4, 5.8, 0.7, TIMBER, INK, 1.25),
    c(7.8, 11.4, 4.6, GRASS_MID, INK, 1.35),
    c(6.5, 9.6, 2.1, GRASS_LIGHT, 'none', 0, 0.7),
    // Front layered pine tree (right)
    r(14.2, 15.6, 2.6, 4.6, 0.7, TIMBER_DARK, INK, 1.25),
    p([[15.5, 8.6], [21.0, 17.0], [10.0, 17.0]], PINE_DARK, INK, 1.35),
    p([[15.5, 5.6], [20.2, 13.0], [10.8, 13.0]], PINE_MID, INK, 1.35),
    p([[15.5, 2.8], [19.2, 9.0], [11.8, 9.0]], PINE_LIGHT, INK, 1.35),
    // Subtle sunlit needle ridge
    l(14.4, 5.2, 13.2, 7.8, GRASS_LIGHT, 1.1, 0.8),
    l(14.0, 9.6, 12.6, 11.8, GRASS_LIGHT, 1.0, 0.65)
  ],

  village: [
    e(12, 20.6, 8.6, 1.8, INK, 'none', 0, 0, 0.16),
    // Chimney & cozy smoke
    r(15.4, 4.6, 2.6, 5.0, 0.6, TERRACOTTA, INK, 1.25),
    c(17.5, 3.0, 1.15, WARM_WHITE, INK, 0.9, 0.85),
    // Cottage walls
    r(5.2, 11.2, 13.6, 9.2, 1.0, CREAM, INK, 1.4),
    r(13.6, 11.6, 4.8, 8.4, 0.4, SHADE, 'none', 0, 0, 0.7),
    // Timber crossbeam
    l(5.4, 14.0, 18.6, 14.0, TIMBER, 1.15),
    // Steep gabled roof
    p([[12.0, 3.8], [21.2, 12.2], [2.8, 12.2]], ROOF_RED, INK, 1.45),
    path([['M', 12.0, 4.8], ['L', 18.8, 11.2]], 'none', ROOF_LIGHT, 1.2, 0.75),
    // Door
    path([['M', 8.0, 20.4], ['L', 8.0, 16.0], ['Q', 9.6, 14.4, 11.2, 16.0], ['L', 11.2, 20.4], ['Z']], TIMBER, INK, 1.25),
    c(10.3, 18.1, 0.45, GOLD_BRIGHT, 'none', 0),
    // Glowing window
    r(13.4, 15.2, 3.4, 3.2, 0.6, GOLD_BRIGHT, INK, 1.2),
    l(15.1, 15.2, 15.1, 18.4, INK, 0.9),
    l(13.4, 16.8, 16.8, 16.8, INK, 0.9)
  ],

  field: [
    e(12, 20.4, 7.6, 1.8, INK, 'none', 0, 0, 0.16),
    // Fanning golden wheat stalks
    path([['M', 11.2, 20.0], ['Q', 8.8, 13.6, 5.2, 6.8]], 'none', WHEAT_MID, 2.0),
    path([['M', 12.0, 20.0], ['Q', 12.0, 12.5, 12.0, 4.4]], 'none', WHEAT_MID, 2.1),
    path([['M', 12.8, 20.0], ['Q', 15.2, 13.6, 18.8, 6.8]], 'none', WHEAT_MID, 2.0),
    // Outer ink stalks
    path([['M', 11.0, 19.8], ['Q', 8.6, 13.6, 5.6, 7.4]], 'none', INK, 1.1),
    path([['M', 12.0, 19.8], ['L', 12.0, 5.0]], 'none', INK, 1.1),
    path([['M', 13.0, 19.8], ['Q', 15.4, 13.6, 18.4, 7.4]], 'none', INK, 1.1),
    // Plump wheat-ear kernels (left, center, right)
    e(5.4, 6.8, 1.6, 3.2, WHEAT_LIGHT, INK, 1.2, -26),
    e(7.4, 9.6, 1.4, 2.5, GOLD_MID, INK, 1.15, -22),
    e(12.0, 5.4, 1.8, 3.4, GOLD_BRIGHT, INK, 1.25, 0),
    e(12.0, 9.2, 1.5, 2.4, GOLD_MID, INK, 1.15, 0),
    e(18.6, 6.8, 1.6, 3.2, WHEAT_LIGHT, INK, 1.2, 26),
    e(16.6, 9.6, 1.4, 2.5, GOLD_MID, INK, 1.15, 22),
    // Sheaf base & crimson tie ribbon
    p([[8.6, 14.8], [15.4, 14.8], [16.8, 20.2], [7.2, 20.2]], WHEAT_MID, INK, 1.3),
    r(8.0, 14.0, 8.0, 2.4, 1.0, CRIMSON, INK, 1.25),
    l(9.6, 14.9, 14.4, 14.9, CRIMSON_LIGHT, 0.9, 0.85)
  ],

  river: [
    // Soft cerulean water medallion
    c(12, 12, 9.2, WATER_DEEP, INK, 1.4),
    c(12, 11.6, 8.0, WATER_MID, 'none', 0),
    // Winding river waves
    path([['M', 4.2, 9.4], ['Q', 8.0, 6.2, 12.0, 9.4], ['Q', 16.0, 12.6, 19.8, 9.4]], 'none', WARM_WHITE, 2.1, 0.95),
    path([['M', 3.8, 13.8], ['Q', 7.8, 10.6, 12.0, 13.8], ['Q', 16.2, 17.0, 20.2, 13.8]], 'none', WATER_LIGHT, 2.4),
    path([['M', 3.8, 13.8], ['Q', 7.8, 10.6, 12.0, 13.8], ['Q', 16.2, 17.0, 20.2, 13.8]], 'none', INK, 1.1),
    path([['M', 6.0, 17.2], ['Q', 9.2, 15.2, 12.4, 17.2], ['Q', 15.4, 19.0, 18.2, 17.2]], 'none', WARM_WHITE, 1.5, 0.85),
    // Specular water sparkles
    c(8.6, 6.8, 0.9, WATER_LIGHT, 'none', 0, 0.9)
  ],

  rail: [
    // Perspective wooden sleepers (top to bottom)
    r(7.8, 4.4, 8.4, 2.1, 0.6, TIMBER, INK, 1.2),
    r(6.4, 8.8, 11.2, 2.4, 0.7, TIMBER, INK, 1.25),
    r(4.8, 13.6, 14.4, 2.7, 0.7, TIMBER_LIGHT, INK, 1.3),
    r(3.2, 18.4, 17.6, 2.9, 0.8, TIMBER, INK, 1.35),
    // Twin converging steel tracks
    p([[9.0, 3.0], [10.4, 3.0], [7.6, 21.2], [5.4, 21.2]], STEEL_MID, INK, 1.3),
    p([[13.6, 3.0], [15.0, 3.0], [18.6, 21.2], [16.4, 21.2]], STEEL_MID, INK, 1.3),
    // Crisp steel specular highlights
    l(9.6, 3.6, 6.7, 20.4, STEEL_LIGHT, 1.0, 0.9),
    l(14.4, 3.6, 17.3, 20.4, STEEL_LIGHT, 1.0, 0.9)
  ],

  // =========================================================================
  // MISSIONS & STATUS (11)
  // =========================================================================
  flag: [
    e(7.4, 20.8, 3.6, 1.2, INK, 'none', 0, 0, 0.16),
    // Wooden flagpole
    r(5.6, 4.6, 2.2, 16.2, 0.9, TIMBER, INK, 1.35),
    c(6.7, 3.8, 1.5, GOLD_MID, INK, 1.25),
    // Waving crimson swallowtail pennant
    path([
      ['M', 7.8, 5.2],
      ['Q', 13.8, 3.4, 20.2, 5.6],
      ['L', 17.4, 9.4],
      ['L', 20.4, 13.2],
      ['Q', 14.0, 11.2, 7.8, 13.0],
      ['Z']
    ], CRIMSON, INK, 1.4),
    path([['M', 9.2, 6.8], ['Q', 13.6, 5.6, 17.2, 6.8]], 'none', CRIMSON_LIGHT, 1.25, 0.85),
    // Gold emblem dot on flag
    c(12.2, 9.0, 1.25, GOLD_BRIGHT, INK, 0.95)
  ],

  crown: [
    e(12, 19.6, 8.2, 1.5, INK, 'none', 0, 0, 0.14),
    // 5-point royal crown body
    p([
      [3.6, 17.4], [2.8, 8.4], [7.2, 12.0], [9.4, 6.6],
      [12.0, 11.0], [14.6, 6.6], [16.8, 12.0], [21.2, 8.4], [20.4, 17.4]
    ], GOLD_MID, INK, 1.4),
    // Highlighted front center peak
    p([[9.2, 16.0], [12.0, 6.8], [14.8, 16.0]], GOLD_BRIGHT, INK, 1.25),
    // Crown base band
    r(3.6, 15.8, 16.8, 3.4, 1.1, GOLD_DEEP, INK, 1.35),
    // Gems & tip orbs
    c(12.0, 17.5, 1.15, CRIMSON, INK, 0.95),
    c(7.4, 17.5, 0.9, WATER_LIGHT, INK, 0.85),
    c(16.6, 17.5, 0.9, WATER_LIGHT, INK, 0.85),
    c(12.0, 5.6, 1.25, GOLD_BRIGHT, INK, 1.1),
    c(2.8, 7.6, 1.0, GOLD_BRIGHT, INK, 1.0),
    c(21.2, 7.6, 1.0, GOLD_BRIGHT, INK, 1.0)
  ],

  harmony: [
    // Left golden ring
    c(8.6, 12.6, 5.4, 'none', INK, 3.6),
    c(8.6, 12.6, 5.4, 'none', GOLD_MID, 2.0),
    // Right sage ring
    c(15.4, 12.6, 5.4, 'none', INK, 3.6),
    c(15.4, 12.6, 5.4, 'none', SAGE, 2.0),
    // Over-weave arc for gold ring at top intersection
    path([['M', 11.2, 7.9], ['Q', 13.6, 9.2, 13.8, 11.8]], 'none', INK, 3.4),
    path([['M', 11.2, 7.9], ['Q', 13.6, 9.2, 13.8, 11.8]], 'none', GOLD_BRIGHT, 1.8),
    // Cozy heart at the union
    path([
      ['M', 12.0, 15.6],
      ['C', 9.2, 13.6, 8.6, 11.2, 10.2, 10.2],
      ['C', 11.1, 9.6, 11.8, 10.3, 12.0, 10.9],
      ['C', 12.2, 10.3, 12.9, 9.6, 13.8, 10.2],
      ['C', 15.4, 11.2, 14.8, 13.6, 12.0, 15.6],
      ['Z']
    ], CRIMSON, INK, 1.2),
    c(10.8, 11.4, 0.55, WARM_WHITE, 'none', 0, 0.85)
  ],

  target: [
    c(11.2, 12.8, 8.4, CRIMSON, INK, 1.4),
    c(11.2, 12.8, 5.7, CREAM, INK, 1.25),
    c(11.2, 12.8, 3.0, GOLD_MID, INK, 1.2),
    c(11.2, 12.8, 1.1, CRIMSON, 'none', 0),
    // Feathered wooden arrow pinned in bullseye
    l(11.6, 12.4, 20.2, 3.8, INK, 2.6),
    l(11.6, 12.4, 20.2, 3.8, TIMBER_LIGHT, 1.25),
    p([[17.4, 3.6], [20.4, 3.6], [20.4, 6.6], [18.4, 5.6]], SAGE, INK, 1.1),
    p([[10.6, 13.4], [11.6, 10.6], [13.4, 12.4]], STEEL_LIGHT, INK, 1.0)
  ],

  exact: [
    // Brass caliper brackets (N, E, S, W)
    path([['M', 9.2, 3.2], ['L', 12.0, 2.0], ['L', 14.8, 3.2]], 'none', GOLD_DEEP, 1.5),
    path([['M', 9.2, 20.8], ['L', 12.0, 22.0], ['L', 14.8, 20.8]], 'none', GOLD_DEEP, 1.5),
    path([['M', 3.2, 9.2], ['L', 2.0, 12.0], ['L', 3.2, 14.8]], 'none', GOLD_DEEP, 1.5),
    path([['M', 20.8, 9.2], ['L', 22.0, 12.0], ['L', 20.8, 14.8]], 'none', GOLD_DEEP, 1.5),
    // Precision faceted diamond
    p([[12.0, 4.4], [19.6, 12.0], [12.0, 19.6], [4.4, 12.0]], WATER_LIGHT, INK, 1.45),
    p([[12.0, 4.4], [19.6, 12.0], [12.0, 12.0]], WATER_MID, 'none', 0, true, 0.55),
    p([[12.0, 19.6], [4.4, 12.0], [12.0, 12.0]], WATER_MID, 'none', 0, true, 0.35),
    p([[12.0, 7.8], [16.2, 12.0], [12.0, 16.2], [7.8, 12.0]], GOLD_BRIGHT, INK, 1.2),
    c(12.0, 12.0, 1.3, WARM_WHITE, INK, 1.0)
  ],

  streak: [
    // Outer warm flame silhouette
    path([
      ['M', 12.0, 2.4],
      ['C', 16.2, 6.2, 19.4, 10.0, 18.8, 14.8],
      ['C', 18.4, 18.8, 15.6, 21.4, 12.0, 21.4],
      ['C', 8.0, 21.4, 5.2, 18.4, 5.2, 14.4],
      ['C', 5.2, 11.4, 6.8, 8.8, 8.6, 7.2],
      ['Q', 8.4, 10.0, 10.2, 10.4],
      ['C', 9.8, 7.4, 10.6, 4.6, 12.0, 2.4],
      ['Z']
    ], FLAME_OUTER, INK, 1.45),
    // Middle golden tongue
    path([
      ['M', 12.2, 7.4],
      ['C', 15.0, 10.2, 16.4, 12.8, 16.0, 15.8],
      ['C', 15.6, 18.4, 14.0, 19.8, 12.0, 19.8],
      ['C', 9.6, 19.8, 8.0, 18.0, 8.0, 15.4],
      ['C', 8.0, 12.8, 10.0, 10.4, 12.2, 7.4],
      ['Z']
    ], FLAME_MID, 'none', 0),
    // Bright inner core
    path([
      ['M', 12.0, 12.2],
      ['C', 13.6, 14.0, 14.2, 15.8, 13.8, 17.4],
      ['C', 13.5, 18.6, 12.8, 19.2, 12.0, 19.2],
      ['C', 10.8, 19.2, 10.0, 18.0, 10.2, 16.4],
      ['C', 10.4, 14.8, 11.2, 13.4, 12.0, 12.2],
      ['Z']
    ], FLAME_CORE, 'none', 0),
    c(18.6, 5.4, 1.1, GOLD_BRIGHT, INK, 0.9)
  ],

  level: [
    // Heraldic heater shield
    path([
      ['M', 4.4, 4.2],
      ['L', 19.6, 4.2],
      ['L', 19.6, 11.6],
      ['C', 19.6, 16.8, 15.6, 20.0, 12.0, 21.4],
      ['C', 8.4, 20.0, 4.4, 16.8, 4.4, 11.6],
      ['Z']
    ], GOLD_MID, INK, 1.45),
    path([
      ['M', 6.4, 6.2],
      ['L', 17.6, 6.2],
      ['L', 17.6, 11.4],
      ['C', 17.6, 15.2, 14.6, 17.8, 12.0, 19.0],
      ['C', 9.4, 17.8, 6.4, 15.2, 6.4, 11.4],
      ['Z']
    ], WATER_MID, INK, 1.15),
    // Upward rank chevron
    p([[8.4, 13.4], [12.0, 9.2], [15.6, 13.4], [14.0, 14.8], [12.0, 12.2], [10.0, 14.8]], GOLD_BRIGHT, INK, 1.1),
    l(7.6, 7.6, 11.2, 7.6, WATER_LIGHT, 1.1, 0.85)
  ],

  perfect: [
    // Radiant 6-point golden star
    p([
      [12.0, 2.2], [14.6, 7.4], [20.4, 7.2], [17.4, 12.0],
      [20.4, 16.8], [14.6, 16.6], [12.0, 21.8], [9.4, 16.6],
      [3.6, 16.8], [6.6, 12.0], [3.6, 7.2], [9.4, 7.4]
    ], GOLD_MID, INK, 1.4),
    // Sunlit inner facet
    p([[12.0, 5.2], [14.0, 9.2], [18.0, 9.2], [15.4, 12.0], [12.0, 12.0]], GOLD_BRIGHT, 'none', 0, true, 0.85),
    c(12.0, 12.0, 2.4, WARM_WHITE, INK, 1.1),
    // Subtle corner glint dots
    c(4.2, 4.0, 0.85, GOLD_BRIGHT, 'none', 0),
    c(19.8, 4.0, 0.85, GOLD_BRIGHT, 'none', 0),
    c(19.8, 20.0, 0.85, GOLD_BRIGHT, 'none', 0)
  ],

  medal: [
    // Twin ribbon tails
    p([[7.2, 13.2], [5.4, 21.6], [9.0, 19.6], [11.2, 21.6], [11.6, 14.2]], CRIMSON, INK, 1.3),
    p([[16.8, 13.2], [18.6, 21.6], [15.0, 19.6], [12.8, 21.6], [12.4, 14.2]], CRIMSON_LIGHT, INK, 1.3),
    // Brass medallion disc
    c(12.0, 9.4, 6.8, GOLD_MID, INK, 1.45),
    c(12.0, 9.4, 4.8, GOLD_BRIGHT, INK, 1.05),
    // Embossed 5-point star
    p([
      [12.0, 5.8], [13.1, 8.2], [15.6, 8.5], [13.7, 10.2], [14.2, 12.6],
      [12.0, 11.4], [9.8, 12.6], [10.3, 10.2], [8.4, 8.5], [10.9, 8.2]
    ], GOLD_DEEP, INK, 0.95)
  ],

  compass: [
    // Top brass suspension loop
    c(12.0, 3.4, 1.5, 'none', INK, 1.4),
    // Brass casing & cream dial
    c(12.0, 12.8, 8.2, GOLD_MID, INK, 1.45),
    c(12.0, 12.8, 6.2, CREAM, INK, 1.15),
    // Cardinal tick marks
    l(12.0, 7.2, 12.0, 8.4, INK, 1.1),
    l(12.0, 17.2, 12.0, 18.4, INK, 1.1),
    l(6.4, 12.8, 7.6, 12.8, INK, 1.1),
    l(16.4, 12.8, 17.6, 12.8, INK, 1.1),
    // Compass rose needle (North crimson, South steel)
    p([[12.0, 7.8], [13.8, 12.8], [10.2, 12.8]], CRIMSON, INK, 1.1),
    p([[12.0, 17.8], [13.8, 12.8], [10.2, 12.8]], STEEL_MID, INK, 1.1),
    c(12.0, 12.8, 1.2, GOLD_BRIGHT, INK, 1.0)
  ],

  sparkle: [
    // Main 4-point storybook glint
    path([
      ['M', 11.0, 2.6],
      ['Q', 12.4, 9.6, 19.4, 11.0],
      ['Q', 12.4, 12.4, 11.0, 19.4],
      ['Q', 9.6, 12.4, 2.6, 11.0],
      ['Q', 9.6, 9.6, 11.0, 2.6],
      ['Z']
    ], GOLD_BRIGHT, INK, 1.4),
    c(11.0, 11.0, 1.8, WARM_WHITE, 'none', 0, 0.9),
    // Companion secondary glints
    path([
      ['M', 18.8, 3.0], ['Q', 19.3, 5.0, 21.2, 5.4],
      ['Q', 19.3, 5.8, 18.8, 7.8], ['Q', 18.3, 5.8, 16.4, 5.4],
      ['Q', 18.3, 5.0, 18.8, 3.0], ['Z']
    ], GOLD_MID, INK, 1.05),
    path([
      ['M', 18.2, 16.0], ['Q', 18.6, 17.5, 20.0, 17.8],
      ['Q', 18.6, 18.1, 18.2, 19.6], ['Q', 17.8, 18.1, 16.4, 17.8],
      ['Q', 17.8, 17.5, 18.2, 16.0], ['Z']
    ], GOLD_BRIGHT, INK, 1.0)
  ],

  // =========================================================================
  // LANDMARKS (6)
  // =========================================================================
  windmill: [
    e(12, 20.8, 7.6, 1.6, INK, 'none', 0, 0, 0.16),
    // Tapered stone & cream mill tower
    p([[8.6, 9.6], [15.4, 9.6], [17.0, 20.6], [7.0, 20.6]], CREAM, INK, 1.4),
    p([[13.2, 10.0], [15.0, 10.0], [16.4, 20.2], [13.8, 20.2]], SHADE, 'none', 0, true, 0.7),
    // Conical red cap
    p([[12.0, 4.4], [16.4, 9.8], [7.6, 9.8]], ROOF_RED, INK, 1.35),
    // Arched door
    path([['M', 10.4, 20.6], ['L', 10.4, 16.8], ['Q', 12.0, 15.2, 13.6, 16.8], ['L', 13.6, 20.6], ['Z']], TIMBER, INK, 1.2),
    // Four latticed sails (X formation)
    p([[12.0, 10.2], [4.6, 4.4], [6.8, 3.0], [12.4, 9.4]], PAPER, INK, 1.15),
    p([[12.0, 10.2], [19.4, 4.4], [20.8, 6.6], [12.6, 10.8]], PAPER, INK, 1.15),
    p([[12.0, 10.2], [19.4, 16.0], [17.2, 17.4], [11.6, 11.0]], PAPER, INK, 1.15),
    p([[12.0, 10.2], [4.6, 16.0], [3.2, 13.8], [11.4, 9.6]], PAPER, INK, 1.15),
    l(4.8, 4.4, 19.2, 16.0, TIMBER_DARK, 1.35),
    l(19.2, 4.4, 4.8, 16.0, TIMBER_DARK, 1.35),
    c(12.0, 10.2, 1.6, GOLD_MID, INK, 1.2)
  ],

  ancient_oak: [
    e(12, 20.6, 8.2, 1.7, INK, 'none', 0, 0, 0.16),
    // Wide gnarled trunk & roots
    path([
      ['M', 7.4, 20.4], ['Q', 9.6, 18.4, 9.6, 13.6],
      ['L', 14.4, 13.6], ['Q', 14.4, 18.4, 16.6, 20.4], ['Z']
    ], TIMBER, INK, 1.4),
    l(11.6, 14.6, 11.2, 19.2, TIMBER_DARK, 1.1),
    // Grand multi-lobed golden canopy
    c(7.4, 11.4, 4.2, GOLD_DEEP, INK, 1.35),
    c(16.6, 11.4, 4.2, GOLD_DEEP, INK, 1.35),
    c(12.0, 9.8, 5.4, GOLD_MID, INK, 1.35),
    c(9.6, 6.8, 3.6, GOLD_BRIGHT, INK, 1.3),
    c(14.6, 7.0, 3.4, GOLD_MID, INK, 1.3),
    // Sunlit crown highlights
    c(9.2, 5.8, 1.5, WARM_WHITE, 'none', 0, 0.55),
    c(15.2, 6.2, 1.2, GOLD_BRIGHT, 'none', 0, 0.85)
  ],

  watermill: [
    // Millhouse on left
    r(3.4, 10.2, 10.2, 8.8, 0.8, CREAM, INK, 1.35),
    p([[8.5, 4.4], [15.0, 10.4], [2.2, 10.4]], ROOF_RED, INK, 1.4),
    r(5.8, 12.6, 2.8, 2.8, 0.5, GOLD_BRIGHT, INK, 1.1),
    // Spoked wooden waterwheel on right
    c(16.0, 14.2, 4.8, 'none', INK, 3.2),
    c(16.0, 14.2, 4.8, 'none', TIMBER, 1.7),
    l(16.0, 9.2, 16.0, 19.2, TIMBER_DARK, 1.25),
    l(11.0, 14.2, 21.0, 14.2, TIMBER_DARK, 1.25),
    l(12.6, 10.8, 19.4, 17.6, TIMBER_DARK, 1.15),
    l(19.4, 10.8, 12.6, 17.6, TIMBER_DARK, 1.15),
    c(16.0, 14.2, 1.4, GOLD_MID, INK, 1.1),
    // Curling cerulean stream below
    path([['M', 2.6, 19.6], ['Q', 7.4, 17.4, 12.0, 19.4], ['Q', 16.6, 21.2, 21.4, 19.0]], 'none', WATER_MID, 3.2),
    path([['M', 2.6, 19.6], ['Q', 7.4, 17.4, 12.0, 19.4], ['Q', 16.6, 21.2, 21.4, 19.0]], 'none', INK, 1.15),
    path([['M', 11.4, 18.8], ['Q', 16.2, 20.4, 20.4, 18.6]], 'none', WARM_WHITE, 1.15, 0.9)
  ],

  station: [
    // Platform deck
    r(2.4, 18.8, 19.2, 2.2, 0.8, STONE_MID, INK, 1.3),
    // Main cream masonry building
    r(4.2, 11.0, 15.6, 8.0, 0.8, CREAM, INK, 1.35),
    // Wide terracotta hipped roof
    p([[4.6, 6.8], [19.4, 6.8], [21.6, 11.4], [2.4, 11.4]], TERRACOTTA, INK, 1.4),
    // Central clock gable
    p([[12.0, 3.6], [16.0, 9.6], [8.0, 9.6]], ROOF_RED, INK, 1.35),
    c(12.0, 7.6, 1.8, GOLD_BRIGHT, INK, 1.1),
    l(12.0, 7.6, 12.0, 6.5, INK, 0.95),
    l(12.0, 7.6, 12.9, 7.8, INK, 0.95),
    // Arched central doorway & flanking windows
    path([['M', 10.2, 18.8], ['L', 10.2, 14.4], ['Q', 12.0, 12.8, 13.8, 14.4], ['L', 13.8, 18.8], ['Z']], TIMBER, INK, 1.25),
    r(5.8, 13.4, 2.6, 3.0, 0.5, WATER_LIGHT, INK, 1.1),
    r(15.6, 13.4, 2.6, 3.0, 0.5, WATER_LIGHT, INK, 1.1)
  ],

  tower: [
    e(12, 20.8, 6.6, 1.5, INK, 'none', 0, 0, 0.16),
    // Tapered stone watchtower shaft
    p([[8.4, 9.2], [15.6, 9.2], [16.8, 20.6], [7.2, 20.6]], STONE_LIGHT, INK, 1.4),
    p([[13.4, 9.6], [15.2, 9.6], [16.2, 20.2], [13.8, 20.2]], STONE_MID, 'none', 0, true, 0.8),
    // Flared battlement parapet
    r(6.6, 6.6, 10.8, 3.0, 0.6, STONE_MID, INK, 1.35),
    r(6.8, 4.6, 2.4, 2.2, 0.4, STONE_LIGHT, INK, 1.2),
    r(10.8, 4.6, 2.4, 2.2, 0.4, STONE_LIGHT, INK, 1.2),
    r(14.8, 4.6, 2.4, 2.2, 0.4, STONE_LIGHT, INK, 1.2),
    // Pennant on top
    l(12.0, 4.6, 12.0, 2.0, INK, 1.25),
    p([[12.0, 2.0], [16.2, 3.0], [12.0, 4.0]], CRIMSON, INK, 1.0),
    // Arched lookout window & stone door
    r(10.8, 11.4, 2.4, 3.4, 1.1, TIMBER_DARK, INK, 1.15),
    path([['M', 10.2, 20.6], ['L', 10.2, 17.6], ['Q', 12.0, 16.2, 13.8, 17.6], ['L', 13.8, 20.6], ['Z']], TIMBER, INK, 1.2)
  ],

  castle: [
    e(12, 20.8, 9.0, 1.5, INK, 'none', 0, 0, 0.16),
    // Central keep wall & crenellations
    r(7.2, 10.4, 9.6, 10.2, 0.6, STONE_LIGHT, INK, 1.35),
    r(8.4, 8.6, 2.2, 2.0, 0.3, STONE_LIGHT, INK, 1.15),
    r(13.4, 8.6, 2.2, 2.0, 0.3, STONE_LIGHT, INK, 1.15),
    // Twin flanking turrets
    r(3.4, 8.6, 4.8, 12.0, 0.6, STONE_MID, INK, 1.35),
    r(15.8, 8.6, 4.8, 12.0, 0.6, STONE_MID, INK, 1.35),
    // Twin conical red turret roofs
    p([[5.8, 3.6], [8.8, 8.8], [2.8, 8.8]], ROOF_RED, INK, 1.35),
    p([[18.2, 3.6], [21.2, 8.8], [15.2, 8.8]], ROOF_RED, INK, 1.35),
    // Tiny golden roof finials
    c(5.8, 3.2, 0.85, GOLD_BRIGHT, INK, 0.9),
    c(18.2, 3.2, 0.85, GOLD_BRIGHT, INK, 0.9),
    // Portcullis gate & turret slits
    path([['M', 9.6, 20.6], ['L', 9.6, 15.2], ['Q', 12.0, 13.2, 14.4, 15.2], ['L', 14.4, 20.6], ['Z']], TIMBER_DARK, INK, 1.3),
    l(12.0, 14.6, 12.0, 20.4, GOLD_DEEP, 0.95),
    l(9.8, 17.6, 14.2, 17.6, GOLD_DEEP, 0.95),
    l(5.8, 11.4, 5.8, 13.6, INK, 1.3),
    l(18.2, 11.4, 18.2, 13.6, INK, 1.3)
  ],

  // =========================================================================
  // UI & MODES (17)
  // =========================================================================
  sound_on: [
    p([[4.0, 9.2], [8.2, 9.2], [13.2, 5.0], [13.2, 19.0], [8.2, 14.8], [4.0, 14.8]], GOLD_MID, INK, 1.45),
    l(7.6, 10.2, 7.6, 13.8, GOLD_BRIGHT, 1.1, 0.8),
    path([['M', 16.0, 8.6], ['Q', 18.2, 12.0, 16.0, 15.4]], 'none', WATER_MID, 1.8),
    path([['M', 18.6, 6.2], ['Q', 21.6, 12.0, 18.6, 17.8]], 'none', INK, 1.6)
  ],

  sound_off: [
    p([[3.6, 9.2], [7.8, 9.2], [12.6, 5.0], [12.6, 19.0], [7.8, 14.8], [3.6, 14.8]], STONE_MID, INK, 1.45),
    l(15.6, 9.2, 20.6, 14.8, CRIMSON, 2.2),
    l(20.6, 9.2, 15.6, 14.8, CRIMSON, 2.2)
  ],

  recenter: [
    c(12.0, 12.0, 6.4, CREAM, INK, 1.5),
    l(12.0, 2.8, 12.0, 6.4, INK, 1.7),
    l(12.0, 17.6, 12.0, 21.2, INK, 1.7),
    l(2.8, 12.0, 6.4, 12.0, INK, 1.7),
    l(17.6, 12.0, 21.2, 12.0, INK, 1.7),
    c(12.0, 12.0, 2.4, CRIMSON, INK, 1.25),
    c(11.4, 11.4, 0.65, WARM_WHITE, 'none', 0, 0.9)
  ],

  fullscreen: [
    // 4 outward corner brackets
    path([['M', 4.2, 9.4], ['L', 4.2, 4.2], ['L', 9.4, 4.2]], 'none', INK, 2.2),
    path([['M', 14.6, 4.2], ['L', 19.8, 4.2], ['L', 19.8, 9.4]], 'none', INK, 2.2),
    path([['M', 19.8, 14.6], ['L', 19.8, 19.8], ['L', 14.6, 19.8]], 'none', INK, 2.2),
    path([['M', 9.4, 19.8], ['L', 4.2, 19.8], ['L', 4.2, 14.6]], 'none', INK, 2.2)
  ],

  fullscreen_exit: [
    // 4 inward corner brackets
    path([['M', 4.2, 9.2], ['L', 9.2, 9.2], ['L', 9.2, 4.2]], 'none', INK, 2.2),
    path([['M', 14.8, 4.2], ['L', 14.8, 9.2], ['L', 19.8, 9.2]], 'none', INK, 2.2),
    path([['M', 19.8, 14.8], ['L', 14.8, 14.8], ['L', 14.8, 19.8]], 'none', INK, 2.2),
    path([['M', 9.2, 19.8], ['L', 9.2, 14.8], ['L', 4.2, 14.8]], 'none', INK, 2.2)
  ],

  menu: [
    r(3.6, 5.2, 16.8, 2.8, 1.3, TIMBER_LIGHT, INK, 1.3),
    r(3.6, 10.6, 16.8, 2.8, 1.3, GOLD_MID, INK, 1.3),
    r(3.6, 16.0, 16.8, 2.8, 1.3, TIMBER_LIGHT, INK, 1.3)
  ],

  help: [
    c(12.0, 12.0, 8.8, GOLD_MID, INK, 1.45),
    c(12.0, 12.0, 6.8, CREAM, INK, 1.1),
    path([
      ['M', 9.4, 9.2],
      ['C', 9.4, 7.2, 10.8, 6.4, 12.2, 6.4],
      ['C', 13.8, 6.4, 14.8, 7.4, 14.8, 8.8],
      ['C', 14.8, 10.4, 12.2, 10.8, 12.0, 13.0]
    ], 'none', INK, 2.0),
    c(12.0, 16.4, 1.15, CRIMSON, INK, 0.9)
  ],

  rotate: [
    // Bold clockwise curved arrow
    path([
      ['M', 18.6, 13.2],
      ['C', 18.0, 17.0, 14.8, 19.4, 11.0, 19.0],
      ['C', 7.0, 18.6, 4.4, 15.0, 4.8, 11.0],
      ['C', 5.2, 7.0, 8.6, 4.4, 12.6, 4.8],
      ['C', 15.2, 5.0, 17.2, 6.4, 18.2, 8.6]
    ], 'none', INK, 3.4),
    path([
      ['M', 18.6, 13.2],
      ['C', 18.0, 17.0, 14.8, 19.4, 11.0, 19.0],
      ['C', 7.0, 18.6, 4.4, 15.0, 4.8, 11.0],
      ['C', 5.2, 7.0, 8.6, 4.4, 12.6, 4.8],
      ['C', 15.2, 5.0, 17.2, 6.4, 18.2, 8.6]
    ], 'none', GOLD_MID, 1.7),
    // Arrowhead
    p([[19.8, 4.6], [19.4, 10.4], [14.2, 8.8]], GOLD_BRIGHT, INK, 1.35)
  ],

  place: [
    c(12.0, 12.0, 8.8, GRASS_MID, INK, 1.45),
    path([['M', 6.8, 7.6], ['Q', 12.0, 4.4, 17.2, 7.6]], 'none', GRASS_LIGHT, 1.4, 0.75),
    path([['M', 7.4, 12.4], ['L', 10.6, 15.6], ['L', 16.8, 8.6]], 'none', INK, 3.6),
    path([['M', 7.4, 12.4], ['L', 10.6, 15.6], ['L', 16.8, 8.6]], 'none', WARM_WHITE, 2.0)
  ],

  close: [
    l(6.0, 6.0, 18.0, 18.0, INK, 3.8),
    l(18.0, 6.0, 6.0, 18.0, INK, 3.8),
    l(6.0, 6.0, 18.0, 18.0, CRIMSON_LIGHT, 1.8),
    l(18.0, 6.0, 6.0, 18.0, CRIMSON_LIGHT, 1.8)
  ],

  lock: [
    // Steel shackle
    path([
      ['M', 7.8, 10.6], ['L', 7.8, 7.6],
      ['C', 7.8, 4.6, 16.2, 4.6, 16.2, 7.6], ['L', 16.2, 10.6]
    ], 'none', INK, 3.4),
    path([
      ['M', 7.8, 10.6], ['L', 7.8, 7.6],
      ['C', 7.8, 4.6, 16.2, 4.6, 16.2, 7.6], ['L', 16.2, 10.6]
    ], 'none', STEEL_LIGHT, 1.6),
    // Brass padlock body
    r(4.8, 10.4, 14.4, 10.2, 2.2, GOLD_MID, INK, 1.45),
    r(6.6, 11.8, 3.2, 7.2, 1.0, GOLD_BRIGHT, 'none', 0, 0, 0.55),
    // Keyhole
    c(12.0, 14.6, 1.45, INK, 'none', 0),
    l(12.0, 15.4, 12.0, 18.2, INK, 1.8)
  ],

  theme: [
    // Wooden painter palette
    path([
      ['M', 12.2, 3.4],
      ['C', 17.6, 3.4, 21.0, 7.2, 20.6, 11.4],
      ['C', 20.4, 13.6, 18.2, 14.2, 16.8, 14.4],
      ['C', 15.2, 14.6, 15.0, 16.0, 15.6, 17.4],
      ['C', 16.2, 18.8, 14.8, 20.6, 11.6, 20.6],
      ['C', 6.4, 20.6, 3.2, 16.6, 3.2, 12.0],
      ['C', 3.2, 6.8, 7.0, 3.4, 12.2, 3.4],
      ['Z']
    ], PAPER, INK, 1.45),
    // Thumb hole
    c(12.4, 16.8, 1.6, CREAM, INK, 1.2),
    // Storybook paint dabs
    c(8.0, 9.2, 1.65, CRIMSON, INK, 1.0),
    c(12.2, 6.8, 1.65, GOLD_BRIGHT, INK, 1.0),
    c(16.4, 9.0, 1.65, WATER_MID, INK, 1.0),
    c(7.4, 14.0, 1.65, GRASS_MID, INK, 1.0)
  ],

  classic: [
    // 2.5D wooden hex tile bottom lip
    p([[4.2, 15.8], [12.0, 20.6], [19.8, 15.8], [19.8, 17.6], [12.0, 22.0], [4.2, 17.6]], TIMBER, INK, 1.3),
    // Pointy-top hex face
    p([[12.0, 2.4], [19.8, 6.9], [19.8, 15.9], [12.0, 20.4], [4.2, 15.9], [4.2, 6.9]], GRASS_MID, INK, 1.45),
    // Sunlit bevel & tiny village/tree emblem
    p([[12.0, 4.2], [17.8, 7.6], [12.0, 11.2], [6.2, 7.6]], GRASS_LIGHT, 'none', 0, true, 0.65),
    p([[12.0, 7.4], [15.4, 11.6], [8.6, 11.6]], ROOF_RED, INK, 1.15),
    r(9.8, 11.6, 4.4, 3.4, 0.4, CREAM, INK, 1.15)
  ],

  daily: [
    // Calendar page
    r(3.6, 5.2, 16.8, 15.6, 2.0, CREAM, INK, 1.45),
    // Crimson header bar
    r(3.6, 5.2, 16.8, 4.4, 1.6, CRIMSON, INK, 1.4),
    // Brass binding rings
    r(7.2, 2.8, 2.0, 3.8, 0.9, GOLD_MID, INK, 1.15),
    r(14.8, 2.8, 2.0, 3.8, 0.9, GOLD_MID, INK, 1.15),
    // Radiant sun inside calendar
    c(12.0, 15.0, 2.7, GOLD_BRIGHT, INK, 1.2),
    l(12.0, 11.0, 12.0, 11.8, GOLD_DEEP, 1.25),
    l(12.0, 18.2, 12.0, 19.0, GOLD_DEEP, 1.25),
    l(8.0, 15.0, 8.8, 15.0, GOLD_DEEP, 1.25),
    l(15.2, 15.0, 16.0, 15.0, GOLD_DEEP, 1.25),
    l(9.2, 12.2, 9.8, 12.8, GOLD_DEEP, 1.15),
    l(14.2, 17.2, 14.8, 17.8, GOLD_DEEP, 1.15),
    l(14.8, 12.2, 14.2, 12.8, GOLD_DEEP, 1.15),
    l(9.8, 17.2, 9.2, 17.8, GOLD_DEEP, 1.15)
  ],

  quick: [
    // Glass hourglass bulbs
    path([
      ['M', 6.4, 5.2], ['L', 17.6, 5.2],
      ['Q', 17.2, 10.6, 13.2, 12.0], ['Q', 17.2, 13.4, 17.6, 18.8],
      ['L', 6.4, 18.8], ['Q', 6.8, 13.4, 10.8, 12.0], ['Q', 6.8, 10.6, 6.4, 5.2], ['Z']
    ], WATER_LIGHT, INK, 1.4),
    // Golden sand top & bottom
    p([[8.6, 7.6], [15.4, 7.6], [12.0, 11.2]], GOLD_MID, 'none', 0),
    p([[8.0, 18.4], [16.0, 18.4], [12.0, 14.4]], GOLD_BRIGHT, INK, 0.95),
    l(12.0, 11.2, 12.0, 14.8, GOLD_DEEP, 1.15),
    // Wooden end caps
    r(4.8, 3.0, 14.4, 2.4, 1.0, TIMBER, INK, 1.35),
    r(4.8, 18.6, 14.4, 2.4, 1.0, TIMBER, INK, 1.35)
  ],

  hardcore: [
    // Crossed steel broadswords
    p([[4.2, 4.0], [6.6, 4.0], [18.4, 15.8], [16.0, 18.2], [4.2, 6.4]], STEEL_LIGHT, INK, 1.3),
    p([[19.8, 4.0], [17.4, 4.0], [5.6, 15.8], [8.0, 18.2], [19.8, 6.4]], STEEL_MID, INK, 1.3),
    // Central crimson crest shield
    path([
      ['M', 8.4, 8.2], ['L', 15.6, 8.2], ['L', 15.6, 12.6],
      ['Q', 15.6, 15.6, 12.0, 17.2], ['Q', 8.4, 15.6, 8.4, 12.6], ['Z']
    ], CRIMSON, INK, 1.35),
    c(12.0, 12.2, 1.5, GOLD_BRIGHT, INK, 1.0),
    // Sword crossguards & pommels
    l(4.4, 15.0, 8.8, 19.4, GOLD_MID, 2.0),
    l(19.6, 15.0, 15.2, 19.4, GOLD_MID, 2.0),
    c(4.6, 19.4, 1.25, GOLD_BRIGHT, INK, 1.1),
    c(19.4, 19.4, 1.25, GOLD_BRIGHT, INK, 1.1)
  ],

  creative: [
    // Fresh sprouting leaf behind brush
    path([
      ['M', 5.2, 15.8],
      ['C', 3.4, 10.6, 6.8, 5.2, 12.4, 5.0],
      ['C', 13.0, 10.4, 9.8, 14.4, 5.2, 15.8],
      ['Z']
    ], GRASS_MID, INK, 1.35),
    path([['M', 6.2, 14.4], ['Q', 8.2, 10.6, 10.8, 7.2]], 'none', GRASS_LIGHT, 1.15),
    // Diagonal wooden paintbrush
    p([[18.4, 3.6], [20.4, 5.6], [12.0, 14.0], [10.0, 12.0]], TIMBER_LIGHT, INK, 1.35),
    // Brass ferrule
    p([[10.0, 12.0], [12.0, 14.0], [10.2, 15.8], [8.2, 13.8]], GOLD_MID, INK, 1.25),
    // Paint-dipped brush tip
    path([
      ['M', 8.2, 13.8], ['L', 10.2, 15.8],
      ['C', 8.8, 18.6, 6.4, 19.8, 4.4, 19.6],
      ['C', 4.4, 17.4, 5.8, 15.2, 8.2, 13.8],
      ['Z']
    ], ROSE, INK, 1.3),
    c(6.8, 17.2, 0.75, WARM_WHITE, 'none', 0, 0.8)
  ]
});

export const SPRITE_NAMES = Object.freeze(Object.keys(SPRITE_DEFS));

const svgInnerCache = new Map();

function escapeAttr(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function fmtNum(n) {
  return Number.isInteger(n) ? String(n) : Number(n.toFixed(2)).toString();
}

function shapeToSvg(s) {
  const fill = s.fill && s.fill !== 'none' ? s.fill : 'none';
  const hasStroke = Boolean(s.stroke && s.stroke !== 'none' && (s.sw === undefined || s.sw > 0));
  const strokeAttrs = hasStroke
    ? ` stroke="${s.stroke}" stroke-width="${fmtNum(s.sw ?? DEFAULT_SW)}" stroke-linecap="round" stroke-linejoin="round"`
    : '';
  const opAttr = s.opacity !== undefined && s.opacity < 1 ? ` opacity="${fmtNum(s.opacity)}"` : '';

  switch (s.t) {
    case 'circle':
      return `<circle cx="${fmtNum(s.cx)}" cy="${fmtNum(s.cy)}" r="${fmtNum(Math.max(0.5, s.r))}" fill="${fill}"${strokeAttrs}${opAttr}/>`;
    case 'ellipse': {
      const rotAttr = s.rot ? ` transform="rotate(${fmtNum(s.rot)} ${fmtNum(s.cx)} ${fmtNum(s.cy)})"` : '';
      return `<ellipse cx="${fmtNum(s.cx)}" cy="${fmtNum(s.cy)}" rx="${fmtNum(Math.max(0.5, s.rx))}" ry="${fmtNum(Math.max(0.5, s.ry))}" fill="${fill}"${strokeAttrs}${rotAttr}${opAttr}/>`;
    }
    case 'rect': {
      const rxAttr = s.rx ? ` rx="${fmtNum(s.rx)}"` : '';
      const rotAttr = s.rot
        ? ` transform="rotate(${fmtNum(s.rot)} ${fmtNum(s.x + s.w * 0.5)} ${fmtNum(s.y + s.h * 0.5)})"`
        : '';
      return `<rect x="${fmtNum(s.x)}" y="${fmtNum(s.y)}" width="${fmtNum(s.w)}" height="${fmtNum(s.h)}"${rxAttr} fill="${fill}"${strokeAttrs}${rotAttr}${opAttr}/>`;
    }
    case 'line':
      return `<line x1="${fmtNum(s.x1)}" y1="${fmtNum(s.y1)}" x2="${fmtNum(s.x2)}" y2="${fmtNum(s.y2)}"${strokeAttrs}${opAttr}/>`;
    case 'poly': {
      const pts = s.pts.map(([x, y]) => `${fmtNum(x)},${fmtNum(y)}`).join(' ');
      const tag = s.close === false ? 'polyline' : 'polygon';
      return `<${tag} points="${pts}" fill="${fill}"${strokeAttrs}${opAttr}/>`;
    }
    case 'curve': {
      const d = s.cmds
        .map((cmd) => (cmd.length === 1 ? cmd[0] : `${cmd[0]}${cmd.slice(1).map(fmtNum).join(' ')}`))
        .join(' ');
      return `<path d="${d}" fill="${fill}"${strokeAttrs}${opAttr}/>`;
    }
    default:
      return '';
  }
}

function getInnerSvg(key) {
  let inner = svgInnerCache.get(key);
  if (inner === undefined) {
    const shapes = SPRITE_DEFS[key];
    inner = shapes.map(shapeToSvg).join('');
    svgInnerCache.set(key, inner);
  }
  return inner;
}

/**
 * Returns a clean inline SVG string for the requested sprite.
 * Zero external URLs, zero <text> nodes, zero Unicode emojis.
 *
 * @param {string} name - Sprite key from SPRITE_NAMES
 * @param {{ size?: number, className?: string, label?: string }} [options]
 * @returns {string}
 */
export function getSpriteSvg(name, options = {}) {
  const { size = 18, className = '', label = '' } = options || {};
  const key = Object.prototype.hasOwnProperty.call(SPRITE_DEFS, name) ? name : 'sparkle';
  const px = Number.isFinite(Number(size)) && Number(size) > 0 ? Number(size) : 18;
  const cls = ['sprite', `sprite-${key}`, className ? String(className).trim() : '']
    .filter(Boolean)
    .join(' ');
  const aria = label
    ? `aria-hidden="false" role="img" aria-label="${escapeAttr(label)}"`
    : 'aria-hidden="true" focusable="false"';

  return `<svg viewBox="0 0 24 24" width="${fmtNum(px)}" height="${fmtNum(px)}" class="${escapeAttr(cls)}" ${aria}>${getInnerSvg(key)}</svg>`;
}

// ===========================================================================
// Synchronous Canvas 2D Vector Renderer
// ===========================================================================

function traceRoundedRect(ctx, x, y, w, h, rx) {
  const rad = Math.max(0, Math.min(rx || 0, w * 0.5, h * 0.5));
  ctx.beginPath();
  if (rad <= 0) {
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.closePath();
    return;
  }
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function traceEllipse(ctx, cx, cy, rx, ry, rotDeg) {
  const rX = Math.max(0.5, rx);
  const rY = Math.max(0.5, ry);
  const kx = rX * KAPPA;
  const ky = rY * KAPPA;
  const hasRot = Boolean(rotDeg);
  const rad = hasRot ? (rotDeg * Math.PI) / 180 : 0;
  const cos = hasRot ? Math.cos(rad) : 1;
  const sin = hasRot ? Math.sin(rad) : 0;
  const tx = (x, y) => cx + (hasRot ? x * cos - y * sin : x);
  const ty = (x, y) => cy + (hasRot ? x * sin + y * cos : y);

  ctx.beginPath();
  ctx.moveTo(tx(0, -rY), ty(0, -rY));
  ctx.bezierCurveTo(tx(kx, -rY), ty(kx, -rY), tx(rX, -ky), ty(rX, -ky), tx(rX, 0), ty(rX, 0));
  ctx.bezierCurveTo(tx(rX, ky), ty(rX, ky), tx(kx, rY), ty(kx, rY), tx(0, rY), ty(0, rY));
  ctx.bezierCurveTo(tx(-kx, rY), ty(-kx, rY), tx(-rX, ky), ty(-rX, ky), tx(-rX, 0), ty(-rX, 0));
  ctx.bezierCurveTo(tx(-rX, -ky), ty(-rX, -ky), tx(-kx, -rY), ty(-kx, -rY), tx(0, -rY), ty(0, -rY));
  ctx.closePath();
}

function drawShape(ctx, s) {
  const hasOpacity = s.opacity !== undefined && s.opacity < 1;
  const prevAlpha = hasOpacity ? (typeof ctx.globalAlpha === 'number' ? ctx.globalAlpha : 1) : 1;
  if (hasOpacity) {
    ctx.globalAlpha = prevAlpha * s.opacity;
  }

  let rotated = false;
  if (s.t === 'rect' && s.rot) {
    rotated = true;
    const rcx = s.x + s.w * 0.5;
    const rcy = s.y + s.h * 0.5;
    ctx.save();
    ctx.translate(rcx, rcy);
    ctx.rotate((s.rot * Math.PI) / 180);
    ctx.translate(-rcx, -rcy);
  }

  switch (s.t) {
    case 'circle':
      ctx.beginPath();
      ctx.arc(s.cx, s.cy, Math.max(0.5, s.r), 0, TWO_PI);
      break;
    case 'ellipse':
      traceEllipse(ctx, s.cx, s.cy, s.rx, s.ry, s.rot || 0);
      break;
    case 'rect':
      traceRoundedRect(ctx, s.x, s.y, s.w, s.h, s.rx || 0);
      break;
    case 'line':
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      break;
    case 'poly':
      ctx.beginPath();
      for (let i = 0; i < s.pts.length; i += 1) {
        const [x, y] = s.pts[i];
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      if (s.close !== false) ctx.closePath();
      break;
    case 'curve':
      ctx.beginPath();
      for (let i = 0; i < s.cmds.length; i += 1) {
        const cmd = s.cmds[i];
        const op = cmd[0];
        if (op === 'M') ctx.moveTo(cmd[1], cmd[2]);
        else if (op === 'L') ctx.lineTo(cmd[1], cmd[2]);
        else if (op === 'Q') ctx.quadraticCurveTo(cmd[1], cmd[2], cmd[3], cmd[4]);
        else if (op === 'C') ctx.bezierCurveTo(cmd[1], cmd[2], cmd[3], cmd[4], cmd[5], cmd[6]);
        else if (op === 'Z') ctx.closePath();
      }
      break;
    default:
      break;
  }

  if (s.fill && s.fill !== 'none') {
    ctx.fillStyle = s.fill;
    ctx.fill();
  }
  if (s.stroke && s.stroke !== 'none' && (s.sw === undefined || s.sw > 0)) {
    ctx.strokeStyle = s.stroke;
    ctx.lineWidth = s.sw ?? DEFAULT_SW;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  if (rotated) {
    ctx.restore();
  }
  if (hasOpacity) {
    ctx.globalAlpha = prevAlpha;
  }
}

/**
 * Synchronously draws a storybook sprite onto a Canvas 2D context,
 * centered at (cx, cy) within a size x size square.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} name - Sprite key from SPRITE_NAMES
 * @param {number} cx - Center X in canvas coordinates
 * @param {number} cy - Center Y in canvas coordinates
 * @param {number} size - Width and height in canvas coordinates
 */
export function drawSprite(ctx, name, cx, cy, size) {
  if (!ctx || !Number.isFinite(size) || size <= 0) return;
  const key = Object.prototype.hasOwnProperty.call(SPRITE_DEFS, name) ? name : 'sparkle';
  const shapes = SPRITE_DEFS[key];
  const scale = size / 24;

  ctx.save();
  ctx.translate(cx - size * 0.5, cy - size * 0.5);
  ctx.scale(scale, scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let i = 0; i < shapes.length; i += 1) {
    drawShape(ctx, shapes[i]);
  }

  ctx.restore();
}
