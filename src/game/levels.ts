import type { Brick, BrickKind, BossId, ChallengeSpec, BuilderCell, Quest, MapId } from "./core";
import { W, chance, seededRng, BOSSES, bossForLevel, decodeBuilder } from "./core";
import type { DDAAdjustments } from "./dda";

const M = 48;
const GAP = 6;
const GRIDW = W - M * 2;

const cellW = (cols: number) => (GRIDW - GAP * (cols - 1)) / cols;
const colX = (cols: number, c: number) => M + c * (cellW(cols) + GAP);

const ROWS: [string, string][] = [
  ["#ff4d6d", "#8f1d38"],
  ["#ff9d2e", "#9c5a12"],
  ["#ffd23e", "#9c8012"],
  ["#58ff9b", "#1f8f4f"],
  ["#3ef2ff", "#157a8f"],
];

const C = {
  poison: ["#a83bff", "#4d0f8f"],
  cursed: ["#7a2fd0", "#2a0f4d"],
  armor: ["#6a7488", "#333b4d"],
  boss: ["#ff3d3d", "#7a1220"],
  spitter: ["#ff5a3d", "#8f2412"],
  sniper: ["#c44dff", "#5e1a8f"],
  shielder: ["#8a93a8", "#454d61"],
  suicide: ["#ff9d2e", "#8f5a12"],
  healer: ["#58ff9b", "#1f8f4f"],
} as const;

const BOSS_COLORS: Record<BossId,[string,string]> = {
  titan: ["#ff3d3d","#7a1220"],
  viper: ["#c44dff","#4a1070"],
  matriarch: ["#58ff9b","#1a6b3a"],
  colossus: ["#ff9d2e","#7a4010"],
  eclipse: ["#3ef2ff","#0a4a66"],
  prism: ["#7ef0ff","#15607a"],
  glitch: ["#ff2ea6","#5e0a38"],
};

export function B(x:number,y:number,w:number,h:number,kind:BrickKind,hp:number,color:string,edge:string): Brick {
  return { x,y,w,h,hp,maxHp:hp,kind,armor:false,cursed:false,dead:false,row:0,col:0,flash:0,seed:Math.random()*10,cool:2+Math.random()*4,move:null,color,edge };
}

export interface LevelDef { name: string; bricks: Brick[]; map?: MapId; }

