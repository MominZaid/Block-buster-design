import {
  W, H, PADDLE_Y, SHIELD_Y, PADDLE_H, PADDLE_BASE_W, PADDLE_SPEED, BALL_R, MAX_HEAT, MAGMA_CHARGE_TIME, MAGMA_DURATION, MAX_BALLS, MAX_PARTICLES, BOSS_MOCK_DURATION,
  POWERUP_FALL, clamp, rand, pick, chance, emptyFx, BAD_POOL, POWERS, BOSSES, PHASE_3_BOSSES,
} from "./core";
import { getCurrentUser } from "../firebaseClient";
import type { Mode, Screen, Brick, Ball, PowerUp, Projectile, Fragment, Particle, Cloud, Wave, Laser, Beam, Arc, Meteor, Mark, Star, PowerKind, FxState, Stats, BrickKind, ChallengeSpec, BossId, MapId } from "./core";

// Campaign progress storage key
const CAMPAIGN_PROGRESS_KEY = "bb_campaign_progress";

/** Load campaign progress from localStorage. Returns the highest completed level, or null if no progress. */
export function loadCampaignProgress(): number | null {
  try {
    const saved = localStorage.getItem(CAMPAIGN_PROGRESS_KEY);
    if (!saved) return null;
    const level = Number(saved);
    return level >= 1 ? level : null;
  } catch {
    return null;
  }
}

/** Save campaign progress to localStorage. */
export function saveCampaignProgress(level: number): void {
  try {
    localStorage.setItem(CAMPAIGN_PROGRESS_KEY, String(level));
  } catch {
    /* storage optional */
  }
}

/** Clear campaign progress (e.g. when starting a new game). */
export function clearCampaignProgress(): void {
  try {
    localStorage.removeItem(CAMPAIGN_PROGRESS_KEY);
  } catch {
    /* storage optional */
  }
}
import { rollGoodPower } from "./core";
import { SiegeGrid, timeSpeedMultiplier } from "./balance";
import { Sfx } from "./audio";
import { buildLevel, buildChallengeLevel, buildFromCode, buildFromBuilderCells, phaseName, survivalWeights, standardHp, makeSurvivalBrick, SURV_COLS, B, colX, survivalCellW } from "./levels";
import { draw } from "./draw";
import { paddleDef } from "./skins";
import { loadDDAMetrics, saveDDAMetrics, resetDDAMetrics, computeDDATier, getDDAAdjustments, type DDAMetrics, type DDATier, type DDAAdjustments } from "./dda";

const FX_KEYS: (keyof FxState)[] = ["wide","slow","magnet","freeze","trajectory","fast","shrink","poison","gravity","invisible","thunder","blind","invert","frag","helper","grease","stun","teleport","tiny","twopaddle","heavy","ballshrink","tilt","jinx","doomspreader","echo","echohex","shifter"];

export class Engine {
  canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; onScreen: (s: Screen, stats?: Stats) => void; onBP: (amount:number)=>void; onGems: (amount:number)=>void;
  onUnlockSkin: (skinId: string) => void = () => {};
  onSaveCampaignProgress: (level: number) => void = () => {};
  sfx = new Sfx();
  screen: Screen = "menu"; mode: Mode = "campaign"; level = 1; t=0; runT=0; timeSurvived=0; paused=false; softHold=false;
  bricks: Brick[]=[]; balls: Ball[]=[]; powerups: PowerUp[]=[]; projectiles: Projectile[]=[]; fragments: Fragment[]=[]; particles: Particle[]=[]; clouds: Cloud[]=[]; waves: Wave[]=[]; lasers: Laser[]=[]; stars: Star[]=[];
  paddle = { x: W/2, w: PADDLE_BASE_W, vx: 0 }; segX: number[] = [W/2-70,W/2,W/2+70];
  /** Helper paddle (rescue power-up): a second paddle above the main one. */
  helper = { x: W/2, w: 96, active: false, life: 0 };
  /** Black Hole skill: one-time area wipeout. */
  blackHole = { x: 0, y: 0, r: 0, active: false, t: 0 };
  /** Thunder impact flash for visual effect. */
  thunderHitFlash = 0;
  /** Cosmetic loadout — set from the app so Campaign/Siege match the Loadout screen. */
  paddleSkinId = "classic"; ballSkinId = "classic"; mapId: MapId = "void";
  paddleFlash = 0;
  score=0; lives=3; livesLostCount=0; chain=0; maxChain=0; bricksDestroyed=0; projectilesBlocked=0;
  /** Seconds since the last life was lost — at 30s the ball becomes Magma. */
  magmaChargeT=0; heat=0; fireball=false; fireT=0;
  fx: FxState = emptyFx(); shieldCharges=0; pendingSticky=false;
  /** Last negative effect applied - used by Echo Curse to repeat it. */
  lastNegativeEffect: PowerKind | null = null;
  /** Doom Spreader - track converted bricks for restoration on expiry. */
  doomConvertedBricks: { brick: Brick; originalKind: BrickKind; originalHp: number }[] = [];
  /** Vexrift - track summoned bricks that can convert to snipers */
  vexriftSummonedBricks: Brick[] = [];
  /** Vexrift - sniper conversion timer (seconds remaining) */
  vexriftSniperConvertT = 0;
  /** Shields purchased in Loadout, applied at the start of every mode. */
  startingShields = 0;
  /** Skill charges purchased in Loadout — available in all challenge modes. */
  skillCharges: Record<string, number> = {};
  /** Direction of world tilt (-1 for left hit, +1 for right hit). */
  tiltDirection = 1;
  /** Player-selected layout preference for UI positioning */
  layout: "desktop" | "mobile" = "desktop";
  /** Challenge quest ids already completed this run. */
  questsDone: string[] = [];
  /** Whether the all-quests-complete gem reward has already been granted for the current challenge. */
  private questGemsAwarded = false;
  /** Control mode: "touch" (mouse/touch drag). */
  controls: "touch" = "touch";
  /** Elapsed challenge time (used by clear/survive quests). */
  challengeElapsed = 0;
  phase=1; phaseT=0; spawnT=0;
  private siegeGrid = new SiegeGrid<Brick>();
  private siegeRow = 0;
  private soloDropMisses = 0;
  shake=0; flash=0; lifeFlash=0; invuln=0; respawnT=0;
  // boss telegraph -> attack -> vulnerable loop
  bossTelegraph: string|null = null; bossTelegraphT = 0; bossVulnerable = 0; bossPhase = 1;
  bossDarkT = 0;
  bossGlitchT = 0;
  bossGlitchNext = 0;
  bossGlitchFlash = 0;
  /** Vexrift guard paddles: destructible shields summoned to block the player's ball(s). */
  /** Vexrift AI helper paddles: time-limited invincible interceptors that track and attack. */
  bossGuards: { x:number; y:number; w:number; hp:number; maxHp:number; life:number; dir:number; flash:number; dead:boolean; skillTimer:number; fromSummoned?: boolean; fromHelper?: boolean; invisible?: boolean }[] = [];
  bossId: BossId | null = null;
  bossViperRainT = 0;
  bossViperRainNext = 0;
  /** Direction of boss horizontal slide: -1 left, +1 right (bounces at field edges). */
  bossMoveDir = 1;
  /** Transient on-screen toast (boss callouts, power-ups, etc.). */
  toast: { text: string; color: string; t: number } | null = null;
  /** Transient stage banner shown at level/challenge start. */
  banner: { title: string; sub: string; t: number } | null = null;
  /** Sniper aim reticle shown by the Sniper brick. */
  sniperAim: { x: number; y: number; tx: number; ty: number; t: number } | null = null;
  bossAttackIdx = 0;
  bossLaserWarnT = 0;
  // Boss HP display & mock/taunt on life loss
  bossMock: {text:string, t:number, x:number, y:number}|null = null;
  // Damage numbers on boss
  bossDamageNumbers: {x:number, y:number, damage:number, t:number, vy:number}[] = [];
  // Boss stun visual effect (from Magma ball hit)
  bossStunFlash = 0;
  /** Berserker: seconds of enraged red-state bullet rain remaining. */
  berserkT = 0;
  /** Berserker: countdown to next rain volley. */
  berserkRainNext = 0;
  /** Hex shield (skill): timer-based active shield that blocks all enemy projectiles. */
  hexShieldTimer = 0;          // seconds remaining on active shield (legacy timer-based)
  hexShieldFlash = 0;          // flash when blocking
  hexShieldBreak = 0;          // break flash when expires
  hexShieldCharges = 0;        // active interceptions remaining (3 per activation)
  // Siege mode scale factor
  siegeScale = 1;
  // new power-up state
  beams: Beam[] = []; arcs: Arc[] = []; meteors: Meteor[] = []; marks: Mark[] = [];
  goldenHits = 0; drillCharges = 0; shieldFlash = 0;
  challenge?: ChallengeSpec; challengeTimeLeft?: number; challengeId?: string;
  customCode?: string;
  /** Destructible bricks the level started with — the clear objective. */
  levelBrickTotal = 0;
  /** Builder preview mode: return to menu on clear instead of advancing levels. */
  builderPreview = false;
  /** Builder cells persisted so the player can return to the builder after preview. */
  builderCells: import("./core").BuilderCell[] = [];
  builderW = 10; builderH = 7;
  /** Flag set when builder preview is won - used to restore builder state. */
  builderWin = false;
  /** One rewarded-ad extra life per game over, Campaign & survival only. */
  extraLifeUsed = false;

  // DDA (Dynamic Difficulty Adjustment) - tracks per-run metrics, resets on boss defeat
  ddaMetrics: DDAMetrics = loadDDAMetrics();
  ddaTier: DDATier = 0;
  ddaAdjustments: DDAAdjustments = getDDAAdjustments(0);

  private keys={left:false,right:false}; private mouseX:number|null=null; private lastInput:"keys"|"mouse"="keys"; private onBuilder:()=>void=()=>{};
  private raf=0; private last=0; private destroyed=false;
  private hKeyDown=(e:KeyboardEvent)=>this.onKeyDown(e); private hKeyUp=(e:KeyboardEvent)=>this.onKeyUp(e);
  private hMouseMove=(e:MouseEvent)=>this.onPointer(e.clientX);
  private hMouseDown=(e:MouseEvent)=>{ this.onPointer(e.clientX); this.tryLaunch(); };
  private hMouseClick=()=>this.tryLaunch();
  private hTouchMove=(e:TouchEvent)=>{ e.preventDefault(); if(e.touches.length>0) this.onPointer(e.touches[0].clientX); };
  private hTouchStart=(e:TouchEvent)=>{ if(e.touches.length>0) this.onPointer(e.touches[0].clientX); this.tryLaunch(); };

  constructor(canvas:HTMLCanvasElement, onScreen:(s:Screen,stats?:Stats)=>void, onBP:(amount:number)=>void=()=>{}, onGems:(amount:number)=>void=()=>{}, onBuilder:()=>void=()=>{}, onUnlockSkin:(skinId:string)=>void=()=>{}, onSaveCampaignProgress:(level:number)=>void=()=>{}){
    this.canvas=canvas; this.onScreen=onScreen; this.onBP=onBP; this.onGems=onGems; this.onBuilder=onBuilder; this.onUnlockSkin=onUnlockSkin; this.onSaveCampaignProgress=onSaveCampaignProgress;
    const ctx=canvas.getContext("2d"); if(!ctx) throw new Error("no 2d"); this.ctx=ctx; this.resize();
    for(let i=0;i<90;i++) this.stars.push({x:Math.random()*W,y:Math.random()*H,s:rand(0.6,2.2),ph:rand(0,7)});
    try{ const fonts=(document as Document & {fonts?:FontFaceSet}).fonts; void fonts?.load('10px "Press Start 2P"'); void fonts?.load('12px "Chakra Petch"'); }catch{}
    window.addEventListener("keydown",this.hKeyDown); window.addEventListener("keyup",this.hKeyUp);
    window.addEventListener("mousemove",this.hMouseMove); canvas.addEventListener("mousedown",this.hMouseDown); canvas.addEventListener("click",this.hMouseClick);
    canvas.addEventListener("touchmove",this.hTouchMove,{passive:false}); canvas.addEventListener("touchstart",this.hTouchStart,{passive:true});
    this.last=performance.now();
    const tick=(now:number)=>{
      if(this.destroyed) return;
      const dt=clamp((now-this.last)/1000,0,0.033); this.last=now;
      if(this.screen==="playing"&&!this.paused&&!this.softHold) this.update(dt);
      draw(this);
      this.raf=requestAnimationFrame(tick);
    };
    this.raf=requestAnimationFrame(tick);
  }
  destroy(){ this.destroyed=true; cancelAnimationFrame(this.raf); window.removeEventListener("keydown",this.hKeyDown); window.removeEventListener("keyup",this.hKeyUp); window.removeEventListener("mousemove",this.hMouseMove); this.canvas.removeEventListener("mousedown",this.hMouseDown); this.canvas.removeEventListener("click",this.hMouseClick); this.canvas.removeEventListener("touchmove",this.hTouchMove); this.canvas.removeEventListener("touchstart",this.hTouchStart); }
  resize(){ const dpr=Math.min(window.devicePixelRatio||1,2); this.canvas.width=W*dpr; this.canvas.height=H*dpr; this.ctx.setTransform(dpr,0,0,dpr,0,0); }

  private onKeyDown(e:KeyboardEvent){ const c=e.code; if(c==="ArrowLeft"||c==="KeyA"){this.keys.left=true; this.lastInput="keys";} if(c==="ArrowRight"||c==="KeyD"){this.keys.right=true; this.lastInput="keys";} if(c==="ArrowLeft"||c==="ArrowRight"||c==="Space") e.preventDefault(); if(c==="Space") this.tryLaunch(); if(c==="KeyM"){this.sfx.ensure(); this.sfx.setMuted(!this.sfx.muted);} }
  private onKeyUp(e:KeyboardEvent){ const c=e.code; if(c==="ArrowLeft"||c==="KeyA") this.keys.left=false; if(c==="ArrowRight"||c==="KeyD") this.keys.right=false; }
  private onPointer(clientX:number){ const rect=this.canvas.getBoundingClientRect(); if(rect.width<=0) return; this.mouseX=((clientX-rect.left)/rect.width)*W; this.lastInput="mouse"; }
  /** Apply the Loadout selection so skins show up in Campaign and Siege too. */
  setSkins(paddleId:string, ballId:string){
    this.paddleSkinId = paddleId; this.ballSkinId = ballId;
  }
  /** Purchased paddle shields persist across restarts and are consumed in play. */
  setShields(count:number){
    this.startingShields = clamp(Math.floor(count), 0, 10);
    this.shieldCharges = this.startingShields;
  }
  /** Apply purchased skill charges from Loadout. */
  applySkillCharges(charges: Record<string, number>){
    this.skillCharges = {...charges};
    // Map skill charges to display fields
    // Only shield and hex are skills that show as persistent charges
    // drillCharges and goldenHits come from powerups picked up during gameplay
    this.shieldCharges = charges.shield ?? 0;
    this.applyHexShield(charges);
  }
  /** Initialize hex shield timer from purchased skill (legacy timer-based). */
  applyHexShield(charges: Record<string, number>){
    if (charges.hex && charges.hex > 0) {
      this.hexShieldTimer = 5.0; // 5 seconds of invulnerability per charge
    } else {
      this.hexShieldTimer = 0;
    }
  }

  /** Activate Hex Shield from a consumed charge - provides 3 interceptions. */
  activateHexShield(){
    if (this.hexShieldCharges > 0) return; // Already active, don't double-activate
    this.hexShieldCharges = 3; // 3 interceptions as documented
    this.hexShieldTimer = 0; // Clear legacy timer
    this.sfx.powerGood();
    this.toast = { text:"HEX SHIELD ACTIVE", color:"#58e0ff", t:1.4 };
  }
  /** Apply layout preference from Loadout. */
  applyLayout(preference: "desktop" | "mobile" | undefined){
    this.layout = preference ?? "desktop";
  }
  /** Set the control mode: "touch" (mouse/touch drag). */
  setControls(mode: "touch") {
    this.controls = mode;
  }
  /** Get the currently signed-in Firebase user. */
  getUser(){ return getCurrentUser(); }
  /** Paddle vertical offset in pixels — applied in main-game modes only (not Duel). */
  paddleYOff = 0;
  /** Paddle horizontal sensitivity multiplier (0.5-2.0). */
  paddleSens = 1;
  setPaddleYOff(n: number){ this.paddleYOff = clamp(Math.round(n), -25, 25); }
  setPaddleSens(n: number){ this.paddleSens = clamp(n, 0.5, 2); }
  /** Effective paddle row Y (PADDLE_Y + user vertical offset). */
  py(): number { return PADDLE_Y + this.paddleYOff; }
  /** Shield barrier line Y (30px above the paddle row, shifts with it). */
  shieldY(): number { return this.py() - 30; }
  /** Helper (rescue) paddle row Y (54px above the paddle row, shifts with it). */
  helperY(): number { return this.py() - 54; }
  togglePause(){ if(this.screen!=="playing") return; this.paused=!this.paused; if(!this.paused) this.sfx.ensure(); this.onScreen(this.paused?"paused":"playing"); }
  /** Soft freeze while a modal (e.g. the BACK exit dialog) is open: suspends update() without leaving the playing screen. */
  setSoftHold(hold:boolean){ if(hold && this.screen==="playing" && !this.paused) this.softHold=true; }
  releaseSoftHold(){ this.softHold=false; }
  private tryLaunch(){ if(this.screen!=="playing"||this.paused) return; this.sfx.ensure(); let launched=false; const targetX = this.mouseX ?? undefined; for(const b of this.balls) if(b.stuck){this.launchFromPaddle(b, targetX); launched=true;} if(launched) this.sfx.launch(); }

  // modes
  startCampaign(atLevel?: number){ this.sfx.ensure(); this.mode="campaign"; this.level = atLevel ?? 1; this.lives=10; this.livesLostCount=0; this.score=0; this.runT=0; this.bricksDestroyed=0; this.projectilesBlocked=0; this.challenge=undefined; this.customCode=undefined; this.extraLifeUsed=false; this.resetField(); this.loadLevel(); this.screen="playing"; this.paused=false; this.onScreen("playing"); }
  startSurvival(){ this.sfx.ensure(); this.mode="survival"; this.lives=10; this.livesLostCount=0; this.score=0; this.runT=0; this.timeSurvived=0; this.phase=1; this.phaseT=0; this.spawnT=1.4; this.bricksDestroyed=0; this.projectilesBlocked=0; this.challenge=undefined; this.customCode=undefined; this.extraLifeUsed=false; this.resetField(); this.setBricks([]); this.siegeScale = 0.7; for(let row=0;row<4;row++) this.spawnRow(86+row*28); this.balls=[this.stuckBall()]; this.banner={title:"SIEGE",sub:`PHASE 1 — ${phaseName(1)}`,t:2.4}; this.screen="playing"; this.paused=false; this.onScreen("playing"); }
  startChallenge(spec:ChallengeSpec){ this.sfx.ensure(); this.mode=spec.id.startsWith("daily")?"daily":"weekly"; this.challenge=spec; this.challengeId=spec.id; this.lives=spec.lives; this.livesLostCount=0; this.score=0; this.runT=0; this.challengeTimeLeft=spec.timeLimit; this.bricksDestroyed=0; this.projectilesBlocked=0; this.resetField(); this.questGemsAwarded = false; const def=buildChallengeLevel(spec); this.setBricks(def.bricks); this.balls=[this.stuckBall()]; this.banner={title: spec.title.split("—")[0].trim(), sub: spec.subtitle, t:2.6}; this.screen="playing"; this.paused=false; this.onScreen("playing"); }
  startCustom(code:string){ this.sfx.ensure(); this.mode="custom"; this.customCode=code; this.lives=10; this.livesLostCount=0; this.score=0; this.runT=0; this.bricksDestroyed=0; this.projectilesBlocked=0; this.resetField(); const def=buildFromCode(code); if(!def){ this.setBricks([]); this.banner={title:"INVALID CODE", sub:"COULD NOT DECODE MAP", t:2}; } else { this.setBricks(def.bricks); this.banner={title:"CUSTOM MAP", sub: `${def.bricks.length} BRICKS`, t:2}; } this.balls=[this.stuckBall()]; this.screen="playing"; this.paused=false; this.onScreen("playing"); }
  
  startSiegeSwarm(){
    this.sfx.ensure();
    this.mode="survival";
    this.lives=10;
    this.livesLostCount=0;
    this.score=0;
    this.runT=0;
    this.timeSurvived=0;
    this.phase=1;
    this.phaseT=0;
    this.spawnT=1.4;
    this.bricksDestroyed=0;
    this.projectilesBlocked=0;
    this.challenge=undefined;
    this.customCode=undefined;
    this.resetField();
    this.setBricks([]);
    this.siegeScale = 1;
    // Spawn initial brick formation that descends
    for(let row=0;row<4;row++) this.spawnRow(86+row*28);
    this.balls=[this.stuckBall()];
    this.banner={title:"SIEGE SWARM",sub:"PHASE 1 - " + phaseName(1),t:2.4};
    this.screen="playing";
    this.paused=false;
    this.onScreen("playing");
  }
  // builder play helper
  startBuilderPreview(cells: import("./core").BuilderCell[], w:number,h:number){
    this.sfx.ensure(); this.mode="custom"; this.lives=10; this.score=0; this.runT=0; this.bricksDestroyed=0; this.projectilesBlocked=0; this.resetField();
    this.builderPreview = true;
    this.builderCells = cells; this.builderW = w; this.builderH = h;
    try{ this.setBricks(buildFromBuilderCells(cells,w,h).bricks); } catch{ this.setBricks([]); }
    this.balls=[this.stuckBall()]; this.banner={title:"BUILDER PREVIEW",sub:`${w}x${h} · TEST YOUR MAP`,t:1.8}; this.screen="playing"; this.paused=false; this.onScreen("playing");
  }

  nextLevel(){
    // Campaign milestone gem rewards: completing level 10 → 10 gems, 20 → 20, … 100 → 100.
    if(this.mode==="campaign" && this.level>0 && this.level%10===0){
      const gems=this.level;
      this.onGems(gems);
      this.toast={text:`MILESTONE CLEAR! +${gems} GEMS`,color:"#ffcf4d",t:2.4};
      this.banner={title:`LEVEL ${this.level} CLEAR`,sub:`+${gems} GEMS REWARDED`,t:2.0};
      this.sfx.powerGood();
    }

    // Save campaign progress: resume level = next level to play after a clear.
    if(this.mode==="campaign" && this.level>0 && this.level<100){
      this.onSaveCampaignProgress(this.level+1);
    }

    // Check for boss defeat (levels 5, 10, 15...100) - reset DDA metrics
    const bossDefeated = this.level % 5 === 0;

    this.level++;
    if(this.level>100){
      // Final boss defeated - unlock premium NOVA skin as permanent reward
      this.onUnlockSkin("supernova");
      this.win();
      return;
    }
    this.balls=[this.stuckBall()]; this.powerups=[]; this.projectiles=[]; this.fragments=[]; this.lasers=[]; this.waves=[];
    this.fx.trajectory = 0; // Clear trajectory on level transition

    if (bossDefeated && (this.mode === "campaign" || this.mode === "survival")) {
      // Reset DDA metrics on boss defeat
      resetDDAMetrics();
      this.ddaMetrics = loadDDAMetrics(); // reload defaults
    }

    this.loadLevel(); this.screen="playing"; this.paused=false; this.onScreen("playing");
  }
  retry(){
    // Cancel any in-progress retry laugh sound
    this.sfx.cancelRetrySound();
    if(this.builderPreview){
      // Restart the same builder preview level
      this.startBuilderPreview(this.builderCells, this.builderW, this.builderH);
      return;
    }
    // Reload DDA metrics from storage for campaign/survival retries
    if (this.mode === "campaign" || this.mode === "survival") {
      this.ddaMetrics = loadDDAMetrics();
    }
    if(this.mode==="campaign") this.startCampaign(this.level);
    else if(this.mode==="survival") this.startSiegeSwarm();
    else if(this.mode==="daily"||this.mode==="weekly"){ if(this.challenge) this.startChallenge(this.challenge); else this.startCampaign(); }
    else if(this.mode==="custom"&&this.customCode) this.startCustom(this.customCode);
    else this.toMenu();
  }
  toMenu(){
    if(this.builderPreview){
      this.builderPreview = false;
    }
    this.screen="menu";
    this.paused=false;
    this.questGemsAwarded = false;
    this.onScreen("menu");
  }

