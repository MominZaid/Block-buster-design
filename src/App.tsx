import { useCallback, useEffect, useRef, useState } from "react";
import { Engine, loadCampaignProgress, saveCampaignProgress, clearCampaignProgress } from "./game/engine";
import { Settings } from "./Settings";
import { fmtTime, W, H, MOBILE, MAX_SKILL_CHARGES } from "./game/core";
import type { Mode, Screen, Stats, BuilderCell, BossId, BrickKind, PowerKind } from "./game/core";
import type { LayoutPreference } from "./game/versus";
import { getChallenge } from "./game/levels";
import {
  startVersus, updateVersus, drawVersus, endVersus,
  loadLoadout, saveLoadout, DUEL_DIFFICULTIES,
} from "./game/versus";
import type { VersusState, LoadoutState, DuelDifficulty } from "./game/versus";
import { PADDLE_SKIN_DEFS, BALL_SKIN_DEFS, drawPaddleSkin, drawBallSkin, paddleDef, ballDef } from "./game/skins";
import { SKILL_DEFS } from "./game/core";
import { CloudAccountPanel } from "./CloudAccountPanel";
import { initAds, showInterstitial, setBannerVisible } from "./ads/index";
import { showExtraLifeAd, showBPAd, showSkillChargeAd, showGemsRewardAd } from "./ads/rewarded";
import { trackEvent } from "./firebaseClient";
import type { CloudSnapshot } from "./firebaseClient";

// Import extracted UI components (leaf files — no circular deps)
import { ABtn, Stat, Backdrop, CannotAffordDialog, BuyConfirmDialog } from "./components";

// Extend Window interface for global ad handler references
declare global {
  interface Window {
    handleWatchGemsAd?: () => void;
    handleWatchBPAd?: () => void;
  }
}

// ------------------------------------------------------------------ storage
interface Hs { c:number; s:number; sp:number; d?:number; w?:number; v?:number; }
const loadHs = (): Hs => {
  try{ return { c:Number(localStorage.getItem("bb_hs_c")??0), s:Number(localStorage.getItem("bb_hs_s")??0), sp:Number(localStorage.getItem("bb_hs_sp")??0), d:Number(localStorage.getItem("bb_hs_d")??0), w:Number(localStorage.getItem("bb_hs_w")??0), v:Number(localStorage.getItem("bb_hs_v")??0)} } catch{ return {c:0,s:0,sp:0} }
};
const saveHs = (hs: Hs)=>{ try{ localStorage.setItem("bb_hs_c",String(hs.c)); localStorage.setItem("bb_hs_s",String(hs.s)); localStorage.setItem("bb_hs_sp",String(hs.sp)); if(hs.d!=null) localStorage.setItem("bb_hs_d",String(hs.d)); if(hs.w!=null) localStorage.setItem("bb_hs_w",String(hs.w)); if(hs.v!=null) localStorage.setItem("bb_hs_v",String(hs.v)); }catch{} };

