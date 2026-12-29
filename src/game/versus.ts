// Duel: ONE shared ball, two paddles, one arena. Both sides fight over the ball.
import {
  W, H, PADDLE_H, PADDLE_BASE_W, PADDLE_SPEED, BALL_R, MAGMA_CHARGE_TIME, MAGMA_DURATION,
  clamp, rand, chance, pick, POWERS, DUEL_CURSES,
  PADDLE_Y, emptyFx, rr,
} from "./core";
import type { Brick, Ball, Particle, PowerKind, FxState, BrickKind } from "./core";
import { Sfx } from "./audio";
import { B } from "./levels";
import { paddleDef, drawPaddleSkin, drawBallSkin, PADDLE_SKIN_DEFS, BALL_SKIN_DEFS } from "./skins";
import type { PaddleSkinDef, BallSkinDef } from "./skins";

/** Top strip (0..40) is reserved for the DOM Back/Sound buttons. */
export const CPU_PADDLE_Y = 44;
/** Bottom dock for both health bars — kept clear of the player paddle. */
export const HUD_H = 34;
export const HUD_Y = H - HUD_H;
export const COLS = 10;
export const COL_GAP = 6;
export const COL_W = (W - 64 - COL_GAP * (COLS - 1)) / COLS;
const COL_X = (c: number) => 32 + c * (COL_W + COL_GAP);

export type DuelSide = "P" | "O";
export type DuelDifficulty = "noob" | "rookie" | "ace" | "pro" | "elite";

export interface DifficultyInfo {
  id: DuelDifficulty;
  label: string;
  color: string;
  reaction: number;
  error: number;
  curseInterval: number;
  intro: string;
}

export const DUEL_DIFFICULTIES: DifficultyInfo[] = [
  { id: "noob", label: "NOOB", color: "#58ff9b", reaction: 0.55, error: 80, curseInterval: 22, intro: "Slow reactions · forgiving shots" },
  { id: "rookie", label: "ROOKIE", color: "#3ef2ff", reaction: 0.40, error: 55, curseInterval: 18, intro: "Casual rival · misses often" },
  { id: "ace", label: "ACE", color: "#ffd23e", reaction: 0.25, error: 35, curseInterval: 15, intro: "Sharp aim · quicker curses" },
  { id: "pro", label: "PRO", color: "#ff9d2e", reaction: 0.12, error: 12, curseInterval: 11, intro: "Fast reads · heavy pressure" },
  { id: "elite", label: "ELITE", color: "#ff3d5a", reaction: 0.05, error: 3, curseInterval: 5, intro: "Near-perfect reads · curse storm" },
];

export type PaddleSkin = PaddleSkinDef;
export type BallSkin = BallSkinDef;


export type LayoutPreference = "desktop" | "mobile";

export interface LoadoutState {
  bp: number; unlockedPaddles: string[]; unlockedBalls: string[];
  paddle: string; ball: string;
  /** Premium gem currency — earned from boss defeats and rewarded ads, or bought. */
  gems: number;
  /** Purchased paddle shields. Stacks and is consumed across all modes. */
  shields: number;
  /** Skill charges purchased in Loadout — available in all challenge modes. */
  skillCharges: Record<string, number>;
  duelDifficulty?: DuelDifficulty;
  /** Permanent ad removal purchased once via Play Billing (non-consumable). Rewarded ads still work. */
  noAds?: boolean;
  /** Player-selected layout preference for interface arrangement */
  layout?: LayoutPreference;
  /** Paddle horizontal sensitivity multiplier (0.5-2.0). Affects mouse interpolation and keyboard speed. */
  paddleSens?: number;
  /** Paddle vertical offset in pixels (-25 to +25). Only in main-game modes. */
  paddleYOff?: number;
}
export const MAX_SHIELDS = 10;
export const SHIELD_PRICE = 150;

export const loadLoadout = (): LoadoutState => {
  try {
    const saved = localStorage.getItem("bb_loadout");
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<LoadoutState>;
      // Default: desktop layout (user preference takes priority over viewport)
      return {
        bp: parsed.bp ?? 0,
        unlockedPaddles: parsed.unlockedPaddles ?? ["classic"],
        unlockedBalls: parsed.unlockedBalls ?? ["classic"],
        paddle: parsed.paddle ?? "classic",
        ball: parsed.ball ?? "classic",
        gems: parsed.gems ?? 0,
        shields: parsed.shields ?? 0,
        skillCharges: parsed.skillCharges ?? {},
        duelDifficulty: parsed.duelDifficulty ?? "noob",
        noAds: parsed.noAds ?? false,
        layout: parsed.layout ?? "desktop",
        paddleSens: parsed.paddleSens ?? 1,
        paddleYOff: parsed.paddleYOff ?? 0,
      };
    }
  } catch { /* Storage is optional. */ }
  // Default: desktop layout (user preference takes priority over viewport)
  return {
    bp: 0, unlockedPaddles: ["classic"], unlockedBalls: ["classic"], paddle: "classic", ball: "classic",
    gems: 0, shields: 0, skillCharges: {}, duelDifficulty: "noob",
    layout: "desktop", paddleSens: 1, paddleYOff: 0,
  };
};
export const saveLoadout = (state: LoadoutState) => {
  try { localStorage.setItem("bb_loadout", JSON.stringify(state)); } catch { /* Optional. */ }
};

export interface DuelArena {
  side: DuelSide;
  paddleY: number;
  paddle: { x: number; w: number; vx: number };
  segX: number[];
  fx: FxState;
  lives: number;
  score: number;
  combo: number;
  maxCombo: number;
  bricksCleared: number;
  paddleSkin: PaddleSkin;
  ballSkin: BallSkin;
  // NOTE: Duel has no heat / fireball mechanic — the single ball never ignites.
  aiTarget: number;
  aiTimer: number;
  aiError: number;
  dead: boolean;
  respawnT: number;
  invuln: number;
  /** Decaying paddle hit flash for reactive skins. */
  hitFlash: number;
  /** Purchased shield charges; each absorbs one point/miss. */
  shield: number;
  /** A shield absorption flash. */
  shieldFlash: number;
  /** Last negative effect applied to THIS side — used by Echo Curse. */
  lastNegativeEffect: PowerKind | null;
  /** Echo armed state for THIS side — replays lastNegativeEffect once on next brick destroy. */
  echoArmed: boolean;
}

export interface DuelBall extends Ball {
  /** Who must serve/return this ball next. */
  holder: DuelSide;
  /** Side that last struck it — used for combo and scoring. */
  lastHit: DuelSide;
  /** Set while the ball is stuck to a paddle. */
  stickT: number;
}
export interface DuelDrop {
  x: number; y: number; vy: number; kind: PowerKind; target: DuelSide; dead: boolean; sway: number;
}
export interface DuelState {
  player: DuelArena; cpu: DuelArena; ball: DuelBall; bricks: Brick[]; drops: DuelDrop[];
  particles: Particle[]; sfx: Sfx; difficulty: DifficultyInfo; t: number; spawnT: number;
  ended: DuelSide | null; flash: number; shake: number;
  toast: { text: string; color: string; t: number; side: DuelSide } | null;
  results: { playerRows: number; cpuRows: number; bricksP: number; bricksO: number; winner: DuelSide };
  newHigh: boolean;
  /** Successful returns in the current rally — drives the speed ramp. */
  rally: number;
  /** Ball speed multiplier: +10% per 30s of match time. */
  ramp: number;
  /** Seconds elapsed since either side last lost the ball. */
  noLossT: number;
  /** Seconds since the player last lost a life — at 30s the ball turns Magma. */
  magmaChargeT: number;
  /** Remaining Magma Ball duration. */
  magmaT: number;
  /** Player-selected layout preference for UI positioning */
  layout?: LayoutPreference;
  /** Ghost balls from Echo Hex - cannot damage bricks, paddle, or projectiles. */
  ghostBalls: Ball[];
  /** Doom Spreader - track converted bricks for restoration on expiry. */
  doomConvertedBricks: { brick: Brick; originalKind: BrickKind; originalHp: number }[];
}
export type VersusState = DuelState;

