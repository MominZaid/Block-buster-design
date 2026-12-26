package com.mominzaid.blockbuster.plugins;

import android.app.Activity;
import android.util.Log;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.PurchasesUpdatedListener;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.AcknowledgePurchaseParams;
import com.android.billingclient.api.AcknowledgePurchaseResponseListener;
import com.android.billingclient.api.ConsumeParams;
import com.android.billingclient.api.ConsumeResponseListener;
import com.android.billingclient.api.QueryPurchasesParams;
import com.android.billingclient.api.PendingPurchasesParams;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.HashMap;

@CapacitorPlugin(name = "PlayBillingPlugin")
public class PlayBillingPlugin extends Plugin implements PurchasesUpdatedListener {

    private static final String TAG = "PlayBillingPlugin";
    private BillingClient billingClient;
    private boolean isConnected = false;
    private PluginCall queryProductsCall;
    private PluginCall purchaseCall;
    private List<ProductDetails> pendingProductDetails = new ArrayList<>();
    private Map<String, String> productIdMap = new HashMap<>();

    @PluginMethod
    public void initialize(PluginCall call) {
        // Play Billing 8: one-time (INAPP) products REQUIRE declaring pending-purchase
        // support, otherwise build() throws IllegalArgumentException("Pending purchases
        // for one-time products must be supported.") and the fatal exception on the
        // CapacitorPlugins thread kills the app process. Top-level PendingPurchasesParams.
        billingClient = BillingClient.newBuilder(getContext())
            .setListener(this)
            .enablePendingPurchases(
                PendingPurchasesParams.newBuilder()
                    .enableOneTimeProducts()
                    .build())
            .build();

        billingClient.startConnection(new BillingClientStateListener() {
            @Override
            public void onBillingSetupFinished(BillingResult billingResult) {
                if (billingResult.getResponseCode() == BillingClient.BillingResponseCode.OK) {
                    isConnected = true;
                    // Map gem packs to Play Store product IDs
                    productIdMap.put("starter", "gem_pack_50");
                    productIdMap.put("value", "gem_pack_120");
                    productIdMap.put("premium", "gem_pack_300");
                    productIdMap.put("mega", "gem_pack_800");
                    // Non-consumable: permanent banner ad removal ($7.99)
                    productIdMap.put("no_ads", "no_ads");
                    // One-time offer: Watch Rewarded Ads +3 Gems & +400 BP
                    productIdMap.put("watch_rewards_bonus", "watch_rewards_bonus");
                    call.resolve(new JSObject().put("connected", true));
                } else {
                    isConnected = false;
                    call.reject("Billing setup failed: " + billingResult.getDebugMessage());
                }
            }

            @Override
            public void onBillingServiceDisconnected() {
                isConnected = false;
                Log.w(TAG, "Billing service disconnected");
            }
        });
    }

    @PluginMethod
    public void queryGemPacks(PluginCall call) {
        queryProductsCall = call;
        if (!isConnected) {
            call.reject("Billing client not connected");
            return;
        }

        List<QueryProductDetailsParams.Product> productList = new ArrayList<>();
        for (String productId : productIdMap.values()) {
            productList.add(QueryProductDetailsParams.Product.newBuilder()
                .setProductId(productId)
                .setProductType(BillingClient.ProductType.INAPP)
                .build());
        }

        QueryProductDetailsParams params = QueryProductDetailsParams.newBuilder()
            .setProductList(productList)
            .build();

        billingClient.queryProductDetailsAsync(params, (billingResult, productDetailsList) -> {
            if (billingResult.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                queryProductsCall.reject("Query failed: " + billingResult.getDebugMessage());
                queryProductsCall = null;
                return;
            }

            JSObject response = new JSObject();
            pendingProductDetails = new ArrayList<>(productDetailsList.getProductDetailsList());
            for (ProductDetails details : productDetailsList.getProductDetailsList()) {
                String packId = getPackIdFromProductId(details.getProductId());
                JSObject packInfo = new JSObject();
                packInfo.put("productId", details.getProductId());
                packInfo.put("title", details.getName());
                packInfo.put("description", details.getDescription());
                packInfo.put("price", details.getSubscriptionOfferDetails() != null && !details.getSubscriptionOfferDetails().isEmpty()
                    ? details.getSubscriptionOfferDetails().get(0).getPricingPhases().getPricingPhaseList().get(0).getPriceAmountMicros() / 1000000.0
                    : details.getOneTimePurchaseOfferDetails() != null
                        ? details.getOneTimePurchaseOfferDetails().getPriceAmountMicros() / 1000000.0
                        : 0.0);
                packInfo.put("priceCurrency", details.getOneTimePurchaseOfferDetails() != null
                    ? details.getOneTimePurchaseOfferDetails().getPriceCurrencyCode()
                    : "USD");
                packInfo.put("formattedPrice", details.getOneTimePurchaseOfferDetails() != null
                    ? details.getOneTimePurchaseOfferDetails().getFormattedPrice()
                    : "$0.00");
                response.put(packId, packInfo);
            }
            queryProductsCall.resolve(response);
            queryProductsCall = null;
        });
    }