  private resetField(){
    this.siegeGrid.reset(); this.siegeRow=0; this.soloDropMisses=0;
    this.softHold=false;
    this.balls=[this.stuckBall()]; this.powerups=[]; this.projectiles=[]; this.fragments=[]; this.clouds=[]; this.waves=[]; this.lasers=[]; this.particles=[];
    this.magmaChargeT=0; this.heat=0; this.fireball=false; this.fireT=0; this.fx=emptyFx();
    this.shieldCharges=this.startingShields; this.pendingSticky=false; this.lastNegativeEffect=null; this.doomConvertedBricks=[];
    this.vexriftSummonedBricks=[]; this.vexriftSniperConvertT=0;
    this.questsDone=[]; this.challengeElapsed=0;
    this.questGemsAwarded = false;
    this.chain=0; this.maxChain=0; this.shake=0; this.flash=0; this.lifeFlash=0; this.invuln=0; this.respawnT=0; this.toast=null; this.bossAttackIdx=0; this.bossLaserWarnT=0; this.fx.tilt=0; this.tiltDirection=1;
    this.beams=[]; this.arcs=[]; this.meteors=[]; this.marks=[]; this.goldenHits=0; this.drillCharges=0; this.shieldFlash=0;
    this.bossTelegraph=null; this.bossTelegraphT=0; this.bossVulnerable=0; this.bossPhase=1;
    this.bossDarkT=0; this.bossGlitchT=0; this.bossGlitchNext=0; this.bossGlitchFlash=0; this.bossId=null; this.bossGuards=[];
    this.bossViperRainT=0; this.bossViperRainNext=0; this.bossMoveDir=1;
    this.hexShieldCharges = 0;
    this.hexShieldTimer = 0;
    this.hexShieldFlash = 0;
    this.hexShieldBreak = 0;
    this.berserkT=0; this.berserkRainNext=0;
    this.levelBrickTotal=0;
    this.paddle.x=W/2; this.paddle.w=PADDLE_BASE_W;
  }
  private setBricks(bricks: Brick[]){
    this.bricks = bricks;
    this.levelBrickTotal = bricks.filter((b)=>!b.armor).length;
  }
  private loadLevel(){
    // Compute DDA tier and adjustments for campaign/survival modes
    if (this.mode === "campaign" || this.mode === "survival") {
      this.ddaTier = computeDDATier(this.ddaMetrics);
      this.ddaAdjustments = getDDAAdjustments(this.ddaTier);
    }
    const def=buildLevel(this.level, this.ddaAdjustments); this.mapId=def.map??"void"; this.setBricks(def.bricks); this.balls=[this.stuckBall()]; this.banner={title:`LEVEL ${this.level}`,sub:def.name,t:2.4};
    const levelBoss=this.bricks.find(b=>b.kind==="boss");
    this.bossId=(levelBoss as unknown as {bossId?:BossId}|undefined)?.bossId ?? null;
    this.bossPhase=1; this.bossTelegraph=null; this.bossTelegraphT=0; this.bossVulnerable=0;
    this.bossDarkT=0; this.bossGlitchT=0; this.bossGlitchNext=0; this.bossGlitchFlash=0; this.bossGuards=[];
    this.bossViperRainT=0; this.bossViperRainNext=0;
    // Hex Shield is now charge-based and only activates when player taps the button
    // Clear any legacy timer
    this.hexShieldTimer = 0;
    // boss level hint
    if(this.level%5===0) this.toast={text:def.name, color:"#ff3d3d", t:1.4};
  }
  private win(){ if(this.builderPreview){
      // Pause the game BEFORE calling onBuilder so gameplay stops
      this.screen = "menu";
      this.paused = true;
      this.builderWin = true;
      this.onBuilder();
      // onBuilder callback will open the builder screen with the won map
      return;
    }
    this.screen="victory";
    this.sfx.clear();
    this.onScreen("victory", this.stats());
  }

  /** Check if builder preview was won and get the preview data. */
  checkBuilderWin(): { cells: import("./core").BuilderCell[]; w: number; h: number } | null {
    if (!this.builderWin) return null;
    // Return data first, then clear flag
    const result = { cells: this.builderCells, w: this.builderW, h: this.builderH };
    this.builderWin = false;
    this.builderPreview = false; // Clear preview flag after win is processed
    return result;
  }
  private gameOver(){ if(this.screen==="gameover") return;
    // Checkpoint at the level the player fell on, so Continue resumes there.
    if(this.mode==="campaign" && this.level>=1 && this.level<100){
      this.onSaveCampaignProgress(this.level);
    }
    // Don't set builderPreview = false here - keep it true so retry() knows to restart this built map
    this.screen="gameover";
    this.sfx.gameOverSound(); // plays random Player_lose_life_laugh WAV
    this.onScreen("gameover", this.stats());
  }
  /** Grant 1 life back via a rewarded ad. Campaign, Survival, Daily, Weekly only; keeps level/progress. On LevelClear, transitions back to playing. */
  reviveLife(){
    // Allow on gameover and levelclear screens - NOT builder, NOT duel/versus
    if(this.screen!=="gameover" && this.screen!=="levelclear") return;
    // Allow in campaign, survival, daily, weekly - NOT builder, NOT duel/versus
    const allowedModes = ["campaign", "survival", "daily", "weekly"];
    if(!allowedModes.includes(this.mode)) return;
    if(this.extraLifeUsed) return;
    this.extraLifeUsed=true;
    this.lives=1;
    this.livesLostCount=0;
    this.magmaChargeT=0; this.invuln=0.8; this.lifeFlash=0.55; this.shake=Math.max(this.shake,12);
    this.sfx.ensure(); this.sfx.lifeLost();
    this.screen="playing"; this.paused=false;
    this.onScreen("playing");
  }
  stats(): Stats { return { score:Math.floor(this.score), mode:this.mode, level:this.level, phase:this.phase, time:this.mode==="survival"||this.mode==="daily"||this.mode==="weekly"? (this.challengeTimeLeft!=null? (this.challenge?.timeLimit ?? 0) - (this.challengeTimeLeft ?? 0) : this.timeSurvived || this.runT) : this.runT, bricks:this.bricksDestroyed, maxCombo: Math.min(1+this.maxChain*0.1,5), challengeId: this.challengeId, questsDone: [...this.questsDone], completedAllLevels: this.level >= 100 && this.mode === "campaign" }; }

  /** Get builder preview data to restore the builder after a win. */
  getBuilderPreviewData(): { cells: import("./core").BuilderCell[]; w: number; h: number } | null {
    if (!this.builderPreview || !this.builderCells.length) return null;
    return { cells: this.builderCells, w: this.builderW, h: this.builderH };
  }

  /** Evaluate Daily/Weekly quest goals, awarding BP and a toast as each lands. */
  private checkChallengeQuests(){
    if(this.mode!=="daily"&&this.mode!=="weekly") return;
    const spec=this.challenge; if(!spec?.quests?.length) return;
    const boardCleared=this.bricks.length>0 && this.bricks.filter(b=>!b.armor).every(b=>b.dead);
    for(const q of spec.quests){
      if(this.questsDone.includes(q.id)) continue;
      const done =
        q.type==="survive" ? this.challengeElapsed >= q.target :
        q.type==="bricks" ? this.bricksDestroyed >= q.target :
        q.type==="score" ? this.score >= q.target :
        q.type==="combo" ? Math.min(1+this.maxChain*0.1,5) >= q.target :
        q.type==="clear" ? boardCleared && this.challengeElapsed <= q.target :
        false;
      if(!done) continue;
      this.questsDone.push(q.id);
      this.score += 100;
      this.onBP(q.reward);
      this.toast = { text:`QUEST COMPLETE: ${q.label} +${q.reward} BP`, color:"#ffcf4d", t:2.2 };
      this.banner = { title:"QUEST COMPLETE", sub:q.label, t:1.5 };
      this.sfx.powerGood();
    }
    // Check if all quests completed - grant gems and show victory popup
    const allDone = spec.quests.every(q=>this.questsDone.includes(q.id));
    if(allDone && !this.questGemsAwarded){
      this.questGemsAwarded = true;
      const gems = this.mode==="daily" ? 5 : 10;
      this.onGems(gems);
      this.toast = { text:`ALL QUESTS COMPLETE! +${gems} GEMS!`, color:"#58ff9b", t:2.0 };
      this.banner = { title:"QUEST COMPLETE", sub:"ALL QUESTS DONE", t:1.5 };
    }
  }

  private stuckBall(): Ball { return { x:this.paddle.x, y:this.py()-BALL_R-1, vx:0,vy:0, stuck:true, stickyT:0, dead:false, trail:[] }; }
  ballSpeed(): number {
    const baseLevel=this.mode==="campaign"?this.level:(this.challenge?.baseLevel??1);
    let sp=this.mode==="survival"?340+(this.phase-1)*14:330+(baseLevel-1)*12;
    sp*=timeSpeedMultiplier(this.runT);
    if(this.fx.slow>0) sp*=0.7;
    if(this.fx.fast>0) sp*=1.85;
    return Math.min(sp,860);
  }
  getSegs(): {x:number,w:number}[] {
    if(this.fx.twopaddle>0){
      const mini=PADDLE_BASE_W*0.36; const off=mini/2+16;
      return [{x:this.paddle.x-off,w:mini},{x:this.paddle.x+off,w:mini}];
    }
    if(this.fx.frag>0){ const gap=12; const sw=(this.paddle.w-2*gap)/3; return [0,1,2].map(i=>({x:this.segX[i],w:sw})); }
    return [{x:this.paddle.x,w:this.paddle.w}];
  }
  comboMult():number{ return Math.min(1+this.chain*0.1,5); }
  private launchFromPaddle(ball:Ball, targetX?: number){ ball.stuck=false; const launchX = targetX ?? ball.x; const rel=clamp((launchX-this.paddle.x)/(this.paddle.w/2),-1,1); const ang=-Math.PI/2 + rel*1.05 + rand(-0.08,0.08); const sp=this.ballSpeed(); ball.vx=Math.cos(ang)*sp; ball.vy=Math.sin(ang)*sp; }
  private ignite(){ this.fireball=true; this.fireT+=MAGMA_DURATION; this.magmaChargeT=0; this.heat=MAX_HEAT; this.shake=Math.max(this.shake,10); this.toast={text:"MAGMA BALL!",color:"#ff6a1f",t:1.6}; for(const b of this.balls) this.burst(b.x,b.y,"#ff6a1f",28,true); this.sfx.ignite(); }
  private loseLife(src:"ball"|"projectile"|"brick"){ if(this.screen!=="playing") return; if(src!=="ball"&&this.invuln>0) return; this.lives--; this.livesLostCount = (this.livesLostCount ?? 0) + 1; if(this.livesLostCount % 3 === 0){ this.sfx.lifeLossSound(); } this.magmaChargeT=0; this.invuln=0.8; this.lifeFlash=0.55; this.shake=Math.max(this.shake,12); this.sfx.lifeLost();

    // Track DDA metrics for campaign/survival
    if (this.mode === "campaign" || this.mode === "survival") {
      this.ddaMetrics.totalLivesLost++;
      saveDDAMetrics(this.ddaMetrics);
    }

    // Boss mock/taunt when losing a life during boss battle
    const boss = this.bricks.find(b => b.kind === "boss" && !b.dead);
    if(boss) {
      const mocks = [
        "😈 TOO SLOW!", "🤣 PATHETIC!", "😏 IS THAT IT?", "😎 WEAK!", "😝 CRY MORE!",
        "☠️ YOU'RE MINE!", "🤡 CLOWN!", "😈 COME BACK WHEN YOU'RE GOOD!"
      ];
      this.bossMock = {
        text: pick(mocks),
        t: BOSS_MOCK_DURATION,
        x: boss.x + boss.w/2,
        y: boss.y - 20
      };
    }
    if(this.lives<=0){ this.lives=0; this.gameOver(); } }

  private pushP(p:Particle){ if(this.particles.length>=MAX_PARTICLES) this.particles.splice(0,40); this.particles.push(p); }
  burst(x:number,y:number,color:string,n:number,fire:boolean){
    for(let i=0;i<n;i++){ const a=Math.random()*Math.PI*2; const sp=rand(50,fire?380:260); const col=fire? pick(["#ffd23e","#ff9d2e","#ff5a1f",color]):color; const life=rand(0.3,0.75); this.pushP({x,y,vx:Math.cos(a)*sp, vy:Math.sin(a)*sp-60, life,max:life,size:rand(2,fire?7:5),color:col,grav:320,kind:"rect",dead:false}); }
  }
  sparks(x:number,y:number,color:string,n:number){ for(let i=0;i<n;i++){ const a=Math.random()*Math.PI*2; const sp=rand(30,160); const life=rand(0.15,0.35); this.pushP({x,y,vx:Math.cos(a)*sp, vy:Math.sin(a)*sp, life,max:life,size:rand(1.5,3),color,grav:120,kind:"dot",dead:false}); } }
  ember(x:number,y:number){ const life=rand(0.25,0.5); this.pushP({x:x+rand(-5,5),y:y+rand(-5,5),vx:rand(-40,40),vy:rand(30,100),life,max:life,size:rand(2,4.5),color:pick(["#ffd23e","#ff9d2e","#ff5a1f"]),grav:-60,kind:"dot",dead:false}); }
  ring(x:number,y:number,color:string){ for(let i=0;i<12;i++){ const a=(i/12)*Math.PI*2; const life=0.5; this.pushP({x,y,vx:Math.cos(a)*130, vy:Math.sin(a)*130, life,max:life,size:3,color,grav:0,kind:"dot",dead:false}); } }

  private dropPower(b:Brick){
    let kind:PowerKind|null=null;
    if(b.cursed||b.kind==="poison") kind=pick(BAD_POOL);
    else {
      const solo=this.balls.filter(ball=>!ball.dead).length<=1;
      if(!solo) this.soloDropMisses=0;
      // Helpful pickups are less frequent; solo players still get more multiball chances.
      // After twelve eligible solo breaks, guarantee an opportunity (not a catch).
      const multiChance=solo?0.35:0.15;
      const roll=Math.random();
      if(solo && ++this.soloDropMisses>=12) kind="split";
      else if(roll<multiChance) kind=roll<multiChance*0.65?"split":"multi";
      const r=(roll-multiChance)/(1-multiChance);
      const isChallenge = this.mode==="daily" || this.mode==="weekly";
      if(!kind && this.mode==="survival"){
        // Siege: skills are extremely rare. Player must rely on aggressive brick clearing.
        // Life: 2%, Skills: 0.5%, Curses: 10%, Nothing: ~87%
        const skillCap = 0.5;
        if(r<0.02) kind="life";
        else if(r<0.022) kind=rollGoodPower();
        else if(r<skillCap) kind=pick(BAD_POOL);
      } else if(!kind && isChallenge) {
        // Challenge modes (Daily/Weekly): reduced helpful drops except multi-ball
        // Life: 1%, Skills: 3%, Curses: 15%, Nothing: ~81%
        if(r<0.01) kind="life";
        else if(r<0.04) kind=rollGoodPower();
        else if(r<0.19) kind=pick(BAD_POOL);
      } else if(!kind) {
        if(r<0.03) kind="life";
        else if(r<0.12) kind=rollGoodPower();
        else if(r<0.20) kind=pick(BAD_POOL);
      }
    }
    if(kind==="multi"||kind==="split") this.soloDropMisses=0;
    if(!kind) return; this.powerups.push({x:b.x+b.w/2,y:b.y+b.h/2,vy:POWERUP_FALL,kind,dead:false,sway:Math.random()*6});
  }
  applyPower(kind:PowerKind){
    const meta=POWERS[kind]; if(meta.good) this.sfx.powerGood(); else this.sfx.powerBad(); this.toast={text:meta.name,color:meta.color,t:1.1}; const fx=this.fx;
    const dur = meta.duration ?? 7;
    switch(kind){
      case "wide": fx.wide = Math.max(fx.wide, dur); break;
      case "multi": this.spawnExtra(3); break;
      case "slow": fx.slow = Math.max(fx.slow, dur); break;
      case "magnet": fx.magnet = Math.max(fx.magnet, dur); break;
      case "freeze": fx.freeze = Math.max(fx.freeze, dur); break;
      case "trajectory": fx.trajectory = Math.max(fx.trajectory, dur); break;
      case "life": this.lives = Math.min(10, this.lives + 1); break;
      case "bomb":{ this.score+=500; for(const b of [...this.bricks]) if(!b.dead&&!b.armor) this.destroyBrick(b,false); this.flash=Math.max(this.flash,0.5); this.shake=Math.max(this.shake,10); this.sfx.explosion(); break; }
      case "split": this.spawnExtra(2); break;
      case "sticky": this.pendingSticky = true; break;
      case "fast": fx.fast = Math.max(fx.fast, dur); break;
      case "shrink": fx.shrink = Math.max(fx.shrink, dur); break;
      case "poison": fx.poison = Math.max(fx.poison, dur); break;
      case "gravity": fx.gravity = Math.max(fx.gravity, dur); break;
      case "invisible": fx.invisible = Math.max(fx.invisible, dur); break;
      case "teleport": fx.teleport = Math.max(fx.teleport, dur); this.toast={text:"TELEPORT CURSE!",color:"#ff2ea6",t:1.2}; break;
      case "blind": fx.blind = Math.max(fx.blind, dur); break;
      case "invert": fx.invert = Math.max(fx.invert, dur); this.shake = Math.max(this.shake, 9); break;
      case "frag": fx.frag = Math.max(fx.frag, dur); break;
      case "grease": fx.grease = Math.max(fx.grease, dur); break;
      case "tiny": fx.tiny = Math.max(fx.tiny, dur); break;
      case "twopaddle": fx.twopaddle = Math.max(fx.twopaddle, dur); break;
      case "heavy": fx.heavy = Math.max(fx.heavy, dur); break;
      case "ballshrink": fx.ballshrink = Math.max(fx.ballshrink, dur); break;
      case "shield": this.shieldCharges += 3; break;
      case "hex": this.activateHexShield(); break;
      case "thunder": fx.thunder += 12; break;
      case "blackhole": this.activateBlackHole(); break;
      case "toxic":{
        // Spawn toxic cloud at a random position BETWEEN active bricks
        const alive = this.bricks.filter(b=>!b.dead && !b.armor);
        let x = this.paddle.x, y = this.py() - 90;
        if(alive.length >= 2){
          const b1 = pick(alive);
          const b2 = pick(alive.filter(b=>b!==b1));
          x = (b1.x + b1.w/2 + b2.x + b2.w/2) / 2;
          y = (b1.y + b1.h/2 + b2.y + b2.h/2) / 2;
        } else if(alive.length === 1){
          const b = alive[0];
          x = b.x + b.w/2;
          y = b.y + b.h/2;
        }
        this.clouds.push({x,y,r:130,t:10,dead:false});
        this.toast = {text:"TOXIC CLOUD SPAWNED!", color:"#8dff4d", t:1.2};
        break; }
      case "burst":{ this.waves.push({x:this.paddle.x,y:this.py()+2,r:0,maxR:360,t:0.65,maxT:0.65,dead:false} as any); (this.waves[this.waves.length-1] as any).hit=new Set<Brick>(); this.shake=Math.max(this.shake,9); this.flash=Math.max(this.flash,0.2); this.sfx.burstWave(); break; }
      case "helper":{
        this.helper.active = true;
        this.helper.life += 12;
        this.helper.x = this.paddle.x;
        this.helper.w = Math.max(72, this.paddle.w * 0.85);
        this.toast = { text:`HELPER +12s (${Math.ceil(this.helper.life)}s)`, color:"#7cff4d", t:1.4 };
        this.sfx.powerGood();
        break;
      }
      // ---------- CURSE EFFECTS ----------
      case "jinx":{ // JINX: apply one random short curse
        const curses = ["shrink", "poison", "gravity", "teleport", "blind", "invisible", "frag", "grease", "tiny", "twopaddle", "heavy", "ballshrink", "invert", "fast"];
        const randomCurse = pick(curses);
        const c = POWERS[randomCurse as PowerKind];
        (this.fx as any)[randomCurse] = Math.max((this.fx as any)[randomCurse], dur);
        // The rolled curse becomes the remembered one for Echo, not jinx itself
        this.lastNegativeEffect = randomCurse as PowerKind;
        this.toast = { text: `JINX: ${c.name}`, color: c.color, t: 1.3 };
        this.sfx.powerBad();
        break;
      }
      case "doomspreader":{ // DOOM SPREADER: convert eligible bricks to sniper/spitter
        this.applyDoomSpread(dur);
        break;
      }
      case "echo":{ // ECHO CURSE: arm for next brick destruction; if no prior curse, feedback only
        if(!this.lastNegativeEffect){
          this.toast = { text: "ECHO: NO PREVIOUS EFFECT", color: "#888888", t: 1.0 };
          this.sfx.powerBad();
          break;
        }
        const meta = POWERS[this.lastNegativeEffect];
        // If the last effect was Jinx or Echo, don't re-arm Echo (no recursion)
        if(this.lastNegativeEffect === "jinx" || this.lastNegativeEffect === "echo"){
          this.toast = { text: "ECHO: CANNOT REPEAT THAT", color: "#888888", t: 1.0 };
          this.sfx.powerBad();
          break;
        }
        this.fx.echo = Math.max(this.fx.echo, dur);
        this.toast = { text: `ECHO ARMED: will repeat "${meta.name}"`, color: "#c44dff", t: 1.6 };
        this.sfx.powerGood();
        break;
      }
      case "echohex":{ // ECHO HEX: spawn 5 copies of the current ball that phase through bricks for 10s
        const sp = this.ballSpeed();
        for(let i=0;i<5;i++){
          const ang = -Math.PI/2 + rand(-0.9, 0.9); // fan out upward
          const nb: Ball={x:this.paddle.x + rand(-40,40), y:this.py()-BALL_R-2-rand(5,15), vx:Math.cos(ang)*sp*0.9, vy:Math.sin(ang)*sp*0.9, stuck:false,stickyT:0,dead:false,trail:[], phasesThroughBricks:true};
          this.balls.push(nb);
        }
        this.fx.echohex = 10;
        this.toast = { text: "ECHO HEX: 5 PHASE BALLS ACTIVE", color: "#c44dff", t: 1.2 };
        this.sfx.launch();
        break;
      }
      case "shifter":{ // SHIFTER CURSE: 5 random normal bricks permanently mutate into shooter bricks
        this.applyShifter();
        break;
      }

      // ---------- NEW OFFENSIVE ----------
      case "hammer":{ // shatter the 3 toughest bricks instantly
        const targets=this.bricks.filter(b=>!b.dead&&!b.armor).sort((a,b)=> (b.hp-a.hp) || (b.y-a.y)).slice(0,3);
        for(const b of targets){ this.destroyBrick(b,false); this.sparks(b.x+b.w/2,b.y+b.h/2,"#e8ecff",14); }
        this.shake=Math.max(this.shake,8); this.sfx.explosion(); break;
      }
      case "cannon":{ // explosive shell from the paddle
        this.projectiles.push({x:this.paddle.x,y:this.py()-10,vx:0,vy:-460,r:7,kind:"boss",player:true,explosive:true,dead:false});
        this.sfx.shoot(); this.shake=Math.max(this.shake,4); break;
      }
      case "beam":{ // vertical laser column from the paddle
        this.beams.push({x:this.paddle.x-26,w:52,t:0.5,max:0.5,dead:false});
        for(const b of [...this.bricks]){ if(b.dead||b.armor) continue; if(b.x+b.w>this.paddle.x-26 && b.x<this.paddle.x+26){ if(b.kind==="boss") this.damageBoss(b,6); else this.destroyBrick(b,false); } }
        this.flash=Math.max(this.flash,0.3); this.shake=Math.max(this.shake,9); this.sfx.laserFire(); break;
      }
      case "drill":{ this.drillCharges += 6; break; }
      case "acid":{ const bb=this.balls.find(b=>!b.stuck); const xPos = Math.random() < 0.5 ? 80 : W - 80; this.clouds.push({x:bb?bb.x:xPos, y:bb?bb.y:this.py()-120, r:95, t:6, acid:true, dead:false}); this.sfx.powerGood(); break; }
      case "chain":{ // arc between up to 6 nearest bricks
        const alive=this.bricks.filter(b=>!b.dead&&!b.armor);
        if(alive.length){
          let cur = alive.reduce((best,b)=> (b.y>best.y? b:best), alive[0]);
          const used=new Set<Brick>([cur]); let prev=cur;
          this.damageOrKill(cur,2);
          for(let i=0;i<5;i++){
            let next:Brick|null=null; let bd=Infinity;
            for(const b of this.bricks){ if(b.dead||b.armor||used.has(b)) continue; const d=(b.x-prev.x)**2+(b.y-prev.y)**2; if(d<bd){bd=d; next=b;} }
            if(!next) break;
            this.arcs.push({x1:prev.x+prev.w/2,y1:prev.y+prev.h/2,x2:next.x+next.w/2,y2:next.y+next.h/2,t:0.35,dead:false});
            used.add(next); this.damageOrKill(next,2); prev=next;
          }
        }
        this.sfx.laserWarn(); break;
      }
      case "meteor":{ // telegraphed screen-wide strike
        for(let i=0;i<6;i++) this.meteors.push({x:rand(80,W-80), y:rand(110,360), warn:2.0, dead:false});
        this.toast={text:"METEOR INBOUND",color:"#ff6a1f",t:1.6}; this.sfx.laserWarn(); break;
      }
      case "bbomb":{ this.fireball=true; this.fireT += 5; this.heat=MAX_HEAT; this.sfx.ignite(); break; }
      case "tag":{ // mark 5 bricks, they detonate together
        const alive=this.bricks.filter(b=>!b.dead&&!b.armor).sort(()=>Math.random()-0.5).slice(0,5);
        for(const b of alive) this.marks.push({brick:b,t:1.6});
        if(alive.length) this.toast={text:`TAGGED x${alive.length}`,color:"#ffd23e",t:1.1};
        this.sfx.lock(); break;
      }
      case "golden":{ this.goldenHits += 10; break; }
      case "armorbreaker":{ // Armor Breaker: strip armor bricks to 1 HP; boss fallback halves boss
        const armors=this.bricks.filter(b=>!b.dead&&b.armor);
        if(armors.length){
          for(const b of armors){ b.hp=1; b.maxHp=1; b.flash=0.3; }
          this.toast={text:`ARMOR BREAKER: ${armors.length} ARMOR${armors.length>1?"S":""} STRIPPED`,color:"#58c9ff",t:1.3};
        } else {
          const boss=this.bricks.find(b=>b.kind==="boss"&&!b.dead);
          if(boss){ boss.hp=Math.max(1,Math.floor(boss.hp/2)); boss.flash=0.3; this.toast={text:"BOSS HP HALVED",color:"#58c9ff",t:1.3}; this.shake=Math.max(this.shake,12); }
        }
        this.sfx.explosion(); break;
      }
      case "igniter":{ // instantly max the combo chain and pop a cluster
        this.chain=Math.max(this.chain,40); if(this.chain>this.maxChain) this.maxChain=this.chain;
        const bb=this.balls.find(b=>!b.stuck); const ox=bb?bb.x:this.paddle.x; const oy=bb?bb.y:this.py()-100;
        for(const b of [...this.bricks]){ if(b.dead||b.armor) continue; if(Math.hypot(b.x+b.w/2-ox,b.y+b.h/2-oy)<150){ if(b.kind==="boss") this.damageBoss(b,4); else this.damageOrKill(b,3); } }
        this.flash=Math.max(this.flash,0.4); this.sfx.explosion(); break;
      }
    }
    // Track last negative effect for Echo Curse.
    // jinx already recorded its ROLLED curse; echo/echohex must not overwrite
    // the remembered effect (they aren't re-playable themselves).
    if(!meta.good && kind !== "jinx" && kind !== "echo" && kind !== "echohex"){
      this.lastNegativeEffect = kind;
    }
  }
  /** Shared Doom Spreader conversion — used by both the DS pickup and Echo replay. */
  /**
   * Enemy-inflicted timed curse (boss laser grease, stun bolt, Eclipse darkness,
   * Glitch teleport, helper attacks...). Applies the timer AND remembers the
   * effect as `lastNegativeEffect` so Echo Curse can replay it.
   * Only curse keys reachable by enemy fire that ARE PowerKinds; DO NOT route
   * pickups through here (applyPower has its own tracking, including jinx's
   * rolled curse). Stun is a paddle effect, not a replayable curse for Echo.
   */
  private inflictCurse(key: "grease" | "invisible" | "ballshrink" | "teleport", dur: number){
    this.fx[key] = Math.max(this.fx[key], dur);
    this.lastNegativeEffect = key;
  }
  private applyDoomSpread(dur: number){
    // Restore previously converted bricks that are still alive and not special
    for(const entry of this.doomConvertedBricks){
      const b = this.bricks.find(br => br === entry.brick);
      if(b && !b.dead && !b.armor && b.kind!=="boss"){
        b.kind = entry.originalKind;
        b.hp = entry.originalHp;
        b.maxHp = b.hp;
      }
    }
    this.doomConvertedBricks = [];

    // Convert eligible ordinary bricks to shooter types
    for(const b of this.bricks){
      if(b.dead || b.armor || b.kind==="boss") continue;
      if(b.kind!=="normal" && b.kind!=="shielder") continue;
      // Store reference for restoration
      this.doomConvertedBricks.push({ brick: b, originalKind: b.kind, originalHp: b.hp });
      // Convert to shooter type (sniper or spitter)
      b.kind = Math.random() < 0.5 ? "sniper" : "spitter";
      b.hp = 2;
      b.maxHp = b.hp;
      b.flash = 0.3;
    }
    this.fx.doomspreader = Math.max(this.fx.doomspreader, dur);
    this.toast = { text: `DOOM SPREADER: BRICKS UPGRADED!`, color: "#8a2035", t: 1.4 };
    this.sfx.powerBad();
  }
  /** Shared Shifter conversion — used by both the pickup and the Echo replay.
   *  Mutates up to 5 random normal bricks into sniper/spitter shooters (permanent,
   *  unlike Doom Spreader which reverts on expiry). */
  applyShifter(){
    const normals = this.bricks.filter(b=>!b.dead&&!b.armor&&b.kind==="normal");
    const targets = normals.sort(()=>Math.random()-0.5).slice(0,5);
    for(const b of targets){
      const isSniper = Math.random() < 0.5;
      b.kind = isSniper ? "sniper" : "spitter";
      b.hp = 2; b.maxHp = 2;
      b.cool = rand(2, 4);
      b.flash = 0.3;
    }
    // Display-only timer so the HUD chip shows the effect (no gameplay reads it).
    this.fx.shifter = Math.max(this.fx.shifter, POWERS.shifter.duration ?? 7);
    if(targets.length){
      this.toast = { text: `SHIFTER: ${targets.length} BRICKS MUTATED!`, color: "#ff2ea6", t: 1.4 };
      this.burst(targets[0].x+targets[0].w/2, targets[0].y+targets[0].h/2, "#ff2ea6", 22, true);
      this.shake = Math.max(this.shake, 10);
      this.sfx.powerBad();
    }
  }
  private activateBlackHole(){
    if(this.blackHole.active) return; // already active
    // Black Hole randomly on top, left, or middle of field
    const pos = Math.random();
    if(pos < 0.33) {
      // Top third
      this.blackHole = {
        x: W/2,
        y: 80,
        r: 0,
        active: true,
        t: 0,
      };
    } else if(pos < 0.66) {
      // Bottom third (above paddle)
      this.blackHole = {
        x: W/2,
        y: H - 80,
        r: 0,
        active: true,
        t: 0,
      };
    } else {
      // Middle
      this.blackHole = {
        x: W/2,
        y: H/2,
        r: 0,
        active: true,
        t: 0,
      };
    }
    this.toast = { text: "BLACK HOLE DEPLOYED!", color: "#9b4dff", t: 1.5 };
    this.sfx.burstWave();
  }
  private checkBlackHole(dt:number){
    if(!this.blackHole.active) return;
    const bh = this.blackHole;
    bh.t += dt;
    // grow the black hole
    if(bh.r < 180){
      bh.r = Math.min(180, bh.r + 360 * dt);
    }
    // Pull bricks and projectiles inward toward center
    for(const b of this.bricks){
      if(b.dead || b.armor) continue;
      const dx = bh.x - (b.x + b.w/2);
      const dy = bh.y - (b.y + b.h/2);
      const dist = Math.max(1, Math.hypot(dx, dy)); // safe distance
      if(dist < bh.r + 60){
        // Pull bricks with strong acceleration (700 units/sec at close range)
        const influence = 1 - dist / (bh.r + 30);
        const pullSpeed = 700 * Math.max(0, influence);
        const step = Math.min(dist, pullSpeed * dt);
        const moveX = (dx / dist) * step;
        const moveY = (dy / dist) * step;
        b.x += moveX; b.y += moveY;
        if(b.move) b.move.baseY += moveY;
      }
    }
    for(const p of this.projectiles){
      if(p.dead || p.reflected) continue;
      const dx = bh.x - p.x;
      const dy = bh.y - p.y;
      const dist = Math.max(1, Math.hypot(dx, dy)); // safe distance
      if(dist < bh.r + 30){
        const influence = 1 - dist / (bh.r + 30);
        const pullSpeed = 700 * Math.max(0, influence);
        p.x += (dx / dist) * pullSpeed * dt;
        p.y += (dy / dist) * pullSpeed * dt;
        // Destroy projectile on impact
        if(dist < 15){
          p.dead = true;
          this.sparks(p.x, p.y, "#9b4dff", 6);
        }
      }
    }
    // Collapse - capture the grown radius first
    const wipeRadius = bh.r + 80;
    if(bh.t > 2.5){
      bh.r = 0;
      bh.active = false;
      // Destroy all non-armor bricks in the wipe radius
      for (const b of [...this.bricks]) {
        if (b.dead || b.armor) continue;
        const bx = b.x + b.w / 2;
        const by = b.y + b.h / 2;
        if (Math.hypot(bx - bh.x, by - bh.y) <= wipeRadius) {
          this.destroyBrick(b, false);
        }
      }
      this.flash = Math.max(this.flash, 0.6);
      this.shake = Math.max(this.shake, 12);
      this.sfx.explosion();
      this.toast = { text: "BLACK HOLE COLLAPSED!", color: "#ff6a3e", t:1.2 };
    }
  }

