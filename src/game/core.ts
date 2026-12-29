// ---------------------------------------------------------------------------
// Block Buster — core types, constants and data
// ---------------------------------------------------------------------------

// World resolution: picked ONCE at module load from the platform UA.
// Mobile (Android/iOS) → 540×960 portrait world. Desktop → 960×620 landscape.
// No mid-match world switching: rotation or resize keeps the loaded world.
export const MOBILE = typeof navigator !== "undefined"
  && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent || "");
export const W = MOBILE ? 540 : 960;
export const H = MOBILE ? 960 : 620;
// Paddle centerline at 85% of logical game height (15% from bottom edge)
export const PADDLE_Y = Math.round(0.85 * H);
export const SHIELD_Y = PADDLE_Y - 30; // barrier line ABOVE the paddle so it intercepts incoming fire
export const HELPER_Y = PADDLE_Y - 54; // rescue paddle sits above the main paddle
export const PADDLE_H = 16;
// Paddle size/speed scale with field width (SC=1 on desktop → byte-identical):
// keeps the SAME relative presence (88/960 = 49/540 field-width fraction)
// and responsiveness (660/960 = 371/540 field-widths/s). Not a difficulty multiplier.
export const SC = W / 960;
export const PADDLE_BASE_W = Math.round(88 * SC);   // 88 desktop / 49 mobile
export const PADDLE_SPEED = Math.round(660 * SC);   // 660 desktop / 371 mobile
// Power-up fall: height-proportional so it traverses the field in the same
// relative time (110/620 = 170/960). 110 desktop / 170 mobile.
export const POWERUP_FALL = Math.round(110 * H / 620);
export const BALL_R = 6;
export const MAX_HEAT = 7;
export const FIRE_DURATION = 10;
/** Magma Ball: auto-activates after 30 seconds of play without losing a life. */
export const MAGMA_CHARGE_TIME = 30;
export const MAGMA_DURATION = 10;
export const BOSS_LASER_DURATION = 0.7; // Boss laser attack duration before vanishing
export const BOSS_MOCK_DURATION = 3.0; // How long boss mock shows
export const MAX_BALLS = 14;
export const MAX_PARTICLES = 420;

export type Mode = "campaign" | "survival" | "daily" | "weekly" | "custom" | "versus";
export type Screen = "menu" | "playing" | "paused" | "levelclear" | "gameover" | "victory" | "builder";
export type DuelDifficulty = "noob" | "rookie" | "ace" | "pro" | "elite";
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
}
export const SKILL_DEFS: {id:string;name:string;desc:string;color:string;cost:number;tag:string;costGems?:number}[] = [
  {id:"shield", name:"SHIELD", desc:"Absorbs one enemy shot. Blocks bullets and laser walls.", color:"#58c9ff", cost:620, costGems:3, tag:"SD"},
  {id:"thunder", name:"THUNDER BALL", desc:"Ball crackles with electricity. On brick hit, flashes white-blue and chains lightning between nearby bricks.", color:"#ffe95c", cost:640, costGems:4, tag:"TD"},
  {id:"blackhole", name:"BLACK HOLE", desc:"One-time wipeout. Forms at playfield center, pulls in nearby bricks and projectiles, then collapses in a shockwave.", color:"#9b4dff", cost:720, costGems:5, tag:"BH"},
  {id:"cannon", name:"CANNON BALL", desc:"Fire an explosive shell from your paddle. Damages bricks and bosses.", color:"#ffb02e", cost:660, costGems:4, tag:"CN"},
  {id:"burst", name:"BURST WAVE", desc:"Expanding ring clears nearby enemy projectiles and damages bricks.", color:"#3ef2ff", cost:680, costGems:3, tag:"BW"},
  {id:"beam", name:"LASER BEAM", desc:"Vertical beam vaporizes everything in a column. Destroys reinforced blocks.", color:"#ff5ad1", cost:700, costGems:5, tag:"LZ"},
  {id:"hex", name:"HEX SHIELD", desc:"Projects a hexagonal barrier around your paddle that absorbs 3 enemy shots and suicide-fragment impacts. Your ball passes through it freely. Clears at level end.", color:"#58e0ff", cost:750, costGems:5, tag:"HX"},
];

/** Maximum charges a single skill can hold. */
export const MAX_SKILL_CHARGES = 7;

