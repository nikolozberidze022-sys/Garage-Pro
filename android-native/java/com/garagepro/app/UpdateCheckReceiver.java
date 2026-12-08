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
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import org.json.JSONObject;

/**
 * Background Update Notification Engine (GitHub Sideload APK builds only; disabled in Play Store builds):
 * - Persisted JobScheduler job (every 15 min when network is available; survives app swipe & reboot).
 * - Doze-penetrating AlarmManager.setAndAllowWhileIdle backup (self-rescheduling every 15 min).
 * - Skips system status-bar notifications when the app is currently in the foreground.
 * - Cancels stale notifications on MY_PACKAGE_REPLACED or when installed version is already up to date.
 */
public class UpdateCheckReceiver extends BroadcastReceiver {
    public static final String ACTION_CHECK_UPDATE = "com.garagepro.app.ACTION_CHECK_UPDATE";
    public static final String EXTRA_AUTO_UPDATE_URL = "auto_update_apk_url";
    public static final String EXTRA_AUTO_UPDATE_VER = "auto_update_version";
    public static final String EXTRA_AUTO_UPDATE_VCODE = "auto_update_vcode";

    public static final String PREFS_UPDATE = "garage_pro_updates";
    public static final String KEY_APP_LANG = "app_lang";

    private static final String VERSION_URL = "https://raw.githubusercontent.com/nikolozberidze022-sys/Garage-Pro/main/data/version.json";
    private static final String DEFAULT_APK_URL = "https://github.com/nikolozberidze022-sys/Garage-Pro/releases/download/latest/GaragePRO.apk";
    private static final String KEY_LAST_NOTIFIED = "last_notified_vcode";
    private static final String KEY_LAST_CHECK_AT = "last_check_ms";
    private static final String KEY_NEXT_ALARM_AT = "next_alarm_wall_ms";
    private static final String KEY_SCHED_VER = "sched_engine_ver";
    private static final String KEY_LAST_STATUS = "last_check_status";
    private static final int CURRENT_SCHED_VER = 2;

    private static final String CHANNEL_ID = "garage_pro_update_v2";
    private static final int NOTIF_ID = 7045;
    private static final int ALARM_REQ_CODE = 7046;
    private static final int JOB_ID = 7047;
    private static final long CHECK_INTERVAL_MS = 15L * 60L * 1000L;
    private static final long MIN_THROTTLE_MS = 10L * 60L * 1000L;