export const CAMPAIGN_LEVELS = 100;
export const LEVEL_NAMES = [
  "THE BASICS",        // 1
  "THE DIAMOND",       // 2
  "THE FORTRESS",      // 3
  "MOVING WALLS",      // 4
  "PRISM SENTINEL",    // 5  BOSS
  "THE MINEFIELD",     // 6
  "GUN BATTERY",       // 7
  "THE LABYRINTH",     // 8
  "HIVE OUTBREAK",     // 9
  "THE GLITCH KING",   // 10 BOSS
  "NEON ABYSS",        // 11
  "CHROMATIC MAZE",    // 12
  "ECHO CHAMBER",      // 13
  "SOLAR FLARE",       // 14
  "TITAN'S WRATH",     // 15 BOSS
  "VOID RIFT",         // 16
  "QUANTUM SHIFT",     // 17
  "PHANTOM ZONE",      // 18
  "ASTEROID BELT",     // 19
  "VIPER'S NEST",      // 20 BOSS
  "CRYSTAL CAVERNS",   // 21
  "MAGMA CORE",        // 22
  "FROSTBITE PEAKS",   // 23
  "TEMPEST SEA",       // 24
  "MATRIARCH'S LAIR",  // 25 BOSS
  "IRON FORTRESS",     // 26
  "SHADOW REALM",      // 27
  "PLASMA CONDUIT",    // 28
  "GRAVITY WELL",      // 29
  "COLOSSUS THRONE",   // 30 BOSS
  "TIME DILATION",     // 31
  "ENTROPY VOID",      // 32
  "NEBULA DRIFT",      // 33
  "SINGULARITY EDGE",  // 34
  "ECLIPSE HORIZON",   // 35 BOSS
  "STARDUST MEMORY",   // 36
  "COMET TAIL",        // 37
  "PULSAR BEAT",       // 38
  "QUASAR GLARE",      // 39
  "PRISM CITADEL",     // 40 BOSS
  "GLITCH MATRIX",     // 41
  "DATA STORM",        // 42
  "CODE FRAGMENTS",    // 43
  "RECURSIVE LOOP",    // 44
  "THE NULL POINTER",  // 45 BOSS
  "BYTE BARRAGE",      // 46
  "LOGIC GATES",       // 47
  "MEMORY LEAK",       // 48
  "STACK OVERFLOW",    // 49
  "KERNEL PANIC",      // 50 BOSS
  "ZENITH SPIRE",      // 51
  "NADIR DEPTHS",      // 52
  "APEX PREDATOR",     // 53
  "OMEGA POINT",       // 54
  "TITAN REBORN",      // 55 BOSS
  "VIPER ASCENDANT",   // 56
  "MATRIARCH'S CROWN", // 57
  "COLOSSUS PRIME",    // 58
  "ECLIPSE ETERNAL",   // 59
  "PRISM ABSOLUTE",    // 60 BOSS
  "GLITCH SOVEREIGN",  // 61
  "VOID MONARCH",      // 62
  "NEBULA EMPEROR",    // 63
  "SINGULARITY LORD",  // 64
  "END OF ALL THINGS", // 65 BOSS
  "NEW GAME +1",       // 66
  "NEW GAME +2",       // 67
  "NEW GAME +3",       // 68
  "NEW GAME +4",       // 69
  "ASCENDANT",         // 70 BOSS
  "TRANSCENDENT",      // 71
  "ETERNAL RETURN",    // 72
  "INFINITE LOOP",     // 73
  "BEYOND TIME",       // 74
  "THE FINAL BOSS",    // 75 BOSS
  "POST-GAME 1",       // 76
  "POST-GAME 2",       // 77
  "POST-GAME 3",       // 78
  "POST-GAME 4",       // 79
  "TRUE ENDING",       // 80 BOSS
  "NEW DAWN",          // 81
  "SECOND SUN",        // 82
  "THIRD EYE",         // 83
  "FOURTH WALL",       // 84
  "FIFTH ELEMENT",     // 85 BOSS
  "SIXTH SENSE",       // 86
  "SEVENTH HEAVEN",    // 87
  "EIGHTH WONDER",     // 88
  "NINTH CIRCLE",      // 89
  "TENTH DIMENSION",   // 90 BOSS
  "ELEVENTH HOUR",     // 91
  "TWELFTH NIGHT",     // 92
  "THIRTEENTH FLOOR",  // 93
  "FOURTEENTH GATE",   // 94
  "FIFTEENTH REALM",   // 95 BOSS
  "SIXTEENTH NOTE",    // 96
  "SEVENTEENTH SOUL",  // 97
  "EIGHTEENTH KEY",    // 98
  "NINETEENTH DOOR",   // 99
  "HUNDREDTH VICTORY", // 100 BOSS
];