  private damageOrKill(b:Brick,n:number){
    if(b.dead) return;
    if(b.kind==="boss"){ this.damageBoss(b,n); return; }
    b.hp-=n; b.flash=0.18;
    if(b.hp<=0) this.destroyBrick(b,false); else this.sfx.brick(1);
  }
  private spawnExtra(n:number){
    let active=this.balls.filter(b=>!b.dead&&!b.stuck);
    if(active.length===0){ const stuck=this.balls.find(b=>b.stuck); if(stuck){ this.launchFromPaddle(stuck); active=[stuck]; } else { const nb=this.stuckBall(); this.balls.push(nb); this.launchFromPaddle(nb); active=[nb]; } }
    this.balls=this.balls.filter(b=>!b.dead);
    for(let i=0;i<n&&this.balls.length<MAX_BALLS;i++){
      const src=active[i%active.length]; const base=this.ballSpeed();
      const offset=(i%2===0?1:-1)*(0.35+Math.floor(i/2)*0.2);
      const a=Math.atan2(src.vy,src.vx)+offset;
      const nb:Ball={x:src.x,y:src.y,vx:Math.cos(a)*base,vy:Math.sin(a)*base,stuck:false,stickyT:0,dead:false,trail:[]};
      if(Math.abs(nb.vy)<base*0.25){
        nb.vy=(nb.vy>=0?1:-1)*base*0.25;
        nb.vx=(nb.vx>=0?1:-1)*Math.sqrt(base*base-nb.vy*nb.vy);
      }
      this.balls.push(nb); this.sparks(src.x,src.y,"#ff4d6d",8);
    }
  }
  private bounceOff(ball:Ball,b:Brick,dx:number,dy:number){ if(dx===0&&dy===0){ ball.vy=-Math.abs(ball.vy); ball.y=b.y-BALL_R-1; return; } if(Math.abs(dx)>Math.abs(dy)){ ball.vx=dx>0?Math.abs(ball.vx):-Math.abs(ball.vx); ball.x=dx>0?b.x+b.w+BALL_R:b.x-BALL_R-0.5; } else { ball.vy=dy>0?Math.abs(ball.vy):-Math.abs(ball.vy); ball.y=dy>0?b.y+b.h+BALL_R:b.y-BALL_R-0.5; } }
  private bounceOffShielder(ball:Ball,b:Brick,dx:number,dy:number){
    const SHIELDER_EXTRA_R = 6;
    if(dx===0&&dy===0){ ball.vy=-Math.abs(ball.vy); ball.y=b.y-BALL_R-SHIELDER_EXTRA_R-1; return; }
    if(Math.abs(dx)>Math.abs(dy)){
      ball.vx=dx>0?Math.abs(ball.vx):-Math.abs(ball.vx);
      ball.x=dx>0?b.x+b.w+BALL_R+SHIELDER_EXTRA_R:b.x-BALL_R-SHIELDER_EXTRA_R-0.5;
    } else {
      ball.vy=dy>0?Math.abs(ball.vy):-Math.abs(ball.vy);
      ball.y=dy>0?b.y+b.h+BALL_R+SHIELDER_EXTRA_R:b.y-BALL_R-SHIELDER_EXTRA_R-0.5;
    }
  }
  private damageBoss(b:Brick,n:number, fromSummoned?:boolean, fromHelper?:boolean){
    // Prevent summoned boss projectiles from damaging the main Colossus
    if((fromSummoned || fromHelper) && (b as any).bossId === "colossus" && !(b as any).isSummoned) {
      return; // Summoned boss/helper attacks cannot damage main Colossus
    }

    
    if(this.bossVulnerable>0) n*=2;
    const actualDamage = n;
    b.hp-=n; b.flash=0.16;
    this.shake=Math.max(this.shake,n>1?10:4);
    this.sfx.brick(this.chain+3);
    // Add damage number floating up from boss
    this.bossDamageNumbers.push({
      x: b.x + b.w/2 + rand(-15, 15),
      y: b.y + b.h/2,
      damage: actualDamage,
      t: 1.0,
      vy: -40
    });
    if(b.hp<=0){
      b.dead=true;
      this.bricksDestroyed++;
      if(this.mode==="campaign"||this.mode==="survival") this.onBP(0.5);
      this.score+=1500;
      this.burst(b.x+b.w/2,b.y+b.h/2,"#00ffff",80,true);
      this.flash=Math.max(this.flash,0.9);
      this.shake=Math.max(this.shake,22);
      this.sfx.explosion();
      this.lasers=[];
      this.bossGuards=[]; // Vexrift guard paddles die with their boss
      // Boss defeated in Campaign: award 5 premium gems (levels 5,10,15,...,100)
      if(this.mode==="campaign" && this.level%5===0) this.onGems(5);
    }
  }
  private destroyBrick(b:Brick,fire:boolean){
    if(b.dead) return; b.dead=true; this.bricksDestroyed++; this.chain++;
    if(this.chain>this.maxChain) this.maxChain=this.chain;
    let gain=Math.round(10*this.comboMult());
    if(this.goldenHits>0){ gain*=2; this.goldenHits--; this.sparks(b.x+b.w/2,b.y+b.h/2,"#ffcf4d",8); }
    this.score+=gain;
    // Block Points are earned only in Campaign and Siege (not Duel/Daily/Builder).
    if(this.mode==="campaign"||this.mode==="survival") this.onBP(0.5);

    // Track DDA metrics for campaign/survival
    if (this.mode === "campaign" || this.mode === "survival") {
      this.ddaMetrics.totalBricks++;
      this.ddaMetrics.avgCombo = (this.ddaMetrics.avgCombo * (this.ddaMetrics.totalBricks - 1) + this.comboMult()) / this.ddaMetrics.totalBricks;
      saveDDAMetrics(this.ddaMetrics);
    }

    this.burst(b.x+b.w/2,b.y+b.h/2,b.color,fire?26:14,fire); this.sfx.brick(this.chain); this.sfx.brickNote(b.cursed?"cursed":b.kind,b.row,this.chain); this.dropPower(b);

    // ---- ECHO CURSE: repeat last negative effect once when armed ----
    if(this.fx.echo > 0 && this.lastNegativeEffect){
      const curseKind = this.lastNegativeEffect;
      // Safety: never recurse Jinx or Echo
      if(curseKind !== "jinx" && curseKind !== "echo"){
        if(curseKind === "doomspreader"){
          // Doom Spreader's effect is the brick conversion itself, not just a timer
          this.applyDoomSpread(POWERS.doomspreader.duration ?? 10);
        } else if(curseKind === "shifter"){
          // Shifter's effect is the one-shot brick mutation, not a timer
          this.applyShifter();
        } else {
          const c = POWERS[curseKind];
          (this.fx as any)[curseKind] = Math.max((this.fx as any)[curseKind], c.duration ?? 7);
        }
        this.toast = { text: `ECHO: REPEATING ${POWERS[curseKind].name}`, color: POWERS[curseKind].color, t: 1.3 };
        this.sfx.powerBad();
      }
      // Consume Echo after using it - cannot recursively trigger
      this.fx.echo = 0;
    }

    // Boss fight: every destroyed brick respawns a normal brick with a random powerup
    if(this.mode==="campaign" && this.level%5===0 && this.bricks.some(bb=>bb.kind==="boss"&&!bb.dead)){
      this.respawnBrickWithPowerup(b);
    }
  }
  private respawnBrickWithPowerup(_b:Brick){
    const boss=this.bricks.find(bb=>bb.kind==="boss"&&!bb.dead);
    if(!boss) return;
    const cols=10; const w=survivalCellW();
    // Spawn a new normal brick at a random position below the boss
    const c=Math.floor(Math.random()*cols);
    const rowY=230+Math.floor(Math.random()*3)*28;
    const hp=Math.random()<0.4?2:1;
    const nb=B(colX(SURV_COLS,c),rowY,w,20,"normal",hp,"#ff9d2e","#7a4010");
    this.bricks.push(nb);
    const roll = Math.random();
    // 20% chance the new brick drops a helpful powerup when broken
    if(roll<0.2){
      const goodPowers:PowerKind[]=["wide","split","multi","magnet","shield","sticky","thunder","cannon","beam","drill","acid","chain","meteor","tag","golden","armorbreaker","igniter","hammer","helper"];
      const kind=goodPowers[Math.floor(Math.random()*goodPowers.length)];
      this.powerups.push({x:nb.x+nb.w/2,y:nb.y+nb.h/2,vy:POWERUP_FALL,kind,dead:false,sway:Math.random()*6});
    } else if(roll<0.5){
      // 30% chance it drops a curse (unchanged)
      const badPowers:PowerKind[]=["shrink","poison","gravity","teleport","blind","invert","frag","grease","tiny","twopaddle","heavy","ballshrink","jinx","doomspreader","echo","echohex","shifter"];
      const kind=badPowers[Math.floor(Math.random()*badPowers.length)];
      this.powerups.push({x:nb.x+nb.w/2,y:nb.y+nb.h/2,vy:POWERUP_FALL,kind,dead:false,sway:Math.random()*6});
    }
    // remaining 50% drop nothing
  }
  private spawnRow(y=86){ if(this.bricks.filter(b=>!b.dead).length>90) return; const row=this.siegeRow++; let spawned=0; const weights=survivalWeights(this.phase); const total=weights.reduce((s,w)=>s+w[1],0); const hp=standardHp(this.phase); for(let c=0;c<SURV_COLS;c++){ if(!chance(0.68) && (c<SURV_COLS-1||spawned>0)) continue; let r=Math.random()*total; let kind:BrickKind="normal"; for(const [k,wgt] of weights){ r-=wgt; if(r<=0){ kind=k; break; } } const bhp=kind==="normal"? hp : kind==="spitter"?2 : kind==="shielder"?5 : kind==="healer"?3 : 1; const b=makeSurvivalBrick(c, kind as any, kind==="boss"? 35: bhp, y); // boss mini random handled inside
              b.row=row; b.col=c; b.move=null; this.siegeGrid.add(b); this.bricks.push(b); spawned++; } }
  private advanceSiege(){
    if(this.mode!=="survival"||!this.siegeGrid.consumeClear()) return;
    // One row-height step only when the player finishes an occupied row/column.
    for(const brick of this.bricks){
      if(brick.dead) continue;
      brick.y+=28;
      if(brick.move) brick.move.baseY+=28;
    }
    this.spawnRow(86);
    this.toast={text:"LINE CLEAR — NEXT ROW",color:"#3ef2ff",t:1.2};
  }
  private onPhaseUp(){ this.banner={title:`PHASE ${this.phase}`,sub:phaseName(this.phase),t:2.4}; this.sfx.powerGood(); }

  private bossPool(boss:Brick): string[] {
    const bossId=(boss as unknown as {bossId?:BossId}).bossId ?? this.bossId;
    const ph=this.bossPhase;
    // First phase teaches the signature. Later phases add the same signature at much higher density.
    // All summon attacks now fire faster and more aggressively toward the paddle.
    if(bossId==="titan") return ["titanBurst","laser","summon","summon"];
    if(bossId==="viper") return ["viperRain","viperBeams","summon","summon"];
    if(bossId==="matriarch") return ["closingLasers","volley","fakeBalls","summon","summon"];
    if(bossId==="colossus") return ph>=2?["suicideSummon","sniperRush","colossusSummon","laser","summon","summon","greaseBolt","colossusSummonPhase3"]:["suicideSummon","sniperRush","colossusSummon","laser","summon","summon","colossusSummonPhase3"];
    if(bossId==="eclipse") return ["eclipse","laser","summon","summon"];
    if(bossId==="prism") return ["prismBeams","summon","summon"];
    if(bossId==="glitch") return ["glitchTeleport","glitchBeams","summon","summon"];
    if(bossId==="gridbreaker") return ["vexriftHelper","vexriftBeams","sniperVolley","suicideSummon","summon","vexriftSniperMode","summon"];
    if(bossId==="berserker") return ["berserkerRain","berserkerLaser","summon","summon","berserkerSummon"];
    return ph===1?["titanBurst","summon","summon"]:ph===2?["titanBurst","closingLasers","sniperRush","summon","summon"]:["titanBurst","closingLasers","sniperRush","suicideSummon","prismBeams","glitchTeleport","summon","summon"];
  }
  private pickBossAttack(boss:Brick): string { return pick(this.bossPool(boss)); }
  private applyCurse(){
    const curses:{k:keyof FxState,n:string,t:number}[]=[
      {k:"blind",n:"CURSE: BLIND SPOT",t:2.5},
      {k:"invert",n:"CURSE: INVERTED",t:7},
      {k:"shrink",n:"CURSE: HEAVY HANDS",t:8},
      {k:"teleport",n:"CURSE: TELEPORT",t:7},
      {k:"doomspreader",n:"CURSE: DOOM SPREADER",t:10},
    ];
    const c=pick(curses);
    if(c.k==="doomspreader") this.applyDoomSpread(c.t); else (this.fx[c.k] as number)+=c.t;
    // Boss-applied curses count as the "last negative effect" for Echo Curse
    this.lastNegativeEffect = c.k as PowerKind;
    this.toast={text:c.n,color:"#b96bff",t:1.4};
    this.sfx.powerBad();
  }