export type BrickKind =
  | "normal"
  | "poison"
  | "armor"
  | "boss"
  | "spitter"
  | "sniper"
  | "shielder"
  | "suicide"
  | "healer";

export type BossId = "titan" | "viper" | "matriarch" | "colossus" | "eclipse" | "prism" | "glitch" | "gridbreaker" | "berserker";

export type MapId = "void" | "volcano" | "nebula" | "ice" | "crystal" | "factory" | "organic" | "abyss";

export const MAPS: Record<MapId, {name:string; subtitle:string; colors:[string,string]; particles:string}> = {
  void:     {name:"EVENT HORIZON", subtitle:"Near a Black Hole", colors:["#0a001f","#1a0033"], particles:"stardust"},
  volcano:  {name:"MAGMA CORE", subtitle:"Active Volcano", colors:["#2a0a00","#4a1000"], particles:"ember"},
  nebula:   {name:"NEBULA DRIFT", subtitle:"Cosmic Cloud", colors:["#0d1a2e","#1a2e4a"], particles:"gas"},
  ice:      {name:"FROZEN WASTES", subtitle:"Eternal Winter", colors:["#001a2e","#002e4a"], particles:"ice"},
  crystal:  {name:"CRYSTAL CAVERN", subtitle:"Geode Interior", colors:["#1a002e","#2e004a"], particles:"shard"},
  factory:  {name:"AUTOMATED FOUNDRY", subtitle:"Industrial Zone", colors:["#1a1a1a","#2a2a2a"], particles:"spark"},
  organic:  {name:"LIVING HIVE", subtitle:"Biological Sector", colors:["#1a0a00","#2e1a00"], particles:"spore"},
  abyss:    {name:"THE ABYSS", subtitle:"Deep Space Void", colors:["#00000a","#00001a"], particles:"void"},
};

export interface Brick {
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  kind: BrickKind;
  bossId?: BossId;
  armor: boolean;
  cursed: boolean;
  dead: boolean;
  row: number;
  col: number;
  flash: number;
  seed: number;
  cool: number;
  move: { baseY: number; amp: number; speed: number; ph: number } | null;
  color: string;
  edge: string;
  /** Armor vulnerability window: when > 0, HP is temporarily reduced to 1 for visual/glow effect */
  armorGlowT?: number;
  /** Original HP of armor brick, stored when vulnerability window triggers */
  armorOriginalHp?: number;
}

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  stuck: boolean;
  stickyT: number;
  dead: boolean;
  trail: { x: number; y: number }[];
  ghost?: boolean; // ghost ball from Echo Hex - cannot damage bricks, paddle, or projectiles
  /** Track which brick was last hit to prevent multi-damage from enlarged collision on shielders */
  lastHitBrick?: Brick;
  /** Echo Hex phase balls pass through bricks (but still hit paddle) */
  phasesThroughBricks?: boolean;
}

export type PowerKind =
  | "wide"
  | "multi"
  | "slow"
  | "magnet"
  | "freeze"
  | "trajectory"
  | "life"
  | "bomb"
  | "split"
  | "sticky"
  | "fast"
  | "shrink"
  | "poison"
  | "gravity"
  | "invisible"
  | "teleport"
  | "blind"
  | "invert"
  | "frag"
  | "shield"
  | "thunder"
  | "blackhole"
  | "toxic"
  | "burst"
  | "cannon"
  | "beam"
  | "drill"
  | "acid"
  | "chain"
  | "meteor"
  | "bbomb"
  | "tag"
  | "golden"
  | "armorbreaker"
  | "igniter"
  | "hammer"
  | "helper"
  | "hex"
  | "grease"
  | "tiny"
  | "twopaddle"
  | "heavy"
  | "ballshrink"
  // New curse effects
  | "jinx"
  | "doomspreader"
  | "echo"
  | "echohex"
  | "shifter";

export type Rarity = "common" | "rare" | "epic";

export interface PowerUp {
  x: number;
  y: number;
  vy: number;
  kind: PowerKind;
  dead: boolean;
  sway: number;
}

export interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  kind: "spit" | "snipe" | "boss";
  reflected?: boolean;
  player?: boolean;
  explosive?: boolean;
  grease?: boolean;
  stun?: boolean;
  fake?: boolean; // fake ball decoy - visually similar to real ball, applies grease curse
  slow?: number;  // slow curse duration in seconds when hit by fake ball
  greaseDur?: number; // grease curse duration in seconds when hit by fake ball
  dead: boolean;
  age?: number; // seconds since spawn
  maxAge?: number; // maximum lifetime
  /** Homing/curvature factor for vexriftShard - 0 = straight, higher = more curved */
  curve?: number;
  /** When true, projectile splits into smaller projectiles on brick hit */
  split?: boolean;
  /** When true, projectile is from a Vexrift helper - cannot damage boss but can damage player */
  fromHelper?: boolean;
  /** When true, projectile is from a summoned boss (Colossus Phase 3) - cannot damage main boss but can damage player */
  fromSummoned?: boolean;
  /** Downward acceleration (px/s^2) — sniper "falls straight" bolts gain random gravity on spawn */
  fall?: number;
}

export interface Beam { x: number; w: number; t: number; max: number; dead: boolean; fromHelper?: boolean; fromSummoned?: boolean; }
export interface Arc { x1: number; y1: number; x2: number; y2: number; t: number; dead: boolean; grease?: boolean; warnAt?: number; }
export interface Meteor { x: number; y: number; warn: number; dead: boolean; }
export interface Mark { brick: Brick; t: number; }

export interface Fragment {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  dead: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  grav: number;
  kind: "rect" | "dot";
  dead: boolean;
}

export interface Cloud {
  x: number;
  y: number;
  r: number;
  t: number;
  acid?: boolean;
  dead: boolean;
}

export interface Wave {
  x: number;
  y: number;
  r: number;
  maxR: number;
  t: number;
  maxT: number;
  dead: boolean;
}

export interface Laser {
  x: number;
  w: number;
  t: number;       // total remaining time
  warn: number;    // warning phase time
  active: boolean; // whether the laser is actively firing
  dead: boolean;
  duration?: number; // custom duration for boss lasers (defaults to t when active)
  applyTilt?: boolean; // apply tilt effect on paddle hit
  warnStart?: number;  // time at which warning should start (for sequential lasers)
  targetRevisit?: boolean; // re-evaluate target when warning begins
  warnStartReached?: boolean; // has warnStart been reached
}

export interface Star {
  x: number;
  y: number;
  s: number;
  ph: number;
}

export interface PowerMeta {
  name: string;
  tag: string;
  color: string;
  good: boolean;
  duration?: number; // seconds, default 7
}

