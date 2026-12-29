import { useEffect, useState } from "react";
import { POWERS } from "./game/core";
import type { PowerKind } from "./game/core";
import type { LayoutPreference } from "./game/versus";

/** Exhaustive: adding a PowerKind requires documenting it here too. */
export const POWER_HELP: Record<PowerKind, string> = {
  wide: "Widens your paddle for 15 seconds, making returns easier.",
  multi: "Adds three extra balls: one ball becomes four. Up to 14 balls can be active.",
  split: "Adds two extra balls: one ball splits into three. Up to 14 balls can be active.",
  slow: "Reduces ball speed by 30% for 7 seconds.",
  magnet: "Pulls a descending ball toward your paddle for 12 seconds.",
  freeze: "Almost freezes balls and enemy movement for 5 seconds.",
  life: "Adds one life, up to ten.",
  bomb: "Adds 500 score and destroys all non-armored bricks on the field.",
  sticky: "Helpful Prank Ball (ST): your next paddle catch holds the ball briefly, then releases it using paddle aim. Not the purple curse.",
  shield: "Adds three barrier charges. Shields can save you from eligible hits or missed balls; enemy shots crossing the barrier ricochet back.",
  thunder: "Ball crackles with electricity. On brick hit, flashes white-blue and chains lightning between nearby bricks.",
  toxic: "Creates a damaging cloud around an active ball for 10 seconds.",
  burst: "Sends an expanding damaging wave upward from your paddle.",
  cannon: "Fires an explosive shell upward from your paddle.",
  beam: "Fires a vertical laser that destroys non-armored bricks in its column and damages bosses.",
  drill: "Adds six drilling charges that help balls punch through brick contacts.",
  acid: "Creates a damaging acid cloud for 6 seconds.",
  chain: "Deals two damage to a chain of up to six nearby bricks.",
  meteor: "Marks six random impact sites, then strikes after a two-second warning.",
  bbomb: "Activates explosive fireball power for an extra 5 seconds.",
  tag: "Marks up to five non-armored bricks to detonate after 1.6 seconds.",
  golden: "Doubles the score from the next ten destroyed bricks.",
  armorbreaker: "Reduces armor bricks to 1 HP (or halves boss HP if present). Breaks armor vulnerability window after two hits.",
  igniter: "Immediately raises your combo chain and blasts nearby non-armored bricks.",
  hammer: "Instantly destroys up to three of the toughest non-armored bricks.",
  helper: "Adds 12 seconds to a rescue paddle above your main paddle. Repeated pickups extend its time.",
  blackhole: "One-time wipeout: pulls bricks and projectiles toward center, then collapses in a shockwave.",
  fast: "AVOID: greatly increases ball speed for 8 seconds, on top of the normal time ramp.",
  shrink: "AVOID: narrows your paddle for 10 seconds.",
  poison: "DANGER: for 12 seconds a ball touching your paddle is destroyed and can cost a life. Avoid collecting this pickup.",
  gravity: "AVOID: pulls balls downward more strongly for 10 seconds.",
  invisible: "AVOID: makes your ball nearly invisible for 7 seconds, hard to track.",
  teleport: "AVOID: TELEPORT (TP) — when the ball hits a wall it may randomly teleport to a new spot and bounce at a random angle for 7 seconds.",
  blind: "AVOID: obscures your view with a blind spot for 3 seconds.",
  invert: "AVOID: reverses your controls for 10 seconds.",
  frag: "AVOID: breaks your paddle into three lagging segments for 10 seconds, leaving awkward gaps.",
  grease: "AVOID: makes the paddle drift with slippery momentum for 9 seconds.",
  tiny: "AVOID: shrinks the paddle to 40% of its base width for 10 seconds.",
  twopaddle: "AVOID: splits your paddle into two miniature paddles with a dangerous gap for 10 seconds.",
  heavy: "AVOID: adds strong downward acceleration to the ball for 10 seconds.",
  ballshrink: "AVOID: shrinks the ball for 10 seconds, making it harder to track and catch.",
  jinx: "AVOID: dodge this purple curse orb — catching it instantly applies one random short curse (5s).",
  doomspreader: "AVOID: for 10 seconds ordinary bricks (and Duel's cursed bricks) become snipers or spitters, then revert (destroyed ones stay destroyed).",
  echo: "AVOID: for 5 seconds, the next brick you destroy replays the last curse you suffered (once). Needs a previous curse.",
  echohex: "AVOID: spawns a translucent ghost ball that drifts for 5 seconds to distract you — it cannot damage anything.",
  shifter: "AVOID: dodge this mutation curse — on catch, 5 random normal bricks permanently turn into snipers or spitters.",
  trajectory: "TRAJECTORY: Shows the ball's predicted path with a red dashed line after its next bounce. Active for one level only. Great for planning tricky angles in advance.",
  hex: "PROJECTS a hexagonal cyan barrier around your paddle that blocks 3 enemy shots and suicide fragments. Your ball passes through it freely. Clears on level end. Tap HX in Loadout to buy charges.",
};