    @Override
    public void onReceive(Context context, Intent intent) {
        if (BuildConfig.IS_PLAY_STORE || context == null || intent == null) return;
        final Context appCtx = context.getApplicationContext();
        String act = intent.getAction();

        if (Intent.ACTION_MY_PACKAGE_REPLACED.equals(act)) {
            cancelUpdateNotification(appCtx);
            schedulePeriodicCheck(appCtx, true);
            return;
        }

        if (Intent.ACTION_BOOT_COMPLETED.equals(act)) {
            schedulePeriodicCheck(appCtx, true);
            return;
        }

        scheduleNextAlarm(appCtx, CHECK_INTERVAL_MS, true);
        schedulePersistedJob(appCtx, false);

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

    public static void cancelUpdateNotification(Context ctx) {
        if (ctx == null) return;
        try {
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.cancel(NOTIF_ID);
        } catch (Throwable ignored) {}
    }

    public static void schedulePeriodicCheck(Context context) {
        schedulePeriodicCheck(context, false);
    }

    public static void schedulePeriodicCheck(Context context, boolean forceReschedule) {
        if (BuildConfig.IS_PLAY_STORE || context == null) return;
        Context appCtx = context.getApplicationContext();
        SharedPreferences prefs = appCtx.getSharedPreferences(PREFS_UPDATE, Context.MODE_PRIVATE);
        boolean upgradedEngine = prefs.getInt(KEY_SCHED_VER, 0) < CURRENT_SCHED_VER;
        boolean force = forceReschedule || upgradedEngine;
        schedulePersistedJob(appCtx, force);
        scheduleNextAlarm(appCtx, CHECK_INTERVAL_MS, force);
        if (upgradedEngine) {
            prefs.edit().putInt(KEY_SCHED_VER, CURRENT_SCHED_VER).apply();
        }
    }

    public static void ensureAlarmArmed(Context context) {
        if (BuildConfig.IS_PLAY_STORE || context == null) return;
        scheduleNextAlarm(context.getApplicationContext(), CHECK_INTERVAL_MS, false);
    }

    private static void schedulePersistedJob(Context ctx, boolean forceReschedule) {
        if (BuildConfig.IS_PLAY_STORE || Build.VERSION.SDK_INT < Build.VERSION_CODES.LOLLIPOP) return;
        try {
            JobScheduler js = (JobScheduler) ctx.getSystemService(Context.JOB_SCHEDULER_SERVICE);
            if (js == null) return;
            if (!forceReschedule && Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                JobInfo existing = js.getPendingJob(JOB_ID);
                if (existing != null && existing.getIntervalMillis() <= CHECK_INTERVAL_MS + 60_000L) {
                    return;
                }
            }
            ComponentName cn = new ComponentName(ctx, UpdateCheckJobService.class);
            JobInfo.Builder b = new JobInfo.Builder(JOB_ID, cn)
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .setPeriodic(CHECK_INTERVAL_MS)
                .setPersisted(true);
            js.schedule(b.build());
        } catch (Throwable ignored) {}
    }

    private static void scheduleNextAlarm(Context ctx, long delayMs, boolean forceReschedule) {
        if (BuildConfig.IS_PLAY_STORE) return;
        try {
            SharedPreferences prefs = ctx.getSharedPreferences(PREFS_UPDATE, Context.MODE_PRIVATE);
            long nowWall = System.currentTimeMillis();
            long plannedWall = prefs.getLong(KEY_NEXT_ALARM_AT, 0L);
            if (!forceReschedule && plannedWall > (nowWall + 15_000L) && plannedWall <= (nowWall + CHECK_INTERVAL_MS + 120_000L)) {
                return;
            }
            AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            Intent i = new Intent(ctx, UpdateCheckReceiver.class);
            i.setAction(ACTION_CHECK_UPDATE);
            PendingIntent pi = PendingIntent.getBroadcast(
                ctx, ALARM_REQ_CODE, i,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            long safeDelay = Math.max(CHECK_INTERVAL_MS, delayMs);
            long triggerAt = SystemClock.elapsedRealtime() + safeDelay;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                am.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, triggerAt, pi);
            } else {
                am.set(AlarmManager.ELAPSED_REALTIME_WAKEUP, triggerAt, pi);
            }
            prefs.edit().putLong(KEY_NEXT_ALARM_AT, nowWall + safeDelay).apply();
        } catch (Throwable ignored) {}
    }

    public static void checkNowInBackground(Context context, boolean force) {
        if (BuildConfig.IS_PLAY_STORE || context == null) return;
        final Context appCtx = context.getApplicationContext();
        new Thread(() -> {
            try {
                performCheckSync(appCtx, force);
            } catch (Throwable ignored) {}
        }).start();
    }

    public static String getLastStatus(Context ctx) {
        if (ctx == null) return "";
        try {
            SharedPreferences prefs = ctx.getSharedPreferences(PREFS_UPDATE, Context.MODE_PRIVATE);
            return prefs.getString(KEY_LAST_STATUS, "");
        } catch (Throwable e) {
            return "";
        }
    }

    private static void recordStatus(SharedPreferences prefs, String msg) {
        try {
            String ts = new SimpleDateFormat("HH:mm", Locale.US).format(new Date());
            prefs.edit().putString(KEY_LAST_STATUS, ts + " • " + msg).apply();
        } catch (Throwable ignored) {}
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
        if (BuildConfig.IS_PLAY_STORE || ctx == null) return;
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
            int code = conn.getResponseCode();
            if (code != 200) {
                recordStatus(prefs, "HTTP " + code);
                return;
            }

            StringBuilder sb = new StringBuilder();
            try (BufferedReader br = new BufferedReader(new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8))) {
                String line;
                while ((line = br.readLine()) != null) sb.append(line);
            }

