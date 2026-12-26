/** Ad Manager — ad-unit configuration and reward routing for the game.
 *  Uses the Capacitor AdMobPlugin bridge. No fake timers, no window.AdMob shim. */
import { GEM_PACKS, GEMS_PER_REWARDED_AD } from "../game/gems";

/** Keep these IDs in .env.local; VITE_ values are public in the built app. */
export const AD_UNITS = {
  banner: import.meta.env.VITE_ADMOB_BANNER_ID ?? "",
  interstitial: import.meta.env.VITE_ADMOB_INTERSTITIAL_ID ?? "",
  rewarded: {
    gems: import.meta.env.VITE_ADMOB_GEMS_REWARDED_ID ?? "",
    extraLife: import.meta.env.VITE_ADMOB_EXTRA_LIFE_REWARDED_ID ?? "",
    bp: import.meta.env.VITE_ADMOB_BP_REWARDED_ID ?? "",
    skillCharge: import.meta.env.VITE_ADMOB_SKILL_REWARDED_ID ?? "",
  },
} as const;
export const ADMobAppId = import.meta.env.VITE_ADMOB_APP_ID ?? "";

export type RewardedPlacement = "gems" | "extraLife" | "bp" | "skillCharge";
type AdStatus = "unavailable" | "loading" | "ready" | "earned";

export interface RewardedAdResult {
  status: AdStatus;
  placement?: RewardedPlacement;
  transactionId?: string;
  verified?: boolean;
  gemsAwarded?: number;
  extraLivesAwarded?: number;
  bpAwarded?: number;
  skillId?: string;
}

export interface InterstitialResult {
  status: "unavailable" | "shown" | "dismissed" | "error";
}

export interface BannerResult {
  status: "hidden" | "showing" | "error";
}

// Capacitor plugin types
interface AdMobPlugin {
  initialize(options: { appId?: string }): Promise<void>;
  setAdUnitIds(options: { interstitial?: string; rewarded?: string; extraLife?: string; bp?: string; skillCharge?: string; banner?: string }): Promise<void>;
  showRewardedAd(options: { placement: RewardedPlacement; skillId?: string }): Promise<RewardedAdResult>;
  showInterstitial(): Promise<InterstitialResult>;
  showBanner(): Promise<BannerResult>;
  hideBanner(): Promise<BannerResult>;
  isRewardedReady(options: { placement: RewardedPlacement }): Promise<{ ready: boolean; placement: RewardedPlacement }>;
  isInterstitialReady(): Promise<{ ready: boolean }>;
  /** Load-only preloads: fetch an ad in the background, never show it. */
  loadInterstitial?(): Promise<{ status: string }>;
  loadRewardedPlacement?(options: { placement: RewardedPlacement }): Promise<{ status: string; placement: RewardedPlacement }>;
  addListener(eventName: "rewardedAdEarned", listener: (data: RewardedAdResult) => void): Promise<{ remove: () => void }>;
}

let adMobInitialized = false;
let rewardedListenerRemover: (() => void) | null = null;

/** Return the AdMob unit ID for a rewarded placement. */
export function getRewardedAdUnitId(placement: RewardedPlacement): string {
  return AD_UNITS.rewarded[placement];
}

function makeRewardResult(
  placement: RewardedPlacement,
  verified: boolean,
  transactionId = `ad_${Date.now()}`,
  skillId?: string,
): RewardedAdResult {
  return {
    status: "earned",
    placement,
    transactionId,
    verified,
    gemsAwarded: placement === "gems" && verified ? GEMS_PER_REWARDED_AD : 0,
    extraLivesAwarded: placement === "extraLife" && verified ? 1 : 0,
    bpAwarded: placement === "bp" && verified ? 400 : 0,
    skillId: placement === "skillCharge" ? skillId : undefined,
  };
}

/** Get the Capacitor AdMob plugin. */
function getPlugin(): AdMobPlugin | undefined {
  if (typeof window === "undefined") return undefined;
  const capacitor = (window as any).Capacitor;
  if (!capacitor?.Plugins?.AdMobPlugin) return undefined;
  return capacitor.Plugins.AdMobPlugin as AdMobPlugin;
}