  private doBossAttack(boss:Brick, forced?:string){
    const ratio=boss.hp/boss.maxHp; this.bossAttackIdx++;
    const choice=forced ?? this.pickBossAttack(boss);
    const phase=this.bossPhase;
    // Increased severity for faster, more aggressive projectiles
    const severity=phase===1?1.2:phase===2?1.75:2.3;
    const cooldownScale=phase===1?1:phase===2?0.72:0.48;
    const cx=boss.x+boss.w/2; const cy=boss.y+boss.h;
    switch(choice){
      case "titanBurst":{
        // Titan phase 1 has only this tight burst pattern. Higher phases add bullets/speed.
        const n=5+(phase-1)*4, spread=0.16+(phase-1)*0.07, sp=210*severity;
        for(let i=0;i<n;i++){
          const a=(i-(n-1)/2)*spread;
          this.projectiles.push({x:cx+(i-(n-1)/2)*12,y:cy,vx:Math.sin(a)*sp,vy:Math.cos(a)*sp,r:5.5+(phase-1),kind:"boss",dead:false});
        }
        this.sfx.shoot(); boss.cool=2.35*cooldownScale;
        this.toast={text:`TITAN: BURST x${n}`,color:"#ff3d3d",t:1};
        break;
      }
      case "viperRain":{
        // A visible opening burst, followed by a sustained stream of aimed sniper bolts.
        const burst=5+(phase-1)*4, spread=0.18+(phase-1)*0.05, speed=220*severity;
        for(let i=0;i<burst;i++){
          const a=(i-(burst-1)/2)*spread;
          this.projectiles.push({x:cx+(i-(burst-1)/2)*14,y:cy,vx:Math.sin(a)*speed,vy:Math.cos(a)*speed,r:5,kind:"boss",dead:false});
        }
        this.bossViperRainT=4.5+(phase-1)*2.25;
        this.bossViperRainNext=0.08;
        this.sfx.shoot(); boss.cool=(4.8+(phase-1)*1.2)*cooldownScale;
        this.toast={text:`VIPER: BURST → SNIPER RAIN ${Math.ceil(this.bossViperRainT)}s`,color:"#c44dff",t:1.15};
        break;
      }
      case "fakeBalls":{
        // Matriarch summons fake balls that look like real balls, 1.3x larger.
        // Phase 1: 5 balls, Phase 2: 7 balls, Phase 3: 9 balls
        // They behave like real balls - bounce off walls/edges, apply grease curse on paddle hit
        // Same color/trail as player's current ball skin, no red glow.
        const count = 5 + (phase-1)*2; // 5 in phase 1, 7 in phase 2, 9 in phase 3
        const speed = 320 * severity;
        for(let i=0; i<count; i++){
          // Random direction in full circle
          const angle = rand(-Math.PI, Math.PI);
          this.projectiles.push({
            x: cx + rand(-30, 30),
            y: cy + rand(-10, 10),
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            r: BALL_R * 1.3, // 1.3x larger than real ball
            kind: "boss",
            grease: true, // GREASE curse on paddle hit
            fake: true, // identify as fake ball
            maxAge: 10 + phase * 2, // limited duration: 12s, 14s, 16s
            dead: false
          } as any);
        }
        // Sniper bullets fire alongside the fake balls (5 snipers, more aggressive as phases increase)
        const snipers = 5 + (phase-1)*2; // 5 in phase 1, 7 in phase 2, 9 in phase 3
        const snipSp = 420 * severity;
        for(let i=0; i<snipers; i++){
          const targetX = clamp(this.paddle.x + (i-(snipers-1)/2)*38 + rand(-15,15), 28, W-28);
          const dx = targetX - cx, dy = PADDLE_Y - cy;
          const snipLen = Math.hypot(dx, dy) || 1;
          this.projectiles.push({
            x: cx + rand(-25,25), y: cy,
            vx: (dx/snipLen) * snipSp,
            vy: (dy/snipLen) * snipSp,
            r: 4.5 + (phase-1)*0.5,
            kind: "snipe",
            dead: false
          });
        }
        this.sfx.shoot(); boss.cool = 3.5 * cooldownScale;
        this.toast={text:`MATRIARCH: FAKE BALLS${phase>=2?` + ${phase>2?'6':'4'} SNIPERS`:""}`,color:"#58ff9b",t:1.2};
        break;
      }
      case "suicideSummon":{
        // Colossus calls down a ring of suicide bricks that self-detonate
        // into falling fragments when broken, flanked by sniper guards.
        const count=3+(phase-1)*2, cols=[2,4,6,8,1,3,5,7];
        let spawned=0;
        for(let i=0;i<cols.length && spawned<count;i++){
          const c=cols[i], bx=colX(SURV_COLS,c);
          if(this.bricks.some(bb=>!bb.dead&&Math.abs(bb.x-bx)<20&&bb.y>220&&bb.y<300)) continue;
          const nb=makeSurvivalBrick(c,"suicide",1,250);
          nb.y=250; nb.x=bx; (nb as any).bossId=(boss as any).bossId;
          this.bricks.push(nb); spawned++;
        }
        const snipers=2+(phase-1), snipCols=[0,9,3,6];
        let snipSpawned=0;
        for(let i=0;i<snipCols.length && snipSpawned<snipers;i++){
          const c=snipCols[i], bx=colX(SURV_COLS,c);
          if(this.bricks.some(bb=>!bb.dead&&Math.abs(bb.x-bx)<20&&bb.y>290&&bb.y<360)) continue;
          const nb=makeSurvivalBrick(c,"sniper",1,320);
          nb.y=320; nb.x=bx; (nb as any).bossId=(boss as any).bossId;
          this.bricks.push(nb); snipSpawned++;
        }
        this.sfx.explosion(); this.shake=Math.max(this.shake,6);
        boss.cool=3.0*cooldownScale;
        const bossLabel=(boss as any).bossId==="gridbreaker"?"VEXRIFT":"COLOSSUS";
        this.toast={text:`${bossLabel}: SUICIDE SIEGE${snipSpawned>0?` + ${snipSpawned} SNIPERS`:""}`,color:"#ff5a1f",t:1.1};
        break;
      }
      case "sniperRush":{
        // A dense sweep of low sniper bricks, each aiming directly at the paddle.
        const count=4+(phase-1)*2, cols=[1,3,5,7,9,0,2,4,6,8];
        let spawned=0;
        for(let i=0;i<cols.length && spawned<count;i++){
          const c=cols[i], bx=colX(SURV_COLS,c);
          if(this.bricks.some(bb=>!bb.dead&&Math.abs(bb.x-bx)<20&&bb.y>300&&bb.y<380)) continue;
          const nb=makeSurvivalBrick(c,"sniper",1,340);
          nb.y=340; nb.x=bx; (nb as any).bossId=(boss as any).bossId;
          this.bricks.push(nb); spawned++;
        }
        this.sfx.lock(); this.shake=Math.max(this.shake,4);
        boss.cool=2.8*cooldownScale;
        this.toast={text:`COLOSSUS: SNIPER RUSH x${spawned}`,color:"#c44dff",t:1.1};
        break;
      }
      case "greaseBolt":{
        // Lightning boss curse: a greasy bolt that strikes the paddle, making it slide.
        // Dotted warning lines show where the bolt will land.
        const targetX = clamp(this.paddle.x + rand(-40,40), 30, W-30);
        // Telegraph: dotted warning lines from boss to target
        this.arcs.push({x1:cx,y1:cy,x2:targetX,y2:PADDLE_Y,t:1.2,dead:false,grease:true} as Arc);
        // Spawn the greasy projectile
        const dx=targetX-cx, dy=PADDLE_Y-cy, len=Math.hypot(dx,dy)||1;
        this.projectiles.push({x:cx,y:cy,vx:dx/len*520,vy:dy/len*520,r:5.5,kind:"boss",grease:true,dead:false});
        this.sfx.beam(); boss.cool=3.2*cooldownScale;
        this.toast={text:"COLOSSUS: GREASE BOLT — DODGE!",color:"#ffe95c",t:1.2};
        break;
      }
      case "eclipse":{
        const duration=5+(phase-1)*2.5;
        this.bossDarkT+=duration;
        this.inflictCurse("invisible", this.fx.invisible + duration);
        this.inflictCurse("ballshrink", this.fx.ballshrink + duration);
        // Darkness is paired with sniper probes and a burst fan so the attack is threatening, not only visual.
        const burst=7+(phase-1)*4, spread=0.2+(phase-1)*0.045, speed=225*severity;
        for(let i=0;i<burst;i++){
          const a=(i-(burst-1)/2)*spread;
          this.projectiles.push({x:cx+(i-(burst-1)/2)*11,y:cy,vx:Math.sin(a)*speed,vy:Math.cos(a)*speed,r:4.8,kind:"boss",dead:false});
        }
        const snipers=2+(phase-1)*2;
        for(let i=0;i<snipers;i++){
          const targetX=clamp(this.paddle.x+(i-(snipers-1)/2)*48+rand(-16,16),28,W-28);
          const dx=targetX-cx, dy=PADDLE_Y-cy, len=Math.hypot(dx,dy)||1, sniperSpeed=360*severity;
          this.projectiles.push({x:cx+(i-(snipers-1)/2)*18,y:cy,vx:dx/len*sniperSpeed,vy:dy/len*sniperSpeed,r:4.2,kind:"snipe",dead:false});
        }
        this.flash=Math.max(this.flash,0.28); this.shake=Math.max(this.shake,8); this.sfx.powerBad();
        boss.cool=4.2*cooldownScale;
        this.sfx.shoot();
        this.toast={text:`ECLIPSE: DARKNESS + ${snipers} SNIPERS + BURST`,color:"#8f6bff",t:1.3};
        break;
      }
      case "prismBeams":{
        // Prism fires sequential single lasers at paddle
        // Phase 1: 5 shots, Phase 2: 7 shots, Phase 3: 9 shots
        // Each shot: 0.7s warning, 0.6s active. Next warning starts after previous beam ends.
        // shot i: warn at attackStartTime + i * (warnTime + duration), active at attackStartTime + i * (warnTime + duration) + warnTime
        // This ensures no overlapping beams: warnTime=0.7, duration=0.6, total cycle=1.3s
        const shotCount = 5 + (phase - 1) * 2; // 5, 7, 9
        const width = 28;
        const duration = 0.55;
        const warnTime = 0.7; // 0.7 seconds to react before each beam fires
        this.createSequentialLaserAttack(
          boss, phase, shotCount, width, duration, warnTime, cx, cy, cooldownScale,
          `PRISM: ${shotCount} LASERS`, "#7ef0ff"
        );
        break;
      }
      case "viperBeams":{
        // Viper fires sequential lasers at the paddle
        // Phase 1: 5 shots, Phase 2: 7 shots, Phase 3: 9 shots
        // Each shot: 0.7s warning (to react), 0.6s active. Next warning starts after previous beam ends.
        const shotCount = 5 + (phase - 1) * 2; // 5, 7, 9
        const width = 28;
        const duration = 0.55;
        const warnTime = 0.7; // 0.7 seconds to react before each beam fires
        this.createSequentialLaserAttack(
          boss, phase, shotCount, width, duration, warnTime, cx, cy, cooldownScale,
          `VIPER: ${shotCount} LASERS`, "#c44dff"
        );
        break;
      }
      case "glitchBeams":{
        // Glitch fires sequential lasers at the paddle
        // Phase 1: 5 shots, Phase 2: 7 shots, Phase 3: 9 shots
        // Each shot: 0.7s warning (to react), 0.6s active. Next warning starts after previous beam ends.
        const shotCount = 5 + (phase - 1) * 2; // 5, 7, 9
        const width = 28;
        const duration = 0.55;
        const warnTime = 0.7; // 0.7 seconds to react before each beam fires
        this.createSequentialLaserAttack(
          boss, phase, shotCount, width, duration, warnTime, cx, cy, cooldownScale,
          `GLITCH: ${shotCount} LASERS`, "#ff2ea6"
        );
        break;
      }
      case "vexriftBeams":{
        // Vexrift fires sequential lasers at the paddle
        // Phase 1: 5 shots, Phase 2: 7 shots, Phase 3: 9 shots
        // Each shot: 0.7s warning (to react), 0.6s active. Next warning starts after previous beam ends.
        const shotCount = 5 + (phase - 1) * 2; // 5, 7, 9
        const width = 28;
        const duration = 0.55;
        const warnTime = 0.7; // 0.7 seconds to react before each beam fires
        this.createSequentialLaserAttack(
          boss, phase, shotCount, width, duration, warnTime, cx, cy, cooldownScale,
          `VEXRIFT: ${shotCount} LASERS`, "#00ffff"
        );
        break;
      }
      case "glitchTeleport":{
        // Glitch opens with a fast bullet burst aimed at the player.
        // If the ball is hit while teleport curse is active, the ball TELEPORTS
        // instead of dying. This creates a chaotic "bullet-hell + chaos" phase.
        const count=4+(phase-1)*3, sp=270*severity;
        for(let i=0;i<count;i++){
          const tx=clamp(this.paddle.x+rand(-20,20),30,W-30);
          const dx=tx-cx, dy=PADDLE_Y-cy, len=Math.hypot(dx,dy)||1;
          this.projectiles.push({x:cx+(i-(count-1)/2)*13,y:cy,vx:dx/len*sp,vy:dy/len*sp,r:4.8,kind:"boss",dead:false});
        }
        // Aimed seekers: START at 3 (doubling each phase)
        const seekers = Math.pow(2, phase-1) * 3; // 3, 6, 12
        for(let i=0;i<seekers;i++){
          const tx=clamp(this.paddle.x+(i-(seekers-1)/2)*42+rand(-18,18),30,W-30);
          const dx=tx-cx, dy=PADDLE_Y-cy, len=Math.hypot(dx,dy)||1, seekerSpeed=340*severity;
          this.projectiles.push({x:cx+(i-(seekers-1)/2)*14,y:cy,vx:dx/len*seekerSpeed,vy:dy/len*seekerSpeed,r:4.5,kind:"snipe",dead:false});
        }
        // Activate teleport curse — ball teleports on bullet hit instead of dying
        const duration=5.5+(phase-1)*2;
        this.inflictCurse("teleport", this.fx.teleport + duration);
        this.bossGlitchT+=duration; this.bossGlitchNext=Math.min(this.bossGlitchNext||0.85,0.85/phase);
        this.bossGlitchFlash=0.35; this.sfx.lock(); boss.cool=3.8*cooldownScale;
        this.sfx.shoot();
        this.toast={text:`GLITCH: BULLETS + TELEPORT ${Math.ceil(duration)}s`,color:"#ff2ea6",t:1.2};
        break;
      }
      case "fan":{
        const n=(3+Math.floor((1-ratio)*4))+(phase-1)*3, sp=(220+(1-ratio)*80)*severity;
        for(let i=0;i<n;i++){ const a=(i-(n-1)/2)*(0.32/phase); this.projectiles.push({x:cx+(i-(n-1)/2)*18,y:cy,vx:Math.sin(a)*sp,vy:Math.cos(a)*sp,r:5.5,kind:"boss",dead:false}); }
        this.sfx.shoot(); boss.cool=2.4*cooldownScale; this.toast={text:"BOSS: FAN BURST",color:"#ff3d3d",t:0.9};
        break;
      }
      case "rain":{
        const n=7+Math.floor((1-ratio)*6)+(phase-1)*5;
        for(let i=0;i<n;i++) this.projectiles.push({x:rand(80,W-80),y:cy+rand(-8,8),vx:rand(-45,45)*severity,vy:rand(180,290)*severity,r:5,kind:"boss",dead:false});
        this.sfx.shoot(); boss.cool=2*cooldownScale; this.toast={text:"BOSS: METEOR RAIN",color:"#ff5a1f",t:0.9};
        break;
      }
      case "barrage":{
        const n=12+(phase-1)*6, sp=260*severity;
        for(let i=0;i<n;i++){ const a=Math.PI/2+(i-(n-1)/2)*(0.18/phase); this.projectiles.push({x:cx+(i-(n-1)/2)*7,y:cy,vx:Math.sin(a)*sp,vy:Math.cos(a)*sp,r:4.5+(phase-1)*0.6,kind:"boss",dead:false}); }
        this.sfx.shoot(); boss.cool=2.2*cooldownScale; this.toast={text:"BOSS: BARRAGE",color:"#ff2ea6",t:0.9};
        break;
      }
      case "snipeVolley":{
        const n=phase===1?3:phase===2?5:7;
        for(let i=0;i<n;i++){ const tx=this.paddle.x+rand(-90,90), dx=tx-cx, dy=PADDLE_Y-cy, len=Math.hypot(dx,dy)||1, sp=(340+(1-ratio)*120)*severity; this.projectiles.push({x:cx+rand(-40,40),y:cy,vx:dx/len*sp,vy:dy/len*sp,r:4.8,kind:"boss",dead:false}); }
        this.sfx.lock(); boss.cool=1.9*cooldownScale; this.toast={text:"BOSS: SEEKER VOLLEY",color:"#c44dff",t:0.9};
        break;
      }
      case "sweep":{
        // Titan fires 3 simultaneous beams centered on paddle
        const width = 28;
        const duration = 0.55;
        const warnTime = 0.6;
        const spread = 100; // 100px apart
        const targetX = this.paddle.x + this.paddle.w/2;
        for(let i=-1; i<=1; i++){
          const laserTargetX = clamp(targetX + i * spread, width/2, W - width/2);
          const laser = {
            x: laserTargetX, w: width, t: duration, warn: warnTime,
            active: false, dead: false, duration: duration, applyTilt: true
          } as Laser;
          this.lasers.push(laser);
          this.arcs.push({x1:cx,y1:cy,x2:laserTargetX+width/2,y2:PADDLE_Y,t:warnTime + 0.1,dead:false});
        }
        this.sfx.laserWarn(); boss.cool = 10.0 * cooldownScale; // 10s cooldown
        this.toast={text:`TITAN: 3 LASER BEAMS`,color:"#ff9d2e",t:0.9};
        break;
      }
      case "summon":{
        // Every boss summons support bricks - 4 waves per phase (x2 amount), more brick types each phase
        // Waves at y=160, 210, 260, 310
        const waveCount = 4; // x2 amount = 4 waves
        const baseCount = 4 + (phase - 1) * 2;
        const kinds:BrickKind[]=["shielder","normal","sniper","suicide","healer","armor","spitter"];
        for(let wave=0; wave<waveCount; wave++){
          const count = baseCount + wave; // slightly more in each subsequent wave
          const y = 160 + wave * 50;
          const cols=[1,3,5,7,9,2,4,6,0,8];
          for(let i=0;i<count;i++){
            const c=cols[i%cols.length], bx=colX(SURV_COLS,c);
            if(this.bricks.some(bb=>!bb.dead&&Math.abs(bb.x-bx)<20&&bb.y>140&&bb.y<360)) continue;
            // Phase progression: more armor/healer/spitter in later phases
            let kind=pick(kinds);
            let hp = 1;
            if(kind==="normal") hp = phase===1?2:phase===2?3:4;
            else if(kind==="armor") hp = 9999;
            else if(kind==="healer") hp = 3;
            else if(kind==="shielder") hp = 4;
            else if(kind==="sniper") hp = 2;
            else if(kind==="suicide") hp = 1;
            else if(kind==="spitter") hp = 2;
            const nb=makeSurvivalBrick(c,kind,hp,y);
            nb.y=y; nb.x=bx; (nb as any).bossId=(boss as any).bossId;
            this.bricks.push(nb);
          }
        }
        // Fire 3 simultaneous laser beams centered on paddle
        const width = 28;
        const duration = 0.55;
        const warnTime = 0.6;
        const spread = 100; // 100px apart
        const targetX = this.paddle.x + this.paddle.w/2;
        for(let i=-1; i<=1; i++){
          const laserTargetX = clamp(targetX + i * spread, width/2, W - width/2);
          const laser = {
            x: laserTargetX - width/2, w: width, t: duration, warn: warnTime,
            active: false, dead: false, duration: duration, applyTilt: true
          };
          this.lasers.push(laser);
          this.arcs.push({x1:cx,y1:cy,x2:laserTargetX,y2:PADDLE_Y,t:warnTime + 0.1,dead:false});
        }
        this.sfx.laserWarn();
        this.sfx.block(); boss.cool = 10.0 * cooldownScale; // 10s cooldown
        this.toast={text:`BOSS: SUMMON WALL + 3 LASERS`,color:"#6a7488",t:0.9};
        break;
      }
      case "laser":{
        // 3 simultaneous laser beams centered on paddle
        const width = 28;
        const duration = 0.55;
        const warnTime = 0.6;
        const spread = 100; // 100px apart
        const targetX = this.paddle.x + this.paddle.w/2;
        for(let i=-1; i<=1; i++){
          const laserTargetX = clamp(targetX + i * spread, width/2, W - width/2);
          const laser = {
            x: laserTargetX - width/2, w: width, t: duration, warn: warnTime,
            active: false, dead: false, duration: duration, applyTilt: true
          } as Laser;
          this.lasers.push(laser);
          this.arcs.push({x1:cx,y1:cy,x2:laserTargetX,y2:PADDLE_Y,t:warnTime + 0.1,dead:false});
        }
        this.sfx.laserWarn(); boss.cool = 10.0 * cooldownScale; // 10s cooldown
        const color = (boss as any).bossId=== "viper"? "#c44dff": (boss as any).bossId=== "colossus"? "#ffe95c": (boss as any).bossId=== "eclipse"? "#8f6bff": "#ffd23e";
        this.toast={text:`BOSS: 3 LASER BEAMS`,color, t:0.9};
        break;
      }
      case "colossusSummon":{
        // Colossus fires a laser that summons MORE bricks than other bosses
        // Phase 1: 8 bricks, Phase 2: 12 bricks, Phase 3: 16 bricks
        const count = 8 + (phase-1)*4;
        const cols=[2,4,6,8,1,3,5,7,0,9]; // more columns
        for(let i=0;i<count;i++){
          const c=cols[i%cols.length], bx=colX(SURV_COLS,c);
          if(this.bricks.some(bb=>!bb.dead&&Math.abs(bb.x-bx)<20&&bb.y>180&&bb.y<260)) continue;
          const kind=chance(0.5)?"spitter":"sniper";
          const nb=makeSurvivalBrick(c,kind,phase===1?2:3,210);
          nb.y=210; nb.x=bx; (nb as any).bossId=(boss as any).bossId;
          this.bricks.push(nb);
        }
        this.sfx.laserFire(); this.shake=Math.max(this.shake,6);
        boss.cool=3.2*cooldownScale;
        this.toast={text:`COLOSSUS: LASER SUMMON x${count}`,color:"#ffe95c",t:1.1};
        break;
      }
      case "colossusSummonPhase3":{
        // Colossus summons a random Phase 3 boss (prism, glitch, gridbreaker, berserker)
        // as a helper boss with scaled HP (35% of normal) and a time limit.
        const summonedBossId = pick(PHASE_3_BOSSES);
        const baseLifetime = 15 + (this.bossPhase - 1) * 3;

        const summonedBoss = this.createSummonedBoss(
          summonedBossId, this.bossPhase, baseLifetime, "colossus"
        );

        this.bricks.push(summonedBoss);

        this.sfx.beam();
        this.shake = Math.max(this.shake, 10);
        boss.cool = 4.0 * cooldownScale;

        const summonedBossName = BOSSES[summonedBossId]?.name ?? "BOSS";
        this.toast = { text: `COLOSSUS: SUMMONS ${summonedBossName}!`, color: "#ff9d2e", t: 1.5 };
        break;
      }
      case "closingLasers":{
        // Matriarch converges two vertical walls inward at once, forcing the
        // player into the center safe lane. Each beam dies the instant it
        // reaches the center boundary — no lingering stopped walls.
        const width=36+(phase-1)*7, gap=190-(phase-1)*18, speed=125+phase*65;
        const leftIndex=this.lasers.push({x:4,w:width,t:10,warn:0.9/phase,active:false,dead:false} as Laser)-1;
        (this.lasers[leftIndex] as Laser & {vx:number;stopX:number}).vx=speed;
        (this.lasers[leftIndex] as Laser & {vx:number;stopX:number}).stopX=W/2-gap/2-width;
        const rightIndex=this.lasers.push({x:W-width-3,w:width,t:10,warn:0.9/phase,active:false,dead:false} as Laser)-1;
        (this.lasers[rightIndex] as Laser & {vx:number;stopX:number}).vx=-speed;
        (this.lasers[rightIndex] as Laser & {vx:number;stopX:number}).stopX=W/2+gap/2;
        this.sfx.laserWarn(); boss.cool=5.3*cooldownScale;
        this.toast={text:"MATRIARCH: LEFT WALL → CENTER ⟵ RIGHT",color:"#58ff9b",t:1.3};
        break;
      }
      case "volley":{
        // Matriarch fires projectiles at player
        // Phase 1: 1-3 continuous projectiles, then 7-13 burst
        // Phase 2+: 2-3 continuous projectiles, then 10-13 burst
        const continuousCount = 1 + (phase - 1); // 1, 2, 3
        const burstCount = 7 + (phase - 1) * 3; // 7, 10, 13
        const speed = 320 * severity;
        // Continuous volley phase
        const continuousProjCount = 1 + Math.min(continuousCount, 3); // 1-3
        for(let i=0; i<continuousProjCount; i++){
          const targetX = clamp(this.paddle.x + (i - continuousProjCount/2) * 20 + rand(-10, 10), 28, W-28);
          const dx = targetX - cx;
          const dy = PADDLE_Y - cy;
          const len = Math.hypot(dx, dy) || 1;
          this.projectiles.push({
            x: cx, y: cy,
            vx: (dx/len) * speed,
            vy: (dy/len) * speed,
            r: 6,
            kind: "boss",
            grease: true, // apply grease curse on paddle hit
            dead: false
          });
        }
        this.sfx.shoot();
        this.toast={text:`MATRIARCH: VOLLEY → BURST ${burstCount}`,color:"#58ff9b",t:1.2};
        boss.cool = 7.0 * cooldownScale;
        break;
      }
      case "curse":{ this.applyCurse(); boss.cool=2.4*cooldownScale; break; }
      case "vexriftHelper":{
        // VEXRIFT AI HELPER PADDLES — VISIBLE time-limited helpers
        // track the lowest ball heading toward the boss and intercept it.
        // Phase 1 → 1 helper (15s), Phase 2 → 2 helpers (18s), Phase 3 → 3 helpers (21s).
        // Helpers fight back using cannon, beam, and thunder attacks.
        // They apply GREASE curse to the paddle and are vulnerable (can be destroyed).
        const helpersToSpawn = phase; // 1, 2, 3
        const helperW = 72;
        const helperRowY = cy + 46; // just below the boss
        const baseDuration = 15 + (phase - 1) * 3; // 15s, 18s, 21s
        for(let i=0; i<helpersToSpawn; i++){
          const slotW = (W - 80) / 3;
          const hx = 50 + (i % 3) * slotW + (Math.floor(i / 3) > 0 ? 40 : 0);
          this.bossGuards.push({
            x: hx, y: helperRowY, w: helperW,
            hp: 4, maxHp: 4,       // Helpers have HP - can be destroyed
            life: baseDuration,    // seconds before auto-shatter
            dir: 0,                // AI-driven movement
            flash: 0,
            dead: false,
            skillTimer: 0          // timer for skill usage
          });
        }
        this.sfx.beam();
        boss.cool = 3.8 * cooldownScale;
        this.toast = { text: `VEXRIFT: ${helpersToSpawn} ELITE HELPER${helpersToSpawn>1?"S":""}!`, color: "#00ffff", t: 1.4 };
        break;
      }
      case "sniperVolley":{
        // Vexrift fires a volley of aimed sniper bullets at the paddle
        const count = 4 + (phase-1)*3; // 4, 7, 10
        for(let i=0;i<count;i++){
          const tx=clamp(this.paddle.x+(i-(count-1)/2)*42+rand(-18,18),30,W-30);
          const dx=tx-cx, dy=PADDLE_Y-cy, len=Math.hypot(dx,dy)||1, seekerSpeed=380*severity;
          this.projectiles.push({x:cx+(i-(count-1)/2)*16,y:cy,vx:dx/len*seekerSpeed,vy:dy/len*seekerSpeed,r:4.5,kind:"snipe",dead:false});
        }
        this.sfx.lock(); boss.cool=3.2*cooldownScale;
        this.toast={text:`VEXRIFT: SNIPER VOLLEY x${count}`,color:"#c44dff",t:1.2};
        break;
      }
      case "healWave":{
        const heals=phase;
        for(const o of this.bricks) if(!o.dead&&!o.armor&&o.kind!=="boss"&&o.hp<o.maxHp) o.hp=Math.min(o.maxHp,o.hp+heals);
        this.ring(boss.x+boss.w/2,boss.y+boss.h/2,"#58ff9b"); this.sfx.powerGood(); boss.cool=2.5*cooldownScale; this.toast={text:"BOSS: HEAL WAVE",color:"#58ff9b",t:0.9};
        break;
      }
      case "berserkerRain":{
        // Berserker's signature: rapid-fire bullet rain at the paddle.
        // Phase 1: 8 bullets, Phase 2: 12, Phase 3: 16.
        const count = 8 + (phase-1)*4;
        const spread = 0.22 + (phase-1)*0.04;
        const speed = 280 * severity;
        for(let i=0;i<count;i++){
          const a = (i-(count-1)/2)*spread;
          this.projectiles.push({x:cx+(i-(count-1)/2)*14,y:cy,vx:Math.sin(a)*speed,vy:Math.cos(a)*speed,r:4.5,kind:"boss",dead:false});
        }
        this.sfx.shoot(); boss.cool=2.0*cooldownScale;
        this.toast={text:`BERSERKER: RAGE RAIN x${count}`,color:"#ff4d6d",t:1.0};
        break;
      }
      case "berserkerLaser":{
        // Parallel laser beams aimed at player paddle - center the spread on the paddle
        const beamCount = 5 + (phase - 1) * 2.5; // 5, 7.5, 10 -> floor to 5, 7, 10
        const actualBeamCount = Math.floor(beamCount);
        const width = 28;
        const duration = 0.55;
        const warnTime = 0.6;
        const spread = Math.max(100, W / (actualBeamCount + 1));
        const paddleCenter = clamp(this.paddle.x + this.paddle.w/2, width/2 + spread * (actualBeamCount - 1) / 2, W - width/2 - spread * (actualBeamCount - 1) / 2);
        const startX = paddleCenter - spread * (actualBeamCount - 1) / 2;
        for(let i=0; i<actualBeamCount; i++){
          const targetX = clamp(startX + i * spread, width/2, W - width/2);
          const laser = {
            x: targetX - width/2, w: width, t: duration, warn: warnTime,
            active: false, dead: false, duration: duration, applyTilt: true
          } as Laser & {applyTilt?: boolean};
          this.lasers.push(laser);
          this.arcs.push({x1:cx,y1:cy,x2:targetX,y2:PADDLE_Y,t:warnTime + 0.1,dead:false});
        }
        this.sfx.laserWarn(); boss.cool = 3.5 * cooldownScale;
        this.toast={text:`BERSERKER: ${actualBeamCount} LASER BEAMS`,color:"#ff4d6d",t:1.0};
        break;
      }
      case "berserkerSummon":{
        // Berserker summons a random Phase 3 boss for limited duration
        const summonedBossId = pick(PHASE_3_BOSSES);
        const baseLifetime = 12 + (this.bossPhase - 1) * 2;

        const summonedBoss = this.createSummonedBoss(
          summonedBossId, this.bossPhase, baseLifetime, "berserker", 0.4
        );

        this.bricks.push(summonedBoss);

        this.sfx.beam();
        this.shake = Math.max(this.shake, 10);
        boss.cool = 4.0 * cooldownScale;

        const summonedBossName = BOSSES[summonedBossId]?.name ?? "BOSS";
        this.toast = { text: `BERSERKER: SUMMONS ${summonedBossName}!`, color: "#ff4d6d", t: 1.5 };
        break;
      }
    }
    if(ratio<0.3) this.shake=Math.max(this.shake,6);
  }