export const POWERS: Record<PowerKind, PowerMeta> = {
  wide: { name: "WIDE PADDLE", tag: "W", color: "#3ef2ff", good: true, duration: 7 },
  multi: { name: "MULTI-BALL", tag: "M3", color: "#ff4d6d", good: true, duration: 7 },
  slow: { name: "SLOW-MO", tag: "SL", color: "#58ff9b", good: true, duration: 7 },
  magnet: { name: "MAGNET", tag: "MG", color: "#ffd23e", good: true, duration: 7 },
  freeze: { name: "FREEZE", tag: "FZ", color: "#b96bff", good: true, duration: 7 },
  trajectory: { name: "TRAJECTORY", tag: "TR", color: "#ff2ea6", good: true, duration: 999999 },
  life: { name: "EXTRA LIFE", tag: "+1", color: "#7cff4d", good: true, duration: 7 },
  bomb: { name: "SCORE BOMB", tag: "SB", color: "#4d9dff", good: true, duration: 7 },
  split: { name: "SPLIT BALL", tag: "SP", color: "#ff5ad1", good: true, duration: 7 },
  sticky: { name: "PRANK BALL", tag: "ST", color: "#9be8ff", good: true, duration: 7 },
  fast: { name: "FAST BALL", tag: "F!", color: "#ff7a2e", good: false, duration: 7 },
  shrink: { name: "SHRINK", tag: "SH", color: "#ff4d4d", good: false, duration: 7 },
  poison: { name: "POISON PADDLE", tag: "PO", color: "#4dff7c", good: false, duration: 7 },
  gravity: { name: "GRAVITY", tag: "GV", color: "#ffa02e", good: false, duration: 7 },
  invisible: { name: "INVISIBLE", tag: "INV", color: "#9aa7ff", good: false, duration: 7 },
  teleport: { name: "TELEPORT", tag: "TP", color: "#ff2ea6", good: false, duration: 7 },
  blind: { name: "BLIND SPOT", tag: "BD", color: "#8a93a8", good: false, duration: 7 },
  invert: { name: "INVERTED", tag: "IN", color: "#ff8833", good: false, duration: 7 },
  frag: { name: "FRAGMENTED", tag: "FR", color: "#c46bff", good: false, duration: 7 },
  shield: { name: "SHIELD", tag: "SD", color: "#58c9ff", good: true, duration: 7 },
  thunder: { name: "THUNDER BALL", tag: "TD", color: "#ffe95c", good: true, duration: 7 },
  blackhole: { name: "BLACK HOLE", tag: "BH", color: "#9b4dff", good: true, duration: 2.5 },
  toxic: { name: "TOXIC CLOUD", tag: "TX", color: "#8dff4d", good: true, duration: 7 },
  burst: { name: "BURST WAVE", tag: "BW", color: "#3ef2ff", good: true, duration: 7 },
  cannon: { name: "CANNONBALL", tag: "CN", color: "#ffb02e", good: true, duration: 7 },
  beam: { name: "LASER BEAM", tag: "LZ", color: "#ff5ad1", good: true, duration: 7 },
  drill: { name: "DRILL BIT", tag: "DR", color: "#b0bcd8", good: true, duration: 7 },
  acid: { name: "ACID BLOB", tag: "AC", color: "#9dff3e", good: true, duration: 7 },
  chain: { name: "CHAIN LIGHTNING", tag: "CL", color: "#7ef0ff", good: true, duration: 7 },
  meteor: { name: "METEOR STRIKE", tag: "MT", color: "#ff6a1f", good: true, duration: 7 },
  bbomb: { name: "BOUNCING BOMB", tag: "BB", color: "#ff4d6d", good: true, duration: 7 },
  tag: { name: "TAG & MARK", tag: "TG", color: "#ffd23e", good: true, duration: 7 },
  golden: { name: "GOLDEN TOUCH", tag: "GT", color: "#ffcf4d", good: true, duration: 7 },
  armorbreaker: { name: "ARMOR BREAKER", tag: "AB", color: "#58c9ff", good: true, duration: 7 },
  igniter: { name: "COMBO IGNITER", tag: "CI", color: "#ff9d2e", good: true, duration: 7 },
  hammer: { name: "HAMMER SMASH", tag: "HM", color: "#e8ecff", good: true, duration: 7 },
  helper: { name: "HELPER PADDLE", tag: "HP", color: "#7cff4d", good: true, duration: 7 },
  hex: { name: "HEX SHIELD", tag: "HX", color: "#58e0ff", good: true, duration: 7 },
  grease: { name: "GREASED PADDLE", tag: "GR", color: "#ffd23e", good: false, duration: 7 },
  tiny: { name: "TINY PADDLE", tag: "TY", color: "#ff9d2e", good: false, duration: 7 },
  twopaddle: { name: "SPLIT PADDLE", tag: "2P", color: "#ff4d6d", good: false, duration: 7 },
  heavy: { name: "HEAVY BALL", tag: "HV", color: "#8a93a8", good: false, duration: 7 },
  ballshrink: { name: "SHRINKING BALL", tag: "SB2", color: "#7ef0ff", good: false, duration: 7 },
  // New curse effects
  jinx: { name: "JINX BRICK", tag: "JX", color: "#ff2ea6", good: false, duration: 5 },
  doomspreader: { name: "DOOM SPREADER", tag: "DS", color: "#8a2035", good: false, duration: 10 },
  echo: { name: "ECHO CURSE", tag: "EC", color: "#c44dff", good: false, duration: 5 },
  echohex: { name: "ECHO HEX", tag: "EH", color: "#c44dff", good: false, duration: 10 },
  shifter: { name: "SHIFTER", tag: "SF", color: "#ff2ea6", good: false, duration: 7 },
};

export const RARITY: Partial<Record<PowerKind, Rarity>> = {
  hammer: "common", cannon: "common", drill: "common", tag: "common", golden: "common", helper: "common",
  beam: "rare", chain: "rare", acid: "rare", bbomb: "rare", igniter: "rare", armorbreaker: "rare",
  meteor: "epic", freeze: "epic", thunder: "epic",
};
export const RARITY_COLOR: Record<Rarity, string> = { common: "#8fa3cc", rare: "#3ef2ff", epic: "#ffd23e" };

