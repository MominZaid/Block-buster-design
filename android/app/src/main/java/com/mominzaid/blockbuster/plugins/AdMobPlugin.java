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

    // No test-ID fallbacks: a placement without a configured production unit
    // is simply disabled (load/show report "unavailable"). Test ads for real
    // users violate AdMob policy.
    // Interstitial
    private InterstitialAd interstitialAd;
    private String interstitialAdUnitId;
    private PluginCall interstitialCall;

    // Rewarded (gems)
    private RewardedAd rewardedAd;
    private String rewardedAdUnitId;
    private PluginCall rewardedCall;

    // Rewarded (extra life)
    private RewardedAd extraLifeRewardedAd;
    private String extraLifeAdUnitId;
    private PluginCall extraLifeCall;

    // Rewarded (BP)
    private RewardedAd bpRewardedAd;
    private String bpAdUnitId;
    private PluginCall bpCall;

    // Rewarded (skill charge)
    private RewardedAd skillRewardedAd;
    private String skillAdUnitId;
    private PluginCall skillCall;

    // Banner
    private AdView bannerAd;
    private String bannerAdUnitId;

    @PluginMethod
    public void initialize(PluginCall call) {
        // App ID is read from the manifest meta-data (strings.xml: admob_app_id),
        // so we don't pass it here. MobileAds.initialize(Context) is the supported
        // form in play-services-ads 25.5.0.
        MobileAds.initialize(getContext());
        // Ad loading must happen on the main UI thread
        getActivity().runOnUiThread(() -> {
            loadInterstitialAd();
            loadRewardedAd("gems");
            loadRewardedAd("extraLife");
            loadRewardedAd("bp");
            loadRewardedAd("skillCharge");
        });
        call.resolve();
    }

    @PluginMethod
    public void setAdUnitIds(PluginCall call) {
        if (call.getString("interstitial") != null) interstitialAdUnitId = call.getString("interstitial");
        if (call.getString("rewarded") != null) rewardedAdUnitId = call.getString("rewarded");
        if (call.getString("extraLife") != null) extraLifeAdUnitId = call.getString("extraLife");
        if (call.getString("bp") != null) bpAdUnitId = call.getString("bp");
        if (call.getString("skillCharge") != null) skillAdUnitId = call.getString("skillCharge");
        if (call.getString("banner") != null) bannerAdUnitId = call.getString("banner");
        getActivity().runOnUiThread(() -> {
            loadInterstitialAd();
            loadRewardedAd("gems");
            loadRewardedAd("extraLife");
            loadRewardedAd("bp");
            loadRewardedAd("skillCharge");
        });
        call.resolve();
    }

    // --- Interstitial ---

    private void loadInterstitialAd() {
        if (interstitialAdUnitId == null || interstitialAdUnitId.isEmpty()) return; // placement disabled
        getActivity().runOnUiThread(() -> {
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
            // All WebView/AdView methods must run on the main UI thread
            activity.runOnUiThread(() -> interstitialAd.show(activity));
        } else {
            loadInterstitialAd();
            call.resolve(new JSObject().put("status", "unavailable"));
        }
    }

    // --- Rewarded Ads (gems, extraLife, bp, skillCharge) ---

    private void loadRewardedAd(String placement) {
        String adUnitId;
        if (placement.equals("extraLife")) {
            adUnitId = extraLifeAdUnitId;
        } else if (placement.equals("bp")) {
            adUnitId = bpAdUnitId;
        } else if (placement.equals("skillCharge")) {
            adUnitId = skillAdUnitId;
        } else {
            adUnitId = rewardedAdUnitId; // gems
        }
        if (adUnitId == null || adUnitId.isEmpty()) return; // placement disabled
        getActivity().runOnUiThread(() -> {
            RewardedAd.load(getContext(), adUnitId, new AdRequest.Builder().build(), new RewardedAdLoadCallback() {
                @Override
                public void onAdLoaded(RewardedAd ad) {
                    if (placement.equals("extraLife")) {
                        extraLifeRewardedAd = ad;
                    } else if (placement.equals("bp")) {
                        bpRewardedAd = ad;
                    } else if (placement.equals("skillCharge")) {
                        skillRewardedAd = ad;
                    } else {
                        rewardedAd = ad; // gems
                    }
                    Log.d(TAG, placement + " rewarded ad loaded");
                }

                @Override
                public void onAdFailedToLoad(LoadAdError loadAdError) {
                    if (placement.equals("extraLife")) {
                        extraLifeRewardedAd = null;
                    } else if (placement.equals("bp")) {
                        bpRewardedAd = null;
                    } else if (placement.equals("skillCharge")) {
                        skillRewardedAd = null;
                    } else {
                        rewardedAd = null; // gems
                    }
                    Log.e(TAG, placement + " rewarded ad failed to load: " + loadAdError.getMessage());
                }
            });
        });
    }

    @PluginMethod
    public void showRewardedAd(PluginCall call) {
        String placement = call.getString("placement", "gems");
        if (placement.equals("extraLife")) {
            extraLifeCall = call;
        } else if (placement.equals("bp")) {
            bpCall = call;
        } else if (placement.equals("skillCharge")) {
            skillCall = call;
        } else {
            rewardedCall = call; // gems
        }

        Activity activity = getActivity();
        if (activity == null) {
            call.reject("Activity not available");
            return;
        }

        RewardedAd adToShow;
        if (placement.equals("extraLife")) {
            adToShow = extraLifeRewardedAd;
        } else if (placement.equals("bp")) {
            adToShow = bpRewardedAd;
        } else if (placement.equals("skillCharge")) {
            adToShow = skillRewardedAd;
        } else {
            adToShow = rewardedAd; // gems
        }

        if (adToShow != null) {
            adToShow.setFullScreenContentCallback(new FullScreenContentCallback() {
                @Override
                public void onAdDismissedFullScreenContent() {
                    super.onAdDismissedFullScreenContent();
                    loadRewardedAd(placement);
                }

                @Override
                public void onAdFailedToShowFullScreenContent(com.google.android.gms.ads.AdError adError) {
                    super.onAdFailedToShowFullScreenContent(adError);
                    PluginCall callToResolve;
                    if (placement.equals("extraLife")) callToResolve = extraLifeCall;
                    else if (placement.equals("bp")) callToResolve = bpCall;
                    else if (placement.equals("skillCharge")) callToResolve = skillCall;
                    else callToResolve = rewardedCall;
                    if (callToResolve != null) {
                        callToResolve.resolve(new JSObject().put("status", "error").put("message", adError.getMessage()));
                        if (placement.equals("extraLife")) extraLifeCall = null;
                        else if (placement.equals("bp")) bpCall = null;
                        else if (placement.equals("skillCharge")) skillCall = null;
                        else rewardedCall = null;
                    }
                }
            });

            // Must run on main UI thread for WebView/AdView
            activity.runOnUiThread(() -> {
                adToShow.show(activity, rewardItem -> {
                    PluginCall callToResolve;
                    if (placement.equals("extraLife")) callToResolve = extraLifeCall;
                    else if (placement.equals("bp")) callToResolve = bpCall;
                    else if (placement.equals("skillCharge")) callToResolve = skillCall;
                    else callToResolve = rewardedCall;
                    if (callToResolve != null) {
                        JSObject result = new JSObject();
                        result.put("status", "earned");
                        result.put("verified", true);
                        result.put("placement", placement);
                        result.put("transactionId", "ad_" + System.currentTimeMillis());
                        if (placement.equals("gems")) {
                            result.put("gemsAwarded", 3);
                        } else if (placement.equals("bp")) {
                            result.put("bpAwarded", 400);
                        } else if (placement.equals("skillCharge")) {
                            // skillId is passed by UI layer
                        } else {
                            result.put("extraLivesAwarded", 1);
                        }
                        callToResolve.resolve(result);
                        if (placement.equals("extraLife")) extraLifeCall = null;
                        else if (placement.equals("bp")) bpCall = null;
                        else if (placement.equals("skillCharge")) skillCall = null;
                        else rewardedCall = null;
                    }
                    // Also emit a Capacitor event for the TypeScript layer to react to
                    JSObject eventData = new JSObject();
                    eventData.put("placement", placement);
                    eventData.put("status", "earned");
                    eventData.put("verified", true);
                    eventData.put("transactionId", "ad_" + System.currentTimeMillis());
                    if (placement.equals("gems")) {
                        eventData.put("gemsAwarded", 3);
                    } else if (placement.equals("bp")) {
                        eventData.put("bpAwarded", 400);
                    } else if (placement.equals("skillCharge")) {
                        // skillId passed by UI
                    } else {
                        eventData.put("extraLivesAwarded", 1);
                    }
                    notifyListeners("rewardedAdEarned", eventData);
                });
            });
        } else {
            loadRewardedAd(placement);
            call.resolve(new JSObject().put("status", "unavailable").put("placement", placement));
        }
    }

    @PluginMethod
    public void isRewardedReady(PluginCall call) {
        String placement = call.getString("placement", "gems");
        boolean ready;
        if (placement.equals("extraLife")) {
            ready = extraLifeRewardedAd != null;
        } else if (placement.equals("bp")) {
            ready = bpRewardedAd != null;
        } else if (placement.equals("skillCharge")) {
            ready = skillRewardedAd != null;
        } else {
            ready = rewardedAd != null; // gems
        }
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

        activity.runOnUiThread(() -> {
            if (bannerAdUnitId == null || bannerAdUnitId.isEmpty()) {
                call.resolve(new JSObject().put("status", "unavailable"));
                return;
            }
            if (bannerAd == null) {
                bannerAd = new AdView(activity);
                bannerAd.setAdUnitId(bannerAdUnitId);
                bannerAd.setAdSize(com.google.android.gms.ads.AdSize.BANNER);
                // Attach to the window so the banner is actually visible.
                // Positioned at the bottom edge, above the navigation bar.
                android.view.ViewGroup root =
                    (android.view.ViewGroup) activity.findViewById(android.R.id.content);
                android.widget.FrameLayout.LayoutParams lp =
                    new android.widget.FrameLayout.LayoutParams(
                        android.view.ViewGroup.LayoutParams.MATCH_PARENT,
                        android.view.ViewGroup.LayoutParams.WRAP_CONTENT,
                        android.view.Gravity.BOTTOM);
                root.addView(bannerAd, lp);
            }

            bannerAd.loadAd(new AdRequest.Builder().build());
            call.resolve(new JSObject().put("status", "showing"));
        });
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

    // --- Load-only preloads: never show an ad, just fetch one in the
    // background so a later show() is immediate. Safe to call on init. ---

    @PluginMethod
    public void loadInterstitial(PluginCall call) {
        if (interstitialAdUnitId == null || interstitialAdUnitId.isEmpty()) {
            call.resolve(new JSObject().put("status", "disabled"));
            return;
        }
        loadInterstitialAd();
        call.resolve(new JSObject().put("status", "loading"));
    }

    @PluginMethod
    public void loadRewardedPlacement(PluginCall call) {
        String placement = call.getString("placement", "gems");
        String unitId = placement.equals("extraLife") ? extraLifeAdUnitId
            : placement.equals("bp") ? bpAdUnitId
            : placement.equals("skillCharge") ? skillAdUnitId
            : rewardedAdUnitId;
        if (unitId == null || unitId.isEmpty()) {
            call.resolve(new JSObject().put("status", "disabled").put("placement", placement));
            return;
        }
        loadRewardedAd(placement);
        call.resolve(new JSObject().put("status", "loading").put("placement", placement));
    }
}