// original 1-4
function level1(): LevelDef { const bricks:Brick[]=[]; const cols=8; const w=cellW(cols); for(let r=0;r<5;r++) for(let c=0;c<cols;c++){const p=ROWS[r%ROWS.length]; const b=B(colX(cols,c),92+r*28,w,22,"normal",1,p[0],p[1]); b.row=r;b.col=c; bricks.push(b);} return {name:LEVEL_NAMES[0],bricks}; }
function level2(): LevelDef { const bricks:Brick[]=[]; const cols=9; const w=cellW(cols); for(let r=0;r<9;r++) for(let c=0;c<cols;c++){ if(Math.abs(c-4)+Math.abs(r-4)>4) continue; const poison=(c+r)%7===0; const p=poison?C.poison:ROWS[r%ROWS.length]; const b=B(colX(cols,c),84+r*25,w,19,poison?"poison":"normal",1,p[0],p[1]); b.row=r;b.col=c; bricks.push(b);} return {name:LEVEL_NAMES[1],bricks}; }
function level3(): LevelDef { const bricks:Brick[]=[]; const cols=10; const rows=7; const w=cellW(cols); for(let r=0;r<rows;r++) for(let c=0;c<cols;c++){ const ring=r===0||r===rows-1||c===0||c===cols-1; let skip=false; if(r===rows-1&&(c===4||c===5))skip=true; if((c===0||c===cols-1)&&r===3)skip=true; if(ring&&!skip){const b=B(colX(cols,c),86+r*28,w,22,"suicide",1,C.suicide[0],C.suicide[1]); b.armor=false;b.row=r;b.col=c; bricks.push(b);} else if(!ring){const strong=r===2||r===3; const p=strong?ROWS[1]:ROWS[3]; const b=B(colX(cols,c),86+r*28,w,22,"normal",strong?2:1,p[0],p[1]); b.row=r;b.col=c; bricks.push(b);} } return {name:LEVEL_NAMES[2],bricks}; }
function level4(): LevelDef { const bricks:Brick[]=[]; const cols=10; const w=cellW(cols); for(const c of [2,6]) for(let r=0;r<6;r++){ const p=ROWS[c===2?0:4]; const b=B(colX(cols,c),118+r*28,w,22,"normal",1,p[0],p[1]); b.row=r;b.col=c; b.move={baseY:118+r*28,amp:44,speed:1.15,ph:c===2?0:Math.PI}; bricks.push(b);} for(const [c,r] of [[4,2],[5,2],[4,4],[5,4]]){const p=ROWS[2]; const b=B(colX(cols,c),118+r*28,w,22,"normal",2,p[0],p[1]); b.row=r;b.col=c; bricks.push(b);} return {name:LEVEL_NAMES[3],bricks}; }
function level5(): LevelDef { const bricks:Brick[]=[]; const cols=10; const w=cellW(cols); for(let r=0;r<6;r++) for(let c=0;c<cols;c++){ const cursed=chance(0.5); const hp=chance(0.25)?2:1; const p=cursed?C.cursed:ROWS[r%ROWS.length]; const b=B(colX(cols,c),88+r*28,w,22,"normal",hp,p[0],p[1]); b.cursed=cursed; b.row=r;b.col=c; bricks.push(b);} return {name:LEVEL_NAMES[4],bricks}; }

// generic boss builder
export function buildBossLevel(level:number, bossId?: BossId, adjustments?: DDAAdjustments): LevelDef {
  const bricks:Brick[]=[];
  const def = bossForLevel(level);
  const id = bossId ?? def.id;
  const colsInfo = BOSS_COLORS[id] ?? C.boss;
  const baseHp = Math.min(95, (BOSSES[id]?.baseHp ?? 120) + Math.floor(level/5)*18 + (level%5)*4);
  const hp = Math.floor(baseHp * (adjustments?.bossHpMult ?? 1.0));
  const boss = B(W/2 - 190, 96, 380, 62, "boss", hp, colsInfo[0], colsInfo[1]);
  (boss as any).bossId = id;
  boss.cool = 2.2;
  bricks.push(boss);
  const cols=10; const w=cellW(cols);
  // side turrets depend on boss
  if(id==="titan"||id==="eclipse"){
    for(const c of [2,7]){ const b=B(colX(cols,c),208,w,18,"spitter",3,C.spitter[0],C.spitter[1]); b.move={baseY:208,amp:18,speed:0.9,ph:c*1.2}; bricks.push(b); }
  }
  // Viper's signature is a rain attack, not sniper bullets or sniper turrets.
  if(id==="eclipse"){
    for(const c of [1,8]){ const b=B(colX(cols,c),206,w,20,"sniper",1,C.sniper[0],C.sniper[1]); bricks.push(b); }
  }
  if(id==="matriarch"||id==="eclipse"){
    for(const c of [3,6]){ const b=B(colX(cols,c),212,w,18,"healer",3,C.healer[0],C.healer[1]); bricks.push(b); }
  }
  // filler normal bricks
  for(const c of [1,4,6,8]){ const b=B(colX(cols,c),236,w,22,"normal",2,ROWS[1][0],ROWS[1][1]); bricks.push(b); }
  // armor pylons for titan/colossus
  if(id==="titan"||id==="colossus"){
    for(const c of [0,9]){ const b=B(colX(cols,c),96,w,62,"armor",9999,C.armor[0],C.armor[1]); b.armor=true; bricks.push(b); }
  }
  // shielder ring for matriarch
  if(id==="matriarch"){
    for(const c of [0,9]){ const b=B(colX(cols,c),110,w,36,"shielder",4,C.shielder[0],C.shielder[1]); bricks.push(b); }
  }
  // Helper bricks that respawn when the player hits them — they drop helpful powerups
  // to help players defeat the boss. These are separate from the boss and turrets.
  const helperRows = [266, 296, 326]; // three rows of respawning helpers (start below the filler bricks at y=236 h=22; amp=8 keeps them clear)
  for(let r=0;r<helperRows.length;r++){
    for(let c=0;c<cols;c++){
      if(chance(0.55)) continue; // gaps so the board isn't solid
      const roll=Math.random();
      let kind:BrickKind="normal"; let p:[string,string]=ROWS[r%ROWS.length]; let hp=1;
      // Mostly normal bricks that drop helpful powerups; some shooters for variety
      if(roll<0.18){ kind="normal"; p=[...ROWS[r%ROWS.length]] as any; hp=chance(0.4)?2:1; }
      else if(roll<0.30){ kind="healer"; p=[...C.healer] as any; hp=2; }
      else if(roll<0.42){ kind="shielder"; p=[...C.shielder] as any; hp=2; }
      else if(roll<0.52){ kind="spitter"; p=[...C.spitter] as any; hp=1; }
      else if(roll<0.60){ kind="suicide"; p=[...C.suicide] as any; hp=1; }
      else { kind="normal"; p=[...ROWS[(r+1)%ROWS.length]] as any; hp=chance(0.3)?2:1; }
      const b=B(colX(cols,c), helperRows[r], w, 20, kind, hp, p[0], p[1]);
      b.cursed = chance(0.25); // cursed bricks drop helpful powerups when broken
      if(b.cursed){ b.color=C.cursed[0]; b.edge=C.cursed[1]; }
      b.move={baseY:helperRows[r], amp:8, speed:0.5+r*0.15, ph:c*0.8};
      bricks.push(b);
    }
  }
  return { name: `${def.name} — LV ${level}`, bricks };
}