interface LayoutCardProps {
  layout: LayoutPreference;
  onSelect: (layout: LayoutPreference) => void;
  currentLayout: LayoutPreference;
}

const LayoutCard: React.FC<LayoutCardProps> = ({ layout, onSelect, currentLayout }) => {
  const isSelected = currentLayout === layout;
  // Use neon for desktop layout, flame for mobile layout
  // Selected state uses neon, unselected uses flame for the other layout
  const isDesktop = layout === "desktop";
  const colors = isDesktop
    ? { bg: "bg-[#0b1022]", border: isSelected ? "border-neon" : "border-flame", text: isSelected ? "text-neon" : "text-flame", accent: isSelected ? "#58c9ff" : "#ff4d6d" }
    : { bg: "bg-[#0b1022]", border: isSelected ? "border-neon" : "border-flame", text: isSelected ? "text-neon" : "text-flame", accent: isSelected ? "#58c9ff" : "#ff4d6d" };

  return (
    <button
      type="button"
      onClick={() => onSelect(layout)}
      className={`w-full p-3 border-2 ${colors.border} ${colors.bg} text-left cursor-pointer transition-all hover:scale-[1.02] ${isSelected ? 'ring-2' : ''}`}
      style={{ "--tw-ring-color": colors.accent } as React.CSSProperties}
    >
      <div className="font-pixel text-[10px] text-dim mb-1">
        {layout === "desktop" ? "DESKTOP LAYOUT" : "MOBILE LAYOUT"}
        {isSelected && <span className="text-neon/70 ml-2">✓ SELECTED</span>}
      </div>
      <div className="text-[11px] text-ink mb-2">
        {layout === "desktop"
          ? "Wide-screen arrangement optimized for larger displays. More space for menus, ads, and status panels in wider viewports."
          : "Compact, mobile-friendly arrangement. Essential elements prioritized for smaller screens with proper spacing and Android safe areas."
        }
      </div>
      <div className="text-[8px] text-dim">
        {layout === "desktop"
          ? "Canvas center, menus full-width, skill charges left, ads right, status at bottom"
          : "Canvas fills screen, minimal margins, stacked elements, safe area padding"
        }
      </div>
    </button>
  );
};