            JSONObject json = new JSONObject(sb.toString());
            long remoteCode = json.optLong("versionCode", 0L);
            if (remoteCode <= 0L) return;

            prefs.edit().putLong(KEY_LAST_CHECK_AT, now).apply();

            String remoteVer = json.optString("version", "");
            String apkUrl = json.optString("apkUrl", DEFAULT_APK_URL);
            long localCode = getInstalledVersionCode(ctx);

            if (remoteCode > localCode) {
                // Skip posting redundant status-bar notification while user is actively inside the app
                if (MainActivity.isAppInForeground) {
                    recordStatus(prefs, "fg_skip v" + remoteVer);
                    return;
                }
                long lastNotified = prefs.getLong(KEY_LAST_NOTIFIED, 0L);
                if (force || remoteCode > lastNotified) {
                    if (postUpdateNotification(ctx, remoteVer, remoteCode, apkUrl)) {
                        prefs.edit().putLong(KEY_LAST_NOTIFIED, remoteCode).apply();
                        recordStatus(prefs, "notified v" + remoteVer);
                    } else {
                        recordStatus(prefs, "perm_blocked v" + remoteVer);
                    }
                } else {
                    recordStatus(prefs, "already_notified v" + remoteVer);
                }
            } else {
                cancelUpdateNotification(ctx);
                recordStatus(prefs, "up_to_date (" + localCode + ")");
            }
        } catch (Throwable e) {
            recordStatus(prefs, "net_err: " + e.getClass().getSimpleName());
        } finally {
            if (conn != null) conn.disconnect();
        }
    }

    private static NotificationManager ensureUpdateChannel(Context ctx, boolean isEn) {
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return null;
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
        return nm;
    }

    private static boolean canPostNotifications(Context ctx) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                return false;
            }
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null && !nm.areNotificationsEnabled()) {
                return false;
            }
        }
        return true;
    }

    private static boolean postUpdateNotification(Context ctx, String version, long versionCode, String apkUrl) {
        if (BuildConfig.IS_PLAY_STORE || !canPostNotifications(ctx)) return false;

        SharedPreferences prefs = ctx.getSharedPreferences(PREFS_UPDATE, Context.MODE_PRIVATE);
        boolean isEn = "en".equalsIgnoreCase(prefs.getString(KEY_APP_LANG, "ka"));
        NotificationManager nm = ensureUpdateChannel(ctx, isEn);
        if (nm == null) return false;

        Intent openIntent = new Intent(ctx, MainActivity.class);
        openIntent.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_NEW_TASK);
        openIntent.putExtra(EXTRA_AUTO_UPDATE_URL, apkUrl != null && !apkUrl.isEmpty() ? apkUrl : DEFAULT_APK_URL);
        openIntent.putExtra(EXTRA_AUTO_UPDATE_VER, version != null ? version : "");
        openIntent.putExtra(EXTRA_AUTO_UPDATE_VCODE, versionCode);

        PendingIntent pi = PendingIntent.getActivity(
            ctx, NOTIF_ID, openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        String title;
        String body;
        if (isEn) {
            title = (version != null && !version.isEmpty())
                ? ("Garage PRO — New Version v" + version)
                : "Garage PRO — Update Available";
            body = "A new version of the app is available. Tap to update.";
        } else {
            title = (version != null && !version.isEmpty())
                ? ("Garage PRO — ახალი ვერსია v" + version)
                : "Garage PRO — ხელმისაწვდომია განახლება";
            body = "ხელმისაწვდომია აპლიკაციის ახალი ვერსია. განახლებისთვის დააჭირეთ.";
        }

        NotificationCompat.Builder nb = new NotificationCompat.Builder(ctx, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.stat_sys_download_done)
            .setContentTitle(title)
            .setContentText(body)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setDefaults(NotificationCompat.DEFAULT_ALL)
            .setAutoCancel(true)
            .setContentIntent(pi);

        nm.notify(NOTIF_ID, nb.build());
        return true;
    }
}