// --- Levels 6-9: escalating difficulty -------------------------------------
function level7(): LevelDef { // GUN BATTERY — many shooters
  const bricks:Brick[]=[]; const cols=10; const w=cellW(cols);
  for(let r=0;r<6;r++) for(let c=0;c<cols;c++){
    if(r===0 && (c%3===1)){ bricks.push(B(colX(cols,c),84,w,20,"sniper",1,C.sniper[0],C.sniper[1])); continue; }
    if(r===1 && (c%2===0)){ bricks.push(B(colX(cols,c),84+r*27,w,20,"spitter",2,C.spitter[0],C.spitter[1])); continue; }
    if(r>=2 && chance(0.72)){
      const hp=chance(0.4)?2:1; const p=ROWS[r%ROWS.length];
      const b=B(colX(cols,c),84+r*27,w,20,"normal",hp,p[0],p[1]); b.cursed=chance(0.18); if(b.cursed){b.color=C.cursed[0]; b.edge=C.cursed[1];}
      bricks.push(b);
    }
  }
  return { name: LEVEL_NAMES[6], bricks };
}
function level8(): LevelDef { // THE LABYRINTH — armor maze + shielders
  const bricks:Brick[]=[]; const cols=10; const rows=7; const w=cellW(cols);
  for(let r=0;r<rows;r++) for(let c=0;c<cols;c++){
    const wall = (r%2===1) && (c!==(r*3)%cols) && (c!==(r*3+1)%cols);
    if(wall){ const b=B(colX(cols,c),82+r*26,w,20,"armor",9999,C.armor[0],C.armor[1]); b.armor=true; bricks.push(b); continue; }
    if(r%2===0){
      const sh = chance(0.2);
      const p = sh? C.shielder : ROWS[r%ROWS.length];
      const b=B(colX(cols,c),82+r*26,w,20, sh?"shielder":"normal", sh?4:(chance(0.4)?2:1), p[0],p[1]);
      bricks.push(b);
    }
  }
  return { name: LEVEL_NAMES[7], bricks };
}
function level9(): LevelDef { // HIVE OUTBREAK — healers + suicide swarm
  const bricks:Brick[]=[]; const cols=10; const w=cellW(cols);
  for(let r=0;r<7;r++) for(let c=0;c<cols;c++){
    if(!chance(0.8)) continue;
    const t=Math.random(); let kind:BrickKind="normal"; let p:[string,string]=ROWS[r%ROWS.length]; let hp=chance(0.45)?2:1;
    if(t<0.14){ kind="suicide"; p=[C.suicide[0],C.suicide[1]]; hp=1; }
    else if(t<0.22){ kind="healer"; p=[C.healer[0],C.healer[1]]; hp=3; }
    else if(t<0.3){ kind="spitter"; p=[C.spitter[0],C.spitter[1]]; hp=2; }
    const b=B(colX(cols,c),80+r*26,w,20,kind,hp,p[0],p[1]);
    if(kind==="normal"&&chance(0.2)){ b.cursed=true; b.color=C.cursed[0]; b.edge=C.cursed[1]; }
    if(chance(0.12)) b.move={baseY:80+r*26,amp:14,speed:0.8,ph:Math.random()*6};
    bricks.push(b);
  }
  return { name: LEVEL_NAMES[8], bricks };
}

