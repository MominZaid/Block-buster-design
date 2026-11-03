/**
 * Rewarded ad seam — delegates to AdMob via ads/index.ts.
 * In production, this triggers a server-verified reward callback.
 */
import { requestRewardedAd, type RewardedAdResult as AdResult } from "./index";

export type RewardedAdResult = AdResult;
export { requestRewardedAd };