const CURSE_COLORS: [string, string][] = [["#a83bff", "#4d0f8f"], ["#7a2fd0", "#2a0f4d"], ["#ff3d5a", "#7a1220"]];

function makeArena(side: DuelSide, paddle: PaddleSkin, ball: BallSkin, difficulty: DifficultyInfo): DuelArena {
  const isPlayer = side === "P";
  return {
    side, paddleY: isPlayer ? PADDLE_Y : CPU_PADDLE_Y,
    paddle: { x: W / 2, w: PADDLE_BASE_W, vx: 0 }, segX: [W / 2 - 70, W / 2, W / 2 + 70],
    fx: emptyFx(), lives: 3, score: 0, combo: 0, maxCombo: 0, bricksCleared: 0,
    paddleSkin: paddle, ballSkin: ball,
    aiTarget: W / 2, aiTimer: difficulty.reaction, aiError: difficulty.error,
    dead: false, respawnT: 0, invuln: 0, hitFlash: 0, shield: 0, shieldFlash: 0,
    lastNegativeEffect: null, echoArmed: false,
  };
}

function makeBall(holder: DuelSide, paddleX: number, paddleY: number): DuelBall {
  const up = holder === "O";
  return {
    x: paddleX,
    y: up ? paddleY + PADDLE_H + BALL_R + 1 : paddleY - BALL_R - 1,
    vx: 0, vy: 0, stuck: true, stickyT: 0, dead: false, trail: [],
    holder, lastHit: holder, stickT: 0,
  };
}

function addCurseBricks(bricks: Brick[], amount: number) {
  let tries = 0;
  while (amount > 0 && tries < 160) {
    tries++;
    const col = Math.floor(Math.random() * COLS);
    const x = COL_X(col);
    const y = rand(126, H - 190);
    const tooClose = bricks.some((b) => Math.abs(b.x - x) < COL_W * 0.85 && Math.abs(b.y - y) < 38);
    if (tooClose) continue;
    const palette = pick(CURSE_COLORS);
    const brick = B(x, y, COL_W, 24, "poison", chance(0.3) ? 2 : 1, palette[0], palette[1]);
    brick.cursed = true;
    bricks.push(brick);
    amount--;
  }
}

export function startVersus(loadout: LoadoutState, sfx: Sfx): DuelState {
  sfx.ensure();
  const difficulty = DUEL_DIFFICULTIES.find((d) => d.id === (loadout.duelDifficulty ?? "noob")) ?? DUEL_DIFFICULTIES[0];
  const paddle = PADDLE_SKIN_DEFS.find((skin) => skin.id === loadout.paddle) ?? PADDLE_SKIN_DEFS[0];
  const ball = BALL_SKIN_DEFS.find((skin) => skin.id === loadout.ball) ?? BALL_SKIN_DEFS[0];
  const player = makeArena("P", paddle, ball, difficulty);
  const cpu = makeArena("O", paddle, ball, difficulty);
  // Shields are a purchased loadout item and are mirrored for a fair duel.
  player.shield = Math.min(MAX_SHIELDS, loadout.shields ?? 0);
  cpu.shield = player.shield;
  const bricks: Brick[] = [];
  addCurseBricks(bricks, 3 + Math.floor(Math.random() * 3));
  return {
    player, cpu,
    ball: makeBall("P", player.paddle.x, player.paddleY),
    bricks, drops: [], particles: [], sfx, difficulty,
    t: 0, spawnT: difficulty.curseInterval * rand(0.85, 1.1), ended: null,
    flash: 0, shake: 0,
    toast: { text: `${difficulty.label} DUEL`, color: difficulty.color, t: 1.6, side: "P" },
    results: { playerRows: 0, cpuRows: 0, bricksP: 0, bricksO: 0, winner: "P" },
    newHigh: false, rally: 0, ramp: 1, noLossT: 0, magmaChargeT: 0, magmaT: 0,
    layout: loadout.layout,
    ghostBalls: [], doomConvertedBricks: [],
  };
}

function arenaFor(state: DuelState, side: DuelSide) { return side === "P" ? state.player : state.cpu; }
function opposite(side: DuelSide): DuelSide { return side === "P" ? "O" : "P"; }

/** Base ball speed, scaled by the ramp that grows through the match. */
const DUEL_BASE_SPEED = 320;
/** Ramp ceiling so the ball never becomes unreadable. */
const DUEL_MAX_RAMP = 2.2;

/** Every 30 seconds of match time adds 10% to the ball speed. */
const DUEL_RAMP_STEP = 30;

function bumpRally(state: DuelState) {
  state.rally++;
}

/** Continuous speed growth through the whole match, capped for readability. */
function rampFor(state: DuelState) {
  state.noLossT = Math.max(0, state.noLossT);
  // Match time, not the current rally: losing a ball never erases the ramp.
  return Math.min(DUEL_MAX_RAMP, 1 + Math.max(0, state.t) / DUEL_RAMP_STEP * 0.1);
}

/** Shared ball speed — modified by curses and the time/rally ramp. */
function ballSpeed(state: DuelState) {
  let speed = DUEL_BASE_SPEED * state.ramp * (state.magmaT > 0 ? 1.18 : 1);
  if (state.player.ballSkin.passive === "heavy") speed *= 0.96;
  if (state.player.fx.slow > 0) speed *= 0.76;
  if (state.player.fx.fast > 0) speed *= 1.5;
  return speed;
}
function ballRadius(state: DuelState) {
  return state.player.fx.ballshrink > 0 || state.cpu.fx.ballshrink > 0 ? BALL_R * 0.62 : BALL_R;
}
function addParticles(state: DuelState, x: number, y: number, color: string, count = 12) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = rand(35, 185);
    const life = rand(0.18, 0.6);
    state.particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      life, max: life, size: rand(1.5, 4), color, grav: 80, kind: "rect", dead: false });
  }
  if (state.particles.length > 280) state.particles.splice(0, state.particles.length - 280);
}

/** Wide / tiny / split paddle geometry for a side. */
function paddleSegments(state: DuelState, side: DuelSide): { x: number; w: number }[] {
  const arena = arenaFor(state, side);
  if (arena.fx.twopaddle > 0) {
    // Two mini paddles that can never overlap: fixed symmetric offsets.
    const mini = PADDLE_BASE_W * 0.36;
    const offset = mini / 2 + 16;
    return [
      { x: arena.paddle.x - offset, w: mini },
      { x: arena.paddle.x + offset, w: mini },
    ];
  }
  return [{ x: arena.paddle.x, w: arena.paddle.w }];
}