// procedural campaign beyond 6
function procLevel(n:number, adjustments?: DDAAdjustments): LevelDef {
  const rng = seededRng(n*9991+12345);
  const bricks:Brick[]=[]; const cols=10; const w=cellW(cols);
  // Higher levels pack more bricks — later levels feel denser and harder.
  const baseRows = 6 + Math.floor(rng()*3); // 6-8 (was 5-7)
  const rows = baseRows + (adjustments?.rows ?? 0);
  const startY = 84;
  // DDA adjustments with fallbacks to level-based values
  const holeChance = adjustments?.holeChance ?? (n<20 ? 0.10 : n<50 ? 0.06 : 0.03);
  const shooterBoost = (adjustments?.shooterBoost ?? 0) + (n<20 ? 0 : n<50 ? 0.05 : 0.10);
  const cursedBoost = (adjustments?.cursedBoost ?? 0) + (n<20 ? 0 : n<50 ? 0.08 : 0.15);

  for(let r=0;r<rows;r++){
    for(let c=0;c<cols;c++){
      // Fewer holes on later levels so the board stays packed.
      if(rng()<holeChance) continue;
      const roll=rng();
      let kind:BrickKind="normal"; let p:[string,string]=ROWS[Math.floor(rng()*ROWS.length)];
      // More enemy shooters on later levels.
      if(roll<0.08-shooterBoost){ kind="spitter"; p=[...C.spitter] as any; }
      else if(roll<0.14-shooterBoost){ kind="sniper"; p=[...C.sniper] as any; }
      else if(roll<0.19){ kind="shielder"; p=[...C.shielder] as any; }
      else if(roll<0.23){ kind="suicide"; p=[...C.suicide] as any; }
      else if(roll<0.26){ kind="healer"; p=[...C.healer] as any; }
      else if(roll<0.34){ p=[...C.cursed] as any; }
      // More cursed bricks on later levels — they drop helpful powerups when broken.
      const isCursed = roll>=0.26 && roll<0.34 + cursedBoost;
      const hp = rng()<0.3?2:1;
      const b=B(colX(cols,c), startY+r*27, w, 20, kind, hp, p[0], p[1]);
      if(isCursed) b.cursed=true;
      if(rng()<0.07) b.move={baseY:startY+r*27, amp: 12+rng()*18, speed:0.6+rng()*0.8, ph:rng()*Math.PI*2 };
      bricks.push(b);
    }
  }
  // add armor ring fragments occasionally
  if(n>12 && rng()<0.3){
    for(const c of [0,cols-1]){ const b=B(colX(cols,c), startY, w, 20+rows*27, "armor",9999,C.armor[0],C.armor[1]); b.armor=true; bricks.push(b); if(rng()<0.5) break; }
  }
  return { name:`SECTOR ${n} — INTRUSION`, bricks };
}

const MAP_FOR_LEVEL = {1:"void",2:"crystal",3:"nebula",4:"ice",5:"crystal",6:"factory",7:"organic",8:"volcano",9:"nebula",10:"void",15:"abyss",20:"volcano",25:"ice",30:"crystal",35:"nebula",40:"void",45:"factory",50:"organic",55:"volcano",60:"ice",65:"crystal",70:"nebula",75:"void",80:"factory",85:"organic",90:"volcano",95:"ice",100:"abyss"} as Record<number, MapId>;

