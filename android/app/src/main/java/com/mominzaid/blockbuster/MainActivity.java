package com.mominzaid.blockbuster;

import android.os.Bundle;
import android.util.Log;
import com.getcapacitor.BridgeActivity;
import com.google.android.gms.ads.MobileAds;
import com.google.android.ump.UserMessagingPlatform;
import com.google.firebase.auth.FirebaseAuth;
import java.util.Arrays;
import com.mominzaid.blockbuster.plugins.AdMobPlugin;
import com.mominzaid.blockbuster.plugins.PlayBillingPlugin;

public class MainActivity extends BridgeActivity {

    private static final String TAG = "MainActivity";
    private FirebaseAuth auth;
    private boolean adsInitialized = false;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        auth = FirebaseAuth.getInstance();

        registerPlugins(Arrays.asList(
            AdMobPlugin.class,
            PlayBillingPlugin.class
        ));

        // Collect ad consent (EEA/UK/CH/CA) before initializing AdMob.
        // loadAndShowConsentFormIfRequired shows the Google-certified form only
        // where required; otherwise the listener fires immediately. It also
        // applies UMP's limited-use (non-personalized) ad data settings to the
        // ad SDKs. Initialize AdMob only after the consent step completes.
        initAdsAfterConsent();

        super.onCreate(savedInstanceState);
    }

    private void initAdsAfterConsent() {
        runOnUiThread(() -> {
            if (adsInitialized) return;
            adsInitialized = true;
            UserMessagingPlatform.loadAndShowConsentFormIfRequired(this,
                formError -> {
                    if (formError != null) {
                        Log.w(TAG, "UMP consent step error: " + formError.getMessage());
                    }
                    initMobileAds();
                });
        });
    }

    private void initMobileAds() {
        runOnUiThread(() -> MobileAds.initialize(this));
    }
}