export const GOOD_POOL: PowerKind[] = [
  "wide","multi","slow","magnet","bomb","split","sticky","shield","thunder","toxic","burst","helper",
  "hammer","cannon","drill","tag","golden",
  "beam","chain","acid","bbomb","igniter","armorbreaker",
  "meteor","freeze","thunder",
];
// weighted draw by rarity
export function rollGoodPower(): PowerKind {
  const r = Math.random();
  const tier: Rarity = r < 0.58 ? "common" : r < 0.88 ? "rare" : "epic";
  const pool = GOOD_POOL.filter((k) => (RARITY[k] ?? "common") === tier);
  const use = pool.length ? pool : GOOD_POOL;
  return use[Math.floor(Math.random() * use.length)];
}
/** Every negative power-up is available in every challenge. */
export const BAD_POOL: PowerKind[] = [
  "fast","shrink","poison","gravity","teleport","blind","invert","frag",
  "grease","tiny","twopaddle","heavy","ballshrink",
  // New curse effects
  "jinx","doomspreader","echo","echohex","shifter"
];
export const DUEL_CURSES: PowerKind[] = [
  "grease","tiny","twopaddle","heavy","ballshrink","invert","poison","gravity","teleport","blind",
  // New curse effects
  "jinx","doomspreader","echo","echohex","shifter"
];

export interface FxState {
  wide: number; slow: number; magnet: number; freeze: number; trajectory: number; fast: number; shrink: number; poison: number; gravity: number; invisible: number; thunder: number; blind: number; invert: number; frag: number;
  /** tilt: world tilt effect when prism laser hits paddle (radians) */
  tilt: number;
  /** helper: extra rescue paddle for a limited window. */
  helper: number;
  /** grease: momentum sliding — the paddle keeps drifting. */
  grease: number;
  /** stun: paddle frozen briefly after a lightning hit. */
  stun: number;
  /** teleport: ball randomly teleports instead of bouncing off walls. */
  teleport: number;
  /** tiny: paddle shrinks to 40% width. */
  tiny: number;
  /** twopaddle: paddle splits into two mini paddles that cannot overlap. */
  twopaddle: number;
  /** heavy: ball falls faster and ignores shallow bounce angles. */
  heavy: number;
  /** ballshrink: the ball itself shrinks and is harder to track. */
  ballshrink: number;
  /** jinx: curse orb that applies random short curse on catch. */
  jinx: number;
  /** doomspreader: replaces bricks with sniper/shooter for limited time. */
  doomspreader: number;
  /** echo: repeats last negative effect when brick destroyed. */
  echo: number;
  /** echohex: creates ghost ball that distracts but can't damage. */
  echohex: number;
  /** shifter: on catch, 5 random normal bricks mutate into sniper/spitter shooters. */
  shifter: number;
}
export const emptyFx = (): FxState => ({
  wide:0,slow:0,magnet:0,freeze:0,trajectory:0,fast:0,shrink:0,poison:0,gravity:0,invisible:0,thunder:0,blind:0,invert:0,frag:0,
  helper:0,grease:0,stun:0,teleport:0,tiny:0,twopaddle:0,heavy:0,ballshrink:0,tilt:0,
  jinx:0,doomspreader:0,echo:0,echohex:0,shifter:0,
});

/** Rounded rectangle helper for canvas drawing. Clamps radius to half width/height. */
export function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export interface Stats {
  score: number; mode: Mode; level: number; phase: number; time: number; bricks: number; maxCombo: number;
  challengeId?: string;
  questsDone?: string[];
  completedAllLevels?: boolean; // true when campaign level 100 is completed
}

// Challenge spec
export interface ChallengeSpec {
  id: string;
  title: string;
  subtitle: string;
  seed: number;
  lives: number;
  timeLimit?: number; // seconds, undefined = clear-to-win
  brickCode?: string;
  baseLevel?: number;
  quests: Quest[];
}

export type QuestType = "clear" | "survive" | "score" | "bricks" | "combo";

export interface Quest {
  id: string;
  label: string;
  type: QuestType;
  target: number;
  reward: number;
}

// Builder brick spec for share codes
export interface BuilderCell {
  kind: BrickKind | "empty";
  hp: number;
  armor?: boolean;
  cursed?: boolean;
  bossId?: BossId;
}