export function buildLevel(n: number, adjustments?: DDAAdjustments): LevelDef {
  if(n===1) return level1();
  if(n===2) return level2();
  if(n===3) return level3();
  if(n===4) return level4();
  if(n===5) return buildBossLevel(5, "prism", adjustments);    // BOSS 1
  if(n===6) return level5();                       // minefield
  if(n===7) return level7();
  if(n===8) return level8();
  if(n===9) return level9();
  if(n===10) return buildBossLevel(10, "glitch", adjustments);  // BOSS 2 (final)
  if(n===15) return buildBossLevel(15, "titan", adjustments);
  if(n===20) return buildBossLevel(20, "viper", adjustments);
  if(n===25) return buildBossLevel(25, "matriarch", adjustments);
  if(n===30) return buildBossLevel(30, "colossus", adjustments);
  if(n===35) return buildBossLevel(35, "eclipse", adjustments);
  if(n===40) return buildBossLevel(40, "prism", adjustments);
  if(n===45) return buildBossLevel(45, "glitch", adjustments);
  if(n===50) return buildBossLevel(50, "titan", adjustments);
  if(n===55) return buildBossLevel(55, "viper", adjustments);
  if(n===60) return buildBossLevel(60, "prism", adjustments);
  if(n===65) return buildBossLevel(65, "glitch", adjustments);
  if(n===70) return buildBossLevel(70, "titan", adjustments);
  if(n===75) return buildBossLevel(75, "viper", adjustments);
  if(n===80) return buildBossLevel(80, "prism", adjustments);
  if(n===85) return buildBossLevel(85, "glitch", adjustments);
  if(n===90) return buildBossLevel(90, "titan", adjustments);
  if(n===95) return buildBossLevel(95, "viper", adjustments);
  if(n===100) return buildBossLevel(100, "glitch", adjustments); // FINAL BOSS
  if(n%5===0) return buildBossLevel(n, undefined, adjustments);
  const def=procLevel(n, adjustments); def.map=MAP_FOR_LEVEL[n] ?? (n%2===0?"nebula":"void"); return def;
}

// ---------------------------------------------------------------------------
// Daily / Weekly
// ---------------------------------------------------------------------------
export function todaySeed(kind:"daily"|"weekly"): number {
  const d=new Date();
  if(kind==="daily"){
    // yyyymmdd
    return d.getFullYear()*10000 + (d.getMonth()+1)*100 + d.getDate();
  } else {
    // iso week
    const jan1 = new Date(d.getFullYear(),0,1);
    const day = Math.floor((d.getTime()-jan1.getTime())/86400000);
    const week = Math.ceil((day + jan1.getDay()+1)/7);
    return d.getFullYear()*100 + week;
  }
}

export function getChallenge(kind:"daily"|"weekly"): ChallengeSpec {
  const seed = todaySeed(kind);
  const rng = seededRng(seed* 999983);
  const titlesDaily = ["CRIMSON HEX","NEON MAZE","ARMORED VAULT","GHOST CORRIDOR","METEOR SWARM","TITAN'S SHADOW"];
  const titlesWeekly = ["OMEGA FORTRESS","ETERNAL SIEGE","ECLIPSE RUN","VOID HEART","STARFALL PRISON"];
  const title = (kind==="daily"? titlesDaily : titlesWeekly)[Math.floor(rng()* (kind==="daily"? titlesDaily.length: titlesWeekly.length))];
  // A 4-minute clear window is the headline quest for both challenge types.
  const timeLimit = 240;
  const lives = kind==="daily" ? 3 : 2;
  const baseLevel = 4 + Math.floor(rng()*6);
  const survivalGoal = kind==="daily" ? 60 : 120;
  const brickGoal = kind==="daily" ? 40 : 60;
  const scoreGoal = kind==="daily" ? 2500 : 4500;
  const comboGoal = kind==="daily" ? 3.5 : 4.2;
  const quests: Quest[] = [
    { id:"clear4", label:"Clear the board within 4:00", type:"clear", target:240, reward:kind==="daily"?50:120 },
    { id:"survive", label:`Survive ${survivalGoal}s`, type:"survive", target:survivalGoal, reward:kind==="daily"?20:40 },
    { id:"bricks", label:`Destroy ${brickGoal} bricks`, type:"bricks", target:brickGoal, reward:kind==="daily"?25:50 },
    { id:"score", label:`Reach ${scoreGoal.toLocaleString()} score`, type:"score", target:scoreGoal, reward:kind==="daily"?25:50 },
    { id:"combo", label:`Reach combo x${comboGoal.toFixed(1)}`, type:"combo", target:comboGoal, reward:kind==="daily"?30:60 },
  ];
  return {
    id: `${kind}-${seed}`,
    title: `${kind==="daily"?"DAILY":"WEEKLY"} — ${title}`,
    subtitle: `CLEAR IN 4:00 · ${lives} LIVES · ${quests.length} QUESTS`,
    seed,
    lives,
    timeLimit,
    baseLevel,
    quests,
  };
}

