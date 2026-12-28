import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  HEX_DIRS,
  hexKey,
  parseHexKey,
  hexNeighbors,
  oppositeDir,
  axialToPixel,
  pixelToAxial,
  getEffectiveEdges,
  hexDistance,
} from '../public/js/hex.js';

import {
  TERRAINS,
  TERRAIN_META,
  STORAGE_KEY,
  PROFILE_STORAGE_KEY,
  BIOME_THEMES,
  GAME_MODES,
  LANDMARKS,
  LANDMARK_LIST,
  CHALLENGES,
  getTodayDateKey,
  dateKeyToSeed,
  findTerrainGroup,
  getConnectedGroup,
  createGame,
} from '../public/js/game.js';

function createMockStorage() {
  const store = new Map();
  return {
    getItem(k) {
      return store.has(k) ? store.get(k) : null;
    },
    setItem(k, v) {
      store.set(k, String(v));
    },
    removeItem(k) {
      store.delete(k);
    },
    clear() {
      store.clear();
    },
  };
}

describe('hex.js math utilities', () => {
  it('defines 6 pointy-top clockwise directions E..NE', () => {
    assert.equal(HEX_DIRS.length, 6);
    assert.deepEqual(HEX_DIRS[0], { dq: 1, dr: 0 });
    assert.deepEqual(HEX_DIRS[1], { dq: 0, dr: 1 });
    assert.deepEqual(HEX_DIRS[2], { dq: -1, dr: 1 });
    assert.deepEqual(HEX_DIRS[3], { dq: -1, dr: 0 });
    assert.deepEqual(HEX_DIRS[4], { dq: 0, dr: -1 });
    assert.deepEqual(HEX_DIRS[5], { dq: 1, dr: -1 });
  });

  it('round-trips hexKey and parseHexKey including -0 normalization', () => {
    assert.equal(hexKey(-0, 0), '0,0');
    assert.equal(hexKey(-3, 5), '-3,5');
    assert.deepEqual(parseHexKey('-3,5'), { q: -3, r: 5 });
    assert.deepEqual(parseHexKey('0,0'), { q: 0, r: 0 });
  });

  it('computes hexNeighbors and oppositeDir symmetrically', () => {
    const neighbors = hexNeighbors(2, -1);
    assert.equal(neighbors.length, 6);
    for (const n of neighbors) {
      const opp = oppositeDir(n.dir);
      assert.equal(opp, (n.dir + 3) % 6);
      const back = hexNeighbors(n.q, n.r)[opp];
      assert.equal(back.q, 2);
      assert.equal(back.r, -1);
    }
  });

  it('round-trips axialToPixel and pixelToAxial across coordinates and jitter', () => {
    const size = 54;
    const coords = [
      [0, 0],
      [1, 0],
      [0, 1],
      [-1, 1],
      [-2, -3],
      [4, -2],
      [-5, 3],
    ];
    for (const [q, r] of coords) {
      const { x, y } = axialToPixel(q, r, size);
      assert.deepEqual(pixelToAxial(x, y, size), { q, r });
      // Small offset inside the same hex should still round back to (q, r)
      assert.deepEqual(pixelToAxial(x + size * 0.25, y - size * 0.2, size), { q, r });
    }
    assert.equal(hexDistance(0, 0, 2, -2), 2);
    assert.equal(hexDistance(0, 0, 2, 1), 3);
  });

  it('computes getEffectiveEdges accurately for all rotations', () => {
    const tile = {
      edges: ['meadow', 'forest', 'village', 'field', 'river', 'rail'],
      rotation: 0,
    };
    assert.deepEqual(getEffectiveEdges(tile), [
      'meadow',
      'forest',
      'village',
      'field',
      'river',
      'rail',
    ]);

    // Clockwise +1 shifts index 0 ('meadow') to world dir 1 (SE)
    tile.rotation = 1;
    assert.deepEqual(getEffectiveEdges(tile), [
      'rail',
      'meadow',
      'forest',
      'village',
      'field',
      'river',
    ]);

    tile.rotation = 3;
    assert.deepEqual(getEffectiveEdges(tile), [
      'field',
      'river',
      'rail',
      'meadow',
      'forest',
      'village',
    ]);
  });
});