export function Settings({ muted, onMute, onClose, layout, onLayoutChange, paddleSens, onPaddleSensChange, paddleYOff, onPaddleYOffChange }: {
  muted: boolean;
  onMute: () => void;
  onClose: () => void;
  layout?: LayoutPreference;
  onLayoutChange?: (layout: LayoutPreference) => void;
  paddleSens?: number;
  onPaddleSensChange?: (v: number) => void;
  paddleYOff?: number;
  onPaddleYOffChange?: (v: number) => void;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "good" | "bad">("all");
  // Track local state for layout to trigger re-renders when changed
  const [localLayout, setLocalLayout] = useState<LayoutPreference>(layout ?? "desktop");

  // Sync local state when prop changes
  useEffect(() => {
    if (layout) setLocalLayout(layout);
  }, [layout]);

  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); event.stopImmediatePropagation(); onClose(); }
      else if (["KeyP", "KeyM", "Space", "ArrowLeft", "ArrowRight", "KeyA", "KeyD"].includes(event.code)) {
        // Keep game hotkeys from unpausing the run while the player reads.
        event.stopImmediatePropagation();
      }
    };
    window.addEventListener("keydown", keys, true);
    return () => window.removeEventListener("keydown", keys, true);
  }, [onClose]);
  const entries = (Object.entries(POWERS) as [PowerKind, typeof POWERS[PowerKind]][]).filter(([key, meta]) =>
    (filter === "all" || meta.good === (filter === "good")) &&
    `${meta.name} ${meta.tag} ${POWER_HELP[key]}`.toLowerCase().includes(query.toLowerCase()));

  const handleLayoutChange = (newLayout: LayoutPreference) => {
    setLocalLayout(newLayout);
    onLayoutChange?.(newLayout);
    // Close settings after layout change - the change applies immediately
    onClose();
  };

  const currentLayout = localLayout;

  return <div role="dialog" aria-modal="true" aria-labelledby="settings-title" className="absolute inset-0 z-50 bg-[#070b18] overflow-y-auto p-3 sm:p-5 text-ink">
    <div className="max-w-[850px] mx-auto space-y-4">
      <header className="flex items-center gap-3 sticky top-0 bg-[#070b18] py-2 z-10 border-b border-line">
        <h2 id="settings-title" className="font-pixel text-[12px] sm:text-[16px] text-neon">SETTINGS & PLAYER GUIDE</h2>
        <button autoFocus type="button" onClick={onClose} className="ml-auto shrink-0 border border-line px-3 py-2 font-pixel text-[8px] cursor-pointer">BACK / ESC</button>
      </header>
      <section className="panel-arcade p-4 text-[13px] leading-relaxed">
        <h3 className="font-pixel text-[10px] text-neon mb-3">SOUND & CONTROLS</h3>
        <button type="button" onClick={onMute} aria-pressed={!muted} className="border border-neon px-4 py-2 mb-3 cursor-pointer">Sound: {muted ? "OFF" : "ON"}</button>
        <p>Move with your mouse, touch, Left/Right arrows or A/D. Click, tap or press Space to launch. P pauses; M toggles sound. This guide is available from the menu and while paused.</p>
      </section>

      <section className="panel-arcade p-4 text-[13px] leading-relaxed space-y-2">
        <h3 className="font-pixel text-[10px] text-flame mb-2">INTERFACE LAYOUT</h3>
        <p className="text-[12px] text-dim mb-3">Choose how the game interface is arranged on screen:</p>
        <div className="grid sm:grid-cols-1 gap-3 mb-2">
          <LayoutCard
            layout="desktop"
            onSelect={handleLayoutChange}
            currentLayout={currentLayout}
          />
          <LayoutCard
            layout="mobile"
            onSelect={handleLayoutChange}
            currentLayout={currentLayout}
          />
        </div>
        <p className="text-[10px] text-dim italic">Your choice is saved and applies across all devices.</p>
      </section>

      {onPaddleSensChange && (
      <section className="panel-arcade p-4 text-[13px] leading-relaxed space-y-2">
        <h3 className="font-pixel text-[10px] text-flame mb-2">PADDLE SENSITIVITY</h3>
        <p className="text-[12px] text-dim mb-3">Adjust how fast the paddle follows your input:</p>
        <div className="flex items-center gap-3 mb-2">
          <span className="font-pixel text-[8px] text-dim">0.5×</span>
          <input
            type="range"
            min="0.5"
            max="2"
            step="0.05"
            value={paddleSens ?? 1}
            onChange={(e) => onPaddleSensChange(parseFloat(e.target.value))}
            className="flex-1"
          />
          <span className="font-pixel text-[8px] text-dim">2×</span>
        </div>
        <p className="text-[10px] text-dim">Current: <span className="text-neon">{(paddleSens ?? 1).toFixed(2)}×</span></p>
      </section>
      )}

      {onPaddleYOffChange && (
      <section className="panel-arcade p-4 text-[13px] leading-relaxed space-y-2">
        <h3 className="font-pixel text-[10px] text-flame mb-2">PADDLE VERTICAL OFFSET</h3>
        <p className="text-[12px] text-dim mb-3">Move the paddle up or down (-25 to +25 pixels):</p>
        <div className="flex items-center gap-3 mb-2">
          <span className="font-pixel text-[8px] text-dim">-25px</span>
          <input
            type="range"
            min="-25"
            max="25"
            step="1"
            value={paddleYOff ?? 0}
            onChange={(e) => onPaddleYOffChange(parseInt(e.target.value))}
            className="flex-1"
          />
          <span className="font-pixel text-[8px] text-dim">+25px</span>
        </div>
        <p className="text-[10px] text-dim">Current: <span className="text-neon">{(paddleYOff ?? 0)}{(paddleYOff ?? 0) === 0 ? " (default)" : (paddleYOff ?? 0 > 0 ? " (lower)" : " (higher)")}</span></p>
      </section>
      )}

      <section className="panel-arcade p-4 text-[13px] leading-relaxed space-y-2">
        <h3 className="font-pixel text-[10px] text-flame mb-2">KNOW BEFORE YOU PLAY</h3>
        <p><strong>Siege:</strong> starts with four stationary rows. Finish an occupied row to move the remaining formation down one row and add a new top row. Simultaneous line clears cause one advance, not multiple drops. Time alone never lowers bricks.</p>
        <p><strong>Speed:</strong> all modes get a smooth +10% ball-speed increase per 30 seconds of active play, up to 2.2× the starting multiplier. Pausing stops the clock. A lost ball does not reset it; a new run does. Campaign/Siege level or phase scaling and temporary effects also apply. Non-Duel speed is capped at 860.</p>
        <p><strong>More balls:</strong> regular bricks have a 34% direct Split/Multi-Ball drop chance while only one ball remains (16% with several balls), plus the usual random rewards. After twelve eligible solo brick breaks without such a drop, a Split Ball pickup is guaranteed. You still need to catch it! Cursed/poison bricks remain dangerous. Duel retains its one-ball competitive rules.</p>
        <p><strong>Magma:</strong> survive 30 seconds without losing a life to charge a 10-second fireball. Consecutive brick hits increase your combo; paddle/wall contacts break the chain. Campaign and Siege award Block Points for destroyed bricks.</p>
        <p><strong>Safety:</strong> catch helpful pickups and dodge curses by moving away from their falling path. Use the name AND badge below, not color alone. Boss attacks can also apply curses. Duration descriptions below are for standard challenges; Duel and boss-applied durations can differ.</p>
      </section>
      <section className="panel-arcade p-4 text-[13px] leading-relaxed">
        <h3 className="font-pixel text-[10px] text-mag mb-2">BRICKS & ENEMIES</h3>
        <p>Normal bricks break when their HP runs out. Armor is indestructible by normal shots. Purple cursed bricks and poison bricks drop negative pickups. Spitters fire downward, snipers aim shots, shielders are tough, healers restore nearby enemies, and suicide bricks are explosive hazards. Bosses use telegraphed attacks and vulnerable phases; watch warning markers and keep moving.</p>
        <p className="mt-2">Loadout paddle skins are cosmetic. The original Duel ball-skin passives are separate from falling pickups: Heavy changes Duel ball speed slightly and Fortune increases Duel brick score. Skins in Campaign/Siege keep their appearance.</p>
      </section>
      <section aria-label="All skills and curses">
        <h3 className="font-pixel text-[10px] text-neon mb-3">ALL {Object.keys(POWERS).length} PICKUPS</h3>
        <label className="block text-[13px] mb-1" htmlFor="guide-search">Search by name, badge or effect</label>
        <input id="guide-search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Try Prank, split, poison…" className="w-full bg-[#0b1022] border border-line rounded-none px-3 py-3 text-[14px] mb-3" />
        <div className="flex gap-2 mb-3 flex-wrap">
          {([['all', 'ALL'], ['good', 'HELPFUL'], ['bad', 'CURSES — AVOID']] as const).map(([value, label]) => <button type="button" key={value} aria-pressed={filter === value} onClick={() => setFilter(value)} className={`border px-3 py-2 text-[11px] cursor-pointer ${filter === value ? 'border-neon text-neon' : 'border-line text-dim'}`}>{label}</button>)}
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          {entries.map(([key, meta]) => <article key={key} className="panel-arcade p-3 border-l-4" style={{ borderLeftColor: meta.color }}>
            <div className="flex gap-2 items-center mb-2"><span className="font-pixel text-[9px] border px-2 py-1" style={{ color: meta.color, borderColor: meta.color }}>{meta.tag}</span><h4 className="font-pixel text-[9px] leading-relaxed">{meta.name}</h4></div>
            <p className={`text-[10px] font-bold mb-1 ${meta.good ? 'text-neon' : 'text-blood'}`}>{meta.good ? 'HELPFUL — CATCH' : 'CURSE — AVOID'}</p>
            <p className="text-[13px] leading-relaxed text-dim">{POWER_HELP[key]}</p>
          </article>)}
        </div>
        {entries.length === 0 && <p className="text-[13px] text-dim py-4">No matching pickups. Try another name or filter.</p>}
      </section>
      <button type="button" onClick={onClose} className="border border-neon text-neon px-4 py-3 mb-4 font-pixel text-[9px] cursor-pointer">BACK TO GAME</button>
    </div>
  </div>;
}