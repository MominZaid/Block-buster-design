import type { Engine } from "./engine";
import type { FxState, PowerKind } from "./core";
import { W, H, SC, PADDLE_Y, SHIELD_Y, HELPER_Y, PADDLE_H, BALL_R, MAX_HEAT, MAGMA_CHARGE_TIME, MAGMA_DURATION, POWERS, RARITY, RARITY_COLOR, fmtTime, BOSS_MOCK_DURATION, MAPS, rand, rr } from "./core";
import { LEVEL_NAMES, CAMPAIGN_LEVELS } from "./levels";
import { drawPaddleSkin, drawBallSkin, drawPremiumAuraPaddle, drawPremiumAuraBall, isPremiumPaddle, isPremiumBall } from "./skins";

const PX = '"Press Start 2P", monospace';

function heart(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.85);
  ctx.bezierCurveTo(x - s * 0.75, y + s * 0.42, x - s * 0.58, y - s * 0.12, x - s * 0.16, y - s * 0.1);
  ctx.bezierCurveTo(x - s * 0.04, y - s * 0.09, x, y + s * 0.06, x, y + s * 0.16);
  ctx.bezierCurveTo(x, y + s * 0.06, x + s * 0.04, y - s * 0.09, x + s * 0.16, y - s * 0.1);
  ctx.bezierCurveTo(x + s * 0.58, y - s * 0.12, x + s * 0.75, y + s * 0.42, x, y + s * 0.85);
  ctx.closePath();
  ctx.fill();
}

function panel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = "rgba(8,12,28,0.78)";
  rr(ctx, x, y, w, h, 6);
  ctx.fill();
  ctx.strokeStyle = "rgba(62,242,255,0.22)";
  ctx.lineWidth = 1;
  rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 6);
  ctx.stroke();
  ctx.fillStyle = "rgba(62,242,255,0.7)";
  ctx.fillRect(x, y, 2, 6);
  ctx.fillRect(x, y, 6, 2);
  ctx.fillRect(x + w - 2, y + h - 6, 2, 6);
  ctx.fillRect(x + w - 6, y + h - 2, 6, 2);
}