function launchBall(state: DuelState, holder: DuelArena, target: DuelSide) {
  const ball = state.ball;
  ball.stuck = false;
  ball.stickT = 0;
  ball.holder = target;
  const segments = paddleSegments(state, holder.side);
  let seg = segments[0];
  for (const s of segments) if (Math.abs(ball.x - s.x) < Math.abs(ball.x - seg.x)) seg = s;
  const rel = clamp((ball.x - seg.x) / (seg.w / 2), -1, 1);
  let angle = rel * Math.PI * 0.36 + rand(-0.05, 0.05);
  const speed = ballSpeed(state) * (holder.fx.heavy > 0 ? 1.22 : 1);
  ball.vx = Math.sin(angle) * speed;
  ball.vy = (holder.side === "P" ? -1 : 1) * Math.cos(angle) * speed;
  ball.lastHit = holder.side;
  state.sfx.launch();
}

function destroyCurseBrick(state: DuelState, brick: Brick, owner: DuelSide) {
  if (brick.dead) return;
  brick.dead = true;
  const arena = arenaFor(state, owner);
  arena.bricksCleared++;
  arena.combo++;
  arena.maxCombo = Math.max(arena.maxCombo, arena.combo);
  const extra = arena.ballSkin.passive === "fortune" ? 2 : 1;
  arena.score += Math.round(10 * Math.min(5, 1 + arena.combo * 0.1)) + extra;
  // Duel tracks score and achievements only; Block Points are earned in Campaign/Siege.
  const palette = pick(CURSE_COLORS);
  addParticles(state, brick.x + brick.w / 2, brick.y + brick.h / 2, palette[0], 17);
  state.sfx.brick(arena.combo);
  state.sfx.brickNote(brick.cursed ? "cursed" : brick.kind, brick.row ?? 0, arena.combo);

  // ---- ECHO CURSE: the side that armed Echo replays ITS last curse once ----
  if(arena.echoArmed && arena.lastNegativeEffect){
    const curseKind = arena.lastNegativeEffect;
    const c = POWERS[curseKind];
    if(curseKind === "doomspreader"){
      // Doom Spreader's effect is the brick conversion itself, not just a timer
      spreadDoom(state, arena);
    } else if(curseKind === "shifter"){
      // Shifter's effect is the one-shot brick mutation, not a timer
      spreadShifter(state, arena);
    } else {
      (arena.fx as any)[curseKind] = Math.max((arena.fx as any)[curseKind], c.duration ?? 7);
    }
    state.toast = { text: `ECHO: REPEATING ${c.name}`, color: c.color, t: 1.1, side: arena.side };
    state.sfx.powerBad();
    // Consume Echo after using it - cannot recursively trigger
    arena.echoArmed = false;
  }

  // Breaking a cursed brick sends a curse to the opposing side.
  const target = opposite(owner);
  const kind = pick(DUEL_CURSES);
  state.drops.push({
    x: brick.x + brick.w / 2, y: brick.y + brick.h / 2, vy: 150, kind,
    target, dead: false, sway: Math.random() * Math.PI * 2,
  });
  state.toast = { text: target === "P" ? "CURSE INBOUND: YOU" : "CURSE SENT TO CPU", color: "#ff2ea6", t: 0.85, side: target };
}

/** Shared Doom Spreader conversion — used by both the DS pickup and the Echo replay. */
function spreadDoom(state: DuelState, arena: DuelArena) {
  // Restore the previous batch first so there is always exactly one
  // consistent conversion set (matches Engine behavior).
  for(const entry of state.doomConvertedBricks){
    const b = state.bricks.find(br => br === entry.brick);
    if(b && !b.dead && !b.armor && b.kind!=="boss"){
      b.kind = entry.originalKind;
      b.hp = entry.originalHp;
      b.maxHp = b.hp;
    }
  }
  state.doomConvertedBricks = [];
  const converted: { brick: Brick; originalKind: BrickKind; originalHp: number }[] = [];
  for(const b of state.bricks){
    if(b.dead || b.armor || b.kind==="boss") continue;
    // Duel's brick field is all "poison"-kind cursed bricks — they are the
    // ordinary bricks here, so they are eligible for conversion.
    const eligible = b.kind === "normal" || b.kind === "shielder" || (b.kind === "poison" && b.cursed);
    if(!eligible) continue;
    converted.push({ brick: b, originalKind: b.kind, originalHp: b.hp });
    b.kind = Math.random() < 0.5 ? "sniper" : "spitter";
    b.hp = 2;
    b.maxHp = 2;
    b.flash = 0.3;
  }
  arena.fx.doomspreader = 10;
  state.doomConvertedBricks = converted;
}

/** Shared Shifter conversion — mutates up to 5 random ordinary bricks into
 *  sniper/spitter shooters (permanent; unlike Doom Spreader, not reverted). */
function spreadShifter(state: DuelState, arena: DuelArena) {
  const eligible = state.bricks.filter(b =>
    !b.dead && !b.armor && b.kind !== "boss" &&
    (b.kind === "normal" || b.kind === "shielder" || (b.kind === "poison" && b.cursed))
  );
  const targets = eligible.sort(() => Math.random() - 0.5).slice(0, 5);
  for (const b of targets) {
    b.kind = Math.random() < 0.5 ? "sniper" : "spitter";
    b.hp = 2; b.maxHp = 2;
    b.cool = rand(2, 4);
    b.flash = 0.3;
  }
  arena.fx.shifter = POWERS.shifter.duration ?? 7;
  state.toast = {
    text: targets.length ? `SHIFTER: ${targets.length} BRICKS MUTATED!` : "SHIFTER: NO TARGETS",
    color: "#ff2ea6", t: 1.2, side: arena.side,
  };
}