export function buildChallengeLevel(spec: ChallengeSpec): LevelDef {
  const rng = seededRng(spec.seed * 13331);
  // generate a curated hard level
  const bricks:Brick[]=[]; const cols=10; const w=cellW(cols);
  const rows=6;
  for(let r=0;r<rows;r++){
    for(let c=0;c<cols;c++){
      if(rng()<0.1) continue;
      const t=rng();
      let kind:BrickKind="normal"; let p:[string,string]=ROWS[r%ROWS.length];
      let hp=1;
      if(t<0.12){ kind="spitter"; p=[...C.spitter] as any; }
      else if(t<0.20){ kind="sniper"; p=[...C.sniper] as any; }
      else if(t<0.27){ kind="shielder"; p=[...C.shielder] as any; hp=3; }
      else if(t<0.31){ kind="suicide"; p=[...C.suicide] as any; }
      else if(t<0.35){ kind="healer"; p=[...C.healer] as any; hp=3; }
      else if(rng()<0.18){ p=[...C.cursed] as any; }
      if(rng()<0.25) hp=2;
      const b=B(colX(cols,c), 88+r*26, w, 18, kind, hp, p[0], p[1]);
      if(p===C.cursed as any) b.cursed=true;
      if(rng()<0.08) b.move={baseY:88+r*26, amp:16, speed:0.9, ph:rng()*6};
      bricks.push(b);
    }
  }
  // PHASE 3 BOSS — appears in Daily/Weekly challenges with aggressive brick attacks
  // More intense than the random mini-boss, with aggressive brick attack patterns
  const bossRng = seededRng(spec.seed * 99991);
  const bossType = ["viper", "matriarch", "colossus", "eclipse", "prism", "glitch"][Math.floor(bossRng() * 6)];
  const bossColors = BOSS_COLORS[bossType as BossId] ?? ["#ff3d3d", "#7a1220"];

  const mb = B(W/2 - 100, 70, 200, 36, "boss",
    60 + Math.floor(bossRng() * 60),
    bossColors[0], bossColors[1]);
  (mb as any).bossId = bossType;
  mb.cool = 3.0; // faster attacks
  mb.maxHp = mb.hp;
  // Add aggressive movement pattern
  mb.move = {baseY: 70, amp: 30, speed: 1.2, ph: 0};
  bricks.push(mb);

  // PHASE 3 AGGRESSIVE BRICK ATTACKS — add surrounding attack formation
  // Add aggressive shooter bricks around the boss
  const attackRows = 2;
  for(let r = 0; r < attackRows; r++) {
    for(let c = 0; c < cols; c++) {
      if(rng() < 0.15) continue; // some gaps
      const t = rng();
      let kind:BrickKind = "normal";
      let p:[string,string] = ROWS[r%ROWS.length];
      let hp = 2; // higher HP for attack bricks

      // More aggressive brick types for Phase 3
      if(t < 0.25) { kind = "spitter"; p = [...C.spitter] as any; hp = 2; }
      else if(t < 0.45) { kind = "sniper"; p = [...C.sniper] as any; hp = 2; }
      else if(t < 0.60) { kind = "suicide"; p = [...C.suicide] as any; hp = 1; }
      else if(t < 0.72) { kind = "shielder"; p = [...C.shielder] as any; hp = 3; }
      else if(t < 0.80) { kind = "healer"; p = [...C.healer] as any; hp = 3; }
      else if(rng() < 0.25) { p = [...C.cursed] as any; }

      const b = B(colX(cols,c), 115 + r*24, w, 16, kind, hp, p[0], p[1]);
      if(p === C.cursed as any) b.cursed = true;
      // Aggressive movement - faster and wider
      b.move = {baseY: 115 + r*24, amp: 20, speed: 1.1, ph: c * 0.6};
      b.cool = 2.5; // faster shooting
      bricks.push(b);
    }
  }

  return { name: spec.title, bricks };
}