  private doSummonedBossAttack(summonedBoss: Brick, attack: string, cx: number, cy: number) {
    const phase = this.bossPhase;
    const severity = phase===1?1.2:phase===2?1.75:2.3;

    const summonedBossId = summonedBoss.bossId as BossId;
    const summonedDef = BOSSES[summonedBossId];
    if(!summonedDef) return;

    switch(attack) {
      case "prismBeams": {
        // Prism fires sequential lasers at the paddle
        // Phase 1: 3 shots, Phase 2: 4 shots, Phase 3: 5 shots
        // Each shot: 0.7s warning (to react), 0.6s active. Next warning starts after previous beam ends.
        const shotCount = 3 + (phase - 1); // 3, 4, 5
        const width = 28;
        const duration = 0.55;
        const warnTime = 0.7; // 0.7 seconds to react before each beam fires
        const attackStartTime = this.t;
        for(let i=0; i<shotCount; i++){
          const paddleCenter = clamp(this.paddle.x + this.paddle.w/2, width/2, W - width/2);
          const warnStart = attackStartTime + i * (warnTime + duration);
          const laser = {
            x: paddleCenter - width/2, // Laser x is left edge, centered on paddle
            w: width, t: duration, warn: warnTime, warnStart,
            active: false, dead: false, duration, applyTilt: true, fromSummoned: true,
            targetRevisit: true,
            warnStartReached: false
          } as Laser & {fromSummoned: boolean; warnStart?: number; targetRevisit?: boolean; warnStartReached?: boolean};
          this.lasers.push(laser);
          this.arcs.push({x1:cx,y1:cy,x2:paddleCenter,y2:PADDLE_Y,t:warnTime,dead:false,warnAt: warnStart});
        }
        this.sfx.laserWarn();
        break;
      }
      case "viperBeams": {
        // Viper fires sequential lasers at the paddle (summoned version - fewer shots)
        // Phase 1: 3 shots, Phase 2: 4 shots, Phase 3: 5 shots
        // Each shot: 0.7s warning (to react), 0.6s active. Next warning starts after previous beam ends.
        const shotCount = 3 + (phase - 1); // 3, 4, 5
        const width = 28;
        const duration = 0.55;
        const warnTime = 0.7; // 0.7 seconds to react before each beam fires
        const attackStartTime = this.t;
        for(let i=0; i<shotCount; i++){
          const paddleCenter = clamp(this.paddle.x + this.paddle.w/2, width/2, W - width/2);
          const warnStart = attackStartTime + i * (warnTime + duration);
          const laser = {
            x: paddleCenter - width/2, // Laser x is left edge, centered on paddle
            w: width, t: duration, warn: warnTime, warnStart,
            active: false, dead: false, duration, applyTilt: true, fromSummoned: true,
            targetRevisit: true,
            warnStartReached: false
          } as Laser & {fromSummoned: boolean; warnStart?: number; targetRevisit?: boolean; warnStartReached?: boolean};
          this.lasers.push(laser);
          this.arcs.push({x1:cx,y1:cy,x2:paddleCenter,y2:PADDLE_Y,t:warnTime,dead:false,warnAt: warnStart});
        }
        this.sfx.laserWarn();
        break;
      }
      case "glitchBeams": {
        // Glitch fires sequential lasers at the paddle (summoned version - fewer shots)
        // Phase 1: 3 shots, Phase 2: 4 shots, Phase 3: 5 shots
        // Each shot: 0.7s warning (to react), 0.6s active. Next warning starts after previous beam ends.
        const shotCount = 3 + (phase - 1); // 3, 4, 5
        const width = 28;
        const duration = 0.55;
        const warnTime = 0.7; // 0.7 seconds to react before each beam fires
        const attackStartTime = this.t;
        for(let i=0; i<shotCount; i++){
          const paddleCenter = clamp(this.paddle.x + this.paddle.w/2, width/2, W - width/2);
          const warnStart = attackStartTime + i * (warnTime + duration);
          const laser = {
            x: paddleCenter - width/2, // Laser x is left edge, centered on paddle
            w: width, t: duration, warn: warnTime, warnStart,
            active: false, dead: false, duration, applyTilt: true, fromSummoned: true,
            targetRevisit: true,
            warnStartReached: false
          } as Laser & {fromSummoned: boolean; warnStart?: number; targetRevisit?: boolean; warnStartReached?: boolean};
          this.lasers.push(laser);
          this.arcs.push({x1:cx,y1:cy,x2:paddleCenter,y2:PADDLE_Y,t:warnTime,dead:false,warnAt: warnStart});
        }
        this.sfx.laserWarn();
        break;
      }
      case "vexriftBeams": {
        // Vexrift fires sequential lasers at the paddle (summoned version - fewer shots)
        // Phase 1: 3 shots, Phase 2: 4 shots, Phase 3: 5 shots
        // Each shot: 0.7s warning (to react), 0.6s active. Next warning starts after previous beam ends.
        const shotCount = 3 + (phase - 1); // 3, 4, 5
        const width = 28;
        const duration = 0.55;
        const warnTime = 0.7; // 0.7 seconds to react before each beam fires
        const attackStartTime = this.t;
        for(let i=0; i<shotCount; i++){
          const paddleCenter = clamp(this.paddle.x + this.paddle.w/2, width/2, W - width/2);
          const warnStart = attackStartTime + i * (warnTime + duration);
          const laser = {
            x: paddleCenter - width/2, // Laser x is left edge, centered on paddle
            w: width, t: duration, warn: warnTime, warnStart,
            active: false, dead: false, duration, applyTilt: true, fromSummoned: true,
            targetRevisit: true,
            warnStartReached: false
          } as Laser & {fromSummoned: boolean; warnStart?: number; targetRevisit?: boolean; warnStartReached?: boolean};
          this.lasers.push(laser);
          this.arcs.push({x1:cx,y1:cy,x2:paddleCenter,y2:PADDLE_Y,t:warnTime,dead:false,warnAt: warnStart});
        }
        this.sfx.laserWarn();
        break;
      }
      case "summon": {
        // Summon support bricks
        const count = 2 + (phase-1);
        const cols = [1,3,5,7,9,2,4,6];
        const kinds:BrickKind[] = ["shielder","normal","sniper","suicide"];
        for(let i=0;i<count;i++) {
          const c = cols[i%cols.length], bx = colX(SURV_COLS,c);
          if(this.bricks.some(bb=>!bb.dead&&Math.abs(bb.x-bx)<20&&bb.y>180&&bb.y<260)) continue;
          const kind = pick(kinds);
          const hp = kind==="normal" ? (phase===1?2:3) : (kind==="shielder" ? 4 : 1);
          const nb = makeSurvivalBrick(c,kind,hp,210);
          nb.y = 210; nb.x = bx; (nb as any).bossId = summonedBossId;
          (nb as any).fromSummoned = true; // Mark as from summoned boss
          this.bricks.push(nb);
        }
        this.sfx.block();
        break;
      }
      case "glitchTeleport": {
        // Glitch bullets + teleport curse
        const count = 3 + (phase-1)*2;
        const sp = 240 * severity;
        for(let i=0;i<count;i++) {
          const tx = clamp(this.paddle.x + rand(-20,20), 30, W-30);
          const dx = tx - cx, dy = PADDLE_Y - cy, len = Math.hypot(dx,dy)||1;
          this.projectiles.push({x:cx+(i-(count-1)/2)*13,y:cy,vx:dx/len*sp,vy:dy/len*sp,r:4.5,kind:"boss",dead:false, fromSummoned: true});
        }
        const seekers = Math.pow(2, phase-1) * 2; // Fewer than normal
        for(let i=0;i<seekers;i++) {
          const tx = clamp(this.paddle.x+(i-(seekers-1)/2)*42+rand(-18,18),30,W-30);
          const dx = tx - cx, dy = PADDLE_Y - cy, len = Math.hypot(dx,dy)||1, seekerSpeed = 300*severity;
          this.projectiles.push({x:cx+(i-(seekers-1)/2)*14,y:cy,vx:dx/len*seekerSpeed,vy:dy/len*seekerSpeed,r:4.2,kind:"snipe",dead:false, fromSummoned: true});
        }
        const duration = 4 + (phase-1)*1.5;
        this.inflictCurse("teleport", duration);
        this.bossGlitchT += duration; this.bossGlitchNext = Math.min(this.bossGlitchNext||0.85,0.85/phase);
        this.bossGlitchFlash = 0.3; this.sfx.lock();
        this.sfx.shoot();
        break;
      }
      case "vexriftHelper": {
        // Summon helper paddles
        const helpersToSpawn = Math.min(phase, 2); // Max 2 helpers
        const helperW = 64;
        const helperRowY = cy + 40;
        const baseDuration = 10 + (phase - 1) * 2; // Shorter than normal
        for(let i=0; i<helpersToSpawn; i++) {
          const slotW = (W - 80) / 3;
          const hx = 50 + (i % 3) * slotW;
          this.bossGuards.push({
            x: hx, y: helperRowY, w: helperW,
            hp: 0, maxHp: 0,
            life: baseDuration,
            dir: 0,
            flash: 0,
            dead: false,
            skillTimer: 0,
            fromSummoned: true
          });
        }
        this.sfx.beam();
        break;
      }
      case "sniperVolley": {
        // Sniper bullets
        const count = 3 + (phase-1)*2;
        for(let i=0;i<count;i++) {
          const tx = clamp(this.paddle.x+(i-(count-1)/2)*42+rand(-18,18),30,W-30);
          const dx = tx - cx, dy = PADDLE_Y - cy, len = Math.hypot(dx,dy)||1, seekerSpeed = 350*severity;
          this.projectiles.push({x:cx+(i-(count-1)/2)*16,y:cy,vx:dx/len*seekerSpeed,vy:dy/len*seekerSpeed,r:4.2,kind:"snipe",dead:false, fromSummoned: true});
        }
        this.sfx.lock();
        break;
      }
      case "suicideSummon": {
        // Suicide bricks
        const count = 2 + (phase-1);
        const cols = [2,4,6,8,1,3,5,7];
        let spawned = 0;
        for(let i=0;i<cols.length && spawned<count;i++) {
          const c = cols[i], bx = colX(SURV_COLS,c);
          if(this.bricks.some(bb=>!bb.dead&&Math.abs(bb.x-bx)<20&&bb.y>220&&bb.y<300)) continue;
          const nb = makeSurvivalBrick(c,"suicide",1,250);
          nb.y = 250; nb.x = bx; (nb as any).bossId = summonedBossId;
          (nb as any).fromSummoned = true;
          this.bricks.push(nb); spawned++;
        }
        this.sfx.explosion(); this.shake = Math.max(this.shake,4);
        break;
      }
      case "vexriftSniperMode": {
        // VEXRIFT: Convert all currently alive summoned bricks to SNIPERS for 10 seconds
        // Summoned bricks track their origin, so we find all bricks from Vexrift
        const summonedBricks = this.bricks.filter(b =>
          !b.dead && !b.armor && b.kind!=="boss" && (b as any).fromSummoned
        );

        for(const b of summonedBricks){
          b.kind = "sniper";
          b.hp = 2;
          b.maxHp = 2;
          b.flash = 0.3;
        }

        // Store for restoration
        this.vexriftSummonedBricks.push(...summonedBricks);
        this.vexriftSniperConvertT = 10;

        this.sfx.beam();
        const boss = this.bricks.find(b => b.kind === "boss" && !b.dead)!;
        const phase = this.bossPhase;
        const cooldownScale = phase===1?1:phase===2?0.72:0.48;
        boss.cool = 6.0 * cooldownScale;
        const brickCount = summonedBricks.length;
        this.toast = { text: `VEXRIFT: ALL BRICKS → SNIPERS x${brickCount}!`, color: "#00ffff", t: 1.3 };
        break;
      }
      case "berserkerLaser": {
        // Parallel laser beams aimed at player paddle - center the spread on the paddle
        const beamCount = 5 + (phase - 1) * 2.5;
        const actualBeamCount = Math.floor(beamCount);
        const width = 28;
        const duration = 0.55;
        const warnTime = 0.6;
        const spread = Math.max(100, W / (actualBeamCount + 1));
        const paddleCenter = clamp(this.paddle.x + this.paddle.w/2, width/2 + spread * (actualBeamCount - 1) / 2, W - width/2 - spread * (actualBeamCount - 1) / 2);
        const startX = paddleCenter - spread * (actualBeamCount - 1) / 2;
        for(let i=0; i<actualBeamCount; i++){
          const targetX = clamp(startX + i * spread, width/2, W - width/2);
          const laser = {
            x: targetX - width/2, w: width, t: duration, warn: warnTime,
            active: false, dead: false, duration: duration, applyTilt: true, fromSummoned: true
          } as Laser & {fromSummoned: boolean; applyTilt?: boolean};
          this.lasers.push(laser);
          this.arcs.push({x1:cx,y1:cy,x2:targetX,y2:PADDLE_Y,t:warnTime + 0.1,dead:false});
        }
        this.sfx.laserWarn();
        break;
      }
      case "closingLasers": {
        // Matriarch closing lasers - smaller gap
        const width = 30;
        const gap = 160;
        const speed = 100;
        const leftIndex = this.lasers.push({x:4,w:width,t:10,warn:0.9/phase,active:false,dead:false, fromSummoned: true} as Laser & {fromSummoned: boolean;vx:number;stopX:number})-1;
        (this.lasers[leftIndex] as Laser & {vx:number;stopX:number}).vx = speed;
        (this.lasers[leftIndex] as Laser & {vx:number;stopX:number}).stopX = W/2-gap/2-width;
        const rightIndex = this.lasers.push({x:W-width-3,w:width,t:10,warn:0.9/phase,active:false,dead:false, fromSummoned: true} as Laser & {fromSummoned: boolean;vx:number;stopX:number})-1;
        (this.lasers[rightIndex] as Laser & {vx:number;stopX:number}).vx = -speed;
        (this.lasers[rightIndex] as Laser & {vx:number;stopX:number}).stopX = W/2+gap/2;
        this.sfx.laserWarn();
        break;
      }
      case "eclipse": {
        // Eclipse darkness + burst
        const duration = 3 + (phase-1)*1.5;
        this.bossDarkT += duration;
        this.inflictCurse("invisible", this.fx.invisible + duration);
        this.inflictCurse("ballshrink", this.fx.ballshrink + duration);
        const burst = 5 + (phase-1)*2;
        const spread = 0.22 + (phase-1)*0.04;
        const speed = 200 * severity;
        for(let i=0;i<burst;i++) {
          const a = (i-(burst-1)/2)*spread;
          this.projectiles.push({x:cx+(i-(burst-1)/2)*11,y:cy,vx:Math.sin(a)*speed,vy:Math.cos(a)*speed,r:4.5,kind:"boss",dead:false, fromSummoned: true});
        }
        const snipers = 1 + (phase-1);
        for(let i=0;i<snipers;i++) {
          const targetX = clamp(this.paddle.x+(i-(snipers-1)/2)*48+rand(-16,16),28,W-28);
          const dx = targetX - cx, dy = PADDLE_Y - cy, len = Math.hypot(dx,dy)||1, sniperSpeed = 330*severity;
          this.projectiles.push({x:cx+(i-(snipers-1)/2)*18,y:cy,vx:dx/len*sniperSpeed,vy:dy/len*sniperSpeed,r:4,kind:"snipe",dead:false, fromSummoned: true});
        }
        this.flash = Math.max(this.flash,0.2); this.shake = Math.max(this.shake,6); this.sfx.powerBad();
        this.sfx.shoot();
        break;
      }
      case "titanBurst": {
        // Titan burst pattern
        const n = 4 + (phase-1)*2;
        const spread = 0.18 + (phase-1)*0.05;
        const sp = 200 * severity;
        for(let i=0;i<n;i++) {
          const a = (i-(n-1)/2)*spread;
          this.projectiles.push({x:cx+(i-(n-1)/2)*10,y:cy,vx:Math.sin(a)*sp,vy:Math.cos(a)*sp,r:5,kind:"boss",dead:false, fromSummoned: true});
        }
        this.sfx.shoot();
        break;
      }
      case "viperRain": {
        // Viper rain burst
        const burst = 3 + (phase-1)*2;
        const spread = 0.2 + (phase-1)*0.04;
        const speed = 200 * severity;
        for(let i=0;i<burst;i++) {
          const a = (i-(burst-1)/2)*spread;
          this.projectiles.push({x:cx+(i-(burst-1)/2)*12,y:cy,vx:Math.sin(a)*speed,vy:Math.cos(a)*speed,r:4.5,kind:"boss",dead:false, fromSummoned: true});
        }
        this.sfx.shoot();
        break;
      }
      case "fakeBalls": {
        // Fake balls
        const count = 2 + (phase-1);
        const speed = 280 * severity;
        const spread = 0.25 + (phase-1)*0.1;
        for(let i=0; i<count; i++) {
          const a = (i-(count-1)/2)*spread + rand(-0.15,0.15);
          this.projectiles.push({
            x: cx + rand(-30, 30),
            y: cy + rand(-10, 10),
            vx: Math.sin(a) * speed,
            vy: Math.cos(a) * speed,
            r: BALL_R,
            kind: "boss",
            greaseDur: 3 + phase,
            fake: true,
            dead: false,
            fromSummoned: true
          } as any);
        }
        this.sfx.shoot();
        break;
      }
      default: {
        // Generic fallback - simple aimed burst
        const count = 3 + phase;
        const sp = 220 * severity;
        for(let i=0;i<count;i++) {
          const tx = clamp(this.paddle.x + rand(-40,40), 40, W-40);
          const dx = tx - cx, dy = PADDLE_Y - cy, len = Math.hypot(dx,dy)||1;
          this.projectiles.push({x:cx,y:cy,vx:dx/len*sp,vy:dy/len*sp,r:4.5,kind:"boss",dead:false, fromSummoned: true});
        }
        this.sfx.shoot();
      }
    }
  }