// Boss definitions
export interface BossDef {
  id: BossId;
  name: string;
  color: string;
  edge: string;
  baseHp: number;
  attacks: string[];
  subtitle: string;
}
export const BOSSES: Record<BossId, BossDef> = {
  titan:       { id:"titan",       name:"THE TITAN",       color:"#ff3d3d", edge:"#7a1220", baseHp:720, attacks:["titanBurst","summon"], subtitle:"BURST CANNONADE" },
  viper:       { id:"viper",       name:"VIPER PRIME",     color:"#c44dff", edge:"#5e1a8f", baseHp:640, attacks:["viperRain","summon"], subtitle:"METEOR RAIN" },
  matriarch:   { id:"matriarch",   name:"THE MATRIARCH",   color:"#58ff9b", edge:"#1f8f4f", baseHp:680, attacks:["closingLasers","volley","fakeBalls"], subtitle:"CENTER LANE SQUEEZE" },
  colossus:    { id:"colossus",    name:"COLOSSUS",        color:"#ff9d2e", edge:"#8f5a12", baseHp:760, attacks:["suicideSummon","sniperRush","colossusSummon","summon","greaseBolt"], subtitle:"SUICIDE SIEGE" },
  eclipse:     { id:"eclipse",     name:"ECLIPSE CORE",    color:"#3ef2ff", edge:"#0a4a66", baseHp:880, attacks:["eclipse","summon"], subtitle:"TOTAL ECLIPSE" },
  prism:       { id:"prism",       name:"PRISM SENTINEL",  color:"#7ef0ff", edge:"#15607a", baseHp:600, attacks:["prismBeams"], subtitle:"LASER TARGET" },
  glitch:      { id:"glitch",      name:"THE GLITCH KING", color:"#ff2ea6", edge:"#5e0a38", baseHp:840, attacks:["glitchTeleport","summon"], subtitle:"BALL DESYNC" },
  gridbreaker: { id:"gridbreaker", name:"VEXRIFT THE GRIDBREAKER", color:"#00ffff", edge:"#006666", baseHp:800, attacks:["vexriftHelper","sniperVolley","suicideSummon","summon"], subtitle:"CRYSTAL SHARDS" },
  berserker:   { id:"berserker",   name:"THE BERSERKER",     color:"#ff4d6d", edge:"#8a2035", baseHp:960, attacks:["berserkerRain","berserkerLaser","summon"], subtitle:"ENRAGED ASSAULT" },
};
export const BOSS_ORDER: BossId[] = ["prism","glitch","gridbreaker"];

// Phase 3 bosses that can be summoned by Colossus and Berserker
export const PHASE_3_BOSSES: BossId[] = ["prism","glitch","gridbreaker","berserker"];

// Campaign is 100 levels — bosses every 5 levels (5,10,15...100).
export function bossForLevel(lvl: number): BossDef {
  if (lvl <= 5) return BOSSES.prism;
  if (lvl <= 10) return BOSSES.glitch;
  if (lvl <= 15) return BOSSES.titan;
  if (lvl <= 20) return BOSSES.viper;
  if (lvl <= 25) return BOSSES.matriarch;
  if (lvl <= 30) return BOSSES.colossus;
  if (lvl <= 35) return BOSSES.eclipse;
  if (lvl >= 100) return BOSSES.berserker; // THE BERSERKER — final boss
  return BOSSES.glitch;
}

// helpers
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export const randi = (a: number, b: number) => Math.floor(rand(a, b + 1));
export const chance = (p: number) => Math.random() < p;
export const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

// seeded RNG for daily/weekly deterministic levels
export function seededRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function hexA(hex: string, a: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${a})`;
}
export function fmtTime(t: number): string {
  const s = Math.floor(t);
  const m = Math.floor(s / 60);
  return `${m}:${(s % 60).toString().padStart(2, "0")}`;
}

// Builder encode/decode
export function encodeBuilder(cells: BuilderCell[], w:number, h:number): string {
  try {
    const json = JSON.stringify({w,h,cells});
    return btoa(unescape(encodeURIComponent(json))).replace(/=+$/,"").replace(/\+/g,"-").replace(/\//g,"_");
  } catch { return ""; }
}
export function decodeBuilder(code: string): {w:number,h:number,cells:BuilderCell[]} | null {
  try {
    let s = code.replace(/-/g,"+").replace(/_/g,"/");
    const pad = s.length % 4; if (pad) s += "=".repeat(4-pad);
    const json = decodeURIComponent(escape(atob(s)));
    const obj = JSON.parse(json);
    if (!obj.cells || !obj.w || !obj.h) return null;
    return obj;
  } catch { return null; }
}
