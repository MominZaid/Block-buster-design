/* Run from the project root: node tests/run-tests.cjs (after npm ci). */
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const ts = require(process.env.TYPESCRIPT_PATH || 'typescript');
const root = process.cwd();
const cache = fs.mkdtempSync(path.join(os.tmpdir(), 'block-buster-tests-'));
let passed = 0;
function test(name, run) {
  run(); passed++;
  console.log(`PASS ${name}`);
}
function transpile(dir) {
  for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const rel = path.join(dir, entry.name);
    if (entry.isDirectory()) { transpile(rel); continue; }
    if (!/\.tsx?$/.test(rel) || /\.d\.tsx?$/.test(rel)) continue;
    const source = fs.readFileSync(path.join(root, rel), 'utf8');
    const result = ts.transpileModule(source, { fileName: rel, reportDiagnostics: true, compilerOptions: {
      target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX,
    } });
    const diagnostics = result.diagnostics || [];
    assert.equal(diagnostics.length, 0, diagnostics.map(d => ts.flattenDiagnosticMessageText(d.messageText, '\n')).join('\n'));
    const dest = path.join(cache, rel.replace(/\.tsx?$/, '.js'));
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, result.outputText);
  }
}
try {
  transpile('src');
  fs.writeFileSync(path.join(cache, 'package.json'), '{"type":"commonjs"}');
  test('all source TS/TSX files transpile without syntax diagnostics', () => {});
  const { SiegeGrid, timeSpeedMultiplier } = require(path.join(cache, 'src/game/balance.js'));
  const { Engine } = require(path.join(cache, 'src/game/engine.js'));
  const { POWERS, MAX_BALLS, BAD_POOL } = require(path.join(cache, 'src/game/core.js'));
  const { makeSurvivalBrick } = require(path.join(cache, 'src/game/levels.js'));
  const { startVersus, updateVersus } = require(path.join(cache, 'src/game/versus.js'));
  const { computeDDATier, DDAMetrics, saveDDAMetrics, loadDDAMetrics, resetDDAMetrics } = require(path.join(cache, 'src/game/dda.js'));
  global.window = { devicePixelRatio: 1, addEventListener() {}, removeEventListener() {} };
  global.localStorage = {
    store: {},
    getItem(key) { return this.store[key] || null; },
    setItem(key, value) { this.store[key] = value; },
    removeItem(key) { delete this.store[key]; }
  };
  global.document = {};
  global.requestAnimationFrame = () => 1;
  global.cancelAnimationFrame = () => {};
  const audio = new Proxy({ muted: false }, { get: (obj, key) => key in obj ? obj[key] : () => {} });
  function engine() {
    const canvas = { getContext: () => ({ setTransform() {} }), addEventListener() {}, removeEventListener() {}, getBoundingClientRect: () => ({ width: 960, left: 0 }) };
    const e = new Engine(canvas, () => {});
    e.sfx = audio;
    return e;
  }
  function gridFixture(e) {
    e.startSurvival(); e.siegeGrid.reset(); e.bricks = [];
    for (let row = 0; row < 2; row++) for (let col = 0; col < 2; col++) {
      const b = makeSurvivalBrick(col, 'normal', 1, 86 + row * 28);
      b.row = row; b.col = col; e.bricks.push(b); e.siegeGrid.add(b);
    }
    e.siegeRow = 2;
    return [...e.bricks];
  }
  function withRandom(value, run) {
    const original = Math.random;
    Math.random = typeof value === 'function' ? value : () => value;
    try { return run(); } finally { Math.random = original; }
  }
  test('speed rises smoothly, clamps negative times, and caps at 2.2x', () => {
    assert.equal(timeSpeedMultiplier(-10), 1);
    assert.equal(timeSpeedMultiplier(0), 1);
    assert.equal(timeSpeedMultiplier(30), 1.1);
    assert.equal(timeSpeedMultiplier(15), 1.05);
    assert.equal(timeSpeedMultiplier(360), 2.2);
    assert.equal(timeSpeedMultiplier(9999), 2.2);
  });
  test('Siege starts with four visible rows', () => {
    const e = engine(); e.startSurvival();
    assert.equal(new Set(e.bricks.map(b => b.row)).size, 4);
    assert.deepEqual([...new Set(e.bricks.map(b => b.y))].sort((a,b) => a-b), [86,114,142,170]);
  });
  test('even unlucky spawning creates at least one brick per row', () => withRandom(0.999, () => {
    const e = engine(); e.startSurvival();
    assert.equal(e.bricks.length, 4);
    assert.equal(new Set(e.bricks.map(b => b.row)).size, 4);
  }));
  test('twenty active seconds without clearing never moves or spawns bricks', () => {
    const e = engine(); e.startSurvival();
    e.bricks.forEach(b => { b.kind = 'normal'; b.cursed = false; });
    const positions = e.bricks.map(b => b.y), count = e.bricks.length;
    for (let i=0;i<1200;i++) e.update(1/60);
    assert.equal(e.bricks.length, count);
    assert.deepEqual(e.bricks.map(b => b.y), positions);
  });
  test('breaking only part of a row does not advance', () => {
    const e = engine(), b = gridFixture(e);
    e.destroyBrick(b[0], false); e.advanceSiege();
    assert.equal(b[3].y, 114);
    assert.equal(e.bricks.length, 4);
  });
  test('breaking only part of a column does not advance', () => {
    const e = engine(), b = gridFixture(e);
    e.destroyBrick(b[0], false); e.destroyBrick(b[2], false); e.advanceSiege();
    assert.equal(b[1].y, 86); assert.equal(b[3].y, 114);
  });
  test('clearing a row advances exactly 28px and adds one top row', () => {
    const e = engine(), b = gridFixture(e);
    e.destroyBrick(b[0], false); e.destroyBrick(b[1], false); e.advanceSiege();
    assert.equal(b[2].y, 142); assert.equal(b[3].y, 142);
    const fresh = e.bricks.filter(x => x.row === 2);
    assert.ok(fresh.length > 0); assert.ok(fresh.every(x => x.y === 86));
    const count = e.bricks.length; e.advanceSiege();
    assert.equal(e.bricks.length, count); assert.equal(b[3].y, 142);
  });
  test('simultaneous row and column clears advance only by row', () => {
    const e = engine(), b = gridFixture(e);
    [b[0],b[1],b[2]].forEach(x => e.destroyBrick(x, false)); e.advanceSiege();
    assert.equal(b[3].y, 142);
    assert.equal(new Set(e.bricks.filter(x => !x.dead && x !== b[3]).map(x => x.row)).size, 1);
  });
  test('clears survive brick-array cleanup between attacks', () => {
    const e = engine(), b = gridFixture(e);
    e.destroyBrick(b[0], false); e.advanceSiege();
    e.bricks = e.bricks.filter(x => !x.dead);
    e.destroyBrick(b[1], false); e.bricks = e.bricks.filter(x => !x.dead);
    e.advanceSiege(); assert.equal(b[3].y, 142);
  });
  test('screen-clearing attacks refill Siege instead of leaving it empty', () => {
    const e = engine(); gridFixture(e);
    e.applyPower('bomb'); e.advanceSiege();
    assert.ok(e.bricks.some(b => !b.dead));
    assert.ok(e.bricks.filter(b => !b.dead).every(b => b.y === 86));
  });
  test('empty grids and offscreen discards never count as clears', () => {
    const grid = new SiegeGrid(); assert.equal(grid.consumeClear(), false);
    const brick = { row: 0, col: 0, dead: false }; grid.add(brick);
    grid.remove(brick); brick.dead = true; assert.equal(grid.consumeClear(), false);
  });
  test('new Siege runs reset line tracking and speed time', () => {
    const e = engine(); gridFixture(e); e.runT = 200; e.startSurvival();
    assert.equal(e.runT, 0); assert.equal(e.siegeRow, 4);
    assert.equal(e.siegeGrid.consumeClear(), false);
  });
  for (const mode of ['campaign','survival','daily','weekly','custom']) test(`${mode} ball speed increases with run time`, () => {
    const e = engine(); e.mode = mode; e.level = 1; e.phase = 1;
    e.runT = 0; const base = e.ballSpeed(); e.runT = 60;
    assert.ok(Math.abs(e.ballSpeed() - base * 1.2) < 1e-7);
    e.runT = 99999; e.fx.fast = 10; assert.ok(e.ballSpeed() <= 860);
  });
  test('losing a life does not reset challenge speed', () => {
    const e = engine(); e.startCampaign(); e.runT = 90;
    const speed = e.ballSpeed(); e.loseLife('ball'); assert.equal(e.ballSpeed(), speed);
  });
  test('Split Ball turns one active ball into three', () => {
    const e = engine(); e.startCampaign(); e.tryLaunch(); e.applyPower('split');
    assert.equal(e.balls.filter(b => !b.dead).length, 3);
  });
  test('Multi-Ball turns one active ball into four', () => {
    const e = engine(); e.startCampaign(); e.tryLaunch(); e.applyPower('multi');
    assert.equal(e.balls.filter(b => !b.dead).length, 4);
    assert.equal(new Set(e.balls.map(b => Math.atan2(b.vy,b.vx).toFixed(5))).size, 4);
  });
  test('Split Ball works with a waiting ball and respects the 14-ball cap', () => {
    const e = engine(); e.startCampaign(); e.applyPower('split');
    assert.equal(e.balls.length, 3); assert.ok(e.balls.every(b => !b.stuck));
    for (let i=0;i<10;i++) e.applyPower('multi'); assert.equal(e.balls.length, MAX_BALLS);
  });
  test('solo players get a guaranteed split opportunity by twelve eligible breaks', () => withRandom(0.999, () => {
    const e = engine(); e.startCampaign(); const brick = e.bricks.find(b => !b.cursed && b.kind !== 'poison');
    for (let i=0;i<11;i++) e.dropPower(brick);
    assert.equal(e.powerups.length, 0); e.dropPower(brick);
    assert.equal(e.powerups.length, 1); assert.equal(e.powerups[0].kind, 'split');
  }));
  test('cursed bricks stay negative even when the solo guarantee is due', () => withRandom(0.5, () => {
    const e = engine(); e.startCampaign(); e.soloDropMisses = 11;
    const brick = { ...e.bricks[0], cursed: true };
    for (let i=0;i<10;i++) e.dropPower(brick);
    assert.ok(e.powerups.every(p => !POWERS[p.kind].good && BAD_POOL.includes(p.kind)));
    assert.equal(e.soloDropMisses, 11);
  }));
  test('weighted drops favor solo multiball without removing other rewards', () => {
    let seed = 13;
    const rng = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    function sample(count) {
      return withRandom(rng, () => {
        const e = engine(); e.startCampaign();
        e.balls = Array.from({ length: count }, () => e.stuckBall());
        const brick = { ...e.bricks[0], cursed: false, kind: 'normal' };
        let multi=0, other=0;
        for(let i=0;i<10000;i++) {
          e.soloDropMisses=0; e.powerups=[]; e.dropPower(brick);
          const p=e.powerups[0]; if(!p) continue;
          if(p.kind==='split'||p.kind==='multi') multi++; else other++;
        }
        return { multi, other };
      });
    }
    const solo=sample(1), multiple=sample(3);
    // Solo (1 ball): multiChance=0.35, ~34-36% split/multi rate
    assert.ok(solo.multi > 3100 && solo.multi < 3900, JSON.stringify(solo));
    // Multiple (3 balls): multiChance=0.15, ~13-17% split/multi rate
    assert.ok(multiple.multi > 1300 && multiple.multi < 1700, JSON.stringify(multiple));
    assert.ok(solo.multi > multiple.multi * 1.4);
    // Other rewards (life/skill/curse) still present: ~10-15% of all drops
    assert.ok(solo.other > 1000, JSON.stringify(solo));
  });
  test('Duel accelerates with match time even after a rally reset', () => {
    const loadout = { paddle:'classic', ball:'classic', bp:0, shields:0, unlockedPaddles:['classic'], unlockedBalls:['classic'], duelDifficulty:'noob' };
    const s = startVersus(loadout, audio);
    s.t=60; s.noLossT=0; s.ball.stuck=true; updateVersus(s,1/60,{x:null,click:false});
    assert.ok(s.ramp >= 1.2 && s.ramp < 1.201);
    s.noLossT=0; s.ramp=1; updateVersus(s,1/60,{x:null,click:false});
    assert.ok(s.ramp >= 1.2);
    s.t=10000; updateVersus(s,1/60,{x:null,click:false}); assert.equal(s.ramp,2.2);
  });
  test('Loadout no longer offers shield purchases', () => {
    const app=fs.readFileSync(path.join(root,'src/App.tsx'),'utf8');
    assert.doesNotMatch(app,/BUY SHIELD|PADDLE SHIELD/);
  });
  test('every pickup has a guide entry and both Prank Ball variants are renamed', () => {
    const guide=fs.readFileSync(path.join(root,'src/Settings.tsx'),'utf8');
    for(const key of Object.keys(POWERS)) assert.match(guide,new RegExp('^  '+key+':', 'm'), key);
    assert.equal(POWERS.sticky.name,'PRANK BALL'); assert.equal(POWERS.stickybad.name,'PRANK BALL CURSE');
    for(const file of ['core.ts','draw.ts','engine.ts','versus.ts']) {
      const text=fs.readFileSync(path.join(root,'src/game',file),'utf8');
      assert.ok(!/"STICKY(?: BALL| CURSE)?!?"/.test(text),file);
    }
  });
  console.log(`\n${passed} regression tests passed.`);

  // ============================================================
  // NEW TESTS: DDA (Adaptive Difficulty Engine) Task 1
  // ============================================================

  test('computeDDATier returns tier 0 for new player', () => {
    const metrics = { levelsPlayed: 0, totalLivesLost: 0, totalBricks: 0, avgCombo: 1, avgTimePerLevel: 0, bossesDefeated: 0 };
    assert.equal(computeDDATier(metrics), 0);
  });

  test('computeDDATier increases with strong performance', () => {
    const metrics = { levelsPlayed: 5, totalLivesLost: 0, totalBricks: 200, avgCombo: 4.5, avgTimePerLevel: 45, bossesDefeated: 1 };
    assert.ok(computeDDATier(metrics) > 0);
  });

  test('computeDDATier decreases with poor performance', () => {
    const metrics = { levelsPlayed: 5, totalLivesLost: 8, totalBricks: 50, avgCombo: 1.2, avgTimePerLevel: 120, bossesDefeated: 0 };
    assert.ok(computeDDATier(metrics) <= 1);
  });

  test('DDAMetrics save/load roundtrip', () => {
    const m = { levelsPlayed: 3, totalLivesLost: 1, totalBricks: 120, avgCombo: 2.5, avgTimePerLevel: 60, bossesDefeated: 0 };
    saveDDAMetrics(m);
    const loaded = loadDDAMetrics();
    assert.deepEqual(loaded, m);
  });

  test('resetDDAMetrics clears storage', () => {
    saveDDAMetrics({ levelsPlayed: 10, totalLivesLost: 5, totalBricks: 500, avgCombo: 3, avgTimePerLevel: 80, bossesDefeated: 2 });
    resetDDAMetrics();
    const loaded = loadDDAMetrics();
    assert.equal(loaded.levelsPlayed, 0);
  });

  console.log(`\n${passed} regression tests + DDA tests passed.`);
} finally {
  fs.rmSync(cache, { recursive: true, force: true });
}