    @PluginMethod
    public void purchaseGemPack(PluginCall call) {
        purchaseCall = call;
        String packId = call.getString("packId");
        if (packId == null || !productIdMap.containsKey(packId)) {
            call.reject("Invalid pack ID");
            purchaseCall = null;
            return;
        }

        if (!isConnected) {
            call.reject("Billing client not connected");
            purchaseCall = null;
            return;
        }

        String productId = productIdMap.get(packId);
        ProductDetails productDetails = null;
        if (pendingProductDetails != null) {
            for (ProductDetails details : pendingProductDetails) {
                if (details.getProductId().equals(productId)) {
                    productDetails = details;
                    break;
                }
            }
        }
        if (productDetails == null) {
            call.reject("Product details not loaded. Call queryGemPacks first.");
            purchaseCall = null;
            return;
        }
        BillingFlowParams params = BillingFlowParams.newBuilder()
            .setProductDetailsParamsList(Arrays.asList(
                BillingFlowParams.ProductDetailsParams.newBuilder()
                    .setProductDetails(productDetails)
                    .build()
            ))
            .build();

        BillingResult result = billingClient.launchBillingFlow(getActivity(), params);
        if (result.getResponseCode() != BillingClient.BillingResponseCode.OK) {
            call.reject("Launch billing flow failed: " + result.getDebugMessage());
            purchaseCall = null;
        }
    }

    @PluginMethod
    public void queryPurchases(PluginCall call) {
        if (!isConnected) {
            call.reject("Billing client not connected");
            return;
        }

        billingClient.queryPurchasesAsync(QueryPurchasesParams.newBuilder()
            .setProductType(BillingClient.ProductType.INAPP)
            .build(), (billingResult, purchases) -> {
                if (billingResult.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                    call.reject("Query purchases failed: " + billingResult.getDebugMessage());
                    return;
                }

                JSObject response = new JSObject();
                for (Purchase purchase : purchases) {
                    JSObject p = new JSObject();
                    p.put("orderId", purchase.getOrderId());
                    p.put("packageName", purchase.getPackageName());
                    p.put("productId", purchase.getProducts().get(0));
                    p.put("purchaseTime", purchase.getPurchaseTime());
                    p.put("purchaseState", purchase.getPurchaseState());
                    p.put("purchaseToken", purchase.getPurchaseToken());
                    p.put("acknowledged", purchase.isAcknowledged());
                    response.put(purchase.getProducts().get(0), p);
                }
                call.resolve(response);
            });
    }

    @PluginMethod
    public void acknowledgePurchase(PluginCall call) {
        String purchaseToken = call.getString("purchaseToken");
        if (purchaseToken == null) {
            call.reject("Missing purchase token");
            return;
        }

        AcknowledgePurchaseParams params = AcknowledgePurchaseParams.newBuilder()
            .setPurchaseToken(purchaseToken)
            .build();
        billingClient.acknowledgePurchase(params, new AcknowledgePurchaseResponseListener() {
            @Override
            public void onAcknowledgePurchaseResponse(BillingResult billingResult) {
                if (billingResult.getResponseCode() == BillingClient.BillingResponseCode.OK) {
                    call.resolve(new JSObject().put("acknowledged", true));
                } else {
                    call.reject("Failed to acknowledge purchase: " + billingResult.getDebugMessage());
                }
            }
        });
    }