describe('game.js core rules and state', () => {
  it('exports TERRAINS and TERRAIN_META for all 6 terrain types', () => {
    assert.deepEqual(TERRAINS, ['meadow', 'forest', 'village', 'field', 'river', 'rail']);
    for (const t of TERRAINS) {
      assert.ok(TERRAIN_META[t]);
      assert.equal(typeof TERRAIN_META[t].label, 'string');
      assert.equal(typeof TERRAIN_META[t].color, 'string');
      assert.equal(typeof TERRAIN_META[t].icon, 'string');
    }
  });

  it('initializes classic and creative modes properly', () => {
    const classic = createGame({ mode: 'classic', storage: null, rngSeed: 42 });
    const s = classic.getState();
    assert.equal(s.mode, 'classic');
    assert.equal(s.board.size, 1);
    assert.ok(s.board.has('0,0'));
    assert.equal(s.tilesLeft, 40);
    assert.equal(s.score, 0);
    assert.equal(s.tilesPlaced, 0);
    assert.equal(s.gameOver, false);
    assert.ok(s.currentTile);
    assert.equal(s.nextTiles.length, 2);
    assert.equal(s.validSpots.length, 6);

    const creative = createGame({ mode: 'creative', storage: null, rngSeed: 42 });
    assert.equal(creative.getState().tilesLeft, Infinity);
  });

  it('rotates currentTile clockwise and counter-clockwise', () => {
    const game = createGame({ storage: null, rngSeed: 101 });
    assert.equal(game.getState().currentTile.rotation, 0);
    game.rotateCurrent(1);
    assert.equal(game.getState().currentTile.rotation, 1);
    game.rotateCurrent(-2);
    assert.equal(game.getState().currentTile.rotation, 5);
  });

  it('rejects occupied and non-adjacent hexes', () => {
    const game = createGame({ storage: null, rngSeed: 7 });
    const occ = game.canPlace(0, 0);
    assert.equal(occ.valid, false);
    assert.equal(occ.reason, 'occupied');

    const far = game.canPlace(3, -1);
    assert.equal(far.valid, false);
    assert.equal(far.reason, 'not_adjacent');
  });

  it('enforces strict river and rail edge matching while allowing land mixing', () => {
    const game = createGame({ storage: null, rngSeed: 12 });
    const state = game.getState();
    // Starter at (0,0) has edges: ['meadow', 'meadow', 'forest', 'forest', 'village', 'meadow']
    // East edge (dir 0) is 'meadow'. Placing at (1,0) touches starter via dir 3 (W).

    // Land mismatch (forest touching meadow) is valid with 0 matched edges
    const landTile = {
      id: 99,
      edges: ['forest', 'forest', 'forest', 'forest', 'forest', 'forest'],
      center: 'forest',
      rotation: 0,
      quest: null,
      seed: 1,
      placedAt: null,
      isPerfect: false,
    };
    const landCheck = game.canPlace(1, 0, landTile);
    assert.equal(landCheck.valid, true);
    assert.deepEqual(landCheck.matchedEdges, []);
    assert.deepEqual(landCheck.mismatchedEdges, []);

    // River touching meadow at dir 3 is INVALID
    const riverTile = {
      ...landTile,
      edges: ['meadow', 'meadow', 'meadow', 'river', 'meadow', 'meadow'],
    };
    const riverBad = game.canPlace(1, 0, riverTile);
    assert.equal(riverBad.valid, false);
    assert.equal(riverBad.reason, 'river_mismatch');
    assert.deepEqual(riverBad.mismatchedEdges, [3]);

    // Rotating river away from starter (so dir 3 is meadow, dir 0 is river facing empty) is VALID
    const riverRotated = { ...riverTile, rotation: 3 };
    const riverGood = game.canPlace(1, 0, riverRotated);
    assert.equal(riverGood.valid, true);
    assert.deepEqual(riverGood.matchedEdges, [3]);

    // Place a river tile at (1,0) with river on dir 0 (E), then check (2,0)
    state.board.set(hexKey(1, 0), { ...riverRotated, placedAt: Date.now() });

    // Non-river at (2,0) touching river at (1,0) via dir 3 is INVALID
    const landAgainstRiver = game.canPlace(2, 0, landTile);
    assert.equal(landAgainstRiver.valid, false);
    assert.equal(landAgainstRiver.reason, 'river_mismatch');

    // Rail touching river at (2,0) via dir 3 is INVALID
    const railTile = {
      ...landTile,
      edges: ['meadow', 'meadow', 'meadow', 'rail', 'meadow', 'meadow'],
    };
    const railAgainstRiver = game.canPlace(2, 0, railTile);
    assert.equal(railAgainstRiver.valid, false);
    assert.equal(railAgainstRiver.reason, 'river_mismatch');

    // River touching river at (2,0) via dir 3 is VALID and scores a match
    const riverConnect = game.canPlace(2, 0, riverTile);
    assert.equal(riverConnect.valid, true);
    assert.deepEqual(riverConnect.matchedEdges, [3]);

    // Test rail strictness similarly at (-1,0) (touches starter dir 3 'forest' via dir 0)
    const railBad = game.canPlace(-1, 0, {
      ...landTile,
      edges: ['rail', 'meadow', 'meadow', 'meadow', 'meadow', 'meadow'],
    });
    assert.equal(railBad.valid, false);
    assert.equal(railBad.reason, 'rail_mismatch');
    assert.deepEqual(railBad.mismatchedEdges, [0]);
  });

  it('detects Perfect 6/6 placement on neighbor and awards +60 pts and +1 tile', () => {
    const game = createGame({ mode: 'classic', storage: null, rngSeed: 5 });
    const state = game.getState();

    // Set starter (0,0) to all meadow
    const starter = state.board.get('0,0');
    starter.edges = ['meadow', 'meadow', 'meadow', 'meadow', 'meadow', 'meadow'];
    starter.rotation = 0;

    // Surround 5 of 6 neighbors with all-meadow tiles
    const neighbors = hexNeighbors(0, 0);
    for (let i = 0; i < 5; i++) {
      const n = neighbors[i];
      state.board.set(hexKey(n.q, n.r), {
        id: 500 + i,
        edges: ['meadow', 'meadow', 'meadow', 'meadow', 'meadow', 'meadow'],
        center: 'meadow',
        rotation: 0,
        quest: null,
        seed: i + 1,
        placedAt: Date.now(),
        isPerfect: false,
      });
    }

    // Make currentTile all-meadow and place at the 6th neighbor (NE: 1, -1)
    const lastSpot = neighbors[5];
    state.currentTile.edges = ['meadow', 'meadow', 'meadow', 'meadow', 'meadow', 'meadow'];
    state.currentTile.rotation = 0;
    state.currentTile.quest = null;

    const beforeTilesLeft = state.tilesLeft;
    const res = game.placeTile(lastSpot.q, lastSpot.r);

    assert.equal(res.ok, true);
    // Touches starter + 2 adjacent ring neighbors = 3 matched edges -> 30 pts + 60 perfect = 90 pts
    assert.equal(res.matchedEdges.length, 3);
    assert.equal(res.newPerfects.length, 1);
    assert.equal(res.newPerfects[0].key, '0,0');
    assert.equal(res.pointsGained, 90);
    assert.equal(res.tilesGained, 1);
    assert.equal(starter.isPerfect, true);
    assert.equal(game.getState().perfects, 1);
    // -1 spent + 1 bonus = unchanged tilesLeft
    assert.equal(game.getState().tilesLeft, beforeTilesLeft);
  });

  it('tracks connected terrain groups via BFS and resolves min & exact quests', () => {
    const game = createGame({ mode: 'classic', storage: null, rngSeed: 9 });
    const state = game.getState();

    // Replace starter with all-forest + a min quest targeting 3
    const starter = state.board.get('0,0');
    starter.edges = ['forest', 'forest', 'forest', 'forest', 'forest', 'forest'];
    starter.quest = {
      id: 'q_test_min',
      terrain: 'forest',
      type: 'min',
      target: 3,
      current: 1,
      status: 'active',
      rewardTiles: 5,
      rewardPoints: 100,
    };

    // Place 2nd forest tile at (1,0) with an exact quest targeting 2
    state.currentTile.edges = ['forest', 'forest', 'forest', 'forest', 'forest', 'forest'];
    state.currentTile.rotation = 0;
    state.currentTile.quest = {
      id: 'q_test_exact',
      terrain: 'forest',
      type: 'exact',
      target: 2,
      current: 0,
      status: 'active',
      rewardTiles: 5,
      rewardPoints: 100,
    };

    const res1 = game.placeTile(1, 0);
    assert.equal(res1.ok, true);
    assert.equal(starter.quest.current, 2);
    assert.equal(starter.quest.status, 'active');
    assert.equal(res1.completedQuests.length, 1);
    assert.equal(res1.completedQuests[0].id, 'q_test_exact');
    assert.equal(res1.tilesGained, 5);
    assert.equal(res1.pointsGained, 10 + 100);

    // Add another exact quest with target 2 on (0,0) -> wait, let's test failing an exact quest!
    const tile2 = state.board.get('1,0');
    tile2.quest = {
      id: 'q_test_fail',
      terrain: 'forest',
      type: 'exact',
      target: 2,
      current: 2,
      status: 'active',
      rewardTiles: 5,
      rewardPoints: 100,
    };

    // Place 3rd forest tile at (2,0) -> group size becomes 3
    const cur = game.getState().currentTile;
    cur.edges = ['forest', 'forest', 'forest', 'forest', 'forest', 'forest'];
    cur.rotation = 0;
    cur.quest = null;

    const res2 = game.placeTile(2, 0);
    assert.equal(res2.ok, true);
    assert.equal(findTerrainGroup(game.getState().board, 0, 0, 'forest').size, 3);
    assert.equal(starter.quest.status, 'completed');
    assert.equal(res2.completedQuests.length, 1);
    assert.equal(res2.completedQuests[0].id, 'q_test_min');
    assert.equal(tile2.quest.status, 'failed');
    assert.equal(res2.failedQuests.length, 1);
    assert.equal(res2.failedQuests[0].id, 'q_test_fail');
  });

  it('always generates playable tiles across 35 consecutive placements', () => {
    const game = createGame({ mode: 'classic', storage: null, rngSeed: 2026 });

    for (let step = 0; step < 35; step++) {
      const s = game.getState();
      if (s.gameOver) break;
      assert.ok(s.currentTile, `step ${step}: currentTile should exist`);
      assert.ok(s.validSpots.length > 0, `step ${step}: must have at least 1 valid spot`);

      const spot = s.validSpots[0];
      let placed = false;
      for (let rot = 0; rot < 6; rot++) {
        if (game.canPlace(spot.q, spot.r).valid) {
          const res = game.placeTile(spot.q, spot.r);
          assert.equal(res.ok, true);
          placed = true;
          break;
        }
        game.rotateCurrent(1);
      }
      assert.equal(placed, true, `step ${step}: should place tile at (${spot.q},${spot.r})`);
    }
  });

  it('handles gameOver in classic mode and resumes when switching to creative mode', () => {
    const game = createGame({ mode: 'classic', storage: null, rngSeed: 33 });
    // Drain tiles until game over
    let guard = 0;
    while (!game.getState().gameOver && guard < 200) {
      guard++;
      const s = game.getState();
      // Remove quests so we reliably reach 0 tiles
      s.currentTile.quest = null;
      const spot = s.validSpots[0];
      for (let rot = 0; rot < 6; rot++) {
        if (game.canPlace(spot.q, spot.r).valid) {
          game.placeTile(spot.q, spot.r);
          break;
        }
        game.rotateCurrent(1);
      }
    }

    assert.equal(game.getState().gameOver, true);
    assert.equal(game.getState().tilesLeft, 0);
    assert.equal(game.getState().currentTile, null);

    // Switch to creative mode to keep building
    const resumed = game.setMode('creative');
    assert.equal(resumed.mode, 'creative');
    assert.equal(resumed.gameOver, false);
    assert.equal(resumed.tilesLeft, Infinity);
    assert.ok(resumed.currentTile);
    assert.ok(resumed.validSpots.length > 0);
  });

  it('saves and loads cleanly with mock storage and safely no-ops without storage', () => {
    // No storage (Node default) should not throw
    const noStorageGame = createGame({ rngSeed: 1 });
    assert.ok(noStorageGame.save());
    assert.equal(noStorageGame.load(), false);

    // With mock localStorage
    const storage = createMockStorage();
    const g1 = createGame({ mode: 'classic', storage, rngSeed: 77 });
    const spot = g1.getState().validSpots.find((v) => v.validNow) || g1.getState().validSpots[0];
    while (!g1.canPlace(spot.q, spot.r).valid) {
      g1.rotateCurrent(1);
    }
    g1.placeTile(spot.q, spot.r);
    g1.save();

    assert.ok(storage.getItem(STORAGE_KEY));

    const g2 = createGame({ mode: 'classic', storage, rngSeed: 88 });
    assert.equal(g2.load(), true);
    assert.equal(g2.getState().board.size, g1.getState().board.size);
    assert.equal(g2.getState().score, g1.getState().score);
    assert.equal(g2.getState().tilesLeft, g1.getState().tilesLeft);
    assert.equal(g2.getState().tilesPlaced, g1.getState().tilesPlaced);
    assert.deepEqual(g2.getState().currentTile, g1.getState().currentTile);

    // Creative mode Infinity round-trip
    g2.setMode('creative');
    g2.save();
    const g3 = createGame({ mode: 'classic', storage, rngSeed: 99 });
    assert.equal(g3.load(), true);
    assert.equal(g3.getState().mode, 'creative');
    assert.equal(g3.getState().tilesLeft, Infinity);
  });
});