// ============================================================
// NEW TESTS: Collision and invisible brick fixes
// ============================================================

test('push-out bounce applies when ball ends up inside brick', () => {
  const e = engine(); e.startCampaign();
  // Find a brick near the paddle
  const brick = e.bricks.find(b => !b.dead);
  assert.ok(brick);
  // Place ball inside the brick
  const ball = e.balls[0];
  ball.stuck = false;
  ball.x = brick.x + brick.w / 2;
  ball.y = brick.y + brick.h / 2;
  ball.vx = 200; ball.vy = -200;
  // Simulate one substep
  e.update(0.016);
  // Ball should have bounced (vy changed sign or vx changed)
  // After push-out, the bounce response should have been applied
  assert.ok(ball.vx !== 200 || ball.vy !== -200, 'Ball should have bounced after push-out');
});

test('spitter slows firing rate under invisible effect', () => {
  // Without invisible
  const e = engine(); e.mode = 'campaign'; e.level = 7; e.loadLevel();
  const spitter = e.bricks.find(b => b.kind === 'spitter');
  assert.ok(spitter, 'Need a spitter brick');
  let firesWithout = 0;
  for (let i = 0; i < 600; i++) {
    const before = spitter.cool;
    e.update(1/60);
    if (spitter.cool > before) firesWithout++;
  }
  // With invisible
  const e2 = engine(); e2.mode = 'campaign'; e2.level = 7; e2.loadLevel();
  const spitter2 = e2.bricks.find(b => b.kind === 'spitter');
  assert.ok(spitter2, 'Need a spitter brick');
  e2.fx.invisible = 7;
  let firesWith = 0;
  for (let i = 0; i < 600; i++) {
    const before = spitter2.cool;
    e2.update(1/60);
    if (spitter2.cool > before) firesWith++;
  }
  assert.ok(firesWith < firesWithout, 'Spitter should fire less often under invisible: ' + firesWith + ' vs ' + firesWithout);
});

