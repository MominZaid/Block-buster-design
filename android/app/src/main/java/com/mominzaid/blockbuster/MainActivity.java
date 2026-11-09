package com.mominzaid.blockbuster;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.Plugin;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.initialization.InitializationStatus;
import com.google.android.gms.ads.initialization.OnInitializationCompleteListener;
import com.google.firebase.auth.FirebaseAuth;
import java.util.Arrays;
import java.util.List;

import com.mominzaid.blockbuster.plugins.AdMobPlugin;
import com.mominzaid.blockbuster.plugins.PlayBillingPlugin;
import com.mominzaid.blockbuster.plugins.StripePlugin;

public class MainActivity extends BridgeActivity {

    private FirebaseAuth auth;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Initialize Firebase Authentication
        auth = FirebaseAuth.getInstance();

        // Initialize AdMob before loading the webview
        MobileAds.initialize(this, new OnInitializationCompleteListener() {
            @Override
            public void onInitializationComplete(InitializationStatus initializationStatus) {
                // AdMob initialized
            }
        });

        // Register custom Capacitor plugins
        registerPlugins(Arrays.asList(
            AdMobPlugin.class,
            PlayBillingPlugin.class,
            StripePlugin.class
        ));

        super.onCreate(savedInstanceState);
    }
}