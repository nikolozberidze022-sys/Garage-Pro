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

public class MainActivity extends BridgeActivity {
    public static final String PREFS_MAIN = "garage_pro_main";
    private static final String KEY_ASKED_NOTIF = "asked_notif_perm";
    private static final String KEY_THEME_MODE = "appearance_mode";
    private static final int REQ_NOTIF_PERM = 4099;

    public static volatile boolean isAppInForeground = false;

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
        SideloadUpdater.onAppCreated(this, getIntent());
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
                    Insets ime = windowInsets.getInsets(WindowInsetsCompat.Type.ime());
                    int bottomPad = Math.max(sys.bottom, ime.bottom);
                    v.setPadding(sys.left, sys.top, sys.right, bottomPad);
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

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        SideloadUpdater.captureUpdateIntent(intent);
        notifyWebViewOfPendingUpdate();
    }

    private void notifyWebViewOfPendingUpdate() {
        if (!SideloadUpdater.hasPendingNotificationUpdate()) return;
        if (getBridge() == null || getBridge().getWebView() == null) return;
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
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == AutoTripBridge.REQ_FG_LOCATION) {
            boolean granted = ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                || ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
            if (getBridge() != null && getBridge().getWebView() != null) {
                final String js = "if (window.GP_PRICES && window.GP_PRICES.onNativeLocationPermissionResult) { window.GP_PRICES.onNativeLocationPermissionResult(" + (granted ? "true" : "false") + "); }";
                getBridge().getWebView().post(() -> {
                    if (getBridge() != null && getBridge().getWebView() != null) {
                        getBridge().getWebView().evaluateJavascript(js, null);
                    }
                });
            }
            return;
        }
        if (requestCode == AutoTripBridge.REQ_PERMS_THEN_BG) {
            boolean hasFine = ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
            if (hasFine && Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                if (ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_BACKGROUND_LOCATION) != PackageManager.PERMISSION_GRANTED) {
                    ActivityCompat.requestPermissions(
                        this,
                        new String[]{ Manifest.permission.ACCESS_BACKGROUND_LOCATION },
                        AutoTripBridge.REQ_PERMS + 1
                    );
                }
            }
        }
        if (requestCode == AutoTripBridge.REQ_PERMS
                || requestCode == AutoTripBridge.REQ_PERMS + 1
                || requestCode == AutoTripBridge.REQ_PERMS_THEN_BG) {
            if (getBridge() != null && getBridge().getWebView() != null) {
                getBridge().getWebView().post(() -> {
                    if (getBridge() != null && getBridge().getWebView() != null) {
                        getBridge().getWebView().evaluateJavascript(
                            "if (window.GP_GPS && window.GP_GPS.renderUi) { window.GP_GPS.renderUi(); }",
                            null
                        );
                    }
                });
            }
        }
    }

    @Override
    public void onResume() {
        super.onResume();
        isAppInForeground = true;
        if (autoTripBridge != null) {
            autoTripBridge.resumePendingApkInstall();
        }
        CarConnectionReceiver.ensureStartedIfCarConnected(this);
        LocalReminderManager.checkAndNotifyIfDue(this, false);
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
