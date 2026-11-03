package com.mominzaid.blockbuster.plugins;

import android.app.Activity;
import android.content.Intent;
import android.util.Log;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.stripe.android.PaymentConfiguration;
import com.stripe.android.paymentsheet.PaymentSheet;
import com.stripe.android.paymentsheet.PaymentSheetResult;
import com.stripe.android.model.PaymentMethodCreateParams;
import com.stripe.android.view.PaymentMethodActivity;
import java.util.HashMap;
import java.util.Map;

@CapacitorPlugin(name = "StripePlugin")
public class StripePlugin extends Plugin {

    private static final String TAG = "StripePlugin";
    private PaymentSheet paymentSheet;
    private PluginCall paymentCall;
    private String publishableKey = "pk_test_REPLACE_WITH_YOUR_STRIPE_KEY";
    private String paymentIntentClientSecret;

    @PluginMethod
    public void initialize(PluginCall call) {
        String key = call.getString("publishableKey");
        if (key != null && !key.isEmpty()) {
            publishableKey = key;
        }
        PaymentConfiguration.init(getContext(), publishableKey);
        paymentSheet = new PaymentSheet(this, this::onPaymentSheetResult);
        call.resolve();
    }

    @PluginMethod
    public void setPaymentIntentClientSecret(PluginCall call) {
        String secret = call.getString("clientSecret");
        if (secret != null && !secret.isEmpty()) {
            paymentIntentClientSecret = secret;
        }
        call.resolve();
    }

    @PluginMethod
    public void presentPaymentSheet(PluginCall call) {
        paymentCall = call;
        if (paymentSheet == null) {
            call.reject("PaymentSheet not initialized");
            return;
        }
        if (paymentIntentClientSecret == null || paymentIntentClientSecret.isEmpty()) {
            call.reject("No payment intent client secret set");
            return;
        }

        Activity activity = getActivity();
        if (activity == null) {
            call.reject("Activity not available");
            return;
        }

        // Configure the payment sheet
        PaymentSheet.Configuration configuration = new PaymentSheet.Configuration(
            "Block Buster",
            new PaymentSheet.Configuration.CustomerConfiguration(
                null, // customerId
                null  // ephemeralKeySecret
            )
        ).setApplePayConfiguration(null);

        paymentSheet.presentWithPaymentIntent(paymentIntentClientSecret, configuration);
    }

    private void onPaymentSheetResult(PaymentSheetResult result) {
        if (paymentCall == null) return;

        JSObject response = new JSObject();
        if (result instanceof PaymentSheetResult.Completed) {
            response.put("status", "completed");
            paymentCall.resolve(response);
        } else if (result instanceof PaymentSheetResult.Canceled) {
            response.put("status", "canceled");
            paymentCall.resolve(response);
        } else if (result instanceof PaymentSheetResult.Failed) {
            PaymentSheetResult.Failed failed = (PaymentSheetResult.Failed) result;
            response.put("status", "failed");
            response.put("error", failed.getError().getMessage());
            paymentCall.reject("Payment failed: " + failed.getError().getMessage());
        }
        paymentCall = null;
    }

    @PluginMethod
    public void createGemPackPaymentIntent(PluginCall call) {
        // This would normally call your backend to create a PaymentIntent
        // For now, we return a mock client secret
        String packId = call.getString("packId");
        Map<String, Integer> gemPacks = new HashMap<>();
        gemPacks.put("starter", 50);
        gemPacks.put("value", 120);
        gemPacks.put("premium", 300);
        gemPacks.put("mega", 800);

        Integer gems = gemPacks.getOrDefault(packId, 0);
        if (gems == 0) {
            call.reject("Invalid pack ID");
            return;
        }

        // In production, call your backend API to create a PaymentIntent
        // and return the client_secret
        // For now, we'll use a test client secret
        String clientSecret = "pi_test_mock_secret_" + packId;
        paymentIntentClientSecret = clientSecret;

        JSObject response = new JSObject();
        response.put("clientSecret", clientSecret);
        response.put("gems", gems);
        call.resolve(response);
    }
}