function applyCurse(arena: DuelArena, kind: PowerKind, state: DuelState) {
  const meta = POWERS[kind];
  // Special curse implementations
  switch (kind) {
    case "jinx": {
      // JINX: apply one random short curse
      const curses = ["shrink", "poison", "gravity", "teleport", "blind", "invisible", "frag", "grease", "tiny", "twopaddle", "heavy", "ballshrink", "invert", "fast"];
      const curse = pick(curses);
      const c = POWERS[curse as PowerKind];
      (arena.fx as any)[curse] = Math.max((arena.fx as any)[curse], 7);
      // The rolled curse becomes the remembered one for Echo, not jinx itself
      arena.lastNegativeEffect = curse as PowerKind;
      state.toast = { text: `JINX: ${c.name}`, color: c.color, t: 1.1, side: arena.side };
      state.sfx.powerBad();
      break;
    }
    case "doomspreader": {
      // DOOM SPREADER: convert eligible bricks to sniper/spitter (shared helper)
      spreadDoom(state, arena);
      state.toast = { text: `DOOM SPREADER: BRICKS UPGRADED!`, color: "#8a2035", t: 1.2, side: arena.side };
      state.sfx.powerBad();
      break;
    }
    case "shifter": {
      // SHIFTER: 5 random ordinary bricks mutate into shooters (permanent)
      spreadShifter(state, arena);
      state.sfx.powerBad();
      break;
    }
    case "echo": {
      // ECHO CURSE: arm for next brick destruction; if no prior curse or un-replayable, feedback only
      if(!arena.lastNegativeEffect){
        state.toast = { text: `ECHO: NO PRIOR EFFECT`, color: "#888888", t: 0.8, side: arena.side };
        state.sfx.powerBad();
        break;
      }
      // Prevent recursion on Jinx or Echo
      if(arena.lastNegativeEffect === "jinx" || arena.lastNegativeEffect === "echo"){
        state.toast = { text: `ECHO: CANNOT REPEAT THAT`, color: "#888888", t: 1.0, side: arena.side };
        state.sfx.powerBad();
        break;
      }
      arena.fx.echo = 5;
      arena.echoArmed = true;
      const c = POWERS[arena.lastNegativeEffect];
      state.toast = { text: `ECHO ARMED: will repeat ${c.name}`, color: "#c44dff", t: 1.2, side: arena.side };
      state.sfx.powerGood();
      break;
    }
    case "echohex": {
      // ECHO HEX: spawn 5 ghost ball decoys — drift INTO the arena, away from the paddle
      // Player (bottom, y grows downward): ghosts drift up. CPU (top): ghosts drift down.
      const dirY = arena.side === "P" ? -1 : 1;
      for(let i=0;i<5;i++){
        const ghostBall: Ball = {
          x: arena.paddle.x + rand(-60, 60),
          y: arena.paddleY + dirY * rand(30, 80),
          vx: rand(-100, 100),
          vy: dirY * rand(20, 60),
          stuck: false,
          stickyT: 10, // stickyT holds the ghost's remaining life (10s)
          dead: false,
          trail: [],
        };
        state.ghostBalls.push(ghostBall);
      }
      arena.fx.echohex = 10;
      state.toast = { text: `ECHO HEX: 5 GHOST BALLS ACTIVE`, color: "#c44dff", t: 1.0, side: arena.side };
      state.sfx.powerGood();
      break;
    }
    default: {
      // Standard curses
      switch (kind) {
        case "invert": arena.fx.invert += 7; state.shake = Math.max(state.shake, 10); break;
        case "grease": arena.fx.grease += 9; break;
        case "tiny": arena.fx.tiny += 10; break;
        case "twopaddle": arena.fx.twopaddle += 10; break;
        case "heavy": arena.fx.heavy += 10; break;
        case "ballshrink": arena.fx.ballshrink += 10; break;
        case "poison": arena.fx.poison += 7; break;
        case "gravity": arena.fx.gravity += 8; break;
        case "invisible": arena.fx.invisible += 7; break;
        case "teleport": arena.fx.teleport += 7; break;
        case "blind": arena.fx.blind += 2.5; break;
        case "frag": arena.fx.frag += 8; break;
        case "fast": arena.fx.fast += 7; break;
        case "shrink": arena.fx.shrink += 8; break;
        default: arena.fx.shrink += 7; break;
      }
      state.toast = { text: `CURSED: ${meta.name}`, color: "#ff2ea6", t: 1.1, side: arena.side };
      state.sfx.powerBad();
      break;
    }
  }
  // Track last negative effect for Echo.
  // jinx already recorded its ROLLED curse; echo/echohex must not overwrite
  // the remembered effect (they aren't re-playable themselves).
  if(!meta.good && kind !== "jinx" && kind !== "echo" && kind !== "echohex"){
    arena.lastNegativeEffect = kind;
  }
}

function updateDrops(state: DuelState, dt: number) {
  for (const drop of state.drops) {
    if (drop.dead) continue;
    const target = arenaFor(state, drop.target);
    const direction = drop.target === "P" ? 1 : -1;
    drop.y += direction * drop.vy * dt;
    drop.x += Math.sin(state.t * 4 + drop.sway) * 12 * dt;
    const segments = paddleSegments(state, drop.target);
    const inside = segments.some((seg) =>
      Math.abs(drop.x - seg.x) <= seg.w / 2 + 16 &&
      drop.y + 11 >= target.paddleY && drop.y - 11 <= target.paddleY + PADDLE_H);
    if (inside) {
      drop.dead = true;
      applyCurse(target, drop.kind, state);
    } else if ((drop.target === "P" && drop.y > H + 20) || (drop.target === "O" && drop.y < -20)) {
      drop.dead = true;
    }
  }
  state.drops = state.drops.filter((drop) => !drop.dead);
}

function loseLife(state: DuelState, side: DuelSide) {
  const arena = arenaFor(state, side);
  if (arena.invuln > 0 || arena.dead) return;
  // A purchased shield absorbs this lost point instead of a life.
  if (arena.shield > 0) {
    arena.shield--;
    arena.shieldFlash = 1;
    arena.invuln = 0.9;
    arena.combo = 0;
    // Restart the Magma streak, but preserve match-long ball speed.
    state.noLossT = 0;
    state.ramp = rampFor(state);
    state.shake = Math.max(state.shake, 8);
    state.toast = { text: arena.shield > 0 ? `SHIELD BLOCKED · ${arena.shield} LEFT` : "SHIELD BROKEN", color: "#58c9ff", t: 1, side };
    state.sfx.block();
    const server = opposite(side);
    const serverArena = arenaFor(state, server);
    state.ball = makeBall(server, serverArena.paddle.x, serverArena.paddleY);
    state.ball.holder = server;
    return;
  }
  arena.lives--;
  if (side === "P") { state.magmaChargeT = 0; state.magmaT = 0; }
  // Losing a ball resets the Magma streak, not the match-long speed ramp.
  state.noLossT = 0;
  state.ramp = rampFor(state);
  arena.invuln = 0.9;
  arena.combo = 0;
  state.shake = Math.max(state.shake, 13);
  state.flash = Math.max(state.flash, 0.24);
  state.toast = { text: side === "P" ? "BALL LOST" : "CPU MISSED", color: side === "P" ? "#ff3d5a" : "#3ef2ff", t: 0.9, side };
  state.sfx.lifeLost();
  if (arena.lives > 0) {
    // The scorer serves next: the ball goes to the side that was scored on.
    const server = opposite(side);
    const serverArena = arenaFor(state, server);
    state.ball = makeBall(server, serverArena.paddle.x, serverArena.paddleY);
    state.ball.holder = server;
  }
}

function predictBallAtCpu(ball: DuelBall): number {
  const reachY = CPU_PADDLE_Y + PADDLE_H + BALL_R;
  if (ball.vy >= 0) return ball.x;
  const t = (reachY - ball.y) / ball.vy;
  if (!Number.isFinite(t) || t < 0 || t > 5) return ball.x;
  let x = ball.x + ball.vx * t;
  // fold wall bounces so steep angles are tracked accurately
  let guard = 0;
  while ((x < BALL_R || x > W - BALL_R) && guard++ < 8) {
    if (x < BALL_R) x = BALL_R + (BALL_R - x);
    if (x > W - BALL_R) x = W - BALL_R - (x - (W - BALL_R));
  }
  return x;
}