describe('game.js Dorfromantik polish features', () => {
  it('calculates openEdges in getConnectedGroup/getGroupKeys and closes Flag missions with scaled rewards', () => {
    const storage = createMockStorage();
    const game = createGame({ mode: 'classic', storage, rngSeed: 55 });
    const state = game.getState();

    // Starter at (0,0) has 1 forest edge facing E (dir 0) and an active Flag
    const starter = state.board.get('0,0');
    starter.edges = ['forest', 'meadow', 'meadow', 'meadow', 'meadow', 'meadow'];
    starter.rotation = 0;
    starter.quest = {
      id: 'q_flag_1',
      terrain: 'forest',
      type: 'flag',
      target: 1,
      current: 1,
      openEdges: 1,
      status: 'active',
      rewardTiles: 5,
      rewardPoints: 100,
    };

    const g0 = game.getGroupKeys(0, 0, 'forest');
    assert.equal(g0.size, 1);
    assert.equal(g0.openEdges, 1);
    assert.ok(g0.keys.has('0,0'));

    // Place 2nd forest tile at (1,0) connecting W (dir 3) and opening E (dir 0)
    const cur1 = game.getState().currentTile;
    cur1.edges = ['forest', 'meadow', 'meadow', 'forest', 'meadow', 'meadow'];
    cur1.rotation = 0;
    cur1.quest = null;

    const res1 = game.placeTile(1, 0);
    assert.equal(res1.ok, true);
    assert.equal(starter.quest.status, 'active');
    assert.equal(starter.quest.current, 2);
    assert.equal(starter.quest.target, 2);
    assert.equal(starter.quest.openEdges, 1);
    assert.equal(starter.quest.rewardPoints, 100);

    // Place 3rd forest tile at (2,0) connecting W (dir 3) with NO other forest edges -> closes group of size 3!
    const cur2 = game.getState().currentTile;
    cur2.edges = ['meadow', 'meadow', 'meadow', 'forest', 'meadow', 'meadow'];
    cur2.rotation = 0;
    cur2.quest = null;

    const tilesBeforeClose = game.getState().tilesLeft;
    const res2 = game.placeTile(2, 0);
    assert.equal(res2.ok, true);

    const gFinal = getConnectedGroup(game.getState().board, 0, 0, 'forest');
    assert.equal(gFinal.size, 3);
    assert.equal(gFinal.openEdges, 0);
    assert.deepEqual([...gFinal.keys].sort(), ['0,0', '1,0', '2,0']);

    assert.equal(starter.quest.status, 'completed');
    assert.equal(starter.quest.openEdges, 0);
    assert.equal(res2.completedFlags.length, 1);
    assert.equal(res2.completedFlags[0].id, 'q_flag_1');
    assert.equal(res2.completedFlags[0].rewardPoints, 150); // 3 * 50
    assert.equal(res2.completedFlags[0].rewardTiles, 5);
    // 10 pts for matched edge + 150 flag reward = 160
    assert.equal(res2.pointsGained, 160);
    assert.equal(res2.tilesGained, 5);
    assert.equal(game.getState().flagsClosed, 1);
    // -1 spent + 5 reward = +4 net
    assert.equal(game.getState().tilesLeft, tilesBeforeClose + 4);
  });

  it('tracks mission-driven World Level milestones and awards +5 bonus tiles on level-up', () => {
    const game = createGame({ mode: 'classic', storage: null, rngSeed: 19 });
    const s0 = game.getState();
    assert.equal(s0.level, 1);
    assert.equal(s0.levelName, 'Hamlet');
    assert.equal(s0.totalMissionsDone, 0);
    assert.equal(s0.levelProgress, 0);
    assert.equal(s0.nextMilestoneMissions, 2);

    // Complete 1st mission (min forest target 2) -> totalMissionsDone = 1, levelProgress = 0.5, still Lv.1
    const board = s0.board;
    const starter = board.get('0,0');
    starter.edges = ['forest', 'meadow', 'meadow', 'meadow', 'meadow', 'meadow'];
    starter.rotation = 0;
    starter.quest = {
      id: 'q_min_lvl1',
      title: 'Woodland Sanctuary',
      terrain: 'forest',
      type: 'min',
      target: 2,
      current: 1,
      status: 'active',
      rewardTiles: 5,
      rewardPoints: 100,
    };

    const cur1 = game.getState().currentTile;
    cur1.edges = ['forest', 'meadow', 'meadow', 'forest', 'meadow', 'meadow'];
    cur1.rotation = 0;
    cur1.quest = null;
    const res1 = game.placeTile(1, 0);
    assert.equal(res1.ok, true);
    assert.equal(res1.levelUps.length, 0);
    const sMid = game.getState();
    assert.equal(sMid.totalMissionsDone, 1);
    assert.equal(sMid.level, 1);
    assert.equal(sMid.levelProgress, 0.5);
    assert.equal(sMid.nextMilestoneMissions, 2);

    // Attach a Flag on (1,0) and close it at (2,0) -> totalMissionsDone = 2 -> Lv.2 Parish (+5 bonus tiles)!
    const tile1 = board.get('1,0');
    tile1.quest = {
      id: 'q_flag_lvl2',
      title: 'Seal the Woods',
      terrain: 'forest',
      type: 'flag',
      target: 2,
      current: 2,
      openEdges: 1,
      status: 'active',
      rewardTiles: 5,
      rewardPoints: 100,
    };

    const cur2 = game.getState().currentTile;
    cur2.edges = ['meadow', 'meadow', 'meadow', 'forest', 'meadow', 'meadow'];
    cur2.rotation = 0;
    cur2.quest = null;

    const beforeTiles = game.getState().tilesLeft;
    const res2 = game.placeTile(2, 0);
    assert.equal(res2.ok, true);
    assert.deepEqual(res2.levelUps, [{ level: 2, name: 'Parish', rewardTiles: 5 }]);
    // 5 from flag + 5 from level-up = 10 tiles gained
    assert.equal(res2.tilesGained, 10);
    assert.equal(game.getState().tilesLeft, beforeTiles - 1 + 10);

    const s1 = game.getState();
    assert.equal(s1.totalMissionsDone, 2);
    assert.equal(s1.questsCompleted, 1);
    assert.equal(s1.flagsClosed, 1);
    assert.equal(s1.level, 2);
    assert.equal(s1.levelName, 'Parish');
    assert.equal(s1.nextMilestoneMissions, 5);
    assert.equal(s1.levelProgress, 0);
  });

  it('paces Classic mode biomes so tiles 1-3 contain only cozy land terrains', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const game = createGame({ mode: 'classic', storage: null, rngSeed: seed });
      const s = game.getState();
      const firstThree = [s.currentTile, ...s.nextTiles];
      assert.equal(firstThree.length, 3);
      for (const tile of firstThree) {
        for (const edge of tile.edges) {
          assert.notEqual(edge, 'river', `seed ${seed}: tile 1-3 should not have river`);
          assert.notEqual(edge, 'rail', `seed ${seed}: tile 1-3 should not have rail`);
        }
      }
    }
  });

  it('persists meta-progression profile, unlocks biome themes, and enforces setTheme lock checks', () => {
    assert.equal(BIOME_THEMES.length, 5);
    assert.deepEqual(
      BIOME_THEMES.map((t) => t.id),
      ['spring', 'autumn', 'winter', 'blossom', 'twilight']
    );

    const storage = createMockStorage();
    const game = createGame({ mode: 'classic', storage, rngSeed: 81 });
    assert.equal(game.getState().activeTheme, 'spring');
    assert.equal(game.setTheme('winter'), false);
    assert.equal(game.setTheme('nonexistent'), false);

    // Close a 6-tile flag -> 310 pts (>= 300 unlocks autumn) AND 1 flag closed (unlocks winter)!
    const board = game.getState().board;
    const starter = board.get('0,0');
    starter.edges = ['forest', 'meadow', 'meadow', 'meadow', 'meadow', 'meadow'];
    starter.quest = {
      id: 'q_flag_unlock',
      terrain: 'forest',
      type: 'flag',
      target: 5,
      current: 5,
      openEdges: 1,
      status: 'active',
      rewardTiles: 5,
      rewardPoints: 250,
    };
    for (let q = 1; q <= 4; q++) {
      board.set(hexKey(q, 0), {
        id: 300 + q,
        edges: ['forest', 'meadow', 'meadow', 'forest', 'meadow', 'meadow'],
        center: 'meadow',
        rotation: 0,
        quest: null,
        seed: q,
        placedAt: Date.now(),
        isPerfect: false,
      });
    }

    const cur = game.getState().currentTile;
    cur.edges = ['meadow', 'meadow', 'meadow', 'forest', 'meadow', 'meadow'];
    cur.rotation = 0;
    cur.quest = null;

    const res = game.placeTile(5, 0);
    assert.equal(res.ok, true);
    const unlockedIds = res.newlyUnlockedThemes.map((t) => t.id).sort();
    assert.deepEqual(unlockedIds, ['autumn', 'winter']);

    assert.equal(game.setTheme('winter'), true);
    assert.equal(game.getState().activeTheme, 'winter');
    assert.ok(storage.getItem(PROFILE_STORAGE_KEY));

    // Fresh game instance with same storage restores unlocked themes & activeTheme
    const game2 = createGame({ mode: 'classic', storage, rngSeed: 82 });
    const prof2 = game2.getProfile();
    assert.equal(prof2.activeTheme, 'winter');
    assert.ok(prof2.unlockedThemes.includes('autumn'));
    assert.ok(prof2.unlockedThemes.includes('winter'));
    assert.equal(prof2.totalFlagsClosed, 1);
    assert.ok(prof2.bestScore >= 310);
  });

  it('computes estimatedPoints and willCompletePerfect in canPlace()', () => {
    const game = createGame({ mode: 'classic', storage: null, rngSeed: 44 });
    const board = game.getState().board;

    // Make starter (0,0) all-meadow and surround 5 of 6 neighbors
    const starter = board.get('0,0');
    starter.edges = ['meadow', 'meadow', 'meadow', 'meadow', 'meadow', 'meadow'];
    const neighbors = hexNeighbors(0, 0);
    for (let i = 0; i < 5; i++) {
      board.set(hexKey(neighbors[i].q, neighbors[i].r), {
        id: 600 + i,
        edges: ['meadow', 'meadow', 'meadow', 'meadow', 'meadow', 'meadow'],
        center: 'meadow',
        rotation: 0,
        quest: null,
        seed: i + 1,
        placedAt: Date.now(),
        isPerfect: false,
      });
    }

    const probe = {
      id: 999,
      edges: ['meadow', 'meadow', 'meadow', 'meadow', 'meadow', 'meadow'],
      center: 'meadow',
      rotation: 0,
      quest: null,
      seed: 1,
      placedAt: null,
      isPerfect: false,
    };

    // Placing at 6th neighbor touches 3 meadow edges (30 pts) + completes Perfect on (0,0) (+60 pts) = 90 pts
    const checkPerfect = game.canPlace(neighbors[5].q, neighbors[5].r, probe);
    assert.equal(checkPerfect.valid, true);
    assert.equal(checkPerfect.willCompletePerfect, true);
    assert.equal(checkPerfect.estimatedPoints, 90);

    // Occupied spot returns 0 / false
    const checkInvalid = game.canPlace(0, 0, probe);
    assert.equal(checkInvalid.valid, false);
    assert.equal(checkInvalid.willCompletePerfect, false);
    assert.equal(checkInvalid.estimatedPoints, 0);
  });

  it('defaults autoPlace to false, toggles via setAutoPlace(), and persists across reload', () => {
    const storage = createMockStorage();
    const game = createGame({ mode: 'classic', storage, rngSeed: 123 });

    assert.equal(game.getState().autoPlace, false);
    assert.equal(game.getProfile().autoPlace, false);
    assert.equal('canUndo' in game.getState(), false);
    assert.equal(game.undo, undefined);
    assert.equal(game.canUndo, undefined);

    assert.equal(game.setAutoPlace(true), true);
    assert.equal(game.getState().autoPlace, true);
    assert.equal(game.getProfile().autoPlace, true);

    // Reload into a fresh instance using the same storage
    const reloaded = createGame({ mode: 'classic', storage, rngSeed: 124 });
    assert.equal(reloaded.getState().autoPlace, true);
    assert.equal(reloaded.getProfile().autoPlace, true);

    // Toggle back to false and verify persistence
    assert.equal(reloaded.setAutoPlace(false), false);
    assert.equal(reloaded.getState().autoPlace, false);

    const reloadedOff = createGame({ mode: 'classic', storage, rngSeed: 125 });
    assert.equal(reloadedOff.getState().autoPlace, false);
    assert.equal(reloadedOff.getProfile().autoPlace, false);

    // Legacy saved profile without autoPlace defaults to false
    storage.setItem(
      PROFILE_STORAGE_KEY,
      JSON.stringify({
        bestScore: 100,
        unlockedThemes: ['spring'],
        activeTheme: 'spring',
      })
    );
    const legacy = createGame({ mode: 'classic', storage, rngSeed: 126 });
    assert.equal(legacy.getState().autoPlace, false);
    assert.equal(legacy.getProfile().autoPlace, false);
  });
});

