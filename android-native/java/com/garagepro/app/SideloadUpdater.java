package com.garagepro.app;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.webkit.WebView;
import androidx.core.content.FileProvider;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import org.json.JSONObject;

/**
 * GitHub Sideload Self-Updater & Background Update Coordinator.
 * In Google Play Store (.aab) builds, build-play-aab.yml swaps this entire class with an empty
 * no-op stub and excludes UpdateCheckReceiver/UpdateCheckJobService so zero sideload bytecode
 * or APK-installer strings exist in the final Play Store DEX files.
 */
public class SideloadUpdater {
    private static final Object PENDING_UPD_LOCK = new Object();
    private static String pendingUpdatePayloadJson = "";

    private final Activity activity;
    private final WebView webView;
    private volatile boolean isDownloadingApk = false;
    private volatile File pendingInstallApk = null;

    public SideloadUpdater(Activity activity, WebView webView) {
        this.activity = activity;
        this.webView = webView;
    }

    public static void onAppCreated(Activity activity, Intent launchIntent) {
        if (BuildConfig.IS_PLAY_STORE || activity == null) return;
        UpdateCheckReceiver.schedulePeriodicCheck(activity, false);
        captureUpdateIntent(launchIntent);
    }

    public static void onTripSaved(Context ctx) {
        if (BuildConfig.IS_PLAY_STORE || ctx == null) return;
        UpdateCheckReceiver.checkNowInBackground(ctx, false);
    }

    public static void setAppLanguage(Context ctx, String lang) {
        if (ctx == null) return;
        try {
            String safe = "en".equalsIgnoreCase(lang) ? "en" : "ka";
            SharedPreferences prefs = ctx.getSharedPreferences(UpdateCheckReceiver.PREFS_UPDATE, Context.MODE_PRIVATE);
            prefs.edit().putString(UpdateCheckReceiver.KEY_APP_LANG, safe).apply();
        } catch (Throwable ignored) {}
    }

    public static void triggerBackgroundUpdateCheck(Context ctx) {
        if (BuildConfig.IS_PLAY_STORE || ctx == null) return;
        UpdateCheckReceiver.schedulePeriodicCheck(ctx, false);
        UpdateCheckReceiver.checkNowInBackground(ctx, true);
    }

    public static String getUpdateCheckDebug(Context ctx) {
        if (BuildConfig.IS_PLAY_STORE || ctx == null) return "";
        return UpdateCheckReceiver.getLastStatus(ctx);
    }

    public static void captureUpdateIntent(Intent intent) {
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

    public static boolean hasPendingNotificationUpdate() {
        if (BuildConfig.IS_PLAY_STORE) return false;
        synchronized (PENDING_UPD_LOCK) {
            return pendingUpdatePayloadJson != null && !pendingUpdatePayloadJson.isEmpty();
        }
    }

    public static String consumePendingNotificationUpdate() {
        if (BuildConfig.IS_PLAY_STORE) return "";
        synchronized (PENDING_UPD_LOCK) {
            String out = pendingUpdatePayloadJson;
            pendingUpdatePayloadJson = "";
            return out != null ? out : "";
        }
    }

    private void evalJs(String js) {
        if (webView == null || activity == null) return;
        activity.runOnUiThread(() -> {
            try {
                webView.evaluateJavascript(js, null);
            } catch (Exception ignored) {}
        });
    }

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
        if (BuildConfig.IS_PLAY_STORE || apkFile == null || !apkFile.exists()) return;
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
}
