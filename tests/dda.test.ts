// tests/dda.test.ts
import { computeDDATier, DDAMetrics, saveDDAMetrics, loadDDAMetrics, resetDDAMetrics } from "../src/game/dda";

test("computeDDATier returns tier 0 for new player", () => {
  const metrics: DDAMetrics = { levelsPlayed: 0, totalLivesLost: 0, totalBricks: 0, avgCombo: 1, avgTimePerLevel: 0, bossesDefeated: 0 };
  expect(computeDDATier(metrics)).toBe(0);
});

test("computeDDATier increases with strong performance", () => {
  const metrics: DDAMetrics = { levelsPlayed: 5, totalLivesLost: 0, totalBricks: 200, avgCombo: 4.5, avgTimePerLevel: 45, bossesDefeated: 1 };
  expect(computeDDATier(metrics)).toBeGreaterThan(0);
});

test("computeDDATier decreases with poor performance", () => {
  const metrics: DDAMetrics = { levelsPlayed: 5, totalLivesLost: 8, totalBricks: 50, avgCombo: 1.2, avgTimePerLevel: 120, bossesDefeated: 0 };
  expect(computeDDATier(metrics)).toBeLessThanOrEqual(1);
});

test("DDAMetrics save/load roundtrip", () => {
  const m: DDAMetrics = { levelsPlayed: 3, totalLivesLost: 1, totalBricks: 120, avgCombo: 2.5, avgTimePerLevel: 60, bossesDefeated: 0 };
  saveDDAMetrics(m);
  const loaded = loadDDAMetrics();
  expect(loaded).toEqual(m);
});

test("resetDDAMetrics clears storage", () => {
  saveDDAMetrics({ levelsPlayed: 10, totalLivesLost: 5, totalBricks: 500, avgCombo: 3, avgTimePerLevel: 80, bossesDefeated: 2 });
  resetDDAMetrics();
  const loaded = loadDDAMetrics();
  expect(loaded.levelsPlayed).toBe(0);
});