  private update(dt:number){
    this.t+=dt; this.runT+=dt;
    if(this.banner){ this.banner.t-=dt; if(this.banner.t<=0) this.banner=null; }
    if(this.toast){ this.toast.t-=dt; if(this.toast.t<=0) this.toast=null; }
    this.shake=Math.max(0,this.shake-dt*30); this.flash=Math.max(0,this.flash-dt*2); this.lifeFlash=Math.max(0,this.lifeFlash-dt*1.4); this.thunderHitFlash=Math.max(0,this.thunderHitFlash-dt*6); this.invuln=Math.max(0,this.invuln-dt); this.shieldFlash=Math.max(0,this.shieldFlash-dt*2.5);
    this.hexShieldFlash=Math.max(0,this.hexShieldFlash-dt*5);
    this.hexShieldBreak=Math.max(0,this.hexShieldBreak-dt*5);
    this.hexShieldTimer=Math.max(0,this.hexShieldTimer-dt);
    if(this.fx.trajectory>0) this.fx.trajectory = Math.max(0, this.fx.trajectory - dt);
    // Berserker red rage timer
    this.berserkT=Math.max(0,this.berserkT-dt);
    // Berserker bullet rain firing during red state
    if(this.berserkT > 0 && this.bossId === "berserker"){
      this.berserkRainNext -= dt;
      if(this.berserkRainNext <= 0){
        const boss=this.bricks.find(b=>b.kind==="boss"&&!b.dead);
        if(boss){
          const cx=boss.x+boss.w/2; const cy=boss.y+boss.h;
          const phase=this.bossPhase;
          const count = 6 + (phase-1)*3; // 6, 9, 12 bullets
          const spread = 0.18 + (phase-1)*0.03;
          const speed = 300;
          for(let i=0;i<count;i++){
            const a = (i-(count-1)/2)*spread;
            this.projectiles.push({x:cx+(i-(count-1)/2)*12,y:cy,vx:Math.sin(a)*speed,vy:Math.cos(a)*speed,r:4,kind:"boss",dead:false});
          }
        }
        this.berserkRainNext = 0.35; // fire every 0.35s
      }
    }
    this.bossDarkT=Math.max(0,this.bossDarkT-dt);
    this.bossGlitchT=Math.max(0,this.bossGlitchT-dt);
    this.bossGlitchFlash=Math.max(0,this.bossGlitchFlash-dt*2.8);
    this.bossStunFlash=Math.max(0,this.bossStunFlash-dt*3);
    // Boss mock timer
    if(this.bossMock){ this.bossMock.t -= dt; if(this.bossMock.t <= 0) this.bossMock = null; }
    // Boss damage numbers
    for(const dmg of this.bossDamageNumbers){ dmg.t -= dt; dmg.y += dmg.vy * dt; dmg.vy *= 0.98; }
    this.bossDamageNumbers = this.bossDamageNumbers.filter(d => d.t > 0);
    // Glitch King keeps teleporting the ball and fires a small aimed volley
    // Viper's opening burst hands off into a limited continuous sniper-rain phase.
    if(this.bossViperRainT>0){
      this.bossViperRainT=Math.max(0,this.bossViperRainT-dt);
      this.bossViperRainNext-=dt;
      if(this.bossViperRainNext<=0){
        const boss=this.bricks.find(brick=>brick.kind==="boss"&&!brick.dead);
        if(boss){
          const phase=this.bossPhase;
          const severity=phase===1?1:phase===2?1.55:2.2;
          const n=phase===1?1:phase===2?2:3;
          const cx=boss.x+boss.w/2, cy=boss.y+boss.h;
          for(let i=0;i<n;i++){
            const targetX=clamp(this.paddle.x+(i-(n-1)/2)*42+rand(-14,14),30,W-30);
            const dx=targetX-cx, dy=PADDLE_Y-cy, len=Math.hypot(dx,dy)||1, speed=330*severity;
            this.projectiles.push({x:cx+(i-(n-1)/2)*14,y:cy,vx:dx/len*speed,vy:dy/len*speed,r:4.6,kind:"snipe",dead:false});
          }
          this.sfx.lock();
        }
        const interval=this.bossPhase===1?0.34:this.bossPhase===2?0.22:0.14;
        this.bossViperRainNext+=interval;
      }
      if(this.bossViperRainT<=0){ this.toast={text:"VIPER RAIN CLEARED",color:"#c44dff",t:0.9}; }
    }
    const fx=this.fx; for(const k of FX_KEYS) fx[k]=Math.max(0,fx[k]-dt);
    if(fx.echo>0){ /* Echo curse armed state - consumed in destroyBrick() */ }

    // Doom Spreader expiry: restore converted bricks
    if(this.fx.doomspreader <= 0 && this.doomConvertedBricks.length > 0){
      for(const entry of this.doomConvertedBricks){
        const b = this.bricks.find(br => br === entry.brick);
        if(b && !b.dead && !b.armor && b.kind!=="boss"){
          b.kind = entry.originalKind;
          b.hp = entry.originalHp;
          b.maxHp = b.hp;
        }
      }
      this.toast = { text: "DOOM SPREADER EXPIRED", color: "#8a2035", t: 0.8 };
      this.doomConvertedBricks = [];
    }

    // Vexrift sniper conversion expiry: restore all summoned bricks to normal
    this.vexriftSniperConvertT = Math.max(0, this.vexriftSniperConvertT - dt);
    if(this.vexriftSniperConvertT <= 0 && this.vexriftSummonedBricks.length > 0){
      for(const b of this.vexriftSummonedBricks){
        if(!b.dead && !b.armor && b.kind!=="boss"){
          b.kind = "normal";
          b.hp = 2;
          b.maxHp = 2;
        }
      }
      this.toast = { text: "VEXRIFT SNIPER MODE ENDS", color: "#00ffff", t: 0.9 };
      this.vexriftSummonedBricks = [];
    }

    // Echo Hex phase balls: expire the 10s lifetime and drop them from the ball pool
    if(this.fx.echohex <= 0){
      for(let i=this.balls.length-1;i>=0;i--){
        const b=this.balls[i];
        if(b.phasesThroughBricks){ b.dead=true; this.balls.splice(i,1); }
      }
    }

    // challenge timer
    if((this.mode==="daily"||this.mode==="weekly")&&this.challengeTimeLeft!=null){
      const limit=this.challenge?.timeLimit ?? 240;
      this.challengeElapsed=clamp(limit-this.challengeTimeLeft,0,limit);
      this.checkChallengeQuests();
      this.challengeTimeLeft-=dt;
      if(this.challengeTimeLeft<=0){
        this.challengeTimeLeft=0;
        this.challengeElapsed=limit;
        // Final timer-boundary quest check (e.g. "survive 4:00") before the
        // run ends — without this, a survive-to-limit quest would never
        // register if the run ends on the boundary.
        this.checkChallengeQuests();
        // The headline clear quest allots 4:00; running out ends the run.
        if(this.bricks.some(b=>!b.dead&&!b.armor)) this.gameOver();
      }
    }

    const worldScale=fx.freeze>0?0.12:1; const ballScale=fx.freeze>0?0.08:1; const enemyScale=worldScale;

    // paddle
    const invert=fx.invert>0?-1:1;
    const prevX=this.paddle.x;
    // STUN: freeze the paddle completely
    if(fx.stun>0){
      this.paddle.vx=0;
    } else if(fx.grease>0){
      let tvx=0;
      if(this.lastInput==="keys"){ const dir=(this.keys.right?1:0)-(this.keys.left?1:0); tvx=dir*PADDLE_SPEED*invert; }
      else if(this.mouseX!=null){ const target=invert<0?W-this.mouseX:this.mouseX; tvx=clamp((target-this.paddle.x)*9,-PADDLE_SPEED,PADDLE_SPEED); }
      this.paddle.vx += (tvx-this.paddle.vx)*(1-Math.exp(-10*dt));
      this.paddle.vx *= Math.pow(0.55,dt);
      this.paddle.x += this.paddle.vx*dt;
    } else if(this.lastInput==="keys"){ const dir=(this.keys.right?1:0)-(this.keys.left?1:0); this.paddle.x+=dir*PADDLE_SPEED*this.paddleSens*invert*dt; this.paddle.vx=dir*PADDLE_SPEED*this.paddleSens*invert; }
    else if(this.mouseX!=null){ const target=invert<0?W-this.mouseX:this.mouseX; this.paddle.x+=(target-this.paddle.x)*(1-Math.exp(-16*dt)); this.paddle.vx=dt>0?(this.paddle.x-prevX)/dt:0; this.paddle.vx *= this.paddleSens; }
    this.paddleFlash = Math.max(0, this.paddleFlash - dt*3.2);
    // Trail skins leave particles behind as they move.
    const trail = paddleDef(this.paddleSkinId).trail;
    if(trail && Math.abs(this.paddle.vx) > 190 && Math.random() < 0.7){
      const px=this.paddle.x - Math.sign(this.paddle.vx)*this.paddle.w/2;
      if(trail==="lava") this.pushP({x:px+rand(-8,8),y:this.py()+PADDLE_H,vx:-this.paddle.vx*0.12,vy:rand(20,70),life:rand(0.3,0.6),max:0.6,size:rand(2,4),color:pick(["#ff6a2e","#ffb02e","#8a4a20"]),grav:-40,kind:"dot",dead:false});
      else if(trail==="spark") this.pushP({x:px+rand(-6,6),y:this.py()+rand(0,PADDLE_H),vx:-this.paddle.vx*0.2,vy:rand(-40,40),life:rand(0.12,0.3),max:0.3,size:rand(1.5,3),color:pick(["#ffe95c","#b4f0ff","#ffffff"]),grav:60,kind:"dot",dead:false});
      else this.pushP({x:px+rand(-10,10),y:this.py()+rand(0,PADDLE_H),vx:-this.paddle.vx*0.08,vy:rand(-15,15),life:rand(0.3,0.6),max:0.6,size:rand(2,5),color:"rgba(220,232,255,0.7)",grav:-10,kind:"dot",dead:false});
    }
    const wideBonus = fx.wide>0 ? 1.5 + Math.min(0.6, Math.max(0, fx.wide-15)*0.02) : 1;
    const targetW=PADDLE_BASE_W*wideBonus*(fx.tiny>0?0.4:1)*(fx.shrink>0?0.55:1);
    if(Math.abs(targetW-this.paddle.w)>PADDLE_BASE_W*0.18) this.paddle.w=targetW;
    else this.paddle.w+=(targetW-this.paddle.w)*(1-Math.exp(-8*dt)); const half=this.paddle.w/2; this.paddle.x=clamp(this.paddle.x,half+8,W-half-8);
    if(fx.frag>0){ const gap=12; const sw=(this.paddle.w-2*gap)/3; const off=sw/2+gap+5; const targets=[this.paddle.x-off,this.paddle.x,this.paddle.x+off]; const rates=[2.6,10,2.1]; for(let i=0;i<3;i++) this.segX[i]+=(targets[i]-this.segX[i])*(1-Math.exp(-rates[i]*dt)); } else { this.segX[0]=this.paddle.x; this.segX[1]=this.paddle.x; this.segX[2]=this.paddle.x; }

    // ---- helper paddle: tracks the lowest ball, intercepts above the main paddle
    if(this.helper.active){
      this.helper.life-=dt;
      if(this.helper.life<=0){ this.helper.active=false; this.toast={text:"HELPER LEFT",color:"#7f93c8",t:0.9}; }
      else {
        let target=this.paddle.x;
        let bestY=-Infinity;
        for(const b of this.balls){ if(b.stuck||b.vy<=0) continue; if(b.y>bestY){ bestY=b.y; target=b.x; } }
        this.helper.x+=(target-this.helper.x)*(1-Math.exp(-7*dt));
        const hw=this.helper.w/2;
        this.helper.x=clamp(this.helper.x,hw+8,W-hw-8);
      }
    }

    // Vexrift AI helper paddles: track lowest ball heading toward boss
    for(const g of this.bossGuards){
      if(g.dead) continue;
      g.flash=Math.max(0,g.flash-dt*2);
      g.life-=dt;
      if(g.life<=0){
        g.dead=true;
        this.burst(g.x,g.y+PADDLE_H/2,"#00ffff",18,false);
        this.sfx.brick(1);
        this.toast={text:"VEXRIFT HELPER EXPIRED",color:"#00ffff",t:0.9};
        continue;
      }
      // AI: track lowest ball moving toward boss row
      let target=g.x;
      let bestY=-Infinity;
      for(const b of this.balls){
        if(b.stuck||b.vy<=0) continue;
        if(b.y>bestY){ bestY=b.y; target=b.x; }
      }
      // Only move if a ball is above the helper
      if(bestY > g.y){
        g.x+=(target-g.x)*(1-Math.exp(-7*dt));
        const gw=g.w/2;
        g.x=clamp(g.x,gw+8,W-gw-8);
      }
      // AI Skill Usage: Helpers use ONCE cannon/beam/thunder attacks
      g.skillTimer = (g.skillTimer ?? 0) + dt;
      if(g.skillTimer >= 2.0){ // every 2 seconds, use a random offensive skill
        g.skillTimer = 0;
        // Helpers ONLY use: cannon, beam, thunder - NOT healWave
        const offensiveSkills = ["thunder", "cannon", "beam"];
        const skill = pick(offensiveSkills);
        const cx = g.x;
        const cy = g.y;
        if(skill === "thunder"){
          // Helper thunder: create chain lightning from helper position, targeting player
          // Bricks damaged by helper thunder can still damage boss normally
          this.sparks(cx, cy, "#ffe95c", 12);
          this.sfx.powerGood();
          // Apply grease curse to paddle when thunder hits bricks near it
          for(const b of this.bricks){
            if(b.dead || b.armor || b.kind==="boss") continue;
            const dist = Math.hypot(b.x + b.w/2 - cx, b.y + b.h/2 - cy);
            if(dist < 80){
              this.arcs.push({
                x1: cx, y1: cy,
                x2: b.x + b.w/2, y2: b.y + b.h/2,
                t: 0.35, dead: false,
              });
              b.flash = 0.25;
              this.sparks(b.x + b.w/2, b.y + b.h/2, "#ffe95c", 5);
              if(Math.abs(b.x + b.w/2 - this.paddle.x) < 60) {
                // Brick is near paddle - apply grease curse
                this.inflictCurse("grease", 3);
                this.toast={text:"PADDLE GREASED!",color:"#ffd23e",t:1.0};
              }
            }
          }
        }else if(skill === "cannon"){
          // Fire cannon shell toward paddle - CANNOT damage boss, applies grease curse to paddle
          const dx = this.paddle.x - cx;
          const dy = PADDLE_Y - cy;
          const len = Math.hypot(dx, dy) || 1;
          this.projectiles.push({x:cx,y:cy,vx:dx/len*460,vy:dy/len*460,r:7,kind:"boss",player:false,explosive:true,dead:false,fromHelper:true});
          this.sfx.shoot();
        }else if(skill === "beam"){
          // Beam from helper - CANNOT damage boss, applies grease curse to paddle
          this.beams.push({x:cx-26,w:52,t:0.5,max:0.5,dead:false,fromHelper:true});
          this.sfx.laserFire();
        }
        g.flash = 0.4;
      }
    }
    this.bossGuards=this.bossGuards.filter(g=>!g.dead);

    // survival phase + endless campaign ramping
    if(this.mode==="survival"){
      this.phaseT+=dt; if(this.phaseT>=60){ this.phaseT-=60; this.phase++; this.onPhaseUp(); }
      this.timeSurvived+=dt; this.score+=10*dt;
      // No timed spawning or descent: only advanceSiege() may shift the grid.
    }
    // In campaign, also add subtle endless siege after level 10: occasional enemy bricks shoot more
    // Siege vertical positions stay fixed between row/column clears.
    // also increase attack frequency over time
    const attackBoost = this.mode==="campaign" ? 1+ (this.level-1)*0.06 : this.mode==="survival" ? 1+ (this.phase-1)*0.16 : 1+ (this.phase-1)*0.08;

    // bricks
    this.sniperAim=null;
    const boss=this.bricks.find(b=>b.kind==="boss"&&!b.dead);
    if(boss && this.mode!=="survival"){
      const isBossBattle = (this.mode==="daily"||this.mode==="weekly") || (this.mode==="campaign" && this.level%5===0);
      const dmg=1-boss.hp/boss.maxHp;
      if(!isBossBattle){
        // Legacy gentle sway for custom/other boss levels (not the new continuous slide).
        boss.x=W/2 - boss.w/2 + Math.sin(this.t*(0.5+dmg*0.4))*(18+dmg*22);
      }
      boss.y=96 + Math.sin(this.t*0.7)*6;
    }
    for(const b of this.bricks){
      if(b.dead) continue; if(b.flash>0) b.flash-=dt;
      if(b.armor && (b.armorGlowT ?? 0) > 0){ b.armorGlowT! -= dt; if(b.armorGlowT! <= 0){ b.armorGlowT = 0; b.hp = b.armorOriginalHp ?? b.maxHp; b.maxHp = b.hp; } }
      if(this.mode==="survival"){
        // No vertical oscillation or automatic descent in Siege.
        if(b.y+b.h > H-6){
          const paddleHalf=this.paddle.w/2+10; const overPaddle=b.x+b.w > this.paddle.x - paddleHalf && b.x < this.paddle.x + paddleHalf;
          this.siegeGrid.remove(b); // Falling offscreen is not a player line clear.
          b.dead=true; this.burst(b.x+b.w/2, H-10, "#ff3d5a", 18,false);
          if(overPaddle){
            // ricochet instead of life loss: push ball
            if(this.balls.some(bb=>!bb.stuck)){
              this.sparks(b.x+b.w/2, H-10, "#ffd23e",12);
              // impulse balls
              for(const ball of this.balls) if(!ball.stuck){ ball.vy = -Math.abs(ball.vy)*1.05; ball.vx += rand(-60,60); }
            } else {
              // no balls? still gentle shake
              this.shake=Math.max(this.shake,3);
            }
          } else this.sparks(b.x+b.w/2, H-10, "#ff7a1f",8);
          continue;
        }
      } else if(b.move && b.kind!=="boss") b.y=b.move.baseY + Math.sin(this.t*b.move.speed + b.move.ph)*b.move.amp;

      // Enemy brick attacks run in ALL modes including survival/siege
      if(b.kind==="spitter"){ b.cool-=dt*enemyScale*attackBoost; const invisibleSlow = fx.invisible>0 ? 0.25 : 1; if(b.cool<=0){ b.cool=5/(attackBoost*invisibleSlow); this.projectiles.push({x:b.x+b.w/2,y:b.y+b.h+2,vx:0,vy:160+this.phase*22,r:5,kind:"spit",dead:false,maxAge:8}); this.sfx.shoot(); } }
      else if(b.kind==="sniper"){ b.cool-=dt*enemyScale*attackBoost; const invisibleSlow = fx.invisible>0 ? 0.2 : 1; if(b.cool<0.8&&b.cool>0) this.sniperAim={x:b.x+b.w/2,y:b.y+b.h/2,tx:this.paddle.x,ty:PADDLE_Y,t:0.8}; if(b.cool<=0){ b.cool=(6+Math.random()*2)/invisibleSlow; const cx=b.x+b.w/2, cy=b.y+b.h/2; const sp=380+this.phase*25; const nBolts=Math.random()<0.5?2:1; for(let i=0;i<nBolts;i++){ let aimX=this.paddle.x+rand(-10,10); if(nBolts===2){ const pcx=this.paddle.x+this.paddle.w/2; aimX=(i===0?pcx-this.paddle.w*0.5:pcx+this.paddle.w*0.5)+rand(-8,8); } const dx=aimX-cx, dy=PADDLE_Y-cy; const len=Math.hypot(dx,dy)||1; this.projectiles.push({x:cx,y:cy,vx:(dx/len)*sp,vy:(dy/len)*sp,r:4.5,kind:"snipe",dead:false,maxAge:6,fall:rand(0,220)}); } this.sfx.lock(); } }
      else if(b.kind==="healer"){ b.cool-=dt*enemyScale; if(b.cool<=0){ b.cool=10; for(const o of this.bricks) if(!o.dead&&!o.armor&&o.hp<o.maxHp) o.hp++; this.ring(b.x+b.w/2,b.y+b.h/2,"#58ff9b"); } }
      else if(b.kind==="boss"){
        // CONTINUOUS HORIZONTAL SLIDE — in boss battles only (campaign every 5
        // levels, daily/weekly challenges), not survival mini-bosses. Faster on
        // each phase. Bounces off the field edges.
        if(this.mode==="campaign"||this.mode==="daily"||this.mode==="weekly"){
          const slideSpeed = this.bossPhase===1 ? 120 : this.bossPhase===2 ? 180 : 240;
          b.x += this.bossMoveDir * slideSpeed * dt;
          const mLeft=30, mRight=W-30;
          if(b.x < mLeft){ b.x = mLeft; this.bossMoveDir = 1; }
          else if(b.x+b.w > mRight){ b.x = mRight-b.w; this.bossMoveDir = -1; }
        }

        // phase thresholds
        const ratio=b.hp/b.maxHp;
        const newPhase = ratio>0.66?1: ratio>0.33?2:3;
        if(newPhase!==this.bossPhase){
          this.bossPhase=newPhase;
          this.banner={title:`PHASE ${newPhase}`, sub: newPhase===3? "ENRAGE MODE":"BOSS ADAPTS", t:1.6};
          this.shake=Math.max(this.shake,14); this.flash=Math.max(this.flash,0.3); this.sfx.ignite();
          if(newPhase>=2) this.applyCurse();
        }
        if(this.bossVulnerable>0){ this.bossVulnerable-=dt; }
        // BERSERKER red state: replaces normal attack cycle with bullet rain
        else if(this.bossId === "berserker" && this.berserkT > 0){
          // Bullet rain fires from update() - just skip normal telegraph/cycle
        }
        else if(this.bossTelegraph){
          this.bossTelegraphT-=dt;
          if(this.bossTelegraphT<=0){
            const atk=this.bossTelegraph; this.bossTelegraph=null;
            this.doBossAttack(b, atk);
            if(this.bossPhase===2 && chance(0.45)) this.doBossAttack(b, atk);
            if(this.bossPhase===3){ this.doBossAttack(b, atk); this.doBossAttack(b, atk); } // enrage: three heavy volleys
            this.bossVulnerable=this.bossPhase===1?1.6:this.bossPhase===2?1.25:0.9;
          }
        } else {
          b.cool-=dt*(this.bossPhase===3?1.35:this.bossPhase===2?1.18:1);
          if(b.cool<=0){ this.bossTelegraph=this.pickBossAttack(b); this.bossTelegraphT=this.bossPhase===1?0.95:this.bossPhase===2?0.72:0.5; this.sfx.laserWarn(); this.shake=Math.max(this.shake,3); }
        }
      }
    }

    // Handle summoned boss lifetime (Colossus Phase 3 summons)
    for(const b of this.bricks) {
      if(b.kind === "boss" && (b as any).isSummoned) {
        const summonedLifetime = (b as any).summonedLifetime ?? 0;
        (b as any).summonedLifetime = summonedLifetime - dt;

        if((b as any).summonedLifetime <= 0) {
          // Summoned boss expires - shatter with visual effect
          this.burst(b.x + b.w/2, b.y + b.h/2, b.color, 30, true);
          this.sparks(b.x + b.w/2, b.y + b.h/2, b.edge, 12);
          this.shake = Math.max(this.shake, 8);
          this.sfx.explosion();
          b.dead = true;
          this.toast = { text: "SUMMONED BOSS SHATTERS!", color: b.color, t: 1.2 };
        } else {
          // Summoned boss attacks using its normal attacks
          const summonedBossId = b.bossId as BossId;
          const summonedDef = BOSSES[summonedBossId];
          if(summonedDef) {
            // Initialize summoned boss attack timer if not set
            if((b as any).summonedAttackTimer === undefined) {
              (b as any).summonedAttackTimer = 0;
            }
            (b as any).summonedAttackTimer -= dt;

            if((b as any).summonedAttackTimer <= 0) {
              // Pick a random attack from the summoned boss's attack pool
              const attacks = summonedDef.attacks;
              const attack = pick(attacks);

              // Execute the attack but mark projectiles as from summoned boss
              const cx = b.x + b.w/2;
              const cy = b.y + b.h;

              // Call doBossAttack with forced attack, but we need to handle the case
              // Since doBossAttack uses this.bossId etc, we'll handle summoned attacks inline
              this.doSummonedBossAttack(b, attack, cx, cy);

              // Reset attack timer (faster than normal boss)
              (b as any).summonedAttackTimer = 2.0 + Math.random() * 2.0; // 2-4 seconds between attacks
            }
          }
        }
      }
    }

    this.bricks=this.bricks.filter(b=>!b.dead);

    // waves
    for(const w of this.waves){
      w.t-=dt; const p=1-w.t/w.maxT; w.r=p*w.maxR; if(w.t<=0) w.dead=true;
      const hitSet=(w as any).hit as Set<Brick>;
      for(const b of this.bricks){ if(b.dead||b.armor||hitSet.has(b)) continue; const dx=b.x+b.w/2-w.x, dy=b.y+b.h/2-w.y; const dist=Math.hypot(dx,dy); if(dist<=w.r){ hitSet.add(b); if(b.kind==="boss") this.damageBoss(b,8); else { b.hp-=3; if(b.hp<=0) this.destroyBrick(b,false); else { b.flash=0.2; this.sfx.brick(1); } } } }
      for(const pr of this.projectiles){ if(pr.dead) continue; const dx=pr.x-w.x, dy=pr.y-w.y; if(dx*dx+dy*dy <= w.r*w.r){ pr.dead=true; this.projectilesBlocked++; this.score+=5; this.sparks(pr.x,pr.y,"#3ef2ff",6); } }
      for(const ls of this.lasers){ if(ls.dead) continue; const lx=ls.x+ls.w/2; const d=Math.hypot(lx-w.x,(H/2)-w.y); if(d<w.r) ls.dead=true; }
    }
    this.waves=this.waves.filter(w=>!w.dead);

    // lasers
    for(const ls of this.lasers){
      // Warn phase: count down before the beam activates
      if(!ls.active && ls.warn>0){
        // For sequential lasers, check if warnStart time has passed
        if (ls.warnStart !== undefined && this.t < ls.warnStart) {
          // Still waiting for the scheduled warning start time - don't decrement warn
        } else {
          // Warning phase active - count down
          // Re-evaluate target when first entering warning phase for sequential lasers
          if (ls.targetRevisit && !ls.warnStartReached) {
            ls.warnStartReached = true;
            const width = ls.w;
            const paddleCenter = clamp(this.paddle.x + this.paddle.w/2, width/2, W - width/2);
            ls.x = paddleCenter - width/2; // Update left edge
            // Also update the warning arc target if it exists
            // Note: arcs are separate; they already have their own warnAt timing
          }
          ls.warn -= dt;
          if(ls.warn <= 0){
            ls.active = true;
            this.sfx.laserFire();
            this.shake = Math.max(this.shake, 10);
            // When beam activates, set duration to the initial beam duration (stored in t)
            if (ls.duration !== undefined && ls.t !== undefined) {
              ls.duration = ls.t;
            }
          }
        }
      }
      // Boss lasers have a fixed duration once active - count down the beam duration
      if(ls.active && ls.duration !== undefined) {
        ls.duration -= dt;
        if(ls.duration <= 0) { ls.dead = true; continue; }
      }
      // For lasers without custom duration, use t as remaining time
      else if(ls.active) {
        ls.t -= dt;
        if(ls.t <= 0) { ls.dead = true; continue; }
      }
      const laserState=ls as Laser & {vx?:number;stopX?:number;sequence?:string;nextGap?:number};
        const vx=laserState.vx;
        if(vx){
          const nextX=ls.x+vx*dt*(ls.active?1:0.2);
          // Closing Matriarch beams die the instant they reach the center
          // safe-lane boundary — no lingering stopped walls.
          if(laserState.stopX!==undefined && ((vx>0 && nextX>=laserState.stopX)||(vx<0 && nextX<=laserState.stopX))){
            ls.x=laserState.stopX; ls.dead=true; this.sparks(ls.x+ls.w/2,SHIELD_Y,"#58ff9b",8);
          } else {
            ls.x=nextX;
            if(ls.x<0){ ls.x=0; laserState.vx=-vx; }
            if(ls.x+ls.w>W){ ls.x=W-ls.w; laserState.vx=-vx; }
          }
        }
        if(ls.active){
          // beam is blocked by the shield barrier, otherwise it costs a life
          let inBeam=false;
          for(const seg of this.getSegs()){
            const segL=seg.x-seg.w/2, segR=seg.x+seg.w/2; const laserL=ls.x, laserR=ls.x+ls.w;
            if(!(segR<laserL||segL>laserR)) inBeam=true;
          }
          if(inBeam){
            if(this.shieldCharges>0){
              this.shieldCharges--; this.shieldFlash=0.4; ls.dead=true;
              this.sparks(ls.x+ls.w/2, SHIELD_Y, "#58c9ff", 16); this.sfx.block();
            } else if(this.invuln<=0){
              // Check if this laser should apply tilt effect (all boss lasers with applyTilt flag)
              const laserState = ls as Laser & {vx?:number;stopX?:number;sequence?:string;nextGap?:number;paddleHit?:boolean; applyTilt?: boolean};
              if(laserState.applyTilt && !laserState.paddleHit){
                laserState.paddleHit = true;
                // TILT EFFECT: world tilt - arena feels bent
                this.burst(this.paddle.x, PADDLE_Y, "#7ef0ff", 24, true);
                this.fx.tilt = 0.75; // remaining effect time in seconds
                this.tiltDirection = (ls.x + ls.w/2) < W/2 ? -1 : 1; // Lean toward hit side
                this.shake = Math.max(this.shake, 8);
                this.flash = Math.max(this.flash, 0.5);
                this.sfx.beam();
              }
              // Apply grease curse from boss laser hit
              this.inflictCurse("grease", 9);
              this.toast = { text:"PADDLE GREASED — LASER!", color:"#ffd23e", t:1.4 };
              this.burst(this.paddle.x, PADDLE_Y, "#ffd23e", 22, true);
              this.loseLife("projectile");
            }
          }
        }
    }
    this.lasers=this.lasers.filter(l=>!l.dead);

    // balls
    const steps=Math.min(16,Math.max(fx.fast>0?3:2,Math.ceil(this.ballSpeed()*1.75*dt/(BALL_R*0.65)))); const h=dt/steps; let ballsLostFell=0;
    for(const ball of this.balls){
      ball.lastHitBrick = undefined; // reset per-frame contact guard
      if(ball.dead) continue;
      if(ball.stuck){ ball.x=this.paddle.x; ball.y=this.py()-BALL_R-1; if(ball.trail.length) ball.trail.length=0; if(ball.stickyT>0){ ball.stickyT-=dt; if(ball.stickyT<=0){
        if((ball as unknown as {randomRelease?:boolean}).randomRelease){
          (ball as unknown as {randomRelease?:boolean}).randomRelease=false;
          ball.stuck=false; const a=-Math.PI/2+rand(-1.25,1.25); const sp=this.ballSpeed();
          ball.vx=Math.cos(a)*sp; ball.vy=Math.sin(a)*sp; this.sfx.launch();
        } else this.launchFromPaddle(ball);
      } } continue; }
      let fellThisBall=false;
      for(let s=0;s<steps;s++){
        if(ball.dead) break;
        if(fx.magnet>0 && ball.vy>0 && ball.y>this.py()-175 && ball.y<this.py()+10) ball.vx+=(this.paddle.x-ball.x)*3.2*h;
        const spNow=this.ballSpeed(); const mag=Math.hypot(ball.vx,ball.vy)||1; const k=spNow/mag; ball.vx*=k; ball.vy*=k;
        const minVy=spNow*0.16; if(Math.abs(ball.vy)<minVy){ ball.vy=(ball.vy===0?-1:Math.sign(ball.vy))*minVy; const rest=Math.sqrt(Math.max(0,spNow*spNow - minVy*minVy)); ball.vx=(ball.vx===0?1:Math.sign(ball.vx))*rest; }
        if(fx.gravity>0 || fx.heavy>0) ball.vy=Math.min(ball.vy+(fx.heavy>0?460:320)*h, spNow*1.75);
        ball.x+=ball.vx*h*ballScale; ball.y+=ball.vy*h*ballScale;

        if(ball.y - BALL_R > H+10){ ball.dead=true; if(!ball.phasesThroughBricks) fellThisBall=true; this.sparks(ball.x,H-4,"#ff3d5a",10); break; }
        // Teleport curse: ball randomly teleports instead of bouncing off walls
        if(fx.teleport>0){
          const shouldTeleport = Math.random() < 0.35; // 35% chance to teleport on wall hit
          if(ball.x<=BALL_R || ball.x>=W-BALL_R || ball.y<=BALL_R){
            if(shouldTeleport){
              // Teleport to a random position in the upper half of the playfield
              ball.x = rand(BALL_R + 20, W - BALL_R - 20);
              ball.y = rand(BALL_R + 20, H * 0.6);
              // Randomize velocity direction
              const ang = rand(0, Math.PI * 2);
              const sp = this.ballSpeed();
              ball.vx = Math.cos(ang) * sp;
              ball.vy = Math.sin(ang) * sp;
              this.sfx.warp();
              this.sparks(ball.x, ball.y, "#ff2ea6", 8);
              continue;
            }
          }
        }
        if(ball.x<BALL_R){ ball.x=BALL_R; ball.vx=Math.abs(ball.vx); this.chain=0; this.sfx.wall(); this.sparks(2,ball.y,"#3ef2ff",3); }
        if(ball.x>W-BALL_R){ ball.x=W-BALL_R; ball.vx=-Math.abs(ball.vx); this.chain=0; this.sfx.wall(); this.sparks(W-2,ball.y,"#3ef2ff",3); }
        if(ball.y<BALL_R){ ball.y=BALL_R; ball.vy=Math.abs(ball.vy); this.chain=0; this.sfx.wall(); this.sparks(ball.x,2,"#3ef2ff",3); }
        // Helper paddle intercepts first (it sits above the main paddle)
        if(this.helper.active && ball.vy>0 && ball.y+BALL_R >= this.helperY()-6 && ball.y-BALL_R <= this.helperY()+PADDLE_H+4){
          const hw=this.helper.w/2;
          if(Math.abs(ball.x-this.helper.x)<=hw+BALL_R){
            const rel=clamp((ball.x-this.helper.x)/(hw||1),-1,1);
            const ang=rel*1.05;
            const sp=this.ballSpeed();
            ball.vx=Math.sin(ang)*sp;
            ball.vy=-Math.cos(ang)*sp;
            ball.y=this.helperY()-BALL_R-0.5;
            this.sfx.paddle(this.heat);
            this.sparks(ball.x,this.helperY(),"#7cff4d",6);
            continue;
          }
        }
        // Vexrift AI helper paddles: time-limited invincible interceptors that
// track the lowest ball heading toward the boss and intercept it.
// Phase 1 → 1 helper, Phase 2 → 2, Phase 3 → 3.
// Each helper lasts 12s, then shatters. Helpers are invincible — they
// bounce balls but take no damage. Balls only.
for(const g of this.bossGuards){
  if(g.dead) continue;
  // Balls move UP (vy < 0) toward boss at top. Check for ball moving UP into helper.
  if(ball.vy<0 && ball.y-BALL_R <= g.y+PADDLE_H+4 && ball.y+BALL_R >= g.y-6){
    const gw=g.w/2;
    if(Math.abs(ball.x-g.x)<=gw+BALL_R){
      // Bounce ball off helper (like player helper paddle)
      const rel=clamp((ball.x-g.x)/(gw||1),-1,1);
      const ang=rel*1.05;
      const sp=this.ballSpeed();
      ball.vx=Math.sin(ang)*sp;
      ball.vy=Math.abs(Math.cos(ang)*sp); // bounce DOWN
      ball.y=g.y+PADDLE_H+4+BALL_R+0.5;
      this.sfx.paddle(this.heat);
      this.sparks(ball.x,g.y,"#00ffff",6);
      break;
    }
  }
}
        if(ball.vy>0 && ball.y+BALL_R >= this.py() && ball.y-BALL_R <= this.py()+PADDLE_H+4){
          for(const seg of this.getSegs()){
            const hx=seg.w/2+BALL_R; if(Math.abs(ball.x-seg.x)<=hx){
              if(fx.poison>0){ ball.dead=true; this.burst(ball.x,this.py(),"#4dff7c",20,false); if(!ball.phasesThroughBricks) this.loseLife("ball"); break; }
              if(this.pendingSticky){
                const bad = false;
                this.pendingSticky=false; ball.stuck=true; ball.stickyT=0.85; ball.vx=0; ball.vy=0;
                (ball as unknown as {randomRelease?:boolean}).randomRelease = bad;
                this.toast={text:bad?"PRANK BALL CURSE!":"PRANK BALL",color:bad?"#c44dff":"#9be8ff",t:0.9};
                break;
              }
              const rel=clamp((ball.x-seg.x)/seg.w+0.5,0,1); const ang=(rel-0.5)*2*1.31; const sp=this.ballSpeed(); ball.vx=Math.sin(ang)*sp; ball.vy=-Math.cos(ang)*sp; ball.y=this.py()-BALL_R-0.5; this.chain=0; this.sfx.paddle(this.heat); this.sparks(ball.x,this.py(),"#3ef2ff",5); this.paddleFlash=1; /* 7-hit fireball removed; Magma Ball charges automatically over 30s of survival */ break;
            }
          }
        }
        for(const b of this.bricks){
          if(b.dead) continue; const rr=BALL_R + (b.kind==="shielder"?6:0); const cx=clamp(ball.x,b.x,b.x+b.w); const cy=clamp(ball.y,b.y,b.y+b.h); const dx=ball.x-cx, dy=ball.y-cy; if(dx*dx+dy*dy> rr*rr) continue;
          // Echo Hex phase balls pass through bricks (magma/drill/shooters excluded too)
          if(ball.phasesThroughBricks) continue;
          // MAGMA BALL — burns through every brick it touches (normal, tough,
          // armor, and shooter bricks). Bosses are stunned instead of destroyed.
          // The effect ends ONLY when the 10s timer expires — never on contact.
          if(this.fireball){
            if(b.kind==="boss"){
              this.damageBoss(b,5);
              this.bossGlitchFlash = 1.0;
              this.bossStunFlash = 1.5;
              this.shake = Math.max(this.shake, 18);
              this.toast = {text:"MAGMA BALL!", color:"#ff6a1f", t:1.2};
              this.sfx.ignite();
              this.bounceOff(ball,b,dx,dy);
            } else {
              this.destroyBrick(b,true);
              this.sparks(ball.x,ball.y,"#ff6a1f",10);
            }
            continue;
          }
          // DRILL BIT — bores straight through reinforced blocks
          if(this.drillCharges>0 && !b.armor && b.kind!=="boss"){ this.drillCharges--; this.damageOrKill(b,3); this.sparks(ball.x,ball.y,"#b0bcd8",8); continue; }
          // SHOOTER BRICKS — spitter/sniper/healer take normal ball damage on contact
          if(b.kind==="spitter"||b.kind==="sniper"||b.kind==="healer"){
            this.bounceOff(ball,b,dx,dy); this.heat=0;
            b.hp-=1; b.flash=0.12; this.chain++; if(this.chain>this.maxChain) this.maxChain=this.chain;
            if(b.hp<=0) this.destroyBrick(b,false); else this.sfx.armor();
            break;
          }
          // THUNDER BALL — lightning chain on brick hit
          if(this.fx.thunder > 0 && !this.fireball){
            this.flash = Math.max(this.flash, 0.4); // screen flash
            this.shake = Math.max(this.shake, 8);
            this.sfx.beam(); // thunderclap sound
            // Flash white-blue on hit brick
            b.flash = 0.3;
            // Damage the initial brick
            const isBossHit = b.kind==="boss";
            if(isBossHit){
              this.damageBoss(b, 2);
              this.bounceOff(ball,b,dx,dy); this.heat=0;
            } else {
              b.hp -= 1;
              if(b.hp <= 0) this.destroyBrick(b, false);
              else { b.flash = 0.12; this.chain++; if(this.chain > this.maxChain) this.maxChain = this.chain; }
              this.bounceOff(ball,b,dx,dy); this.heat=0;
            }
            // Chain lightning to nearby bricks with visited set to avoid revisiting
            const visited = new Set<Brick>([b]);
            let from = b;
            for(let i = 0; i < 3; i++){
              const fromX = from.x + from.w/2;
              const fromY = from.y + from.h/2;
              const next = this.bricks
                .filter(other => !other.dead && !other.armor && !visited.has(other))
                .map(other => ({
                  brick: other,
                  dist: Math.hypot(other.x + other.w/2 - fromX, other.y + other.h/2 - fromY),
                }))
                .filter(item => item.dist < 180)
                .sort((a, b) => a.dist - b.dist)[0]?.brick;
              if(!next) break;
              visited.add(next);
              this.arcs.push({
                x1: fromX,
                y1: fromY,
                x2: next.x + next.w/2,
                y2: next.y + next.h/2,
                t: 0.35,
                dead: false,
              });
              next.flash = 0.25;
              this.sparks(next.x + next.w/2, next.y + next.h/2, "#ffe95c", 5);
              // Damage chained brick - respect armor/shielder rules
              if(next.kind === "boss"){
                this.damageBoss(next, 1);
              } else if(next.armor){
                if((next.armorGlowT ?? 0) > 0){
                  this.destroyBrick(next,true);
                } else {
                  next.armorOriginalHp = next.maxHp;
                  next.armorGlowT = 6.0;
                  next.hp = 1;
                }
              } else if(next.kind === "shielder"){
                // Chain lightning deals 1 damage per link to shielders
                next.hp -= 1;
                if(next.hp <= 0) this.destroyBrick(next, false);
              } else {
                next.hp -= 1;
                if(next.hp <= 0) this.destroyBrick(next, false);
                else { next.flash = 0.12; this.chain++; if(this.chain > this.maxChain) this.maxChain = this.chain; }
              }
              from = next;
            }
            // Trigger impact flash for Thunder skin/skill
            if(this.ballSkinId === "thunderball" || this.fx.thunder > 0){
              this.thunderHitFlash = 1;
              this.sparks(ball.x, ball.y, "#58e8ff", 8);
            }
            continue;
          }
          this.bounceOff(ball,b,dx,dy); this.heat=0; if(b.armor){ this.sfx.armor(); this.sparks(ball.x,ball.y,"#9aa7ff",6);
            // Armor vulnerability window: first hit glows + HP→1; second hit during window destroys
            if((b.armorGlowT ?? 0) > 0){
              this.destroyBrick(b,true);
              this.sparks(ball.x,ball.y,"#ff6a1f",12);
              this.toast = {text:"ARMOR SHATTERED!",color:"#ff6a1f",t:1.2};
              this.shake = Math.max(this.shake, 12);
              this.sfx.powerBad();
            } else {
              b.armorOriginalHp = b.maxHp;
              b.armorGlowT = 6.0;
              b.hp = 1;
            }
            continue; }
          // Shielder: 4 HP, takes 1 damage per distinct contact, uses enlarged bounce
          if(b.kind==="shielder"){ this.bounceOffShielder(ball,b,dx,dy); this.heat=0;
            // Contact guard: only apply damage if this ball hasn't already hit this brick this frame
            if(!ball.lastHitBrick || ball.lastHitBrick !== b) {
              b.hp-=1; b.flash=0.12; this.chain++; if(this.chain>this.maxChain) this.maxChain=this.chain;
              if(b.hp<=0) this.destroyBrick(b,false); else this.sfx.armor();
              ball.lastHitBrick = b;
            }
            continue; }
          if(b.kind==="boss"){ this.damageBoss(b,1); this.chain++; if(this.chain>this.maxChain) this.maxChain=this.chain; const bid = (b as any).bossId;
            if(bid === "berserker"){
              if(this.bossPhase === 1){
                if(this.berserkT <= 0) this.berserkT = 5.0;
              } else {
                this.berserkT = 5.0;
              }
              this.berserkRainNext = 0;
            }
            continue; }
          if(b.kind==="suicide"){ b.dead=true; this.chain++; if(this.chain>this.maxChain) this.maxChain=this.chain; this.bricksDestroyed++; if(this.mode==="campaign"||this.mode==="survival") this.onBP(0.5); this.score+=Math.round(10*this.comboMult()); this.fragments.push({x:b.x+b.w/2,y:b.y+b.h/2,vx:rand(-40,40),vy:60,rot:0,vr:rand(-4,4),dead:false}); this.burst(b.x+b.w/2,b.y+b.h/2,b.color,10,false); this.sfx.brick(this.chain); continue; }
          b.hp-=1; b.flash=0.12; this.chain++; if(this.chain>this.maxChain) this.maxChain=this.chain; if(b.hp<=0) this.destroyBrick(b,false); else this.sfx.armor(); break;
        }
        // ball vs projectile (enemy) - ball destroys it, no life loss
        // EXCEPT if teleport curse is active: hits trigger a teleport instead of killing/ricochet
        for(const p of this.projectiles){ if(p.dead||p.reflected||p.player) continue; const ddx=p.x-ball.x, ddy=p.y-ball.y; const rad=BALL_R+p.r; if(ddx*ddx+ddy*ddy <= rad*rad){
          if(fx.teleport>0){
            // TELEPORT ON HIT: ball jumps instead of being killed
            p.dead=true; this.score+=8; this.sparks(p.x,p.y,"#ff2ea6",10); this.sfx.warp();
            ball.x=rand(BALL_R+20,W-BALL_R-20); ball.y=rand(BALL_R+20,H*0.6);
            const ang=rand(0,Math.PI*2); const sp=this.ballSpeed(); ball.vx=Math.cos(ang)*sp; ball.vy=Math.sin(ang)*sp;
          } else if(p.split && this.projectiles.length < 120){
            // CRYSTAL SHARD SPLIT: shard shatters into two smaller shards on impact
            p.dead=true; p.split=false;
            const sp=Math.hypot(p.vx,p.vy)||200;
            const a1=Math.atan2(p.vy,p.vx)+rand(0.5,0.9), a2=Math.atan2(p.vy,p.vx)-rand(0.5,0.9);
            this.projectiles.push({x:p.x,y:p.y,vx:Math.cos(a1)*sp*0.6,vy:Math.abs(Math.sin(a1))*sp*0.6,r:p.r*0.75,kind:"boss",dead:false,curve:0.06,maxAge:6});
            this.projectiles.push({x:p.x,y:p.y,vx:Math.cos(a2)*sp*0.6,vy:Math.abs(Math.sin(a2))*sp*0.6,r:p.r*0.75,kind:"boss",dead:false,curve:0.06,maxAge:6});
            this.score+=3; this.sparks(p.x,p.y,"#00ffff",10); this.sfx.brick(1);
          } else if(p.fake) {
            // FAKE BALL: bounces back like a real ball with grease curse
            // Apply grease curse to paddle
            this.inflictCurse("grease", 9);
            this.burst(p.x,PADDLE_Y,"#ffd23e",24,true);
            this.shake=Math.max(this.shake,8);
            this.sfx.powerBad();
            this.toast={text:"PADDLE GREASED — FAKE BALL!",color:"#ffd23e",t:1.4};
            // Bounce back like a real ball
            p.dead=false;
            p.vy = -Math.abs(p.vy); // bounce upward
            // Apply slight angle variation for realism
            const ang = Math.atan2(p.vy, p.vx) + rand(-0.15, 0.15);
            const sp = Math.hypot(p.vx, p.vy) * 1.02;
            p.vx = Math.cos(ang) * sp;
            p.vy = Math.sin(ang) * sp;
            this.sfx.block();
            this.toast={text:"FAKE BALL REFLECTED!",color:"#ffd23e",t:1.0};
          } else {
            p.dead=true; this.projectilesBlocked++; this.score+=5; this.sparks(p.x,p.y,"#ffd23e",8); this.sfx.block();
            const ang=Math.atan2(ball.vy,ball.vx)+rand(-0.25,0.25); const sp=this.ballSpeed()*1.02; ball.vx=Math.cos(ang)*sp; ball.vy=Math.sin(ang)*sp;
            this.heat=0;
            if(this.fireball) {} else ball.dead=false; // non-fireballs can survive normal hits
          }
        } }
        // Push ball out of any brick it might have clipped through this step
        if(!ball.phasesThroughBricks) for(const b of this.bricks){
          if(b.dead) continue;
          const cx=clamp(ball.x,b.x,b.x+b.w); const cy=clamp(ball.y,b.y,b.y+b.h);
          const dx=ball.x-cx, dy=ball.y-cy;
          if(dx*dx+dy*dy < BALL_R*BALL_R){
            const dist=Math.hypot(dx,dy)||1;
            ball.x=cx+(dx/dist)*BALL_R;
            ball.y=cy+(dy/dist)*BALL_R;
            // Apply bounce response when pushed out — prevents tunneling
            if(Math.abs(dx)>Math.abs(dy)){
              ball.vx = dx > 0 ? Math.abs(ball.vx) : -Math.abs(ball.vx);
            } else {
              ball.vy = dy > 0 ? Math.abs(ball.vy) : -Math.abs(ball.vy);
            }
            break;
          }
        }
      }
      if(fellThisBall) ballsLostFell++;
      if(!ball.dead && !ball.stuck){ ball.trail.push({x:ball.x,y:ball.y}); if(ball.trail.length>9) ball.trail.shift(); }
    }
    const hadBalls=this.balls.length>0; this.balls=this.balls.filter(b=>!b.dead);
    if(hadBalls && this.balls.length===0 && ballsLostFell>0){
      this.loseLife("ball"); this.chain=0; this.heat=0;
      if(this.screen==="playing" && this.lives>0){ this.balls.push(this.stuckBall()); this.invuln=0.5; }
    } else if(hadBalls && this.balls.length===0 && this.lives>0){
      if(this.fx.poison<=0) this.respawnT=0.45; else { this.balls.push(this.stuckBall()); this.chain=0; this.heat=0; }
    }
    if(this.respawnT>0){ this.respawnT-=dt; if(this.respawnT<=0 && this.lives>0 && this.balls.length===0 && this.screen==="playing"){ this.balls.push(this.stuckBall()); this.invuln=0.4; } }

    // powerups
    for(const p of this.powerups){ p.y+=p.vy*dt; p.vy=Math.min(p.vy+60*dt,240); p.x+=Math.sin(this.t*3+p.sway)*12*dt; if(p.y>H+24){ p.dead=true; continue; } for(const seg of this.getSegs()){ if(p.y>this.py()-12 && p.y<this.py()+PADDLE_H+16 && Math.abs(p.x-seg.x)<seg.w/2+18){ p.dead=true; this.applyPower(p.kind); break; } } }
    this.powerups=this.powerups.filter(p=>!p.dead);

    // projectiles vs paddle - RICOCHET, not life loss
    for(const p of this.projectiles){
      if(p.dead) continue;
      // Track age for automatic removal
      p.age = (p.age ?? 0) + dt;
      if(p.maxAge !== undefined && p.age >= p.maxAge){
        p.dead = true;
        continue;
      }
      const prevY=p.y;
      // Sniper "falls straight" — random downward acceleration (like Heavy ball)
      if(p.fall) p.vy+=p.fall*dt;
      const pSlow = this.fx.slow>0 ? 0.7 : 1; // SLOW-MO also slows enemy projectiles (sniper/spit/boss volleys)
      p.x+=p.vx*pSlow*dt; p.y+=p.vy*pSlow*dt;
      // vexriftShard homing: slight curvature toward paddle
      if(p.curve && p.curve > 0 && p.vy < 0){
        const targetX = this.paddle.x + this.paddle.w / 2;
        const dx = targetX - p.x;
        const steerStrength = p.curve * dt * 200;
        const maxSteer = Math.abs(p.vx) * 0.3;
        const steer = clamp(dx * steerStrength, -maxSteer, maxSteer);
        p.vx += steer;
      }
      // player cannon shell: explodes on bricks
      if(p.player){
        if(p.y<-20){ p.dead=true; continue; }
        for(const b of this.bricks){
          if(b.dead) continue;
          const cx=clamp(p.x,b.x,b.x+b.w), cy=clamp(p.y,b.y,b.y+b.h);
          if((p.x-cx)**2+(p.y-cy)**2 > (p.r+2)**2) continue;
          p.dead=true;
          if(p.explosive){
            this.waves.push({x:p.x,y:p.y,r:0,maxR:140,t:0.4,maxT:0.4,dead:false} as Wave);
            (this.waves[this.waves.length-1] as unknown as {hit:Set<Brick>}).hit=new Set<Brick>();
            this.burst(p.x,p.y,"#ffb02e",26,true); this.shake=Math.max(this.shake,10); this.sfx.explosion();
          }
          if(b.kind==="boss") this.damageBoss(b,4); else this.damageOrKill(b,3);
          break;
        }
        if(p.dead) continue;
        continue; // player shells never harm the player
      }
      // helper cannon shell: explodes on bricks but CANNOT damage boss
      if(p.fromHelper && p.explosive && !p.player){
        if(p.y<-20){ p.dead=true; continue; }
        for(const b of this.bricks){
          if(b.dead) continue;
          const cx=clamp(p.x,b.x,b.x+b.w), cy=clamp(p.y,b.y,b.y+b.h);
          if((p.x-cx)**2+(p.y-cy)**2 > (p.r+2)**2) continue;
          p.dead=true;
          this.waves.push({x:p.x,y:p.y,r:0,maxR:140,t:0.4,maxT:0.4,dead:false} as Wave);
          (this.waves[this.waves.length-1] as unknown as {hit:Set<Brick>}).hit=new Set<Brick>();
          this.burst(p.x,p.y,"#00ffff",26,true); this.shake=Math.max(this.shake,10); this.sfx.explosion();
          if(b.kind==="boss"){
            // Boss is immune to helper cannon explosions
          } else {
            this.damageOrKill(b,3);
          }
          break;
        }
        if(p.dead) continue;
      }

      // HEX SHIELD — wide flat-topped hexagon around the paddle, absorbs enemy shots and suicide fragments
      // Triggers just above the paddle (above SHIELD_Y line), consumes one charge per interception (max 3)
      const crossedHex = p.vy>0 && prevY+p.r < PADDLE_Y+8 && p.y+p.r >= PADDLE_Y-4 && this.hexShieldCharges > 0 && !p.reflected;
      if(crossedHex){
        p.dead = true;
        this.projectilesBlocked++;
        this.score += 15;
        this.hexShieldCharges--;
        this.hexShieldFlash = 0.5;
        this.hexShieldBreak = this.hexShieldCharges === 0 ? 0.8 : 0.35;
        this.sparks(p.x, PADDLE_Y, "#58e0ff", 20);
        this.sfx.block();
        if (this.hexShieldCharges === 0) {
          this.toast = { text:"HEX SHIELD DEPLETED", color:"#58e0ff", t:1.4 };
        }
        continue;
      }

      // SHIELD BARRIER — real wall under the dotted line, blocks only enemy fire
      const crossedShield = p.vy>0 && prevY+p.r < this.shieldY()+8 && p.y+p.r >= this.shieldY()-4;
      if(this.shieldCharges>0 && !p.reflected && crossedShield){
        // SHIELD RICOCHET: bounce the shot back up toward the nearest brick!
        p.reflected = true;
        const sp = Math.max(340, Math.abs(p.vy)*1.25);
        const target = this.bricks.filter(b=>!b.dead&&!b.armor).sort((a,b)=>Math.hypot(a.x+a.w/2-p.x,a.y-p.y)-Math.hypot(b.x+b.w/2-p.x,b.y-p.y))[0];
        if(target){
          const dx=(target.x+target.w/2)-p.x, dy=(target.y+target.h/2)-p.y;
          const len=Math.hypot(dx,dy)||1;
          p.vx=(dx/len)*sp; p.vy=-Math.abs((dy/len)*sp);
        } else { p.vy=-sp; p.vx*=0.5; }
        p.y = SHIELD_Y - p.r - 2;
        this.shieldCharges--; this.projectilesBlocked++; this.score+=15; this.shieldFlash=0.45;
        this.sparks(p.x,SHIELD_Y,"#58c9ff",16); this.sfx.block();
        if(this.shieldCharges===0) this.toast={text:"SHIELD DOWN",color:"#ff4d4d",t:1.0};
        continue;
      }

      // enemy fire hitting the paddle COSTS A LIFE (or curses the paddle if greasy/stun)
      if(p.vy>0 && !p.reflected){
        let hit=false;
        for(const seg of this.getSegs()){
          if(p.y + p.r > this.py() && p.y < this.py()+PADDLE_H && Math.abs(p.x-seg.x)<seg.w/2 + p.r){ hit=true; break; }
        }
        if(hit){
          p.dead=true;
          // Helper cannon/beam/thunder projectiles apply GREASE curse to player paddle
          if(p.fromHelper){
            this.inflictCurse("grease", 9);
            this.burst(p.x,PADDLE_Y,"#ffe95c",24,true);
            this.shake=Math.max(this.shake,8);
            this.sfx.powerBad();
            this.toast={text:"PADDLE GREASED — HELPER ATTACK!",color:"#ffd23e",t:1.4};
          } else if(p.grease){
            // GREASE BOLT: curses the paddle with sliding momentum instead of killing it
            this.inflictCurse("grease", 9);
            this.burst(p.x,PADDLE_Y,"#ffe95c",24,true);
            this.shake=Math.max(this.shake,8);
            this.sfx.powerBad();
            this.toast={text:"PADDLE GREASED — SLIDE!",color:"#ffd23e",t:1.4};
          } else if(p.stun){
            // STUN BOLT: freezes the paddle for 7 seconds (no slow curse)
            this.fx.stun = Math.max(this.fx.stun, 7);
            this.burst(p.x,PADDLE_Y,"#ffe95c",28,true);
            this.shake=Math.max(this.shake,12);
            this.flash=Math.max(this.flash,0.5);
            this.sfx.powerBad();
            this.toast={text:"PADDLE STUNNED — FROZEN!",color:"#ffe95c",t:1.6};
          } else if((p.greaseDur ?? 0) > 0 || (p.slow && p.slow > 0)){
            // FAKE BALL: applies GREASE curse instead of killing the paddle
            const dur = p.greaseDur ?? p.slow!;
            this.inflictCurse("grease", dur);
            this.burst(p.x,PADDLE_Y,"#ffd23e",20,true);
            this.shake=Math.max(this.shake,6);
            this.sfx.powerBad();
            this.toast={text:"FAKE BALL — PADDLE GREASED!",color:"#ffd23e",t:1.2};
          } else {
            this.burst(p.x,PADDLE_Y,"#ff4d4d",18,false);
            this.sfx.projectileHitPaddle();
            this.loseLife("projectile");
          }
          continue;
        }
      }
      // reflected projectiles fly upward and damage enemy bricks (even while the ball is stuck)
      if(p.reflected){
        for(const b of this.bricks){
          if(b.dead||b.armor) continue;
          const cx=clamp(p.x,b.x,b.x+b.w), cy=clamp(p.y,b.y,b.y+b.h);
          if((p.x-cx)**2+(p.y-cy)**2 > (p.r+3)**2) continue;
          p.dead=true; this.projectilesBlocked++; this.score+=10; this.sparks(p.x,p.y,"#58c9ff",8);
          if(b.kind==="boss") this.damageBoss(b,2, (p as any).fromSummoned); else this.damageOrKill(b,1);
          break;
        }
        if(p.dead) continue;
        if(p.y + p.r < -12){ p.dead=true; continue; }
      }
      if(p.y + p.r < -12){ p.dead=true; continue; }
      if(p.y + p.r > H){ p.dead=true; this.sparks(p.x,H-4,"#ff7a1f",6); continue; }
      if(p.x < -24 || p.x > W+24) p.dead=true;
    }
    this.projectiles=this.projectiles.filter(p=>!p.dead);

    // suicide fragments: also ricochet not life loss? keep as ricochet
    for(const f of this.fragments){
      if(f.dead) continue; f.vy+=700*dt; f.x+=f.vx*dt; f.y+=f.vy*dt; f.rot+=f.vr*dt; if(f.y>H){ f.dead=true; this.sparks(f.x,H-6,"#ff9d2e",8); continue; }
      for(const seg of this.getSegs()){
        // HEX SHIELD intercepts suicide fragments too
        if(this.hexShieldCharges > 0 && f.y > PADDLE_Y-8 && f.y < PADDLE_Y+4 && Math.abs(f.x-seg.x) < seg.w/2 + 8){
          f.dead = true;
          this.projectilesBlocked++;
          this.score += 15;
          this.hexShieldCharges--;
          this.hexShieldFlash = 0.5;
          this.hexShieldBreak = this.hexShieldCharges === 0 ? 0.8 : 0.35;
          this.sparks(f.x, PADDLE_Y, "#58e0ff", 16);
          this.sfx.suicideHitPaddle();
          if (this.hexShieldCharges === 0) {
            this.toast = { text:"HEX SHIELD DEPLETED", color:"#58e0ff", t:1.4 };
          }
          continue; // skip paddle hit
        }
        if(f.y>PADDLE_Y-8 && f.y<PADDLE_Y+PADDLE_H+8 && Math.abs(f.x-seg.x)<seg.w/2+8){
          // SUICIDE BRICK DESTROYS THE PADDLE — costs a life
          f.dead=true; this.burst(f.x,PADDLE_Y,"#ff9d2e",26,true);
          this.shake=Math.max(this.shake,14); this.sfx.suicideHitPaddle();
          this.lives--; this.livesLostCount = (this.livesLostCount ?? 0) + 1; if(this.livesLostCount % 3 === 0){ this.sfx.lifeLossSound(); } this.magmaChargeT=0; this.invuln=0.8; this.lifeFlash=0.55; this.shake=Math.max(this.shake,12);
          if(this.lives<=0){ this.lives=0; this.gameOver(); }
          break;
        }
      }
    }
    this.fragments=this.fragments.filter(f=>!f.dead);

    for(const c of this.clouds){
      c.t-=dt; if(c.t<=0){ c.dead=true; continue; }
      const dps = c.acid? 3.2 : 2;
      for(const b of this.bricks){
        if(b.dead||b.armor) continue;
        const dx=b.x+b.w/2-c.x, dy=b.y+b.h/2-c.y;
        if(dx*dx+dy*dy < c.r*c.r){
          b.hp-=dps*dt; b.flash=0.06;
          if(b.hp<=0){
            // ACID SPREADS to touching blocks
            if(c.acid && c.r>40 && chance(0.5)) this.clouds.push({x:b.x+b.w/2,y:b.y+b.h/2,r:c.r*0.62,t:Math.min(3,c.t),acid:true,dead:false});
            this.destroyBrick(b,false);
          }
        }
      }
    }
    if(this.clouds.length>26) this.clouds.splice(0,this.clouds.length-26);
    this.clouds=this.clouds.filter(c=>!c.dead);

    // ---- beams / arcs / meteors / marks
    for(const bm of this.beams){
      bm.t-=dt;
      if(bm.t<=0){ bm.dead=true; continue; }
      // Helper beam collision with bricks (cannot damage boss, but hurts player)
      if(bm.fromHelper){
        for(const b of this.bricks){
          if(b.dead||b.armor) continue;
          if(b.x+b.w > bm.x && b.x < bm.x+bm.w){
            if(b.kind==="boss"){
              // Boss is immune to helper beams
            } else {
              this.destroyBrick(b,false);
            }
          }
        }
      }
    }
    this.beams=this.beams.filter(b=>!b.dead);
    for(const a of this.arcs){
        // Only count down arc lifetime (t) when its warning time has arrived
        // Arcs with warnAt should not expire before their warnAt time
        if (a.warnAt === undefined || this.t >= a.warnAt) {
          a.t -= dt;
          if (a.t <= 0) a.dead = true;
        }
      }
    this.arcs=this.arcs.filter(a=>!a.dead);
    for(const m of this.meteors){
      m.warn-=dt;
      if(m.warn<=0){
        m.dead=true;
        this.waves.push({x:m.x,y:m.y,r:0,maxR:150,t:0.45,maxT:0.45,dead:false} as Wave);
        (this.waves[this.waves.length-1] as unknown as {hit:Set<Brick>}).hit=new Set<Brick>();
        this.burst(m.x,m.y,"#ff6a1f",34,true); this.shake=Math.max(this.shake,16); this.flash=Math.max(this.flash,0.35); this.sfx.explosion();
      }
    }
    this.meteors=this.meteors.filter(m=>!m.dead);
    let detonate=false;
    for(const mk of this.marks){ mk.t-=dt; if(mk.t<=0) detonate=true; }
    if(detonate){
      for(const mk of this.marks){
        const b=mk.brick;
        if(!b.dead){ this.burst(b.x+b.w/2,b.y+b.h/2,"#ffd23e",18,true); if(b.kind==="boss") this.damageBoss(b,6); else if(!b.armor) this.destroyBrick(b,false); }
      }
      this.marks=[]; this.shake=Math.max(this.shake,12); this.flash=Math.max(this.flash,0.3); this.sfx.explosion();
    }
    this.marks=this.marks.filter(m=>!m.brick.dead);
    for(const p of this.particles){ p.life-=dt; if(p.life<=0){ p.dead=true; continue; } p.x+=p.vx*dt; p.y+=p.vy*dt; p.vy+=p.grav*dt; }
    this.particles=this.particles.filter(p=>!p.dead);
    // Resolve all player damage paths together, including bombs and projectiles.
    if(this.screen==="playing") this.advanceSiege();

    // ---- MAGMA BALL: charges over 30s without losing a life, then burns for 10s
    if(this.fireball){
      this.fireT-=dt;
      this.heat = Math.max(0, (this.fireT/MAGMA_DURATION)*MAX_HEAT);
      if(this.fireT<=0){ this.fireball=false; this.heat=0; this.magmaChargeT=0; }
      else if(Math.random()<0.65) for(const ball of this.balls) if(!ball.stuck) this.ember(ball.x,ball.y);
    } else if(this.balls.some(b=>!b.stuck)){
      this.magmaChargeT += dt;
      this.heat = Math.min(MAX_HEAT, (this.magmaChargeT/MAGMA_CHARGE_TIME)*MAX_HEAT);
      if(this.magmaChargeT >= MAGMA_CHARGE_TIME) this.ignite();
    }

    // Black Hole skill effect
    if(this.blackHole.active){
      this.checkBlackHole(dt);
    }

    // Level clear — must be a real, earned completion:
    //  · the level actually had destructible bricks (guards empty/all-armor maps,
    //    where filter().every() would otherwise return true on an empty array)
    //  · no destructible brick survives
    //  · no boss survives
    const isCampaignLike = this.mode==="campaign"||this.mode==="daily"||this.mode==="weekly"||this.mode==="custom";
    if(isCampaignLike && this.screen==="playing"){
      const destructibleLeft = this.bricks.some(b=>!b.dead && !b.armor);
      const bossAlive = this.bricks.some(b=>b.kind==="boss" && !b.dead && !(b as any).isSummoned);
      if(this.levelBrickTotal>0 && !destructibleLeft && !bossAlive){
        // Shatter the indestructible shell as the victory beat so nothing is
        // left standing on screen when the clear card appears.
        const shell = this.bricks.filter(b=>!b.dead && b.armor);
        shell.forEach((b,i)=>{
          b.dead = true;
          this.burst(b.x+b.w/2, b.y+b.h/2, "#9aa7ff", 9, false);
          if(i%3===0) this.sparks(b.x+b.w/2, b.y+b.h/2, "#e8ecff", 5);
        });
        if(shell.length){ this.shake=Math.max(this.shake,10); this.sfx.explosion(); }
        this.bricks = [];
        this.score += 500;
        // Clear Hex Shield at level end (as documented)
        this.hexShieldCharges = 0;
        this.hexShieldTimer = 0;
        this.hexShieldFlash = 0;
        this.hexShieldBreak = 0;
        if(this.mode!=="daily" && this.mode!=="weekly") this.lives = Math.min(10, this.lives+1);
        // Capture the "Clear in 4:00" quest before leaving the playing state.
        this.checkChallengeQuests();

        // Track DDA metrics for campaign/survival
        if (this.mode === "campaign" || this.mode === "survival") {
          this.ddaMetrics.levelsPlayed++;
          this.ddaMetrics.avgTimePerLevel = (this.ddaMetrics.avgTimePerLevel * (this.ddaMetrics.levelsPlayed - 1) + this.runT) / this.ddaMetrics.levelsPlayed;
          if (this.level % 5 === 0) {
            this.ddaMetrics.bossesDefeated++;
          }
          saveDDAMetrics(this.ddaMetrics);
        }

        // Ball speed increases as time goes by - reset ball on level transition
        this.balls = [this.stuckBall()];

        // Builder preview: return to builder with the won map instead of going to menu
        if(this.builderPreview){
          this.sfx.clear();
          // Don't call win() here - we already won. Just trigger the builder callback.
          this.builderPreview = false;
          this.builderWin = true;
          this.onBuilder();
          return;
        }

        // Set screen BEFORE calling onScreen to stop gameplay updates
        // This ensures score doesn't change while reward popup/ad is open
        if(this.mode==="daily"||this.mode==="weekly"){
          const allDone = this.challenge?.quests.every(q=>this.questsDone.includes(q.id)) ?? false;
          if(allDone){
            this.screen = "victory";
            this.sfx.clear();
            this.onScreen("victory", this.stats());
            setTimeout(() => {
              if(this.screen === "victory" && this.mode==="daily"||this.mode==="weekly"){
                // Return to menu after victory
                this.toMenu();
              }
            }, 3000);
          } else {
            // Not all quests done - brief level-clear then restart challenge
            this.screen = "levelclear";
            this.onScreen("levelclear", this.stats());
            setTimeout(() => {
              if(this.screen === "levelclear" && this.challenge) this.startChallenge(this.challenge);
            }, 1500);
          }
        } else {
          // For Campaign and Survival, show LevelClear before advancing
          if (this.mode === "campaign" || this.mode === "survival") {
            this.screen = "levelclear";
            this.onScreen("levelclear", this.stats());
          } else {
            this.nextLevel();
          }
        }
        return; // Exit update() to prevent further game logic while on levelclear/victory
      }
    }
  }