// ---------------------------------------------------------------------------
// Endless Survive
// ---------------------------------------------------------------------------
export function phaseName(p: number): string {
  if (p === 1) return "START";
  if (p === 2) return "STORM";
  if (p === 3) return "SIEGE";
  if (p === 4) return "MAELSTROM";
  if (p === 5) return "CATACLYSM";
  if (p === 6) return "APOCALYPSE";
  return `CHAOS+${p - 5}`;
}
export function survivalWeights(phase: number): [BrickKind, number][] {
  // Aggressive brick attacks ramp up each phase
  const w: [BrickKind, number][] = [["normal", 50], ["spitter", 12]];
  if (phase >= 2) w.push(["suicide", 15], ["sniper", 10], ["shielder", 6]);
  if (phase >= 3) w.push(["suicide", 18], ["sniper", 12], ["healer", 5], ["spitter", 10]);
  if (phase >= 4) w.push(["suicide", 22], ["sniper", 15], ["healer", 8], ["spitter", 14], ["boss", 4]);
  if (phase >= 5) w.push(["suicide", 28], ["sniper", 18], ["healer", 10], ["spitter", 18], ["boss", 6], ["spitter", 6]);
  if (phase >= 6) w.push(["suicide", 35], ["sniper", 22], ["healer", 12], ["boss", 8], ["spitter", 12]);
  return w;
}
export function standardHp(phase: number): number { return phase >= 3 ? 2 : 1; }

export const SURV_COLS = 10;
export function survivalCellW(): number { return (GRIDW - GAP * (SURV_COLS - 1)) / SURV_COLS; }
export function makeSurvivalBrick(c:number,kind:BrickKind,hp:number,y:number): Brick {
  const w=survivalCellW();
  const color = kind==="normal"? ROWS[c%ROWS.length][0] : (C as any)[kind]?.[0] ?? "#ff3d3d";
  const edge  = kind==="normal"? ROWS[c%ROWS.length][1] : (C as any)[kind]?.[1] ?? "#7a1220";
  // boss mini in survival
  if(kind==="boss"){
    const b=B(M + c*(w+GAP), y, w*2.2, 28, "boss", 30+Math.floor(Math.random()*20), "#ff3d3d","#7a1220");
    (b as any).bossId="titan"; b.w = w*1.6; b.cool=4;
    return b;
  }
  const b=B(M + c*(w+GAP), y, w, 22, kind, hp, color, edge); b.col=c; return b;
}

// Builder helpers
export function buildFromBuilderCells(cells: BuilderCell[], w:number, h:number): LevelDef {
  const bricks:Brick[]=[]; const cols=w; const cw=cellW(cols);
  for(let r=0;r<h;r++) for(let c=0;c<w;c++){
    const idx=r*w+c; const cell=cells[idx]; if(!cell||cell.kind==="empty") continue;
    const bk=cell.kind as BrickKind;
    // Determine color and edge based on brick kind and HP for normal bricks
    let color:string, e:string;
    if (bk === "normal") {
      // Map HP to normal brick colors: hp=1=NORMAL, hp=2=TOUGH x2, hp=3=REINFORC x3
      const rowIdx = cell.hp <= 1 ? 2 : cell.hp === 2 ? 1 : cell.hp >= 3 ? 0 : 2;
      color = ROWS[rowIdx][0];
      e = ROWS[rowIdx][1];
    } else if (bk === "boss") {
      const bc = (BOSS_COLORS[cell.bossId ?? "titan"] ?? C.boss) as readonly string[];
      color = bc[0];
      e = bc[1];
    } else {
      const col = C[bk as keyof typeof C]?.[0] ?? ROWS[r%ROWS.length][0];
      const edge = C[bk as keyof typeof C]?.[1] ?? ROWS[r%ROWS.length][1];
      color = col as string;
      e = edge as string;
    }
    const b=B(colX(cols,c), 86 + r*26, cw, 20, bk, cell.hp||1, color, e);
    b.armor=!!cell.armor; if(b.armor){ b.kind="armor"; b.hp=9999; }
    b.cursed=!!cell.cursed;
    if(cell.bossId) (b as any).bossId=cell.bossId;
    b.row=r; b.col=c;
    bricks.push(b);
  }
  return { name:"CUSTOM MAP", bricks };
}
export function buildFromCode(code:string): LevelDef | null {
  const decoded=decodeBuilder(code);
  if(!decoded) return null;
  return buildFromBuilderCells(decoded.cells, decoded.w, decoded.h);
}