    /** Consume a one-time (consumable) purchase so it can be bought again.
     *  Only valid for consumable products; non-consumables must be acked instead. */
    @PluginMethod
    public void consumePurchase(PluginCall call) {
        String purchaseToken = call.getString("purchaseToken");
        if (purchaseToken == null) {
            call.reject("Missing purchase token");
            return;
        }
        ConsumeParams consumeParams = ConsumeParams.newBuilder()
            .setPurchaseToken(purchaseToken)
            .build();
        billingClient.consumeAsync(consumeParams, new ConsumeResponseListener() {
            @Override
            public void onConsumeResponse(BillingResult billingResult, String purchaseToken) {
                if (billingResult.getResponseCode() == BillingClient.BillingResponseCode.OK) {
                    call.resolve(new JSObject().put("consumed", true));
                } else {
                    call.reject("Failed to consume purchase: " + billingResult.getDebugMessage());
                }
            }
        });
    }

    @PluginMethod
    public void restorePurchases(PluginCall call) {
        if (!isConnected) {
            call.reject("Billing client not connected");
            return;
        }

        billingClient.queryPurchasesAsync(QueryPurchasesParams.newBuilder()
            .setProductType(BillingClient.ProductType.INAPP)
            .build(), (billingResult, purchases) -> {
                if (billingResult.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                    call.reject("Query purchases failed: " + billingResult.getDebugMessage());
                    return;
                }

                JSObject response = new JSObject();
                for (Purchase purchase : purchases) {
                    if (purchase.getPurchaseState() == Purchase.PurchaseState.PURCHASED) {
                        String productId = purchase.getProducts().get(0);
                        String packId = getPackIdFromProductId(productId);
                        int gems = getGemsForPack(packId);
                        int bp = getBPForPack(packId);

                        JSObject p = new JSObject();
                        p.put("orderId", purchase.getOrderId());
                        p.put("packageName", purchase.getPackageName());
                        p.put("productId", productId);
                        p.put("purchaseTime", purchase.getPurchaseTime());
                        p.put("purchaseState", purchase.getPurchaseState());
                        p.put("purchaseToken", purchase.getPurchaseToken());
                        p.put("acknowledged", purchase.isAcknowledged());
                        p.put("gems", gems);
                        p.put("bp", bp);
                        response.put(productId, p);
                    }
                }
                call.resolve(response);
            });
    }

    @Override
    public void onPurchasesUpdated(BillingResult billingResult, List<Purchase> purchases) {
        if (purchaseCall == null) return;

        if (billingResult.getResponseCode() == BillingClient.BillingResponseCode.OK && purchases != null) {
            for (Purchase purchase : purchases) {
                if (purchase.getPurchaseState() == Purchase.PurchaseState.PURCHASED) {
                    String productId = purchase.getProducts().get(0);
                    String packId = getPackIdFromProductId(productId);
                    int gems = getGemsForPack(packId);
                    int bp = getBPForPack(packId);

                    JSObject response = new JSObject();
                    response.put("status", "completed");
                    response.put("packId", packId);
                    response.put("gems", gems);
                    response.put("bp", bp);
                    response.put("orderId", purchase.getOrderId());
                    response.put("purchaseToken", purchase.getPurchaseToken());
                    purchaseCall.resolve(response);
                    purchaseCall = null;
                    return;
                }
            }
        } else if (billingResult.getResponseCode() == BillingClient.BillingResponseCode.USER_CANCELED) {
            purchaseCall.resolve(new JSObject().put("status", "canceled"));
            purchaseCall = null;
        } else {
            purchaseCall.reject("Purchase failed: " + billingResult.getDebugMessage());
            purchaseCall = null;
        }
    }

    private String getPackIdFromProductId(String productId) {
        for (Map.Entry<String, String> entry : productIdMap.entrySet()) {
            if (entry.getValue().equals(productId)) {
                return entry.getKey();
            }
        }
        return "unknown";
    }

    private int getGemsForPack(String packId) {
        switch (packId) {
            case "starter": return 50;
            case "value": return 120;
            case "premium": return 300;
            case "mega": return 800;
            case "watch_rewards_bonus": return 3;
            default: return 0;
        }
    }

    private int getBPForPack(String packId) {
        switch (packId) {
            case "watch_rewards_bonus": return 400;
            default: return 0;
        }
    }
}