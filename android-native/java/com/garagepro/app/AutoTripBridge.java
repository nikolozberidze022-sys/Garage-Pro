package com.garagepro.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.NotificationManager;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

public class AutoTripBridge {
    public static final String PREFS_NAME = "garage_pro_auto_gps";
    public static final String KEY_CONFIG = "auto_config_json";
    public static final String KEY_PENDING_TRIPS = "pending_trips_json";
    public static final String KEY_LIVE_TRIP = "live_trip_json";
    public static final String KEY_LAST_ERROR = "auto_last_error";
    public static final String KEY_LAST_AUTO_EVENT = "lastAutoEvent";
    private static final int REQ_PERMS = 4041;

    public static void recordAutoEvent(Context context, String message) {
        if (context == null || message == null) return;
        try {
            String ts = new SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.US).format(new Date());
            String entry = ts + " | " + message;
            if (entry.length() > 260) {
                entry = entry.substring(0, 260);
            }
            SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            prefs.edit().putString(KEY_LAST_AUTO_EVENT, entry).apply();
        } catch (Throwable ignored) {}
    }

    private final Activity activity;
    private final WebView webView;
    private volatile boolean isDownloadingApk = false;
    private volatile File pendingInstallApk = null;

    public AutoTripBridge(Activity activity, WebView webView) {
        this.activity = activity;
        this.webView = webView;
    }

    private void evalJs(String js) {
        if (webView == null) return;
        activity.runOnUiThread(() -> {
            try {
                webView.evaluateJavascript(js, null);
            } catch (Exception ignored) {}
        });
    }

    @JavascriptInterface
    public boolean isAvailable() {
        return true;
    }

    @JavascriptInterface
    public void requestAutoTripPermissions() {
        activity.runOnUiThread(() -> {
            List<String> needed = new ArrayList<>();
            if (ContextCompat.checkSelfPermission(activity, Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
                needed.add(Manifest.permission.ACCESS_FINE_LOCATION);
                needed.add(Manifest.permission.ACCESS_COARSE_LOCATION);
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                if (ContextCompat.checkSelfPermission(activity, Manifest.permission.BLUETOOTH_CONNECT) != PackageManager.PERMISSION_GRANTED) {
                    needed.add(Manifest.permission.BLUETOOTH_CONNECT);
                }
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                if (ContextCompat.checkSelfPermission(activity, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                    needed.add(Manifest.permission.POST_NOTIFICATIONS);
                }
            }
            if (!needed.isEmpty()) {
                ActivityCompat.requestPermissions(activity, needed.toArray(new String[0]), REQ_PERMS);
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                if (ContextCompat.checkSelfPermission(activity, Manifest.permission.ACCESS_BACKGROUND_LOCATION) != PackageManager.PERMISSION_GRANTED) {
                    ActivityCompat.requestPermissions(activity, new String[]{ Manifest.permission.ACCESS_BACKGROUND_LOCATION }, REQ_PERMS + 1);
                }
            }
        });
    }

    @SuppressLint("MissingPermission")
    @JavascriptInterface
    public String getPairedBluetoothDevices() {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                if (ContextCompat.checkSelfPermission(activity, Manifest.permission.BLUETOOTH_CONNECT) != PackageManager.PERMISSION_GRANTED) {
                    return "{\"needPermission\":true}";
                }
            }
            BluetoothAdapter adapter = BluetoothAdapter.getDefaultAdapter();
            if (adapter == null) {
                return "[]";
            }
            Set<BluetoothDevice> bonded = adapter.getBondedDevices();
            JSONArray arr = new JSONArray();
            if (bonded != null) {
                for (BluetoothDevice dev : bonded) {
                    JSONObject obj = new JSONObject();
                    obj.put("name", dev.getName() != null ? dev.getName() : "Bluetooth");
                    obj.put("address", dev.getAddress() != null ? dev.getAddress() : "");
                    arr.put(obj);
                }
            }
            return arr.toString();
        } catch (Exception e) {
            return "[]";
        }
    }

    @JavascriptInterface
    public void saveAutoTripConfig(String jsonConfig) {
        SharedPreferences prefs = activity.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit().putString(KEY_CONFIG, jsonConfig != null ? jsonConfig : "{}").apply();
        CarConnectionReceiver.ensureStartedIfCarConnected(activity);
    }

    @JavascriptInterface
    public String getCarConnectionState() {
        return CarModeDetector.getConnectionStateJson(activity);
    }

    @JavascriptInterface
    public String getAutoTripHealth() {
        try {
            boolean fineLoc = ContextCompat.checkSelfPermission(activity, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
            boolean bgLoc = Build.VERSION.SDK_INT < Build.VERSION_CODES.Q
                ? fineLoc
                : ContextCompat.checkSelfPermission(activity, Manifest.permission.ACCESS_BACKGROUND_LOCATION) == PackageManager.PERMISSION_GRANTED;
            boolean btConnect = Build.VERSION.SDK_INT < Build.VERSION_CODES.S
                || ContextCompat.checkSelfPermission(activity, Manifest.permission.BLUETOOTH_CONNECT) == PackageManager.PERMISSION_GRANTED;
            boolean notifs = Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU
                || ContextCompat.checkSelfPermission(activity, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;

            boolean batteryUnrestricted = true;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                PowerManager pm = (PowerManager) activity.getSystemService(Context.POWER_SERVICE);
                if (pm != null) {
                    batteryUnrestricted = pm.isIgnoringBatteryOptimizations(activity.getPackageName());
                }
            }

            SharedPreferences prefs = activity.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            String lastError = prefs.getString(KEY_LAST_ERROR, "");
            String lastEvent = prefs.getString(KEY_LAST_AUTO_EVENT, "");

            JSONObject obj = new JSONObject();
            obj.put("available", true);
            obj.put("fineLocation", fineLoc);
            obj.put("backgroundLocation", bgLoc);
            obj.put("bluetoothConnect", btConnect);
            obj.put("notifications", notifs);
            obj.put("batteryUnrestricted", batteryUnrestricted);
            obj.put("lastError", lastError != null ? lastError : "");
            obj.put("lastAutoEvent", lastEvent != null ? lastEvent : "");
            return obj.toString();
        } catch (Throwable e) {
            return "{\"available\":true,\"fineLocation\":false,\"backgroundLocation\":false,\"bluetoothConnect\":true,\"notifications\":true,\"batteryUnrestricted\":false,\"lastError\":\"\",\"lastAutoEvent\":\"\"}";
        }
    }

    @JavascriptInterface
    public String getLastAutoDebug() {
        try {
            SharedPreferences prefs = activity.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            String ev = prefs.getString(KEY_LAST_AUTO_EVENT, "");
            return ev != null ? ev : "";
        } catch (Throwable e) {
            return "debug_read_error: " + e.getClass().getSimpleName();
        }
    }

    @JavascriptInterface
    public void requestIgnoreBatteryOptimizations() {
        activity.runOnUiThread(() -> {
            try {
                // Play Store compliant: open standard App Details screen without REQUEST_IGNORE_BATTERY_OPTIMIZATIONS
                Intent intent = new Intent(
                    Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                    Uri.parse("package:" + activity.getPackageName())
                );
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                activity.startActivity(intent);
            } catch (Throwable e) {
                try {
                    Intent fallback = new Intent(Settings.ACTION_SETTINGS);
                    fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    activity.startActivity(fallback);
                } catch (Throwable ignored) {}
            }
        });
    }

    @JavascriptInterface
    public void setAppearanceMode(String mode) {
        final boolean isLight = "light".equalsIgnoreCase(mode);
        activity.runOnUiThread(() -> {
            if (activity instanceof MainActivity) {
                ((MainActivity) activity).applySystemBarAppearance(isLight);
            }
        });
    }

    @JavascriptInterface
    public boolean isPlayStoreBuild() {
        return BuildConfig.IS_PLAY_STORE;
    }

    @JavascriptInterface
    public String consumePendingNotificationUpdate() {
        if (BuildConfig.IS_PLAY_STORE) return "";
        return MainActivity.consumePendingNotificationUpdatePayload();
    }

    @JavascriptInterface
    public void clearAutoTripError() {
        try {
            SharedPreferences prefs = activity.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            prefs.edit().putString(KEY_LAST_ERROR, "").apply();
        } catch (Throwable ignored) {}
    }

    @JavascriptInterface
    public void setAppLanguage(String lang) {
        try {
            String safe = "en".equalsIgnoreCase(lang) ? "en" : "ka";
            SharedPreferences prefs = activity.getSharedPreferences(UpdateCheckReceiver.PREFS_UPDATE, Context.MODE_PRIVATE);
            prefs.edit().putString(UpdateCheckReceiver.KEY_APP_LANG, safe).apply();
        } catch (Throwable ignored) {}
    }

    @JavascriptInterface
    public boolean areNotificationsEnabled() {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                if (ContextCompat.checkSelfPermission(activity, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                    return false;
                }
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                NotificationManager nm = (NotificationManager) activity.getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm != null && !nm.areNotificationsEnabled()) {
                    return false;
                }
            }
            return true;
        } catch (Throwable e) {
            return true;
        }
    }

    @JavascriptInterface
    public void requestNotificationPermission() {
        activity.runOnUiThread(() -> {
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                        && ContextCompat.checkSelfPermission(activity, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                    SharedPreferences mPrefs = activity.getSharedPreferences("garage_pro_main", Context.MODE_PRIVATE);
                    boolean askedBefore = mPrefs.getBoolean("asked_notif_perm", false);
                    boolean showRationale = ActivityCompat.shouldShowRequestPermissionRationale(activity, Manifest.permission.POST_NOTIFICATIONS);
                    if (!askedBefore || showRationale) {
                        mPrefs.edit().putBoolean("asked_notif_perm", true).apply();
                        ActivityCompat.requestPermissions(activity, new String[]{ Manifest.permission.POST_NOTIFICATIONS }, REQ_PERMS + 2);
                        return;
                    }
                    // Permanently denied previously -> open Android notification settings directly
                    Intent i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
                    i.putExtra(Settings.EXTRA_APP_PACKAGE, activity.getPackageName());
                    activity.startActivity(i);
                } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    Intent i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
                    i.putExtra(Settings.EXTRA_APP_PACKAGE, activity.getPackageName());
                    activity.startActivity(i);
                }
            } catch (Throwable e) {
                try {
                    Intent fallback = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + activity.getPackageName()));
                    activity.startActivity(fallback);
                } catch (Throwable ignored) {}
            }
        });
    }

    @JavascriptInterface
    public String getUpdateCheckDebug() {
        return UpdateCheckReceiver.getLastStatus(activity);
    }

    @JavascriptInterface
    public void triggerBackgroundUpdateCheck() {
        if (BuildConfig.IS_PLAY_STORE) return;
        UpdateCheckReceiver.schedulePeriodicCheck(activity, false);
        UpdateCheckReceiver.checkNowInBackground(activity, true);
    }

    @JavascriptInterface
    public String getAutoTripConfig() {
        SharedPreferences prefs = activity.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        return prefs.getString(KEY_CONFIG, "{}");
    }

    @JavascriptInterface
    public String consumePendingTrips() {
        SharedPreferences prefs = activity.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String raw = prefs.getString(KEY_PENDING_TRIPS, "[]");
        if (raw != null && !raw.equals("[]")) {
            prefs.edit().putString(KEY_PENDING_TRIPS, "[]").apply();
        }
        return raw != null ? raw : "[]";
    }

    @JavascriptInterface
    public String getLiveBackgroundTrip() {
        SharedPreferences prefs = activity.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        return prefs.getString(KEY_LIVE_TRIP, "{\"active\":false}");
    }

    @JavascriptInterface
    public void startManualBackgroundTrip(String vehicleId, String carName) {
        try {
            Intent i = new Intent(activity, AutoTripService.class);
            i.setAction(AutoTripService.ACTION_START);
            i.putExtra(AutoTripService.EXTRA_VEHICLE_ID, vehicleId != null ? vehicleId : "");
            i.putExtra(AutoTripService.EXTRA_CAR_NAME, carName != null ? carName : "Garage PRO");
            i.putExtra(AutoTripService.EXTRA_TRIGGER_NAME, "ხელით");
            i.putExtra(AutoTripService.EXTRA_TRIGGER_TYPE, "manual");
            ContextCompat.startForegroundService(activity, i);
            recordAutoEvent(activity, "MANUAL_START: " + (carName != null ? carName : "Garage PRO"));
        } catch (Throwable e) {
            recordAutoEvent(activity, "MANUAL_START_ERR: " + e.getClass().getSimpleName() + ": " + e.getMessage());
            try {
                SharedPreferences prefs = activity.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
                prefs.edit().putString(KEY_LAST_ERROR, "ფონური GPS ვერ გაეშვა — შეამოწმე ლოკაციის და ბატარეის ნებართვები.").apply();
            } catch (Throwable ignored) {}
        }
    }

    @JavascriptInterface
    public void stopBackgroundTrip(boolean saveTrip) {
        try {
            Intent i = new Intent(activity, AutoTripService.class);
            i.setAction(saveTrip ? AutoTripService.ACTION_STOP_SAVE : AutoTripService.ACTION_STOP_CANCEL);
            activity.startService(i);
            recordAutoEvent(activity, saveTrip ? "MANUAL_STOP_SAVE" : "MANUAL_STOP_CANCEL");
        } catch (Throwable e) {
            recordAutoEvent(activity, "MANUAL_STOP_ERR: " + e.getClass().getSimpleName());
        }
    }

    @JavascriptInterface
    public void downloadAndInstallApk(String apkUrl, String versionName) {
        if (BuildConfig.IS_PLAY_STORE) return;
        if (apkUrl == null || apkUrl.trim().isEmpty()) return;
        if (isDownloadingApk) return;
        isDownloadingApk = true;
        evalJs("if(window.GP_UPDATER&&window.GP_UPDATER.onDownloadProgress){window.GP_UPDATER.onDownloadProgress(1);}");

        new Thread(() -> {
            HttpURLConnection conn = null;
            try {
                String currentUrl = apkUrl.trim();
                for (int redir = 0; redir < 6; redir++) {
                    URL u = new URL(currentUrl);
                    conn = (HttpURLConnection) u.openConnection();
                    conn.setConnectTimeout(15000);
                    conn.setReadTimeout(30000);
                    conn.setInstanceFollowRedirects(false);
                    int code = conn.getResponseCode();
                    if (code == 301 || code == 302 || code == 303 || code == 307 || code == 308) {
                        String loc = conn.getHeaderField("Location");
                        conn.disconnect();
                        if (loc == null || loc.isEmpty()) throw new Exception("Redirect empty");
                        currentUrl = loc;
                        continue;
                    }
                    break;
                }

                if (conn == null || conn.getResponseCode() != 200) {
                    throw new Exception("HTTP " + (conn != null ? conn.getResponseCode() : 0));
                }

                long total = conn.getContentLengthLong();
                File outFile = new File(activity.getCacheDir(), "GaragePRO-update.apk");
                long downloaded = 0L;
                int lastPct = 1;

                try (InputStream in = conn.getInputStream(); FileOutputStream fos = new FileOutputStream(outFile)) {
                    byte[] buf = new byte[16384];
                    int read;
                    while ((read = in.read(buf)) != -1) {
                        fos.write(buf, 0, read);
                        downloaded += read;
                        if (total > 0L) {
                            int pct = (int) Math.min(99L, (downloaded * 100L) / total);
                            if (pct >= lastPct + 3) {
                                lastPct = pct;
                                evalJs("if(window.GP_UPDATER&&window.GP_UPDATER.onDownloadProgress){window.GP_UPDATER.onDownloadProgress(" + pct + ");}");
                            }
                        }
                    }
                }

                if (outFile.length() < 300_000L) {
                    throw new Exception("Incomplete APK");
                }

                evalJs("if(window.GP_UPDATER&&window.GP_UPDATER.onDownloadProgress){window.GP_UPDATER.onDownloadProgress(100);}");
                activity.runOnUiThread(() -> launchApkInstaller(outFile));
            } catch (Exception e) {
                evalJs("if(window.GP_UPDATER&&window.GP_UPDATER.onDownloadError){window.GP_UPDATER.onDownloadError('ჩამოტვირთვა ვერ მოხერხდა');}");
            } finally {
                if (conn != null) conn.disconnect();
                isDownloadingApk = false;
            }
        }).start();
    }

    private void launchApkInstaller(File apkFile) {
        if (apkFile == null || !apkFile.exists()) return;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                if (!activity.getPackageManager().canRequestPackageInstalls()) {
                    pendingInstallApk = apkFile;
                    evalJs("if(window.GP_UPDATER&&window.GP_UPDATER.onInstallPermissionNeeded){window.GP_UPDATER.onInstallPermissionNeeded();}");
                    Intent settingsIntent = new Intent(
                        Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + activity.getPackageName())
                    );
                    activity.startActivity(settingsIntent);
                    return;
                }
            }
            pendingInstallApk = null;
            Uri apkUri = FileProvider.getUriForFile(activity, activity.getPackageName() + ".fileprovider", apkFile);
            Intent installIntent = new Intent(Intent.ACTION_VIEW);
            installIntent.setDataAndType(apkUri, "application/vnd.android.package-archive");
            installIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            activity.startActivity(installIntent);
            evalJs("if(window.GP_UPDATER&&window.GP_UPDATER.onDownloadDone){window.GP_UPDATER.onDownloadDone();}");
        } catch (Exception e) {
            evalJs("if(window.GP_UPDATER&&window.GP_UPDATER.onDownloadError){window.GP_UPDATER.onDownloadError('ინსტალერი ვერ გაიხსნა');}");
        }
    }

    public void resumePendingApkInstall() {
        if (BuildConfig.IS_PLAY_STORE) return;
        File pending = pendingInstallApk;
        if (pending == null || !pending.exists()) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && activity.getPackageManager().canRequestPackageInstalls()) {
            launchApkInstaller(pending);
        }
    }

    @JavascriptInterface
    public void openExternalUrl(String url) {
        if (url == null || url.trim().isEmpty()) return;
        activity.runOnUiThread(() -> {
            try {
                Intent browserIntent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                browserIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                activity.startActivity(browserIntent);
            } catch (Exception ignored) {}
        });
    }

    @JavascriptInterface
    public void shareTextFile(String filename, String content, String mimeType) {
        activity.runOnUiThread(() -> {
            String safeName = (filename != null && !filename.isEmpty()) ? filename.replaceAll("[^a-zA-Z0-9._-]", "_") : "garage_pro_export.txt";
            String mime = (mimeType != null && !mimeType.isEmpty()) ? mimeType : "text/plain";
            try {
                File outFile = new File(activity.getCacheDir(), safeName);
                try (FileOutputStream fos = new FileOutputStream(outFile)) {
                    fos.write((content != null ? content : "").getBytes(StandardCharsets.UTF_8));
                }
                Uri uri = FileProvider.getUriForFile(activity, activity.getPackageName() + ".fileprovider", outFile);
                Intent share = new Intent(Intent.ACTION_SEND);
                share.setType(mime);
                share.putExtra(Intent.EXTRA_STREAM, uri);
                share.putExtra(Intent.EXTRA_SUBJECT, safeName);
                share.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                activity.startActivity(Intent.createChooser(share, "გაზიარება — Garage PRO"));
            } catch (Exception e) {
                try {
                    Intent fallback = new Intent(Intent.ACTION_SEND);
                    fallback.setType("text/plain");
                    fallback.putExtra(Intent.EXTRA_TEXT, content != null ? content : "");
                    activity.startActivity(Intent.createChooser(fallback, "გაზიარება — Garage PRO"));
                } catch (Exception ignored) {}
            }
        });
    }

    @JavascriptInterface
    public void shareImageBase64(String filename, String base64Data) {
        activity.runOnUiThread(() -> {
            String safeName = (filename != null && !filename.isEmpty()) ? filename.replaceAll("[^a-zA-Z0-9._-]", "_") : "GaragePRO_QR.png";
            try {
                byte[] imgBytes = Base64.decode(base64Data != null ? base64Data : "", Base64.DEFAULT);
                File outFile = new File(activity.getCacheDir(), safeName);
                try (FileOutputStream fos = new FileOutputStream(outFile)) {
                    fos.write(imgBytes);
                }
                Uri uri = FileProvider.getUriForFile(activity, activity.getPackageName() + ".fileprovider", outFile);
                Intent share = new Intent(Intent.ACTION_SEND);
                share.setType("image/png");
                share.putExtra(Intent.EXTRA_STREAM, uri);
                share.putExtra(Intent.EXTRA_SUBJECT, safeName);
                share.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                activity.startActivity(Intent.createChooser(share, "QR ბარათის გაზიარება — Garage PRO"));
            } catch (Exception ignored) {}
        });
    }
}
