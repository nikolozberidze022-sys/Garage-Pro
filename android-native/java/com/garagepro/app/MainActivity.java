package com.garagepro.app;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.webkit.WebView;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    private static final String PREFS_MAIN = "garage_pro_main";
    private static final String KEY_ASKED_NOTIF = "asked_notif_perm";
    private static final int REQ_NOTIF_PERM = 4099;

    private AutoTripBridge autoTripBridge;
    private String pendingUpdateUrl = null;
    private String pendingUpdateVer = null;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();
            autoTripBridge = new AutoTripBridge(this, webView);
            webView.addJavascriptInterface(autoTripBridge, "GarageProNative");
        }

        requestNotificationPermissionOnce();
        UpdateCheckReceiver.schedulePeriodicCheck(this);
        UpdateCheckReceiver.checkNowInBackground(this, false);
        captureUpdateIntent(getIntent());
    }

    private void requestNotificationPermissionOnce() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return;
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) return;
        SharedPreferences prefs = getSharedPreferences(PREFS_MAIN, Context.MODE_PRIVATE);
        if (!prefs.getBoolean(KEY_ASKED_NOTIF, false)) {
            prefs.edit().putBoolean(KEY_ASKED_NOTIF, true).apply();
            ActivityCompat.requestPermissions(this, new String[]{ Manifest.permission.POST_NOTIFICATIONS }, REQ_NOTIF_PERM);
        }
    }

    private void captureUpdateIntent(Intent intent) {
        if (intent == null) return;
        String url = intent.getStringExtra(UpdateCheckReceiver.EXTRA_AUTO_UPDATE_URL);
        if (url != null && !url.isEmpty()) {
            pendingUpdateUrl = url;
            pendingUpdateVer = intent.getStringExtra(UpdateCheckReceiver.EXTRA_AUTO_UPDATE_VER);
            intent.removeExtra(UpdateCheckReceiver.EXTRA_AUTO_UPDATE_URL);
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        captureUpdateIntent(intent);
        dispatchPendingAutoUpdate();
    }

    private void dispatchPendingAutoUpdate() {
        if (pendingUpdateUrl == null || pendingUpdateUrl.isEmpty()) return;
        if (getBridge() == null || getBridge().getWebView() == null) return;
        final String u = JSONObject.quote(pendingUpdateUrl);
        final String v = JSONObject.quote(pendingUpdateVer != null ? pendingUpdateVer : "");
        pendingUpdateUrl = null;
        pendingUpdateVer = null;
        getBridge().getWebView().postDelayed(() -> {
            if (getBridge() != null && getBridge().getWebView() != null) {
                getBridge().getWebView().evaluateJavascript(
                    "if (window.GP_UPDATER && window.GP_UPDATER.startUpdateFromNotification) { window.GP_UPDATER.startUpdateFromNotification(" + u + ", " + v + "); }",
                    null
                );
            }
        }, 700L);
    }

    @Override
    public void onResume() {
        super.onResume();
        if (autoTripBridge != null) {
            autoTripBridge.resumePendingApkInstall();
        }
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
        dispatchPendingAutoUpdate();
    }
}