/** Initialize AdMob (call once on app start). */
export async function initAds(): Promise<void> {
  if (adMobInitialized) return;
  adMobInitialized = true;

  const plugin = getPlugin();
  if (!plugin) {
    console.warn("[Ads] AdMobPlugin not available — native bridge missing");
    return;
  }

  // Initialize with app ID (optional, falls back to manifest)
  await plugin.initialize({ appId: ADMobAppId || undefined });

  // Push ad unit IDs from .env.local
  await plugin.setAdUnitIds({
    banner: AD_UNITS.banner || undefined,
    interstitial: AD_UNITS.interstitial || undefined,
    rewarded: AD_UNITS.rewarded.gems || undefined,
    extraLife: AD_UNITS.rewarded.extraLife || undefined,
    bp: AD_UNITS.rewarded.bp || undefined,
    skillCharge: AD_UNITS.rewarded.skillCharge || undefined,
  });

  // Preload with load-only native calls — these fetch ads in the background
  // and NEVER display one. (showRewardedAd/showInterstitial would show.)
  await plugin.loadInterstitial?.().catch(() => {});
  for (const p of ["gems", "extraLife", "bp", "skillCharge"] as const) {
    await plugin.loadRewardedPlacement?.({ placement: p }).catch(() => {});
  }

  // Listen for rewarded ad events from native (emitted ONLY via OnUserEarnedRewardListener)
  if (!rewardedListenerRemover) {
    const { remove } = await plugin.addListener("rewardedAdEarned", (data: RewardedAdResult) => {
      console.log("[Ads] Received rewardedAdEarned from native:", data);
      // Dispatch to game layer
      window.dispatchEvent(new CustomEvent("bb-rewarded-ad-earned", { detail: data }));
    });
    rewardedListenerRemover = remove;
  }
}

/** Request a rewarded ad (triggers native load). */
export async function requestRewardedAd(
  placement: RewardedPlacement = "gems",
): Promise<RewardedAdResult> {
  const adUnitId = getRewardedAdUnitId(placement);
  if (!adUnitId) {
    console.warn(`[Ads] Missing AdMob unit ID for ${placement}`);
    return { status: "unavailable", placement };
  }

  const plugin = getPlugin();
  if (!plugin) {
    // Development fallback: simulate success after short delay
    if (import.meta.env.DEV || import.meta.env.MODE === "development") {
      await new Promise(resolve => setTimeout(resolve, 500));
      return { ...makeRewardResult(placement, true, `test_${Date.now()}`) };
    }
    return { status: "unavailable", placement };
  }

  // Check if ready, otherwise use load-only API (never show an ad here).
  const { ready } = await plugin.isRewardedReady({ placement });
  if (!ready) {
    if (plugin.loadRewardedPlacement) {
      await plugin.loadRewardedPlacement({ placement }).catch(() => {});
    }
    return { status: "loading", placement };
  }

  return { status: "ready", placement };
}

/** Show the selected rewarded placement using the Capacitor plugin. */
/** Transaction IDs of rewarded ads already granted this session.
 *  The native plugin can report the same earned event more than once
 *  (event + resolving call), so a second delivery of the same
 *  transactionId is dropped instead of granting the reward twice. */
const grantedRewards = new Set<string>();

