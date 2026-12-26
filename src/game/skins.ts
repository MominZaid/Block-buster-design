// Cosmetic skin definitions + canvas renderers shared by Duel, Campaign and Siege.
// Every renderer keeps an obvious hit band so the collision surface stays readable.

import { rand } from "./core";

/** Draw hit particles in a circular burst around (x, y). Used by Ember and Meteorite ball skins. */
function drawHitParticles(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  hit: number,
  count: number = 10,
  color: string = "rgba(255,150,0",
  alphaMultiplier: number = 0.6
) {
  if (hit <= 0) return;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const d = r + hit * 15;
    ctx.fillStyle = `${color},${hit * alphaMultiplier})`;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

export type PaddleCategory = "ARCADE" | "ELEMENTAL" | "CHARACTER" | "ABSTRACT";
export type BallCategory = "ARCADE" | "COSMIC" | "ELEMENTAL";
export type TrailKind = "lava" | "spark" | "ghost" | undefined;

export interface PaddleSkinDef {
  id: string;
  name: string;
  category: PaddleCategory;
  cost: number;
  /** Gem cost for premium (galaxy) paddles. 0 = earnable with BP only. */
  costGems?: number;
  swatch: string;
  blurb: string;
  trail?: TrailKind;
  unlock?: { type: "matches" | "perfect"; value: number };
}

export interface BallSkinDef {
  id: string;
  name: string;
  category: BallCategory;
  cost: number;
  /** Gem cost for premium (galaxy) balls. 0 = earnable with BP only. */
  costGems?: number;
  swatch: string;
  blurb: string;
  passive: "none" | "phase" | "heavy" | "fortune";
  unlock?: { type: "matches" | "perfect"; value: number };
}

export const PADDLE_SKIN_DEFS: PaddleSkinDef[] = [
  { id: "classic", name: "CLASSIC", category: "ARCADE", cost: 0, swatch: "#3ef2ff", blurb: "Clean neon bar." },
  { id: "ember", name: "EMBER", category: "ARCADE", cost: 1746, swatch: "#ff9d2e", blurb: "Warm ember bar." },
  { id: "rose", name: "ROSE", category: "ARCADE", cost: 2331, swatch: "#ff2ea6", blurb: "Hot pink bar." },
  { id: "iron", name: "HEAVY IRON", category: "ARCADE", cost: 4082, swatch: "#9aa7ff", blurb: "Plated steel." },
  { id: "gold", name: "GOLD COIN", category: "ARCADE", cost: 5832, swatch: "#ffcf4d", blurb: "Solid gold bar." },
  { id: "void", name: "VOID", category: "ARCADE", cost: 8165, swatch: "#7a3a8a", blurb: "Deep violet bar." },
  { id: "ghost", name: "GHOST", category: "ARCADE", cost: 5249, swatch: "#b4c8e8", blurb: "Translucent sheet." },
  { id: "neon", name: "NEON TUBE", category: "ARCADE", cost: 2916, swatch: "#6bffd5", blurb: "Translucent tube that pulses to the beat and flashes on impact." },
  { id: "pixel", name: "PIXEL BLOCK", category: "ARCADE", cost: 2041, swatch: "#5ad469", blurb: "Chunky 8-bit paddle stacked from bricks." },
  { id: "cabinet", name: "ARCADE CABINET", category: "ARCADE", cost: 4957, swatch: "#ff7ab8", blurb: "Miniature cabinet with a dancing sprite on screen." },
  { id: "lava", name: "LAVA FLOW", category: "ELEMENTAL", cost: 4374, swatch: "#ff6a2e", blurb: "Cooling magma — cracks glow orange-red and smoke on impact.", trail: "lava" },
  { id: "ice", name: "ICE SHARD", category: "ELEMENTAL", cost: 4082, swatch: "#9fe8ff", blurb: "Jagged translucent crystal that frost-fogs the edges." },
  { id: "lightning", name: "LIGHTNING COIL", category: "ELEMENTAL", cost: 0, costGems: 160, swatch: "#ffe95c", blurb: "Zig-zagging bolt with static sparks on every bounce.", trail: "spark" },
  { id: "blackhole", name: "BLACK HOLE", category: "ELEMENTAL", cost: 0, costGems: 180, swatch: "#5b3fa8", blurb: "Swirling vortex that drags particles in." },
  { id: "robot", name: "ROBOT ARM", category: "CHARACTER", cost: 5249, swatch: "#a8b6c8", blurb: "Mechanical claw with hydraulic pistons and servo jitter." },
  { id: "dragon", name: "DRAGON HEAD", category: "CHARACTER", cost: 7582, swatch: "#ff8a3d", blurb: "Dragon head with glowing eyes that breathes fire on combos." },
  { id: "tentacle", name: "ALIEN TENTACLE", category: "CHARACTER", cost: 0, costGems: 170, swatch: "#7cff9b", blurb: "Squishy multi-tentacle blob that wobbles on impact." },
  { id: "apparition", name: "APPARITION", category: "CHARACTER", cost: 0, costGems: 160, swatch: "#cfe0ff", blurb: "Flickering ghostly sheet that leaves a trail.", trail: "ghost" },
  { id: "mercury", name: "LIQUID MERCURY", category: "ABSTRACT", cost: 4374, swatch: "#d8e4f0", blurb: "Reflective silver pool that splashes on impact." },
  { id: "wireframe", name: "WIREFRAME", category: "ABSTRACT", cost: 2624, swatch: "#39ff88", blurb: "Tron-style glowing green grid." },
  { id: "rainbow", name: "RAINBOW", category: "ABSTRACT", cost: 3791, swatch: "#ff5ad1", blurb: "HSL gradient bar driven by your combo multiplier." },
  // ---- PREMIUM PADDLES (BP 10000-100000) ----
  { id: "nebula", name: "NEBULA BLADE", category: "ABSTRACT", cost: 0, costGems: 180, swatch: "#7b3ff5", blurb: "A swirling nebula bar — gas clouds drift across the surface and glow on every hit. Lightning sparks crackle at both ends." },
  { id: "galaxy", name: "GALAXY ROD", category: "ABSTRACT", cost: 0, costGems: 220, swatch: "#ff5ad1", blurb: "Spiral galaxy rod. Stars orbit the bar and burst on impact, with a deep vortex core that pulls light inward." },
  { id: "cosmic", name: "COSMIC DRIFT", category: "ABSTRACT", cost: 18000, costGems: 0, swatch: "#3ef2ff", blurb: "A comet bar with a glowing tail that lengthens with your combo. Leaves a ghostly afterimage trail." },
  { id: "voidlord", name: "VOID LORD", category: "CHARACTER", cost: 0, costGems: 300, swatch: "#1a0b2e", blurb: "A void-touched paddle that crackles with violet lightning on every bounce. Wobbles like a fleshy blob on impact." },
  { id: "starforge", name: "STARFORGE", category: "CHARACTER", cost: 15000, costGems: 0, swatch: "#ff9d2e", blurb: "Molten star-metal bar. Embers fly off with each hit and the surface ripples like cooling magma." },
  { id: "solarflare", name: "SOLAR FLARE", category: "ELEMENTAL", cost: 32000, costGems: 0, swatch: "#ffcf4d", blurb: "A gold-and-orange paddle with glowing sun-like ends and tiny flame details. Leaves a short ember trail and flashes warmly on impact." },
  { id: "frostbite", name: "FROSTBITE", category: "ELEMENTAL", cost: 28000, costGems: 0, swatch: "#9fe8ff", blurb: "A pale-blue paddle shaped like a row of sharp ice crystals. Creates small snowflake sparks when the ball hits a brick." },
  { id: "neoncircuit", name: "NEON CIRCUIT", category: "ABSTRACT", cost: 22000, costGems: 0, swatch: "#3ef2ff", blurb: "A dark paddle with bright cyan circuit lines and magenta corner lights. Circuit lines light up on paddle movement." },
  { id: "toxicslime", name: "TOXIC SLIME", category: "CHARACTER", cost: 35000, costGems: 0, swatch: "#7fff4d", blurb: "A chunky lime-green paddle with rounded drips along its underside. Tiny green droplets pop on impact." },
  { id: "royalcomet", name: "ROYAL COMET", category: "ABSTRACT", cost: 42000, costGems: 0, swatch: "#9b59b6", blurb: "A purple-and-gold paddle with small star decorations and jewel-like ends. Sparkles fly from the edges." },
  { id: "pixelghost", name: "PIXEL GHOST", category: "CHARACTER", cost: 38000, costGems: 0, swatch: "#c0c0c0", blurb: "A smoky silver paddle with a soft ghost-shaped outline and tiny eyes. A subtle mist trail follows movement." },
];

export const BALL_SKIN_DEFS: BallSkinDef[] = [
  { id: "classic", name: "CLASSIC", category: "ARCADE", cost: 0, swatch: "#eafcff", blurb: "Standard plasma ball.", passive: "none" },
  { id: "candy", name: "CANDY", category: "ARCADE", cost: 30000, swatch: "#ff5ad1", blurb: "Glossy candy sphere.", passive: "none" },
  { id: "ember", name: "EMBER", category: "ARCADE", cost: 50000, swatch: "#ff9d2e", blurb: "Glowing ember orb.", passive: "none" },
  { id: "iron", name: "IRON", category: "ARCADE", cost: 6298, swatch: "#b0bcd8", blurb: "Dense shot, slightly slower.", passive: "heavy" },
  { id: "ghost", name: "GHOST", category: "ARCADE", cost: 9448, swatch: "#cfe0ff", blurb: "Phases a little further into bricks.", passive: "phase" },
  { id: "gold", name: "GOLD COIN", category: "ARCADE", cost: 10498, swatch: "#ffcf4d", blurb: "Bonus points on every break.", passive: "fortune" },
  { id: "planet", name: "PLANET", category: "COSMIC", cost: 0, costGems: 170, swatch: "#4d9dff", blurb: "Ringed world with a day/night terminator.", passive: "none" },
  { id: "star", name: "STAR", category: "COSMIC", cost: 0, costGems: 185, swatch: "#fff2a8", blurb: "Blazing star with a corona.", passive: "fortune" },
  // BLACK HOLE stays gem-only
  { id: "blackhole", name: "BLACK HOLE", category: "COSMIC", cost: 0, costGems: 200, swatch: "#6b46c8", blurb: "Event horizon that bends light around it.", passive: "heavy" },
  // ---- PREMIUM BALLS (BP 10000-100000) ----
  { id: "supernova", name: "SUPERNOVA", category: "COSMIC", cost: 0, costGems: 320, swatch: "#ff3d1f", blurb: "An exploding star — the ball flares white-hot and scorches bricks on contact. Shockwave ripples expand on every bounce.", passive: "fortune" },
  { id: "nebulaball", name: "NEBULA ORB", category: "COSMIC", cost: 0, costGems: 280, swatch: "#a83bff", blurb: "A drifting nebula sphere. Hues shift with your combo multiplier and gas clouds trail behind it.", passive: "phase" },
  { id: "galaxyball", name: "GALAXY SPIRAL", category: "COSMIC", cost: 0, costGems: 380, swatch: "#ff5ad1", blurb: "A barred spiral galaxy in miniature. Dust lanes rotate as it flies and stars burst off the arms.", passive: "fortune" },
  { id: "aurora", name: "AURORA", category: "COSMIC", cost: 0, costGems: 350, swatch: "#58ff9b", blurb: "Iridescent polar-light sphere that leaves a shimmering wake. Ribbons of green and violet trail behind.", passive: "none" },
  { id: "pulsar", name: "PULSAR", category: "COSMIC", cost: 0, costGems: 420, swatch: "#ffe95c", blurb: "A rapidly pulsing neutron star — beats in time with the soundtrack. Gravity lensing distorts the edges.", passive: "heavy" },
  { id: "solarglobe", name: "SOLAR GLOBE", category: "COSMIC", cost: 0, costGems: 500, swatch: "#ffcf4d", blurb: "A bright miniature sun with a darker orange center. Leaves a short ember trail.", passive: "fortune" },
  { id: "frostball", name: "FROST CORE", category: "COSMIC", cost: 0, costGems: 450, swatch: "#9fe8ff", blurb: "A frosted blue sphere with a crystalline core. Creates small snowflake sparks on impact.", passive: "phase" },
  { id: "neonglobe", name: "NEON RING", category: "COSMIC", cost: 0, costGems: 300, swatch: "#3ef2ff", blurb: "A glossy black ball with a pulsing cyan ring. Leaves a thin neon trail.", passive: "none" },
  { id: "toxinball", name: "TOXIC BUBBLE", category: "COSMIC", cost: 0, costGems: 480, swatch: "#7fff4d", blurb: "A green bubble with a darker swirling center. Tiny green droplets pop on impact.", passive: "heavy" },
  { id: "cometball", name: "COMET CORE", category: "COSMIC", cost: 0, costGems: 550, swatch: "#9b59b6", blurb: "A violet comet ball with a golden core. A sparkling tail follows and fades quickly.", passive: "fortune" },
  { id: "ghostball", name: "GHOST SPHERE", category: "COSMIC", cost: 0, costGems: 480, swatch: "#c0c0c0", blurb: "A translucent white-blue ball with a faint shadow inside. A subtle mist trail and brief ghostly ripple on impact.", passive: "phase" },
  { id: "thunderball", name: "THUNDERBALL", category: "ELEMENTAL", cost: 0, costGems: 250, swatch: "#3ef2ff", blurb: "Electric-blue and purple aura with crackling lightning arcs. Sharp white-blue flash on impact, then quick fades to sparks.", passive: "none" },
  // ---- NEW PREMIUM GEM BALLS ----
  { id: "demoneye", name: "DEMON EYE", category: "COSMIC", cost: 0, costGems: 320, swatch: "#ff2e2e", blurb: "A blood-red orb with a slit pupil that tracks the paddle. Veins of crimson light pulse across its surface.", passive: "heavy" },
  { id: "meteorite", name: "METEORITE", category: "COSMIC", cost: 0, costGems: 340, swatch: "#3a2a1a", blurb: "A molten space rock with glowing fissures. Pulsing veins of lava crawl across the surface as it burns through the bricks.", passive: "heavy" },
  { id: "antimatter", name: "ANTIMATTER", category: "COSMIC", cost: 0, costGems: 420, swatch: "#1a0b2e", blurb: "A dark, glassy sphere with a violet-black center and a thin glowing cyan rim. Wispy light bends and spirals around it like a hole in space.", passive: "heavy" },
];

export const paddleDef = (id: string) => PADDLE_SKIN_DEFS.find((d) => d.id === id) ?? PADDLE_SKIN_DEFS[0];
export const ballDef = (id: string) => BALL_SKIN_DEFS.find((d) => d.id === id) ?? BALL_SKIN_DEFS[0];

export interface PaddleRenderState {
  t: number;
  /** 0..1 decaying hit flash. */
  hit: number;
  /** Current combo count / multiplier for reactive skins. */
  combo: number;
  mult: number;
  /** Which side owns the paddle (affects outline colour in Duel). */
  side: "P" | "O";
  /** Horizontal velocity, used for lean on some skins. */
  vx?: number;
}

export interface BallRenderState {
  t: number;
  /** Duel side or player for tinting. */
  side: "P" | "O";
  /** Fireball / empowered state. */
  fire?: boolean;
  /** 0..1 squash factor on the Y axis. */
  squash?: number;
  /** 0..1 decaying hit flash (same as paddle). */
  hit?: number;
  /** Thunder ball skill active - adds electric arcs overlay. */
  thunder?: boolean;
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Premium paddle/ball IDs that get the purple light-blue ambient aura. */
const PREMIUM_PADDLES = new Set([
  "nebula","galaxy","cosmic","voidlord","starforge","solarflare",
  "frostbite","neoncircuit","toxicslime","royalcomet","pixelghost",
]);
const PREMIUM_BALLS = new Set([
  "supernova","nebulaball","galaxyball","aurora","pulsar","solarglobe",
  "frostball","neonglobe","toxinball","cometball","ghostball",
  "demoneye","meteorite","antimatter",
]);
export const isPremiumPaddle = (id: string) => PREMIUM_PADDLES.has(id);
export const isPremiumBall = (id: string) => PREMIUM_BALLS.has(id);

/** Draw a purple light-blue ambient glow aura around a paddle. */
export function drawPremiumAuraPaddle(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, t: number) {
  const cx = x + w / 2, cy = y + h / 2;
  const pulse = 0.55 + 0.22 * Math.sin(t * 2.4);
  const aura = ctx.createRadialGradient(cx, cy, h * 0.5, cx, cy, Math.max(w, h) * 1.15);
  aura.addColorStop(0, `rgba(140,100,255,${pulse * 0.28})`);
  aura.addColorStop(0.4, `rgba(80,200,255,${pulse * 0.16})`);
  aura.addColorStop(0.7, `rgba(120,60,220,${pulse * 0.07})`);
  aura.addColorStop(1, "rgba(60,20,120,0)");
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.max(w, h) * 1.15, h * 1.4, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** Draw a purple light-blue ambient glow aura around a ball. */
export function drawPremiumAuraBall(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, t: number) {
  const pulse = 0.5 + 0.25 * Math.sin(t * 2.6);
  const aura = ctx.createRadialGradient(cx, cy, r * 0.3, cx, cy, r * 2.8);
  aura.addColorStop(0, `rgba(140,100,255,${pulse * 0.42})`);
  aura.addColorStop(0.35, `rgba(80,200,255,${pulse * 0.22})`);
  aura.addColorStop(0.7, `rgba(120,60,220,${pulse * 0.09})`);
  aura.addColorStop(1, "rgba(60,20,120,0)");
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 2.8, 0, Math.PI * 2);
  ctx.fill();
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function grad(ctx: CanvasRenderingContext2D, y: number, h: number, a: string, b: string, c?: string) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, a);
  g.addColorStop(c ? 0.38 : 0.5, c ?? b);
  g.addColorStop(1, b);
  return g;
}

/** Bright band along the impact face so the hit zone stays obvious on every skin. */
function hitBand(ctx: CanvasRenderingContext2D, id: string, x: number, y: number, w: number, h: number, color: string) {
  const top = id === "blackhole" || id === "dragon" || id === "apparition";
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.85;
  ctx.fillRect(x + 4, top ? y + h - 3 : y + 1, w - 8, 2.5);
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------------------
// PADDLES
// ---------------------------------------------------------------------------
export function drawPaddleSkin(
  ctx: CanvasRenderingContext2D, id: string,
  x: number, y: number, w: number, h: number, s: PaddleRenderState,
) {
  const hit = clamp01(s.hit);
  const cx = x + w / 2;
  const cy = y + h / 2;
  // ~112 BPM pulse shared by every beat-reactive skin.
  const beat = 0.5 + 0.5 * Math.sin(s.t * Math.PI * 2 * (112 / 60));
  const sideColor = s.side === "P" ? "#3ef2ff" : "#ff3d5a";

  switch (id) {
    case "neon": {
      const pulse = 0.45 + beat * 0.35 + hit * 0.6;
      ctx.save();
      ctx.shadowColor = "#6bffd5";
      ctx.shadowBlur = 14 + beat * 16 + hit * 26;
      ctx.fillStyle = `rgba(107,255,213,${0.28 + pulse * 0.3})`;
      rr(ctx, x, y, w, h, h / 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = `rgba(220,255,248,${0.55 + pulse * 0.45})`;
      ctx.lineWidth = 2;
      rr(ctx, x + 1.5, y + 1.5, w - 3, h - 3, h / 2 - 1.5);
      ctx.stroke();
      // inner tube highlight
      ctx.strokeStyle = `rgba(255,255,255,${0.3 + hit * 0.6})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x + 8, y + 4);
      ctx.lineTo(x + w - 8, y + 4);
      ctx.stroke();
      ctx.restore();
      hitBand(ctx, id, x, y, w, h, `rgba(255,255,255,${0.4 + hit * 0.5})`);
      break;
    }
    case "pixel": {
      const cell = Math.max(6, Math.round(h / 2));
      const cols = Math.max(2, Math.floor(w / cell));
      ctx.save();
      for (let c = 0; c < cols; c++) {
        const shade = c % 2 === 0 ? "#5ad469" : "#3ea84f";
        ctx.fillStyle = shade;
        ctx.fillRect(x + c * cell, y, cell - 1, h / 2 - 1);
        ctx.fillStyle = c % 2 === 0 ? "#3ea84f" : "#5ad469";
        ctx.fillRect(x + c * cell, y + h / 2, cell - 1, h / 2 - 1);
      }
      if (hit > 0) {
        ctx.fillStyle = `rgba(255,255,255,${hit * 0.55})`;
        for (let c = 0; c < cols; c++) ctx.fillRect(x + c * cell, y, cell - 1, h);
      }
      ctx.strokeStyle = "rgba(0,0,0,0.45)";
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, cols * cell - 1, h - 1);
      ctx.restore();
      hitBand(ctx, id, x, y, cols * cell, h, "rgba(255,255,255,0.5)");
      break;
    }
    case "cabinet": {
      const bodyH = h + 12;
      const by = y - 6;
      ctx.save();
      // cabinet shell
      ctx.fillStyle = "#20263d";
      rr(ctx, x, by, w, bodyH, 4);
      ctx.fill();
      ctx.fillStyle = "#ff7ab8";
      rr(ctx, x + 2, by + 2, w - 4, 4, 2);
      ctx.fill();
      // marquee + screen
      const screenH = 9;
      ctx.fillStyle = "#050a16";
      rr(ctx, x + 5, by + 8, w - 10, screenH, 2);
      ctx.fill();
      // dancing sprite: a tiny 2-frame figure
      const frame = Math.floor(s.t * 6) % 2;
      const sx = cx + Math.sin(s.t * 6) * (w * 0.22);
      ctx.fillStyle = "#ffd23e";
      ctx.fillRect(sx - 2, by + 10, 4, 3);
      ctx.fillStyle = frame ? "#3ef2ff" : "#ff5ad1";
      ctx.fillRect(sx - 2, by + 13, 4, 2);
      ctx.fillRect(sx - 3, by + 15, 2, 1.5);
      ctx.fillRect(sx + 1, by + 15, 2, 1.5);
      // control panel
      ctx.fillStyle = "#2f3category";
      ctx.fillStyle = "#2f3757";
      rr(ctx, x + 4, by + 19, w - 8, 4, 2);
      ctx.fill();
      ctx.fillStyle = hit > 0.05 ? "#fff" : "#ff4d6d";
      ctx.beginPath();
      ctx.arc(x + w * 0.3, by + 21, 1.6, 0, Math.PI * 2);
      ctx.arc(x + w * 0.7, by + 21, 1.6, 0, Math.PI * 2);
      ctx.fill();
      if (hit > 0) {
        ctx.strokeStyle = `rgba(255,255,255,${hit})`;
        ctx.lineWidth = 1.5;
        rr(ctx, x + 1, by + 1, w - 2, bodyH - 2, 4);
        ctx.stroke();
      }
      ctx.restore();
      hitBand(ctx, id, x + 3, by, w - 6, bodyH, "rgba(62,242,255,0.55)");
      break;
    }
    case "lava": {
      ctx.save();
      ctx.fillStyle = "#2b1206";
      rr(ctx, x, y, w, h, 5);
      ctx.fill();
      // cooling crust with glowing cracks
      const crackGlow = 0.55 + beat * 0.3 + hit * 0.5;
      ctx.strokeStyle = `rgba(255,106,46,${clamp01(crackGlow)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i < w; i += 14) {
        const seg = Math.min(14, w - i);
        ctx.moveTo(x + i, y + 2);
        ctx.lineTo(x + i + seg * 0.45, cy);
        ctx.lineTo(x + i + seg * 0.2, y + h - 2);
      }
      ctx.stroke();
      ctx.fillStyle = `rgba(255,157,46,${0.18 + hit * 0.35})`;
      rr(ctx, x, y, w, h, 5);
      ctx.fill();
      if (hit > 0) {
        // smoke plumes
        for (let i = 0; i < 4; i++) {
          const px = x + 10 + (i * (w - 20)) / 3;
          const rise = (1 - hit) * 22 + 4;
          ctx.fillStyle = `rgba(190,190,190,${hit * 0.3})`;
          ctx.beginPath();
          ctx.arc(px + Math.sin(s.t * 4 + i) * 4, y - rise, 3 + (1 - hit) * 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
      hitBand(ctx, id, x, y, w, h, "rgba(255,220,120,0.75)");
      break;
    }
    case "ice": {
      ctx.save();
      const g = ctx.createLinearGradient(x, y, x, y + h);
      g.addColorStop(0, "rgba(235,252,255,0.9)");
      g.addColorStop(0.5, "rgba(159,232,255,0.75)");
      g.addColorStop(1, "rgba(90,170,220,0.7)");
      ctx.fillStyle = g;
      ctx.beginPath();
      // jagged crystal silhouette
      const spikes = Math.max(3, Math.floor(w / 26));
      ctx.moveTo(x, y + 3);
      for (let i = 0; i < spikes; i++) {
        const sx = x + (w / spikes) * i;
        ctx.lineTo(sx + w / spikes / 2, y - 3);
        ctx.lineTo(sx + w / spikes, y + 3);
      }
      ctx.lineTo(x + w, y + h - 2);
      for (let i = spikes - 1; i >= 0; i--) {
        const sx = x + (w / spikes) * i;
        ctx.lineTo(sx + w / spikes / 2, y + h + 3);
        ctx.lineTo(sx, y + h - 2);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.75)";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      // internal facets
      ctx.strokeStyle = "rgba(255,255,255,0.35)";
      for (let i = 1; i < spikes; i++) {
        const sx = x + (w / spikes) * i;
        ctx.beginPath();
        ctx.moveTo(sx, y);
        ctx.lineTo(sx + 3, y + h);
        ctx.stroke();
      }
      if (hit > 0) {
        // frost fog creeping in from the screen edges
        const fog = ctx.createLinearGradient(0, y - 30, 0, y + h + 30);
        fog.addColorStop(0, `rgba(210,245,255,0)`);
        fog.addColorStop(0.5, `rgba(210,245,255,${hit * 0.16})`);
        fog.addColorStop(1, `rgba(210,245,255,0)`);
        ctx.fillStyle = fog;
        ctx.fillRect(x - 60, y - 30, w + 120, h + 60);
      }
      ctx.restore();
      hitBand(ctx, id, x, y, w, h, "rgba(255,255,255,0.7)");
      break;
    }
    case "lightning": {
      ctx.save();
      ctx.shadowColor = "#ffe95c";
      ctx.shadowBlur = 12 + hit * 22;
      ctx.strokeStyle = `rgba(255,233,92,${0.7 + hit * 0.3})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      // zig-zag bolt body
      const bolts = Math.max(4, Math.floor(w / 22));
      ctx.moveTo(x, cy);
      for (let i = 0; i < bolts; i++) {
        const bx = x + (w / bolts) * (i + 0.5);
        ctx.lineTo(bx, y + (i % 2 === 0 ? 2 : h - 2));
        ctx.lineTo(bx + w / bolts / 2, cy);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
      // static crackle at the ends
      ctx.strokeStyle = `rgba(180,240,255,${0.4 + beat * 0.4})`;
      ctx.lineWidth = 1;
      for (let i = 0; i < 3; i++) {
        const ex = i === 0 ? x : i === 1 ? x + w : cx;
        ctx.beginPath();
        ctx.moveTo(ex, y - 2);
        ctx.lineTo(ex + (Math.random() - 0.5) * 12, y - 8 - Math.random() * 5);
        ctx.stroke();
      }
      if (hit > 0) {
        ctx.strokeStyle = `rgba(255,255,255,${hit})`;
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 4; i++) {
          const bx = x + (w / 4) * i + 4;
          ctx.beginPath();
          ctx.moveTo(bx, y + h);
          ctx.lineTo(bx + (Math.random() - 0.5) * 10, y + h + 8 + Math.random() * 6);
          ctx.stroke();
        }
      }
      ctx.restore();
      hitBand(ctx, id, x, y, w, h, "rgba(255,255,255,0.55)");
      break;
    }
    case "blackhole": {
      ctx.save();
      const r = h * 0.85;
      // accretion disk
      const disk = ctx.createRadialGradient(cx, cy, 1, cx, cy, w * 0.42);
      disk.addColorStop(0, "rgba(20,4,40,1)");
      disk.addColorStop(0.45, "rgba(107,70,200,0.85)");
      disk.addColorStop(0.8, "rgba(180,120,255,0.35)");
      disk.addColorStop(1, "rgba(180,120,255,0)");
      ctx.fillStyle = disk;
      ctx.beginPath();
      ctx.ellipse(cx, cy, w * 0.42, r * 1.15, 0, 0, Math.PI * 2);
      ctx.fill();
      // event horizon
      ctx.fillStyle = "#07030f";
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.62, 0, Math.PI * 2);
      ctx.fill();
      // swirling ring
      ctx.strokeStyle = `rgba(200,160,255,${0.65 + hit * 0.35})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, w * 0.3, r * 0.72, 0, s.t * 1.6, s.t * 1.6 + Math.PI * 1.5);
      ctx.stroke();
      // particles being sucked in
      for (let i = 0; i < 5; i++) {
        const phase = s.t * 1.8 + i * 1.3;
        const dist = (1 - ((s.t * 0.5 + i * 0.2) % 1)) * w * 0.4 + 4;
        ctx.fillStyle = `rgba(220,190,255,${0.35 + 0.4 * (1 - dist / (w * 0.4))})`;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(phase) * dist, cy + Math.sin(phase) * dist * 0.5, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
      // ---- DARK STARDUST EFFECT ----
      // Scattered dark stardust particles across the paddle surface and trailing behind
      for (let i = 0; i < 12; i++) {
        const phase = s.t * 0.7 + i * 0.5;
        const dustX = x + (w * 0.1) + (w * 0.8 * i / 11) + Math.sin(phase) * 4;
        const dustY = y + h * 0.15 + (h * 0.7 * Math.sin(phase * 1.3 + i)) + Math.cos(phase * 0.8) * 3;
        const dustSize = 0.8 + Math.sin(s.t * 2 + i) * 0.5;
        const dustAlpha = 0.15 + 0.2 * Math.sin(s.t * 1.5 + i * 0.7);
        ctx.fillStyle = `rgba(180,140,220,${dustAlpha})`;
        ctx.beginPath();
        ctx.arc(dustX, dustY, dustSize, 0, Math.PI * 2);
        ctx.fill();
      }
      // Trailing stardust behind paddle movement
      const drift = (s.vx ?? 0);
      for (let i = 1; i <= 3; i++) {
        const trailAlpha = 0.08 / i * (1 + hit * 0.5);
        for (let j = 0; j < 4; j++) {
          const phase = s.t * 0.5 + j * 1.2 + i * 0.8;
          const tx = x - drift * i * 0.02 + (w * j / 3) + Math.sin(phase) * 2;
          const ty = y + h * 0.5 + Math.cos(phase * 1.1) * 4;
          ctx.fillStyle = `rgba(150,100,200,${trailAlpha})`;
          ctx.beginPath();
          ctx.arc(tx, ty, 0.6 + Math.sin(s.t * 3 + j) * 0.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (hit > 0) {
        ctx.strokeStyle = `rgba(255,255,255,${hit * 0.8})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 0.62 + 3, 0, Math.PI * 2);
        ctx.stroke();
        // Stardust burst on impact
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const d = r * 1.5 + hit * 6;
          ctx.fillStyle = `rgba(200,160,255,${hit * 0.5})`;
          ctx.beginPath();
          ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.5, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
      hitBand(ctx, id, x, y, w, h, "rgba(200,160,255,0.7)");
      break;
    }
    case "robot": {
      const jitter = Math.sin(s.t * 30) * 0.7 + (Math.random() - 0.5) * 0.6;
      ctx.save();
      ctx.translate(0, jitter);
      // base rail
      ctx.fillStyle = "#3a4356";
      rr(ctx, x, y + h - 5, w, 5, 2);
      ctx.fill();
      // pistons
      const pistonCount = Math.max(2, Math.floor(w / 34));
      for (let i = 0; i < pistonCount; i++) {
        const px = x + 8 + i * ((w - 16) / pistonCount);
        ctx.fillStyle = "#8c9ab0";
        rr(ctx, px, y + 6, 12, h - 12, 2);
        ctx.fill();
        ctx.fillStyle = "#c3cedd";
        rr(ctx, px + 2, y + 8, 8, 4, 1);
        ctx.fill();
        ctx.strokeStyle = "rgba(0,0,0,0.4)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px + 6, y + 12);
        ctx.lineTo(px + 6, y + h - 6);
        ctx.stroke();
      }
      // claw segments at each end
      for (const ex of [x + 6, x + w - 6]) {
        ctx.fillStyle = "#dfe7f2";
        rr(ctx, ex - 5, y, 10, 8, 2);
        ctx.fill();
        ctx.strokeStyle = "#8c9ab0";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ex - 4, y + 8);
        ctx.lineTo(ex - 6, y + h - 5);
        ctx.moveTo(ex + 4, y + 8);
        ctx.lineTo(ex + 6, y + h - 5);
        ctx.stroke();
      }
      // servo light
      ctx.fillStyle = hit > 0.05 ? "#ff3d5a" : beat > 0.6 ? "#7cff4d" : "#255c22";
      ctx.beginPath();
      ctx.arc(cx, y + 3, 2, 0, Math.PI * 2);
      ctx.fill();
      if (hit > 0) {
        ctx.strokeStyle = `rgba(255,255,255,${hit * 0.7})`;
        ctx.lineWidth = 1;
        rr(ctx, x, y, w, h, 3);
        ctx.stroke();
      }
      ctx.restore();
      hitBand(ctx, id, x, y, w, h, "rgba(200,220,255,0.6)");
      break;
    }
    case "dragon": {
      const facing = s.side === "P" ? -1 : 1;
      const near = clamp01(1 - Math.abs((s.vx ?? 0)) / 900);
      ctx.save();
      // head block
      const hg = ctx.createLinearGradient(x, y, x, y + h);
      hg.addColorStop(0, "#ff8a3d");
      hg.addColorStop(0.5, "#c2410c");
      hg.addColorStop(1, "#5c1f06");
      ctx.fillStyle = hg;
      rr(ctx, x, y, w, h, 6);
      ctx.fill();
      // snout toward facing direction
      ctx.fillStyle = "#7c2d12";
      ctx.beginPath();
      const nose = facing < 0 ? x + 2 : x + w - 2;
      ctx.moveTo(nose, cy - 3);
      ctx.lineTo(nose + facing * 12, cy);
      ctx.lineTo(nose, cy + 4);
      ctx.closePath();
      ctx.fill();
      // horns
      ctx.strokeStyle = "#fde68a";
      ctx.lineWidth = 2;
      for (const hx of [x + w * 0.22, x + w * 0.78]) {
        ctx.beginPath();
        ctx.moveTo(hx, y + 2);
        ctx.lineTo(hx + facing * 3, y - 6);
        ctx.stroke();
      }
      // glowing eyes — brighter when the ball is close
      const eyeGlow = 0.4 + beat * 0.3 + hit * 0.5;
      for (const ex of [x + w * 0.32, x + w * 0.68]) {
        ctx.shadowColor = "#ffd23e";
        ctx.shadowBlur = 8 * eyeGlow;
        ctx.fillStyle = `rgba(255,210,62,${clamp01(eyeGlow)})`;
        ctx.beginPath();
        ctx.ellipse(ex, cy - 2, 3.4, 2.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#1a0b02";
        ctx.beginPath();
        ctx.ellipse(ex, cy - 2, 1, 2, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // scales
      ctx.strokeStyle = "rgba(0,0,0,0.3)";
      ctx.lineWidth = 1;
      for (let i = 0; i < w; i += 9) {
        ctx.beginPath();
        ctx.arc(x + i + 4, y + h - 3, 3.5, Math.PI, 0);
        ctx.stroke();
      }
      // fire breath while a combo is running
      if (s.combo >= 3) {
        const flame = ctx.createLinearGradient(nose, cy, nose + facing * 46, cy);
        flame.addColorStop(0, "rgba(255,240,150,0.95)");
        flame.addColorStop(0.5, "rgba(255,140,40,0.7)");
        flame.addColorStop(1, "rgba(255,60,0,0)");
        ctx.fillStyle = flame;
        ctx.beginPath();
        ctx.moveTo(nose, cy - 3);
        ctx.lineTo(nose + facing * 46, cy - 9 - Math.sin(s.t * 18) * 4);
        ctx.lineTo(nose + facing * 46, cy + 9 + Math.sin(s.t * 15) * 4);
        ctx.lineTo(nose, cy + 4);
        ctx.closePath();
        ctx.fill();
      }
      void near;
      ctx.restore();
      hitBand(ctx, id, x + 4, y, w - 8, h, "rgba(255,225,150,0.6)");
      break;
    }
    case "tentacle": {
      ctx.save();
      const wobble = Math.sin(s.t * 7) * 3 + (hit > 0 ? Math.sin(s.t * 40) * hit * 6 : 0);
      // blob body
      const bg = ctx.createLinearGradient(x, y, x, y + h);
      bg.addColorStop(0, "#a8ffbe");
      bg.addColorStop(0.5, "#38d96a");
      bg.addColorStop(1, "#14663a");
      ctx.fillStyle = bg;
      rr(ctx, x + 4, y + 2 + wobble * 0.15, w - 8, h - 4, h / 2);
      ctx.fill();
      // tentacles hanging below
      ctx.strokeStyle = "#2fbf63";
      ctx.lineWidth = 3;
      const count = Math.max(3, Math.floor(w / 26));
      for (let i = 0; i < count; i++) {
        const tx = x + 10 + i * ((w - 20) / (count - 1 || 1));
        ctx.beginPath();
        ctx.moveTo(tx, y + h - 2);
        ctx.quadraticCurveTo(
          tx + Math.sin(s.t * 6 + i) * 6,
          y + h + 7,
          tx + Math.sin(s.t * 5 + i * 1.7) * 9,
          y + h + 13 + wobble * 0.4,
        );
        ctx.stroke();
      }
      // eyes
      for (const ex of [cx - 10, cx + 10]) {
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.arc(ex, cy - 2 + wobble * 0.2, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#0a2010";
        ctx.beginPath();
        ctx.arc(ex + Math.sin(s.t * 3) * 1.2, cy - 2 + wobble * 0.2, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      if (hit > 0) {
        ctx.fillStyle = `rgba(255,255,255,${hit * 0.4})`;
        rr(ctx, x + 4, y + 2, w - 8, h - 4, h / 2);
        ctx.fill();
      }
      ctx.restore();
      hitBand(ctx, id, x, y, w, h, "rgba(220,255,230,0.55)");
      break;
    }
    case "apparition": {
      ctx.save();
      const flick = 0.42 + 0.28 * (Math.sin(s.t * 11) > 0 ? 1 : 0.35) + hit * 0.3;
      // trailing afterimage
      const drift = (s.vx ?? 0);
      for (let i = 1; i <= 3; i++) {
        ctx.globalAlpha = flick * (0.26 / i);
        ctx.fillStyle = "#cfe0ff";
        rr(ctx, x - drift * i * 0.02, y, w, h, 8);
        ctx.fill();
      }
      ctx.globalAlpha = flick;
      ctx.fillStyle = "rgba(230,240,255,0.85)";
      rr(ctx, x, y, w, h, 8);
      ctx.fill();
      // ragged bottom edge
      ctx.fillStyle = "rgba(230,240,255,0.7)";
      ctx.beginPath();
      ctx.moveTo(x + 2, y + h - 2);
      for (let i = 0; i < w; i += 10) {
        ctx.lineTo(x + i + 5, y + h + 4 + Math.sin(s.t * 8 + i) * 3);
        ctx.lineTo(x + i + 10, y + h - 2);
      }
      ctx.closePath();
      ctx.fill();
      // hollow eyes
      ctx.fillStyle = "rgba(10,14,30,0.75)";
      ctx.beginPath();
      ctx.ellipse(cx - 9, cy - 1, 2.6, 3.4, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 9, cy - 1, 2.6, 3.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      if (hit > 0) {
        ctx.strokeStyle = `rgba(255,255,255,${hit})`;
        ctx.lineWidth = 1.5;
        rr(ctx, x, y, w, h, 8);
        ctx.stroke();
      }
      ctx.restore();
      hitBand(ctx, id, x, y, w, h, "rgba(255,255,255,0.45)");
      break;
    }
    case "mercury": {
      ctx.save();
      const mg = ctx.createLinearGradient(x, y, x, y + h);
      mg.addColorStop(0, "#ffffff");
      mg.addColorStop(0.35, "#d8e4f0");
      mg.addColorStop(0.62, "#9fb0c4");
      mg.addColorStop(1, "#eef4fb");
      ctx.fillStyle = mg;
      rr(ctx, x, y, w, h, h / 2);
      ctx.fill();
      // ripples
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.lineWidth = 1;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(x + 6, y + 4 + i * 4);
        ctx.quadraticCurveTo(cx, y + 6 + i * 4 + Math.sin(s.t * 5 + i) * 2, x + w - 6, y + 4 + i * 4);
        ctx.stroke();
      }
      // specular highlight
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      rr(ctx, x + w * 0.18, y + 2, w * 0.2, 2, 1);
      ctx.fill();
      if (hit > 0) {
        // splash droplets
        for (let i = 0; i < 6; i++) {
          const ang = Math.PI + (i / 5) * Math.PI;
          const dist = (1 - hit) * 16 + 6;
          ctx.fillStyle = `rgba(232,240,250,${hit * 0.85})`;
          ctx.beginPath();
          ctx.arc(cx + Math.cos(ang) * (w / 2) * 0.8 + Math.cos(ang) * dist * 0.2,
            cy + Math.sin(ang) * dist, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
      hitBand(ctx, id, x, y, w, h, "rgba(255,255,255,0.8)");
      break;
    }
    case "wireframe": {
      ctx.save();
      const glow = 0.55 + beat * 0.3 + hit * 0.4;
      ctx.shadowColor = "#39ff88";
      ctx.shadowBlur = 10 + hit * 16;
      ctx.strokeStyle = `rgba(57,255,136,${clamp01(glow)})`;
      ctx.lineWidth = 1.4;
      const cols = Math.max(3, Math.floor(w / 16));
      for (let i = 0; i <= cols; i++) {
        const gx = x + (w / cols) * i;
        ctx.beginPath();
        ctx.moveTo(gx, y);
        ctx.lineTo(gx, y + h);
        ctx.stroke();
      }
      for (let r2 = 0; r2 <= 2; r2++) {
        const gy = y + (h / 2) * r2;
        ctx.beginPath();
        ctx.moveTo(x, gy);
        ctx.lineTo(x + w, gy);
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
      ctx.strokeStyle = `rgba(200,255,220,${clamp01(0.5 + hit * 0.5)})`;
      ctx.lineWidth = 2;
      rr(ctx, x, y, w, h, 3);
      ctx.stroke();
      ctx.restore();
      hitBand(ctx, id, x, y, w, h, "rgba(180,255,210,0.6)");
      break;
    }
    case "rainbow": {
      const hueBase = (s.t * 40 + (s.mult - 1) * 120) % 360;
      const rg = ctx.createLinearGradient(x, y, x + w, y + h);
      for (let i = 0; i <= 6; i++) {
        rg.addColorStop(i / 6, `hsl(${(hueBase + i * 42) % 360} 95% ${58 + Math.sin(s.t * 3 + i) * 8}%)`);
      }
      ctx.save();
      ctx.shadowColor = `hsl(${hueBase} 95% 60%)`;
      ctx.shadowBlur = 12 + s.mult * 3;
      ctx.fillStyle = rg;
      rr(ctx, x, y, w, h, h / 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      rr(ctx, x + 4, y + 2, w - 8, 2, 1);
      ctx.fill();
      if (hit > 0) {
        ctx.fillStyle = `rgba(255,255,255,${hit * 0.55})`;
        rr(ctx, x, y, w, h, h / 2);
        ctx.fill();
      }
      ctx.restore();
      hitBand(ctx, id, x, y, w, h, "rgba(255,255,255,0.7)");
      break;
    }
    // ---- PREMIUM BP SKINS ----
    case "nebula": {
      // Swirling nebula bar with drifting gas clouds and glow on impact
      const nb = ctx.createLinearGradient(x, y, x, y + h);
      nb.addColorStop(0, "#9b59b6");
      nb.addColorStop(0.3, "#6b3fa0");
      nb.addColorStop(0.6, "#8e44ad");
      nb.addColorStop(1, "#4a235a");
      ctx.save();
      ctx.shadowColor = "#7b3ff5";
      ctx.shadowBlur = 14 + hit * 20;
      ctx.fillStyle = nb;
      rr(ctx, x, y, w, h, h / 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      // Drifting gas clouds
      for (let i = 0; i < 3; i++) {
        const cx = x + w * (0.2 + i * 0.3) + Math.sin(s.t * 0.8 + i * 2) * 8;
        const cy = y + h / 2 + Math.cos(s.t * 0.6 + i) * 3;
        const gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, 10);
        gr.addColorStop(0, `rgba(200,160,255,${0.35 + hit * 0.3})`);
        gr.addColorStop(1, "rgba(200,160,255,0)");
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.arc(cx, cy, 10, 0, Math.PI * 2);
        ctx.fill();
      }
      if (hit > 0) {
        // Lightning sparks at ends
        for (let i = 0; i < 4; i++) {
          const ex = i < 2 ? x + rand(-4, 4) : x + w + rand(-4, 4);
          const ey = y + rand(0, h);
          ctx.strokeStyle = `rgba(200,160,255,${hit * 0.8})`;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(ex, ey);
          ctx.lineTo(ex + (Math.random() - 0.5) * 16, ey + rand(-6, 6));
          ctx.stroke();
        }
      }
      ctx.restore();
      hitBand(ctx, id, x, y, w, h, "rgba(200,160,255,0.7)");
      break;
    }
    case "galaxy": {
      // Spiral galaxy rod with orbiting stars and vortex core
      ctx.save();
      const gg = ctx.createLinearGradient(x, y, x, y + h);
      gg.addColorStop(0, "#c44dff");
      gg.addColorStop(0.5, "#8e24aa");
      gg.addColorStop(1, "#4a0080");
      ctx.shadowColor = "#ff5ad1";
      ctx.shadowBlur = 12 + hit * 18;
      ctx.fillStyle = gg;
      rr(ctx, x, y, w, h, h / 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      // Vortex core
      const vg = ctx.createRadialGradient(cx, cy, 2, cx, cy, 16);
      vg.addColorStop(0, "rgba(255,90,209,0.9)");
      vg.addColorStop(0.5, "rgba(142,36,170,0.5)");
      vg.addColorStop(1, "rgba(142,36,170,0)");
      ctx.fillStyle = vg;
      ctx.beginPath();
      ctx.arc(cx, cy, 16, 0, Math.PI * 2);
      ctx.fill();
      // Orbiting stars
      for (let i = 0; i < 6; i++) {
        const angle = s.t * 2 + (i * Math.PI * 2) / 6;
        const dist = 14 + Math.sin(s.t + i) * 4;
        const sx = cx + Math.cos(angle) * dist;
        const sy = cy + Math.sin(angle) * dist * 0.5;
        ctx.fillStyle = `rgba(255,220,255,${0.6 + hit * 0.4})`;
        ctx.beginPath();
        ctx.arc(sx, sy, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      if (hit > 0) {
        // Stars burst on impact
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const d = 20 + hit * 12;
          ctx.fillStyle = `rgba(255,180,255,${hit * 0.6})`;
          ctx.beginPath();
          ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.5, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
      hitBand(ctx, id, x, y, w, h, "rgba(255,180,255,0.7)");
      break;
    }
    case "cosmic": {
      // Comet bar with glowing tail that lengthens with combo
      const tailLen = 12 + s.mult * 8;
      const tailX = s.vx && s.vx > 0 ? x - tailLen : x + w;
      ctx.save();
      const cg = ctx.createLinearGradient(tailX, y, x + w, y);
      cg.addColorStop(0, "rgba(62,242,255,0)");
      cg.addColorStop(0.5, "rgba(62,242,255,0.6)");
      cg.addColorStop(1, "rgba(62,242,255,0.9)");
      ctx.fillStyle = cg;
      rr(ctx, tailX, y + 3, tailLen, h - 6, 4);
      ctx.fill();
      // Main body
      const bg = ctx.createLinearGradient(x, y, x, y + h);
      bg.addColorStop(0, "#00bcd4");
      bg.addColorStop(0.5, "#0097a7");
      bg.addColorStop(1, "#006064");
      ctx.shadowColor = "#3ef2ff";
      ctx.shadowBlur = 14 + hit * 20;
      ctx.fillStyle = bg;
      rr(ctx, x, y, w, h, h / 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      // Ghostly afterimage
      const drift = (s.vx ?? 0);
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = "rgba(62,242,255,0.5)";
      rr(ctx, x - drift * 0.03 * 10, y, w, h, h / 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      if (hit > 0) {
        ctx.strokeStyle = `rgba(255,255,255,${hit * 0.7})`;
        ctx.lineWidth = 2;
        rr(ctx, x, y, w, h, h / 2);
        ctx.stroke();
      }
      ctx.restore();
      hitBand(ctx, id, x, y, w, h, "rgba(62,242,255,0.8)");
      break;
    }
    case "voidlord": {
      // Void-touched paddle with crackling violet lightning and fleshy wobble
      const wobble = Math.sin(s.t * 4) * 2;
      ctx.save();
      const vg = ctx.createLinearGradient(x, y + wobble, x, y + h - wobble);
      vg.addColorStop(0, "#1a0b2e");
      vg.addColorStop(0.5, "#2d1b4e");
      vg.addColorStop(1, "#0d0618");
      ctx.fillStyle = vg;
      rr(ctx, x, y + wobble, w, h - wobble * 2, 6);
      ctx.fill();
      // Crackling lightning
      for (let i = 0; i < 5; i++) {
        const lx = x + (w / 4) * i + rand(-4, 4);
        const ly = y + rand(2, h - 2);
        ctx.strokeStyle = `rgba(155,89,182,${0.5 + Math.sin(s.t * 8 + i) * 0.3 + hit * 0.5})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx + rand(-4, 4), ly + rand(-3, 3));
        ctx.lineTo(lx + rand(-3, 3), ly + rand(-4, 4));
        ctx.stroke();
      }
      if (hit > 0) {
        // Fleshy wobble on impact
        ctx.strokeStyle = `rgba(206,147,216,${hit * 0.6})`;
        ctx.lineWidth = 2;
        rr(ctx, x + rand(-2, 2), y + wobble + rand(-1, 1), w + rand(-2, 2), h - wobble * 2, 6);
        ctx.stroke();
      }
      ctx.restore();
      hitBand(ctx, id, x, y + wobble, w, h, "rgba(155,89,182,0.7)");
      break;
    }
    case "starforge": {
      // Molten star-metal with embers and rippling surface
      const rg2 = ctx.createLinearGradient(x, y, x, y + h);
      rg2.addColorStop(0, "#ffb300");
      rg2.addColorStop(0.3, "#ff8f00");
      rg2.addColorStop(0.7, "#e65100");
      rg2.addColorStop(1, "#bf360c");
      ctx.save();
      ctx.shadowColor = "#ff9d2e";
      ctx.shadowBlur = 14 + hit * 22;
      ctx.fillStyle = rg2;
      rr(ctx, x, y, w, h, h / 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      // Rippling magma surface
      for (let i = 0; i < 4; i++) {
        const ry = y + 3 + i * (h / 4);
        ctx.strokeStyle = `rgba(255,235,59,${0.3 + Math.sin(s.t * 3 + i) * 0.2})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x + 6, ry);
        for (let px = x + 6; px < x + w - 6; px += 6) {
          ctx.lineTo(px + 3, ry + Math.sin(s.t * 4 + px * 0.1) * 1.5);
        }
        ctx.stroke();
      }
      if (hit > 0) {
        // Embers fly off
        for (let i = 0; i < 10; i++) {
          const ex = x + rand(0, w);
          const ey = y + rand(0, h);
          ctx.fillStyle = `rgba(255,150,50,${hit * 0.7})`;
          ctx.beginPath();
          ctx.arc(ex + rand(-8, 8), ey + rand(-6, 0), 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
      hitBand(ctx, id, x, y, w, h, "rgba(255,235,59,0.8)");
      break;
    }
    case "solarflare": {
      // Gold-and-orange paddle with sun-like ends and flame details
      ctx.save();
      const sg = ctx.createLinearGradient(x, y, x, y + h);
      sg.addColorStop(0, "#ffd700");
      sg.addColorStop(0.5, "#ff8c00");
      sg.addColorStop(1, "#b8860b");
      ctx.shadowColor = "#ffcf4d";
      ctx.shadowBlur = 16 + hit * 24;
      ctx.fillStyle = sg;
      rr(ctx, x, y, w, h, h / 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      // Sun-like glowing ends
      for (const ex of [x, x + w]) {
        const eg = ctx.createRadialGradient(ex, cy, 2, ex, cy, 10);
        eg.addColorStop(0, "rgba(255,220,100,0.95)");
        eg.addColorStop(0.6, "rgba(255,140,0,0.6)");
        eg.addColorStop(1, "rgba(255,100,0,0)");
        ctx.fillStyle = eg;
        ctx.beginPath();
        ctx.arc(ex, cy, 10, 0, Math.PI * 2);
        ctx.fill();
      }
      // Tiny flame details
      for (let i = 0; i < 6; i++) {
        const fx = x + 8 + i * (w - 16) / 5;
        const fh = 3 + Math.sin(s.t * 10 + i * 1.5) * 2 + hit * 4;
        ctx.fillStyle = `rgba(255,200,50,${0.5 + hit * 0.3})`;
        ctx.beginPath();
        ctx.moveTo(fx - 2, y);
        ctx.lineTo(fx, y - fh);
        ctx.lineTo(fx + 2, y);
        ctx.closePath();
        ctx.fill();
      }
      if (hit > 0) {
        // Warm flash on impact
        ctx.fillStyle = `rgba(255,220,100,${hit * 0.4})`;
        rr(ctx, x, y, w, h, h / 2);
        ctx.fill();
      }
      ctx.restore();
      hitBand(ctx, id, x, y, w, h, "rgba(255,240,150,0.8)");
      break;
    }
    case "frostbite": {
      // Pale-blue ice crystal paddle
      ctx.save();
      const fg = ctx.createLinearGradient(x, y, x, y + h);
      fg.addColorStop(0, "#b3e5fc");
      fg.addColorStop(0.5, "#4fc3f7");
      fg.addColorStop(1, "#0277bd");
      ctx.shadowColor = "#9fe8ff";
      ctx.shadowBlur = 12 + hit * 18;
      ctx.fillStyle = fg;
      rr(ctx, x, y, w, h, h / 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      // Ice crystal edges
      const spikes = Math.max(4, Math.floor(w / 22));
      ctx.strokeStyle = "rgba(255,255,255,0.7)";
      ctx.lineWidth = 1.2;
      for (let i = 0; i < spikes; i++) {
        const sx = x + (w / spikes) * i;
        ctx.beginPath();
        ctx.moveTo(sx, y);
        ctx.lineTo(sx + w / spikes / 2, y - 4 - Math.sin(s.t * 3 + i) * 2);
        ctx.lineTo(sx + w / spikes, y);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(sx, y + h);
        ctx.lineTo(sx + w / spikes / 2, y + h + 4 + Math.sin(s.t * 3 + i) * 2);
        ctx.lineTo(sx + w / spikes, y + h);
        ctx.stroke();
      }
      if (hit > 0) {
        // Snowflake sparks on impact
        for (let i = 0; i < 8; i++) {
          const fx = x + rand(4, w - 4);
          const fy = y + rand(2, h - 2);
          ctx.strokeStyle = `rgba(200,240,255,${hit * 0.7})`;
          ctx.lineWidth = 1;
          for (let j = 0; j < 4; j++) {
            const a = (j / 4) * Math.PI;
            ctx.beginPath();
            ctx.moveTo(fx, fy);
            ctx.lineTo(fx + Math.cos(a) * 4, fy + Math.sin(a) * 4);
            ctx.stroke();
          }
        }
      }
      ctx.restore();
      hitBand(ctx, id, x, y, w, h, "rgba(200,240,255,0.8)");
      break;
    }
    case "neoncircuit": {
      // Dark paddle with cyan circuit lines and magenta corner lights
      ctx.save();
      ctx.fillStyle = "#1a1a2e";
      rr(ctx, x, y, w, h, 4);
      ctx.fill();
      // Circuit lines
      const glow = 0.5 + beat * 0.3 + hit * 0.4;
      ctx.shadowColor = "#3ef2ff";
      ctx.shadowBlur = 8 + hit * 12;
      ctx.strokeStyle = `rgba(62,242,255,${glow})`;
      ctx.lineWidth = 1.4;
      // Horizontal traces
      for (let i = 0; i < 3; i++) {
        const ly = y + h * 0.25 + i * (h * 0.25);
        ctx.beginPath();
        ctx.moveTo(x + 4, ly);
        ctx.lineTo(x + w - 4, ly);
        ctx.stroke();
      }
      // Vertical junctions
      for (let j = 0; j < 4; j++) {
        const lx = x + w * 0.2 + j * (w * 0.2);
        ctx.beginPath();
        ctx.moveTo(lx, y + 3);
        ctx.lineTo(lx, y + h - 3);
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
      // Magenta corner lights
      for (const [cx, cy] of [[x + 3, y + 3], [x + w - 3, y + 3], [x + 3, y + h - 3], [x + w - 3, y + h - 3]]) {
        ctx.fillStyle = `rgba(255,46,166,${0.6 + hit * 0.4})`;
        ctx.beginPath();
        ctx.arc(cx, cy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      if (hit > 0) {
        // Flash on impact
        ctx.fillStyle = `rgba(62,242,255,${hit * 0.3})`;
        rr(ctx, x, y, w, h, 4);
        ctx.fill();
      }
      ctx.restore();
      hitBand(ctx, id, x, y, w, h, "rgba(62,242,255,0.7)");
      break;
    }
    case "toxicslime": {
      // Chunky lime-green paddle with drips
      ctx.save();
      const tg = ctx.createLinearGradient(x, y, x, y + h);
      tg.addColorStop(0, "#7fff00");
      tg.addColorStop(0.5, "#32cd32");
      tg.addColorStop(1, "#228b22");
      ctx.fillStyle = tg;
      rr(ctx, x + 2, y, w - 4, h - 2, h / 2);
      ctx.fill();
      // Rounded drips underneath
      const dripCount = Math.max(3, Math.floor(w / 20));
      for (let i = 0; i < dripCount; i++) {
        const dx = x + 6 + i * ((w - 12) / (dripCount - 1 || 1));
        const dh = 4 + Math.sin(s.t * 5 + i * 1.3) * 3;
        ctx.fillStyle = "#32cd32";
        ctx.beginPath();
        ctx.ellipse(dx, y + h + dh / 2, 4, dh, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      if (hit > 0) {
        // Green droplets pop on impact
        for (let i = 0; i < 6; i++) {
          const dx = x + rand(4, w - 4);
          const dy = y + rand(0, h);
          ctx.fillStyle = `rgba(127,255,0,${hit * 0.6})`;
          ctx.beginPath();
          ctx.arc(dx + rand(-6, 6), dy + rand(-4, 0), 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
      hitBand(ctx, id, x, y, w, h, "rgba(127,255,0,0.7)");
      break;
    }
    case "royalcomet": {
      // Purple-and-gold paddle with star decorations and jewel-like ends
      ctx.save();
      const rg3 = ctx.createLinearGradient(x, y, x, y + h);
      rg3.addColorStop(0, "#9b59b6");
      rg3.addColorStop(0.5, "#8e44ad");
      rg3.addColorStop(1, "#6c3483");
      ctx.shadowColor = "#9b59b6";
      ctx.shadowBlur = 12 + hit * 16;
      ctx.fillStyle = rg3;
      rr(ctx, x, y, w, h, 6);
      ctx.fill();
      ctx.shadowBlur = 0;
      // Gold star decorations
      for (let i = 0; i < 5; i++) {
        const sx = x + 12 + i * (w - 24) / 4;
        const sy = cy + Math.sin(s.t * 2 + i) * 2;
        ctx.fillStyle = "#ffd700";
        // 4-pointed star
        ctx.beginPath();
        for (let j = 0; j < 4; j++) {
          const a = (j / 4) * Math.PI * 2 - Math.PI / 4;
          const r = j % 2 === 0 ? 4 : 1.5;
          ctx.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fill();
      }
      // Jewel-like ends
      for (const ex of [x + 4, x + w - 4]) {
        const eg = ctx.createRadialGradient(ex, cy, 1, ex, cy, 7);
        eg.addColorStop(0, "rgba(255,215,0,0.9)");
        eg.addColorStop(0.5, "rgba(155,89,182,0.7)");
        eg.addColorStop(1, "rgba(155,89,182,0)");
        ctx.fillStyle = eg;
        ctx.beginPath();
        ctx.arc(ex, cy, 7, 0, Math.PI * 2);
        ctx.fill();
      }
      if (hit > 0) {
        // Sparkles fly off
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const d = 12 + hit * 8;
          ctx.fillStyle = `rgba(255,215,0,${hit * 0.5})`;
          ctx.beginPath();
          ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
      hitBand(ctx, id, x, y, w, h, "rgba(255,215,0,0.7)");
      break;
    }
    case "pixelghost": {
      // Smoky silver paddle with ghost outline and tiny eyes
      const drift = (s.vx ?? 0);
      ctx.save();
      const flick = 0.6 + 0.2 * Math.sin(s.t * 11) + hit * 0.2;
      ctx.globalAlpha = flick;
      ctx.fillStyle = "rgba(192,192,192,0.85)";
      rr(ctx, x, y, w, h, 10);
      ctx.fill();
      ctx.globalAlpha = 1;
      // Ghost-shaped outline with ragged bottom
      ctx.strokeStyle = "rgba(220,232,255,0.9)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 2, y + 2);
      ctx.lineTo(x + 2, y + h - 4);
      for (let i = 0; i < w; i += 8) {
        ctx.lineTo(x + i + 4, y + h + 3 + Math.sin(s.t * 7 + i * 0.3) * 2);
        ctx.lineTo(x + i + 8, y + h - 4);
      }
      ctx.lineTo(x + w - 2, y + 2);
      ctx.closePath();
      ctx.stroke();
      // Tiny ghostly eyes
      ctx.fillStyle = "rgba(10,14,30,0.7)";
      ctx.beginPath();
      ctx.ellipse(cx - 7, cy - 2, 2.2, 3, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 7, cy - 2, 2.2, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      // Mist trail
      for (let i = 1; i <= 2; i++) {
        ctx.globalAlpha = flick * 0.2 / i;
        ctx.fillStyle = "rgba(192,192,192,0.4)";
        rr(ctx, x - drift * i * 0.03, y, w, h, 8);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (hit > 0) {
        // Ghostly ripple on impact
        ctx.strokeStyle = `rgba(255,255,255,${hit * 0.6})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, cy, 20 + hit * 10, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
      hitBand(ctx, id, x, y, w, h, "rgba(220,232,255,0.6)");
      break;
    }
    // ---- legacy gradient bars ---------------------------------------------
    case "classic":
    case "ember":
    case "rose":
    case "iron":
    case "gold":
    case "void":
    case "ghost":
    default: {
      const def = paddleDef(id);
      const top = id === "ghost" ? "rgba(255,255,255,0.85)" : "#ffffff";
      const mid = def.swatch;
      const bottom = id === "ghost" ? "rgba(180,200,232,0.35)"
        : id === "iron" ? "#444d7a"
        : id === "gold" ? "#7a5e0a"
        : id === "void" ? "#250a3a"
        : id === "ember" ? "#7a4010"
        : id === "rose" ? "#5e0a38"
        : "#0a3a45";
      ctx.save();
      if (id === "ghost") ctx.globalAlpha = 0.7;
      ctx.fillStyle = grad(ctx, y, h, top, bottom, mid);
      rr(ctx, x, y, w, h, 8);
      ctx.fill();
      ctx.shadowColor = mid;
      ctx.shadowBlur = 8 + hit * 18;
      ctx.strokeStyle = s.side === "P" ? mid : sideColor;
      ctx.lineWidth = 2;
      rr(ctx, x, y, w, h, 8);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
      if (hit > 0) {
        ctx.fillStyle = `rgba(255,255,255,${hit * 0.5})`;
        rr(ctx, x, y, w, h, 8);
        ctx.fill();
      }
      ctx.restore();
      hitBand(ctx, id, x, y, w, h, "rgba(255,255,255,0.65)");
      break;
    }
  }
}

// ---------------------------------------------------------------------------
// BALLS
// ---------------------------------------------------------------------------
export function drawBallSkin(
  ctx: CanvasRenderingContext2D, id: string,
  x: number, y: number, r: number, s: BallRenderState,
) {
  const t = s.t;
  const hit = s.hit ?? 0;
  // const tint = s.side === "P" ? "#3ef2ff" : "#ff3d5a"; // unused
  ctx.save();
  switch (id) {
    case "classic":
    case "gold": {
      const isGold = id === "gold";
      const g = ctx.createRadialGradient(
        x - r * 0.35, y - r * 0.4, r * 0.08,
        x, y, r
      );
      if (isGold) {
        g.addColorStop(0, "#fff4ae");
        g.addColorStop(0.45, "#ffcf4d");
        g.addColorStop(1, "#9c6500");
      } else {
        g.addColorStop(0, "#ffffff");
        g.addColorStop(0.45, "#bafaff");
        g.addColorStop(1, "#3ef2ff");
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.8)";
      ctx.beginPath();
      ctx.arc(x - r * 0.3, y - r * 0.35, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      if (isGold) {
        ctx.strokeStyle = "rgba(255,244,174,0.9)";
        ctx.lineWidth = Math.max(1, r * 0.12);
        ctx.beginPath();
        ctx.arc(x, y, r * 0.65, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    case "thunderball": {
      // Short, discrete flashes: bolts appear, then vanish.
      const period = 0.36;
      const phase = (t % period) / period;
      const flash = phase < 0.22
        ? Math.max(0, Math.min(1, phase / 0.025, (0.22 - phase) / 0.04))
        : 0;
      const flashId = Math.floor(t / period);

      // Soft aura behind the ball, not over its surface.
      const aura = ctx.createRadialGradient(x, y, r * 0.55, x, y, r * 1.8);
      aura.addColorStop(0, "rgba(62,242,255,0.30)");
      aura.addColorStop(0.55, "rgba(125,70,255,0.18)");
      aura.addColorStop(1, "rgba(62,242,255,0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(x, y, r * 1.8, 0, Math.PI * 2);
      ctx.fill();

      // Keep the round ball itself bright and easy to track.
      const body = ctx.createRadialGradient(
        x - r * 0.3, y - r * 0.35, r * 0.05,
        x, y, r
      );
      body.addColorStop(0, "#ffffff");
      body.addColorStop(0.38, "#c9faff");
      body.addColorStop(0.78, "#42dfff");
      body.addColorStop(1, "#5935b8");
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();

      // Small highlight gives the sphere a clear surface.
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.beginPath();
      ctx.arc(x - r * 0.3, y - r * 0.35, r * 0.2, 0, Math.PI * 2);
      ctx.fill();

      // Jagged bolts flash outside the ball; no orbiting trails or tentacles.
      if (flash > 0) {
        ctx.save();
        ctx.globalAlpha = flash;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";

        for (let i = 0; i < 4; i++) {
          // Stable bolt shape during each flash; changes on the next flash.
          let seed = (flashId * 92821 + i * 68917) >>> 0;
          const random = () => {
            seed = (seed * 1664525 + 1013904223) >>> 0;
            return seed / 4294967296;
          };

          const angle = (i / 4) * Math.PI * 2 + flashId * 0.37;
          const ux = Math.cos(angle);
          const uy = Math.sin(angle);
          const px = -uy;
          const py = ux;

          const points: { x: number; y: number }[] = [];
          for (let k = 0; k <= 4; k++) {
            const f = k / 4;
            const distance = r * (0.92 + f * 0.78);
            const kink = k === 0 || k === 4 ? 0 : (random() - 0.5) * r * 0.65;

            points.push({
              x: x + ux * distance + px * kink,
              y: y + uy * distance + py * kink,
            });
          }

          // Colored electric glow, then a fine white-blue core.
          for (const pass of [
            { color: i % 2 === 0 ? "#37dcff" : "#a66bff", width: Math.max(2, r * 0.25), blur: 8 },
            { color: "#f3ffff", width: Math.max(1, r * 0.09), blur: 2 },
          ]) {
            ctx.strokeStyle = pass.color;
            ctx.lineWidth = pass.width;
            ctx.shadowColor = pass.color;
            ctx.shadowBlur = pass.blur;
            ctx.beginPath();
            ctx.moveTo(points[0].x, points[0].y);
            for (let k = 1; k < points.length; k++) {
              ctx.lineTo(points[k].x, points[k].y);
            }
            ctx.stroke();
          }
        }

        ctx.restore();
      }

      // Optional brief impact ring.
      if (hit > 0) {
        ctx.strokeStyle = `rgba(220,250,255,${hit * 0.8})`;
        ctx.lineWidth = Math.max(1, r * 0.12);
        ctx.beginPath();
        ctx.arc(x, y, r * (1.15 + (1 - hit) * 0.55), 0, Math.PI * 2);
        ctx.stroke();
      }

      break;
    }
    case "planet": {
      // body with a day/night terminator
      const pg = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.15, x, y, r);
      pg.addColorStop(0, "#8fd0ff");
      pg.addColorStop(0.5, "#2f7fd6");
      pg.addColorStop(1, "#0b2a52");
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      // continents
      ctx.fillStyle = "rgba(90,200,140,0.75)";
      ctx.beginPath();
      ctx.ellipse(x - r * 0.2, y - r * 0.15, r * 0.34, r * 0.24, -0.5, 0, Math.PI * 2);
      ctx.ellipse(x + r * 0.32, y + r * 0.3, r * 0.22, r * 0.16, 0.4, 0, Math.PI * 2);
      ctx.fill();
      // ring behind + in front
      ctx.strokeStyle = "rgba(255,225,170,0.75)";
      ctx.lineWidth = Math.max(1, r * 0.22);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.45);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.75, r * 0.55, 0, Math.PI * 0.08, Math.PI * 0.95);
      ctx.stroke();
      ctx.strokeStyle = "rgba(255,240,200,0.95)";
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.75, r * 0.55, 0, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
      ctx.restore();
      break;
    }
    case "star": {
      const pulse = 1 + Math.sin(t * 8) * 0.06;
      const corona = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 3.1 * pulse);
      corona.addColorStop(0, "rgba(255,250,210,0.95)");
      corona.addColorStop(0.28, "rgba(255,215,90,0.6)");
      corona.addColorStop(1, "rgba(255,150,40,0)");
      ctx.fillStyle = corona;
      ctx.beginPath();
      ctx.arc(x, y, r * 3.1 * pulse, 0, Math.PI * 2);
      ctx.fill();
      // star body with granulation
      const body = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
      body.addColorStop(0, "#ffffff");
      body.addColorStop(0.6, "#ffe066");
      body.addColorStop(1, "#ff9d2e");
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      // flare points
      ctx.strokeStyle = "rgba(255,240,180,0.85)";
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 4; i++) {
        const a = t * 0.9 + (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
        ctx.lineTo(x + Math.cos(a) * r * (1.7 + Math.sin(t * 6 + i) * 0.2), y + Math.sin(a) * r * (1.7 + Math.sin(t * 6 + i) * 0.2));
        ctx.stroke();
      }
      break;
    }
    case "blackhole": {
      // bending light halo
      const halo = ctx.createRadialGradient(x, y, r * 0.9, x, y, r * 3);
      halo.addColorStop(0, "rgba(150,110,255,0.55)");
      halo.addColorStop(0.5, "rgba(90,50,180,0.22)");
      halo.addColorStop(1, "rgba(40,10,90,0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(x, y, r * 3, 0, Math.PI * 2);
      ctx.fill();
      // accretion ring
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(t * 1.4);
      ctx.strokeStyle = "rgba(210,180,255,0.9)";
      ctx.lineWidth = Math.max(1, r * 0.3);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.85, r * 0.7, 0, 0, Math.PI * 1.55);
      ctx.stroke();
      ctx.restore();
      // event horizon
      const eh = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
      eh.addColorStop(0, "#000000");
      eh.addColorStop(0.85, "#0b0416");
      eh.addColorStop(1, "#3a1f6e");
      ctx.fillStyle = eh;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "candy": {
      // Candy Orb: A glossy pastel sphere with a candy-swirl pattern, sugary sparkle, and a soft pink glow
      const pulse = 1 + Math.sin(t * 8) * 0.04;
      const cg = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.05, x, y, r * pulse);
      cg.addColorStop(0, '#fff0f5');
      cg.addColorStop(0.3, '#ffb6d5');
      cg.addColorStop(0.6, '#ff69b4');
      cg.addColorStop(1, '#ff1493');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(x, y, r * pulse, 0, Math.PI * 2);
      ctx.fill();
      // Candy swirl pattern
      ctx.save();
      ctx.translate(x, y);
      for (let i = 0; i < 3; i++) {
        const swirlAngle = t * 0.5 + (i * Math.PI * 2) / 3;
        const swirlGrad = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 0.8);
        swirlGrad.addColorStop(0, `rgba(255,255,255,${0.4 + 0.2 * Math.sin(t * 2 + i)})`);
        swirlGrad.addColorStop(0.5, `rgba(255,105,180,${0.3 + 0.15 * Math.sin(t * 3 + i)})`);
        swirlGrad.addColorStop(1, 'rgba(255,20,147,0)');
        ctx.fillStyle = swirlGrad;
        ctx.beginPath();
        ctx.arc(Math.cos(swirlAngle) * r * 0.3, Math.sin(swirlAngle) * r * 0.3, r * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      // Sugary sparkle
      for (let i = 0; i < 6; i++) {
        const a = t * 3 + (i / 6) * Math.PI * 2;
        const d = r * (0.8 + 0.2 * Math.sin(t * 5 + i));
        ctx.fillStyle = `rgba(255,255,255,${0.7 + 0.3 * Math.sin(t * 8 + i)})`;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Soft pink glow aura
      const pinkAura = ctx.createRadialGradient(x, y, r * 0.5, x, y, r * 2.2);
      pinkAura.addColorStop(0, `rgba(255,105,180,${0.25 + 0.1 * Math.sin(t * 2)})`);
      pinkAura.addColorStop(1, 'rgba(255,105,180,0)');
      ctx.fillStyle = pinkAura;
      ctx.beginPath();
      ctx.arc(x, y, r * 2.2, 0, Math.PI * 2);
      ctx.fill();
      if (hit > 0) {
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const d = r + hit * 12;
          ctx.fillStyle = `rgba(255,255,255,${hit * 0.5})`;
          ctx.beginPath();
          ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case "ember": {
      // Ember Orb: A dark, cracked sphere glowing orange from within, shedding a few fiery sparks
      const pulse = 1 + Math.sin(t * 12) * 0.06;
      const eg = ctx.createRadialGradient(x, y, 0, x, y, r * pulse);
      eg.addColorStop(0, '#ff6a00');
      eg.addColorStop(0.4, '#ff3d00');
      eg.addColorStop(0.7, '#8b2500');
      eg.addColorStop(1, '#2a0a00');
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.arc(x, y, r * pulse, 0, Math.PI * 2);
      ctx.fill();
      // Cracked surface
      ctx.strokeStyle = 'rgba(255,100,20,0.6)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 5; i++) {
        const crackAngle = (i / 5) * Math.PI * 2 + Math.sin(t * 0.5 + i) * 0.3;
        ctx.beginPath();
        ctx.moveTo(x, y);
        const len = r * (0.6 + 0.3 * Math.sin(t + i));
        ctx.lineTo(x + Math.cos(crackAngle) * len, y + Math.sin(crackAngle) * len);
        ctx.stroke();
      }
      // Inner glow pulse
      const innerGlow = ctx.createRadialGradient(x, y, 0, x, y, r * 0.7);
      innerGlow.addColorStop(0, `rgba(255,150,0,${0.8 + 0.2 * Math.sin(t * 6)})`);
      innerGlow.addColorStop(1, 'rgba(255,100,0,0)');
      ctx.fillStyle = innerGlow;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.7, 0, Math.PI * 2);
      ctx.fill();
      // Fiery sparks shedding
      for (let i = 0; i < 4; i++) {
        const a = t * 4 + (i / 4) * Math.PI * 2 + Math.sin(t * 3 + i) * 0.5;
        const dist = r + 3 + Math.sin(t * 7 + i) * 4;
        ctx.fillStyle = `rgba(255,${100 + Math.sin(t * 10 + i) * 100},0,${0.6 + 0.4 * Math.sin(t * 5 + i)})`;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * dist, y + Math.sin(a) * dist, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      if (hit > 0) {
        drawHitParticles(ctx, x, y, r, hit);
      }
      break;
    }
    case "iron": {
      // Dense metal ball
      const pulse = 1 + Math.sin(t * 5) * 0.02;
      const ig = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r * pulse);
      ig.addColorStop(0, '#e8e8e8');
      ig.addColorStop(0.5, '#999999');
      ig.addColorStop(1, '#444444');
      ctx.fillStyle = ig;
      ctx.beginPath();
      ctx.arc(x, y, r * pulse, 0, Math.PI * 2);
      ctx.fill();
      if (hit > 0) {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const d = r + hit * 10;
          ctx.fillStyle = `rgba(200,200,200,${hit * 0.5})`;
          ctx.beginPath();
          ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case "ghost": {
      // Phase ball
      ctx.globalAlpha = 0.6;
      const gg = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.05, x, y, r);
      gg.addColorStop(0, '#ffffff');
      gg.addColorStop(0.5, '#cfe0ff');
      gg.addColorStop(1, '#9aa7ff');
      ctx.fillStyle = gg;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      if (hit > 0) {
        ctx.strokeStyle = `rgba(255,255,255,${hit * 0.6})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x, y, r + hit * 8, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    case "solarglobe": {
        // Solar Globe: A bright miniature sun in a glass sphere. Molten orange-gold core, solar flares, and a warm halo.
        const pulse = 1 + Math.sin(t * 8) * 0.05;
        // Warm solar halo
        const sunHalo = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 2.6 * pulse);
        sunHalo.addColorStop(0, `rgba(255,200,80,${0.35 + 0.15 * Math.sin(t * 3)})`);
        sunHalo.addColorStop(0.5, `rgba(255,140,30,${0.18 + 0.1 * Math.sin(t * 2)})`);
        sunHalo.addColorStop(1, 'rgba(255,60,0,0)');
        ctx.fillStyle = sunHalo;
        ctx.beginPath();
        ctx.arc(x, y, r * 2.6 * pulse, 0, Math.PI * 2);
        ctx.fill();
        // Glass sphere outer
        const glass = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r * pulse);
        glass.addColorStop(0, 'rgba(255,245,220,0.4)');
        glass.addColorStop(0.4, 'rgba(255,200,100,0.15)');
        glass.addColorStop(1, 'rgba(255,140,30,0)');
        ctx.fillStyle = glass;
        ctx.beginPath();
        ctx.arc(x, y, r * pulse, 0, Math.PI * 2);
        ctx.fill();
        // Molten core
        const core = ctx.createRadialGradient(x, y, 0, x, y, r * 0.65);
        core.addColorStop(0, '#fff8a0');
        core.addColorStop(0.3, '#ffd700');
        core.addColorStop(0.6, '#ff8c00');
        core.addColorStop(1, '#ff4d00');
        ctx.fillStyle = core;
        ctx.beginPath();
        ctx.arc(x, y, r * 0.65, 0, Math.PI * 2);
        ctx.fill();
        // Solar flares radiating outward
        ctx.strokeStyle = 'rgba(255,200,80,0.7)';
        ctx.lineWidth = Math.max(1, r * 0.12);
        for (let i = 0; i < 8; i++) {
          const a = t * 0.5 + (i / 8) * Math.PI * 2;
          const flareLen = r * (1.1 + 0.3 * Math.sin(t * 4 + i));
          ctx.beginPath();
          ctx.moveTo(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7);
          ctx.lineTo(x + Math.cos(a) * flareLen, y + Math.sin(a) * flareLen);
          ctx.stroke();
        }
        // Fiery sparks
        for (let i = 0; i < 5; i++) {
          const a = t * 3 + (i / 5) * Math.PI * 2;
          const d = r + 3 + Math.sin(t * 6 + i) * 3;
          ctx.fillStyle = `rgba(255,${150 + Math.sin(t * 8 + i) * 105},0,${0.6 + 0.3 * Math.sin(t * 5 + i)})`;
          ctx.beginPath();
          ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
        if (hit > 0) {
          for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2;
            const d = r + hit * 15;
            ctx.fillStyle = `rgba(255,200,80,${hit * 0.6})`;
            ctx.beginPath();
            ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 3, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        break;
      }
    case "frostball": {
        // Frost Core: A frosted blue sphere with a crystalline core. Creates small snowflake sparks on impact.
        const pulse = 1 + Math.sin(t * 6) * 0.04;
        const fg = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r * pulse);
        fg.addColorStop(0, '#f0faff');
        fg.addColorStop(0.3, '#80deea');
        fg.addColorStop(0.6, '#00bcd4');
        fg.addColorStop(1, '#006064');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(x, y, r * pulse, 0, Math.PI * 2);
        ctx.fill();
        // Crystalline core pattern
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        ctx.lineWidth = 1;
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8);
          ctx.stroke();
        }
        // Rotating ice ring that orbits the core
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(t * 1.6);
        ctx.strokeStyle = 'rgba(210,245,255,0.85)';
        ctx.lineWidth = Math.max(1, r * 0.18);
        ctx.setLineDash([r * 0.5, r * 0.35]);
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 1.5, r * 0.5, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
        // Frost particles drifting
        for (let i = 0; i < 4; i++) {
          const a = t * 0.8 + (i / 4) * Math.PI * 2;
          const d = r * (0.9 + 0.2 * Math.sin(t * 2 + i));
          ctx.fillStyle = `rgba(220,245,255,${0.5 + 0.3 * Math.sin(t * 3 + i)})`;
          ctx.beginPath();
          ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
        if (hit > 0) {
          for (let i = 0; i < 5; i++) {
            const sx = x + rand(-r, r);
            const sy = y + rand(-r, r);
            ctx.strokeStyle = 'rgba(179,229,252,' + (hit * 0.7) + ')';
            ctx.lineWidth = 1;
            for (let j = 0; j < 4; j++) {
              const sa = (j / 4) * Math.PI;
              ctx.beginPath();
              ctx.moveTo(sx, sy);
              ctx.lineTo(sx + Math.cos(sa) * 4, sy + Math.sin(sa) * 4);
              ctx.stroke();
            }
          }
        }
        break;
      }
      case "neonglobe": {
        // Neon Ring: A glossy black ball with a pulsing cyan ring. Leaves a thin neon trail.
        const pulse = 0.7 + 0.3 * Math.sin(t * 6);
        ctx.fillStyle = '#0a0a0a';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        // Cyan ring
        ctx.strokeStyle = 'rgba(62,242,255,' + pulse + ')';
        ctx.lineWidth = 2.5;
        ctx.shadowColor = '#3ef2ff';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(x, y, r * 0.85, 0, Math.PI * 2);
        ctx.stroke();
        ctx.shadowBlur = 0;
        // Inner glow pulse
        const innerPulse = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 0.7);
        innerPulse.addColorStop(0, `rgba(62,242,255,${0.3 + 0.2 * Math.sin(t * 8)})`);
        innerPulse.addColorStop(1, 'rgba(62,242,255,0)');
        ctx.fillStyle = innerPulse;
        ctx.beginPath();
        ctx.arc(x, y, r * 0.7, 0, Math.PI * 2);
        ctx.fill();
        // Specular highlight
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        ctx.beginPath();
        ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.2, 0, Math.PI * 2);
        ctx.fill();
        if (hit > 0) {
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            const d = r + hit * 10;
            ctx.strokeStyle = `rgba(62,242,255,${hit * 0.6})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 2, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
        break;
      }
      case "toxinball": {
      // Green bubble with swirling darker center, droplet pop, and a green gas halo
      const tg = ctx.createRadialGradient(x, y, r * 0.2, x, y, r);
      tg.addColorStop(0, '#a5d6a7');
      tg.addColorStop(0.5, '#4caf50');
      tg.addColorStop(1, '#1b5e20');
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      // Swirling darker center
      const swirl = ctx.createRadialGradient(x + Math.sin(t * 3) * r * 0.2, y + Math.cos(t * 2) * r * 0.2, 0, x, y, r * 0.5);
      swirl.addColorStop(0, 'rgba(27,94,32,0.8)');
      swirl.addColorStop(1, 'rgba(27,94,32,0)');
      ctx.fillStyle = swirl;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.5, 0, Math.PI * 2);
      ctx.fill();
      // Green gas cloud drifting around the orb
      const gasAlpha = 0.22 + 0.12 * Math.sin(t * 4);
      const gas = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 2.6);
      gas.addColorStop(0, `rgba(120,255,77,${gasAlpha})`);
      gas.addColorStop(0.5, `rgba(76,175,80,${gasAlpha * 0.5})`);
      gas.addColorStop(1, 'rgba(27,94,32,0)');
      ctx.fillStyle = gas;
      ctx.beginPath();
      ctx.arc(x, y, r * 2.6, 0, Math.PI * 2);
      ctx.fill();
      // Billowing gas puffs
      for (let i = 0; i < 5; i++) {
        const a = t * 1.2 + (i * Math.PI * 2) / 5;
        const rr2 = r * (1.1 + 0.35 * Math.sin(t * 2.5 + i));
        ctx.fillStyle = `rgba(140,255,90,${0.18 + 0.1 * Math.sin(t * 3 + i)})`;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * rr2 * 0.55, y + Math.sin(a) * rr2 * 0.5, r * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
      if (hit > 0) {
        for (let i = 0; i < 4; i++) {
          const dx = x + rand(-r * 0.5, r * 0.5);
          const dy = y + rand(-r * 0.5, r * 0.5);
          ctx.fillStyle = 'rgba(127,255,0,' + (hit * 0.5) + ')';
          ctx.beginPath();
          ctx.arc(dx + rand(-4, 4), dy + rand(-4, 4), 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case "cometball": {
        // Comet Core: A violet comet ball with a golden core. A sparkling tail follows and fades quickly.
        const pulse = 1 + Math.sin(t * 8) * 0.05;
        const cg = ctx.createRadialGradient(x - r * 0.25, y - r * 0.25, r * 0.05, x, y, r * pulse);
        cg.addColorStop(0, '#fff8a0');
        cg.addColorStop(0.3, '#ffd700');
        cg.addColorStop(0.6, '#9b59b6');
        cg.addColorStop(1, '#4a148c');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(x, y, r * pulse, 0, Math.PI * 2);
        ctx.fill();
        // Sparkle tail particles
        for (let i = 0; i < 6; i++) {
          const angle = t * 3 + (i / 6) * Math.PI * 2 + Math.sin(t * 2 + i) * 0.5;
          const dist = r + 5 + Math.sin(t * 6 + i) * 4;
          const sx = x + Math.cos(angle) * dist;
          const sy = y + Math.sin(angle) * dist;
          const alpha = 0.6 + 0.4 * Math.sin(t * 8 + i);
          ctx.fillStyle = `rgba(255,215,0,${alpha})`;
          ctx.beginPath();
          ctx.arc(sx, sy, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
        // Comet trail
        ctx.save();
        ctx.translate(x, y);
        for (let i = 0; i < 3; i++) {
          const trailAngle = -Math.PI / 2 + t * 0.5 + (i / 3) * 0.5;
          const trailGrad = ctx.createLinearGradient(0, 0, Math.cos(trailAngle) * r * 2, Math.sin(trailAngle) * r * 2);
          trailGrad.addColorStop(0, `rgba(255,215,0,${0.4 + 0.2 * Math.sin(t * 4 + i)})`);
          trailGrad.addColorStop(1, 'rgba(155,89,182,0)');
          ctx.strokeStyle = trailGrad;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(trailAngle) * r * 2, Math.sin(trailAngle) * r * 2);
          ctx.stroke();
        }
        ctx.restore();
        if (hit > 0) {
          for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2;
            const d = r + hit * 12;
            ctx.fillStyle = `rgba(255,215,0,${hit * 0.6})`;
            ctx.beginPath();
            ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        break;
      }
      case "ghostball": {
        // Ghost Sphere: A translucent, pale-blue sphere with a soft, wavering glow, wisps of mist curling around it, and tiny ghostly sparks drifting inside.
        const pulse = 1 + Math.sin(t * 4) * 0.03;
        ctx.globalAlpha = 0.7 + 0.1 * Math.sin(t * 3);
        const gg = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.05, x, y, r * pulse);
        gg.addColorStop(0, '#ffffff');
        gg.addColorStop(0.4, '#b3e5fc');
        gg.addColorStop(0.7, '#4fc3f7');
        gg.addColorStop(1, '#0288d1');
        ctx.fillStyle = gg;
        ctx.beginPath();
        ctx.arc(x, y, r * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        // Inner ghostly sparks
        for (let i = 0; i < 4; i++) {
          const a = t * 2 + (i / 4) * Math.PI * 2;
          const d = r * (0.3 + 0.3 * Math.sin(t * 3 + i));
          ctx.fillStyle = `rgba(255,255,255,${0.4 + 0.3 * Math.sin(t * 5 + i)})`;
          ctx.beginPath();
          ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
        // Mist wisps curling around
        for (let i = 0; i < 5; i++) {
          const a = t * 0.7 + (i / 5) * Math.PI * 2;
          const d = r * (1.1 + 0.3 * Math.sin(t * 1.5 + i));
          const wispSize = r * (0.15 + 0.1 * Math.sin(t * 2 + i));
          ctx.fillStyle = `rgba(180,220,255,${0.2 + 0.15 * Math.sin(t * 2.5 + i)})`;
          ctx.beginPath();
          ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, wispSize, 0, Math.PI * 2);
          ctx.fill();
        }
        // Wavering glow aura
        const waveringAura = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 2.8);
        waveringAura.addColorStop(0, `rgba(100,200,255,${0.25 + 0.1 * Math.sin(t * 2)})`);
        waveringAura.addColorStop(1, 'rgba(100,200,255,0)');
        ctx.fillStyle = waveringAura;
        ctx.beginPath();
        ctx.arc(x, y, r * 2.8, 0, Math.PI * 2);
        ctx.fill();
        // Faint trail as it moves
        if (hit > 0) {
          ctx.strokeStyle = `rgba(255,255,255,${hit * 0.5})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(x, y, r + hit * 10, 0, Math.PI * 2);
          ctx.stroke();
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            const d = r + hit * 15;
            ctx.fillStyle = `rgba(200,230,255,${hit * 0.4})`;
            ctx.beginPath();
            ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        break;
      }
      case "demoneye": {
        // Demon Eye: A glossy, blood-red eyeball with a narrow vertical black slit pupil, tiny ember-like veins, and a faint smoky red aura. Iris pulses softly, catchlight flickers.
        const pulse = 1 + Math.sin(t * 5) * 0.04;
        // Outer smoky red aura
        const aura = ctx.createRadialGradient(x, y, r * 0.8, x, y, r * 2.5);
        aura.addColorStop(0, `rgba(255,30,30,${0.3 + 0.15 * Math.sin(t * 3)})`);
        aura.addColorStop(0.5, `rgba(200,0,0,${0.15 + 0.08 * Math.sin(t * 2)})`);
        aura.addColorStop(1, 'rgba(150,0,0,0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(x, y, r * 2.5, 0, Math.PI * 2);
        ctx.fill();
        // Glossy eyeball body
        const eyeball = ctx.createRadialGradient(x - r * 0.25, y - r * 0.25, r * 0.1, x, y, r * pulse);
        eyeball.addColorStop(0, '#ff6b6b');
        eyeball.addColorStop(0.3, '#ff2e2e');
        eyeball.addColorStop(0.6, '#cc0000');
        eyeball.addColorStop(1, '#8b0000');
        ctx.fillStyle = eyeball;
        ctx.beginPath();
        ctx.arc(x, y, r * pulse, 0, Math.PI * 2);
        ctx.fill();
        // Iris with subtle pulse
        const irisPulse = 0.6 + 0.15 * Math.sin(t * 4);
        const iris = ctx.createRadialGradient(x, y, 0, x, y, r * irisPulse);
        iris.addColorStop(0, '#ff8a8a');
        iris.addColorStop(0.5, '#ff2e2e');
        iris.addColorStop(1, '#990000');
        ctx.fillStyle = iris;
        ctx.beginPath();
        ctx.arc(x, y, r * irisPulse, 0, Math.PI * 2);
        ctx.fill();
        // Ember-like veins
        for (let i = 0; i < 6; i++) {
          const veinAngle = (i / 6) * Math.PI * 2 + Math.sin(t * 0.5 + i) * 0.2;
          const veinLen = r * (0.7 + 0.2 * Math.sin(t * 2 + i));
          ctx.strokeStyle = `rgba(255,100,0,${0.4 + 0.3 * Math.sin(t * 3 + i)})`;
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + Math.cos(veinAngle) * veinLen, y + Math.sin(veinAngle) * veinLen);
          ctx.stroke();
        }
        // Vertical slit pupil
        const pupilH = r * 0.7;
        const pupilW = r * 0.12;
        ctx.fillStyle = '#000000';
        ctx.beginPath();
        ctx.ellipse(x, y, pupilW, pupilH, 0, 0, Math.PI * 2);
        ctx.fill();
        // Catchlight flicker
        if (Math.sin(t * 12) > 0.3) {
          ctx.fillStyle = 'rgba(255,255,255,0.9)';
          ctx.beginPath();
          ctx.arc(x - r * 0.2, y - r * 0.2, r * 0.12, 0, Math.PI * 2);
          ctx.fill();
        }
        // Secondary catchlight
        if (Math.sin(t * 12 + 2) > 0.5) {
          ctx.fillStyle = 'rgba(255,255,255,0.5)';
          ctx.beginPath();
          ctx.arc(x + r * 0.15, y + r * 0.15, r * 0.06, 0, Math.PI * 2);
          ctx.fill();
        }
        if (hit > 0) {
          for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2;
            const d = r + hit * 15;
            ctx.fillStyle = `rgba(255,50,50,${hit * 0.6})`;
            ctx.beginPath();
            ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 3, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        break;
      }
      case "meteorite": {
        // Meteorite: A molten space rock with glowing fissures. Pulsing veins of lava crawl across the surface.
        const pulse = 1 + Math.sin(t * 10) * 0.06;
        // Dark rock body
        const rock = ctx.createRadialGradient(x - r * 0.2, y - r * 0.2, r * 0.1, x, y, r * pulse);
        rock.addColorStop(0, '#3a2a1a');
        rock.addColorStop(0.4, '#2a1a0a');
        rock.addColorStop(0.7, '#1a1005');
        rock.addColorStop(1, '#0a0500');
        ctx.fillStyle = rock;
        ctx.beginPath();
        ctx.arc(x, y, r * pulse, 0, Math.PI * 2);
        ctx.fill();
        // Glowing fissures/pulsing veins
        for (let i = 0; i < 8; i++) {
          const veinAngle = (i / 8) * Math.PI * 2 + Math.sin(t * 1.5 + i) * 0.3;
          const veinLen = r * (0.5 + 0.4 * Math.sin(t * 3 + i));
          const veinGlow = ctx.createLinearGradient(x, y, x + Math.cos(veinAngle) * veinLen, y + Math.sin(veinAngle) * veinLen);
          veinGlow.addColorStop(0, `rgba(255,150,0,${0.6 + 0.4 * Math.sin(t * 5 + i)})`);
          veinGlow.addColorStop(0.5, `rgba(255,80,0,${0.5 + 0.3 * Math.sin(t * 4 + i)})`);
          veinGlow.addColorStop(1, 'rgba(255,40,0,0)');
          ctx.strokeStyle = veinGlow;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + Math.cos(veinAngle) * veinLen, y + Math.sin(veinAngle) * veinLen);
          ctx.stroke();
        }
        // Inner molten core pulse
        const corePulse = 0.4 + 0.15 * Math.sin(t * 8);
        const core = ctx.createRadialGradient(x, y, 0, x, y, r * corePulse);
        core.addColorStop(0, '#ffaa00');
        core.addColorStop(0.5, '#ff6600');
        core.addColorStop(1, 'rgba(255,40,0,0)');
        ctx.fillStyle = core;
        ctx.beginPath();
        ctx.arc(x, y, r * corePulse, 0, Math.PI * 2);
        ctx.fill();
        // Cracked surface details
        ctx.strokeStyle = 'rgba(100,60,20,0.5)';
        ctx.lineWidth = 0.5;
        for (let i = 0; i < 4; i++) {
          const crackAngle = (i / 4) * Math.PI * 2 + Math.sin(t * 0.3 + i) * 0.2;
          ctx.beginPath();
          ctx.moveTo(x + Math.cos(crackAngle) * r * 0.3, y + Math.sin(crackAngle) * r * 0.3);
          ctx.lineTo(x + Math.cos(crackAngle) * r * 0.9, y + Math.sin(crackAngle) * r * 0.9);
          ctx.stroke();
        }
        // Fiery sparks
        for (let i = 0; i < 3; i++) {
          const a = t * 5 + (i / 3) * Math.PI * 2;
          const d = r + 2 + Math.sin(t * 7 + i) * 3;
          ctx.fillStyle = `rgba(255,${100 + Math.sin(t * 10 + i) * 155},0,${0.7 + 0.3 * Math.sin(t * 6 + i)})`;
          ctx.beginPath();
          ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
        if (hit > 0) {
          drawHitParticles(ctx, x, y, r, hit);
        }
        break;
      }
      case "antimatter": {
      // Dark glassy sphere with violet-black center, cyan/magenta rim, spiraling wisps, sparks, distortion ripple
      ctx.save();
      // Outer distortion field (subtle ripple)
      const ripple = 1 + 0.06 * Math.sin(t * 8) + hit * 0.12;
      const distortion = ctx.createRadialGradient(x, y, r * 0.6, x, y, r * 2.2 * ripple);
      distortion.addColorStop(0, `rgba(120,40,180,${0.18 + hit * 0.15})`);
      distortion.addColorStop(0.45, `rgba(30,10,60,${0.12 + hit * 0.08})`);
      distortion.addColorStop(0.8, `rgba(0,255,220,${0.04 + hit * 0.03})`);
      distortion.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = distortion;
      ctx.beginPath();
      ctx.arc(x, y, r * 2.2 * ripple, 0, Math.PI * 2);
      ctx.fill();
      // Main glassy sphere body
      const glass = ctx.createRadialGradient(x - r * 0.25, y - r * 0.25, r * 0.1, x, y, r * 1.05);
      glass.addColorStop(0, "#0a0414");   // near-black glass
      glass.addColorStop(0.4, "#0f0620"); // deep violet-black
      glass.addColorStop(0.7, "#070210"); // black center
      glass.addColorStop(1, "#000000");
      ctx.fillStyle = glass;
      ctx.beginPath();
      ctx.arc(x, y, r * 1.05, 0, Math.PI * 2);
      ctx.fill();
      // Inner violet-black core (the "void" at center)
      const core = ctx.createRadialGradient(x + r * 0.1, y + r * 0.1, r * 0.02, x, y, r * 0.45);
      core.addColorStop(0, "#1a0b2e");
      core.addColorStop(0.5, "#0a0418");
      core.addColorStop(1, "#000000");
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
      // Thin glowing cyan rim (primary)
      ctx.strokeStyle = `rgba(0,255,235,${0.85 + hit * 0.15})`;
      ctx.lineWidth = Math.max(1, r * 0.1);
      ctx.shadowColor = "#00ffeb";
      ctx.shadowBlur = 8 + hit * 12;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.98, 0, Math.PI * 2);
      ctx.stroke();
      // Thin glowing magenta rim (secondary, slightly offset)
      ctx.strokeStyle = `rgba(255,0,180,${0.5 + hit * 0.2})`;
      ctx.lineWidth = Math.max(1, r * 0.06);
      ctx.shadowColor = "#ff00b4";
      ctx.shadowBlur = 6 + hit * 8;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.92, 0, Math.PI * 2);
      ctx.stroke();
      ctx.shadowBlur = 0;
      // Spiraling wisps of light bending around the sphere
      for (let i = 0; i < 4; i++) {
        const baseAngle = t * (0.8 + i * 0.15) + i * (Math.PI * 2) / 4;
        const spiralTurns = 1.6;
        const spiralPoints = 18;
        ctx.strokeStyle = i % 2 === 0
          ? `rgba(0,255,235,${0.22 + 0.12 * Math.sin(t * 2 + i)})`
          : `rgba(255,0,180,${0.18 + 0.1 * Math.sin(t * 1.8 + i)})`;
        ctx.lineWidth = Math.max(1, r * 0.07);
        ctx.beginPath();
        for (let p = 0; p <= spiralPoints; p++) {
          const progress = p / spiralPoints;
          const angle = baseAngle + progress * spiralTurns * Math.PI * 2;
          const spiralR = r * (1.1 + progress * 0.7);
          const sx = x + Math.cos(angle) * spiralR;
          const sy = y + Math.sin(angle) * spiralR * 0.6;
          if (p === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
      }
      // Wispy particles orbiting and spiraling
      for (let i = 0; i < 8; i++) {
        const a = t * (1.2 + i * 0.1) + i * (Math.PI * 2) / 8;
        const dist = r * (1.15 + 0.35 * Math.sin(t * 1.5 + i * 0.7));
        const px = x + Math.cos(a) * dist;
        const py = y + Math.sin(a) * dist * 0.55;
        const wispSize = r * (0.1 + 0.06 * Math.sin(t * 3 + i));
        ctx.fillStyle = i % 2 === 0
          ? `rgba(0,255,235,${0.35 + 0.15 * Math.sin(t * 2.5 + i)})`
          : `rgba(255,0,180,${0.28 + 0.12 * Math.sin(t * 2.2 + i)})`;
        ctx.beginPath();
        ctx.arc(px, py, wispSize, 0, Math.PI * 2);
        ctx.fill();
      }
      // Unstable sparks
      for (let i = 0; i < 4; i++) {
        const a = t * 4.5 + i * (Math.PI * 2) / 4 + Math.sin(t * 7 + i) * 0.8;
        const dist = r * (1.0 + 0.25 * Math.sin(t * 5 + i));
        const sx = x + Math.cos(a) * dist;
        const sy = y + Math.sin(a) * dist * 0.5;
        ctx.fillStyle = `rgba(255,200,255,${0.6 + 0.3 * Math.sin(t * 12 + i)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(1, r * 0.12), 0, Math.PI * 2);
        ctx.fill();
        // Spark trails
        ctx.strokeStyle = `rgba(200,100,255,${0.4 + 0.2 * Math.sin(t * 10 + i)})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + Math.cos(a + Math.PI * 0.3) * r * 0.3, sy + Math.sin(a + Math.PI * 0.3) * r * 0.3);
        ctx.stroke();
      }
      // Specular highlight on the glass
      ctx.fillStyle = "rgba(255,255,255,0.25)";
      ctx.beginPath();
      ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }
    case "supernova": {
      // Supernova: An exploding star — the ball flares white-hot and scorches bricks on contact. Shockwave ripples expand on every bounce.
      const pulse = 1 + Math.sin(t * 12) * 0.08;
      const corePulse = 0.5 + 0.25 * Math.sin(t * 10);
      // Expanding shockwave rings
      for (let i = 0; i < 4; i++) {
        const ringPhase = (t * 1.5 + i * 0.25) % 1;
        const ringR = r * (1.2 + ringPhase * 2.5);
        const ringAlpha = (1 - ringPhase) * (0.4 + 0.3 * Math.sin(t * 3 + i));
        const ringGrad = ctx.createRadialGradient(x, y, ringR * 0.8, x, y, ringR);
        ringGrad.addColorStop(0, `rgba(255,200,60,${ringAlpha})`);
        ringGrad.addColorStop(0.5, `rgba(255,80,20,${ringAlpha * 0.6})`);
        ringGrad.addColorStop(1, 'rgba(255,40,10,0)');
        ctx.strokeStyle = ringGrad;
        ctx.lineWidth = Math.max(1, r * 0.12);
        ctx.beginPath();
        ctx.arc(x, y, ringR, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Corona / outer flare
      const corona = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 3.2 * pulse);
      corona.addColorStop(0, `rgba(255,250,220,${0.9 + 0.1 * Math.sin(t * 8)})`);
      corona.addColorStop(0.3, `rgba(255,200,80,${0.5 + 0.2 * Math.sin(t * 6)})`);
      corona.addColorStop(0.6, `rgba(255,100,30,${0.3 + 0.15 * Math.sin(t * 5)})`);
      corona.addColorStop(1, 'rgba(255,40,10,0)');
      ctx.fillStyle = corona;
      ctx.beginPath();
      ctx.arc(x, y, r * 3.2 * pulse, 0, Math.PI * 2);
      ctx.fill();
      // Colorful rays emanating
      for (let i = 0; i < 12; i++) {
        const rayAngle = t * 0.3 + (i / 12) * Math.PI * 2;
        const rayLen = r * (1.8 + 0.5 * Math.sin(t * 4 + i));
        const rayGrad = ctx.createLinearGradient(x, y, x + Math.cos(rayAngle) * rayLen, y + Math.sin(rayAngle) * rayLen);
        rayGrad.addColorStop(0, `rgba(255,255,200,${0.8 + 0.2 * Math.sin(t * 7 + i)})`);
        rayGrad.addColorStop(0.5, `rgba(255,${150 + Math.sin(t * 5 + i) * 105},${50 + Math.sin(t * 3 + i) * 50},${0.6 + 0.2 * Math.sin(t * 6 + i)})`);
        rayGrad.addColorStop(1, 'rgba(255,50,10,0)');
        ctx.strokeStyle = rayGrad;
        ctx.lineWidth = Math.max(1, r * 0.08);
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(rayAngle) * r * 0.8, y + Math.sin(rayAngle) * r * 0.8);
        ctx.lineTo(x + Math.cos(rayAngle) * rayLen, y + Math.sin(rayAngle) * rayLen);
        ctx.stroke();
      }
      // Core body
      const core = ctx.createRadialGradient(x - r * 0.2, y - r * 0.2, r * 0.05, x, y, r * corePulse);
      core.addColorStop(0, '#ffffff');
      core.addColorStop(0.2, '#fff8a0');
      core.addColorStop(0.5, '#ffd700');
      core.addColorStop(0.7, '#ff6a00');
      core.addColorStop(1, '#cc3300');
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(x, y, r * corePulse, 0, Math.PI * 2);
      ctx.fill();
      // Inner white-hot center
      const inner = ctx.createRadialGradient(x, y, 0, x, y, r * 0.35);
      inner.addColorStop(0, '#ffffff');
      inner.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = inner;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.35, 0, Math.PI * 2);
      ctx.fill();
      // Drifting supernova particles
      for (let i = 0; i < 8; i++) {
        const a = t * 0.8 + (i / 8) * Math.PI * 2;
        const d = r * (1.2 + 0.5 * Math.sin(t * 2 + i));
        const particleSize = r * (0.08 + 0.05 * Math.sin(t * 5 + i));
        const hue = 30 + Math.sin(t * 1.5 + i) * 20;
        ctx.fillStyle = `hsla(${hue}, 100%, 60%, ${0.5 + 0.3 * Math.sin(t * 3 + i)})`;
        ctx.beginPath();
        ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, particleSize, 0, Math.PI * 2);
        ctx.fill();
      }
      if (hit > 0) {
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2;
          const d = r + hit * 20;
          ctx.fillStyle = `rgba(255,${200 - hit * 100},${50 + hit * 50},${hit * 0.7})`;
          ctx.beginPath();
          ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case "nebulaball": {
      // Nebula Orb: Deep-violet with drifting magenta/blue clouds, tiny stars
      const pulse = 1 + Math.sin(t * 3) * 0.04;
      // Outer nebula gas cloud
      const nebula = ctx.createRadialGradient(x, y, r * 0.4, x, y, r * 2.8 * pulse);
      nebula.addColorStop(0, `rgba(180,60,255,${0.35 + 0.1 * Math.sin(t * 1.5)})`);
      nebula.addColorStop(0.4, `rgba(100,40,180,${0.2 + 0.08 * Math.sin(t * 1.2)})`);
      nebula.addColorStop(0.7, `rgba(60,20,120,${0.1 + 0.05 * Math.sin(t * 0.8)})`);
      nebula.addColorStop(1, 'rgba(30,10,60,0)');
      ctx.fillStyle = nebula;
      ctx.beginPath();
      ctx.arc(x, y, r * 2.8 * pulse, 0, Math.PI * 2);
      ctx.fill();
      // Drifting magenta/blue gas clouds
      for (let i = 0; i < 6; i++) {
        const cloudAngle = t * 0.25 + (i / 6) * Math.PI * 2 + Math.sin(t * 0.5 + i) * 0.3;
        const cloudDist = r * (0.5 + 0.4 * Math.sin(t * 0.7 + i));
        const cloudSize = r * (0.35 + 0.15 * Math.sin(t * 1.2 + i));
        const cloudColor = i % 2 === 0
          ? `rgba(200,80,255,${0.25 + 0.15 * Math.sin(t * 1.5 + i)})`
          : `rgba(80,140,255,${0.2 + 0.12 * Math.sin(t * 1.3 + i)})`;
        ctx.fillStyle = cloudColor;
        ctx.beginPath();
        ctx.arc(x + Math.cos(cloudAngle) * cloudDist, y + Math.sin(cloudAngle) * cloudDist, cloudSize, 0, Math.PI * 2);
        ctx.fill();
      }
      // Core sphere
      const core = ctx.createRadialGradient(x - r * 0.25, y - r * 0.25, r * 0.1, x, y, r * pulse);
      core.addColorStop(0, '#e8d0ff');
      core.addColorStop(0.3, '#b880ff');
      core.addColorStop(0.6, '#8a3bff');
      core.addColorStop(1, '#4a1a8a');
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(x, y, r * pulse, 0, Math.PI * 2);
      ctx.fill();
      // Tiny stars inside the nebula
      for (let i = 0; i < 8; i++) {
        const starAngle = t * 0.4 + (i / 8) * Math.PI * 2;
        const starDist = r * (0.2 + 0.5 * Math.sin(t * 0.9 + i));
        const twinkle = 0.5 + 0.5 * Math.sin(t * 4 + i * 1.5);
        ctx.fillStyle = `rgba(255,255,255,${twinkle * 0.8})`;
        ctx.beginPath();
        ctx.arc(x + Math.cos(starAngle) * starDist, y + Math.sin(starAngle) * starDist, r * 0.06, 0, Math.PI * 2);
        ctx.fill();
      }
      // Specular highlight
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.beginPath();
      ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.18, 0, Math.PI * 2);
      ctx.fill();
      if (hit > 0) {
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          const d = r + hit * 15;
          ctx.fillStyle = `rgba(180,80,255,${hit * 0.6})`;
          ctx.beginPath();
          ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case "galaxyball": {
      // Galaxy Spiral: Dark sphere with luminous spiral arms around golden center
      // const pulse = 1 + Math.sin(t * 5) * 0.03; // unused
      // Outer dark matter halo
      const halo = ctx.createRadialGradient(x, y, r * 0.7, x, y, r * 2.5);
      halo.addColorStop(0, `rgba(30,10,50,${0.3 + 0.1 * Math.sin(t * 2)})`);
      halo.addColorStop(0.5, `rgba(20,5,40,${0.15 + 0.08 * Math.sin(t * 1.5)})`);
      halo.addColorStop(1, 'rgba(10,2,20,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(x, y, r * 2.5, 0, Math.PI * 2);
      ctx.fill();
      // Spiral arms (2 arms)
      for (let arm = 0; arm < 2; arm++) {
        const armOffset = arm * Math.PI;
        ctx.save();
        ctx.translate(x, y);
        for (let turn = 0; turn < 2; turn++) {
          const points = 20;
          // const grad = ctx.createLinearGradient(0, 0, 0, 0); // unused
          for (let p = 0; p <= points; p++) {
            const progress = p / points;
            const angle = t * 0.6 + armOffset + progress * Math.PI * 2 * 1.5 + turn * Math.PI;
            const spiralR = r * (0.3 + progress * 0.8);
            if (p === 0) ctx.moveTo(Math.cos(angle) * spiralR, Math.sin(angle) * spiralR * 0.5);
            else ctx.lineTo(Math.cos(angle) * spiralR, Math.sin(angle) * spiralR * 0.5);
          }
          ctx.strokeStyle = `rgba(255,215,${100 + turn * 50},${0.5 + 0.3 * Math.sin(t * 2 + arm)})`;
          ctx.lineWidth = Math.max(1, r * 0.15);
          ctx.stroke();
        }
        ctx.restore();
      }
      // Golden center core
      const corePulse = 0.45 + 0.1 * Math.sin(t * 6);
      const core = ctx.createRadialGradient(x, y, 0, x, y, r * corePulse);
      core.addColorStop(0, '#fff8a0');
      core.addColorStop(0.5, '#ffd700');
      core.addColorStop(1, '#cc9900');
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(x, y, r * corePulse, 0, Math.PI * 2);
      ctx.fill();
      // Orbiting stars
      for (let i = 0; i < 10; i++) {
        const starAngle = t * (0.8 + i * 0.05) + (i / 10) * Math.PI * 2;
        const starDist = r * (0.6 + 0.3 * Math.sin(t * 1.2 + i));
        const twinkle = 0.6 + 0.4 * Math.sin(t * 5 + i);
        ctx.fillStyle = `rgba(255,255,220,${twinkle})`;
        ctx.beginPath();
        ctx.arc(x + Math.cos(starAngle) * starDist, y + Math.sin(starAngle) * starDist * 0.5, r * 0.07, 0, Math.PI * 2);
        ctx.fill();
      }
      // Dust lanes (dark bands)
      ctx.strokeStyle = 'rgba(10,5,20,0.5)';
      ctx.lineWidth = Math.max(1, r * 0.1);
      for (let i = 0; i < 3; i++) {
        const laneAngle = t * 0.3 + (i / 3) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(laneAngle) * r * 0.3, y + Math.sin(laneAngle) * r * 0.3);
        ctx.lineTo(x + Math.cos(laneAngle) * r * 0.95, y + Math.sin(laneAngle) * r * 0.95);
        ctx.stroke();
      }
      if (hit > 0) {
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2;
          const d = r + hit * 18;
          ctx.fillStyle = `rgba(255,215,100,${hit * 0.6})`;
          ctx.beginPath();
          ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case "aurora": {
      // Aurora Orb: Glassy teal with flowing green/blue/violet ribbons
      const pulse = 1 + Math.sin(t * 4) * 0.03;
      // Glassy teal body
      const body = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r * pulse);
      body.addColorStop(0, '#f0fffd');
      body.addColorStop(0.3, '#5eead4');
      body.addColorStop(0.6, '#0d9488');
      body.addColorStop(1, '#064e4a');
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.arc(x, y, r * pulse, 0, Math.PI * 2);
      ctx.fill();
      // Flowing aurora ribbons (green, blue, violet)
      const ribbonColors = [
        { base: '#22d3ee', glow: '#06b6d4' }, // cyan
        { base: '#22c55e', glow: '#16a34a' }, // green
        { base: '#a855f7', glow: '#9333ea' }, // violet
      ];
      for (let ribbon = 0; ribbon < 3; ribbon++) {
        ctx.save();
        ctx.translate(x, y);
        const ribbonPhase = t * 1.2 + ribbon * 2.1;
        const points = 24;
        ctx.beginPath();
        for (let p = 0; p <= points; p++) {
          const progress = p / points;
          const angle = ribbonPhase + progress * Math.PI * 2 * 1.2;
          const r1 = r * (0.5 + 0.5 * Math.sin(ribbonPhase * 0.7 + progress * 3 + ribbon));
          const r2 = r * (1.0 + 0.4 * Math.sin(ribbonPhase * 0.5 + progress * 2.5 + ribbon));
          const sx = Math.cos(angle) * r1;
          const sy = Math.sin(angle) * r2 * 0.6;
          if (p === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        // Ribbon glow
        // const ribbonGrad = ctx.createLinearGradient(0, 0, 0, 0); // unused
        ctx.strokeStyle = `rgba(${parseInt(ribbonColors[ribbon].glow.slice(1,3),16)},${parseInt(ribbonColors[ribbon].glow.slice(3,5),16)},${parseInt(ribbonColors[ribbon].glow.slice(5,7),16)},${0.4 + 0.3 * Math.sin(t * 3 + ribbon)})`;
        ctx.lineWidth = Math.max(1.5, r * 0.12);
        ctx.shadowColor = ribbonColors[ribbon].glow;
        ctx.shadowBlur = 8 + Math.sin(t * 4 + ribbon) * 4;
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.restore();
      }
      // Inner crystalline core
      const core = ctx.createRadialGradient(x, y, 0, x, y, r * 0.4);
      core.addColorStop(0, '#ffffff');
      core.addColorStop(0.5, '#5eead4');
      core.addColorStop(1, 'rgba(94,234,212,0)');
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.4, 0, Math.PI * 2);
      ctx.fill();
      // Specular highlight
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.beginPath();
      ctx.arc(x - r * 0.25, y - r * 0.25, r * 0.15, 0, Math.PI * 2);
      ctx.fill();
      if (hit > 0) {
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          const d = r + hit * 14;
          ctx.fillStyle = `rgba(34,211,238,${hit * 0.6})`;
          ctx.beginPath();
          ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
    case "pulsar": {
      // Pulsar Orb: Compact blue-white, rhythmic flashes, polar light beams
      const flashPhase = Math.sin(t * 15); // fast pulsar beat
      const isFlash = flashPhase > 0.3;
      const pulse = 1 + (isFlash ? 0.15 : 0) + Math.sin(t * 2) * 0.02;
      // Gravity lensing distortion ring
      const lens = ctx.createRadialGradient(x, y, r * 0.5, x, y, r * 2.2);
      lens.addColorStop(0, `rgba(200,230,255,${0.25 + 0.15 * Math.sin(t * 3)})`);
      lens.addColorStop(0.5, `rgba(140,180,255,${0.12 + 0.08 * Math.sin(t * 2)})`);
      lens.addColorStop(1, 'rgba(80,100,180,0)');
      ctx.fillStyle = lens;
      ctx.beginPath();
      ctx.arc(x, y, r * 2.2, 0, Math.PI * 2);
      ctx.fill();
      // Polar beams (2 beams from poles)
      for (let pole = 0; pole < 2; pole++) {
        const beamAngle = pole * Math.PI - Math.PI / 2;
        const beamLen = r * (isFlash ? 3.5 : 1.5);
        const beamWidth = r * 0.3;
        const beamGrad = ctx.createLinearGradient(
          x, y,
          x + Math.cos(beamAngle) * beamLen,
          y + Math.sin(beamAngle) * beamLen
        );
        beamGrad.addColorStop(0, `rgba(255,255,255,${isFlash ? 0.9 : 0.4})`);
        beamGrad.addColorStop(0.5, `rgba(180,220,255,${isFlash ? 0.6 : 0.25})`);
        beamGrad.addColorStop(1, 'rgba(100,140,200,0)');
        ctx.fillStyle = beamGrad;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(beamAngle);
        ctx.beginPath();
        ctx.moveTo(0, -beamWidth);
        ctx.lineTo(beamLen, -beamWidth * 0.6);
        ctx.lineTo(beamLen, beamWidth * 0.6);
        ctx.lineTo(0, beamWidth);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      // Core — ultra-dense neutron star
      const core = ctx.createRadialGradient(x - r * 0.2, y - r * 0.2, r * 0.05, x, y, r * pulse);
      core.addColorStop(0, isFlash ? '#ffffff' : '#e8f0ff');
      core.addColorStop(0.3, isFlash ? '#cce0ff' : '#9cc0ff');
      core.addColorStop(0.6, isFlash ? '#88c0ff' : '#5a90dd');
      core.addColorStop(1, '#2a4a8a');
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(x, y, r * pulse, 0, Math.PI * 2);
      ctx.fill();
      // Magnetic field lines
      ctx.strokeStyle = `rgba(140,180,255,${0.3 + 0.2 * Math.sin(t * 5)})`;
      ctx.lineWidth = 0.8;
      for (let i = 0; i < 8; i++) {
        const fieldAngle = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(fieldAngle) * r * 0.7, y + Math.sin(fieldAngle) * r * 0.7);
        ctx.quadraticCurveTo(
          x + Math.cos(fieldAngle) * r * 1.5, y + Math.sin(fieldAngle) * r * 1.5,
          x + Math.cos(fieldAngle) * r * 2.2, y + Math.sin(fieldAngle) * r * 2.2
        );
        ctx.stroke();
      }
      // Flash coronas
      if (isFlash) {
        for (let i = 0; i < 3; i++) {
          const coronaR = r * (1.2 + i * 0.5) * pulse;
          const coronaGrad = ctx.createRadialGradient(x, y, coronaR * 0.7, x, y, coronaR);
          coronaGrad.addColorStop(0, `rgba(255,255,255,${0.4 - i * 0.1})`);
          coronaGrad.addColorStop(1, 'rgba(180,220,255,0)');
          ctx.fillStyle = coronaGrad;
          ctx.beginPath();
          ctx.arc(x, y, coronaR, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // Specular highlight
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.arc(x - r * 0.25, y - r * 0.25, r * 0.15, 0, Math.PI * 2);
      ctx.fill();
      if (hit > 0) {
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          const d = r + hit * 16;
          ctx.fillStyle = `rgba(180,220,255,${hit * 0.7})`;
          ctx.beginPath();
          ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }
  }
  // Outside the switch: draw visible lightning on top of the ball.
  if (id === "thunderball" || s.thunder) {
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    for (let i = 0; i < 6; i++) {
      const a = t * 2.2 + i * (Math.PI * 2 / 6);
      const wobble = Math.sin(t * 18 + i * 4) * 0.16;

      const x0 = x + Math.cos(a) * r * 0.72;
      const y0 = y + Math.sin(a) * r * 0.72;
      const x1 = x + Math.cos(a + wobble) * r * 1.18;
      const y1 = y + Math.sin(a + wobble) * r * 1.18;
      const x2 = x + Math.cos(a - wobble * 1.4) * r * 1.62;
      const y2 = y + Math.sin(a - wobble * 1.4) * r * 1.62;
      const x3 = x + Math.cos(a + wobble * 0.5) * r * 2.15;
      const y3 = y + Math.sin(a + wobble * 0.5) * r * 2.15;

      // Colored glow, then a bright inner bolt.
      ctx.shadowColor = i % 2 === 0 ? "#58e8ff" : "#a855ff";
      ctx.shadowBlur = 12;
      ctx.strokeStyle = i % 2 === 0 ? "#38dfff" : "#a855ff";
      ctx.lineWidth = Math.max(2, r * 0.22);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x3, y3);
      ctx.stroke();

      ctx.shadowBlur = 4;
      ctx.strokeStyle = "#eafcff";
      ctx.lineWidth = Math.max(0.9, r * 0.08);
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x3, y3);
      ctx.stroke();

      // Small fork off each main bolt.
      ctx.strokeStyle = i % 2 === 0 ? "#bafaff" : "#d9b5ff";
      ctx.lineWidth = Math.max(1, r * 0.12);
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(
        x2 + Math.cos(a + 0.55) * r * 0.55,
        y2 + Math.sin(a + 0.55) * r * 0.55
      );
      ctx.stroke();
    }

    ctx.restore();
  }

  ctx.restore();
}
