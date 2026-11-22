// src/game/dda.ts
// Dynamic Difficulty Adjustment - tracks per-run metrics and adapts difficulty

export interface DDAMetrics {
  levelsPlayed: number;
  totalLivesLost: number;
  totalBricks: number;
  avgCombo: number;
  avgTimePerLevel: number;
  bossesDefeated: number;
}

export type DDATier = 0 | 1 | 2 | 3 | 4;

const STORAGE_KEY = "bb_dda_metrics";

export function defaultMetrics(): DDAMetrics {
  return { levelsPlayed: 0, totalLivesLost: 0, totalBricks: 0, avgCombo: 1, avgTimePerLevel: 0, bossesDefeated: 0 };
}

export function loadDDAMetrics(): DDAMetrics {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultMetrics();
    const parsed = JSON.parse(raw);
    return { ...defaultMetrics(), ...parsed };
  } catch { return defaultMetrics(); }
}

export function saveDDAMetrics(m: DDAMetrics): void {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(m)); } catch {}
}

export function resetDDAMetrics(): void {
  try { localStorage.removeItem(STORAGE_KEY); } catch {}
}

export function computeDDATier(m: DDAMetrics): DDATier {
  if (m.levelsPlayed < 2) return 0;

  const clearRate = m.totalBricks / Math.max(1, m.levelsPlayed * 30); // ~30 bricks/level baseline
  const livesPerLevel = m.totalLivesLost / Math.max(1, m.levelsPlayed);
  const comboScore = Math.min(m.avgCombo / 5, 1); // normalized 0-1
  const speedScore = Math.min(90 / Math.max(30, m.avgTimePerLevel), 1); // faster = higher

  // Weighted score: clear rate (30%), survival (30%), combo (20%), speed (20%)
  const score = clearRate * 0.3 + (1 - Math.min(livesPerLevel / 3, 1)) * 0.3 + comboScore * 0.2 + speedScore * 0.2;

  if (score >= 0.8) return 4;
  if (score >= 0.65) return 3;
  if (score >= 0.45) return 2;
  if (score >= 0.25) return 1;
  return 0;
}

export interface DDAAdjustments {
  holeChance: number;
  shooterBoost: number;
  cursedBoost: number;
  rows: number;
  bossHpMult: number;
  goodDropMult: number;
}

export function getDDAAdjustments(tier: DDATier): DDAAdjustments {
  // Returns procedural generation adjustments for this tier
  const configs: Record<DDATier, DDAAdjustments> = {
    0: { holeChance: 0.10, shooterBoost: 0, cursedBoost: 0, rows: 0, bossHpMult: 1.0, goodDropMult: 1.0 },
    1: { holeChance: 0.08, shooterBoost: 0.03, cursedBoost: 0.05, rows: 0, bossHpMult: 1.1, goodDropMult: 0.95 },
    2: { holeChance: 0.06, shooterBoost: 0.06, cursedBoost: 0.10, rows: 1, bossHpMult: 1.2, goodDropMult: 0.9 },
    3: { holeChance: 0.04, shooterBoost: 0.10, cursedBoost: 0.15, rows: 1, bossHpMult: 1.35, goodDropMult: 0.85 },
    4: { holeChance: 0.02, shooterBoost: 0.15, cursedBoost: 0.20, rows: 2, bossHpMult: 1.5, goodDropMult: 0.8 },
  };
  return configs[tier];
}