test('sniper slows aiming and firing under invisible effect', () => {
  const e = engine(); e.mode = 'campaign'; e.level = 7; e.loadLevel();
  const sniper = e.bricks.find(b => b.kind === 'sniper');
  assert.ok(sniper, 'Need a sniper brick');
  let firesWithout = 0;
  for (let i = 0; i < 600; i++) {
    const before = sniper.cool;
    e.update(1/60);
    if (sniper.cool > before) firesWithout++;
  }
  const e2 = engine(); e2.mode = 'campaign'; e2.level = 7; e2.loadLevel();
  const sniper2 = e2.bricks.find(b => b.kind === 'sniper');
  assert.ok(sniper2, 'Need a sniper brick');
  e2.fx.invisible = 7;
  let firesWith = 0;
  for (let i = 0; i < 600; i++) {
    const before = sniper2.cool;
    e2.update(1/60);
    if (sniper2.cool > before) firesWith++;
  }
  assert.ok(firesWith < firesWithout, 'Sniper should fire less often under invisible: ' + firesWith + ' vs ' + firesWithout);
});

test('no overlapping bricks in generated levels', () => {
  // Test levels 1-20 for overlaps
  for (let lvl = 1; lvl <= 20; lvl++) {
    const e = engine(); e.mode = 'campaign'; e.level = lvl; e.loadLevel();
    const bricks = e.bricks.filter(b => !b.dead);
    for (let i = 0; i < bricks.length; i++) {
      for (let j = i + 1; j < bricks.length; j++) {
        const a = bricks[i], b = bricks[j];
        // Armor ring fragments intentionally span multiple rows; skip those pairs.
        if (a.armor && a.h > 62) continue;
        if (b.armor && b.h > 62) continue;
        // Check for overlap (strict: no tolerance, adjacent bricks must not touch)
        const overlapX = a.x < b.x + b.w && a.x + a.w > b.x;
        const overlapY = a.y < b.y + b.h && a.y + a.h > b.y;
        assert.ok(!(overlapX && overlapY),
          `Level ${lvl}: bricks at (${a.x},${a.y}) and (${b.x},${b.y}) overlap`);
      }
    }
  }
});

test('moving bricks stay within bounds during animation', () => {
  const e = engine(); e.startCampaign(); e.level = 4; e.loadLevel();
  const movingBricks = e.bricks.filter(b => b.move);
  assert.ok(movingBricks.length > 0, 'Level 4 should have moving bricks');
  const initialYs = movingBricks.map(b => b.y);
  // Run for several oscillation cycles
  for (let i = 0; i < 360; i++) e.update(1/60);
  for (let i = 0; i < movingBricks.length; i++) {
    const b = movingBricks[i];
    const minY = b.move.baseY - b.move.amp;
    const maxY = b.move.baseY + b.move.amp;
    assert.ok(b.y >= minY - 1 && b.y <= maxY + 1,
      `Moving brick went out of bounds: y=${b.y}, range=[${minY},${maxY}]`);
  }
});