  private createSequentialLaserAttack(
    _boss: Brick,
    _phase: number,
    shotCount: number,
    _width: number,
    duration: number,
    warnTime: number,
    cx: number,
    cy: number,
    _cooldownScale: number,
    _toastText: string,
    _toastColor: string,
    _cooldownMultiplier: number = 10.0
  ) {
    for (let i = 0; i < shotCount; i++) {
      const targetX = clamp(this.paddle.x + this.paddle.w / 2, _width / 2, W - _width / 2);
      const warnStart = this.t + i * (warnTime + duration);
      const laser = {
        x: targetX - _width / 2,
        w: _width,
        t: duration,
        warn: warnTime,
        warnStart,
        active: false,
        dead: false,
        duration: duration,
        applyTilt: true,
        targetRevisit: true,
        warnStartReached: false
      } as Laser & { warnStart?: number; targetRevisit?: boolean; warnStartReached?: boolean };
      this.lasers.push(laser);
      this.arcs.push({ x1: cx, y1: cy, x2: targetX, y2: PADDLE_Y, t: warnTime, dead: false, warnAt: warnStart });
    }
    this.sfx.laserWarn();
    this.toast = { text: `PRISM: ${shotCount} LASERS`, color: "#7ef0ff", t: 1 };
  }

  private createSummonedBoss(
    summonedBossId: BossId,
    _phase: number,
    baseLifetime: number,
    summonedBy: string,
    hpScale: number = 0.35,
    y: number = 220,
    w: number = 60,
    h: number = 18
  ): Brick {
    const summonedDef = BOSSES[summonedBossId];
    const scaledHp = Math.floor(summonedDef.baseHp * hpScale);

    const summonedBoss: Brick = {
      x: W/2 - w/2,
      y: y,
      w: w,
      h: h,
      hp: scaledHp,
      maxHp: scaledHp,
      kind: "boss",
      bossId: summonedBossId,
      armor: false,
      cursed: false,
      dead: false,
      row: -1,
      col: -1,
      flash: 0,
      seed: Math.random(),
      cool: 0,
      move: null,
      color: summonedDef.color,
      edge: summonedDef.edge,
    };

    // Mark as summoned so it doesn't count for level clear
    (summonedBoss as any).isSummoned = true;
    (summonedBoss as any).summonedLifetime = baseLifetime;
    (summonedBoss as any).summonedBy = summonedBy;

    return summonedBoss;
  }
}