// Map background rendering
function drawMapBackground(ctx: CanvasRenderingContext2D, e: Engine) {
  const map = MAPS[e.mapId ?? "void"];
  if (!map) return;

  // Base gradient
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, map.colors[0]);
  bg.addColorStop(1, map.colors[1]);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Map-specific particle effects
  switch (e.mapId) {
    case "void":
    case "abyss":
      // Stardust particles
      for (let i = 0; i < 30; i++) {
        const x = (e.t * 8 + i * 37) % W;
        const y = (e.t * 5 + i * 53) % H;
        const a = 0.1 + 0.3 * Math.sin(e.t * 2 + i);
        ctx.fillStyle = `rgba(200,180,255,${a})`;
        ctx.beginPath();
        ctx.arc(x, y, 1 + Math.sin(e.t + i) * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case "volcano":
      // Ember particles rising
      for (let i = 0; i < 20; i++) {
        const x = 50 + (i * 83) % (W - 100);
        const y = H - 100 - ((e.t * 15 + i * 31) % (H - 100));
        const a = 0.15 + 0.25 * Math.sin(e.t * 3 + i);
        ctx.fillStyle = `rgba(255,150,40,${a})`;
        ctx.beginPath();
        ctx.arc(x, y, 1.5 + Math.sin(e.t * 4 + i) * 0.8, 0, Math.PI * 2);
        ctx.fill();
        // Occasional spark
        if (Math.random() < 0.05) {
          ctx.fillStyle = `rgba(255,255,100,${a})`;
          ctx.fillRect(x + rand(-3,3), y + rand(-3,3), 2, 2);
        }
      }
      break;
    case "nebula":
      // Drifting gas clouds
      for (let i = 0; i < 8; i++) {
        const cx = W/2 + Math.sin(e.t * 0.3 + i) * 120;
        const cy = H/2 + Math.cos(e.t * 0.2 + i) * 80;
        const r = 60 + Math.sin(e.t * 0.5 + i) * 20;
        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        grad.addColorStop(0, `rgba(180,120,255,${0.12 + 0.08 * Math.sin(e.t + i)})`);
        grad.addColorStop(1, "rgba(180,120,255,0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case "ice":
      // Falling ice crystals
      for (let i = 0; i < 15; i++) {
        const x = (e.t * 3 + i * 73) % W;
        const y = (e.t * 10 + i * 47) % H;
        const a = 0.12 + 0.2 * Math.sin(e.t * 1.5 + i);
        ctx.fillStyle = `rgba(160,230,255,${a})`;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 2, y - 4);
        ctx.lineTo(x + 4, y);
        ctx.lineTo(x + 2, y + 2);
        ctx.closePath();
        ctx.fill();
      }
      break;
    case "crystal":
      // Geode shards
      for (let i = 0; i < 12; i++) {
        const cx = (e.t * 2 + i * 97) % W;
        const cy = (e.t * 1.5 + i * 61) % H;
        const a = 0.1 + 0.25 * Math.sin(e.t * 2.5 + i);
        ctx.fillStyle = `rgba(220,150,255,${a})`;
        ctx.beginPath();
        for (let j = 0; j < 6; j++) {
          const ang = (j / 6) * Math.PI * 2;
          const r = 3 + Math.sin(e.t * 3 + i + j) * 1.5;
          if (j === 0) ctx.moveTo(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
          else ctx.lineTo(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
        }
        ctx.closePath();
        ctx.fill();
      }
      break;
    case "factory":
      // Industrial sparks
      for (let i = 0; i < 10; i++) {
        const x = (e.t * 20 + i * 103) % W;
        const y = H - 30 - ((e.t * 8 + i * 41) % (H - 60));
        const a = 0.2 + 0.3 * Math.sin(e.t * 5 + i);
        ctx.fillStyle = `rgba(255,230,100,${a})`;
        ctx.fillRect(x, y, 1.5, 1.5);
      }
      break;
    case "organic":
      // Spores
      for (let i = 0; i < 18; i++) {
        const x = (e.t * 4 + i * 59) % W;
        const y = (e.t * 6 + i * 37) % H;
        const a = 0.08 + 0.15 * Math.sin(e.t * 1.8 + i);
        ctx.fillStyle = `rgba(120,255,100,${a})`;
        ctx.beginPath();
        ctx.arc(x, y, 1 + Math.sin(e.t * 2 + i) * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
  }
}

// ---------------------------------------------------------------------------

function drawBricks(ctx: CanvasRenderingContext2D, e: Engine) {
  for (const b of e.bricks) {
    ctx.fillStyle = b.color;
    rr(ctx, b.x, b.y, b.w, b.h, 4);
    ctx.fill();
    // Subtle border to keep bricks visible against dark map backgrounds
    ctx.strokeStyle = "rgba(0,0,0,0.35)";
    ctx.lineWidth = 1;
    rr(ctx, b.x, b.y, b.w, b.h, 4);
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.2)";
    ctx.fillRect(b.x + 2, b.y + 2, b.w - 4, 3);
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.fillRect(b.x + 2, b.y + b.h - 4, b.w - 4, 2);

    if (b.kind === "armor") {
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      for (const dx of [7, b.w - 11]) {
        ctx.beginPath();
        ctx.arc(b.x + dx, b.y + b.h / 2, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = "rgba(180,195,220,0.35)";
      ctx.lineWidth = 1;
      rr(ctx, b.x + 1.5, b.y + 1.5, b.w - 3, b.h - 3, 4);
      ctx.stroke();

      // Armor vulnerability glow: pulsing white-blue when armorGlowT > 0
      if ((b.armorGlowT ?? 0) > 0) {
        const pulse = 0.5 + 0.5 * Math.sin(e.t * 12);
        const alpha = 0.4 + 0.3 * pulse;
        ctx.strokeStyle = `rgba(150,220,255,${alpha})`;
        ctx.lineWidth = 3;
        rr(ctx, b.x - 2, b.y - 2, b.w + 4, b.h + 4, 6);
        ctx.stroke();
        ctx.strokeStyle = `rgba(255,255,255,${0.3 + 0.2 * pulse})`;
        ctx.lineWidth = 1.5;
        rr(ctx, b.x - 4, b.y - 4, b.w + 8, b.h + 8, 8);
        ctx.stroke();
      }

      // Shielder-style pulsing cyan ring (moved from shielder to armor)
      const shieldPulse = 0.45 + 0.25 * Math.sin(e.t * 4 + b.seed);
      ctx.strokeStyle = `rgba(150,220,255,${shieldPulse})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(b.x + b.w / 2, b.y + b.h / 2, b.w * 0.36, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (b.kind === "poison" || b.cursed) {
      const a = 0.45 + 0.35 * Math.sin(e.t * 6 + b.seed);
      ctx.strokeStyle = `rgba(255,46,166,${a})`;
      ctx.lineWidth = 2;
      rr(ctx, b.x + 1, b.y + 1, b.w - 2, b.h - 2, 4);
      ctx.stroke();
    }


    if (b.kind === "spitter") {
      ctx.fillStyle = "#3a1408";
      ctx.fillRect(b.x + b.w / 2 - 8, b.y + b.h - 4, 16, 4);
      ctx.fillStyle = "#ff9d2e";
      ctx.fillRect(b.x + b.w / 2 - 3, b.y + b.h - 4, 6, 4);
    }

    if (b.kind === "sniper") {
      ctx.fillStyle = "#2a0f33";
      ctx.beginPath();
      ctx.arc(b.x + b.w / 2, b.y + b.h / 2, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ff4d6d";
      ctx.beginPath();
      ctx.arc(b.x + b.w / 2, b.y + b.h / 2, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    if (b.kind === "suicide") {
      const blink = Math.sin(e.t * 14 + b.seed) > 0;
      ctx.fillStyle = blink ? "#ffd23e" : "#ff5a1f";
      ctx.beginPath();
      ctx.arc(b.x + b.w / 2, b.y + 4, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    if (b.kind === "healer") {
      ctx.fillStyle = "rgba(6,40,20,0.9)";
      ctx.fillRect(b.x + b.w / 2 - 7, b.y + b.h / 2 - 2.5, 14, 5);
      ctx.fillRect(b.x + b.w / 2 - 2.5, b.y + b.h / 2 - 7, 5, 14);
    }

    if (b.kind === "boss") {
      const enrage = 1 - b.hp / b.maxHp;
      const bid = (b as any).bossId as string | undefined;
      const bossNameMap: Record<string,string> = { titan:"B O S S", viper:"V I P E R", matriarch:"M A T R I", colossus:"C O L O S", eclipse:"E C L I P" };
      const bossColor = bid==="viper"? "#c44dff" : bid==="matriarch"? "#58ff9b" : bid==="colossus"? "#ff9d2e" : bid==="eclipse"? "#3ef2ff" : "#ff3d3d";
      // outer glow
      ctx.shadowColor = enrage > 0.6 ? "#ff2ea6" : bossColor;
      ctx.shadowBlur = 12 + enrage * 18;
      rr(ctx, b.x, b.y, b.w, b.h, 8);
      ctx.fill();
      ctx.shadowBlur = 0;
      // inner highlight
      ctx.fillStyle = "rgba(255,255,255,0.18)";
      ctx.fillRect(b.x + 4, b.y + 4, b.w - 8, 6);
      // border pulse
      ctx.strokeStyle = `rgba(255,220,80,${0.55 + 0.35 * Math.sin(e.t * 6)})`;
      ctx.lineWidth = 2;
      rr(ctx, b.x + 2, b.y + 2, b.w - 4, b.h - 4, 6);
      ctx.stroke();
      // boss face
      ctx.font = `9px ${PX}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "rgba(255,255,255,0.95)";
      const label = b.hp <= 42 ? "R A G E" : (bid ? (bossNameMap[bid] ?? "B O S S") : "B O S S");
      ctx.fillText(label, b.x + b.w / 2, b.y + b.h / 2 - 4);
      ctx.font = `6px ${PX}`;
      ctx.fillStyle = "rgba(255,220,220,0.9)";
      ctx.fillText(`${Math.max(0, Math.ceil(b.hp))} HP`, b.x + b.w / 2, b.y + b.h / 2 + 10);
      // eyes
      const eyeY = b.y + 18;
      const eyePulse = Math.sin(e.t * 8) > 0;
      ctx.fillStyle = eyePulse ? "#ffd23e" : "#ff3d3d";
      for (const off of [-26, 26]) {
        ctx.beginPath();
        ctx.arc(b.x + b.w / 2 + off, eyeY, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.arc(b.x + b.w / 2 + off - 1, eyeY - 1, 1.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = eyePulse ? "#ffd23e" : "#ff3d3d";
      }
      // hp bar
      const bw = Math.max(0, b.w - 40);
      const ratio = Math.max(0, b.hp / b.maxHp);
      if (bw > 0) {
        ctx.fillStyle = "rgba(10,4,10,0.9)";
        rr(ctx, b.x + 20, b.y - 16, bw, 9, 4);
        ctx.fill();
        ctx.fillStyle = bid==="eclipse"? "#3ef2ff" : ratio > 0.5 ? bossColor : ratio > 0.25 ? "#ff7a1f" : "#ff2ea6";
        rr(ctx, b.x + 20, b.y - 16, Math.max(4, bw * ratio), 9, 4);
        ctx.fill();
      }
      ctx.fill();
      // segments
      ctx.strokeStyle = "rgba(0,0,0,0.5)";
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        const sx = b.x + 20 + (bw / 4) * i;
        ctx.beginPath();
        ctx.moveTo(sx, b.y - 16);
        ctx.lineTo(sx, b.y - 7);
        ctx.stroke();
      }
      // TELEGRAPH / VULNERABLE state banners
      if (e.bossVulnerable > 0) {
        ctx.strokeStyle = `rgba(255,210,62,${0.6 + 0.4 * Math.sin(e.t * 14)})`;
        ctx.lineWidth = 3;
        rr(ctx, b.x - 5, b.y - 5, b.w + 10, b.h + 10, 10);
        ctx.stroke();
        ctx.font = `8px ${PX}`;
        ctx.textAlign = "center";
        ctx.fillStyle = "#ffd23e";
        ctx.fillText("VULNERABLE — 2x DMG", b.x + b.w / 2, b.y + b.h + 16);
      } else if (e.bossTelegraph) {
        const bl = Math.sin(e.t * 20) > 0;
        ctx.strokeStyle = bl ? "#ff3d3d" : "rgba(255,61,61,0.3)";
        ctx.lineWidth = 3;
        rr(ctx, b.x - 5, b.y - 5, b.w + 10, b.h + 10, 10);
        ctx.stroke();
        ctx.font = `8px ${PX}`;
        ctx.textAlign = "center";
        ctx.fillStyle = bl ? "#ff5a5a" : "#7a2030";
        ctx.fillText(`! ${e.bossTelegraph.toUpperCase()} !`, b.x + b.w / 2, b.y + b.h + 16);
      }
      // phase pips
      ctx.font = `6px ${PX}`;
      ctx.textAlign = "center";
      ctx.fillStyle = "#ffb0b0";
      ctx.fillText(`PHASE ${e.bossPhase}${e.bossPhase === 3 ? " — ENRAGE" : ""}`, b.x + b.w / 2, b.y - 22);
      // crack overlay when damaged
      if (enrage > 0.3) {
        ctx.strokeStyle = `rgba(0,0,0,${0.15 + enrage * 0.25})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(b.x + b.w * 0.3, b.y + 6);
        ctx.lineTo(b.x + b.w * 0.45, b.y + b.h - 8);
        ctx.moveTo(b.x + b.w * 0.58, b.y + 8);
        ctx.lineTo(b.x + b.w * 0.7, b.y + b.h - 6);
        ctx.stroke();
      }
    }

    if (b.maxHp > 1 && !b.armor && b.kind !== "boss") {
      const pips = Math.min(6, b.maxHp);
      for (let i = 0; i < pips; i++) {
        ctx.fillStyle = i < b.hp ? "rgba(255,255,255,0.85)" : "rgba(0,0,0,0.45)";
        ctx.fillRect(b.x + 5 + i * 8, b.y + b.h - 8, 5, 3);
      }
    }

    if (b.flash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${Math.min(0.85, b.flash * 6)})`;
      rr(ctx, b.x, b.y, b.w, b.h, 4);
      ctx.fill();
    }
  }

  // sniper aim line
  if (e.sniperAim) {
    const a = e.sniperAim;
    ctx.strokeStyle = `rgba(255,60,80,${0.35 + 0.25 * Math.sin(e.t * 16)})`;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 7]);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(a.tx, a.ty);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(a.tx, a.ty, 9, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawPowerups(ctx: CanvasRenderingContext2D, e: Engine) {
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const p of e.powerups) {
    const meta = POWERS[p.kind];
    const pulse = 1 + 0.08 * Math.sin(e.t * 6 + p.sway);
    const w = 30 * pulse;
    const h = 22 * pulse;
    ctx.fillStyle = meta.good ? `${meta.color}29` : "rgba(26,8,36,0.92)";
    rr(ctx, p.x - w / 2, p.y - h / 2, w, h, 6);
    ctx.fill();
    ctx.strokeStyle = meta.color;
    ctx.lineWidth = 2;
    rr(ctx, p.x - w / 2, p.y - h / 2, w, h, 6);
    ctx.stroke();
    if (!meta.good) {
      ctx.strokeStyle = `rgba(255,46,166,${0.3 + 0.3 * Math.abs(Math.sin(e.t * 8))})`;
      ctx.lineWidth = 1;
      rr(ctx, p.x - w / 2 - 3, p.y - h / 2 - 3, w + 6, h + 6, 8);
      ctx.stroke();
    }
    // special icon for burst
    if (p.kind === "burst") {
      ctx.strokeStyle = meta.color;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.stroke();
    }
    // rarity ring (common/rare/epic)
    const rar = RARITY[p.kind];
    if (meta.good && rar && rar !== "common") {
      ctx.strokeStyle = RARITY_COLOR[rar];
      ctx.lineWidth = rar === "epic" ? 2 : 1;
      ctx.globalAlpha = 0.55 + 0.35 * Math.sin(e.t * (rar === "epic" ? 9 : 5) + p.sway);
      rr(ctx, p.x - w / 2 - 4, p.y - h / 2 - 4, w + 8, h + 8, 8);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.font = `8px ${PX}`;
    ctx.fillStyle = meta.color;
    ctx.fillText(meta.tag, p.x, p.y + 1);
  }
}

function drawBalls(ctx: CanvasRenderingContext2D, e: Engine) {
  const alpha = e.fx.invisible > 0 ? 0.16 : 1;
  const r = e.fx.ballshrink > 0 ? BALL_R * 0.62 : BALL_R;
  for (const ball of e.balls) {
    ctx.globalAlpha = alpha;
    const len = ball.trail.length;
    for (let i = 0; i < len; i++) {
      const p = ball.trail[i];
      const f = (i + 1) / len;
      ctx.fillStyle = e.fireball ? `rgba(255,122,31,${f * 0.48 * alpha})` : `rgba(62,242,255,${f * 0.28 * alpha})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * f, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Premium ambient aura for balls (drawn before ball skin)
    if (isPremiumBall(e.ballSkinId)) {
      drawPremiumAuraBall(ctx, ball.x, ball.y, r, e.t);
    }
    drawBallSkin(ctx, e.ballSkinId, ball.x, ball.y, r, {
      t: e.t,
      side: "P",
      fire: e.fireball,
      hit: (e.ballSkinId === "thunderball" || e.fx.thunder > 0)
        ? e.thunderHitFlash
        : 0,
      thunder: e.fx.thunder > 0,
    });
  }
}


function drawHelper(ctx: CanvasRenderingContext2D, e: Engine) {
  if (!e.helper.active) return;
  const h = e.helper;
  const x = h.x - h.w / 2;
  const grad = ctx.createLinearGradient(0, HELPER_Y, 0, HELPER_Y + PADDLE_H);
  grad.addColorStop(0, "rgba(230,255,230,0.95)");
  grad.addColorStop(0.4, "rgba(124,255,77,0.85)");
  grad.addColorStop(1, "rgba(30,90,20,0.85)");
  ctx.fillStyle = grad;
  rr(ctx, x, HELPER_Y, h.w, PADDLE_H, 8);
  ctx.fill();
  ctx.strokeStyle = "rgba(160,255,120,0.9)";
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 5]);
  ctx.lineDashOffset = -e.t * 22;
  rr(ctx, x, HELPER_Y, h.w, PADDLE_H, 8);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineDashOffset = 0;
  // remaining-time bar
  const ratio = Math.max(0, Math.min(1, h.life / 12));
  ctx.fillStyle = "rgba(6,12,26,0.85)";
  rr(ctx, x, HELPER_Y - 9, h.w, 5, 2);
  ctx.fill();
  ctx.fillStyle = ratio < 0.3 ? "#ff3d5a" : "#7cff4d";
  rr(ctx, x, HELPER_Y - 9, Math.max(2, h.w * ratio), 5, 2);
  ctx.fill();
  ctx.font = `6px ${PX}`;
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(160,255,120,0.9)";
  ctx.fillText("HELPER", h.x, HELPER_Y - 14);
}

// Trajectory Preview — shows predicted ball path after next bounce (red dashed line)
function drawTrajectoryPreview(ctx: CanvasRenderingContext2D, e: Engine) {
  if (e.fx.trajectory <= 0) return;
  const balls = e.balls.filter(b => !b.dead && !b.stuck);
  if (balls.length === 0) return;

  ctx.save();
  ctx.strokeStyle = "rgba(255, 64, 64, 0.8)";
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.lineDashOffset = -e.t * 40;

  for (const ball of balls) {
    let x = ball.x;
    let y = ball.y;
    let vx = ball.vx;
    let vy = ball.vy;
    const dt = 1/60;

    ctx.beginPath();
    ctx.moveTo(x, y);

    let steps = 0;
    while (steps < 300) {
      // Simulate physics step
      x += vx * dt * 1; // use worldScale=1
      y += vy * dt * (e.fx.freeze > 0 ? 0.08 : 1); // use ballScale

      // Wall collisions
      if (x <= BALL_R) { x = BALL_R; vx = Math.abs(vx); }
      else if (x >= W - BALL_R) { x = W - BALL_R; vx = -Math.abs(vx); }
      if (y <= BALL_R) { y = BALL_R; vy = Math.abs(vy); }

      // Paddle collision - stop after first paddle bounce
      const paddleLeft = e.paddle.x - e.paddle.w / 2;
      const paddleRight = e.paddle.x + e.paddle.w / 2;
      if (y >= PADDLE_Y - BALL_R - 1 && y < PADDLE_Y + PADDLE_H + BALL_R) {
        if (x >= paddleLeft && x <= paddleRight) {
          break; // stop after first paddle bounce preview
        }
      }

      ctx.lineTo(x, y);
      // update velocity for next iteration
      vx = vx; vy = vy;

      // Stop after simulating enough distance
      if (steps++ > 300) break;
    }

    ctx.stroke();
  }

  ctx.setLineDash([]);
  ctx.restore();
}

function drawBossGuards(ctx: CanvasRenderingContext2D, e: Engine) {
  if (!e.bossGuards || e.bossGuards.length === 0) return;
  for (const g of e.bossGuards) {
    if (g.dead) continue;

    const x = g.x - g.w / 2;
    const ratio = Math.max(0, Math.min(1, g.life / (15 + (e.bossPhase - 1) * 3)));

    // Helper paddle visual
    const grad = ctx.createLinearGradient(0, g.y, 0, g.y + PADDLE_H);
    grad.addColorStop(0, "rgba(0,255,255,0.3)");
    grad.addColorStop(0.5, "rgba(0,200,200,0.2)");
    grad.addColorStop(1, "rgba(0,100,100,0.2)");
    ctx.fillStyle = grad;
    rr(ctx, x, g.y, g.w, PADDLE_H, 8);
    ctx.fill();
    ctx.strokeStyle = "rgba(0,255,255,0.5)";
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 5]);
    ctx.lineDashOffset = -e.t * 22;
    rr(ctx, x, g.y, g.w, PADDLE_H, 8);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;

    // remaining-time bar
    ctx.fillStyle = "rgba(6,12,26,0.85)";
    rr(ctx, x, g.y - 9, g.w, 5, 2);
    ctx.fill();
    ctx.fillStyle = ratio < 0.3 ? "#ff3d5a" : "#00ffff";
    rr(ctx, x, g.y - 9, Math.max(2, g.w * ratio), 5, 2);
    ctx.fill();
    ctx.font = `6px ${PX}`;
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(0,255,255,0.8)";
    ctx.fillText("VEXRIFT HELPER", g.x, g.y - 14);
  }
}

function drawBlackHole(ctx: CanvasRenderingContext2D, e: Engine) {
  if (!e.blackHole.active) return;
  const bh = e.blackHole;
  // Decouple visual size from the much larger gameplay pull radius.
  const r = Math.max(9, Math.min(42, bh.r * 0.28));
  const coreR = r * 0.72;
  const diskX = r * 3.1;
  const diskY = r * 0.68;

  ctx.save();
  ctx.translate(bh.x, bh.y);
  ctx.rotate(-0.06 + Math.sin(bh.t * 0.5) * 0.02);

  // Restrained halo behind the disk.
  ctx.save();
  ctx.scale(1, 0.48);
  const halo = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, diskX);
  halo.addColorStop(0, "rgba(110,65,220,0.20)");
  halo.addColorStop(0.45, "rgba(110,65,220,0.12)");
  halo.addColorStop(1, "rgba(50,20,100,0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, diskX, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Thin luminous accretion disk. Draw its far half behind the event horizon
  // and its near half in front, instead of filling a partial ellipse.
  const disk = ctx.createLinearGradient(-diskX, 0, diskX, 0);
  disk.addColorStop(0, "rgba(80,50,180,0)");
  disk.addColorStop(0.18, "rgba(120,105,255,0.75)");
  disk.addColorStop(0.36, "rgba(150,220,255,0.95)");
  disk.addColorStop(0.47, "rgba(255,245,220,1)");
  disk.addColorStop(0.53, "rgba(255,190,100,1)");
  disk.addColorStop(0.68, "rgba(255,120,45,0.9)");
  disk.addColorStop(0.84, "rgba(160,100,255,0.7)");
  disk.addColorStop(1, "rgba(80,50,180,0)");

  const strokeDiskHalf = (start: number, end: number) => {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 0, diskX, diskY, 0, start, end);
    ctx.strokeStyle = disk;
    ctx.lineCap = "round";
    // Soft glow, then a narrower, brighter disk.
    ctx.shadowColor = "#a987ff";
    ctx.shadowBlur = r * 0.5;
    ctx.lineWidth = r * 0.48;
    ctx.stroke();
    ctx.shadowColor = "#ffe4b0";
    ctx.shadowBlur = r * 0.12;
    ctx.lineWidth = r * 0.16;
    ctx.stroke();
    ctx.restore();
  };

  // Upper/back half (canvas y increases downward).
  strokeDiskHalf(Math.PI, Math.PI * 2);

  // Opaque event horizon keeps the center black and hides the disk behind it.
  const core = ctx.createRadialGradient(
    -coreR * 0.18, -coreR * 0.2, coreR * 0.05,
    0, 0, coreR
  );
  core.addColorStop(0, "#000000");
  core.addColorStop(0.82, "#020106");
  core.addColorStop(1, "#10051b");
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, coreR, 0, Math.PI * 2);
  ctx.fill();

  // Fine photon ring around the event horizon.
  ctx.strokeStyle = "rgba(255,225,190,0.9)";
  ctx.lineWidth = Math.max(1, r * 0.045);
  ctx.shadowColor = "#ffad62";
  ctx.shadowBlur = r * 0.22;
  ctx.beginPath();
  ctx.arc(0, 0, coreR * 1.08, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Lower/front half of the disk.
  strokeDiskHalf(0, Math.PI);

  ctx.restore();
}

function drawPaddle(ctx: CanvasRenderingContext2D, e: Engine) {
  const py = e.py(); // effective paddle Y with user adjustment
  const mult = 1 + e.chain * 0.1;
  for (const seg of e.getSegs()) {
    const px = seg.x - seg.w / 2;
    // Premium ambient aura (drawn first, behind paddle)
    if (isPremiumPaddle(e.paddleSkinId)) {
      drawPremiumAuraPaddle(ctx, px, py, seg.w, PADDLE_H, e.t);
    }
    drawPaddleSkin(ctx, e.paddleSkinId, px, py, seg.w, PADDLE_H, {
      t: e.t,
      hit: e.paddleFlash,
      combo: e.chain,
      mult,
      side: "P",
      vx: e.paddle.vx,
    });
    // magnet rings stay as a functional cue
    if (e.fx.magnet > 0) {
      ctx.strokeStyle = `rgba(255,210,62,${0.3 + 0.2 * Math.sin(e.t * 6)})`;
      ctx.lineWidth = 1.5;
      for (const r of [18, 30]) {
        ctx.beginPath();
        ctx.arc(seg.x, py + 4, r, Math.PI, Math.PI * 2);
        ctx.stroke();
      }
    }
    // Poison curse: green dots on the paddle + pulsing cyan poison marks
    if (e.fx.poison > 0) {
      const pulse = 0.5 + 0.5 * Math.sin(e.t * 5);
      ctx.fillStyle = "rgba(77,255,124," + (0.55 + 0.35 * pulse) + ")";
      for (let i = 0; i < 5; i++) {
        const dx = seg.x - seg.w / 2 + 7 + (seg.w - 14) * i / 4;
        ctx.beginPath();
        ctx.arc(dx, py + 2, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      // Pulsing cyan marks: small ticks that flicker across the paddle top
      ctx.strokeStyle = "rgba(62,242,255," + (0.25 + 0.5 * pulse) + ")";
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 4; i++) {
        const dx = seg.x - seg.w / 2 + 5 + (seg.w - 10) * i / 3;
        const hgt = 3 + pulse * 3;
        ctx.beginPath();
        ctx.moveTo(dx, py - hgt);
        ctx.lineTo(dx, py - 1);
        ctx.stroke();
      }
      // Blinking cyan glow dot at paddle center
      if (pulse > 0.7) {
        ctx.fillStyle = "rgba(62,242,255,0.85)";
        ctx.beginPath();
        ctx.arc(seg.x, py - 4, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}


function drawHeatBar(ctx: CanvasRenderingContext2D, e: Engine) {
  const bw = 132;
  const bh = 8;
  const x = Math.min(Math.max(e.paddle.x - bw / 2, 8), W - bw - 8);
  const y = e.py() + PADDLE_H + 4;
  ctx.font = `7px ${PX}`;
  ctx.textBaseline = "alphabetic";
  const left = e.paddle.x < W / 2;
  ctx.textAlign = left ? "left" : "right";
  const secsLeft = e.fireball
    ? Math.max(0, Math.ceil(e.fireT))
    : Math.max(0, Math.ceil(MAGMA_CHARGE_TIME - e.magmaChargeT));
  ctx.fillStyle = e.fireball ? "#ff6a1f" : e.heat >= 4 ? "#ff9d2e" : "rgba(127,147,200,0.75)";
  ctx.fillText(
    e.fireball ? `MAGMA! ${secsLeft}s` : `MAGMA ${secsLeft}s`,
    left ? x + bw + 10 : x - 10,
    y + bh - 1
  );
  ctx.fillStyle = "rgba(10,14,32,0.9)";
  rr(ctx, x - 3, y - 3, bw + 6, bh + 6, 4);
  ctx.fill();
  const seg = bw / MAX_HEAT;
  for (let i = 0; i < MAX_HEAT; i++) {
    const on = e.fireball ? i < (e.fireT / MAGMA_DURATION) * MAX_HEAT : i < e.heat;
    if (on) {
      const flick = e.fireball ? 0.75 + 0.25 * Math.sin(e.t * 20 + i) : 1;
      ctx.fillStyle =
        i < 2 ? `rgba(255,210,62,${flick})` : i < 4 ? `rgba(255,157,46,${flick})` : `rgba(255,90,31,${flick})`;
    } else {
      ctx.fillStyle = "rgba(255,157,46,0.12)";
    }
    ctx.fillRect(x + i * seg + 1, y, seg - 2, bh);
  }
}

function drawHud(ctx: CanvasRenderingContext2D, e: Engine) {
  // score panel
  panel(ctx, 12, 12, 216, 66);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font = `7px ${PX}`;
  ctx.fillStyle = "rgba(127,147,200,0.9)";
  ctx.fillText("SCORE", 26, 30);
  ctx.font = `15px ${PX}`;
  ctx.fillStyle = "#ffffff";
  ctx.fillText(String(Math.floor(e.score)), 26, 52);
  const mult = Math.min(1 + e.chain * 0.1, 5);
  ctx.font = `9px ${PX}`;
  ctx.fillStyle = mult > 1 ? (mult >= 3 ? "#ffd23e" : "#ffb02e") : "rgba(127,147,200,0.55)";
  const label = mult >= 3 ? `COMBO x${mult.toFixed(1)} !!` : `COMBO x${mult.toFixed(1)}`;
  ctx.fillText(label, 26, 70);

  // right panel
  // right panel — width & inner spacing scale with SC (=1 on desktop)
  const pw = Math.round(242 * SC);
  const px = W - pw;
  const ph = e.mode === "survival" ? 100 : 66;
  panel(ctx, px, 12, pw, ph);
  const heartSpace = Math.round(19 * SC), heartSize = Math.round(8 * SC);
  for (let i = 0; i < 10; i++) {
    heart(ctx, px + Math.round(12 * SC) + i * heartSpace, 24, heartSize, i < e.lives ? "#ff3d5a" : "rgba(255,61,90,0.14)");
  }
  ctx.font = `8px ${PX}`;
  ctx.textAlign = "left";
  ctx.fillStyle = "#c9d4ff";
  if (e.mode === "campaign") {
    ctx.fillText(`LV ${e.level}/${CAMPAIGN_LEVELS}  ${LEVEL_NAMES[e.level - 1] ?? ""}`, px + Math.round(16 * SC), 64);
  } else {
    const left = Math.max(0, Math.ceil(60 - e.phaseT));
    ctx.fillText(`PHASE ${e.phase}  ${left}s`, px + Math.round(16 * SC), 58);
    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(127,147,200,0.9)";
    ctx.fillText(`T+${fmtTime(e.timeSurvived)}`, px + pw - Math.round(38 * SC), 58);
    ctx.textAlign = "left";
    const tc = e.phase === 1 ? "#58ff9b" : e.phase === 2 ? "#ffd23e" : e.phase === 3 ? "#ff7a1f" : "#ff3d5a";
    ctx.fillStyle = "rgba(10,14,32,0.95)";
    const barInner = Math.round(188 * SC);
    rr(ctx, px + Math.round(16 * SC), 66, barInner, 7, 3);
    ctx.fill();
    ctx.fillStyle = tc;
    const frac = Math.min(1, e.phaseT / 60);
    rr(ctx, px + Math.round(16 * SC), 66, Math.max(4, barInner * frac), 7, 3);
    ctx.fill();
  }
}

function drawChips(ctx: CanvasRenderingContext2D, e: Engine) {
  // Separate helpful effects from harmful effects (curses)
  const helpfulChips: { label: string; color: string }[] = [];
  const curseChips: { label: string; color: string }[] = [];

  // Import FxState type for proper typing
  type FxKey = keyof FxState;

  // All FxState effects - let POWERS metadata classify them
  const allEffects: { key: FxKey; fallbackName: string; color: string }[] = [
    { key: "wide", fallbackName: "WIDE", color: "#3ef2ff" },
    { key: "slow", fallbackName: "SLOW", color: "#58ff9b" },
    { key: "magnet", fallbackName: "MAGNET", color: "#ffd23e" },
    { key: "freeze", fallbackName: "FREEZE", color: "#b96bff" },
    { key: "trajectory", fallbackName: "TRAJECTORY", color: "#ff2ea6" },
    { key: "fast", fallbackName: "FAST", color: "#ff7a2e" },
    { key: "shrink", fallbackName: "SHRINK", color: "#ff4d4d" },
    { key: "poison", fallbackName: "POISON", color: "#4dff7c" },
    { key: "gravity", fallbackName: "GRAVITY", color: "#ffa02e" },
    { key: "invisible", fallbackName: "INVISIBLE", color: "#9aa7ff" },
    { key: "thunder", fallbackName: "THUNDER", color: "#ffe95c" },
    { key: "blind", fallbackName: "BLIND", color: "#8a93a8" },
    { key: "invert", fallbackName: "INVERT", color: "#ff8833" },
    { key: "frag", fallbackName: "FRAG", color: "#c46bff" },
    { key: "grease", fallbackName: "GREASE", color: "#ffd23e" },
    { key: "stun", fallbackName: "STUN", color: "#ffe95c" },
    { key: "teleport", fallbackName: "TELEPORT", color: "#ff2ea6" },
    { key: "tiny", fallbackName: "TINY", color: "#ff9d2e" },
    { key: "twopaddle", fallbackName: "SPLIT", color: "#ff4d6d" },
    { key: "heavy", fallbackName: "HEAVY", color: "#8a93a8" },
    { key: "ballshrink", fallbackName: "SB2", color: "#7ef0ff" },
    { key: "jinx", fallbackName: "JX", color: "#ff2ea6" },
    { key: "doomspreader", fallbackName: "DS", color: "#8a2035" },
    { key: "echo", fallbackName: "EC", color: "#c44dff" },
    { key: "echohex", fallbackName: "EH", color: "#c44dff" },
    { key: "shifter", fallbackName: "SF", color: "#ff2ea6" },
    { key: "helper", fallbackName: "HELPER", color: "#7cff4d" },
    { key: "tilt", fallbackName: "TILT", color: "#7ef0ff" },
  ];

  // Helper to add chip with POWERS metadata for good/bad classification
  const addChip = (fxKey: FxKey, fallbackName: string, color: string) => {
    const secs = e.fx[fxKey];
    if (secs <= 0) return;
    const meta = POWERS[fxKey as PowerKind];
    const label = meta?.name ?? fallbackName;
    // Use meta.good to distinguish helpful vs harmful effects
    if (meta && meta.good) {
      helpfulChips.push({ label: `${label} ${Math.ceil(secs)}`, color });
    } else if (meta && !meta.good) {
      curseChips.push({ label: `${label} ${Math.ceil(secs)}`, color });
    } else {
      // No metadata - classify by name pattern (fallback)
      if (label.includes("CURSE") || label.includes("PRANK") || label.includes("GREASE") ||
          label.includes("POISON") || label.includes("SHRINK") || label.includes("STUN") ||
          label.includes("TINY") || label.includes("SPLIT") || label.includes("HEAVY") ||
          label.includes("MINI") || label.includes("FRAG") || label.includes("TELEPORT") ||
          label.includes("BLIND") || label.includes("INVERT") || label.includes("CHAOS") ||
          label.includes("GRAVITY") || label.includes("FAST") || label.includes("INVISIBLE")) {
        curseChips.push({ label: `${label} ${Math.ceil(secs)}`, color });
      } else {
        helpfulChips.push({ label: `${label} ${Math.ceil(secs)}`, color });
      }
    }
  };

  // Classify all effects using POWERS metadata
  for (const effect of allEffects) {
    addChip(effect.key, effect.fallbackName, effect.color);
  }

  // Quest progress and tagged bricks are neutral indicators
  if (e.mode === "daily" || e.mode === "weekly") {
    const total = e.challenge?.quests.length ?? 0;
    if (total > 0) helpfulChips.push({ label: `QUESTS ${e.questsDone.length}/${total}`, color: "#ffcf4d" });
  }
  if (e.marks.length > 0) helpfulChips.push({ label: `TAGGED ${e.marks.length}`, color: "#ffd23e" });

  // Helper function to draw chips at a position
  const drawChipStack = (chips: { label: string; color: string }[], xPos: number, yBase: number) => {
    if (chips.length === 0) return;
    const chipH = 16;
    const gap = 6;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.font = `7px ${PX}`;
    for (let i = 0; i < chips.length; i++) {
      const c = chips[i];
      const w = chips[i].label.length * 7 + 14;
      const chipY = yBase + i * (chipH + gap);
      ctx.fillStyle = "rgba(8,12,28,0.85)";
      rr(ctx, xPos, chipY, w, chipH, 4);
      ctx.fill();
      ctx.strokeStyle = c.color;
      ctx.lineWidth = 1;
      rr(ctx, xPos + 0.5, chipY + 0.5, w - 1, chipH - 1, 4);
      ctx.stroke();
      ctx.fillStyle = c.color;
      ctx.fillText(c.label, xPos + 6, chipY + chipH / 2);
    }
  };

  // Calculate max chip width for positioning
  const maxChipWidth = (chips: { label: string; color: string }[]) =>
    chips.length > 0 ? Math.max(...chips.map(c => c.label.length * 7 + 14)) : 0;

  // Position: Both helpful and curse chips at right side, vertically centered for both layouts
  const maxW = Math.max(
    helpfulChips.length > 0 ? maxChipWidth(helpfulChips) : 0,
    curseChips.length > 0 ? maxChipWidth(curseChips) : 0
  );
  const xPos = W - 14 - maxW;

  // Stack all chips: helpful on top, curses below
  const allChips = [...helpfulChips, ...curseChips];
  const chipH = 16;
  const gap = 6;
  const totalHeight = allChips.length * (chipH + gap) - gap;
  // Center vertically within canvas bounds
  const startY = Math.max(chipH, Math.min(H - chipH - totalHeight, H / 2 - totalHeight / 2));

  if (allChips.length > 0) {
    drawChipStack(allChips, xPos, startY);
  }

  // Skill charge display removed - handled by DOM buttons in App.tsx (authoritative interactive controls)
}

function drawToast(ctx: CanvasRenderingContext2D, e: Engine) {
  if (!e.toast) return;
  const t = e.toast.t;
  const pop = t > 0.85 ? 1 + (t - 0.85) * 1.6 : 1;
  const alpha = t < 0.3 ? t / 0.3 : 1;

  // Position based on layout preference and message type
  // Helpful messages go to center
  // Negative curse messages go to center-right (right side of center)
  const isCurseMessage = (): boolean => {
    const text = (e.toast?.text ?? "").toUpperCase();
    // Curse-related keywords
    if (text.includes("CURSE:") || text.includes("GREASED") || text.includes("POISON") ||
        text.includes("TELEPORT") || text.includes("BLIND") || text.includes("INVERTED") ||
        text.includes("SHRINK") || text.includes("SHIELD DOWN") || text.includes("STUNNED") ||
        text.includes("SLIDE") || text.includes("PRANK BALL CURSE") || text.includes("PADDLE GREASED") ||
        text.includes("FAKE BALL") || text.includes("BALL LOST") || text.includes("DAMAGE")) return true;
    return false;
  };

  // Position: helpful at center, curse at center-right
  // Desktop: curse at 80% from left (right of center), helpful at center
  // Mobile: curse at 75% from left, helpful at center
  const rawXPos = e.layout === "desktop"
    ? (isCurseMessage() ? W * 0.77 : W / 2)  // Desktop: curse at 77% from left, helpful at center
    : (isCurseMessage() ? W * 0.75 : W / 2);  // Mobile: curse at 75% from left, helpful at center
  // Lower toast to 200px from top so it doesn't appear in the middle of bricks formation on mobile
  const yPos = e.layout === "mobile" ? 200 : 168;

  // Measure text width to clamp within canvas
  ctx.save();
  ctx.font = `11px ${PX}`;
  ctx.textAlign = "center";
  const textWidth = ctx.measureText(e.toast.text).width * pop; // account for scale
  const halfWidth = textWidth / 2;
  // Clamp so text stays within canvas with 8px padding
  const clampedXPos = Math.max(halfWidth + 8, Math.min(W - halfWidth - 8, rawXPos));

  ctx.translate(clampedXPos, yPos);
  ctx.scale(pop, pop);
  ctx.globalAlpha = alpha;
  ctx.font = `11px ${PX}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = e.toast.color;
  ctx.shadowBlur = 14;
  ctx.fillStyle = e.toast.color;
  ctx.fillText(e.toast.text, 0, 0);
  ctx.restore();
}

function drawBanner(ctx: CanvasRenderingContext2D, e: Engine) {
  if (!e.banner) return;
  const b = e.banner;
  const fadeIn = Math.min(1, (2.4 - b.t) / 0.3);
  const fadeOut = Math.min(1, b.t / 0.5);
  const a = Math.min(fadeIn, fadeOut);
  ctx.globalAlpha = a;
  ctx.fillStyle = "rgba(4,6,15,0.62)";
  ctx.fillRect(0, H / 2 - 58, W, 104);
  ctx.fillStyle = "rgba(62,242,255,0.5)";
  ctx.fillRect(0, H / 2 - 58, W, 2);
  ctx.fillRect(0, H / 2 + 44, W, 2);
  ctx.font = `26px ${PX}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "#ff7a1f";
  ctx.shadowBlur = 22;
  ctx.fillStyle = "#ffd23e";
  ctx.fillText(b.title, W / 2, H / 2 - 16);
  ctx.shadowBlur = 0;
  ctx.font = `10px ${PX}`;
  ctx.fillStyle = "#ffb02e";
  ctx.fillText(b.sub, W / 2, H / 2 + 20);
  ctx.globalAlpha = 1;
}

function drawBlind(ctx: CanvasRenderingContext2D, e: Engine) {
  ctx.fillStyle = "rgba(0,0,3,0.97)";
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  for (const b of e.balls) {
    ctx.moveTo(b.x + 55, b.y);
    ctx.arc(b.x, b.y, 55, 0, Math.PI * 2);
  }
  ctx.fill("evenodd");
}

// ---------------------------------------------------------------------------

export function draw(e: Engine) {
  const ctx = e.ctx;

  // Apply world shake and tilt BEFORE drawing background/grid so everything tilts together
  ctx.save();
  let sh = e.shake;
  const mult = Math.min(1 + e.chain * 0.1, 5);
  if (mult >= 3 && e.screen === "playing" && !e.paused) sh = Math.max(sh, 1.2);
  if (sh > 0) ctx.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);
  // World tilt effect (e.g., when prism laser hits paddle) - decays over time after impact
  if (e.fx.tilt > 0) {
    const duration = 0.75;
    const age = duration - e.fx.tilt;
    const tiltAngle = (e.tiltDirection ?? 1) * 0.14 * Math.exp(-5 * age) * Math.cos(20 * age);
    ctx.translate(W/2, H/2);
    ctx.rotate(tiltAngle);
    ctx.translate(-W/2, -H/2);
    // Fill padding around corners so empty space doesn't show during rotation
    ctx.fillStyle = "#04060f";
    ctx.fillRect(-80, -80, W + 160, H + 160);
  }

  // Map-specific backgrounds
  drawMapBackground(ctx, e);

  // Base background
  ctx.fillStyle = "#04060f";
  ctx.fillRect(0, 0, W, H);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "rgba(22,30,66,0.5)");
  g.addColorStop(0.5, "rgba(6,9,22,0)");
  g.addColorStop(1, "rgba(255,61,90,0.07)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  for (const s of e.stars) {
    const a = 0.22 + 0.4 * Math.abs(Math.sin(e.t * 0.6 + s.ph));
    ctx.fillStyle = `rgba(180,200,255,${a})`;
    ctx.fillRect(s.x, s.y, s.s, s.s);
  }

  ctx.strokeStyle = "rgba(62,242,255,0.045)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 60; x < W; x += 60) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
  }
  for (let y = 60; y < H; y += 60) {
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();

  // danger floor line
  const fg = ctx.createLinearGradient(0, H - 18, 0, H);
  fg.addColorStop(0, "rgba(255,61,90,0)");
  fg.addColorStop(1, "rgba(255,61,90,0.22)");
  ctx.fillStyle = fg;
  ctx.fillRect(0, H - 18, W, 18);

  const heatA = e.fireball ? 1 : Math.max(0, e.heat - 3) / 4;
  if (heatA > 0 && e.screen === "playing") {
    const a = (0.16 + 0.1 * Math.sin(e.t * 10)) * heatA;
    ctx.strokeStyle = `rgba(255,90,31,${a})`;
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, W - 10, H - 10);
  }

  // toxic clouds
    for (const c of e.clouds) {
      const cg = ctx.createRadialGradient(c.x, c.y, 8, c.x, c.y, c.r);
      cg.addColorStop(0, "rgba(141,255,77,0.22)");
      cg.addColorStop(1, "rgba(141,255,77,0)");
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(141,255,77,0.3)";
      for (let i = 0; i < 6; i++) {
        const a = e.t * 1.4 + (i * Math.PI * 2) / 6;
        const r2 = c.r * (0.4 + 0.3 * Math.sin(e.t * 2 + i));
        ctx.beginPath();
        ctx.arc(c.x + Math.cos(a) * r2 * 0.6, c.y + Math.sin(a) * r2 * 0.5, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawBricks(ctx, e);
    drawPowerups(ctx, e);

    // fragments
    for (const f of e.fragments) {
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.rot);
      ctx.fillStyle = "#ff9d2e";
      ctx.fillRect(-7, -7, 14, 14);
      ctx.fillStyle = "#7a3c0a";
      ctx.fillRect(-7, 2, 14, 5);
      ctx.restore();
    }

    // projectiles
    for (const p of e.projectiles) {
      if (p.kind === "snipe") {
        const dx = p.vx * 0.045;
        const dy = p.vy * 0.045;
        ctx.strokeStyle = "#ff4d6d";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(p.x - dx, p.y - dy);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
        ctx.fillStyle = "#ffb0c0";
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const col = p.kind === "spit" ? "#ff9d2e" : "#ff2ea6";
        if (p.kind === "boss") {
          if (p.fake) {
            // FAKE BALL: matches the player's actual ball skin, 1.3x larger, no red glow
            const r = e.fx.ballshrink > 0 ? p.r * 0.62 : p.r;
            // Trail behind (matching ball skin color)
            const trailAlpha = 0.15 + 0.1 * Math.sin(e.t * 8);
            ctx.fillStyle = `rgba(255, 210, 62, ${trailAlpha})`;
            ctx.beginPath();
            ctx.arc(p.x - p.vx * 0.06, p.y - p.vy * 0.06, r * 0.5, 0, Math.PI * 2);
            ctx.fill();
            // Body — identical to the player's current ball skin (1.3x larger via p.r)
            if (isPremiumBall(e.ballSkinId)) drawPremiumAuraBall(ctx, p.x, p.y, r, e.t);
            drawBallSkin(ctx, e.ballSkinId, p.x, p.y, r, {
              t: e.t,
              side: "P",
              fire: e.fireball,
              hit: 0,
              thunder: e.fx.thunder > 0,
            });
          } else {
            // regular boss projectile - pulsing
            const pulse = 1 + 0.18 * Math.sin(e.t * 12);
            ctx.shadowColor = col;
            ctx.shadowBlur = 10;
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r * pulse, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
            ctx.fillStyle = "#fff";
            ctx.beginPath();
            ctx.arc(p.x, p.y, 2, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          const pg = ctx.createRadialGradient(p.x, p.y, 0.5, p.x, p.y, p.r + 4);
          pg.addColorStop(0, "#ffffff");
          pg.addColorStop(0.4, col);
          pg.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = pg;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r + 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // lasers (boss)
    for (const ls of e.lasers) {
      // Check if this sequential laser should start warning
      const shouldWarn = ls.warn > 0 && (ls.warnStart === undefined || e.t >= ls.warnStart);
      if (shouldWarn) {
        // warning phase - dashed line
        const alpha = 0.35 + 0.35 * Math.sin(e.t * 14);
        ctx.strokeStyle = `rgba(255,210,62,${alpha})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.moveTo(ls.x + ls.w / 2, 0);
        ctx.lineTo(ls.x + ls.w / 2, H);
        ctx.stroke();
        ctx.setLineDash([]);
        // warning box
        ctx.fillStyle = `rgba(255,210,62,${0.12 + 0.08 * Math.sin(e.t * 10)})`;
        ctx.fillRect(ls.x, 0, ls.w, H);
        // text
        ctx.font = `7px ${PX}`;
        ctx.textAlign = "center";
        ctx.fillStyle = "#ffd23e";
        ctx.fillText("WARNING", ls.x + ls.w / 2, 24);
      } else if (ls.active) {
        // active beam - thick solid with core
        const beamAlpha = 0.85;
        // outer glow
        ctx.fillStyle = `rgba(255,45,80,${beamAlpha * 0.25})`;
        ctx.fillRect(ls.x - 8, 0, ls.w + 16, H);
        ctx.fillStyle = `rgba(255,210,62,${beamAlpha})`;
        ctx.fillRect(ls.x, 0, ls.w, H);
        // core white hot
        ctx.fillStyle = `rgba(255,255,255,${0.9})`;
        ctx.fillRect(ls.x + ls.w / 2 - 2, 0, 4, H);
        // flicker
        ctx.fillStyle = `rgba(255,255,255,${0.3 * Math.abs(Math.sin(e.t * 20))})`;
        ctx.fillRect(ls.x, 0, ls.w, H);
        // top emitter
        ctx.fillStyle = "#ffd23e";
        ctx.fillRect(ls.x - 4, 0, ls.w + 8, 6);
      }
    }

    // waves (burst)
    for (const w of e.waves) {
      const alpha = 1 - w.r / w.maxR;
      if (alpha <= 0) continue;
      ctx.strokeStyle = `rgba(62,242,255,${alpha * 0.85})`;
      ctx.lineWidth = 4 + 6 * alpha;
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(180,255,255,${alpha * 0.45})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.r * 0.88, 0, Math.PI * 2);
      ctx.stroke();
      // inner fill
      ctx.fillStyle = `rgba(62,242,255,${alpha * 0.08})`;
      ctx.beginPath();
      ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // SHIELD BARRIER — real energy wall that eats incoming fire
    if (e.shieldCharges > 0) {
      const y = SHIELD_Y;
      const pulse = 0.45 + 0.2 * Math.sin(e.t * 5) + e.shieldFlash;
      const g = ctx.createLinearGradient(0, y - 10, 0, y + 12);
      g.addColorStop(0, `rgba(88,201,255,0)`);
      g.addColorStop(0.5, `rgba(88,201,255,${0.22 * pulse + e.shieldFlash * 0.5})`);
      g.addColorStop(1, `rgba(88,201,255,0)`);
      ctx.fillStyle = g;
      ctx.fillRect(0, y - 10, W, 22);
      ctx.strokeStyle = `rgba(150,230,255,${Math.min(1, pulse + e.shieldFlash)})`;
      ctx.lineWidth = 2 + e.shieldFlash * 4;
      ctx.setLineDash([16, 9]);
      ctx.lineDashOffset = -e.t * 34;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineDashOffset = 0;
      // hex nodes = remaining charges
      for (let i = 0; i < e.shieldCharges; i++) {
        const nx = W / 2 + (i - (e.shieldCharges - 1) / 2) * 26;
        ctx.fillStyle = `rgba(88,201,255,${0.75 + e.shieldFlash})`;
        ctx.beginPath();
        ctx.arc(nx, y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.font = `6px ${PX}`;
      ctx.textAlign = "left";
      ctx.fillStyle = "rgba(150,230,255,0.85)";
      ctx.fillText(`SHIELD x${e.shieldCharges}`, 10, y - 12);
    }

    // HEX SHIELD — wide flat-topped hexagon around the paddle, absorbs 3 shots
    if (e.hexShieldCharges > 0) {
      const cx = e.paddle.x;
      const cy = PADDLE_Y + PADDLE_H / 2;
      const r = 56; // radius to encompass paddle width
      const pulse = 0.6 + 0.3 * Math.sin(e.t * 8) + e.hexShieldFlash;
      const breakPulse = e.hexShieldBreak || 0;

      // Hexagon vertices
      const vertices = [];
      for (let i = 0; i < 6; i++) {
        const angle = (i / 6) * Math.PI * 2 - Math.PI / 6; // flat top
        vertices.push({ x: cx + Math.cos(angle) * r, y: cy + Math.sin(angle) * r * 0.7 });
      }

      // Glow
      ctx.save();
      ctx.shadowColor = "#58e0ff";
      ctx.shadowBlur = 15 * pulse;

      // Fill
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, `rgba(88,224,255,${0.08 * pulse})`);
      g.addColorStop(0.7, `rgba(88,224,255,${0.03 * pulse})`);
      g.addColorStop(1, "rgba(88,224,255,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      vertices.forEach((v, i) => i === 0 ? ctx.moveTo(v.x, v.y) : ctx.lineTo(v.x, v.y));
      ctx.closePath();
      ctx.fill();

      // Border
      ctx.strokeStyle = `rgba(88,224,255,${0.8 * pulse + breakPulse})`;
      ctx.lineWidth = 2.5 + e.hexShieldFlash * 3;
      ctx.beginPath();
      vertices.forEach((v, i) => i === 0 ? ctx.moveTo(v.x, v.y) : ctx.lineTo(v.x, v.y));
      ctx.closePath();
      ctx.stroke();

      // Interception indicators (3 dots, fading as used)
      for (let i = 0; i < 3; i++) {
        const angle = (i / 3) * Math.PI * 2 - Math.PI / 2;
        const ir = r * 1.15;
        const ix = cx + Math.cos(angle) * ir;
        const iy = cy + Math.sin(angle) * ir * 0.7;
        const used = i >= e.hexShieldCharges;
        const usedNum = used ? 1 : 0;
        ctx.fillStyle = used ? `rgba(255,61,90,${0.3 + breakPulse})` : `rgba(88,224,255,${0.9 - usedNum * 0.3})`;
        ctx.beginPath();
        ctx.arc(ix, iy, 5, 0, Math.PI * 2);
        ctx.fill();
        if (!used) {
          ctx.strokeStyle = `#58e0ff`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(ix, iy, 7, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      ctx.restore();

      // Label
      ctx.font = `6px ${PX}`;
      ctx.textAlign = "left";
      ctx.fillStyle = `rgba(88,224,255,${0.9})`;
      ctx.fillText(`HEX ${e.hexShieldCharges}`, cx - r - 10, cy - r - 10);
    }

    // player laser beam columns
    for (const bm of e.beams) {
      const a = Math.max(0, bm.t / bm.max);
      const g = ctx.createLinearGradient(bm.x, 0, bm.x + bm.w, 0);
      g.addColorStop(0, "rgba(255,90,209,0)");
      g.addColorStop(0.5, `rgba(255,120,220,${0.85 * a})`);
      g.addColorStop(1, "rgba(255,90,209,0)");
      ctx.fillStyle = g;
      ctx.fillRect(bm.x, 0, bm.w, PADDLE_Y);
      ctx.fillStyle = `rgba(255,255,255,${0.9 * a})`;
      ctx.fillRect(bm.x + bm.w / 2 - 2, 0, 4, PADDLE_Y);
    }

    // chain lightning arcs and laser warning arcs
    for (const arc of e.arcs) {
      // Check if this arc has a delayed start (laser warning arcs)
      const shouldDraw = arc.warnAt === undefined || e.t >= arc.warnAt;
      if (!shouldDraw) continue;

      const a = Math.max(0, arc.t / 0.35);
      ctx.strokeStyle = `rgba(126,240,255,${a})`;
      ctx.lineWidth = 2.5;
      ctx.shadowColor = "#7ef0ff";
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(arc.x1, arc.y1);
      const segs = 4;
      for (let i = 1; i <= segs; i++) {
        const t = i / segs;
        const jx = arc.x1 + (arc.x2 - arc.x1) * t + (i < segs ? (Math.random() - 0.5) * 16 : 0);
        const jy = arc.y1 + (arc.y2 - arc.y1) * t + (i < segs ? (Math.random() - 0.5) * 16 : 0);
        ctx.lineTo(jx, jy);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
      // GREASE BOLT: dotted warning lines from boss to paddle target
      if (arc.grease) {
        ctx.strokeStyle = `rgba(255,233,92,${a * 0.9})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.moveTo(arc.x1, arc.y1);
        ctx.lineTo(arc.x2, arc.y2);
        ctx.stroke();
        ctx.setLineDash([]);
        // target ring on the paddle
        ctx.strokeStyle = `rgba(255,210,62,${a})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(arc.x2, PADDLE_Y, 14, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // meteor warnings
    for (const m of e.meteors) {
      const p = 1 - m.warn / 2;
      ctx.strokeStyle = `rgba(255,106,31,${0.4 + 0.5 * Math.abs(Math.sin(e.t * 12))})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(m.x, m.y, 20 + (1 - p) * 40, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(m.x, m.y, 60 * p, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,106,31,${0.12 + p * 0.2})`;
      ctx.fill();
      ctx.font = `7px ${PX}`;
      ctx.textAlign = "center";
      ctx.fillStyle = "#ffb02e";
      ctx.fillText("!", m.x, m.y + 3);
    }

    // tagged bricks
    for (const mk of e.marks) {
      const b = mk.brick;
      if (b.dead) continue;
      const bl = Math.sin(e.t * 18) > 0;
      ctx.strokeStyle = bl ? "#ffd23e" : "rgba(255,210,62,0.35)";
      ctx.lineWidth = 2;
      rr(ctx, b.x - 2, b.y - 2, b.w + 4, b.h + 4, 5);
      ctx.stroke();
      ctx.font = `7px ${PX}`;
      ctx.textAlign = "center";
      ctx.fillStyle = "#ffd23e";
      ctx.fillText(mk.t.toFixed(1), b.x + b.w / 2, b.y - 6);
    }

    drawHelper(ctx, e);
    drawBossGuards(ctx, e);
    drawBlackHole(ctx, e);
    drawBalls(ctx, e);
    drawTrajectoryPreview(ctx, e);
    drawPaddle(ctx, e);

    // particles
    for (const p of e.particles) {
      const a = Math.max(0, p.life / p.max);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      if (p.kind === "rect") {
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size / 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    drawHeatBar(ctx, e);

  if (e.sniperAim && e.screen === "playing" && !e.paused) {
    const a = 0.1 + 0.09 * Math.sin(e.t * 14);
    ctx.strokeStyle = `rgba(255,40,60,${a})`;
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, W - 6, H - 6);
  }

  // boss enrage vignette when boss low hp
  const bossAlive = e.bricks.find((b) => b.kind === "boss" && !b.dead);
  if (bossAlive && bossAlive.hp / bossAlive.maxHp < 0.35 && e.screen === "playing") {
    const pulse = 0.12 + 0.08 * Math.sin(e.t * 5);
    ctx.fillStyle = `rgba(255,45,90,${pulse})`;
    ctx.fillRect(0, 0, W, H);
    // corner warnings
    ctx.fillStyle = `rgba(255,45,90,${0.35 + 0.15 * Math.sin(e.t * 8)})`;
    for (const [x, y] of [
      [0, 0],
      [W - 22, 0],
      [0, H - 22],
      [W - 22, H - 22],
    ] as const) {
      ctx.fillRect(x, y, 22, 22);
      ctx.clearRect(x + 6, y + 6, 10, 10);
    }
  }

  // Boss HP bar at top of screen (always visible during boss battles)
  if (bossAlive && e.screen === "playing") {
    const hpRatio = bossAlive.hp / bossAlive.maxHp;
    const barW = Math.round(600 * SC); // 600 desktop / 338 mobile — never wider than screen
    const barX = (W - barW) / 2;
    const barY = 18;
    const barH = 16;
    // Background
    ctx.fillStyle = "rgba(10,10,20,0.85)";
    rr(ctx, barX, barY, barW, barH, 8);
    ctx.fill();
    // HP bar
    const hpColor = hpRatio > 0.6 ? "#58ff9b" : hpRatio > 0.3 ? "#ffd23e" : "#ff3d5a";
    ctx.fillStyle = hpColor;
    rr(ctx, barX, barY, Math.max(4, barW * hpRatio), barH, 8);
    ctx.fill();
    // Border
    ctx.strokeStyle = "rgba(255,255,255,0.6)";
    ctx.lineWidth = 1.5;
    rr(ctx, barX, barY, barW, barH, 8);
    ctx.stroke();
    // Boss name
    const bossNames: Record<string, string> = {
      titan: "TITAN",
      viper: "VIPER",
      matriarch: "MATRIARCH",
      colossus: "COLOSSUS",
      eclipse: "ECLIPSE",
      prism: "PRISM",
      glitch: "GLITCH KING"
    };
    const bossId = (bossAlive as any).bossId;
    const bossName = bossId ? bossNames[bossId] : "BOSS";
    ctx.font = `9px ${PX}`;
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffffff";
    ctx.fillText(`${bossName}  ${Math.ceil(bossAlive.hp)} / ${bossAlive.maxHp}`, W / 2, barY - 4);
    ctx.textAlign = "left";
  }

  // Boss mock/taunt display when player loses a life
  if (e.bossMock && e.screen === "playing") {
    const mock = e.bossMock;
    const alpha = Math.min(1, mock.t / BOSS_MOCK_DURATION);
    ctx.save();
    ctx.translate(mock.x, mock.y);
    // Bubble background
    const bubbleW = ctx.measureText(mock.text).width + 20;
    ctx.fillStyle = `rgba(20,4,40,${0.9 * alpha})`;
    rr(ctx, -bubbleW/2, -25, bubbleW, 36, 8);
    ctx.fill();
    ctx.strokeStyle = `rgba(255,100,180,${0.8 * alpha})`;
    ctx.lineWidth = 2;
    rr(ctx, -bubbleW/2, -25, bubbleW, 36, 8);
    ctx.stroke();
    // Text
    ctx.font = `10px ${PX}`;
    ctx.textAlign = "center";
    ctx.fillStyle = `rgba(255,255,255,${alpha})`;
    ctx.fillText(mock.text, 0, 0);
    ctx.restore();
  }

  // Boss stun flash effect (Magma ball hit)
  if (e.bossStunFlash > 0 && e.screen === "playing" && bossAlive) {
    const alpha = Math.min(1, e.bossStunFlash / 1.5);
    const cx = bossAlive.x + bossAlive.w / 2;
    const cy = bossAlive.y + bossAlive.h / 2;
    const maxR = Math.max(bossAlive.w, bossAlive.h) * 1.5;

    // Pulsing stun ring
    for (let i = 0; i < 3; i++) {
      const ringR = maxR * (0.5 + 0.5 * Math.sin(e.t * 15 + i * 2)) * alpha;
      ctx.strokeStyle = `rgba(255,150,50,${alpha * (0.8 - i * 0.2)})`;
      ctx.lineWidth = 3 - i;
      ctx.beginPath();
      ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Electric zap effects across boss body
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + e.t * 8;
      const r1 = bossAlive.w * 0.3;
      const r2 = maxR * alpha;
      ctx.strokeStyle = `rgba(255,200,80,${alpha * 0.7})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1 * 0.6);
      ctx.lineTo(cx + Math.cos(ang) * r2, cy + Math.sin(ang) * r2 * 0.6);
      ctx.stroke();
    }

    // Central flash
    const flashGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxR * alpha);
    flashGrad.addColorStop(0, `rgba(255,255,200,${alpha * 0.6})`);
    flashGrad.addColorStop(1, `rgba(255,150,50,0)`);
    ctx.fillStyle = flashGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, maxR * alpha, 0, Math.PI * 2);
    ctx.fill();
  }

  // Floating damage numbers on boss
  if (e.bossDamageNumbers && e.bossDamageNumbers.length > 0 && e.screen === "playing") {
    ctx.font = `12px ${PX}`;
    ctx.textAlign = "center";
    for (const dmg of e.bossDamageNumbers) {
      const alpha = Math.min(1, dmg.t * 2);
      const scale = 1 + (1 - dmg.t) * 0.5;
      ctx.save();
      ctx.translate(dmg.x, dmg.y);
      ctx.scale(scale, scale);
      ctx.fillStyle = `rgba(255,220,60,${alpha})`;
      ctx.strokeStyle = `rgba(255,60,30,${alpha})`;
      ctx.lineWidth = 2;
      ctx.fillText(`-${dmg.damage}`, 0, 0);
      ctx.strokeText(`-${dmg.damage}`, 0, 0);
      ctx.restore();
    }
    ctx.textAlign = "left";
  }

  // Eclipse Core darkness hides the arena temporarily; keep a small light well
  // around the shrunken/invisible ball so this attack remains tense but fair.
  if (e.bossDarkT > 0 && e.screen === "playing") {
    const alpha = Math.min(0.84, 0.62 + 0.08 * Math.sin(e.t * 3));
    ctx.fillStyle = `rgba(2,1,12,${alpha})`;
    ctx.fillRect(0, 0, W, H);
    for (const ball of e.balls) {
      const light = ctx.createRadialGradient(ball.x, ball.y, 3, ball.x, ball.y, 78);
      light.addColorStop(0, "rgba(0,0,0,1)");
      light.addColorStop(0.58, "rgba(0,0,0,0.82)");
      light.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = light;
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, 78, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = "source-over";
      // Ball is invisible and shrunken during the Eclipse, but gets a faint edge glint.
      ctx.strokeStyle = `rgba(170,150,255,${0.48 + 0.2 * Math.sin(e.t * 12)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, e.fx.ballshrink > 0 ? BALL_R * 0.62 + 2 : BALL_R + 2, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.font = `7px ${PX}`;
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(190,170,255,0.9)";
    ctx.fillText(`ECLIPSE ${Math.ceil(e.bossDarkT)}s`, W / 2, 96);
  }

  // Glitch King makes the ball jump; short RGB scan tears warn that it shifted.
  if (e.bossGlitchFlash > 0 && e.screen === "playing") {
    ctx.fillStyle = `rgba(255,46,166,${e.bossGlitchFlash * 0.16})`;
    for (let i = 0; i < 6; i++) {
      const y = (i * 91 + Math.floor(e.t * 640)) % H;
      ctx.fillRect(0, y, W, 2 + Math.random() * 3);
    }
    ctx.fillStyle = `rgba(90,245,255,${e.bossGlitchFlash * 0.08})`;
    ctx.fillRect(0, 0, W, H);
  }

  if (e.screen !== "menu") {
    drawHud(ctx, e);
    drawChips(ctx, e);
    drawToast(ctx, e);
    drawBanner(ctx, e);
    if (e.fx.freeze > 0) {
      ctx.fillStyle = "rgba(126,240,255,0.07)";
      ctx.fillRect(0, 0, W, H);
    }
    if (e.fx.blind > 0) drawBlind(ctx, e);
    if (e.lifeFlash > 0) {
      ctx.fillStyle = `rgba(255,40,60,${e.lifeFlash * 0.38})`;
      ctx.fillRect(0, 0, W, H);
    }
    if (e.flash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${e.flash * 0.5})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.8);
  v.addColorStop(0, "rgba(0,0,0,0)");
  v.addColorStop(1, "rgba(0,0,0,0.5)");
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);

  ctx.restore();
}
