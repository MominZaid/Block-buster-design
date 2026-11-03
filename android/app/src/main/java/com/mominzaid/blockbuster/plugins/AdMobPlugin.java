package com.mominzaid.blockbuster.plugins;

import android.app.Activity;
import android.util.Log;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.AdView;
import com.google.android.gms.ads.FullScreenContentCallback;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.interstitial.InterstitialAd;
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback;
import com.google.android.gms.ads.rewarded.RewardedAd;
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback;

@CapacitorPlugin(name = "AdMobPlugin")
public class AdMobPlugin extends Plugin {

    private static final String TAG = "AdMobPlugin";
    private InterstitialAd interstitialAd;
    private RewardedAd rewardedAd;
    private AdView bannerAd;
    private String interstitialAdUnitId = "ca-app-pub-3940256099942544/1033173712"; // Test ID
    private String rewardedAdUnitId = "ca-app-pub-3940256099942544/5224354917"; // Test ID
    private String bannerAdUnitId = "ca-app-pub-3940256099942544/6300978111"; // Test ID
    private PluginCall rewardedCall;
    private PluginCall interstitialCall;

    @PluginMethod
    public void initialize(PluginCall call) {
        String appId = call.getString("appId");
        if (appId != null) {
            MobileAds.initialize(getContext());
            // Set app ID
        }
        MobileAds.initialize(getContext());
        loadInterstitialAd();
        loadRewardedAd();
        call.resolve();
    }

    @PluginMethod
    public void setAdUnitIds(PluginCall call) {
        if (call.getString("interstitial") != null) interstitialAdUnitId = call.getString("interstitial");
        if (call.getString("rewarded") != null) rewardedAdUnitId = call.getString("rewarded");
        if (call.getString("banner") != null) bannerAdUnitId = call.getString("banner");
        loadInterstitialAd();
        loadRewardedAd();
        call.resolve();
    }

    private void loadInterstitialAd() {
        InterstitialAd.load(getContext(), interstitialAdUnitId, new AdRequest.Builder().build(), new InterstitialAdLoadCallback() {
            @Override
            public void onAdLoaded(InterstitialAd ad) {
                interstitialAd = ad;
                Log.d(TAG, "Interstitial ad loaded");
            }

            @Override
            public void onAdFailedToLoad(LoadAdError loadAdError) {
                interstitialAd = null;
                Log.e(TAG, "Interstitial ad failed to load: " + loadAdError.getMessage());
            }
        });
    }

    private void loadRewardedAd() {
        RewardedAd.load(getContext(), rewardedAdUnitId, new AdRequest.Builder().build(), new RewardedAdLoadCallback() {
            @Override
            public void onAdLoaded(RewardedAd ad) {
                rewardedAd = ad;
                Log.d(TAG, "Rewarded ad loaded");
            }

            @Override
            public void onAdFailedToLoad(LoadAdError loadAdError) {
                rewardedAd = null;
                Log.e(TAG, "Rewarded ad failed to load: " + loadAdError.getMessage());
            }
        });
    }

    @PluginMethod
    public void showInterstitial(PluginCall call) {
        interstitialCall = call;
        Activity activity = getActivity();
        if (activity == null) {
            call.reject("Activity not available");
            return;
        }

        if (interstitialAd != null) {
            interstitialAd.setFullScreenContentCallback(new FullScreenContentCallback() {
                @Override
                public void onAdDismissedFullScreenContent() {
                    super.onAdDismissedFullScreenContent();
                    loadInterstitialAd();
                    if (interstitialCall != null) {
                        interstitialCall.resolve(new JSObject().put("status", "dismissed"));
                        interstitialCall = null;
                    }
                }

                @Override
                public void onAdFailedToShowFullScreenContent(com.google.android.gms.ads.AdError adError) {
                    super.onAdFailedToShowFullScreenContent(adError);
                    if (interstitialCall != null) {
                        interstitialCall.reject("Failed to show interstitial: " + adError.getMessage());
                        interstitialCall = null;
                    }
                }
            });
            interstitialAd.show(activity);
        } else {
            loadInterstitialAd();
            call.resolve(new JSObject().put("status", "unavailable"));
        }
    }

    @PluginMethod
    public void showRewardedAd(PluginCall call) {
        rewardedCall = call;
        Activity activity = getActivity();
        if (activity == null) {
            call.reject("Activity not available");
            return;
        }

        if (rewardedAd != null) {
            rewardedAd.setFullScreenContentCallback(new FullScreenContentCallback() {
                @Override
                public void onAdDismissedFullScreenContent() {
                    super.onAdDismissedFullScreenContent();
                    loadRewardedAd();
                    if (rewardedCall != null) {
                        // Only reward if we got a reward callback
                        rewardedCall = null;
                    }
                }

                @Override
                public void onAdFailedToShowFullScreenContent(com.google.android.gms.ads.AdError adError) {
                    super.onAdFailedToShowFullScreenContent(adError);
                    if (rewardedCall != null) {
                        rewardedCall.reject("Failed to show rewarded: " + adError.getMessage());
                        rewardedCall = null;
                    }
                }
            });

            rewardedAd.show(activity, rewardItem -> {
                // Reward earned
                if (rewardedCall != null) {
                    JSObject result = new JSObject();
                    result.put("status", "earned");
                    result.put("verified", true);
                    result.put("gemsAwarded", 3);
                    rewardedCall.resolve(result);
                    rewardedCall = null;
                }
            });
        } else {
            loadRewardedAd();
            call.resolve(new JSObject().put("status", "unavailable"));
        }
    }

    @PluginMethod
    public void showBanner(PluginCall call) {
        Activity activity = getActivity();
        if (activity == null) {
            call.reject("Activity not available");
            return;
        }

        if (bannerAd == null) {
            bannerAd = new AdView(activity);
            bannerAd.setAdUnitId(bannerAdUnitId);
            bannerAd.setAdSize(com.google.android.gms.ads.AdSize.BANNER);
        }

        // Add to view hierarchy (requires access to the main view)
        // For now, just load it
        bannerAd.loadAd(new AdRequest.Builder().build());
        call.resolve(new JSObject().put("status", "showing"));
    }

    @PluginMethod
    public void hideBanner(PluginCall call) {
        if (bannerAd != null) {
            bannerAd.setVisibility(android.view.View.GONE);
        }
        call.resolve(new JSObject().put("status", "hidden"));
    }

    @PluginMethod
    public void isInterstitialReady(PluginCall call) {
        call.resolve(new JSObject().put("ready", interstitialAd != null));
    }

    @PluginMethod
    public void isRewardedReady(PluginCall call) {
        call.resolve(new JSObject().put("ready", rewardedAd != null));
    }
}