function updateAi(state: DuelState, dt: number) {
  const cpu = state.cpu;
  const ball = state.ball;
  const ballComingToCpu = !ball.stuck && ball.vy < 0;
  cpu.aiTimer -= dt;
  if (cpu.aiTimer <= 0) {
    cpu.aiTimer = state.difficulty.reaction;
    if (ballComingToCpu) {
      // Elite AI: position for counter-attack and aim for weak spots
      const projected = predictBallAtCpu(ball);
      // Add slight prediction for incoming bounces
      const targetX = projected + rand(-cpu.aiError, cpu.aiError);

      // Elite AI: try to hit bricks strategically if near bricks
      const nearestBrick = state.bricks
        .filter(b => !b.dead)
        .sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y))[0];

      if (nearestBrick && Math.hypot(nearestBrick.x - ball.x, nearestBrick.y - ball.y) < 100) {
        // Aim to hit the brick on return
        cpu.aiTarget = clamp(nearestBrick.x + nearestBrick.w/2, cpu.paddle.w / 2 + 8, W - cpu.paddle.w / 2 - 8);
      } else {
        cpu.aiTarget = clamp(targetX, cpu.paddle.w / 2 + 8, W - cpu.paddle.w / 2 - 8);
      }
    } else {
      // Ball is heading toward the player (safe window): aggressive curse avoidance and positioning
      const incomingDrop = state.drops.filter((drop) => drop.target === "O" && drop.y < 150).sort((a, b) => a.y - b.y)[0];
      if (incomingDrop && Math.abs(incomingDrop.x - cpu.paddle.x) < cpu.paddle.w * 0.75) {
        const dodge = incomingDrop.x < W / 2 ? incomingDrop.x + 120 : incomingDrop.x - 120;
        cpu.aiTarget = clamp(dodge, cpu.paddle.w / 2 + 8, W - cpu.paddle.w / 2 - 8);
      } else {
        // Drift toward ball but also stay ready to react
        const anchor = (ball.x + W / 2) * 0.5;
        cpu.aiTarget = clamp(anchor + rand(-cpu.aiError * 0.5, cpu.aiError * 0.5), cpu.paddle.w / 2 + 8, W - cpu.paddle.w / 2 - 8);
      }
    }
  }
  const step = PADDLE_SPEED * dt;
  const delta = cpu.aiTarget - cpu.paddle.x;
  cpu.paddle.x += clamp(delta, -step, step);
  cpu.paddle.vx = dt > 0 ? delta / dt : 0;
}

function updatePaddles(state: DuelState, input: { x: number | null; left?: boolean; right?: boolean }, dt: number) {
  const player = state.player;
  const inverted = player.fx.invert > 0 ? -1 : 1;
  const greased = player.fx.grease > 0;

  if (greased) {
    // Momentum: the paddle keeps drifting after the input stops.
    let targetVx = 0;
    if (input.x !== null) {
      const x = inverted < 0 ? W - input.x : input.x;
      targetVx = clamp((x - player.paddle.x) * 9, -PADDLE_SPEED, PADDLE_SPEED);
    } else {
      const direction = ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * inverted;
      targetVx = direction * PADDLE_SPEED;
    }
    player.paddle.vx += (targetVx - player.paddle.vx) * (1 - Math.exp(-(input.x !== null ? 16 : 8) * dt));
    player.paddle.vx *= Math.pow(0.55, dt); // long glide
    player.paddle.x += player.paddle.vx * dt;
  } else if (input.x !== null) {
    const x = inverted < 0 ? W - input.x : input.x;
    player.paddle.x += (x - player.paddle.x) * (1 - Math.exp(-17 * dt));
    player.paddle.vx = 0;
  } else {
    const direction = ((input.right ? 1 : 0) - (input.left ? 1 : 0)) * inverted;
    player.paddle.x += direction * PADDLE_SPEED * dt;
    player.paddle.vx = direction * PADDLE_SPEED;
  }

  updateAi(state, dt);

  for (const arena of [state.player, state.cpu]) {
    const width = PADDLE_BASE_W * (arena.fx.tiny > 0 ? 0.4 : 1) * (arena.fx.shrink > 0 ? 0.6 : 1);
    // Severe curses (tiny / shrink) snap instantly so the penalty is felt at once.
    if (Math.abs(width - arena.paddle.w) > PADDLE_BASE_W * 0.18) arena.paddle.w = width;
    else arena.paddle.w += (width - arena.paddle.w) * (1 - Math.exp(-8 * dt));
    arena.paddle.x = clamp(arena.paddle.x, arena.paddle.w / 2 + 8, W - arena.paddle.w / 2 - 8);
    arena.segX.fill(arena.paddle.x);
  }
}

function addCurseBrick(state: DuelState) {
  const alive = state.bricks.filter((brick) => !brick.dead).length;
  if (alive >= 8) return;
  for (let attempt = 0; attempt < 60; attempt++) {
    const col = Math.floor(Math.random() * COLS);
    const x = COL_X(col);
    const y = rand(126, H - 190);
    if (state.bricks.some((brick) => !brick.dead && Math.abs(brick.x - x) < COL_W * 0.85 && Math.abs(brick.y - y) < 38)) continue;
    const color = pick(CURSE_COLORS);
    const brick = B(x, y, COL_W, 24, "poison", chance(0.25) ? 2 : 1, color[0], color[1]);
    brick.cursed = true;
    state.bricks.push(brick);
    return;
  }
}

function updateBall(state: DuelState, dt: number) {
  const ball = state.ball;
  if (ball.dead) return;
  const holder = arenaFor(state, ball.holder);

  if (ball.stuck) {
    const segments = paddleSegments(state, ball.holder);
    let seg = segments[0];
    for (const s of segments) if (Math.abs(ball.x - s.x) < Math.abs(ball.x - seg.x)) seg = s;
    ball.x = seg.x;
    ball.y = ball.holder === "P" ? holder.paddleY - BALL_R - 1 : holder.paddleY + PADDLE_H + BALL_R + 1;
    ball.trail.length = 0;
    if (ball.holder === "O") {
      // The CPU serves automatically after a short beat.
      if (state.t > 0.7) launchBall(state, holder, opposite("O"));
    }
    if (ball.stickT > 0) {
      ball.stickT -= dt;
      if (ball.stickT <= 0) {
        // Sticky ball finally releases in a random direction.
        const speed = ballSpeed(state);
        const angle = rand(-Math.PI / 2.4, Math.PI / 2.4);
        ball.vx = Math.sin(angle) * speed;
        ball.vy = (ball.holder === "P" ? -1 : 1) * Math.abs(Math.cos(angle)) * speed * (Math.random() < 0.35 ? -1 : 1);
        ball.stuck = false;
        ball.holder = opposite(ball.holder);
        state.sfx.launch();
      }
    }
    return;
  }

  const speed = ballSpeed(state);
  const steps = 2;
  const step = dt / steps;
  const radius = ballRadius(state);
  for (let i = 0; i < steps; i++) {
    const magnitude = Math.hypot(ball.vx, ball.vy) || 1;
    ball.vx = ball.vx / magnitude * speed;
    ball.vy = ball.vy / magnitude * speed;
    // Heavy ball: falls faster and is pulled toward the middle of the court.
    if (state.player.fx.heavy > 0 || state.cpu.fx.heavy > 0) ball.vy += 210 * step;
    ball.x += ball.vx * step;
    ball.y += ball.vy * step;

    if (ball.x < radius) { ball.x = radius; ball.vx = Math.abs(ball.vx); state.sfx.wall(); }
    if (ball.x > W - radius) { ball.x = W - radius; ball.vx = -Math.abs(ball.vx); state.sfx.wall(); }
    // Teleport curse: ball randomly teleports instead of bouncing off walls
    const arena = ball.holder === "P" ? state.player : state.cpu;
    if (arena.fx.teleport > 0 && Math.random() < 0.35) {
      ball.x = rand(radius + 20, W - radius - 20);
      ball.y = rand(radius + 20, H * 0.8);
      const ang = rand(0, Math.PI * 2);
      const sp = ballSpeed(state);
      ball.vx = Math.cos(ang) * sp;
      ball.vy = Math.sin(ang) * sp;
      state.sfx.warp();
    }

    // CPU paddle (top) — returns the ball downward.
    if (ball.vy < 0 && ball.y - radius <= CPU_PADDLE_Y + PADDLE_H) {
      const segments = paddleSegments(state, "O");
      const hit = segments.find((seg) => Math.abs(ball.x - seg.x) <= seg.w / 2 + radius);
      if (hit) {
        ball.y = CPU_PADDLE_Y + PADDLE_H + radius + 1;
        launchBall(state, arenaFor(state, "O"), "P");
        state.cpu.combo++;
        state.cpu.maxCombo = Math.max(state.cpu.maxCombo, state.cpu.combo);
        state.cpu.hitFlash = 1;
        state.cpu.score += 15;
        bumpRally(state);
      } else {
        loseLife(state, "O");
        return;
      }
    }
    // Player paddle (bottom) — returns the ball upward.
    if (ball.vy > 0 && ball.y + radius >= PADDLE_Y) {
      const segments = paddleSegments(state, "P");
      const hit = segments.find((seg) => Math.abs(ball.x - seg.x) <= seg.w / 2 + radius);
      if (hit) {
        ball.y = PADDLE_Y - radius - 1;
        launchBall(state, arenaFor(state, "P"), "O");
        state.player.combo++;
        state.player.maxCombo = Math.max(state.player.maxCombo, state.player.combo);
        state.player.hitFlash = 1;
        state.player.score += 15;
        bumpRally(state);
      } else {
        loseLife(state, "P");
        return;
      }
    }

    // Cursed bricks.
    for (const brick of state.bricks) {
      if (brick.dead) continue;
      const cx = clamp(ball.x, brick.x, brick.x + brick.w);
      const cy = clamp(ball.y, brick.y, brick.y + brick.h);
      const dx = ball.x - cx;
      const dy = ball.y - cy;
      if (dx * dx + dy * dy > (radius + 1) ** 2) continue;
      const striker = ball.lastHit;
      // Magma-enhanced damage (99) applies only to non-boss bricks
      brick.hp -= state.magmaT > 0 && brick.kind !== "boss" ? 99 : 1;
      brick.flash = 0.14;
      if (brick.hp <= 0) destroyCurseBrick(state, brick, striker);
      else state.sfx.armor();
      // NO ricochet: the ball punches straight through and keeps travelling
      // toward the rival paddle while the curse flies at them.
      break;
    }
  }
  ball.trail.push({ x: ball.x, y: ball.y });
  if (ball.trail.length > 9) ball.trail.shift();
}

