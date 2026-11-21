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

    // Interstitial
    private InterstitialAd interstitialAd;
    private String interstitialAdUnitId = "ca-app-pub-3940256099942544/1033173712"; // Test ID
    private PluginCall interstitialCall;

    // Rewarded (gems)
    private RewardedAd rewardedAd;
    private String rewardedAdUnitId = "ca-app-pub-3940256099942544/5224354917"; // Test ID
    private PluginCall rewardedCall;

    // Rewarded (extra life)
    private RewardedAd extraLifeRewardedAd;
    private String extraLifeAdUnitId = "ca-app-pub-3940256099942544/5224354917"; // Test ID
    private PluginCall extraLifeCall;

    // Banner
    private AdView bannerAd;
    private String bannerAdUnitId = "ca-app-pub-3940256099942544/6300978111"; // Test ID

    @PluginMethod
    public void initialize(PluginCall call) {
        // App ID is read from the manifest meta-data (strings.xml: admob_app_id),
        // so we don't pass it here. MobileAds.initialize(Context) is the supported
        // form in play-services-ads 25.5.0.
        MobileAds.initialize(getContext());
        loadInterstitialAd();
        loadRewardedAd("gems");
        loadRewardedAd("extraLife");
        call.resolve();
    }

    @PluginMethod
    public void setAdUnitIds(PluginCall call) {
        if (call.getString("interstitial") != null) interstitialAdUnitId = call.getString("interstitial");
        if (call.getString("rewarded") != null) rewardedAdUnitId = call.getString("rewarded");
        if (call.getString("extraLife") != null) extraLifeAdUnitId = call.getString("extraLife");
        if (call.getString("banner") != null) bannerAdUnitId = call.getString("banner");
        loadInterstitialAd();
        loadRewardedAd("gems");
        loadRewardedAd("extraLife");
        call.resolve();
    }

    // --- Interstitial ---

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
                        interstitialCall.resolve(new JSObject().put("status", "error").put("message", adError.getMessage()));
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

    // --- Rewarded Ads (gems & extraLife) ---

    private void loadRewardedAd(String placement) {
        String adUnitId = placement.equals("extraLife") ? extraLifeAdUnitId : rewardedAdUnitId;
        RewardedAd.load(getContext(), adUnitId, new AdRequest.Builder().build(), new RewardedAdLoadCallback() {
            @Override
            public void onAdLoaded(RewardedAd ad) {
                if (placement.equals("extraLife")) {
                    extraLifeRewardedAd = ad;
                } else {
                    rewardedAd = ad;
                }
                Log.d(TAG, placement + " rewarded ad loaded");
            }

            @Override
            public void onAdFailedToLoad(LoadAdError loadAdError) {
                if (placement.equals("extraLife")) {
                    extraLifeRewardedAd = null;
                } else {
                    rewardedAd = null;
                }
                Log.e(TAG, placement + " rewarded ad failed to load: " + loadAdError.getMessage());
            }
        });
    }

    @PluginMethod
    public void showRewardedAd(PluginCall call) {
        String placement = call.getString("placement", "gems");
        if (placement.equals("extraLife")) {
            extraLifeCall = call;
        } else {
            rewardedCall = call;
        }

        Activity activity = getActivity();
        if (activity == null) {
            call.reject("Activity not available");
            return;
        }

        RewardedAd adToShow = placement.equals("extraLife") ? extraLifeRewardedAd : rewardedAd;

        if (adToShow != null) {
            adToShow.setFullScreenContentCallback(new FullScreenContentCallback() {
                @Override
                public void onAdDismissedFullScreenContent() {
                    super.onAdDismissedFullScreenContent();
                    loadRewardedAd(placement);
                    // The reward is delivered via OnUserEarnedRewardListener in show()
                    // We don't resolve here; the reward callback will emit the event
                }

                @Override
                public void onAdFailedToShowFullScreenContent(com.google.android.gms.ads.AdError adError) {
                    super.onAdFailedToShowFullScreenContent(adError);
                    PluginCall callToResolve = placement.equals("extraLife") ? extraLifeCall : rewardedCall;
                    if (callToResolve != null) {
                        callToResolve.resolve(new JSObject().put("status", "error").put("message", adError.getMessage()));
                        if (placement.equals("extraLife")) extraLifeCall = null; else rewardedCall = null;
                    }
                }
            });

            // This is the ONLY place rewards are granted — via Google's OnUserEarnedRewardListener
            adToShow.show(activity, rewardItem -> {
                PluginCall callToResolve = placement.equals("extraLife") ? extraLifeCall : rewardedCall;
                if (callToResolve != null) {
                    JSObject result = new JSObject();
                    result.put("status", "earned");
                    result.put("verified", true);
                    result.put("placement", placement);
                    result.put("transactionId", "ad_" + System.currentTimeMillis());
                    if (placement.equals("gems")) {
                        result.put("gemsAwarded", 3);
                    } else {
                        result.put("extraLivesAwarded", 1);
                    }
                    callToResolve.resolve(result);
                    if (placement.equals("extraLife")) extraLifeCall = null; else rewardedCall = null;
                }
                // Also emit a Capacitor event for the TypeScript layer to react to
                JSObject eventData = new JSObject();
                eventData.put("placement", placement);
                eventData.put("status", "earned");
                eventData.put("verified", true);
                eventData.put("transactionId", "ad_" + System.currentTimeMillis());
                if (placement.equals("gems")) {
                    eventData.put("gemsAwarded", 3);
                } else {
                    eventData.put("extraLivesAwarded", 1);
                }
                notifyListeners("rewardedAdEarned", eventData);
            });
        } else {
            loadRewardedAd(placement);
            call.resolve(new JSObject().put("status", "unavailable").put("placement", placement));
        }
    }

    @PluginMethod
    public void isRewardedReady(PluginCall call) {
        String placement = call.getString("placement", "gems");
        boolean ready = placement.equals("extraLife") ? (extraLifeRewardedAd != null) : (rewardedAd != null);
        call.resolve(new JSObject().put("ready", ready).put("placement", placement));
    }

    // --- Banner ---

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
}