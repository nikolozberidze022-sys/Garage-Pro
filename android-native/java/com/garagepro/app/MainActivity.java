package com.garagepro.app;

import android.Manifest;
import android.app.UiModeManager;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.webkit.WebView;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    public static final String PREFS_MAIN = "garage_pro_main";
    private static final String KEY_ASKED_NOTIF = "asked_notif_perm";
    private static final String KEY_THEME_MODE = "appearance_mode";
    private static final int REQ_NOTIF_PERM = 4099;

    public static volatile boolean isAppInForeground = false;

    private static final Object PENDING_UPD_LOCK = new Object();
    private static String pendingUpdatePayloadJson = "";

    private AutoTripBridge autoTripBridge;
    private CarConnectionReceiver dynamicCarReceiver;
    private boolean dynamicCarReceiverRegistered = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        applyEdgeToEdgeInsets();

        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();
            autoTripBridge = new AutoTripBridge(this, webView);
            webView.addJavascriptInterface(autoTripBridge, "GarageProNative");
        }

        registerDynamicCarReceiver();
        requestNotificationPermissionOnce();

        if (!BuildConfig.IS_PLAY_STORE) {
            UpdateCheckReceiver.schedulePeriodicCheck(this, false);
            captureUpdateIntent(getIntent());
        }
    }

    private void applyEdgeToEdgeInsets() {
        try {
            Window window = getWindow();
            WindowCompat.setDecorFitsSystemWindows(window, false);
            SharedPreferences prefs = getSharedPreferences(PREFS_MAIN, Context.MODE_PRIVATE);
            boolean isLight = "light".equals(prefs.getString(KEY_THEME_MODE, "dark"));
            applySystemBarAppearance(isLight);

            View content = findViewById(android.R.id.content);
            if (content != null) {
                ViewCompat.setOnApplyWindowInsetsListener(content, (v, windowInsets) -> {
                    Insets sys = windowInsets.getInsets(
                        WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
                    );
                    v.setPadding(sys.left, sys.top, sys.right, sys.bottom);
                    return WindowInsetsCompat.CONSUMED;
                });
                ViewCompat.requestApplyInsets(content);
            }
        } catch (Throwable ignored) {}
    }

    public void applySystemBarAppearance(boolean isLight) {
        try {
            Window window = getWindow();
            int bg = isLight ? Color.parseColor("#f3f5f4") : Color.parseColor("#0a0e0d");
            View decor = window.getDecorView();
            decor.setBackgroundColor(bg);
            View content = findViewById(android.R.id.content);
            if (content != null) {
                content.setBackgroundColor(bg);
            }
            if (Build.VERSION.SDK_INT < 35) {
                window.setStatusBarColor(bg);
                window.setNavigationBarColor(bg);
            }
            WindowInsetsControllerCompat ctrl = WindowCompat.getInsetsController(window, decor);
            if (ctrl != null) {
                ctrl.setAppearanceLightStatusBars(isLight);
                ctrl.setAppearanceLightNavigationBars(isLight);
            }
            SharedPreferences prefs = getSharedPreferences(PREFS_MAIN, Context.MODE_PRIVATE);
            prefs.edit().putString(KEY_THEME_MODE, isLight ? "light" : "dark").apply();
        } catch (Throwable ignored) {}
    }

    private void registerDynamicCarReceiver() {
        if (dynamicCarReceiverRegistered) return;
        try {
            dynamicCarReceiver = new CarConnectionReceiver();
            IntentFilter filter = new IntentFilter();
            filter.addAction(CarModeDetector.ACTION_CAR_CONNECTION_UPDATED);
            filter.addAction(UiModeManager.ACTION_ENTER_CAR_MODE);
            filter.addAction(UiModeManager.ACTION_EXIT_CAR_MODE);
            filter.addAction(CarModeDetector.ACTION_ENTER_CAR_MODE_PRIORITIZED);
            filter.addAction(CarModeDetector.ACTION_EXIT_CAR_MODE_PRIORITIZED);
            filter.addAction(Intent.ACTION_DOCK_EVENT);
            ContextCompat.registerReceiver(
                this,
                dynamicCarReceiver,
                filter,
                ContextCompat.RECEIVER_EXPORTED
            );
            dynamicCarReceiverRegistered = true;
        } catch (Throwable ignored) {}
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
        if (BuildConfig.IS_PLAY_STORE || intent == null) return;
        String url = intent.getStringExtra(UpdateCheckReceiver.EXTRA_AUTO_UPDATE_URL);
        if (url != null && !url.trim().isEmpty()) {
            String ver = intent.getStringExtra(UpdateCheckReceiver.EXTRA_AUTO_UPDATE_VER);
            long vcode = intent.getLongExtra(UpdateCheckReceiver.EXTRA_AUTO_UPDATE_VCODE, 0L);
            intent.removeExtra(UpdateCheckReceiver.EXTRA_AUTO_UPDATE_URL);
            intent.removeExtra(UpdateCheckReceiver.EXTRA_AUTO_UPDATE_VER);
            intent.removeExtra(UpdateCheckReceiver.EXTRA_AUTO_UPDATE_VCODE);
            try {
                JSONObject obj = new JSONObject();
                obj.put("url", url.trim());
                obj.put("versionName", ver != null ? ver : "");
                obj.put("versionCode", vcode);
                synchronized (PENDING_UPD_LOCK) {
                    pendingUpdatePayloadJson = obj.toString();
                }
            } catch (Throwable ignored) {}
        }
    }

    public static String consumePendingNotificationUpdatePayload() {
        if (BuildConfig.IS_PLAY_STORE) return "";
        synchronized (PENDING_UPD_LOCK) {
            String out = pendingUpdatePayloadJson;
            pendingUpdatePayloadJson = "";
            return out != null ? out : "";
        }
    }

    private static boolean hasPendingNotificationUpdate() {
        if (BuildConfig.IS_PLAY_STORE) return false;
        synchronized (PENDING_UPD_LOCK) {
            return pendingUpdatePayloadJson != null && !pendingUpdatePayloadJson.isEmpty();
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (!BuildConfig.IS_PLAY_STORE) {
            captureUpdateIntent(intent);
            notifyWebViewOfPendingUpdate();
        }
    }

    private void notifyWebViewOfPendingUpdate() {
        if (BuildConfig.IS_PLAY_STORE || !hasPendingNotificationUpdate()) return;
        if (getBridge() == null || getBridge().getWebView() == null) return;
        // JS atomically calls GarageProNative.consumePendingNotificationUpdate() when ready;
        // if WebView is still cold-starting, payload remains safely stored until GP_UPDATER initializes.
        getBridge().getWebView().post(() -> {
            if (getBridge() != null && getBridge().getWebView() != null) {
                getBridge().getWebView().evaluateJavascript(
                    "if (window.GP_UPDATER && window.GP_UPDATER.checkPendingNotificationUpdate) { window.GP_UPDATER.checkPendingNotificationUpdate(); }",
                    null
                );
            }
        });
    }

    @Override
    public void onResume() {
        super.onResume();
        isAppInForeground = true;
        if (!BuildConfig.IS_PLAY_STORE && autoTripBridge != null) {
            autoTripBridge.resumePendingApkInstall();
        }
        CarConnectionReceiver.ensureStartedIfCarConnected(this);
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().post(() -> {
                if (getBridge() != null && getBridge().getWebView() != null) {
                    getBridge().getWebView().evaluateJavascript(
                        "if (window.GP_GPS && window.GP_GPS.syncNativeTrips) { window.GP_GPS.syncNativeTrips(); } if (window.GP_UPDATER && window.GP_UPDATER.renderNotifStatus) { window.GP_UPDATER.renderNotifStatus(); }",
                        null
                    );
                }
            });
        }
        notifyWebViewOfPendingUpdate();
    }

    @Override
    public void onPause() {
        isAppInForeground = false;
        super.onPause();
    }

    @Override
    public void onDestroy() {
        isAppInForeground = false;
        if (dynamicCarReceiverRegistered && dynamicCarReceiver != null) {
            try {
                unregisterReceiver(dynamicCarReceiver);
            } catch (Throwable ignored) {}
            dynamicCarReceiverRegistered = false;
        }
        super.onDestroy();
    }
}
