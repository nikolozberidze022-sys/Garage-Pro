package com.garagepro.app;

import android.os.Bundle;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private AutoTripBridge autoTripBridge;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (getBridge() != null && getBridge().getWebView() != null) {
            autoTripBridge = new AutoTripBridge(this);
            WebView webView = getBridge().getWebView();
            webView.addJavascriptInterface(autoTripBridge, "GarageProNative");
        }
    }

    @Override
    public void onResume() {
        super.onResume();
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().post(() -> {
                if (getBridge() != null && getBridge().getWebView() != null) {
                    getBridge().getWebView().evaluateJavascript(
                        "if (window.GP_GPS && window.GP_GPS.syncNativeTrips) { window.GP_GPS.syncNativeTrips(); }",
                        null
                    );
                }
            });
        }
    }
}