describe('game.js replayability & progression features', () => {
  it('exports GAME_MODES (5), LANDMARKS (6), and CHALLENGES (12) metadata', () => {
    assert.equal(GAME_MODES.length, 5);
    assert.deepEqual(
      GAME_MODES.map((m) => m.id),
      ['classic', 'daily', 'quick', 'hardcore', 'creative']
    );
    for (const m of GAME_MODES) {
      assert.equal(typeof m.name, 'string');
      assert.equal(typeof m.badge, 'string');
      assert.equal(typeof m.desc, 'string');
    }

    assert.equal(LANDMARK_LIST.length, 6);
    assert.deepEqual(Object.keys(LANDMARKS).sort(), [
      'ancient_oak',
      'castle',
      'station',
      'tower',
      'watermill',
      'windmill',
    ]);
    assert.equal(LANDMARKS.ancient_oak.missionWeight, 2);
    assert.equal(LANDMARKS.castle.missionWeight, 2);

    assert.equal(CHALLENGES.length, 12);
    assert.match(getTodayDateKey(new Date(2026, 11, 25)), /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(getTodayDateKey(new Date(2026, 11, 25)), '2026-12-25');
    assert.equal(dateKeyToSeed('2026-12-25'), dateKeyToSeed('2026-12-25'));
    assert.notEqual(dateKeyToSeed('2026-12-25'), dateKeyToSeed('2026-12-26'));
  });

  it('deals identical starter, tiles, and missions in Daily Seed on the same date and tracks dailyBestByDate & dailyStreak', () => {
    const g1 = createGame({ mode: 'daily', dailyDate: '2026-12-25', storage: null });
    const g2 = createGame({ mode: 'daily', dailyDate: '2026-12-25', storage: null });
    const gOther = createGame({ mode: 'daily', dailyDate: '2026-12-26', storage: null });

    assert.equal(g1.getState().dailyDate, '2026-12-25');
    assert.equal(g1.getState().tilesLeft, 40);

    // Starter tile edges & seed match identically
    assert.deepEqual(g1.getState().board.get('0,0').edges, g2.getState().board.get('0,0').edges);
    assert.equal(g1.getState().board.get('0,0').seed, g2.getState().board.get('0,0').seed);

    // Play 8 identical moves on both games and assert identical currentTile, nextTiles, and quests
    const seq1 = [];
    const seq2 = [];
    for (let step = 0; step < 8; step++) {
      const s1 = g1.getState();
      const s2 = g2.getState();
      assert.deepEqual(s1.currentTile.edges, s2.currentTile.edges);
      assert.equal(s1.currentTile.seed, s2.currentTile.seed);
      assert.deepEqual(s1.currentTile.quest, s2.currentTile.quest);
      seq1.push(s1.currentTile.seed);
      seq2.push(s2.currentTile.seed);

      const spot = s1.validSpots[0];
      for (let rot = 0; rot < 6; rot++) {
        if (g1.canPlace(spot.q, spot.r).valid) break;
        g1.rotateCurrent(1);
        g2.rotateCurrent(1);
      }
      g1.placeTile(spot.q, spot.r);
      g2.placeTile(spot.q, spot.r);
    }
    assert.deepEqual(seq1, seq2);

    // Different date produces a different deck
    assert.notEqual(g1.getState().board.get('0,0').seed, gOther.getState().board.get('0,0').seed);

    // Daily best & consecutive day streak tracking
    const storage = createMockStorage();
    const day1 = createGame({ mode: 'daily', dailyDate: '2026-12-25', storage });
    const spot1 = day1.getState().validSpots[0];
    while (!day1.canPlace(spot1.q, spot1.r).valid) day1.rotateCurrent(1);
    const r1 = day1.placeTile(spot1.q, spot1.r);
    assert.equal(r1.ok, true);
    assert.equal(day1.getProfile().dailyStreak, 1);
    assert.equal(day1.getProfile().dailyBestByDate['2026-12-25'], day1.getState().score);

    // Next day increments dailyStreak to 2
    const day2 = createGame({ mode: 'daily', dailyDate: '2026-12-26', storage });
    const spot2 = day2.getState().validSpots[0];
    while (!day2.canPlace(spot2.q, spot2.r).valid) day2.rotateCurrent(1);
    day2.placeTile(spot2.q, spot2.r);
    assert.equal(day2.getProfile().dailyStreak, 2);
  });

  it('supports Quick mode (25 tiles, faster 1-mission milestone) and Hardcore mode (30 tiles, 1.25x score, tile-1 rivers/rails)', () => {
    const quick = createGame({ mode: 'quick', storage: null, rngSeed: 15 });
    const qs = quick.getState();
    assert.equal(qs.mode, 'quick');
    assert.equal(qs.tilesLeft, 25);
    assert.equal(qs.nextMilestoneMissions, 1);
    assert.equal(qs.scoreMultiplier, 1);

    // Hardcore mode: 30 tiles, 1.25x multiplier, rivers/rails can appear from tile 1
    const storage = createMockStorage();
    const hc = createGame({ mode: 'hardcore', storage, rngSeed: 10 });
    const hs = hc.getState();
    assert.equal(hs.mode, 'hardcore');
    assert.equal(hs.tilesLeft, 30);
    assert.equal(hs.scoreMultiplier, 1.25);

    // Check that across several seeds, hardcore spawns rivers or rails within tiles 1-3
    let sawRiverOrRailEarly = false;
    for (let seed = 1; seed <= 30; seed++) {
      const probeGame = createGame({ mode: 'hardcore', storage: null, rngSeed: seed });
      const ps = probeGame.getState();
      const firstThree = [ps.currentTile, ...ps.nextTiles];
      if (firstThree.some((t) => t.edges.includes('river') || t.edges.includes('rail'))) {
        sawRiverOrRailEarly = true;
        break;
      }
    }
    assert.equal(sawRiverOrRailEarly, true);

    // Verify 1.25x score multiplier on placement (2 matched edges = 20 * 1.25 = 25)
    const board = hc.getState().board;
    const starter = board.get('0,0');
    starter.edges = ['meadow', 'meadow', 'meadow', 'meadow', 'meadow', 'meadow'];
    board.set(hexKey(1, 0), {
      id: 901,
      edges: ['meadow', 'meadow', 'meadow', 'meadow', 'meadow', 'meadow'],
      center: 'meadow',
      rotation: 0,
      quest: null,
      landmark: null,
      seed: 1,
      placedAt: Date.now(),
      isPerfect: false,
    });
    const cur = hc.getState().currentTile;
    cur.edges = ['meadow', 'meadow', 'meadow', 'meadow', 'meadow', 'meadow'];
    cur.rotation = 0;
    cur.quest = null;
    cur.landmark = null;

    // Place at (0, 1) which touches (0,0) and (1,0) -> 2 matched edges
    const res = hc.placeTile(0, 1);
    assert.equal(res.ok, true);
    assert.equal(res.matchedEdges.length, 2);
    assert.equal(res.pointsGained, 25); // 20 * 1.25
    assert.equal(res.isNewBest, true);
    assert.equal(hc.getProfile().bestScores.hardcore, 25);
  });

  it('tracks Harmony Streak combo, scales streakBonus up to 6x cap, and resets on <2 matches', () => {
    const game = createGame({ mode: 'classic', storage: null, rngSeed: 77 });
    const board = game.getState().board;
    const starter = board.get('0,0');
    starter.edges = ['meadow', 'meadow', 'meadow', 'meadow', 'meadow', 'meadow'];

    // Seed a ring base so we can repeatedly place 2-edge-matching tiles
    const seedTile = (q, r, id) => {
      board.set(hexKey(q, r), {
        id,
        edges: ['meadow', 'meadow', 'meadow', 'meadow', 'meadow', 'meadow'],
        center: 'meadow',
        rotation: 0,
        quest: null,
        landmark: null,
        seed: id,
        placedAt: Date.now(),
        isPerfect: false,
      });
    };
    seedTile(1, 0, 801);

    const placeMeadowAt = (q, r) => {
      const cur = game.getState().currentTile;
      cur.edges = ['meadow', 'meadow', 'meadow', 'meadow', 'meadow', 'meadow'];
      cur.rotation = 0;
      cur.quest = null;
      cur.landmark = null;
      return game.placeTile(q, r);
    };

    // 1st harmonic placement at (0,1) touches (0,0) & (1,0) -> 2 matches -> streak = 1, streakBonus = 0
    const r1 = placeMeadowAt(0, 1);
    assert.equal(r1.streak, 1);
    assert.equal(r1.streakBonus, 0);
    assert.equal(r1.pointsGained, 20);

    // 2nd harmonic placement at (-1,1) touches (0,0) & (0,1) -> 2 matches -> streak = 2, streakBonus = 10
    const r2 = placeMeadowAt(-1, 1);
    assert.equal(r2.streak, 2);
    assert.equal(r2.streakBonus, 10);
    assert.equal(r2.pointsGained, 20 + 10);

    // 3rd harmonic placement at (-1,0) touches (0,0) & (-1,1) -> 2 matches -> streak = 3, streakBonus = 15
    const r3 = placeMeadowAt(-1, 0);
    assert.equal(r3.streak, 3);
    assert.equal(r3.streakBonus, 15);
    assert.equal(r3.pointsGained, 20 + 15);

    // 4th harmonic placement at (0,-1) touches (0,0) & (-1,0) -> 2 matches -> streak = 4, streakBonus = 20
    // Also unlocks combo_crafter challenge -> Lookout Tower landmark!
    const r4 = placeMeadowAt(0, -1);
    assert.equal(r4.streak, 4);
    assert.equal(r4.streakBonus, 20);
    assert.equal(game.getState().maxStreak, 4);
    assert.equal(game.getProfile().maxStreakEver, 4);
    assert.ok(r4.newlyUnlockedChallenges.some((c) => c.id === 'combo_crafter'));
    assert.ok(r4.newlyUnlockedLandmarks.some((l) => l.id === 'tower'));

    // Non-harmonic placement (only 1 matched edge at (2,0) touching only (1,0)) resets streak to 0
    const rBreak = placeMeadowAt(2, 0);
    assert.equal(rBreak.matchedEdges.length, 1);
    assert.equal(rBreak.streak, 0);
    assert.equal(rBreak.streakBonus, 0);
    assert.equal(game.getState().maxStreak, 4);
  });

  it('spawns unlocked Landmarks, awards landmarkBonus, and applies 2x mission weight for ancient_oak and castle', () => {
    const storage = createMockStorage();
    // Pre-populate profile with unlocked landmarks
    storage.setItem(
      PROFILE_STORAGE_KEY,
      JSON.stringify({
        unlockedLandmarks: ['windmill', 'ancient_oak', 'castle', 'tower'],
        unlockedThemes: ['spring'],
        activeTheme: 'spring',
      })
    );

    // Verify unlocked landmarks spawn across generated tiles
    let spawnedCount = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const g = createGame({ mode: 'classic', storage, rngSeed: seed });
      const s = g.getState();
      const tiles = [s.currentTile, ...s.nextTiles];
      for (const t of tiles) {
        if (t.landmark) {
          spawnedCount += 1;
          assert.ok(LANDMARKS[t.landmark]);
        }
      }
    }
    assert.ok(spawnedCount > 0, 'expected unlocked landmarks to spawn across 120 generated tiles');

    // Verify ancient_oak counts as 2 Forest tiles and awards +20 landmarkBonus
    const game = createGame({ mode: 'classic', storage, rngSeed: 55 });
    const board = game.getState().board;
    const starter = board.get('0,0');
    starter.edges = ['forest', 'forest', 'forest', 'forest', 'forest', 'forest'];
    starter.quest = {
      id: 'q_oak_test',
      terrain: 'forest',
      type: 'min',
      target: 3,
      current: 1,
      status: 'active',
      rewardTiles: 5,
      rewardPoints: 100,
    };

    const cur = game.getState().currentTile;
    cur.edges = ['forest', 'forest', 'forest', 'forest', 'forest', 'forest'];
    cur.rotation = 0;
    cur.quest = null;
    cur.landmark = 'ancient_oak';

    // Placing ancient_oak next to 1 forest starter -> 2 physical tiles, weighted size = 1 + 2 = 3 -> completes min-3 quest!
    const res = game.placeTile(1, 0);
    assert.equal(res.ok, true);
    assert.equal(res.landmarkBonus, 20);
    assert.equal(res.completedQuests.length, 1);
    assert.equal(res.completedQuests[0].id, 'q_oak_test');
    assert.equal(res.pointsGained, 10 + 100 + 20);

    const group = getConnectedGroup(game.getState().board, 0, 0, 'forest');
    assert.equal(group.keys.size, 2);
    assert.equal(group.size, 3);

    // Verify castle counts as 2 Village tiles in getConnectedGroup
    board.set(hexKey(0, 1), {
      id: 777,
      edges: ['village', 'village', 'village', 'village', 'village', 'village'],
      center: 'village',
      rotation: 0,
      quest: null,
      landmark: 'castle',
      seed: 777,
      placedAt: Date.now(),
      isPerfect: false,
    });
    const vGroup = getConnectedGroup(board, 0, 1, 'village');
    assert.equal(vGroup.keys.size, 1);
    assert.equal(vGroup.size, 2);
  });

  it('evaluates Challenges via getChallengeProgress(), tracks runUnlocks, and preserves backwards-compatible load()', () => {
    const storage = createMockStorage();
    // Seed a legacy v1 profile (without bestScores, unlockedChallenges, unlockedLandmarks, etc.)
    storage.setItem(
      PROFILE_STORAGE_KEY,
      JSON.stringify({
        bestScore: 450,
        totalGames: 2,
        totalTilesPlaced: 24,
        totalMissions: 0,
        totalFlagsClosed: 0,
        totalPerfects: 0,
        unlockedThemes: ['spring', 'autumn'],
        activeTheme: 'autumn',
      })
    );

    const game = createGame({ mode: 'classic', storage, rngSeed: 91 });
    const prof0 = game.getProfile();
    assert.equal(prof0.bestScores.classic, 450);
    assert.deepEqual(prof0.unlockedLandmarks, []);

    const progressBefore = game.getChallengeProgress();
    assert.equal(progressBefore.length, 12);
    const firstStepsBefore = progressBefore.find((c) => c.id === 'first_steps');
    assert.equal(firstStepsBefore.current, 24);
    assert.equal(firstStepsBefore.completed, false);
    assert.ok(firstStepsBefore.pct > 0.9 && firstStepsBefore.pct < 1);

    // Place 1 tile -> totalTilesPlaced hits 25 -> unlocks first_steps & windmill landmark!
    const spot = game.getState().validSpots.find((v) => v.validNow) || game.getState().validSpots[0];
    while (!game.canPlace(spot.q, spot.r).valid) game.rotateCurrent(1);
    const res = game.placeTile(spot.q, spot.r);
    assert.equal(res.ok, true);
    assert.ok(res.newlyUnlockedChallenges.some((c) => c.id === 'first_steps'));
    assert.ok(res.newlyUnlockedLandmarks.some((l) => l.id === 'windmill'));
    assert.ok(game.getState().runUnlocks.landmarks.some((l) => l.id === 'windmill'));

    const firstStepsAfter = game.getChallengeProgress().find((c) => c.id === 'first_steps');
    assert.equal(firstStepsAfter.completed, true);
    assert.equal(firstStepsAfter.pct, 1);

    // Verify backwards-compatible load of a legacy v1 save payload lacking streak/largestGroups/runUnlocks
    const legacySave = {
      version: 1,
      mode: 'classic',
      board: Array.from(game.getState().board.entries()),
      currentTile: game.getState().currentTile,
      nextTiles: game.getState().nextTiles,
      tilesLeft: 39,
      score: 120,
      bestScore: 450,
      tilesPlaced: 1,
      questsCompleted: 0,
      flagsClosed: 0,
      perfects: 0,
      gameOver: false,
      nextTileId: 10,
      nextQuestId: 2,
      tilesSinceLastQuest: 1,
    };
    storage.setItem(STORAGE_KEY, JSON.stringify(legacySave));

    const loaded = createGame({ mode: 'classic', storage, rngSeed: 92 });
    assert.equal(loaded.load(), true);
    assert.equal(loaded.getState().score, 120);
    assert.equal(loaded.getState().streak, 0);
    assert.equal(loaded.getState().maxStreak, 0);
    assert.equal(loaded.getState().mode, 'classic');
  });

  it('tracks Rule Discovery Tips (showTips, hasSeenTip, markTipSeen, setShowTips, resetTips) with persistence', () => {
    const storage = createMockStorage();
    const game = createGame({ mode: 'classic', storage, rngSeed: 150 });

    // Defaults
    assert.equal(game.getState().showTips, true);
    assert.equal(game.getProfile().showTips, true);
    assert.deepEqual(game.getProfile().seenTips, []);
    assert.equal(game.hasSeenTip('tip_mission'), false);
    assert.equal(game.hasSeenTip('tip_flag'), false);

    // markTipSeen adds without duplicates and persists
    assert.equal(game.markTipSeen('tip_mission'), true);
    assert.equal(game.markTipSeen('tip_river'), true);
    assert.equal(game.markTipSeen('tip_mission'), true);
    assert.equal(game.hasSeenTip('tip_mission'), true);
    assert.equal(game.hasSeenTip('tip_river'), true);
    assert.equal(game.hasSeenTip('tip_rail'), false);
    assert.deepEqual(game.getProfile().seenTips, ['tip_mission', 'tip_river']);

    // setShowTips(false) updates state, profile, and persists
    assert.equal(game.setShowTips(false), false);
    assert.equal(game.getState().showTips, false);
    assert.equal(game.getProfile().showTips, false);

    // Reload into a fresh instance using the same storage
    const reloaded = createGame({ mode: 'classic', storage, rngSeed: 151 });
    assert.equal(reloaded.getState().showTips, false);
    assert.equal(reloaded.getProfile().showTips, false);
    assert.equal(reloaded.hasSeenTip('tip_mission'), true);
    assert.equal(reloaded.hasSeenTip('tip_river'), true);
    assert.equal(reloaded.hasSeenTip('tip_streak'), false);
    assert.deepEqual(reloaded.getProfile().seenTips, ['tip_mission', 'tip_river']);

    // resetTips() clears seenTips, restores showTips = true, and persists
    reloaded.resetTips();
    assert.equal(reloaded.getState().showTips, true);
    assert.equal(reloaded.getProfile().showTips, true);
    assert.deepEqual(reloaded.getProfile().seenTips, []);
    assert.equal(reloaded.hasSeenTip('tip_mission'), false);

    const afterReset = createGame({ mode: 'classic', storage, rngSeed: 152 });
    assert.equal(afterReset.getState().showTips, true);
    assert.deepEqual(afterReset.getProfile().seenTips, []);
    assert.equal(afterReset.hasSeenTip('tip_mission'), false);

    // Backwards-compatible legacy saved profile without showTips/seenTips defaults to showTips: true, seenTips: []
    storage.setItem(
      PROFILE_STORAGE_KEY,
      JSON.stringify({
        bestScore: 200,
        unlockedThemes: ['spring'],
        activeTheme: 'spring',
      })
    );
    const legacy = createGame({ mode: 'classic', storage, rngSeed: 153 });
    assert.equal(legacy.getState().showTips, true);
    assert.equal(legacy.getProfile().showTips, true);
    assert.deepEqual(legacy.getProfile().seenTips, []);
    assert.equal(legacy.hasSeenTip('tip_perfect'), false);
  });

  it('guarantees a welcoming starter mission on tile 2 with flavorful titles and +6 tile exact rewards', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const game = createGame({ mode: 'classic', storage: null, rngSeed: seed });
      const s = game.getState();
      // Tile 2 is nextTiles[0]
      const tile2 = s.nextTiles[0];
      assert.ok(tile2.quest, `seed ${seed}: tile 2 should always carry a starter mission`);
      assert.equal(typeof tile2.quest.title, 'string');
      assert.ok(tile2.quest.title.length > 0, `seed ${seed}: mission should have a cozy title`);
    }

    // Play a run and verify exact missions award 6 tiles and every spawned mission has a title
    let sawExact = false;
    let sawNeighbor = false;
    let sawSurround = false;
    for (let seed = 1; seed <= 12; seed++) {
      const game = createGame({ mode: 'classic', storage: null, rngSeed: seed });
      for (let step = 0; step < 25; step++) {
        const s = game.getState();
        if (s.gameOver) break;
        const allTiles = [s.currentTile, ...s.nextTiles].filter(Boolean);
        for (const t of allTiles) {
          if (t.quest) {
            assert.equal(typeof t.quest.title, 'string');
            assert.ok(t.quest.title.length > 0);
            if (t.quest.type === 'exact') {
              assert.equal(t.quest.rewardTiles, 6);
              sawExact = true;
            }
            if (t.quest.type === 'neighbor') {
              assert.equal(t.quest.rewardTiles, 4);
              assert.ok(t.quest.partnerTerrain);
              sawNeighbor = true;
            }
            if (t.quest.type === 'surround') {
              assert.equal(typeof t.quest.title, 'string');
              assert.ok(t.quest.title.length > 0);
              assert.equal(t.quest.target, 6);
              assert.equal(t.quest.rewardTiles, 5);
              assert.equal(t.quest.rewardPoints, 120);
              sawSurround = true;
            }
          }
        }
        const spot = s.validSpots[0];
        for (let rot = 0; rot < 6; rot++) {
          if (game.canPlace(spot.q, spot.r).valid) {
            game.placeTile(spot.q, spot.r);
            break;
          }
          game.rotateCurrent(1);
        }
      }
    }
    assert.equal(sawExact, true, 'expected exact missions to spawn');
    assert.equal(sawNeighbor, true, 'expected neighbor (Harmony Pair) missions to spawn');
    assert.equal(sawSurround, true, 'expected surround (Crown Ring) missions to spawn');
  });

  it('evaluates neighbor (Harmony Pair) missions by counting distinct bordering partner tiles', () => {
    const game = createGame({ mode: 'classic', storage: null, rngSeed: 201 });
    const board = game.getState().board;

    // Starter at (0,0) is village with a Farmstead Hamlet mission: need 2 bordering field tiles
    const starter = board.get('0,0');
    starter.edges = ['village', 'village', 'village', 'village', 'village', 'village'];
    starter.center = 'village';
    starter.rotation = 0;
    starter.quest = {
      id: 'q_harmony_1',
      title: 'Farmstead Hamlet',
      terrain: 'village',
      partnerTerrain: 'field',
      type: 'neighbor',
      target: 2,
      current: 0,
      status: 'active',
      rewardTiles: 4,
      rewardPoints: 100,
    };

    // Place a village tile at (1,0) to extend the village group (not a field tile -> current stays 0)
    const cur1 = game.getState().currentTile;
    cur1.edges = ['village', 'village', 'village', 'village', 'village', 'village'];
    cur1.center = 'village';
    cur1.rotation = 0;
    cur1.quest = null;
    cur1.landmark = null;
    const r1 = game.placeTile(1, 0);
    assert.equal(r1.ok, true);
    assert.equal(starter.quest.current, 0);
    assert.equal(starter.quest.status, 'active');

    // Place 1st field tile at (0,1) bordering BOTH (0,0) and (1,0) -> must count as 1 DISTINCT tile!
    const cur2 = game.getState().currentTile;
    cur2.edges = ['field', 'field', 'field', 'field', 'field', 'field'];
    cur2.center = 'field';
    cur2.rotation = 0;
    cur2.quest = null;
    cur2.landmark = null;
    const r2 = game.placeTile(0, 1);
    assert.equal(r2.ok, true);
    assert.equal(starter.quest.current, 1);
    assert.equal(starter.quest.status, 'active');

    // Place 2nd field tile at (2,0) bordering the extended village group at (1,0) -> current = 2 -> completed!
    const cur3 = game.getState().currentTile;
    cur3.edges = ['field', 'meadow', 'meadow', 'field', 'meadow', 'meadow'];
    cur3.center = 'meadow';
    cur3.rotation = 0;
    cur3.quest = null;
    cur3.landmark = null;
    const r3 = game.placeTile(2, 0);
    assert.equal(r3.ok, true);
    assert.equal(starter.quest.current, 2);
    assert.equal(starter.quest.status, 'completed');
    assert.equal(r3.completedQuests.length, 1);
    assert.equal(r3.completedQuests[0].id, 'q_harmony_1');
    assert.equal(r3.tilesGained, 4);
    assert.equal(r3.pointsGained, 100);
    assert.equal(game.getState().totalMissionsDone, 1);
  });

  it('evaluates surround (Crown Ring) missions when all 6 hex neighbors are filled', () => {
    const game = createGame({ mode: 'quick', storage: null, rngSeed: 202 });
    const board = game.getState().board;

    const starter = board.get('0,0');
    starter.edges = ['meadow', 'meadow', 'meadow', 'meadow', 'meadow', 'meadow'];
    starter.center = 'meadow';
    starter.rotation = 0;
    starter.quest = {
      id: 'q_crown_1',
      title: 'Crown Ring',
      terrain: 'meadow',
      type: 'surround',
      target: 6,
      current: 0,
      status: 'active',
      rewardTiles: 5,
      rewardPoints: 120,
    };

    const neighbors = hexNeighbors(0, 0);
    // Fill 5 of 6 neighbors with forest tiles (non-matching edges, proving surround only requires filled hexes)
    for (let i = 0; i < 5; i++) {
      const cur = game.getState().currentTile;
      cur.edges = ['forest', 'forest', 'forest', 'forest', 'forest', 'forest'];
      cur.center = 'forest';
      cur.rotation = 0;
      cur.quest = null;
      cur.landmark = null;
      const res = game.placeTile(neighbors[i].q, neighbors[i].r);
      assert.equal(res.ok, true);
      assert.equal(starter.quest.current, i + 1);
      assert.equal(starter.quest.status, 'active');
    }

    // Fill 6th neighbor -> Crown Ring completes (+5 tiles, +120 pts) AND Quick mode hits 1 mission -> Lv.2 Parish (+5 tiles)!
    const curLast = game.getState().currentTile;
    curLast.edges = ['forest', 'forest', 'forest', 'forest', 'forest', 'forest'];
    curLast.center = 'forest';
    curLast.rotation = 0;
    curLast.quest = null;
    curLast.landmark = null;
    const resLast = game.placeTile(neighbors[5].q, neighbors[5].r);
    assert.equal(resLast.ok, true);
    assert.equal(starter.quest.current, 6);
    assert.equal(starter.quest.status, 'completed');
    assert.equal(resLast.completedQuests.length, 1);
    assert.equal(resLast.completedQuests[0].id, 'q_crown_1');
    assert.equal(resLast.levelUps.length, 1);
    assert.equal(resLast.levelUps[0].level, 2);
    assert.equal(resLast.tilesGained, 5 + 5); // 5 from Crown Ring + 5 from Lv.2 level-up
    assert.equal(game.getState().level, 2);
    assert.equal(game.getState().totalMissionsDone, 1);
    assert.equal(game.getState().nextMilestoneMissions, 3);
  });

  it('telegraphs willCloseFlag, willCompleteMission, willFailExact, and willCompletePerfectCount in canPlace() without mutating board state', () => {
    const game = createGame({ mode: 'classic', storage: null, rngSeed: 301 });
    const board = game.getState().board;

    // 1. Flag closing telegraphing
    const starter = board.get('0,0');
    starter.edges = ['forest', 'meadow', 'meadow', 'meadow', 'meadow', 'meadow'];
    starter.rotation = 0;
    starter.quest = {
      id: 'q_tel_flag',
      title: 'Seal the Woods',
      terrain: 'forest',
      type: 'flag',
      target: 1,
      current: 1,
      openEdges: 1,
      status: 'active',
      rewardTiles: 5,
      rewardPoints: 100,
    };

    const closeFlagProbe = {
      id: 9001,
      edges: ['meadow', 'meadow', 'meadow', 'forest', 'meadow', 'meadow'],
      center: 'meadow',
      rotation: 0,
      quest: null,
      landmark: null,
      seed: 1,
      placedAt: null,
      isPerfect: false,
    };

    const boardSizeBefore = board.size;
    const flagCheck = game.canPlace(1, 0, closeFlagProbe);
    assert.equal(flagCheck.valid, true);
    assert.equal(flagCheck.willCloseFlag, true);
    assert.equal(flagCheck.willCompleteMission, false);
    assert.equal(flagCheck.willFailExact, false);
    assert.equal(flagCheck.willCompletePerfectCount, 0);
    // Ensure ZERO mutation to live board or quest
    assert.equal(board.size, boardSizeBefore);
    assert.equal(board.has('1,0'), false);
    assert.equal(starter.quest.status, 'active');
    assert.equal(starter.quest.openEdges, 1);

    // 2. Exact mission completion vs overshoot telegraphing
    starter.quest = {
      id: 'q_tel_exact',
      title: 'Pocket Grove',
      terrain: 'forest',
      type: 'exact',
      target: 2,
      current: 1,
      status: 'active',
      rewardTiles: 6,
      rewardPoints: 100,
    };

    const exactHitCheck = game.canPlace(1, 0, closeFlagProbe);
    assert.equal(exactHitCheck.valid, true);
    assert.equal(exactHitCheck.willCloseFlag, false);
    assert.equal(exactHitCheck.willCompleteMission, true);
    assert.equal(exactHitCheck.willFailExact, false);
    assert.equal(starter.quest.status, 'active');
    assert.equal(starter.quest.current, 1);

    // Overshoot exact=2 with ancient_oak (missionWeight 2 -> total 1 + 2 = 3 > 2)
    const overshootProbe = {
      ...closeFlagProbe,
      landmark: 'ancient_oak',
    };
    const exactFailCheck = game.canPlace(1, 0, overshootProbe);
    assert.equal(exactFailCheck.valid, true);
    assert.equal(exactFailCheck.willCompleteMission, false);
    assert.equal(exactFailCheck.willFailExact, true);
    assert.equal(starter.quest.status, 'active');

    // 3. Neighbor (Harmony Pair) mission telegraphing
    starter.edges = ['village', 'village', 'village', 'village', 'village', 'village'];
    starter.center = 'village';
    starter.quest = {
      id: 'q_tel_neighbor',
      title: 'Market & Harvest',
      terrain: 'village',
      partnerTerrain: 'field',
      type: 'neighbor',
      target: 1,
      current: 0,
      status: 'active',
      rewardTiles: 4,
      rewardPoints: 100,
    };
    const fieldProbe = {
      ...closeFlagProbe,
      edges: ['field', 'field', 'field', 'field', 'field', 'field'],
      center: 'field',
    };
    const neighborCheck = game.canPlace(1, 0, fieldProbe);
    assert.equal(neighborCheck.valid, true);
    assert.equal(neighborCheck.willCompleteMission, true);
    assert.equal(starter.quest.status, 'active');
    assert.equal(starter.quest.current, 0);

    // 4. Invalid / occupied spot returns false / 0 for all telegraphing fields
    const occCheck = game.canPlace(0, 0, fieldProbe);
    assert.equal(occCheck.valid, false);
    assert.equal(occCheck.willCloseFlag, false);
    assert.equal(occCheck.willCompleteMission, false);
    assert.equal(occCheck.willFailExact, false);
    assert.equal(occCheck.willCompletePerfectCount, 0);
  });

  it('awards Double Perfect bonus (+2 extra tiles, +50 pts, isDoublePerfect: true) when 1 placement completes 2 Perfects', () => {
    const storage = createMockStorage();
    const game = createGame({ mode: 'classic', storage, rngSeed: 302 });
    const board = game.getState().board;

    const makeMeadowTile = (id) => ({
      id,
      edges: ['meadow', 'meadow', 'meadow', 'meadow', 'meadow', 'meadow'],
      center: 'meadow',
      rotation: 0,
      quest: null,
      landmark: null,
      seed: id,
      placedAt: Date.now(),
      isPerfect: false,
    });

    // Place two adjacent centers (0,0) and (1,0) that share empty neighbor (0,1)
    // Surround all OTHER neighbors of (0,0) and (1,0) so placing at (0,1) completes BOTH (0,0) and (1,0) simultaneously!
    board.set('0,0', makeMeadowTile(1));
    board.set('1,0', makeMeadowTile(2));

    let nextId = 100;
    for (const center of [
      { q: 0, r: 0 },
      { q: 1, r: 0 },
    ]) {
      for (const n of hexNeighbors(center.q, center.r)) {
        const k = hexKey(n.q, n.r);
        if (k === '0,1' || board.has(k)) continue;
        board.set(k, makeMeadowTile(nextId++));
      }
    }

    const cur = game.getState().currentTile;
    cur.edges = ['meadow', 'meadow', 'meadow', 'meadow', 'meadow', 'meadow'];
    cur.center = 'meadow';
    cur.rotation = 0;
    cur.quest = null;
    cur.landmark = null;

    // Preview telegraphing should report willCompletePerfectCount === 2!
    const preview = game.canPlace(0, 1, cur);
    assert.equal(preview.valid, true);
    assert.equal(preview.willCompletePerfect, true);
    assert.equal(preview.willCompletePerfectCount, 2);
    // (0,1) touches 4 placed tiles: (0,0), (1,0), (-1,1), (1,1)? Let's verify via matchedEdges:
    // Neighbors of (0,1): (1,1)[not placed], (0,2)[not placed], (-1,2)[not placed], (-1,1)[placed], (0,0)[placed], (1,0)[placed] => 3 matched edges
    // Wait: (1,0)'s SE neighbor is (1,1) which IS placed! So (0,1) touches (1,1), (-1,1), (0,0), (1,0) = 4 matched edges!
    assert.equal(preview.matchedEdges.length, 4);
    assert.equal(preview.estimatedPoints, 4 * 10 + 2 * 60 + 50);

    const tilesBefore = game.getState().tilesLeft;
    const res = game.placeTile(0, 1);
    assert.equal(res.ok, true);
    assert.equal(res.newPerfects.length, 2);
    assert.equal(res.isDoublePerfect, true);
    // 2 perfects (+2 tiles) + Double Perfect bonus (+2 tiles) = +4 tiles gained!
    assert.equal(res.tilesGained, 4);
    // 4 matched edges (40) + 2*60 perfects (120) + 50 double perfect = 210 pts
    assert.equal(res.pointsGained, 210);
    assert.equal(game.getState().perfects, 2);
    assert.equal(game.getState().doublePerfects, 1);
    assert.equal(game.getState().tilesLeft, tilesBefore - 1 + 4);

    // Save/load round-trip preserves worldName, worldSeed, doublePerfects
    game.save();
    const restored = createGame({ mode: 'classic', storage, rngSeed: 999 });
    assert.equal(restored.load(), true);
    assert.equal(restored.getState().doublePerfects, 1);
    assert.equal(restored.getState().worldName, game.getState().worldName);
    assert.equal(restored.getState().worldSeed, game.getState().worldSeed);
  });

  it('assigns deterministic worldName in Daily Seed, exposes levelSubtitle & getChronicle(), and handles legacy saves', () => {
    const storage = createMockStorage();
    const d1 = createGame({ mode: 'daily', dailyDate: '2026-12-25', storage: null });
    const d2 = createGame({ mode: 'daily', dailyDate: '2026-12-25', storage: null });
    const dNext = createGame({ mode: 'daily', dailyDate: '2026-12-26', storage: null });

    const s1 = d1.getState();
    const s2 = d2.getState();
    const sNext = dNext.getState();

    assert.equal(s1.worldSeed, dateKeyToSeed('2026-12-25'));
    assert.equal(typeof s1.worldName, 'string');
    assert.ok(s1.worldName.length > 0);
    assert.equal(s1.worldName, s2.worldName);
    assert.notEqual(s1.worldName, sNext.worldName);
    assert.equal(typeof s1.levelSubtitle, 'string');
    assert.ok(s1.levelSubtitle.length > 0);

    // Chronicle output via getChronicle() and state.chronicle
    const chron = d1.getChronicle();
    assert.equal(typeof chron.headline, 'string');
    assert.ok(chron.headline.includes(s1.worldName));
    assert.equal(typeof chron.epithet, 'string');
    assert.ok(chron.epithet.length > 0);
    assert.equal(typeof chron.epitaph, 'string');
    assert.ok(chron.epitaph.length > 0);
    assert.deepEqual(s1.chronicle, chron);
    // Zero Unicode emojis in worldName, levelSubtitle, or chronicle
    const emojiRe = /\p{Extended_Pictographic}/u;
    assert.equal(emojiRe.test(s1.worldName), false);
    assert.equal(emojiRe.test(s1.levelSubtitle), false);
    assert.equal(emojiRe.test(`${chron.headline} ${chron.epithet} ${chron.epitaph}`), false);

    // Backwards-compatible load of older save missing worldName/worldSeed/doublePerfects
    const legacySave = {
      version: 1,
      mode: 'classic',
      board: Array.from(s1.board.entries()),
      currentTile: s1.currentTile,
      nextTiles: s1.nextTiles,
      tilesLeft: 38,
      score: 50,
      bestScore: 50,
      tilesPlaced: 2,
      questsCompleted: 0,
      flagsClosed: 0,
      perfects: 0,
      gameOver: false,
      nextTileId: 10,
      nextQuestId: 2,
      tilesSinceLastQuest: 0,
    };
    storage.setItem(STORAGE_KEY, JSON.stringify(legacySave));
    const legacyGame = createGame({ mode: 'classic', storage, rngSeed: 404 });
    assert.equal(legacyGame.load(), true);
    const ls = legacyGame.getState();
    assert.equal(typeof ls.worldName, 'string');
    assert.ok(ls.worldName.length > 0);
    assert.equal(typeof ls.worldSeed, 'number');
    assert.equal(ls.doublePerfects, 0);
  });

  it('defaults tutorialDone to false, persists via setTutorialDone(), resets for replay, and migrates legacy profiles', () => {
    const storage = createMockStorage();
    const game = createGame({ mode: 'classic', storage, rngSeed: 501 });

    // Fresh profile defaults to false
    assert.equal(game.getState().tutorialDone, false);
    assert.equal(game.getProfile().tutorialDone, false);

    // Persists true across reload via setTutorialDone(true)
    assert.equal(game.setTutorialDone(true), true);
    assert.equal(game.getState().tutorialDone, true);
    assert.equal(game.getProfile().tutorialDone, true);

    const reloaded = createGame({ mode: 'classic', storage, rngSeed: 502 });
    assert.equal(reloaded.getState().tutorialDone, true);
    assert.equal(reloaded.getProfile().tutorialDone, true);

    // Place a tile so totalTilesPlaced > 0, then reset tutorialDone to false for replay
    const spot = reloaded.getState().validSpots.find((v) => v.validNow) || reloaded.getState().validSpots[0];
    while (!reloaded.canPlace(spot.q, spot.r).valid) {
      reloaded.rotateCurrent(1);
    }
    reloaded.placeTile(spot.q, spot.r);
    assert.ok(reloaded.getProfile().totalTilesPlaced > 0);

    assert.equal(reloaded.setTutorialDone(false), false);
    assert.equal(reloaded.getState().tutorialDone, false);
    assert.equal(reloaded.getProfile().tutorialDone, false);

    // Explicit false persists across reload even when totalTilesPlaced > 0
    const reloadedReplay = createGame({ mode: 'classic', storage, rngSeed: 503 });
    assert.equal(reloadedReplay.getState().tutorialDone, false);
    assert.equal(reloadedReplay.getProfile().tutorialDone, false);

    // Legacy saved profile without tutorialDone: experienced player (totalTilesPlaced > 0) -> true
    storage.setItem(
      PROFILE_STORAGE_KEY,
      JSON.stringify({
        bestScore: 240,
        totalTilesPlaced: 12,
        unlockedThemes: ['spring'],
        activeTheme: 'spring',
      })
    );
    const legacyExperienced = createGame({ mode: 'classic', storage, rngSeed: 504 });
    assert.equal(legacyExperienced.getState().tutorialDone, true);
    assert.equal(legacyExperienced.getProfile().tutorialDone, true);

    // Legacy saved profile without tutorialDone: brand-new player (totalTilesPlaced === 0) -> false
    storage.setItem(
      PROFILE_STORAGE_KEY,
      JSON.stringify({
        bestScore: 0,
        totalTilesPlaced: 0,
        unlockedThemes: ['spring'],
        activeTheme: 'spring',
      })
    );
    const legacyFresh = createGame({ mode: 'classic', storage, rngSeed: 505 });
    assert.equal(legacyFresh.getState().tutorialDone, false);
    assert.equal(legacyFresh.getProfile().tutorialDone, false);
  });
});




