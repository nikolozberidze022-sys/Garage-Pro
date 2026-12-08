package com.garagepro.app;

import android.Manifest;
import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.SystemClock;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import org.json.JSONObject;

/**
 * Reliable Background Update Notification Engine:
 * - Persisted JobScheduler job (every 2h when network is available; survives app swipe & reboot).
 * - Doze-penetrating AlarmManager.setAndAllowWhileIdle backup (self-rescheduling every 2h).
 * - Only updates throttle timestamp AFTER a successful HTTP 200 (never locks out on offline checks).
 * - High-importance Notification Channel ("garage_pro_update_v2") for heads-up alerts in KA or EN.
 */
public class UpdateCheckReceiver extends BroadcastReceiver {
    public static final String ACTION_CHECK_UPDATE = "com.garagepro.app.ACTION_CHECK_UPDATE";
    public static final String EXTRA_AUTO_UPDATE_URL = "auto_update_apk_url";
    public static final String EXTRA_AUTO_UPDATE_VER = "auto_update_version";

    public static final String PREFS_UPDATE = "garage_pro_updates";
    public static final String KEY_APP_LANG = "app_lang";

    private static final String VERSION_URL = "https://raw.githubusercontent.com/nikolozberidze022-sys/Garage-Pro/main/data/version.json";
    private static final String DEFAULT_APK_URL = "https://github.com/nikolozberidze022-sys/Garage-Pro/releases/download/latest/GaragePRO.apk";
    private static final String KEY_LAST_NOTIFIED = "last_notified_vcode";
    private static final String KEY_LAST_CHECK_AT = "last_check_ms";
    private static final String CHANNEL_ID = "garage_pro_update_v2";
    private static final int NOTIF_ID = 7045;
    private static final int ALARM_REQ_CODE = 7046;
    private static final int JOB_ID = 7047;
    private static final long CHECK_INTERVAL_MS = 2L * 60L * 60L * 1000L; // 2 hours
    private static final long MIN_THROTTLE_MS = 30L * 60L * 1000L;       // 30 min after valid HTTP 200

    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null || intent == null) return;
        final Context appCtx = context.getApplicationContext();
        String act = intent.getAction();

        // Always keep both JobScheduler & Doze-safe Alarm armed after boot or app upgrade
        schedulePeriodicCheck(appCtx);

        if (Intent.ACTION_BOOT_COMPLETED.equals(act) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(act)) {
            return;
        }

        final PendingResult pr = goAsync();
        new Thread(() -> {
            try {
                performCheckSync(appCtx, false);
            } catch (Throwable ignored) {
            } finally {
                try { pr.finish(); } catch (Throwable ignored) {}
            }
        }).start();
    }

    public static void schedulePeriodicCheck(Context context) {
        if (context == null) return;
        Context appCtx = context.getApplicationContext();
        schedulePersistedJob(appCtx);
        scheduleNextAlarm(appCtx, CHECK_INTERVAL_MS);
    }

    private static void schedulePersistedJob(Context ctx) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.LOLLIPOP) return;
        try {
            JobScheduler js = (JobScheduler) ctx.getSystemService(Context.JOB_SCHEDULER_SERVICE);
            if (js == null) return;
            ComponentName cn = new ComponentName(ctx, UpdateCheckJobService.class);
            JobInfo.Builder b = new JobInfo.Builder(JOB_ID, cn)
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .setPeriodic(CHECK_INTERVAL_MS)
                .setPersisted(true);
            js.schedule(b.build());
        } catch (Throwable ignored) {}
    }

    private static void scheduleNextAlarm(Context ctx, long delayMs) {
        try {
            AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            Intent i = new Intent(ctx, UpdateCheckReceiver.class);
            i.setAction(ACTION_CHECK_UPDATE);
            PendingIntent pi = PendingIntent.getBroadcast(
                ctx, ALARM_REQ_CODE, i,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            long triggerAt = SystemClock.elapsedRealtime() + Math.max(35L * 60L * 1000L, delayMs);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                am.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, triggerAt, pi);
            } else {
                am.set(AlarmManager.ELAPSED_REALTIME_WAKEUP, triggerAt, pi);
            }
        } catch (Throwable ignored) {}
    }

    public static void checkNowInBackground(Context context, boolean force) {
        if (context == null) return;
        final Context appCtx = context.getApplicationContext();
        new Thread(() -> {
            try {
                performCheckSync(appCtx, force);
            } catch (Throwable ignored) {}
        }).start();
    }

    private static long getInstalledVersionCode(Context ctx) {
        try {
            PackageInfo pi = ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                return pi.getLongVersionCode();
            } else {
                return pi.versionCode;
            }
        } catch (Throwable e) {
            return 0L;
        }
    }

    public static void performCheckSync(Context ctx, boolean force) {
        if (ctx == null) return;
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS_UPDATE, Context.MODE_PRIVATE);
        long now = System.currentTimeMillis();
        long lastCheck = prefs.getLong(KEY_LAST_CHECK_AT, 0L);
        if (!force && (now - lastCheck) < MIN_THROTTLE_MS) {
            return;
        }

        HttpURLConnection conn = null;
        try {
            URL url = new URL(VERSION_URL + "?t=" + now);
            conn = (HttpURLConnection) url.openConnection();
            conn.setConnectTimeout(12000);
            conn.setReadTimeout(12000);
            conn.setUseCaches(false);
            conn.setRequestMethod("GET");
            conn.setRequestProperty("Cache-Control", "no-cache");
            conn.setRequestProperty("User-Agent", "GaragePRO-Android");
            if (conn.getResponseCode() != 200) return;

            StringBuilder sb = new StringBuilder();
            try (BufferedReader br = new BufferedReader(new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8))) {
                String line;
                while ((line = br.readLine()) != null) sb.append(line);
            }

            JSONObject json = new JSONObject(sb.toString());
            long remoteCode = json.optLong("versionCode", 0L);
            if (remoteCode <= 0L) return;

            // Mark successful check timestamp ONLY after valid HTTP 200 + JSON
            prefs.edit().putLong(KEY_LAST_CHECK_AT, now).apply();

            String remoteVer = json.optString("version", "");
            String notes = json.optString("notes", "");
            String notesEn = json.optString("notesEn", "");
            String apkUrl = json.optString("apkUrl", DEFAULT_APK_URL);
            long localCode = getInstalledVersionCode(ctx);

            if (remoteCode > localCode) {
                long lastNotified = prefs.getLong(KEY_LAST_NOTIFIED, 0L);
                if (force || remoteCode > lastNotified) {
                    if (postUpdateNotification(ctx, remoteVer, notes, notesEn, apkUrl)) {
                        prefs.edit().putLong(KEY_LAST_NOTIFIED, remoteCode).apply();
                    }
                }
            }
        } catch (Throwable ignored) {
        } finally {
            if (conn != null) conn.disconnect();
        }
    }

    private static boolean postUpdateNotification(Context ctx, String version, String notes, String notesEn, String apkUrl) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                return false;
            }
        }

        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return false;

        SharedPreferences prefs = ctx.getSharedPreferences(PREFS_UPDATE, Context.MODE_PRIVATE);
        boolean isEn = "en".equalsIgnoreCase(prefs.getString(KEY_APP_LANG, "ka"));

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(
                CHANNEL_ID,
                isEn ? "Garage PRO Updates" : "Garage PRO განახლებები",
                NotificationManager.IMPORTANCE_HIGH
            );
            ch.setDescription(isEn ? "Alerts when a new Garage PRO version is ready" : "შეტყობინება აპლიკაციის ახალი ვერსიის შესახებ");
            ch.enableVibration(true);
            nm.createNotificationChannel(ch);
        }

        Intent openIntent = new Intent(ctx, MainActivity.class);
        openIntent.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_NEW_TASK);
        openIntent.putExtra(EXTRA_AUTO_UPDATE_URL, apkUrl != null && !apkUrl.isEmpty() ? apkUrl : DEFAULT_APK_URL);
        openIntent.putExtra(EXTRA_AUTO_UPDATE_VER, version != null ? version : "");

        PendingIntent pi = PendingIntent.getActivity(
            ctx, NOTIF_ID, openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        String title;
        String body;
        if (isEn) {
            title = (version != null && !version.isEmpty())
                ? ("Garage PRO — New Update (v" + version + ")")
                : "Garage PRO — New Update Available";
            body = (notesEn != null && !notesEn.isEmpty())
                ? (notesEn + " • Tap to update")
                : "Tap to update automatically — all your cars and history stay safe.";
        } else {
            title = (version != null && !version.isEmpty())
                ? ("Garage PRO — ახალი განახლება (v" + version + ")")
                : "Garage PRO — ახალი განახლება";
            body = (notes != null && !notes.isEmpty())
                ? (notes + " • დააჭირე განახლებისთვის")
                : "დააჭირე ავტომატური განახლებისთვის — მონაცემები უცვლელად დარჩება";
        }

        NotificationCompat.Builder nb = new NotificationCompat.Builder(ctx, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.stat_sys_download_done)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setDefaults(NotificationCompat.DEFAULT_ALL)
            .setAutoCancel(true)
            .setContentIntent(pi);

        nm.notify(NOTIF_ID, nb.build());
        return true;
    }
}
