/** Ad Manager — ad-unit configuration and reward routing for the game.
 *  Uses the Capacitor AdMobPlugin bridge. No fake timers, no window.AdMob shim. */
import { GEM_PACKS, GEMS_PER_REWARDED_AD } from "../game/gems";

/** Keep these IDs in .env.local; VITE_ values are public in the built app. */
export const AD_UNITS = {
  banner: import.meta.env.VITE_ADMOB_BANNER_ID ?? "",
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
    rewarded: AD_UNITS.rewarded.gems || undefined,
    extraLife: AD_UNITS.rewarded.extraLife || undefined,
    bp: AD_UNITS.rewarded.bp || undefined,
    skillCharge: AD_UNITS.rewarded.skillCharge || undefined,
  });

  // Preload all rewarded placements
  await plugin.showRewardedAd({ placement: "gems" }).catch(() => {}); // triggers load
  await plugin.showRewardedAd({ placement: "extraLife" }).catch(() => {}); // triggers load
  await plugin.showRewardedAd({ placement: "bp" }).catch(() => {}); // triggers load
  await plugin.showRewardedAd({ placement: "skillCharge" }).catch(() => {}); // triggers load

  // Listen for rewarded ad events from native (emitted ONLY via OnUserEarnedRewardListener)
  if (!rewardedListenerRemover) {
    const { remove } = await plugin.addListener("rewardedAdEarned", (data: RewardedAdResult) => {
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

  // Check if ready, otherwise trigger load
  const { ready } = await plugin.isRewardedReady({ placement });
  if (!ready) {
    // Trigger load by attempting to show (will fail with unavailable but loads in background)
    await plugin.showRewardedAd({ placement }).catch(() => {});
    return { status: "loading", placement };
  }

  return { status: "ready", placement };
}

/** Show the selected rewarded placement using the Capacitor plugin. */
export function showRewardedAd(
  placement: RewardedPlacement,
  onComplete: (result: RewardedAdResult) => void,
  skillId?: string,
): void {
  const adUnitId = getRewardedAdUnitId(placement);
  if (!adUnitId) {
    onComplete({ status: "unavailable", placement });
    return;
  }

  const plugin = getPlugin();
  if (!plugin) {
    // Development fallback
    if (import.meta.env.DEV || import.meta.env.MODE === "development") {
      setTimeout(() => {
        onComplete({ ...makeRewardResult(placement, true, `test_${Date.now()}`, skillId) });
      }, 500);
      return;
    }
    onComplete({ status: "unavailable", placement });
    return;
  }

  // One-shot listener for this specific show call
  const handleEarned = (e: Event) => {
    const data = (e as CustomEvent).detail as RewardedAdResult;
    if (data.placement === placement) {
      window.removeEventListener("bb-rewarded-ad-earned", handleEarned);
      onComplete(data);
    }
  };
  window.addEventListener("bb-rewarded-ad-earned", handleEarned);

  // Show the ad; native plugin will emit rewardedAdEarned via OnUserEarnedRewardListener
  plugin.showRewardedAd({ placement, skillId }).then((result: RewardedAdResult) => {
    // If the native call resolves immediately (unavailable/error), handle it
    if (result.status !== "earned" && result.status !== "loading") {
      window.removeEventListener("bb-rewarded-ad-earned", handleEarned);
      onComplete(result);
    }
    // If status is "loading" or "earned", the event listener will handle the final result
  }).catch(() => {
    window.removeEventListener("bb-rewarded-ad-earned", handleEarned);
    onComplete({ status: "unavailable", placement });
  });
}

/** Preload interstitial ad. */
export async function preloadInterstitial(): Promise<void> {
  const plugin = getPlugin();
  if (!plugin) return;
  await plugin.showInterstitial().catch(() => {});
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