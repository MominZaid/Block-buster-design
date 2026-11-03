package com.mominzaid.blockbuster;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.Plugin;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.initialization.InitializationStatus;
import com.google.android.gms.ads.initialization.OnInitializationCompleteListener;
import java.util.ArrayList;

import com.mominzaid.blockbuster.plugins.AdMobPlugin;
import com.mominzaid.blockbuster.plugins.PlayBillingPlugin;
import com.mominzaid.blockbuster.plugins.StripePlugin;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Initialize AdMob before loading the webview
        MobileAds.initialize(this, new OnInitializationCompleteListener() {
            @Override
            public void onInitializationComplete(InitializationStatus initializationStatus) {
                // AdMob initialized
            }
        });
        super.onCreate(savedInstanceState);
    }

    @Override
    protected ArrayList<Class<? extends Plugin>> getAdditionalPlugins() {
        ArrayList<Class<? extends Plugin>> plugins = new ArrayList<>();
        plugins.add(AdMobPlugin.class);
        plugins.add(PlayBillingPlugin.class);
        plugins.add(StripePlugin.class);
        return plugins;
    }
}