export function updateVersus(state: DuelState, dt: number, input: { x: number | null; click: boolean; left?: boolean; right?: boolean }) {
  if (state.ended) return;
  state.t += dt;
  state.flash = Math.max(0, state.flash - dt * 2);
  state.shake = Math.max(0, state.shake - dt * 30);
  if (state.toast) { state.toast.t -= dt; if (state.toast.t <= 0) state.toast = null; }

  state.noLossT += dt;
  const previousRamp = state.ramp;
  state.ramp = rampFor(state);
  if (state.ramp > previousRamp + 0.001) {
    state.toast = { text: `BALL SPEED +${Math.round((state.ramp - 1) * 100)}%`, color: "#ffd23e", t: 0.9, side: "P" };
  }
  for (const arena of [state.player, state.cpu]) {
    arena.invuln = Math.max(0, arena.invuln - dt);
    arena.hitFlash = Math.max(0, arena.hitFlash - dt * 3.2);
    arena.shieldFlash = Math.max(0, arena.shieldFlash - dt * 2.5);
    for (const key of Object.keys(arena.fx) as (keyof FxState)[]) arena.fx[key] = Math.max(0, arena.fx[key] - dt);
  }
  // Doom Spreader expiry: restore converted bricks
  // Track doomspreader timer on arena.fx.doomspreader (decremented in the fx loop above)
  if(state.doomConvertedBricks.length > 0){
    const anyDoom = [state.player, state.cpu].some(a => a.fx.doomspreader > 0);
    if(!anyDoom){
      for(const entry of state.doomConvertedBricks){
        const b = state.bricks.find(br => br === entry.brick);
        if(b && !b.dead && !b.armor && b.kind!=="boss"){
          b.kind = entry.originalKind;
          b.hp = entry.originalHp;
          b.maxHp = b.hp;
        }
      }
      state.toast = { text: "DOOM SPREADER EXPIRED", color: "#8a2035", t: 0.8, side: "P" };
      state.doomConvertedBricks = [];
    }
  }
  // Echo Curse: disarm when the 5s fx timer expires
  for(const arena of [state.player, state.cpu]){
    if(arena.echoArmed && arena.fx.echo <= 0){
      arena.echoArmed = false;
    }
  }
  // Ghost balls from Echo Hex
  for(let i = state.ghostBalls.length - 1; i >= 0; i--){
    const ghost = state.ghostBalls[i];
    if(ghost.dead || ghost.y < -50 || ghost.y > H + 50){
      ghost.dead = true;
      state.ghostBalls.splice(i, 1);
      continue;
    }
    if(ghost.stickyT > 0){
      // stickyT holds the ghost's remaining life; count it down
      ghost.stickyT -= dt;
      if(ghost.stickyT <= 0){
        ghost.dead = true;
        state.ghostBalls.splice(i, 1);
        continue;
      }
    }
    ghost.y += ghost.vy * dt;
    ghost.x += ghost.vx * dt;
    // Ghost ball drifts randomly, slightly affected by gravity
    if(Math.random() < 0.3) ghost.vx += rand(-30, 30) * dt;
    ghost.vy += 80 * dt; // gentle downward drift
  }
  // MAGMA BALL: 30s without the player losing a life -> 10s of Magma Ball
  if (state.magmaT > 0) {
    state.magmaT = Math.max(0, state.magmaT - dt);
    if (Math.random() < 0.65 && !state.ball.stuck) addParticles(state, state.ball.x, state.ball.y, "#ff6a1f", 2);
  } else if (!state.ball.stuck) {
    state.magmaChargeT += dt;
    if (state.magmaChargeT >= MAGMA_CHARGE_TIME) {
      state.magmaChargeT = 0;
      state.magmaT = MAGMA_DURATION;
      state.shake = Math.max(state.shake, 10);
      state.toast = { text: "MAGMA BALL!", color: "#ff6a1f", t: 1.4, side: "P" };
      state.sfx.ignite();
      addParticles(state, state.ball.x, state.ball.y, "#ff6a1f", 24);
    }
  }

  updateDrops(state, dt);
  updatePaddles(state, input, dt);

  // Player serves the single ball.
  if (input.click && state.ball.stuck && state.ball.holder === "P") {
    launchBall(state, arenaFor(state, "P"), "O");
  }

  state.spawnT -= dt;
  if (state.spawnT <= 0) {
    addCurseBrick(state);
    state.spawnT = state.difficulty.curseInterval * rand(0.85, 1.15);
  }

  updateBall(state, dt);

  for (const particle of state.particles) {
    particle.life -= dt; particle.x += particle.vx * dt; particle.y += particle.vy * dt; particle.vy += particle.grav * dt;
    if (particle.life <= 0) particle.dead = true;
  }
  state.particles = state.particles.filter((particle) => !particle.dead);

  if (state.player.lives <= 0) { state.player.dead = true; state.ended = "O"; }
  else if (state.cpu.lives <= 0) { state.cpu.dead = true; state.ended = "P"; }
  if (state.ended) {
    state.results = { playerRows: 0, cpuRows: 0, bricksP: state.player.bricksCleared,
      bricksO: state.cpu.bricksCleared, winner: state.ended };
    state.sfx.clear();
  }
}