export function showRewardedAd(
  placement: RewardedPlacement,
  onComplete: (result: RewardedAdResult) => void,
  skillId?: string,
): void {
  const adUnitId = getRewardedAdUnitId(placement);
  if (!adUnitId) {
    console.warn(`[Ads] Missing AdMob unit ID for ${placement}`);
    onComplete({ status: "unavailable", placement });
    return;
  }

  const plugin = getPlugin();
  if (!plugin) {
    // Development fallback (stripped from production builds: DEV is false
    // there). Never used to grant paid entitlements.
    if (import.meta.env.DEV || import.meta.env.MODE === "development") {
      console.log(`[Ads] DEV fallback: simulating rewarded ad for ${placement}`);
      setTimeout(() => {
        onComplete({ ...makeRewardResult(placement, true, `test_${Date.now()}`, skillId) });
      }, 500);
      return;
    }
    console.warn(`[Ads] No AdMob plugin available`);
    onComplete({ status: "unavailable", placement });
    return;
  }

  // Exactly one settlement per ad transaction. Native result + the
  // rewardedAdEarned event can arrive in either order; the first terminal
  // result wins, and the second is dropped.
  let settled = false;
  const timers: number[] = [];
  const cleanup = () => {
    window.removeEventListener("bb-rewarded-ad-earned", handleEarned);
    timers.forEach(t => clearTimeout(t));
  };
  const finish = (result: RewardedAdResult) => {
    if (settled) return;
    settled = true;
    cleanup();
    // Single "earned AND verified" rule, applied to BOTH the native promise and
    // the rewardedAdEarned event, so no path can grant a reward from an
    // unverified / non-earned result. The event path is already filtered to
    // verified, but the promise path was not — enforce it here too.
    if (result.status === "earned" && !result.verified) {
      console.warn(`[Ads] earned result for ${placement} was not verified; not granting`);
      onComplete({ ...result, status: "unavailable" });
      return;
    }
    // Dedupe by transactionId so the same transaction delivered twice (event +
    // resolving call, or a redelivery race) can't grant the reward twice.
    // In-memory by design: a new ad in a new session is a new transaction.
    if (result.status === "earned" && result.transactionId) {
      if (grantedRewards.has(result.transactionId)) {
        console.warn(`[Ads] duplicate reward transaction ${result.transactionId} dropped`);
        onComplete({ ...result, status: "unavailable" });
        return;
      }
      grantedRewards.add(result.transactionId);
    }
    onComplete(result);
  };

  const handleEarned = (e: Event) => {
    const data = (e as CustomEvent).detail as RewardedAdResult;
    if (data.placement === placement && data.status === "earned" && data.verified) {
      finish(data);
    }
  };
  window.addEventListener("bb-rewarded-ad-earned", handleEarned);

  // Timeout fallback (ads shouldn't take forever)
  timers.push(window.setTimeout(() => {
    finish({ status: "unavailable", placement });
  }, 120000));

  // Show the ad; settle on whichever terminal result arrives first.
  plugin.showRewardedAd({ placement, skillId }).then((result: RewardedAdResult) => {
    // "loading" means the ad started; the event/timeout settles it.
    if (result.status === "loading") return;
    if (result.status === "earned") {
      // Native resolved immediately with the reward — settle it.
      finish(result);
    } else {
      finish(result); // unavailable / error
    }
  }).catch((err) => {
    console.error(`[Ads] showRewardedAd native error for ${placement}:`, err);
    finish({ status: "unavailable", placement });
  });
}

/** Preload the interstitial. Load-only: never displays an ad. */
export async function preloadInterstitial(): Promise<void> {
  const plugin = getPlugin();
  if (!plugin) return;
  if (plugin.loadInterstitial) {
    await plugin.loadInterstitial().catch(() => {});
    return;
  }
  // Older native build without loadInterstitial: loading is implicit in the
  // init flow; still never *show* here.
}

/** Show an interstitial ad. */
export async function showInterstitial(): Promise<InterstitialResult> {
  const plugin = getPlugin();
  if (!plugin) {
    if (import.meta.env.DEV || import.meta.env.MODE === "development") {
      return { status: "shown" };
    }
    return { status: "unavailable" };
  }
  return plugin.showInterstitial();
}

/** Show/hide the configured banner ad. */
export async function setBannerVisible(visible: boolean): Promise<BannerResult> {
  const adUnitId = AD_UNITS.banner;
  if (!adUnitId) return { status: visible ? "error" : "hidden" };

  const plugin = getPlugin();
  if (!plugin) {
    if (import.meta.env.DEV || import.meta.env.MODE === "development") {
      return { status: visible ? "showing" : "hidden" };
    }
    return { status: "error" };
  }

  if (visible) {
    return plugin.showBanner();
  } else {
    return plugin.hideBanner();
  }
}

/** Check if banner is showing (approximate — native state not exposed). */
export function isBannerVisible(): boolean {
  return true; // approximate
}

/** Get list of available gem packs. */
export function getGemPacks() {
  return GEM_PACKS;
}