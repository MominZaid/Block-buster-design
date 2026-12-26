// Check — rewarded-ad lifecycle: one transaction grants exactly once,
// dedupe by transactionId, listener cleanup, load-only preloads, and
// unconfigured placements disabling cleanly.
//
// Run from project root:
//   npx esbuild scripts/check-ads.ts --bundle --platform=node --format=cjs \
//     --define:import.meta.env='{"VITE_ADMOB_GEMS_REWARDED_ID":"ca-app-pub-1/gems","VITE_ADMOB_INTERSTITIAL_ID":"ca-app-pub-1/int","VITE_ADMOB_BANNER_ID":"ca-app-pub-1/banner"}' \
//     --outfile=.world-check/check-ads.cjs
//   node .world-check/check-ads.cjs
type H = (e: any) => void;
const listeners: Record<string, H[]> = {};
const win: any = {
  addEventListener: (t: string, l: H) => { (listeners[t] ??= []).push(l); },
  removeEventListener: (t: string, l: H) => {
    listeners[t] = (listeners[t] || []).filter((x) => x !== l);
  },
  dispatch: (e: any) => { (listeners[e.type] || []).slice().forEach((l) => l(e)); },
  devicePixelRatio: 1,
  setTimeout: (fn: any, ms: number) => setTimeout(fn, ms),
  clearTimeout: (id: number) => clearTimeout(id),
};
(globalThis as any).window = win;
(globalThis as any).localStorage = {
  getItem: () => null, setItem: () => {}, removeItem: () => {},
};

import {
  showRewardedAd,
  showInterstitial,
  preloadInterstitial,
  getRewardedAdUnitId,
} from "../src/ads/index";

let passed = 0, failed = 0;
const ok = (label: string, cond: boolean) => {
  console.log((cond ? "PASS " : "FAIL ") + label);
  cond ? passed++ : failed++;
};
const tick = () => new Promise((r) => setTimeout(r, 0));

// Fake native plugin: controllable promises so event/resolve ordering can
// be driven explicitly.
const calls: string[] = [];
let showResolver: ((v: any) => void) | null = null;
let lastShowPromise: Promise<any> | null = null;
const plugin: any = {
  initialize: async () => { calls.push("initialize"); },
  setAdUnitIds: async () => { calls.push("setAdUnitIds"); },
  isRewardedReady: async (o: any) => ({ ready: true, placement: o.placement }),
  isInterstitialReady: async () => ({ ready: true }),
  showRewardedAd: (o: any) => {
    calls.push("showRewardedAd:" + o.placement);
    lastShowPromise = new Promise((r) => (showResolver = r));
    return lastShowPromise;
  },
  showInterstitial: () => {
    calls.push("showInterstitial");
    return Promise.resolve({ status: "shown" });
  },
  showBanner: () => { calls.push("showBanner"); return Promise.resolve({ status: "showing" }); },
  hideBanner: () => { calls.push("hideBanner"); return Promise.resolve({ status: "hidden" }); },
  loadInterstitial: () => {
    calls.push("loadInterstitial");
    return Promise.resolve({ status: "loading" });
  },
  loadRewardedPlacement: (o: any) => {
    calls.push("loadRewardedPlacement:" + o.placement);
    return Promise.resolve({ status: "loading", placement: o.placement });
  },
  addListener: async () => ({ remove: () => {} }),
};
win.Capacitor = { Plugins: { AdMobPlugin: plugin }, isNativePlatform: () => true };

const earnedEvent = (transactionId: string, placement = "gems") =>
  win.dispatch({
    type: "bb-rewarded-ad-earned",
    detail: {
      status: "earned", placement, verified: true,
      transactionId, gemsAwarded: placement === "gems" ? 3 : 0,
    },
  });

async function main() {
  // --- T1: event arrives first, then the native call resolves → one grant ---
  {
    calls.length = 0;
    const got: any[] = [];
    showRewardedAd("gems", (r) => got.push(r));
    earnedEvent("t1");
    await tick();
    showResolver!({ status: "earned", placement: "gems", transactionId: "t1", verified: true });
    await tick();
    ok("T1 event-first settles once", got.length === 1 && got[0].status === "earned");
    ok("T1 listener removed after settle",
      (listeners["bb-rewarded-ad-earned"] || []).length === 0);
  }

  // --- T2: native resolves first, then a late event → still one grant ---
  {
    const got: any[] = [];
    showRewardedAd("gems", (r) => got.push(r));
    showResolver!({ status: "earned", placement: "gems", transactionId: "t2", verified: true });
    await tick();
    earnedEvent("t2-late"); // a different, stray late event
    await tick();
    ok("T2 resolve-first settles once", got.length === 1 && got[0].transactionId === "t2");
  }

  // --- T3: duplicate transactionId across sessions is dropped ---
  {
    const got: any[] = [];
    // Fresh ad, but the native layer redelivers the SAME transactionId ("t1")
    // it already granted in T1.
    showRewardedAd("gems", (r) => got.push(r));
    earnedEvent("t1");
    await tick();
    ok("T3 duplicate transaction dropped (no second grant)",
      got.length === 1 && got[0].status === "unavailable");
  }

  // --- T4: unavailable/error settles once and grants nothing ---
  {
    const got: any[] = [];
    showRewardedAd("gems", (r) => got.push(r));
    showResolver!({ status: "error", placement: "gems" });
    await tick();
    ok("T4 error settles once, no reward",
      got.length === 1 && got[0].status === "error" && !got[0].gemsAwarded);
    ok("T4 listener removed on error path",
      (listeners["bb-rewarded-ad-earned"] || []).length === 0);
  }

  // --- T5: unconfigured placement disables without a native call ---
  {
    calls.length = 0;
    const got: any[] = [];
    showRewardedAd("bp", (r) => got.push(r)); // bp has no unit ID in this env
    await tick();
    ok("T5 unconfigured placement → unavailable, no native show",
      got.length === 1 && got[0].status === "unavailable" &&
      !calls.includes("showRewardedAd:bp"));
    ok("T5 unit IDs surface as configured/empty",
      getRewardedAdUnitId("gems") === "ca-app-pub-1/gems" &&
      getRewardedAdUnitId("bp") === "");
  }

  // --- T6: preload is load-only, never shows ---
  {
    calls.length = 0;
    await preloadInterstitial();
    ok("T6 preloadInterstitial uses loadInterstitial",
      calls.includes("loadInterstitial"));
    ok("T6 preloadInterstitial never shows an ad",
      !calls.includes("showInterstitial"));
  }

  // --- T7: showInterstitial passes through the native result ---
  {
    calls.length = 0;
    const r = await showInterstitial();
    ok("T7 showInterstitial delegates to native",
      calls.includes("showInterstitial") && r.status === "shown");
  }

  console.log(`\ncheck-ads: ${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