export function checkGarbageRow(_state: DuelState) {
  // Curse bricks replace the old garbage-row mechanic in Duel.
}


function drawBrick(ctx: CanvasRenderingContext2D, brick: Brick, t: number) {
  const alpha = 0.72 + Math.sin(t * 5 + brick.seed) * 0.1;
  ctx.fillStyle = brick.color; rr(ctx, brick.x, brick.y, brick.w, brick.h, 4); ctx.fill();
  ctx.fillStyle = `rgba(255,255,255,${alpha * 0.22})`; ctx.fillRect(brick.x + 2, brick.y + 2, brick.w - 4, 3);
  ctx.strokeStyle = `rgba(255,46,166,${0.55 + Math.sin(t * 9 + brick.seed) * 0.32})`;
  ctx.lineWidth = 2; rr(ctx, brick.x + 1, brick.y + 1, brick.w - 2, brick.h - 2, 4); ctx.stroke();
  ctx.font = '9px "Press Start 2P", monospace'; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillStyle = "#fff0ff"; ctx.fillText(brick.hp > 1 ? "!" : "×", brick.x + brick.w / 2, brick.y + brick.h / 2 + 1);
  if (brick.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${Math.min(0.85, brick.flash * 5)})`; rr(ctx, brick.x, brick.y, brick.w, brick.h, 4); ctx.fill(); }
}

function drawPaddle(ctx: CanvasRenderingContext2D, state: DuelState, side: DuelSide) {
  const arena = arenaFor(state, side);
  const def = paddleDef(arena.paddleSkin.id);
  for (const seg of paddleSegments(state, side)) {
    drawPaddleSkin(ctx, def.id, seg.x - seg.w / 2, arena.paddleY, seg.w, PADDLE_H, {
      t: state.t,
      hit: arena.hitFlash,
      combo: arena.combo,
      mult: 1 + arena.combo * 0.1,
      side,
      vx: arena.paddle.vx,
    });
  }
  // curse status markers under/over the paddle
  const tag = arena.fx.twopaddle > 0 ? "SPLIT" : arena.fx.tiny > 0 ? "TINY" : "";
  if (tag) {
    ctx.font = '6px "Press Start 2P", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = tag === "SPLIT" ? "#ff4d6d" : "#ff9d2e";
    ctx.fillText(tag, arena.paddle.x, arena.side === "P" ? arena.paddleY - 8 : arena.paddleY + PADDLE_H + 10);
  }
  if (arena.fx.poison > 0) {
    ctx.fillStyle = "#58ff9b";
    for (let i = 0; i < 5; i++) {
      const px = arena.paddle.x - arena.paddle.w / 2 + 7 + (arena.paddle.w - 14) * i / 4;
      ctx.beginPath();
      ctx.arc(px, arena.side === "P" ? arena.paddleY + 2 : arena.paddleY + PADDLE_H - 2, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (arena.fx.grease > 0) {
    ctx.fillStyle = "rgba(255,210,62,0.6)";
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(arena.paddle.x - arena.paddle.w / 2 + 8 + i * (arena.paddle.w - 16) / 3,
        arena.side === "P" ? arena.paddleY + PADDLE_H / 2 : arena.paddleY + PADDLE_H / 2, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawHealth(
  ctx: CanvasRenderingContext2D, arena: DuelArena, x: number, y: number,
  width: number, height: number, t: number, mirror: boolean,
) {
  const slots = 5;
  const gap = 3;
  const segW = (width - gap * (slots - 1)) / slots;
  const tint = arena.side === "P" ? "#3ef2ff" : "#ff3d5a";
  const critical = arena.lives <= 1;
  for (let i = 0; i < slots; i++) {
    const slot = mirror ? slots - 1 - i : i;
    const sx = x + slot * (segW + gap);
    const filled = i < arena.lives;
    ctx.fillStyle = filled
      ? critical
        ? `rgba(255,61,90,${0.55 + 0.45 * Math.abs(Math.sin(t * 7))})`
        : tint
      : "rgba(255,255,255,0.09)";
    rr(ctx, sx, y, segW, height, 2);
    ctx.fill();
    if (filled && !critical) {
      ctx.fillStyle = "rgba(255,255,255,0.34)";
      ctx.fillRect(sx + 1, y + 1, segW - 2, 1);
    }
  }
}

function drawArenaHud(ctx: CanvasRenderingContext2D, state: DuelState) {
  const y = HUD_Y;
  const panel = ctx.createLinearGradient(0, y, 0, H);
  panel.addColorStop(0, "rgba(6,10,26,0.96)");
  panel.addColorStop(1, "rgba(3,5,14,0.99)");
  ctx.fillStyle = panel;
  ctx.fillRect(0, y, W, HUD_H);

  const hairline = ctx.createLinearGradient(0, y, W, y);
  hairline.addColorStop(0, "rgba(255,61,90,0.85)");
  hairline.addColorStop(0.5, "rgba(255,255,255,0.22)");
  hairline.addColorStop(1, "rgba(62,242,255,0.85)");
  ctx.fillStyle = hairline;
  ctx.fillRect(0, y, W, 2);

  ctx.textBaseline = "middle";

  ctx.font = '8px "Press Start 2P", monospace';
  ctx.textAlign = "left";
  ctx.fillStyle = "#ff3d5a";
  ctx.fillText("CPU", 16, y + 12);
  drawHealth(ctx, state.cpu, 62, y + 7, 132, 9, state.t, false);
  ctx.font = '9px "Press Start 2P", monospace';
  ctx.fillStyle = "#ffd6dd";
  ctx.fillText(Math.floor(state.cpu.score).toLocaleString(), 62, y + 25);
  ctx.font = '6px "Press Start 2P", monospace';
  ctx.fillStyle = state.cpu.shield > 0 ? "#58c9ff" : "rgba(88,201,255,0.25)";
  ctx.fillText(`SHIELD ${state.cpu.shield}`, 62, y + 33);

  ctx.font = '8px "Press Start 2P", monospace';
  ctx.textAlign = "right";
  ctx.fillStyle = "#3ef2ff";
  ctx.fillText("YOU", W - 16, y + 12);
  drawHealth(ctx, state.player, W - 194, y + 7, 132, 9, state.t, true);
  ctx.font = '9px "Press Start 2P", monospace';
  ctx.fillStyle = "#d6f7ff";
  ctx.fillText(Math.floor(state.player.score).toLocaleString(), W - 62, y + 25);
  ctx.textAlign = "right";
  ctx.font = '6px "Press Start 2P", monospace';
  ctx.fillStyle = state.player.shield > 0 ? "#58c9ff" : "rgba(88,201,255,0.25)";
  ctx.fillText(`SHIELD ${state.player.shield}`, W - 62, y + 33);

  ctx.textAlign = "center";
  const minutes = Math.floor(state.t / 60);
  const seconds = Math.floor(state.t % 60);
  ctx.font = '7px "Press Start 2P", monospace';
  ctx.fillStyle = state.difficulty.color;
  ctx.fillText(`${state.difficulty.label}`, W / 2, y + 10);
  ctx.font = '6px "Press Start 2P", monospace';
  ctx.fillStyle = "rgba(200,212,245,0.8)";
  ctx.fillText(
    `${minutes}:${String(seconds).padStart(2, "0")}  ·  ${state.magmaT > 0 ? `MAGMA! ${Math.ceil(state.magmaT)}s` : `MAGMA ${Math.max(0, Math.ceil(MAGMA_CHARGE_TIME - state.magmaChargeT))}s`}  ·  ${state.bricks.filter((brick) => !brick.dead).length} CURSED BRICKS`,
    W / 2, y + 24,
  );
}

function activeCurses(state: DuelState): string {
  const labels: string[] = [];
  for (const arena of [state.player, state.cpu]) {
    const fx = arena.fx;
    if (fx.invert > 0) labels.push("INVERT");
    if (fx.grease > 0) labels.push("GREASE");
    if (fx.tiny > 0) labels.push("TINY");
    if (fx.twopaddle > 0) labels.push("SPLIT");
    if (fx.echohex > 0) labels.push("ECHO HEX");
    if (fx.heavy > 0) labels.push("HEAVY");
    if (fx.ballshrink > 0) labels.push("SMALL BALL");
    if (fx.blind > 0) labels.push("BLIND");
    if (fx.frag > 0) labels.push("FRAG");
    if (fx.poison > 0) labels.push("POISON");
  }
  return labels.slice(0, 4).join(" · ");
}

export function drawVersus(ctx: CanvasRenderingContext2D, state: DuelState) {
  ctx.fillStyle = "#04060f"; ctx.fillRect(0, 0, W, H);
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "rgba(255,61,90,0.09)"); bg.addColorStop(0.48, "rgba(8,12,28,0)"); bg.addColorStop(1, "rgba(62,242,255,0.1)");
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(62,242,255,0.045)"; ctx.lineWidth = 1; ctx.beginPath();
  for (let x = 48; x < W; x += 48) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
  for (let y = 48; y < H; y += 48) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
  ctx.stroke();

  ctx.save();
  if (state.shake > 0) ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  for (const brick of state.bricks) if (!brick.dead) drawBrick(ctx, brick, state.t);
  for (const drop of state.drops) {
    const meta = POWERS[drop.kind];
    ctx.fillStyle = "rgba(20,5,30,0.94)"; rr(ctx, drop.x - 16, drop.y - 12, 32, 24, 5); ctx.fill();
    ctx.strokeStyle = "#ff2ea6"; ctx.lineWidth = 2; rr(ctx, drop.x - 16, drop.y - 12, 32, 24, 5); ctx.stroke();
    ctx.font = '7px "Press Start 2P", monospace'; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = meta.color; ctx.fillText(meta.tag, drop.x, drop.y + 1);
  }

  const ball = state.ball;
  const radius = ballRadius(state);
  for (let i = 0; i < ball.trail.length; i++) {
    const point = ball.trail[i]; const fraction = (i + 1) / ball.trail.length;
    ctx.globalAlpha = fraction * 0.34;
    ctx.fillStyle = ball.lastHit === "P" ? "#3ef2ff" : "#ff3d5a";
    ctx.beginPath(); ctx.arc(point.x, point.y, radius * fraction, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  const heavy = state.player.fx.heavy > 0 || state.cpu.fx.heavy > 0;
  drawBallSkin(ctx, state.player.ballSkin.id, ball.x, ball.y, radius, {
    t: state.t, side: ball.lastHit, fire: state.magmaT > 0 || heavy, hit: 0 },
  );
  if (heavy) {
    ctx.strokeStyle = "rgba(255,255,255,0.6)"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(ball.x, ball.y, radius + 2, 0, Math.PI * 2); ctx.stroke();
  }
  if (ball.stuck) {
    ctx.strokeStyle = `rgba(255,210,62,${0.5 + 0.4 * Math.sin(state.t * 8)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(ball.x, ball.y, radius + 6, 0, Math.PI * 2); ctx.stroke();
  }

  // Draw ghost balls from Echo Hex (semi-transparent, no trail)
  const ghostRadius = ballRadius(state) * 0.85;
  for(const ghost of state.ghostBalls){
    if(ghost.dead) continue;
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = "#c44dff";
    ctx.beginPath(); ctx.arc(ghost.x, ghost.y, ghostRadius, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }

  drawPaddle(ctx, state, "O");
  drawPaddle(ctx, state, "P");

  for (const particle of state.particles) {
    ctx.globalAlpha = Math.max(0, particle.life / particle.max); ctx.fillStyle = particle.color;
    ctx.fillRect(particle.x, particle.y, particle.size, particle.size);
  }
  ctx.globalAlpha = 1;

  for (const arena of [state.cpu, state.player]) if (arena.fx.blind > 0) {
    ctx.fillStyle = "rgba(0,0,4,0.8)"; ctx.fillRect(0, 0, W, H);
    for (const point of [state.ball]) {
      const g = ctx.createRadialGradient(point.x, point.y, 4, point.x, point.y, 62);
      g.addColorStop(0, "rgba(0,0,0,1)"); g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalCompositeOperation = "destination-out"; ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(point.x, point.y, 62, 0, Math.PI * 2); ctx.fill(); ctx.globalCompositeOperation = "source-over";
    }
  }
  ctx.restore();

  // Curse readout strip under the top bar.
  const curses = activeCurses(state);
  if (curses) {
    ctx.font = '7px "Press Start 2P", monospace';
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(255,46,166,0.9)";
    ctx.fillText(`ACTIVE CURSES: ${curses}`, W / 2, 26);
  }

  drawArenaHud(ctx, state);
  if (state.toast) {
    // Position based on layout preference
    // Desktop: helpful at center, curse at center-right
    // Mobile: all messages at center (original behavior)
    const isCurseMessage = (): boolean => {
      const text = (state.toast?.text ?? "").toUpperCase();
      // Curse-related keywords
      if (text.includes("CURSE:") || text.includes("GREASED") || text.includes("POISON") ||
          text.includes("TELEPORT") || text.includes("BLIND") || text.includes("INVERTED") ||
          text.includes("SHRINK") || text.includes("SHIELD DOWN") || text.includes("STUNNED") ||
          text.includes("SLIDE") || text.includes("PRANK BALL CURSE") || text.includes("PADDLE GREASED")) return true;
      return false;
    };
    const y = state.toast.side === "P" ? H - 104 : 84;
    const xPos = state.layout === "desktop"
      ? (isCurseMessage() ? W - 120 : W / 2)
      : W / 2;
    ctx.font = '10px "Press Start 2P", monospace'; ctx.textAlign = "center";
    ctx.shadowColor = state.toast.color; ctx.shadowBlur = 12; ctx.fillStyle = state.toast.color;
    ctx.fillText(state.toast.text, xPos, y); ctx.shadowBlur = 0;
  }
  if (state.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${state.flash * 0.3})`; ctx.fillRect(0, 0, W, H); }
}

export function endVersus(state: DuelState) {
  return {
    winner: (state.ended ?? "P") as DuelSide,
    playerWins: state.ended === "P",
    rows: { P: 0, O: 0 },
    bricks: { P: state.player.bricksCleared, O: state.cpu.bricksCleared },
  };
}