// -------------------------------------------------------------------- icons
const IconPlay = () => (<svg viewBox="0 0 16 16" className="w-4 h-4 fill-current"><path d="M4 2l10 6-10 6V2z" /></svg>);
const IconBricks = () => (<svg viewBox="0 0 20 16" className="w-7 h-6 fill-current"><rect x="0" y="1" width="8" height="5" rx="1"/><rect x="10" y="1" width="8" height="5" rx="1" opacity="0.7"/><rect x="5" y="8" width="8" height="5" rx="1" opacity="0.5"/><rect x="0" y="9" width="4" height="5" rx="1" opacity="0.3"/><rect x="14" y="9" width="4" height="5" rx="1" opacity="0.3"/></svg>);
const IconSiege = () => (<svg viewBox="0 0 18 18" className="w-7 h-7 fill-current"><path d="M9 1l7 3v5c0 4.5-3 7.5-7 8-4-.5-7-3.5-7-8V4l7-3z" opacity="0.25"/><path d="M9 2.2l5.8 2.5v4.3c0 3.7-2.5 6.2-5.8 6.7-3.3-.5-5.8-3-5.8-6.7V4.7L9 2.2z" opacity="0.5"/><path d="M9 8.5a1.6 1.6 0 100 3.2 1.6 1.6 0 000-3.2zM8.2 5h1.6v2.4h-1.6V5z" /></svg>);
const IconVersus = () => (<svg viewBox="0 0 18 18" className="w-7 h-7 fill-current"><rect x="2" y="2" width="14" height="5" rx="1" opacity="0.35"/><rect x="2" y="11" width="14" height="5" rx="1"/><path d="M9 1v7m-3 0h6" stroke="currentColor" strokeWidth="1.4" fill="none"/></svg>);
const IconLoadout = () => (<svg viewBox="0 0 18 18" className="w-7 h-7 fill-current"><circle cx="9" cy="9" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.2"/><path d="M9 4v10M5 9h8" stroke="currentColor" strokeWidth="1.2"/></svg>);
const IconRetry = () => (<svg viewBox="0 0 16 16" className="w-4 h-4 fill-current"><path d="M8 2a6 6 0 11-5.7 4.2l1.9.6A4 4 0 108 4v2.5L4 3.5 8 0v2z" /></svg>);
const IconHome = () => (<svg viewBox="0 0 16 16" className="w-4 h-4 fill-current"><path d="M8 1l7 6h-2v7h-4v-4H7v4H3V7H1l7-6z"/></svg>);
const IconBack = () => (<svg viewBox="0 0 16 16" className="w-4 h-4 fill-current"><path d="M10 2L4 8l6 6 1.2-1.2L6.4 8l4.8-4.8L10 2z" /></svg>);
const IconBurst = () => (<svg viewBox="0 0 16 16" className="w-4 h-4 fill-current"><circle cx="8" cy="8" r="2"/><circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.2"/><circle cx="8" cy="8" r="7.2" fill="none" stroke="currentColor" strokeWidth="0.9" opacity="0.6"/></svg>);
const IconPause = () => (<svg viewBox="0 0 16 16" className="w-4 h-4 fill-current"><rect x="3" y="2" width="4" height="12"/><rect x="9" y="2" width="4" height="12"/></svg>);
const IconSound = ({off}:{off:boolean}) => (<svg viewBox="0 0 18 16" className="w-5 h-4 fill-current"><path d="M2 5h3l5-4v14l-5-4H2V5z"/>{off? <path d="M12 5l4 6M16 5l-4 6" stroke="currentColor" strokeWidth="1.6" fill="none"/>: <path d="M12.5 4.5a5 5 0 010 7M14.5 2.5a8 8 0 010 11" stroke="currentColor" strokeWidth="1.4" fill="none"/>}</svg>);
const IconCalendar = () => (<svg viewBox="0 0 16 16" className="w-4 h-4 fill-current"><rect x="2" y="3" width="12" height="10" rx="1"/><rect x="4" y="6" width="8" height="1"/><rect x="4" y="9" width="5" height="1"/><path d="M5 2v2M11 2v2" stroke="currentColor" strokeWidth="1.2"/></svg>);
const IconWrench = () => (<svg viewBox="0 0 16 16" className="w-4 h-4 fill-current"><path d="M14 2a5 5 0 00-6 6l-5 5 2 2 5-5A5 5 0 0014 2z"/><circle cx="6" cy="10" r="1.5" fill="#04060f"/></svg>);
const IconCoin = () => (<svg viewBox="0 0 16 16" className="w-3.5 h-3.5 fill-current"><circle cx="8" cy="8" r="6" fill="#ffcf4d"/><circle cx="8" cy="8" r="5" fill="none" stroke="#7a5e0a" strokeWidth="1"/><text x="8" y="11" textAnchor="middle" fontFamily='"Press Start 2P"' fontSize="6" fill="#7a5e0a">$</text></svg>);
const IconRewardedAd = () => (<svg viewBox="0 0 16 16" className="w-4 h-4 fill-current"><rect x="2" y="2" width="12" height="12" rx="2" fill="none" stroke="currentColor" strokeWidth="1.2"/><circle cx="8" cy="6" r="1.8" fill="currentColor"/><path d="M5 10l3 2 3-2" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/></svg>);

// ------------------------------------------------------------------ builder
const BUILDER_COLS=10; const BUILDER_ROWS=7;
const PALETTE: {label:string, kind:BrickKind|"empty", color:string, hp:number, icon:string, bossId?:BossId, cursed?:boolean, armor?:boolean}[] = [
  {label:"EMPTY",       kind:"empty",    color:"#0b1022", hp:1,    icon:"×"},
  {label:"NORMAL",      kind:"normal",   color:"#ffd23e", hp:1,    icon:"■"},
  {label:"TOUGH x2",    kind:"normal",   color:"#ff9d2e", hp:2,    icon:"▣"},
  {label:"REINFORC x3", kind:"normal",   color:"#ff4d6d", hp:3,    icon:"▤"},
  {label:"POISON",      kind:"poison",   color:"#a83bff", hp:1,    icon:"☠"},
  {label:"CURSED",      kind:"normal",   color:"#7a2fd0", hp:2,    icon:"✦", cursed:true},
  {label:"SPITTER",     kind:"spitter",  color:"#ff5a3d", hp:2,    icon:"▼"},
  {label:"SNIPER",      kind:"sniper",   color:"#c44dff", hp:1,    icon:"◎"},
  {label:"SHIELDER",    kind:"shielder", color:"#8a93a8", hp:4,    icon:"◯"},
  {label:"SUICIDE",     kind:"suicide",  color:"#ff9d2e", hp:1,    icon:"⚡"},
  {label:"HEALER",      kind:"healer",   color:"#58ff9b", hp:3,    icon:"+"},
  {label:"ARMOR",       kind:"armor",    color:"#6a7488", hp:9999, icon:"▩", armor:true},
  {label:"BOSS TITAN",  kind:"boss",   color:"#ff3d3d", hp:180,  icon:"♦", bossId:"titan"},
  {label:"BOSS VIPER",  kind:"boss",   color:"#c44dff", hp:160,  icon:"♦", bossId:"viper"},
  {label:"BOSS MATRI",  kind:"boss",   color:"#58ff9b", hp:170,  icon:"♦", bossId:"matriarch"},
  {label:"BOSS COLOS",  kind:"boss",   color:"#ff9d2e", hp:190,  icon:"♦", bossId:"colossus"},
  {label:"BOSS ECLIP",  kind:"boss",   color:"#3ef2ff", hp:220,  icon:"♦", bossId:"eclipse"},
  {label:"BOSS PRISM",  kind:"boss",   color:"#7ef0ff", hp:150,  icon:"♦", bossId:"prism"},
  {label:"BOSS GLITCH", kind:"boss",   color:"#ff2ea6", hp:210,  icon:"♦", bossId:"glitch"},
  {label:"BOSS VEXRIFT", kind:"boss",  color:"#00ffff", hp:200,  icon:"♦", bossId:"gridbreaker"},
  {label:"BOSS BERSERK", kind:"boss",  color:"#ff4d6d", hp:240,  icon:"♦", bossId:"berserker"},
];

function Builder({onClose, engineRef, initialCells, initialDimensions, onBackToMenu}:{onClose:()=>void, engineRef: React.MutableRefObject<Engine|null>, initialCells?:BuilderCell[], initialDimensions?:{w:number, h:number}, onBackToMenu?:()=>void}){
  const [cells,setCells]=useState<BuilderCell[]>(()=> initialCells ?? Array(BUILDER_COLS*BUILDER_ROWS).fill(null).map(()=>({kind:"empty", hp:1} as BuilderCell)));
  const [sel,setSel]=useState(1);
  const painting=useRef(false);
  // Use initial dimensions if provided (for returning to builder after win), otherwise use defaults
  const w=initialDimensions?.w ?? BUILDER_COLS;
  const h=initialDimensions?.h ?? BUILDER_ROWS;
  const handleClear=()=> setCells(Array(w*h).fill(null).map(()=>({kind:"empty", hp:1})));
  const handleTest=()=>{
    onClose();
    setTimeout(()=> engineRef.current?.startBuilderPreview(cells,w,h), 50);
  };
  const handleBack=()=>{
    // Explicitly return to menu instead of just hiding the overlay
    if (onBackToMenu) {
      onBackToMenu();
    } else {
      onClose();
    }
  };
  /** Additive paint keeps every click exactly on the cell the player picked. */
  const paintCell=(idx:number)=>{
    const p=PALETTE[sel];
    setCells(prev=>{
      const nc=[...prev];
      if(p.kind==="empty") nc[idx]={kind:"empty", hp:1};
      else nc[idx]={kind:p.kind as any, hp:p.hp, bossId:p.bossId, cursed:p.cursed, armor:p.armor};
      return nc;
    });
  };
  const eraseCell=(idx:number)=>{
    setCells(prev=>{ const nc=[...prev]; nc[idx]={kind:"empty", hp:1}; return nc; });
  };
  return (
    <div className="absolute inset-0 z-10 bg-arcade overflow-auto">
      <div className="absolute inset-0 bg-grid opacity-30"/>
      <div className="relative min-h-full flex flex-col items-center p-4 gap-3">
        <div className="sticky top-0 z-10 flex items-center gap-3 w-full bg-arcade pb-2 border-b border-line">
          <button onClick={handleBack} className="font-pixel text-[8px] border border-line px-3 py-2 bg-[#0b1022] text-dim hover:text-ink flex items-center gap-2 cursor-pointer"><IconBack/> BACK</button>
          <h2 className="font-pixel text-[13px] text-neon">SANDBOX BUILDER</h2>
          <div className="flex-1"/>
          <button onClick={handleClear} className="font-pixel text-[7px] border border-line px-3 py-2 bg-[#0b1022] text-dim hover:text-ink cursor-pointer">CLEAR</button>
        </div>

        <div className="flex flex-col sm:flex-row gap-4 w-full max-w-full">
          <div className="flex-1 panel-arcade p-3">
            <div
              className="grid gap-1 select-none"
              style={{gridTemplateColumns:`repeat(${w}, minmax(0, 1fr))`}}
              onPointerUp={()=>{ painting.current=false; }}
              onPointerLeave={()=>{ painting.current=false; }}
            >
              {cells.map((cell,idx)=>{
                const pal = PALETTE.find(p=> p.kind===cell.kind && p.hp===cell.hp && p.bossId===cell.bossId && !!p.cursed===!!cell.cursed) ?? PALETTE[0];
                const isEmpty=cell.kind==="empty";
                return (
                  <button
                    key={idx}
                    type="button"
                    data-cell={idx}
                    onPointerDown={(e)=>{
                      e.preventDefault();
                      painting.current=true;
                      paintCell(idx);
                    }}
                    onPointerEnter={()=>{ if(painting.current) paintCell(idx); }}
                    onContextMenu={(e)=>{ e.preventDefault(); eraseCell(idx); }}
                    className={`aspect-[1.6] min-h-[20px] border flex items-center justify-center text-[9px] font-pixel cursor-crosshair transition-colors ${isEmpty? "bg-[#0a0f26] border-line/40 text-dim/30 hover:border-neon/50":"border-white/30 text-white"}`}
                    style={{background: isEmpty? undefined: pal.color}}
                    title={`${pal.label} · row ${Math.floor(idx/w)+1}, col ${idx%w+1}`}
                  >{isEmpty? "·": pal.icon}</button>
                );
              })}
            </div>
            <div className="font-pixel text-[6px] text-dim mt-2">
              {cells.filter(c=>c.kind!=="empty").length} BRICKS
              <span className="hidden sm:inline sm:ml-2 text-neon/70"> · CLICK OR DRAG TO PLACE · RIGHT-CLICK ERASE</span>
            </div>
            <div className="font-pixel text-[6px] text-neon/70 mt-1">PLACEMENT MAP · TOP ROW = TOP OF THE ARENA</div>
          </div>
          <div className="w-full sm:w-[280px] flex flex-col gap-2">
            <div className="panel-arcade p-3">
              <div className="font-pixel text-[7px] text-ink mb-2">PALETTE</div>
              <div className="grid grid-cols-3 gap-1.5">
                {PALETTE.map((p,i)=>(
                  <button key={i} onClick={()=>setSel(i)} className={`border px-1 py-2 flex flex-col items-center gap-1 cursor-pointer ${sel===i? "border-neon bg-neon/10 text-neon":"border-line bg-[#0b1022] text-dim"}`}>
                    <div className="w-5 h-3 border border-white/20" style={{background:p.color}}/>
                    <span className="font-pixel text-[6px]">{p.label}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="panel-arcade p-3 flex flex-col gap-2">
              <ABtn color="fire" onClick={handleTest} className="w-full justify-center"><IconPlay/> TEST PLAY</ABtn>
            </div>
          </div>
        </div>

        <div className="panel-arcade px-3 py-2 flex items-center gap-3 w-full max-w-full">
          <span className="text-ember"><IconBurst/></span>
          <span className="font-pixel text-[7px] text-ink">TIP: Place a BOSS brick to create a fortress. Burst Wave (BW) power-up from builder maps too!</span>
        </div>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ SKIN PREVIEWS
function PaddleThumb({id}:{id:string}){
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const c = ref.current; if(!c) return;
    const ctx = c.getContext("2d"); if(!ctx) return;
    let raf = 0; const t0 = performance.now();
    const tick = (now:number)=>{
      const t = (now - t0)/1000;
      ctx.clearRect(0,0,92,28);
      drawPaddleSkin(ctx, id, 10, 7, 72, 14, { t, hit: (Math.sin(t*3)>0.85?0.6:0), combo: 4, mult: 1.8, side: "P", vx: Math.cos(t*2)*240 });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return ()=> cancelAnimationFrame(raf);
  },[id]);
  return <canvas ref={ref} width={92} height={28} className="w-[76px] h-[23px] block"/>;
}

function BallThumb({id}:{id:string}){
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const c = ref.current; if(!c) return;
    const ctx = c.getContext("2d"); if(!ctx) return;
    let raf = 0; const t0 = performance.now();
    const tick = (now:number)=>{
      const t = (now - t0)/1000;
      ctx.clearRect(0,0,40,32);
      drawBallSkin(ctx, id, 20, 16, 7.5, { t, side: "P", fire: false, hit: 0 });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return ()=> cancelAnimationFrame(raf);
  },[id]);
  return <canvas ref={ref} width={40} height={32} className="w-[34px] h-[27px] block"/>;
}

/** Live animated demo arena showing the hovered/selected paddle + ball in action. */
function SkinDemoStage({paddleId, ballId}:{paddleId:string, ballId:string}){
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const c = ref.current; if(!c) return;
    const ctx = c.getContext("2d"); if(!ctx) return;
    const W2 = 360, H2 = 112;
    let bx = W2/2, by = 34, vx = 155, vy = 145, hit = 0;
    const trail:{x:number,y:number}[] = [];
    let last = performance.now(), raf = 0;
    const tick = (now:number)=>{
      const dt = Math.min(0.033, (now - last)/1000); last = now;
      const t = now/1000;
      hit = Math.max(0, hit - dt*3.4);
      const px = clampLocal(bx + Math.sin(t*2.2)*26, 56, W2-56);
      const py = H2 - 24;
      bx += vx*dt; by += vy*dt;
      if(bx < 12){ bx = 12; vx = Math.abs(vx); }
      if(bx > W2-12){ bx = W2-12; vx = -Math.abs(vx); }
      if(by < 12){ by = 12; vy = Math.abs(vy); }
      if(vy > 0 && by + 8 >= py && Math.abs(bx - px) < 52){
        by = py - 8; vy = -Math.abs(vy); hit = 1;
      }
      if(by > H2){ by = 22; vy = Math.abs(vy); }
      trail.push({x:bx,y:by}); if(trail.length>8) trail.shift();

      ctx.fillStyle = "#050919"; ctx.fillRect(0,0,W2,H2);
      ctx.strokeStyle = "rgba(62,242,255,0.06)";
      for(let gx=30;gx<W2;gx+=30){ ctx.beginPath(); ctx.moveTo(gx,0); ctx.lineTo(gx,H2); ctx.stroke(); }
      for(let i=0;i<trail.length;i++){
        const f=(i+1)/trail.length;
        ctx.globalAlpha = f*0.32; ctx.fillStyle = paddleDef(paddleId).swatch;
        ctx.beginPath(); ctx.arc(trail[i].x, trail[i].y, 7*f, 0, Math.PI*2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      drawPaddleSkin(ctx, paddleId, px - 48, py, 96, 15, { t, hit, combo: 5, mult: 2.2, side: "P", vx: Math.cos(t*2.2)*220 });
      drawBallSkin(ctx, ballId, bx, by, 7.5, { t, side: "P", fire: false });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return ()=> cancelAnimationFrame(raf);
  },[paddleId, ballId]);
  const pDef = paddleDef(paddleId);
  const bDef = ballDef(ballId);
  return (
    <div className="panel-arcade p-3 w-full flex flex-col sm:flex-row items-center sm:items-start gap-3">
      <canvas ref={ref} width={360} height={112} className="w-[280px] sm:w-[300px] h-auto border border-line rounded bg-[#050919]"/>
      <div className="flex-1 min-w-0">
        <div className="font-pixel text-[7px] text-neon mb-1">LIVE SKIN DEMO · CLICK ANY SKIN TO PREVIEW</div>
        <div className="font-pixel text-[10px] text-ink">{pDef.name} <span className="text-dim">+</span> <span className="text-flame">{bDef.name}</span></div>
        <div className="font-ui text-[11px] text-dim mt-1 leading-snug">{pDef.blurb}</div>
        <div className="font-ui text-[11px] text-dim leading-snug">{bDef.blurb}{bDef.passive!=="none"?` (${bDef.passive.toUpperCase()} passive)`:""}</div>
      </div>
    </div>
  );
}
function clampLocal(v:number,a:number,b:number){ return v<a?a:v>b?b:v; }

// ------------------------------------------------------------------ GEM SHOP
const GEM_PACK_LABELS: Record<string,string> = {
  starter: "50", value: "120", premium: "300", mega: "800",
};
const GEM_PACK_PRICES: Record<string,string> = {
  starter: "$0.99", value: "$1.99", premium: "$4.99", mega: "$9.99",
};
const AD_REMOVAL_PRICE = "$7.99";
function GemShop({loadout,onChange}:{loadout:LoadoutState,onChange:(l:LoadoutState)=>void}) {
  const isNative = typeof window !== "undefined" && (window as any).Capacitor?.isNativePlatform?.();
  const purchaseGemPack = async (gems: number, packId: string) => {
    const isNoAds = packId === "no_ads";
    if (isNative) {
      try {
        const cap = await import("@capacitor/core");
        const billing = (cap.Capacitor as any)?.Plugins?.PlayBillingPlugin ?? ((window as any)?.Capacitor?.Plugins?.PlayBillingPlugin);
        if (!billing) throw new Error("PlayBilling plugin not available");
        await billing.initialize();
        await billing.queryGemPacks();
        // Re-credit purchases already made on this device/Play account
        // (e.g. after a reinstall or switching devices). Consumables are
        // credited once per purchase token so repeated restores can't farm
        // the gem packs. Non-consumable no_ads ownership is re-established
        // from any past purchase of that product.
        try {
          const restored = await billing.restorePurchases();
          let creditedTokens: string[] = [];
          try { creditedTokens = JSON.parse(localStorage.getItem("bb_credited_tokens") ?? "[]"); } catch { creditedTokens = []; }
          let pendingGems = 0, pendingBp = 0;
          let noAdsOwned = loadout.noAds;
          for (const key of Object.keys(restored)) {
            const entry = restored[key];
            if (!entry) continue;
            const token: string = entry.purchaseToken ?? "";
            const isConsumable = key === "gem_pack_50" || key === "gem_pack_120" || key === "gem_pack_300" || key === "gem_pack_800" || key === "watch_rewards_bonus";
            if (isConsumable && (entry.gems > 0 || entry.bp > 0) && token && !creditedTokens.includes(token)) {
              pendingGems += entry.gems || 0;
              pendingBp += entry.bp || 0;
              creditedTokens.push(token);
              // Consume so this credit does not resurface on a future restore.
              try { await billing.consumePurchase?.(token); } catch { /* best-effort */ }
            }
            if (key === "no_ads" && entry.purchaseState === 1) {
              noAdsOwned = true;
              try { await billing.acknowledgePurchase(entry.purchaseToken); } catch { /* ack is best-effort */ }
            }
          }
          const next = { ...loadout, gems: loadout.gems + pendingGems, bp: loadout.bp + pendingBp, ...(noAdsOwned && !loadout.noAds ? { noAds: true } : null) };
          if (pendingGems > 0 || pendingBp > 0 || (noAdsOwned && !loadout.noAds)) onChange(next);
          if (creditedTokens.length) {
            try { localStorage.setItem("bb_credited_tokens", JSON.stringify(creditedTokens)); } catch {}
          }
        } catch { /* restore is best-effort; do not block the purchase */ }
        const result = await billing.purchaseGemPack({ packId });
        if (result.status === "completed") {
          if (isNoAds) {
            // Non-consumable: acknowledge immediately or the billing account
            // shows "purchased, not delivered".
            try { await billing.acknowledgePurchase(result.purchaseToken); } catch { /* best-effort */ }
            onChange({...loadout, noAds: true});
          } else {
            // Consumable: grant, record the token, then consume so it can be
            // purchased again and won't resurface on restore.
            onChange({
              ...loadout,
              gems: loadout.gems + (result.gems || gems),
              bp: loadout.bp + (result.bp || 0)
            });
            if (result.purchaseToken) {
              try {
                const tokens = JSON.parse(localStorage.getItem("bb_credited_tokens") ?? "[]");
                if (!tokens.includes(result.purchaseToken)) tokens.push(result.purchaseToken);
                localStorage.setItem("bb_credited_tokens", JSON.stringify(tokens));
              } catch { /* storage optional */ }
              try { await billing.consumePurchase?.(result.purchaseToken); } catch { /* consume is best-effort */ }
            }
          }
          return;
        }
        if (result.status === "canceled") return;
        throw new Error("Purchase failed");
      } catch (e) {
        // Native billing path: fail closed. Never grant paid entitlements on
        // an error. Only the web preview (non-native) simulates below.
        throw e;
      }
    }
    // Web preview only (never the native/Play build): simulate the purchase.
    if (isNoAds) {
      onChange({...loadout, noAds: true});
    } else if (packId === "watch_rewards_bonus") {
      onChange({...loadout, gems: loadout.gems + 3, bp: loadout.bp + 400});
    } else {
      onChange({...loadout, gems: loadout.gems + gems});
    }
  };
  return (
    <div className="panel-arcade p-3 max-w-[860px] w-full">
      <div className="flex items-center gap-2 mb-3">
        <span className="text-mag font-pixel text-[10px]">✦ GEM SHOP</span>
        <span className="font-pixel text-[7px] text-dim">YOUR BALANCE: <span className="text-mag">{loadout.gems} GEMS</span></span>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        {(["starter","value","premium","mega"] as const).map(packId => {
          const gems = packId==="starter"?50:packId==="value"?120:packId==="premium"?300:800;
          const price = GEM_PACK_PRICES[packId];
          return (
            <button
              key={packId}
              onClick={()=>purchaseGemPack(gems, packId)}
              className="border border-mag/50 bg-mag/5 hover:bg-mag/15 text-mag px-3 py-3 cursor-pointer transition-all"
            >
              <div className="font-pixel text-[10px] text-mag">✦ {GEM_PACK_LABELS[packId]}</div>
              <div className="font-pixel text-[7px] text-dim">{price}</div>
            </button>
          );
        })}
        {/* Ad Removal - non-consumable */}
        <button
          key="no_ads"
          onClick={()=>purchaseGemPack(0, "no_ads")}
          disabled={loadout.noAds}
          className={`border border-emerald/50 bg-emerald/5 hover:bg-emerald/15 text-emerald px-3 py-3 cursor-pointer transition-all ${loadout.noAds ? "opacity-50 cursor-not-allowed" : ""}`}
        >
          <div className="font-pixel text-[10px] text-emerald">✦ REMOVE ADS</div>
          <div className="font-pixel text-[7px] text-dim">{AD_REMOVAL_PRICE}</div>
          {loadout.noAds && <div className="font-pixel text-[6px] text-emerald mt-1">OWNED</div>}
        </button>
      </div>
      <div className="font-pixel text-[6px] text-dim mt-2">
        TIP: Earn 5 gems per boss defeat (levels 5,10,15,...,100). Watch rewarded ads for +3 gems.
      </div>
      {loadout.noAds && (
        <div className="font-pixel text-[6px] text-emerald mt-2 text-center">
          BANNER ADS DISABLED · REWARDED ADS STILL WORK
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ LOADOUT

function Loadout({loadout,onChange,onClose,handleWatchGemsAd,handleWatchBPAd,layout}:{loadout:LoadoutState,onChange:(l:LoadoutState)=>void,onClose:()=>void,handleWatchGemsAd:()=>void,handleWatchBPAd:()=>void,layout?:LayoutPreference}){
  // Register handlers on window for global access
  useEffect(()=>{ window.handleWatchGemsAd = handleWatchGemsAd; return ()=>{ delete window.handleWatchGemsAd; }; },[]);
  // BP handler registered in App component's useEffect with BP multiplier logic
  void handleWatchBPAd;
  const [previewPaddle,setPreviewPaddle]=useState<string|null>(null);
  const [previewBall,setPreviewBall]=useState<string|null>(null);
  const [buyError,setBuyError]=useState<string|null>(null);
  // Confirmation dialog before a purchase goes through.
  const [confirmBuy,setConfirmBuy]=useState<{kind:"paddle"|"ball", id:string, cost:number, costGems?:number}|null>(null);
  const setPaddle=(id:string)=>{ onChange({...loadout, paddle:id}); };
  const setBall=(id:string)=>{ onChange({...loadout, ball:id}); };
  // Duel match counts are not a Loadout progression currency; cosmetics use BP or Gems.
  // All skins are currently unlockable (no special requirements)
  const buyPaddle=(p:{id:string,cost:number,costGems?:number})=>{
    if(p.costGems && p.costGems>0){
      if(loadout.gems < p.costGems){ setBuyError(`Not enough gems — need ${p.costGems}`); return; }
      onChange({...loadout, paddle:p.id, bp: loadout.bp, gems: loadout.gems - p.costGems, unlockedPaddles: [...new Set([...loadout.unlockedPaddles, p.id])]});
    } else {
      if(loadout.bp < p.cost){ setBuyError(`Not enough BP — need ${p.cost.toLocaleString()}`); return; }
      onChange({...loadout, paddle:p.id, bp: loadout.bp - p.cost, unlockedPaddles: [...new Set([...loadout.unlockedPaddles, p.id])]});
    }
  };
  const buyBall=(b:{id:string,cost:number,costGems?:number})=>{
    if(b.costGems && b.costGems>0){
      if(loadout.gems < b.costGems){ setBuyError(`Not enough gems — need ${b.costGems}`); return; }
      onChange({...loadout, ball:b.id, bp: loadout.bp, gems: loadout.gems - b.costGems, unlockedBalls: [...new Set([...loadout.unlockedBalls, b.id])]});
    } else {
      if(loadout.bp < b.cost){ setBuyError(`Not enough BP — need ${b.cost.toLocaleString()}`); return; }
      onChange({...loadout, ball:b.id, bp: loadout.bp - b.cost, unlockedBalls: [...new Set([...loadout.unlockedBalls, b.id])]});
    }
  };
  const doConfirmBuy=()=>{
    if(!confirmBuy) return;
    const {kind,id,cost,costGems}=confirmBuy;
    setBuyError(null); setConfirmBuy(null);
    if(kind==="paddle") buyPaddle({id,cost,costGems});
    else buyBall({id,cost,costGems});
  };
  return (
    <div className="absolute inset-0 z-10 bg-arcade overflow-auto">
      <div className="absolute inset-0 bg-grid opacity-30"/>
      <div className="relative min-h-full flex flex-col items-center p-4 gap-3">
        <div className="sticky top-0 z-10 flex items-center gap-3 w-full bg-arcade pb-2 border-b border-line">
          <button onClick={onClose} className="font-pixel text-[8px] border border-line px-3 py-2 bg-[#0b1022] text-dim hover:text-ink flex items-center gap-2 cursor-pointer"><IconBack/> BACK</button>
          <h2 className="font-pixel text-[14px] text-flame text-glow-fire">LOADOUT</h2>
          <div className="flex-1"/>
          <div className="flex items-center gap-2 panel-arcade px-3 py-1.5">
            <IconCoin/><span className="font-pixel text-[8px] text-flame">{loadout.bp.toLocaleString()}</span>
            <span className="font-pixel text-[6px] text-dim ml-1">BP</span>
          </div>
          <div className="flex items-center gap-1.5 panel-arcade px-3 py-1.5 border-mag">
            <span className="font-pixel text-[12px] text-mag">✦</span><span className="font-pixel text-[8px] text-mag">{loadout.gems}</span>
            <span className="font-pixel text-[6px] text-dim ml-1">GEMS</span>
          </div>
                  </div>

        <SkinDemoStage paddleId={previewPaddle ?? loadout.paddle} ballId={previewBall ?? loadout.ball}/>

        {/* Mobile: grid-cols-1, Tablet+: grid-cols-2 */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full">
          <div className="panel-arcade p-4">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-3 h-3 bg-neon"/>
              <h3 className="font-pixel text-[10px] text-neon">PADDLE SKINS ({PADDLE_SKIN_DEFS.length})</h3>
            </div>
            {(["ARCADE","ELEMENTAL","CHARACTER","ABSTRACT"] as const).map(cat => (
              <div key={cat} className="mb-2.5 last:mb-0">
                <div className="font-pixel text-[6px] text-dim mb-1.5">{cat}</div>
                {/* Mobile: grid-cols-2, Desktop: grid-cols-4, Tablet+: grid-cols-3 */}
                <div className={`grid gap-2 ${layout === "desktop" ? "grid-cols-4" : "grid-cols-2 sm:grid-cols-3"}`}>
                  {PADDLE_SKIN_DEFS.filter(p=>p.category===cat).map(p=>{
                    const owned = loadout.unlockedPaddles.includes(p.id);
                    const cost = p.cost;
                    const costGems = p.costGems ?? 0;
                    const isPremium = costGems > 0;
                    // Check if affordable with currency
                    const hasEnoughCurrency = isPremium ? loadout.gems >= costGems : loadout.bp >= cost && cost > 0;
                    // Check if needs to buy (unowned and has cost)
                    const needsPurchase = !owned && (cost > 0 || costGems > 0);
                    const active = loadout.paddle === p.id;
                    return (
                      <button key={p.id}
                        onClick={()=>{
                          setBuyError(null);
                          setPreviewPaddle(p.id);
                          if(owned){
                            // OWNED SKIN: equip immediately
                            setPaddle(p.id);
                            return;
                          }
                          // UNOWNED SKIN: handle purchase flow
                          if(needsPurchase){
                            if(hasEnoughCurrency){
                              // Has enough currency: show purchase confirmation
                              setConfirmBuy({kind:"paddle", id:p.id, cost:p.cost, costGems:p.costGems});
                            } else {
                              // Not enough currency: show insufficient funds
                              const msg = isPremium
                                ? `Not enough gems — need ${costGems}`
                                : `Not enough BP — need ${cost.toLocaleString()}`;
                              setBuyError(msg);
                            }
                          }
                        }}
                        className={`relative p-2 flex flex-col items-center gap-1 border-2 cursor-pointer transition-all ${active? "border-neon bg-neon/10": owned? "border-line bg-[#0b1022] hover:border-dim": isPremium?"border-mag bg-mag/10 hover:border-mag":"border-flame/50 bg-[#0b1022] hover:border-flame"}`}
                        title={p.blurb}
                      >
                        <PaddleThumb id={p.id}/>
                        <div className="font-pixel text-[6px] text-ink text-center leading-tight">{p.name}</div>
                        {p.trail && <div className="font-pixel text-[5px] text-ember">TRAIL</div>}
                        {needsPurchase && (
                          isPremium
                            ? <div className="font-pixel text-[6px] text-mag">{hasEnoughCurrency?`BUY ${costGems} GEM`:`${costGems} GEM`}</div>
                            : <div className="font-pixel text-[6px] text-flame">{hasEnoughCurrency?`BUY ${cost} BP`:`${cost} BP`}</div>
                        )}
                        {isPremium && <div className="font-pixel text-[4px] text-mag/70">PREMIUM</div>}
                        {active && <div className="absolute top-1 right-1 w-1.5 h-1.5 bg-neon rounded-full"/>}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <div className="panel-arcade p-4">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-3 h-3 bg-flame"/>
              <h3 className="font-pixel text-[10px] text-flame">BALL SKINS ({BALL_SKIN_DEFS.length})</h3>
            </div>
            {(["ARCADE", "COSMIC", "ELEMENTAL"] as const).map(cat => (
              <div key={cat} className="mb-2.5 last:mb-0">
                <div className="font-pixel text-[6px] text-dim mb-1.5">{cat}</div>
                {/* Mobile: grid-cols-2, Desktop: grid-cols-4, Tablet+: grid-cols-3 */}
                <div className={`grid gap-2 ${layout === "desktop" ? "grid-cols-4" : "grid-cols-2 sm:grid-cols-3"}`}>
                  {BALL_SKIN_DEFS.filter(b=>b.category===cat).map(b=>{
                    const owned = loadout.unlockedBalls.includes(b.id);
                    const cost = b.cost;
                    const costGems = b.costGems ?? 0;
                    const isPremium = costGems > 0;
                    // Check if affordable with currency
                    const hasEnoughCurrency = isPremium ? loadout.gems >= costGems : loadout.bp >= cost && cost > 0;
                    // Check if needs to buy (unowned and has cost)
                    const needsPurchase = !owned && (cost > 0 || costGems > 0);
                    const active = loadout.ball === b.id;
                    return (
                      <button key={b.id}
                        onClick={()=>{
                          setBuyError(null);
                          setPreviewBall(b.id);
                          if(owned){
                            // OWNED SKIN: equip immediately
                            setBall(b.id);
                            return;
                          }
                          // UNOWNED SKIN: handle purchase flow
                          if(needsPurchase){
                            if(hasEnoughCurrency){
                              // Has enough currency: show purchase confirmation
                              setConfirmBuy({kind:"ball", id:b.id, cost:b.cost, costGems:b.costGems});
                            } else {
                              // Not enough currency: show insufficient funds
                              const msg = isPremium
                                ? `Not enough gems — need ${costGems}`
                                : `Not enough BP — need ${cost.toLocaleString()}`;
                              setBuyError(msg);
                            }
                          }
                        }}
                        className={`relative p-2 flex flex-col items-center gap-1 border-2 cursor-pointer transition-all ${active? "border-flame bg-flame/10": owned? "border-line bg-[#0b1022] hover:border-dim": isPremium?"border-mag bg-mag/10 hover:border-mag":"border-neon/50 bg-[#0b1022] hover:border-neon"}`}
                        title={b.blurb}
                      >
                        <BallThumb id={b.id}/>
                        <div className="font-pixel text-[6px] text-ink text-center leading-tight">{b.name}</div>
                        {b.passive !== "none" && <div className="font-pixel text-[5px] text-dim">{b.passive.toUpperCase()}</div>}
                        {needsPurchase && (
                          isPremium
                            ? <div className="font-pixel text-[6px] text-mag">{hasEnoughCurrency?`BUY ${costGems} GEM`:`${costGems} GEM`}</div>
                            : <div className="font-pixel text-[6px] text-neon">{hasEnoughCurrency?`BUY ${cost} BP`:`${cost} BP`}</div>
                        )}
                        {isPremium && <div className="font-pixel text-[4px] text-mag/70">PREMIUM</div>}
                        {active && <div className="absolute top-1 right-1 w-1.5 h-1.5 bg-flame rounded-full"/>}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
        {buyError && (
          <CannotAffordDialog
            open
            buyError={buyError}
            bp={loadout.bp}
            gems={loadout.gems}
            onClose={() => setBuyError(null)}
            showGemsRewardAd={showGemsRewardAd}
            showBPAd={showBPAd}
            onGemsRewarded={(g) => onChange({ ...loadout, gems: loadout.gems + g })}
            onBPAdEarned={() => {
              // Use window handler which applies BP_MULT (1.8x)
              const handler = (window as any).handleWatchBPAd;
              if (handler) handler();
            }}
          />
        )}
        {confirmBuy && (
          <BuyConfirmDialog
            open
            title="BUY THIS ITEM?"
            boxClass="p-4 sm:p-7 w-full max-w-[360px]"
            buttonsLayout="stack"
            preview={confirmBuy.kind === "paddle" ? <PaddleThumb id={confirmBuy.id} /> : <BallThumb id={confirmBuy.id} />}
            name={confirmBuy.kind === "paddle" ? paddleDef(confirmBuy.id).name : ballDef(confirmBuy.id).name}
            costLabel={(confirmBuy.costGems ?? confirmBuy.cost).toLocaleString()}
            currency={(confirmBuy.costGems ?? 0) > 0 ? "GEMS" : "BP"}
            onCancel={() => setConfirmBuy(null)}
            onConfirm={doConfirmBuy}
          />
        )}
        <GemShop loadout={loadout} onChange={onChange} />
        <SkillShop loadout={loadout} onChange={onChange} />
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ SKILL SHOP (Loadout tab)
// Charges refill each run - max 7 of each type, one type at a time
function SkillShop({loadout,onChange}:{loadout:LoadoutState,onChange:(l:LoadoutState)=>void}){
  const [buyError,setBuyError]=useState<string|null>(null);
  const [confirmBuy,setConfirmBuy]=useState<{id:string,cost:number,costGems?:number}|null>(null);
  const charges = loadout.skillCharges ?? {};
  const activeChargeId =
    SKILL_DEFS.find(skill => (charges[skill.id] ?? 0) > 0)?.id ?? null;
  const buySkill=(s:{id:string,cost:number,costGems?:number})=>{
    const curCharges = loadout.skillCharges ?? {};
    const currentCount = curCharges[s.id] ?? 0;
    const currentActiveId =
      SKILL_DEFS.find(skill => (curCharges[skill.id] ?? 0) > 0)?.id ?? null;
    if (currentActiveId && currentActiveId !== s.id) return;
    if (currentCount >= 7) {
      setBuyError("This charge is already at the 7-charge maximum.");
      return;
    }
    if (s.costGems && s.costGems > 0) {
      if (loadout.gems < s.costGems) {
        setBuyError(`Not enough gems — need ${s.costGems}`);
        return;
      }
      onChange({
        ...loadout,
        skillCharges: { ...curCharges, [s.id]: currentCount + 1 },
        gems: loadout.gems - s.costGems,
      });
    } else {
      if (loadout.bp < s.cost) {
        setBuyError(`Not enough BP — need ${s.cost.toLocaleString()}`);
        return;
      }
      onChange({
        ...loadout,
        skillCharges: { ...curCharges, [s.id]: currentCount + 1 },
        bp: loadout.bp - s.cost,
      });
    }
  };
  const doConfirmBuy=()=>{
    if (!confirmBuy) return;
    const skill = SKILL_DEFS.find(s => s.id === confirmBuy.id);
    setConfirmBuy(null);
    setBuyError(null);
    if (skill) buySkill(skill);
  };
  return (
    <div className="panel-arcade p-4 max-w-[860px] w-full">
      <div className="flex items-center gap-2 mb-3">
        <div className="w-3 h-3 bg-flame"/>
        <h3 className="font-pixel text-[10px] text-flame">SKILLS — BUY CHARGES</h3>
        <span className="font-pixel text-[7px] text-dim ml-auto">Used in all challenges</span>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2">
        {SKILL_DEFS.map(s=>{
          const owned = charges[s.id] ?? 0;
          const priceGems = s.costGems ?? 0;
          const lockedByOtherCharge =
            activeChargeId !== null && activeChargeId !== s.id;
          const atMax = owned >= 7;
          const affordable =
            priceGems > 0
              ? loadout.gems >= priceGems
              : loadout.bp >= s.cost;
          return (
            <button key={s.id}
              onClick={() => {
                setBuyError(null);
                if (lockedByOtherCharge) return;
                if (!affordable) {
                  setBuyError(
                    priceGems > 0
                      ? `Not enough gems — need ${priceGems}`
                      : `Not enough BP — need ${s.cost.toLocaleString()}`
                  );
                  return;
                }
                if (atMax) {
                  setBuyError("This charge is already at the 7-charge maximum.");
                  return;
                }
                setConfirmBuy({
                  id: s.id,
                  cost: s.cost,
                  costGems: s.costGems,
                });
              }}
              className={`relative p-2 flex flex-col items-center gap-1 border-2 cursor-pointer transition-all ${
                owned>0 ? "border-neon bg-neon/10 hover:border-neon" :
                !lockedByOtherCharge && affordable && !atMax ? (priceGems>0?"border-mag bg-mag/10 hover:border-mag":"border-flame/50 bg-[#0b1022] hover:border-flame") :
                "border-line/30 bg-[#0a0f26] opacity-55"
              }`}
              title={s.desc}
            >
              <div className="font-pixel text-[14px] text-center" style={{color:s.color}}>{s.tag}</div>
              <div className="font-pixel text-[6px] text-ink text-center leading-tight">{s.name}</div>
              <div className="font-pixel text-[5px] text-dim text-center">{s.desc}</div>
              <div className="font-pixel text-[6px] text-center mt-1">
                {lockedByOtherCharge ? (
                  <span className="text-blood">LOCKED</span>
                ) : owned > 0 ? (
                  <span className="text-neon">OWNED x{owned} / 7</span>
                ) : priceGems > 0 ? (
                  <span className={affordable?"text-mag":"text-dim"}>
                    {affordable ? `BUY ${priceGems} GEM` : `NEED ${priceGems} GEM`}
                  </span>
                ) : (
                  <span className={affordable?"text-flame":"text-dim"}>
                    {affordable ? `BUY ${s.cost} BP` : `NEED ${s.cost} BP`}
                  </span>
                )}
              </div>
              {priceGems > 0 && <div className="font-pixel text-[4px] text-mag/70">PREMIUM</div>}
            </button>
          );
        })}
      </div>
      {buyError && (
        <CannotAffordDialog
          open
          buyError={buyError}
          bp={loadout.bp}
          gems={loadout.gems}
          boxClass="p-7 w-[420px]"
          onClose={() => setBuyError(null)}
          showGemsRewardAd={showGemsRewardAd}
          showBPAd={showBPAd}
          onGemsRewarded={(g) => onChange({ ...loadout, gems: loadout.gems + g })}
          onBPAdEarned={() => {
            // Use window handler which applies BP_MULT (1.8x)
            const handler = (window as any).handleWatchBPAd;
            if (handler) handler();
          }}
        />
      )}
      {confirmBuy && (
        <BuyConfirmDialog
          open
          title="BUY THIS SKILL?"
          boxClass="p-7 w-[440px]"
          buttonsLayout="row"
          preview={
            <div className="font-pixel text-[18px] text-center" style={{ color: SKILL_DEFS.find(s => s.id === confirmBuy.id)?.color }}>
              {SKILL_DEFS.find(s => s.id === confirmBuy.id)?.tag}
            </div>
          }
          name={SKILL_DEFS.find(s => s.id === confirmBuy.id)?.name ?? ""}
          costLabel={(confirmBuy.costGems ?? confirmBuy.cost).toLocaleString()}
          currency={(confirmBuy.costGems ?? 0) > 0 ? "GEMS" : "BP"}
          onCancel={() => setConfirmBuy(null)}
          onConfirm={doConfirmBuy}
        />
      )}
    </div>
  );
}

// ------------------------------------------------------------------ VERSUS END
function VersusEnd({state,onRematch,onMenu}:{state:VersusState,onRematch:()=>void; onMenu:()=>void}){
  const e = endVersus(state);
  const winnerText = e.winner === "P" ? "YOU WIN" : "CPU WINS";
  const winnerColor = e.winner === "P" ? "text-neon text-glow-neon" : "text-blood text-glow-blood";
  return (
    <Backdrop>
      <div className="panel-arcade anim-pop p-7 w-[520px] flex flex-col items-center gap-3.5">
        <h2 className={`font-pixel text-[22px] ${winnerColor}`}>{winnerText}</h2>
        <div className="font-pixel text-[8px] text-dim">SURVIVED {Math.floor(state.t)}s</div>
        <div className="grid grid-cols-2 gap-2.5 w-full">
          <Stat label="YOUR SCORE" value={Math.floor(state.player.score).toLocaleString()} accent="text-neon"/>
          <Stat label="CPU SCORE" value={Math.floor(state.cpu.score).toLocaleString()} accent="text-blood"/>
          <Stat label="YOUR BRICKS" value={String(state.player.bricksCleared)}/>
          <Stat label="CPU BRICKS" value={String(state.cpu.bricksCleared)}/>
        </div>
        <div className="panel-arcade p-3 w-full text-center">
          <div className="font-pixel text-[7px] text-dim">DUEL MATCHES DO NOT EARN BLOCK POINTS</div>
          <div className="font-pixel text-[6px] text-ember mt-1">EARN BP IN CAMPAIGN &amp; SIEGE TO UNLOCK LOADOUT SKINS</div>
        </div>
        <div className="flex gap-3 w-full">
          <ABtn color="fire" onClick={onRematch} className="flex-1 justify-center"><IconRetry/> REMATCH</ABtn>
          <ABtn color="ghost" onClick={onMenu} className="flex-1 justify-center"><IconHome/> MENU</ABtn>
        </div>
      </div>
    </Backdrop>
  );
}


function DuelPrompt({
  loadout, onPick, onClose,
}:{loadout:LoadoutState,onPick:(d:DuelDifficulty)=>void,onClose:()=>void}){
  return (
    <Backdrop>
      <div className="panel-arcade anim-pop p-7 w-[560px] flex flex-col items-center gap-4">
        <h2 className="font-pixel text-[18px] text-blood text-glow-blood">CHOOSE YOUR RIVAL</h2>
        <p className="font-ui text-[12px] text-dim text-center font-medium">
          One ball. Both paddles. Every return makes it faster — and cursed bricks attack whoever breaks them.
        </p>
        <div className="grid grid-cols-1 gap-2 w-full">
          {DUEL_DIFFICULTIES.map((d, i) => (
            <button
              key={d.id}
              onClick={() => onPick(d.id)}
              className="group border-2 border-line bg-[#0a0f26] px-4 py-2.5 flex items-center gap-3 hover:-translate-y-0.5 transition-all cursor-pointer text-left"
              style={{ borderColor: (loadout.duelDifficulty ?? "noob") === d.id ? d.color : undefined }}
            >
              <span className="font-pixel text-[11px] w-[74px]" style={{ color: d.color }}>{d.label}</span>
              <span className="flex gap-0.5">
                {[...Array(5)].map((_, k) => (
                  <span key={k} className="w-2 h-3.5" style={{ background: k <= i ? d.color : "#1a2445" }} />
                ))}
              </span>
              <span className="font-ui text-[11px] text-dim ml-1 flex-1">{d.intro}</span>
              {(loadout.duelDifficulty ?? "noob") === d.id && (
                <span className="font-pixel text-[6px] bg-white/10 text-ink px-1.5 py-0.5">SAVED</span>
              )}
            </button>
          ))}
        </div>
        <button onClick={onClose} className="font-pixel text-[7px] text-dim hover:text-ink cursor-pointer mt-1">CANCEL</button>
      </div>
    </Backdrop>
  );
}

// ------------------------------------------------------------------ screens
function Menu({hs,muted,onStart,onMute,onBuilder,onLoadout,onDuelPrompt,onWatchGemsAd,onWatchBPAd,onOpenSettings,onOpenAccount,layout,campaignSavedLevel,campaignBp,campaignGems,onStartNewCampaign,onContinueCampaign}:{hs:Hs,muted:boolean,onStart:(m:Mode)=>void,onMute:()=>void,onBuilder:()=>void,onLoadout:()=>void,onDuelPrompt:()=>void,onWatchGemsAd:()=>void,onWatchBPAd:()=>void,onOpenSettings:()=>void,onOpenAccount:()=>void,layout?:LayoutPreference,campaignSavedLevel:number|null,campaignBp:number,campaignGems:number,onStartNewCampaign:()=>void,onContinueCampaign:(paidWith:"bp"|"gems")=>void}){
  const isAndroid = /Android/i.test(navigator.userAgent || "");
  const [showCampaignDialog, setShowCampaignDialog] = useState(false);
  const daily=getChallenge("daily"); const weekly=getChallenge("weekly");
  const dailyBest= Number(localStorage.getItem(`bb_best_${daily.id}`)??0);
  const weeklyBest= Number(localStorage.getItem(`bb_best_${weekly.id}`)??0);
  // Random tips rotation
  const TIPS = [
    "Avoid the RED cursed bricks — they drop bad powerups!",
    "Cursed PURPLE bricks drop helpful powerups when broken.",
    "Watch rewarded ads in Loadout for +3 Gems.",
    "Bosses at levels 5,10,15...100 award 5 Gems on defeat.",
    "Gems buy premium galaxy skins in Loadout (PREMIUM tab).",
    "In Siege, clear a row to advance — no timer!",
    "Duel: cursed bricks fire at BOTH sides when broken.",
    "Shield barrier (bottom line) ricochets enemy shots back up!",
    "Magma Ball activates after 30s of survival — burns everything.",
    "Grease bolts from Colossus slide your paddle — dodge the dotted lines!",
    "Lightning bolts stun your paddle and slow the ball for 7s.",
    "Helper paddle rescues low balls — catch the HELPER powerup!",
    "Cannon powerup fires an explosive shell from your paddle.",
    "Beam powerup vaporizes a vertical column of bricks.",
    "Drill powerup lets your ball bore through reinforced blocks.",
    "Armor Breaker reduces armor bricks to 1 HP (or halves boss HP). Breaks armor vulnerability after 2 hits.",
    "Chain lightning arcs between up to 6 nearest bricks.",
    "Tag marks 5 bricks — they detonate together for massive damage.",
    "Golden hits double your score for the next 10 bricks.",
    "Acid clouds melt bricks over time — great for tight clusters!",
    "Meteor strikes: watch the red warning circles and MOVE.",
    "Complete all 100 levels to unlock the SUPERNOVA premium skin!",
  ];
  const [tipIdx,setTipIdx] = useState(0);
  useEffect(()=>{ const id=setInterval(()=>setTipIdx(i=>(i+1)%TIPS.length), 8000); return()=>clearInterval(id); },[]);
  return (
    <div className="absolute inset-0 z-10 bg-arcade overflow-auto">
      <div className="absolute inset-0 bg-grid"/>
      <button onClick={onMute} className="absolute top-3 right-3 z-30 text-dim hover:text-ink p-2 cursor-pointer" title="Mute (M)"><IconSound off={muted}/></button>
      <div className="relative min-h-full flex flex-col items-center justify-center gap-2.5 px-4 py-5">
        <div className="flex items-center gap-2 mb-1">
          {["#ff4d6d","#ff9d2e","#ffd23e","#58ff9b","#3ef2ff"].map((c,i)=>(<div key={i} className="w-8 h-2.5 anim-float" style={{background:c, animationDelay:`${i*0.15}s`, boxShadow:`0 0 10px ${c}`}}/>))}
        </div>
        <h1 className="font-pixel text-[36px] leading-none tracking-tight"><span className="text-neon text-glow-neon">BLOCK</span> <span className="text-fire text-glow-fire">BUSTER</span> <span className="text-flame text-glow-fire">BRICKS REVENGE</span></h1>
        <div className="font-pixel text-[8px] text-dim tracking-[0.35em] mb-1">ARCADE BRICK SIEGE</div>

        {/* Tip Section above Campaign/Survival with Settings/Guide & Account/Sync buttons */}
        <div className="w-full panel-arcade p-3 border-ember/50 mb-4 max-w-full">
          <div className="flex items-center justify-between mb-1">
            <span className="text-ember font-pixel text-[7px]">💡 TIP</span>
            <span className="font-pixel text-[6px] text-dim ml-auto">Changes every 8s</span>
          </div>
          <div className="font-pixel text-[7px] text-ink text-center leading-snug mb-3">{TIPS[tipIdx]}</div>
          <div className="flex items-center justify-center gap-2">
            <button type="button" onClick={onOpenSettings} className="border border-neon bg-[#0b1022] text-neon px-3 py-2 font-pixel text-[8px] cursor-pointer" title="Settings / Guide">SETTINGS / GUIDE</button>
            <button type="button" onClick={onOpenAccount} className="border border-flame bg-[#0b1022] text-flame px-3 py-2 font-pixel text-[8px] cursor-pointer" title="Account / Sync">ACCOUNT / SYNC</button>
          </div>
        </div>

        {/* Layout preference controls grid: mobile=1 col, desktop=2 cols */}
        <div className={`grid gap-3 mt-1 w-full ${layout === "desktop" ? "grid-cols-2" : "grid-cols-1"}`}>
          <button onClick={()=>setShowCampaignDialog(true)} className="group w-full panel-arcade p-3.5 text-left transition-all hover:-translate-y-1 hover:border-fire hover:shadow-[0_0_34px_rgba(255,122,31,0.35)] cursor-pointer">
            <div className="text-fire flex items-center gap-2.5 mb-2.5"><IconBricks/><span className="font-pixel text-[12px]">CAMPAIGN</span><span className="ml-auto font-pixel text-[6px] bg-fire text-white px-1.5 py-0.5">100 LVLS</span></div>
            <p className="text-[12px] leading-snug text-dim font-medium">100 levels. Bosses every 5 levels. Burst, Laser, Meteor &amp; Chain drops.</p>
            <div className="mt-2 font-pixel text-[7px] text-neon">✦ 650 Gems total: 10/20/30...100 per milestone + 5 per boss</div>
            <div className="mt-1 font-pixel text-[7px] text-ember">BEST <span className="text-flame">{hs.c.toLocaleString()}</span>{campaignSavedLevel ? <span className="text-cyan ml-1">· SAVED LV {campaignSavedLevel}</span> : null}</div>
          </button>
          <button onClick={()=>onStart("survival")} className="group w-full panel-arcade p-3.5 text-left transition-all hover:-translate-y-1 hover:border-mag hover:shadow-[0_0_34px_rgba(255,46,166,0.35)] cursor-pointer">
            <div className="text-mag flex items-center gap-2.5 mb-2.5"><IconSiege/><span className="font-pixel text-[12px]">SIEGE SWARM</span><span className="ml-auto font-pixel text-[6px] bg-mag text-white px-1.5 py-0.5">SWARM</span></div>
            <p className="text-[12px] leading-snug text-dim font-medium">Enemies and attack bricks enter from above. Survive as long as possible; waves get faster and more aggressive. Clear bricks to push formation back.</p>
            <div className="mt-2 font-pixel text-[7px] text-ember">BEST <span className="text-flame">{hs.s.toLocaleString()}</span> · PH {hs.sp>0?hs.sp:"—"}</div>
          </button>
          <button onClick={onDuelPrompt} className="group w-full panel-arcade p-3.5 text-left transition-all hover:-translate-y-1 hover:border-blood hover:shadow-[0_0_34px_rgba(255,61,90,0.35)] cursor-pointer">
            <div className="text-blood flex items-center gap-2.5 mb-2.5"><IconVersus/><span className="font-pixel text-[12px]">DUEL</span><span className="ml-auto font-pixel text-[6px] bg-blood text-white px-1.5 py-0.5">MIRROR AI</span></div>
            <p className="text-[12px] leading-snug text-dim font-medium">Single-ball full-court rally. Cursed bricks attack both sides. Choose Noob to Elite on entry.</p>
            <div className="mt-2 font-pixel text-[7px] text-ember">BEST <span className="text-flame">{(hs.v??0).toLocaleString()}</span><span className="ml-2 text-blood">CHOOSE TIER ON ENTRY</span></div>
          </button>
          <button onClick={onLoadout} className="group w-full panel-arcade p-3.5 text-left transition-all hover:-translate-y-1 hover:border-ember hover:shadow-[0_0_34px_rgba(255,176,46,0.35)] cursor-pointer">
            <div className="text-ember flex items-center gap-2.5 mb-2.5"><IconLoadout/><span className="font-pixel text-[11px]">LOADOUT</span><span className="ml-auto font-pixel text-[6px] bg-ember text-black px-1.5 py-0.5">SKINS</span></div>
            <p className="text-[12px] leading-snug text-dim font-medium">Preview and buy paddle and ball skins using BP earned in Campaign and Siege.</p>
            <div className="mt-2 font-pixel text-[7px] text-ember">WALLET <span className="text-flame">{loadoutProgress().bp.toLocaleString()} BP</span></div>
          </button>
        </div>

        <div className="flex gap-3 w-full max-w-full">
          <button onClick={onBuilder} className="group flex-1 panel-arcade p-3 text-left transition-all hover:-translate-y-0.5 hover:border-neon hover:shadow-[0_0_24px_rgba(62,242,255,0.3)] cursor-pointer">
            <div className="text-neon flex items-center gap-2 mb-1.5"><IconWrench/><span className="font-pixel text-[9px]">BUILDER</span></div>
            <div className="font-pixel text-[6px] text-dim">DESIGN · PLAY</div>
          </button>
        </div>

        {/* Ad Rewards - full width, two equal columns on desktop, stacked on mobile */}
        <div className="w-full panel-arcade p-3 border-ember/50 mb-2 max-w-full">
          <div className={`grid gap-2 ${layout === "desktop" ? "grid-cols-2" : "grid-cols-1"}`}>
            <button
              onClick={onWatchGemsAd}
              className="w-full p-3 border border-mag bg-[#0b1022] text-mag font-pixel text-[7px] cursor-pointer transition-all hover:bg-mag/10"
              title="Watch Rewarded Ad · +3 GEMS"
            >
              <IconRewardedAd/> WATCH REWARDED AD · +3 GEMS
            </button>
            <button
              onClick={onWatchBPAd}
              className="w-full p-3 border border-neon bg-[#0b1022] text-neon font-pixel text-[7px] cursor-pointer transition-all hover:bg-neon/10"
              title="Watch Rewarded Ad · +400 BP"
            >
              <IconRewardedAd/> WATCH REWARDED AD · +400 BP
            </button>
          </div>
        </div>

        <div className={`grid gap-3 w-full max-w-full ${layout === "desktop" ? "grid-cols-2" : "grid-cols-1"}`}>
          <button onClick={()=>onStart("daily")} className="w-full panel-arcade p-3 text-left hover:border-ember hover:shadow-[0_0_20px_rgba(255,176,46,0.3)] transition-all cursor-pointer group">
            <div className="flex items-center gap-2 mb-2"><span className="text-ember"><IconCalendar/></span><span className="font-pixel text-[9px] text-ember">DAILY</span><span className="ml-auto font-pixel text-[6px] bg-ember text-black px-1.5 py-0.5">DAILY</span></div>
            <div className="font-pixel text-[8px] text-ink leading-tight">{daily.title.split("—")[1]?.trim()}</div>
            <div className="font-pixel text-[6px] text-dim mt-1">{daily.subtitle}</div>
            <div className="flex items-center gap-2 mt-2">
              <span className="font-pixel text-[6px] text-flame">BEST {dailyBest.toLocaleString()}</span>
            </div>
            <div className="mt-2 pt-2 border-t border-line/60 flex flex-col gap-1">
              <span className="font-pixel text-[6px] text-ember">QUESTS</span>
              {daily.quests.map(q=>(
                <span key={q.id} className="font-pixel text-[5px] text-dim leading-tight">• {q.label} <span className="text-flame">+{q.reward} BP</span></span>
              ))}
              <div className="flex items-center gap-1 mt-1 pt-1 border-t border-ember/30">
                <span className="font-pixel text-[6px] text-mag">✦</span>
                <span className="font-pixel text-[5px] text-mag">+5 GEMS</span>
                <span className="font-pixel text-[4px] text-dim ml-1">ON CLEAR</span>
              </div>
            </div>
          </button>
          <button onClick={()=>onStart("weekly")} className="w-full panel-arcade p-3 text-left hover:border-blood hover:shadow-[0_0_20px_rgba(255,61,90,0.3)] transition-all cursor-pointer group">
            <div className="flex items-center gap-2 mb-2"><span className="text-blood"><IconCalendar/></span><span className="font-pixel text-[9px] text-blood">WEEKLY</span><span className="ml-auto font-pixel text-[6px] bg-blood text-white px-1.5 py-0.5">WEEKLY</span></div>
            <div className="font-pixel text-[8px] text-ink leading-tight">{weekly.title.split("—")[1]?.trim()}</div>
            <div className="font-pixel text-[6px] text-dim mt-1">{weekly.subtitle}</div>
            <div className="flex items-center gap-2 mt-2">
              <span className="font-pixel text-[6px] text-flame">BEST {weeklyBest.toLocaleString()}</span>
            </div>
            <div className="mt-2 pt-2 border-t border-line/60 flex flex-col gap-1">
              <span className="font-pixel text-[6px] text-blood">QUESTS</span>
              {weekly.quests.map(q=>(
                <span key={q.id} className="font-pixel text-[5px] text-dim leading-tight">• {q.label} <span className="text-flame">+{q.reward} BP</span></span>
              ))}
              <div className="flex items-center gap-1 mt-1 pt-1 border-t border-blood/30">
                <span className="font-pixel text-[6px] text-mag">✦</span>
                <span className="font-pixel text-[5px] text-mag">+10 GEMS</span>
                <span className="font-pixel text-[4px] text-dim ml-1">ON CLEAR</span>
              </div>
            </div>
          </button>
        </div>

        <div className="flex gap-2 mt-0.5">
        </div>

        {isAndroid ? null : <div className="flex items-center gap-2 text-[10px] text-dim font-semibold">
          <span className="keycap">A</span><span className="keycap">D</span><span className="mr-1">or</span><span className="keycap">MOUSE</span><span className="mr-2">MOVE</span><span className="keycap">SPACE</span><span className="mr-2">LAUNCH</span><span className="keycap">M</span><span className="mr-1">MUTE</span>
        </div>}

        {showCampaignDialog && (
          <Backdrop>
            <div className="panel-arcade anim-pop p-7 w-[440px] flex flex-col items-center gap-4">
              <h2 className="font-pixel text-[18px] text-fire text-glow-fire">CAMPAIGN</h2>
              {campaignSavedLevel ? (
                <p className="font-pixel text-[8px] text-dim text-center leading-relaxed">
                  SAVED PROGRESS: LEVEL {campaignSavedLevel}<br/>
                  CONTINUE COSTS 1500 BP OR 5 GEMS
                </p>
              ) : (
                <p className="font-pixel text-[8px] text-dim text-center leading-relaxed">
                  NO SAVED PROGRESS YET<br/>
                  START THE CAMPAIGN FROM LEVEL 1
                </p>
              )}
              <div className="flex flex-col gap-2.5 w-full">
                <ABtn color="fire" onClick={()=>{ setShowCampaignDialog(false); onStartNewCampaign(); }}><IconPlay/> START NEW GAME</ABtn>
                <ABtn color="cyan" disabled={!campaignSavedLevel || campaignBp<1500} onClick={()=>{ setShowCampaignDialog(false); onContinueCampaign("bp"); }}><IconPlay/> CONTINUE · 1500 BP</ABtn>
                <ABtn color="ghost" disabled={!campaignSavedLevel || campaignGems<5} onClick={()=>{ setShowCampaignDialog(false); onContinueCampaign("gems"); }}><IconPlay/> CONTINUE · 5 GEMS</ABtn>
              </div>
              {campaignSavedLevel && (
                <div className="font-pixel text-[6px] text-dim text-center leading-relaxed">
                  WALLET: {campaignBp.toLocaleString()} BP · {campaignGems} GEMS<br/>
                  {campaignBp<1500 && campaignGems<5 ? "INSUFFICIENT CURRENCY — EARN MORE IN CAMPAIGN/SIEGE" : ""}
                </div>
              )}
              <button onClick={()=>setShowCampaignDialog(false)} className="font-pixel text-[7px] text-dim hover:text-ink cursor-pointer">CANCEL</button>
            </div>
          </Backdrop>
        )}
      </div>
    </div>
  );
}

// utility: read loadout counts for menu display
function loadoutProgress(): { bp: number } {
  try {
    const s = localStorage.getItem("bb_loadout");
    if (!s) return { bp:0 };
    const o = JSON.parse(s);
    return { bp:o.bp??0 };
  } catch { return { bp:0 }; }
}

function Paused({muted,onResume,onRetry,onMenu,onMute}:{muted:boolean,onResume:()=>void,onRetry:()=>void,onMenu:()=>void,onMute:()=>void}){
  return <Backdrop><div className="panel-arcade anim-pop p-8 w-[400px] flex flex-col items-center gap-5"><div className="text-neon flex items-center gap-3"><IconPause/><h2 className="font-pixel text-[20px] text-glow-neon">PAUSED</h2></div><p className="text-[12px] text-dim text-center font-medium">Enemy fire costs a life. Grab SHIELD for a barrier.</p><div className="flex flex-col gap-3 w-full"><ABtn color="cyan" onClick={onResume} className="justify-center w-full"><IconPlay/> RESUME</ABtn><ABtn color="fire" onClick={onRetry} className="justify-center w-full"><IconRetry/> RESTART RUN</ABtn><div className="flex gap-3"><ABtn color="ghost" onClick={onMenu} className="flex-1 justify-center"><IconHome/> MENU</ABtn><ABtn color="ghost" onClick={onMute} className="flex-1 justify-center"><IconSound off={muted}/> {muted?"UNMUTE":"MUTE"}</ABtn></div></div></div></Backdrop>;
}
function LevelClear({stats,onNext,onSkillCharge,onExtraLife,skillChargeState,extraLifeState}:{stats:Stats,onNext:()=>void,onSkillCharge?:()=>void,onExtraLife?:()=>void,skillChargeState?:any,extraLifeState?:"idle"|"loading"|"earned"|"unavailable",extraLifeError?:string|null}){
  const isBoss= stats.level%5===0; const last=stats.level>=100;
  const isChallenge = stats.mode==="daily"||stats.mode==="weekly";
  const isCampaignOrSurvival = stats.mode==="campaign"||stats.mode==="survival";
  const challengeGems = isChallenge ? (stats.mode==="daily" ? 5 : 10) : 0;
  const milestoneGems = !isChallenge && stats.level>0 && stats.level%10===0 ? stats.level : 0;
  const gems = challengeGems + milestoneGems;
  return (
    <Backdrop>
      <div className="panel-arcade anim-pop p-8 w-[420px] flex flex-col items-center gap-4">
        <h2 className={`font-pixel text-[18px] ${isBoss?"text-flame text-glow-fire":"text-neon"}`}>
          {isBoss?`BOSS DEFEATED — LV ${stats.level}`:`LEVEL ${stats.level} CLEARED`}
        </h2>
        <p className="font-pixel text-[8px] text-dim">
          {isBoss? "BOSS BONUS +1500 · +1 LIFE" : "+500 BONUS · +1 LIFE"}
        </p>
        {gems>0 && (
          <div className="flex items-center gap-2 bg-[#1a002a] border border-mag/40 px-4 py-2 rounded">
            <span className="font-pixel text-[12px] text-mag">✦</span>
            <span className="font-pixel text-[10px] text-mag">+{gems} GEMS</span>
            <span className="font-pixel text-[6px] text-dim">{isChallenge?stats.mode.toUpperCase()+" REWARD":"MILESTONE REWARD"}</span>
          </div>
        )}
        <div className="grid grid-cols-2 gap-2.5 w-full">
          <Stat label="FINAL SCORE" value={stats.score.toLocaleString()} accent="text-flame"/>
          <Stat label="BEST COMBO" value={`x${stats.maxCombo.toFixed(1)}`}/>
        </div>

        {/* Offer buttons for Campaign/Survival modes only */}
        {isCampaignOrSurvival && (extraLifeState !== "earned" || skillChargeState !== "earned") && (
          <div className="flex flex-col gap-2 w-full mt-2">
            {onExtraLife && extraLifeState !== "earned" && (
              <button
                onClick={onExtraLife}
                disabled={extraLifeState === "loading"}
                className={`w-full py-2 border rounded text-[9px] font-pixel transition-all ${extraLifeState === "loading" ? "opacity-50 cursor-not-allowed" : "border-neon text-neon hover:bg-neon/10"}`}
              >
                <IconRewardedAd/> {extraLifeState === "loading" ? "LOADING…" : "WATCH AD · +1 LIFE"}
              </button>
            )}
            {onSkillCharge && skillChargeState !== "earned" && (
              <button
                onClick={onSkillCharge}
                disabled={skillChargeState === "loading"}
                className={`w-full py-2 border rounded text-[9px] font-pixel transition-all ${skillChargeState === "loading" ? "opacity-50 cursor-not-allowed" : "border-mag text-mag hover:bg-mag/10"}`}
              >
                <IconRewardedAd/> {skillChargeState === "loading" ? "LOADING…" : "WATCH AD · +1 SKILL CHARGE"}
              </button>
            )}
          </div>
        )}

        <ABtn color="fire" onClick={onNext} className="mt-1 w-full justify-center">
          <IconPlay/> {last?"CLAIM VICTORY":`NEXT — LEVEL ${stats.level+1}`}
        </ABtn>
        <div className="font-pixel text-[6px] text-dim">BOSS EVERY 5 LEVELS · 100 LEVEL CAMPAIGN</div>
      </div>
    </Backdrop>
  );
}
function GameOver({stats,isHigh,onRetry,onMenu,onExtraLife,extraLifeState,extraLifeError}:{stats:Stats,isHigh:boolean,onRetry:()=>void,onMenu:()=>void,onExtraLife:()=>void,extraLifeState:"idle"|"loading"|"earned"|"unavailable",extraLifeError:string|null}){
  const survival=stats.mode==="survival"; const challenge= stats.mode==="daily"||stats.mode==="weekly";
  const canExtraLife = (stats.mode==="campaign"||stats.mode==="survival") && extraLifeState !== "earned";
  return (
    <Backdrop>
      <div className="panel-arcade anim-pop p-8 w-[460px] flex flex-col items-center gap-4">
        <h2 className="font-pixel text-[24px] text-blood text-glow-blood">GAME OVER</h2>
        {isHigh && <div className="font-pixel text-[9px] text-flame anim-blink -mt-1">NEW HIGH SCORE</div>}
        {challenge ? (
          <p className="font-pixel text-[7px] text-dim text-center">{stats.challengeId} · {fmtTime(stats.time)}</p>
        ) : survival ? (
          <p className="font-pixel text-[8px] text-dim">SURVIVED {fmtTime(stats.time)} · PHASE {stats.phase}</p>
        ) : (
          <p className="font-pixel text-[8px] text-dim">FELL AT LEVEL {stats.level}</p>
        )}
        <div className="grid grid-cols-2 gap-2.5 w-full">
          <Stat label="FINAL SCORE" value={stats.score.toLocaleString()} accent="text-flame"/>
          <Stat label="BEST COMBO" value={`x${stats.maxCombo.toFixed(1)}`}/>
          <Stat label="BRICKS" value={String(stats.bricks)}/>
          <Stat label="TIME" value={fmtTime(stats.time)}/>
        </div>
        {challenge && (
          <div className="panel-arcade p-3 w-full">
            <div className="font-pixel text-[7px] text-flame">DAILY / WEEKLY QUESTS</div>
            <div className="font-pixel text-[7px] text-ink mt-1">{stats.questsDone?.length ?? 0} COMPLETED · +BP CREDITED</div>
            <div className="font-ui text-[11px] text-dim mt-1">{(stats.questsDone ?? []).join(" · ") || "No quests completed this run"}</div>
          </div>
        )}
        <div className="flex flex-col gap-2 w-full mt-1">
          {canExtraLife && (
            <div className="flex flex-col gap-1.5">
              <button onClick={onExtraLife} disabled={extraLifeState==="loading"} className={`w-full py-3 border rounded text-[9px] font-pixel transition-all ${extraLifeState==="loading" ? "opacity-50 cursor-not-allowed" : "border-neon text-neon hover:bg-neon/10"}`}>
                <IconRewardedAd/> {extraLifeState==="loading" ? "LOADING AD…" : "WATCH AD · +1 LIFE"}
              </button>
              {extraLifeError && <p className="font-ui text-[9px] text-ember text-center">{extraLifeError}</p>}
            </div>
          )}
          <div className="flex gap-3 w-full">
            <ABtn color="fire" onClick={onRetry} className="flex-1 justify-center"><IconRetry/> {challenge?"RETRY CHALLENGE": "TRY AGAIN"}</ABtn>
            <ABtn color="ghost" onClick={onMenu} className="flex-1 justify-center"><IconHome/> MENU</ABtn>
          </div>
        </div>
      </div>
    </Backdrop>
  );
}
function Victory({stats,onRetry,onMenu}:{stats:Stats,onRetry:()=>void,onMenu:()=>void}){
  const challenge = stats.mode==="daily"||stats.mode==="weekly";
  const isLevel100Complete = stats.completedAllLevels === true;
  const gems = challenge ? (stats.mode==="daily" ? 5 : 10) : 0;
  const allDone = stats.questsDone?.length === 5;
  return (
    <Backdrop>
      <div className="panel-arcade anim-pop p-8 w-[460px] flex flex-col items-center gap-4">
        {challenge ? (
          allDone ? (
            <>
              <h2 className="font-pixel text-[22px] text-mag text-glow-mag text-center leading-relaxed">ALL QUESTS COMPLETE!</h2>
              <p className="font-pixel text-[9px] text-dim text-center leading-relaxed">
                {stats.mode.toUpperCase()} CHALLENGE CLEARED — {stats.challengeId}
              </p>
            </>
          ) : (
            <h2 className="font-pixel text-[22px] text-flame text-glow-fire text-center leading-relaxed">
              CHALLENGE SUCCESS!
            </h2>
          )
        ) : isLevel100Complete ? (
          <>
            <h2 className="font-pixel text-[22px] text-neon text-glow-neon text-center leading-relaxed">NOVA AWAKENED</h2>
            <div className="flex flex-col items-center gap-1 mt-1">
              <div className="font-pixel text-[20px] text-flame text-glow-fire text-center leading-relaxed">THE GLITCH KING FALLS</div>
              <div className="font-pixel text-[14px] text-neon text-glow-neon text-center leading-relaxed mt-1">SUPERNOVA SKIN UNLOCKED</div>
            </div>
          </>
        ) : (
          <h2 className="font-pixel text-[20px] text-flame text-glow-fire text-center leading-relaxed">
            GLITCH KING ERASED
          </h2>
        )}
        <p className="font-pixel text-[8px] text-dim text-center leading-relaxed">
          {challenge ? "DAILY/WEEKLY COMPLETED" : isLevel100Complete ? "ALL 100 LEVELS CONQUERED · NEW GAME+ UNLOCKED" : "100 LEVELS CLEARED · ALL 20 BOSSES DOWN"}
        </p>
        {isLevel100Complete && (
          <div className="panel-arcade p-4 w-full bg-gradient-to-r from-[#0a002a] to-[#1a000a] border border-neon/40">
            <div className="flex items-center gap-3 justify-center mb-2">
              <span className="font-pixel text-[16px] text-neon text-glow-neon">★ NOVA REWARD ★</span>
            </div>
            <div className="text-center">
              <div className="font-pixel text-[12px] text-flame text-glow-fire">SUPERNOVA BALL SKIN UNLOCKED</div>
              <div className="font-pixel text-[8px] text-dim mt-1">A permanent premium skin — now available in Loadout</div>
              <div className="font-pixel text-[6px] text-neon mt-2">NEW GAME+ AVAILABLE</div>
            </div>
          </div>
        )}
        <div className="grid grid-cols-2 gap-2.5 w-full">
          <Stat label="SCORE" value={stats.score.toLocaleString()} accent="text-flame"/>
          <Stat label="BEST COMBO" value={`x${stats.maxCombo.toFixed(1)}`}/>
          <Stat label="BRICKS" value={String(stats.bricks)}/>
          <Stat label="TIME" value={fmtTime(stats.time)}/>
        </div>
        {challenge && (
          <div className="panel-arcade p-3 w-full">
            <div className="font-pixel text-[7px] text-mag">QUESTS: {stats.questsDone?.length ?? 0}/5</div>
            {stats.questsDone && stats.questsDone.length === 5 && (
              <>
                <div className="font-pixel text-[10px] text-mag mt-1">ALL QUESTS DONE!</div>
                <div className="font-pixel text-[6px] text-dim mt-1">+{gems} GEMS EARNED</div>
              </>
            )}
          </div>
        )}
        <div className="flex gap-3 w-full mt-1">
          <ABtn color={isLevel100Complete ? "cyan" : "fire"} onClick={onRetry} className="flex-1 justify-center">
            <IconRetry/> {isLevel100Complete ? "NEW GAME +" : challenge?"NEW CHALLENGE":"PLAY AGAIN"}
          </ABtn>
          <ABtn color="ghost" onClick={onMenu} className="flex-1 justify-center">
            <IconHome/> MENU
          </ABtn>
        </div>
        {gems > 0 && (
          <div className="flex items-center gap-2 bg-[#1a002a] border border-mag/40 px-4 py-2 rounded mt-2">
            <span className="font-pixel text-[12px] text-mag">✦</span>
            <span className="font-pixel text-[10px] text-mag">+{gems} GEMS</span>
            <span className="font-pixel text-[6px] text-dim">{stats.mode?.toUpperCase()} REWARD</span>
          </div>
        )}
      </div>
    </Backdrop>
  );
}

// --------------------------------------------------------------------- app
export default function App(){
  const canvasRef=useRef<HTMLCanvasElement>(null); const engineRef=useRef<Engine|null>(null);
  const versusCanvasRef=useRef<HTMLCanvasElement>(null);
  const [screen,setScreen]=useState<Screen>("menu"); const [stats,setStats]=useState<Stats|null>(null);
  const [hs,setHs]=useState<Hs>(loadHs); const [muted,setMuted]=useState(false);
  const [builderOpen,setBuilderOpen]=useState(false);
  const [builderCells, setBuilderCells] = useState<BuilderCell[] | null>(null);
  const [builderDimensions, setBuilderDimensions] = useState<{w:number, h:number} | null>(null);
  const [loadoutOpen,setLoadoutOpen]=useState(false);
  const [settingsOpen,setSettingsOpen]=useState(false);
  const [accountOpen,setAccountOpen]=useState(false);
  const [loadout,setLoadoutState]=useState<LoadoutState>(loadLoadout);
  const [importBanner,setImportBanner]=useState<string|null>(null);
  const [campaignSavedLevel, setCampaignSavedLevel] = useState<number | null>(null);
  const [duelPrompt,setDuelPrompt]=useState(false);
  const [confirmExit,setConfirmExit]=useState(false);
  // Versus state lives in a ref to avoid re-renders 60×/s
  const versusRef=useRef<VersusState|null>(null);
  const versusEndRef=useRef<boolean>(false);
  const versusFrame=useRef<number>(0);
  const versusLast=useRef<number>(0);
  const versusCleanupRef=useRef<(()=>void)|null>(null);
  const versusHoldRef=useRef(false);

  const handleScreen=useCallback((s:Screen,st?:Stats)=>{
    setScreen(s);
    // Google Analytics screen_view event for every screen transition.
    trackEvent("screen_view", { screen_name: s, ...(st ? { mode: st.mode, score: st.score } : {}) });
    if(st){
      setStats(st);
      // Quest gem rewards are awarded authoritatively by the engine
      // (checkChallengeQuests -> onGems) via the questGemsAwarded flag, so
      // they are NOT granted again here — that would double-pay on victory.
      setHs(prev=>{
        const next={...prev};
        if(st.mode==="campaign"||st.mode==="custom"){ if(st.score>next.c) next.c=st.score; }
        else if(st.mode==="survival"){ if(st.score>next.s) next.s=st.score; if(st.phase>next.sp) next.sp=st.phase; }
        else if(st.mode==="daily"){ if(st.score>(next.d??0)) next.d=st.score; try{ const k=`bb_best_${st.challengeId}`; const prevBest=Number(localStorage.getItem(k)??0); if(st.score>prevBest) localStorage.setItem(k,String(st.score)); }catch{} }
        else if(st.mode==="weekly"){ if(st.score>(next.w??0)) next.w=st.score; try{ const k=`bb_best_${st.challengeId}`; const prevBest=Number(localStorage.getItem(k)??0); if(st.score>prevBest) localStorage.setItem(k,String(st.score)); }catch{} }
        saveHs(next); return next;
      });
    }
  },[]);

  // BP is awarded per destroyed brick, but only Campaign and Siege call this
  // engine callback. Duel/daily/custom challenge scores never mint currency.
  // BP earnings are increased by 80% so paddle & ball skins are more affordable.
  const BP_MULT = 1.8;
  const handleBP=useCallback((amount:number)=>{
    if(amount<=0) return;
    setLoadoutState((prev)=>{
      const next={...prev,bp:prev.bp+Math.round(amount*BP_MULT)};
      saveLoadout(next);
      return next;
    });
  },[]);
  // Gems are awarded for boss defeats (Campaign levels 5,10,15,...,100) and
  // rewarded ads. No real-money path in the client — purchases go through
  // Google Play Billing on native (PlayBillingPlugin).
  const handleGems=useCallback((amount:number)=>{
    if(amount<=0) return;
    setLoadoutState((prev)=>{
      const next={...prev,gems:prev.gems+amount};
      saveLoadout(next);
      return next;
    });
  },[]);

  // Continue campaign from saved progress with payment validation.
  // Deducts BP/Gems, then resumes the campaign from the saved level.
  const continueCampaign=useCallback((paidWith:"bp"|"gems")=>{
    const savedLevel = campaignSavedLevel;
    if (!savedLevel) return; // nothing to continue from
    if (paidWith==="bp") {
      if (loadout.bp < 1500) return;
      setLoadoutState((prev)=>{ const next={...prev, bp:prev.bp-1500}; saveLoadout(next); return next; });
    } else {
      if (loadout.gems < 5) return;
      setLoadoutState((prev)=>{ const next={...prev, gems:prev.gems-5}; saveLoadout(next); return next; });
    }
    // Resuming a saved level: keep the checkpoint — it persists so the player
    // can continue again later if they fall.
    startCampaignRun(savedLevel);
  },[campaignSavedLevel, loadout.bp, loadout.gems]);

  // Start a campaign run from a specific level (1 for new game, saved level for continue).
  const startCampaignRun=(atLevel:number)=>{
    ui();
    eng()?.setShields(loadout.shields ?? 0);
    eng()?.applyLayout(loadout.layout);
    if (!loadout.noAds) showInterstitial().catch(console.error);
    eng()?.startCampaign(atLevel);
  };

  useEffect(()=>{
    const canvas=canvasRef.current; if(!canvas) return; const eng=new Engine(canvas, handleScreen, handleBP, handleGems, () => {
      const previewData = engineRef.current?.checkBuilderWin();
      if (previewData) {
        setBuilderCells(previewData.cells);
        setBuilderDimensions({w: previewData.w, h: previewData.h});
      } else {
        setBuilderCells(null);
        setBuilderDimensions(null);
      }
      setBuilderOpen(true);
    }, (skinId:string) => {
      // Permanent skin unlock — add to loadout if not already owned
      // skinId can be a paddle or ball skin; we add to appropriate array
      setLoadoutState(l => {
        const isPaddleSkin = PADDLE_SKIN_DEFS.some(d => d.id === skinId);
        const isBallSkin = BALL_SKIN_DEFS.some(d => d.id === skinId);
        const newUnlockedPaddles = isPaddleSkin && !l.unlockedPaddles.includes(skinId)
          ? [...l.unlockedPaddles, skinId] : l.unlockedPaddles;
        const newUnlockedBalls = isBallSkin && !l.unlockedBalls.includes(skinId)
          ? [...l.unlockedBalls, skinId] : l.unlockedBalls;
        return {
          ...l,
          unlockedPaddles: newUnlockedPaddles,
          unlockedBalls: newUnlockedBalls,
          paddle: isPaddleSkin ? skinId : l.paddle,
          ball: isBallSkin ? skinId : l.ball,
        };
      });
    }, (level:number) => {
      // Checkpoint reached on every cleared campaign level.
      saveCampaignProgress(level);
      setCampaignSavedLevel(level);
    }); engineRef.current=eng;
    initAds().catch(console.error);
    // Show banner on menu (will show when menu is active)
    if (!loadout.noAds) setBannerVisible(true);
    // Initial screen_view for the menu (subsequent transitions are logged in handleScreen).
    trackEvent("screen_view", { screen_name: "menu" });
    const hash=window.location.hash.slice(1); if(hash && hash.length>20){ setImportBanner(hash); }
    // Load saved campaign progress
    const savedLevel = loadCampaignProgress();
    setCampaignSavedLevel(savedLevel);
    return()=>{ eng.destroy(); engineRef.current=null; };
  },[handleScreen,handleBP]);

  // Apply loadout paddle settings to engine whenever they change
  useEffect(()=>{ engineRef.current?.setPaddleSens(loadout.paddleSens ?? 1); },[loadout.paddleSens]);
  useEffect(()=>{ engineRef.current?.setPaddleYOff(loadout.paddleYOff ?? 0); },[loadout.paddleYOff]);

  const eng=()=>engineRef.current; const ui=()=>eng()?.sfx.ui();
  // Back button: soft-freeze the active sim while the EXIT dialog is open.
  const openBack=()=>{ if(versusRef.current){ versusHoldRef.current=true; } else { eng()?.setSoftHold(true); } setConfirmExit(true); };
  const closeBack=()=>{ setConfirmExit(false); eng()?.releaseSoftHold(); versusHoldRef.current=false; };
  const exitFromBack=()=>{ closeBack(); if(versusRef.current){ versusCleanupRef.current?.(); versusRef.current=null; setScreen("menu"); } else { ui(); eng()?.toMenu(); } };
  useEffect(()=>{ engineRef.current?.setSkins(loadout.paddle, loadout.ball); },[loadout.paddle, loadout.ball]);
  useEffect(()=>{ engineRef.current?.setShields(loadout.shields ?? 0); },[loadout.shields]);
  useEffect(()=>{ engineRef.current?.applySkillCharges(loadout.skillCharges ?? {}); },[loadout.skillCharges]);
  useEffect(()=>{ engineRef.current?.applyLayout(loadout.layout); },[loadout.layout, screen]);
  const toggleMute=()=>{ const e=eng(); if(!e) return; e.sfx.ensure(); e.sfx.setMuted(!e.sfx.muted); setMuted(e.sfx.muted); };

  // Hide banner when Remove Ads is purchased
  useEffect(() => {
    if (loadout.noAds) {
      setBannerVisible(false);
    }
  }, [loadout.noAds]);

  // Daily cap for rewarded-ad earnings (prevents unbounded farming).
  // Counts every rewarded watch (gems, BP, skill charges, extra life).
  const REWARDED_DAILY_CAP = 20;
  const rewardedToday = () => {
    try {
      const raw = localStorage.getItem("bb_rewarded_daily");
      const rec = raw ? JSON.parse(raw) : { day: "", n: 0 };
      const today = new Date().toISOString().slice(0, 10);
      return rec.day === today ? rec.n : 0;
    } catch { return 0; }
  };
  const countRewardedWatch = () => {
    try {
      const raw = localStorage.getItem("bb_rewarded_daily");
      const rec = raw ? JSON.parse(raw) : { day: "", n: 0 };
      const today = new Date().toISOString().slice(0, 10);
      localStorage.setItem("bb_rewarded_daily", JSON.stringify({ day: today, n: (rec.day === today ? rec.n : 0) + 1 }));
    } catch { /* storage optional */ }
  };

  // Watch ad handlers - exposed globally for inline onclick handlers
  const handleWatchGemsAd=useCallback(()=>{
    if (rewardedToday() >= REWARDED_DAILY_CAP) {
      console.warn("[Ads] daily rewarded cap reached");
      return;
    }
    showGemsRewardAd((result) => {
      if (result.status === "earned" && result.verified && result.gemsAwarded) {
        countRewardedWatch();
        handleGems(result.gemsAwarded);
      }
    });
  },[handleGems]);

  const handleWatchBPAd=useCallback(()=>{
    if (rewardedToday() >= REWARDED_DAILY_CAP) return;
    showBPAd((result) => {
      if (result.status === "earned") {
        countRewardedWatch();
        handleBP(400);
      }
    });
  },[handleBP]);

  // Expose handlers globally IMMEDIATELY for inline onclick in Loadout/Menu
  window.handleWatchGemsAd = handleWatchGemsAd;
  window.handleWatchBPAd = handleWatchBPAd;

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      delete window.handleWatchGemsAd;
      delete window.handleWatchBPAd;
    };
  }, []);

  const start=(m:Mode)=>{
    ui();
    eng()?.setShields(loadout.shields ?? 0);
    // Apply layout preference before starting gameplay
    eng()?.applyLayout(loadout.layout);
    // Show interstitial before starting a new run (except versus)
    if(m!=="versus" && !loadout.noAds) showInterstitial().catch(console.error);
    if(m==="campaign") eng()?.startCampaign();
    else if(m==="survival") eng()?.startSiegeSwarm();
    else if(m==="daily") eng()?.startChallenge(getChallenge("daily"));
    else if(m==="weekly") eng()?.startChallenge(getChallenge("weekly"));
    else if(m==="versus") setDuelPrompt(true);
  };

  const startVersusRound=(difficulty?:DuelDifficulty)=>{
    const e = eng(); if(!e) return;
    let l = loadout;
    if (difficulty) {
      l = { ...loadout, duelDifficulty: difficulty };
      setLoadoutState(l); saveLoadout(l);
    }
    e.setSkins(l.paddle, l.ball);
    versusCleanupRef.current?.();
    versusRef.current = startVersus(l, e.sfx);
    versusHoldRef.current = false;
    versusEndRef.current = false;
    setScreen("playing");
    setupVersusLoop();
  };

  const setupVersusLoop=()=>{
    const cnv = versusCanvasRef.current; if(!cnv) return;
    const ctx = cnv.getContext("2d"); if(!ctx) return;
    const dpr = Math.min(window.devicePixelRatio||1, 2);
    cnv.width = W * dpr; cnv.height = H * dpr;
    ctx.setTransform(dpr,0,0,dpr,0,0);
    // input tracking
    const input = { x: null as number | null, click: false, left: false, right: false };
    const onMove = (clientX: number) => {
      const rect = cnv.getBoundingClientRect();
      if (rect.width <= 0) return;
      input.x = ((clientX - rect.left)/rect.width) * W;
    };
    const onClick = () => { input.click = true; };
    const onMouseMove = (e: MouseEvent) => {
      input.left = false;
      input.right = false;
      onMove(e.clientX);
    };
    const onTouchMove = (e: TouchEvent) => { e.preventDefault(); if(e.touches.length>0) onMove(e.touches[0].clientX); };
    const onTouchStart = (e: TouchEvent) => { onClick(); if(e.touches.length>0) onMove(e.touches[0].clientX); };
    const onKey = (ke: KeyboardEvent) => {
      const vs = versusRef.current; if(!vs) return;
      if (ke.code === "Space") {
        if (!ke.repeat) input.click = true;
        ke.preventDefault();
      }
      if (ke.code === "KeyA" || ke.code === "ArrowLeft") { input.x = null; input.left = true; ke.preventDefault(); }
      if (ke.code === "KeyD" || ke.code === "ArrowRight") { input.x = null; input.right = true; ke.preventDefault(); }
      if (ke.code === "KeyP" || ke.code === "Escape") {
        ke.preventDefault();
        versusCleanupRef.current?.();
        versusRef.current = null;
        setScreen("menu");
      }
      if (ke.code === "KeyM") { toggleMute(); }
    };
    const onKeyUp = (ke: KeyboardEvent) => {
      if (ke.code === "KeyA" || ke.code === "ArrowLeft") input.left = false;
      if (ke.code === "KeyD" || ke.code === "ArrowRight") input.right = false;
    };
    cnv.addEventListener("mousemove", onMouseMove);
    cnv.addEventListener("mousedown", onClick);
    cnv.addEventListener("touchmove", onTouchMove, { passive:false });
    cnv.addEventListener("touchstart", onTouchStart, { passive:true });
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKeyUp);

    const cleanup = () => {
      cancelAnimationFrame(versusFrame.current);
      cnv.removeEventListener("mousemove", onMouseMove);
      cnv.removeEventListener("mousedown", onClick);
      cnv.removeEventListener("touchmove", onTouchMove);
      cnv.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKeyUp);
    };
    versusCleanupRef.current = cleanup;

    versusLast.current = performance.now();
    const loop = (now: number) => {
      const vs = versusRef.current; if(!vs) return;
      const dt = Math.min(0.033, (now - versusLast.current)/1000);
      versusLast.current = now;
      if (versusHoldRef.current) {
        // Soft freeze: skip simulation while the BACK dialog is open
        input.click = false;
      } else {
        try {
          updateVersus(vs, dt, input);
        } catch (err) { console.error(err); }
        input.click = false;
      }
      drawVersus(ctx, vs);
      if (vs.ended && !versusEndRef.current) {
        versusEndRef.current = true;
        // Duel records are score-only: no BP and no Duel match counter in Loadout.
        endVersus(vs); // finalize the match outcome before showing the result screen
        setHs(prev => { const next = { ...prev, v: Math.max(prev.v ?? 0, Math.floor(vs.player.score)) }; saveHs(next); return next; });
        cleanup();
        // Show the end screen by switching "playing" -> a special view
        // We simulate this by setting a "versus-end" state via loadout + a flag
        setScreen("menu");
        // show modal immediately
        setTimeout(()=>{
          (window as unknown as { __bbShowEnd?: boolean }).__bbShowEnd = true;
          // re-render via custom event
          window.dispatchEvent(new CustomEvent("bb-vs-end"));
        }, 50);
      }
      if (!vs.ended) versusFrame.current = requestAnimationFrame(loop);
    };
    cancelAnimationFrame(versusFrame.current);
    versusFrame.current = requestAnimationFrame(loop);

    return cleanup;
  };

  const isNewHigh= !!stats && stats.score>0 && ((stats.mode==="campaign"||stats.mode==="custom")? stats.score>=hs.c : stats.mode==="survival"? stats.score>=hs.s : stats.mode==="daily"? stats.score>= (hs.d??0) : stats.score>= (hs.w??0));
  // Versus end modal trigger via the loop signal
  const [showVersusEnd, setShowVersusEnd] = useState(false);
  useEffect(() => {
    const onEnd = () => setShowVersusEnd(true);
    window.addEventListener("bb-vs-end", onEnd);
    return () => window.removeEventListener("bb-vs-end", onEnd);
  }, []);

  // Listen for gem rewards from rewarded ads
  useEffect(() => {
    const onGemReward = (e: CustomEvent) => {
      const gems = e.detail?.gems;
      if (gems && gems > 0) {
        handleGems(gems);
      }
    };
    window.addEventListener("bb-gem-reward", onGemReward as EventListener);
    return () => window.removeEventListener("bb-gem-reward", onGemReward as EventListener);
  }, [handleGems]);

  // Reward grantor is showRewardedAd() in ads/index.ts — it handles single-settlement,
  // transactionId deduping, and verified-only granting. Do NOT grant here in a
  // separate event listener; that would allow double-revive when both paths fire.
  // The old bb-rewarded-ad-earned listener here was redundant with the settle
  // logic in showRewardedAd and caused extra-life double-revives.

  // UI state for extra-life ad button
  const [extraLifeAdState, setExtraLifeAdState] = useState<"idle"|"loading"|"earned"|"unavailable">("idle");
  const [extraLifeError, setExtraLifeError] = useState<string|null>(null);

  // Request skill charge ad for LevelClear screen
  const requestSkillChargeAd = useCallback((skillId: string) => {
    const engine = eng();
    if (!engine || engine.screen !== "levelclear") return;
    if (engine.mode !== "campaign" && engine.mode !== "survival") return;
    if (rewardedToday() >= REWARDED_DAILY_CAP) return;
    showSkillChargeAd((result) => {
      if (result.status === "earned") {
        countRewardedWatch();
        const nextCharges = {...loadout.skillCharges, [skillId]: (loadout.skillCharges?.[skillId] ?? 0) + 1};
        setLoadoutState({...loadout, skillCharges: nextCharges});
        saveLoadout({...loadout, skillCharges: nextCharges});
        engine.applySkillCharges(nextCharges);
      }
    }, skillId);
  }, [loadout.skillCharges]);

  const requestExtraLifeAd = () => {
    const e = eng();
    if (!e) return;
    // Allow extra life on both gameover and levelclear screens
    if (e.screen !== "gameover" && e.screen !== "levelclear") return;
    if (e.mode !== "campaign" && e.mode !== "survival") return;
    if (rewardedToday() >= REWARDED_DAILY_CAP) return;
    setExtraLifeAdState("loading");
    showExtraLifeAd((result) => {
      if (result.status === "earned") {
        countRewardedWatch();
        const e = eng();
        if (e) e.reviveLife();
        setExtraLifeAdState("earned");
        setExtraLifeError(null);
      } else if (result.status === "unavailable") {
        setExtraLifeAdState("unavailable");
        setExtraLifeError("Ad not available. Try again later.");
      } else {
        setExtraLifeAdState("idle");
        setExtraLifeError("Ad was not completed.");
      }
    });
  };

  return (
    <div className="w-full h-full bg-void font-ui text-ink select-none overflow-hidden relative" style={{width:"100vw", height:"100dvh"}}>
        {MOBILE ? (
            // Mobile: centered stage, aspect preserved (never stretched),
            // width-fit with height capped at 100dvh → letterbox bands on tall phones
            <div className="absolute inset-0 flex items-center justify-center">
                <div className="relative" style={{width: `min(100vw, calc(100dvh * ${W / H}))`, aspectRatio: `${W}/${H}`}}>
                    <canvas ref={canvasRef} className="w-full h-full block" style={{display: versusRef.current ? "none" : "block"}}/>
                    <canvas ref={versusCanvasRef} className="w-full h-full block" style={{display: versusRef.current ? "block" : "none"}}/>
                </div>
            </div>
        ) : (
            // Desktop: canvas fills viewport (unchanged)
            <>
                <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block" style={{display: versusRef.current ? "none" : "block"}}/>
                <canvas ref={versusCanvasRef} className="absolute inset-0 w-full h-full block" style={{display: versusRef.current ? "block" : "none"}}/>
            </>
        )}
        <div className="absolute inset-0 scanlines pointer-events-none opacity-50"/>
        <div className="absolute inset-0 crt-vignette pointer-events-none"/>

        {importBanner && screen==="menu" && !builderOpen && !loadoutOpen && (
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 bg-[#0b1022] border border-neon px-4 py-2 flex items-center gap-3">
            <span className="font-pixel text-[7px] text-neon">CUSTOM MAP DETECTED</span>
            <button onClick={()=>{ const code=importBanner; setBuilderCells(null); setBuilderOpen(true); setImportBanner(null); setTimeout(()=>{ const el=document.querySelector<HTMLInputElement>('input[placeholder=\"paste code...\"]'); if(el){ el.value=code; el.dispatchEvent(new Event("change",{bubbles:true})); }},100); }} className="font-pixel text-[7px] bg-neon text-black px-2 py-1 cursor-pointer">OPEN BUILDER</button>
            <button onClick={()=>{ const code=importBanner; eng()?.startCustom(code); setImportBanner(null); }} className="font-pixel text-[7px] bg-fire text-white px-2 py-1 cursor-pointer">PLAY NOW</button>
            <button onClick={()=>setImportBanner(null)} className="font-pixel text-[7px] text-dim cursor-pointer">✕</button>
          </div>
        )}

        {screen==="playing" && !versusRef.current && (
          <>
            <button onClick={openBack} className="absolute top-2 left-2 z-10 flex items-center gap-1.5 font-pixel text-[7px] bg-[#0b1022]/90 border border-line text-dim hover:text-ink hover:border-dim px-2.5 py-1.5 backdrop-blur cursor-pointer transition-colors"><IconBack/> BACK</button>
            <div className="absolute top-2 left-1/2 -translate-x-1/2 z-10 pointer-events-none">
              <div className="font-pixel text-[6px] bg-black/60 border border-line/60 text-dim px-3 py-1.5 backdrop-blur flex items-center gap-2">
                {eng()?.mode==="campaign"? `LV ${eng()?.level??1}/100` : eng()?.mode==="survival"? `SIEGE PH ${eng()?.phase??1}` : eng()?.mode==="daily"? `DAILY` : eng()?.mode==="weekly"? `WEEKLY` : `CUSTOM`}
                <span className="opacity-40">|</span><span className="text-ink capitalize">{eng()?.mode}</span>
                {(eng()?.mode==="daily"||eng()?.mode==="weekly") && eng()?.challengeTimeLeft!=null && eng()?.challenge?.timeLimit ? <span className="text-flame">⏱ {Math.ceil(eng()!.challengeTimeLeft!)}s</span> : null}
                              </div>
            </div>
            {(eng()?.mode==="daily"||eng()?.mode==="weekly") && eng()?.challengeTimeLeft!=null && (
              <div className="absolute top-10 left-1/2 -translate-x-1/2 z-10 pointer-events-none">
                <div className="w-[220px] h-2 bg-black/60 border border-line overflow-hidden">
                  <div className="h-full bg-ember transition-all" style={{width:`${Math.max(0, (eng()!.challengeTimeLeft! / eng()!.challenge!.timeLimit!)*100)}%`}}/>
                </div>
              </div>
            )}
            {/* Skill Charge Buttons — shown when player has purchased charges */}
            {(loadout.skillCharges && Object.values(loadout.skillCharges).some(v=>v>0)) && (
              <div className="absolute z-10 flex flex-col gap-1.5 pointer-events-auto bottom-3 left-3">
                {SKILL_DEFS.map(s=>{
                  const charges = loadout.skillCharges?.[s.id] ?? 0;
                  if(charges <= 0) return null;
                  return (
                    <button
                      key={s.id}
                      onClick={()=>{
                        const next = {...loadout.skillCharges};
                        next[s.id] = (next[s.id] ?? 0) - 1;
                        setLoadoutState({...loadout, skillCharges: next});
                        saveLoadout({...loadout, skillCharges: next});
                        eng()?.applySkillCharges(next);
                        eng()?.applyPower(s.id as PowerKind);
                      }}
                      className="w-[44px] h-[44px] flex items-center justify-center border-2 cursor-pointer transition-all bg-[#0b1022]/95 backdrop-blur hover:scale-105 rounded-full box-border"
                      style={{
                        borderColor: s.color,
                        boxShadow: `0 0 8px ${s.color}40`,
                        backgroundColor: s.color + "33"
                      }}
                      aria-label={`${s.name} ×${charges}`}
                      title={`${s.name} ×${charges}`}
                    >
                      <span className="font-pixel text-[9px]" style={{color:s.color}}>{s.tag}</span>
                      <span className="absolute -top-1 -right-1 font-pixel text-[7px] text-neon bg-[#0b1022]/90 rounded-full px-1 min-w-[12px] text-center">{charges}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}

        {screen==="playing" && versusRef.current && (
          <>
            <button onClick={openBack} className="absolute top-2 left-2 z-10 flex items-center gap-1.5 font-pixel text-[7px] bg-[#0b1022]/90 border border-line text-dim hover:text-ink hover:border-dim px-2.5 py-1.5 backdrop-blur cursor-pointer transition-colors"><IconBack/> BACK</button>
            <button onClick={toggleMute} title={muted ? "Unmute Duel audio" : "Mute Duel audio"} className="absolute top-2 right-2 z-10 flex items-center gap-1.5 font-pixel text-[7px] bg-[#0b1022]/90 border border-line text-dim hover:text-ink hover:border-neon px-2.5 py-1.5 backdrop-blur cursor-pointer transition-colors"><IconSound off={muted}/>{muted ? "SOUND OFF" : "SOUND ON"}</button>
          </>
        )}

        {builderOpen ? <Builder
          onClose={()=>setBuilderOpen(false)}
          engineRef={engineRef}
          initialCells={builderCells ?? undefined}
          initialDimensions={builderDimensions ?? undefined}
          onBackToMenu={()=>{
            ui();
            eng()?.toMenu();
            setBuilderOpen(false);
            setBuilderCells(null);
            setBuilderDimensions(null);
          }}
        /> :
         loadoutOpen ? <Loadout loadout={loadout} onChange={(l)=>{ setLoadoutState(l); saveLoadout(l); }} onClose={()=>setLoadoutOpen(false)} handleWatchGemsAd={handleWatchGemsAd} handleWatchBPAd={handleWatchBPAd} layout={loadout.layout}/> :
          <>
            {screen==="menu" && <Menu hs={hs} muted={muted} onStart={start} onMute={toggleMute} onBuilder={()=>{ setBuilderCells(null); setBuilderOpen(true); }} onLoadout={()=>setLoadoutOpen(true)} onDuelPrompt={()=>setDuelPrompt(true)} onWatchGemsAd={handleWatchGemsAd} onWatchBPAd={handleWatchBPAd} onOpenSettings={()=>setSettingsOpen(true)} onOpenAccount={()=>setAccountOpen(true)} layout={loadout.layout} campaignSavedLevel={campaignSavedLevel} campaignBp={loadout.bp} campaignGems={loadout.gems} onStartNewCampaign={()=>{ clearCampaignProgress(); setCampaignSavedLevel(null); startCampaignRun(1); }} onContinueCampaign={continueCampaign}/>}
            {screen==="paused" && <Paused muted={muted} onResume={()=>{ui(); eng()?.togglePause();}} onRetry={()=>{ui(); eng()?.retry();}} onMenu={()=>{ui(); eng()?.toMenu();}} onMute={toggleMute}/>}
            {screen==="levelclear" && stats && (
          <LevelClear
            stats={stats}
            onNext={()=>{ui(); eng()?.nextLevel();}}
            onSkillCharge={()=>{
              const firstSkill = SKILL_DEFS[0];
              if (loadout.skillCharges?.[firstSkill.id] < MAX_SKILL_CHARGES) {
                requestSkillChargeAd(firstSkill.id);
              }
            }}
            onExtraLife={requestExtraLifeAd}
            skillChargeState={loadout.skillCharges && loadout.skillCharges[SKILL_DEFS[0].id] > 0 ? "idle" : "idle"}
            extraLifeState={extraLifeAdState}
            extraLifeError={extraLifeError}
          />
        )}
            {screen==="gameover" && stats && <GameOver stats={stats} isHigh={isNewHigh} onRetry={()=>{ui(); eng()?.retry();}} onMenu={()=>{ui(); eng()?.toMenu();}} onExtraLife={requestExtraLifeAd} extraLifeState={extraLifeAdState} extraLifeError={extraLifeError}/>}
            {screen==="victory" && stats && <Victory stats={stats} onRetry={()=>{ui(); eng()?.retry();}} onMenu={()=>{ui(); eng()?.toMenu();}}/>}
          </>
        }

        {(screen==="menu"||screen==="paused") && !builderOpen && !loadoutOpen && !duelPrompt && !settingsOpen && (
          <>
          </>
        )}
        {settingsOpen && <Settings muted={muted} onMute={toggleMute} onClose={()=>setSettingsOpen(false)} layout={loadout.layout} onLayoutChange={(newLayout) => { const next = {...loadout, layout: newLayout}; setLoadoutState(next); saveLoadout(next); }} paddleSens={loadout.paddleSens} onPaddleSensChange={(v)=>{ const next={...loadout, paddleSens: v}; setLoadoutState(next); saveLoadout(next); }} paddleYOff={loadout.paddleYOff} onPaddleYOffChange={(v)=>{ const next={...loadout, paddleYOff: v}; setLoadoutState(next); saveLoadout(next); }}/>}
        {accountOpen && <CloudAccountPanel
          getLocalSnapshot={() => ({schemaVersion:1, loadout:{...loadout}, highScores:{...hs}})}
          applyCloudSnapshot={(cloud:CloudSnapshot)=>{
            const nextLoadout={...loadout,...cloud.loadout};
            setLoadoutState(nextLoadout); saveLoadout(nextLoadout);
            const nextHs={...loadHs(),...cloud.highScores};
            setHs(nextHs);
            try { for(const [key,value] of Object.entries(nextHs)) if(value!==undefined) localStorage.setItem(`bb_hs_${key}`,String(value)); } catch {}
          }}
          onClose={()=>setAccountOpen(false)}
        />}

        {confirmExit && (
          <Backdrop>
            <div className="panel-arcade anim-pop p-7 w-[400px] flex flex-col items-center gap-4">
              <h2 className="font-pixel text-[16px] text-blood">EXIT TO MENU?</h2>
              <p className="font-ui text-[12px] text-dim text-center">Your current run will be lost. Progress in Campaign and Siege is not saved mid-run.</p>
              <div className="flex gap-3 w-full">
                <ABtn color="ghost" onClick={closeBack} className="flex-1 justify-center">KEEP PLAYING</ABtn>
                <ABtn color="fire" onClick={exitFromBack} className="flex-1 justify-center"><IconHome/> EXIT</ABtn>
              </div>
            </div>
          </Backdrop>
        )}

        {duelPrompt && (
          <DuelPrompt
            loadout={loadout}
            onPick={(d)=>{ setDuelPrompt(false); startVersusRound(d); }}
            onClose={()=>setDuelPrompt(false)}
          />
        )}

        {showVersusEnd && versusRef.current && (
          <VersusEnd
            state={versusRef.current}
            onRematch={()=>{ setShowVersusEnd(false); startVersusRound(); }}
            onMenu={()=>{ setShowVersusEnd(false); versusCleanupRef.current?.(); versusRef.current=null; setScreen("menu"); }}
          />
        )}
      </div>
  );
}
