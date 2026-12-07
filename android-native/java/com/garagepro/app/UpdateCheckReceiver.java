package com.garagepro.app;

import android.Manifest;
import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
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

public class UpdateCheckReceiver extends BroadcastReceiver {
    public static final String ACTION_CHECK_UPDATE = "com.garagepro.app.ACTION_CHECK_UPDATE";
    public static final String EXTRA_AUTO_UPDATE_URL = "auto_update_apk_url";
    public static final String EXTRA_AUTO_UPDATE_VER = "auto_update_version";

    private static final String VERSION_URL = "https://raw.githubusercontent.com/nikolozberidze022-sys/Garage-Pro/main/data/version.json";
    private static final String DEFAULT_APK_URL = "https://github.com/nikolozberidze022-sys/Garage-Pro/releases/download/latest/GaragePRO.apk";
    private static final String PREFS_UPDATE = "garage_pro_updates";
    private static final String KEY_LAST_NOTIFIED = "last_notified_vcode";
    private static final String KEY_LAST_CHECK_AT = "last_check_ms";
    private static final String CHANNEL_ID = "garage_pro_update_channel";
    private static final int NOTIF_ID = 7045;
    private static final int ALARM_REQ_CODE = 7046;

    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null || intent == null) return;
        String act = intent.getAction();
        if (Intent.ACTION_BOOT_COMPLETED.equals(act)) {
            schedulePeriodicCheck(context);
            return;
        }
        final PendingResult pr = goAsync();
        new Thread(() -> {
            try {
                performCheck(context.getApplicationContext(), false);
            } catch (Exception ignored) {
            } finally {
                try { pr.finish(); } catch (Exception ignored) {}
            }
        }).start();
    }

    public static void schedulePeriodicCheck(Context context) {
        if (context == null) return;
        try {
            AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
            if (am == null) return;
            Intent i = new Intent(context, UpdateCheckReceiver.class);
            i.setAction(ACTION_CHECK_UPDATE);
            PendingIntent pi = PendingIntent.getBroadcast(
                context, ALARM_REQ_CODE, i,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            long interval = 6L * 60L * 60L * 1000L; // Every 6 hours (battery-friendly inexact alarm)
            long firstTrigger = SystemClock.elapsedRealtime() + (45L * 60L * 1000L);
            am.setInexactRepeating(AlarmManager.ELAPSED_REALTIME_WAKEUP, firstTrigger, interval, pi);
        } catch (Exception ignored) {}
    }

    public static void checkNowInBackground(Context context, boolean force) {
        if (context == null) return;
        final Context appCtx = context.getApplicationContext();
        new Thread(() -> {
            try {
                performCheck(appCtx, force);
            } catch (Exception ignored) {}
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
        } catch (Exception e) {
            return 0L;
        }
    }

    private static void performCheck(Context ctx, boolean force) {
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS_UPDATE, Context.MODE_PRIVATE);
        long now = System.currentTimeMillis();
        long lastCheck = prefs.getLong(KEY_LAST_CHECK_AT, 0L);
        if (!force && (now - lastCheck) < (3L * 60L * 60L * 1000L)) {
            return;
        }
        prefs.edit().putLong(KEY_LAST_CHECK_AT, now).apply();

        HttpURLConnection conn = null;
        try {
            URL url = new URL(VERSION_URL + "?t=" + now);
            conn = (HttpURLConnection) url.openConnection();
            conn.setConnectTimeout(10000);
            conn.setReadTimeout(10000);
            conn.setRequestMethod("GET");
            if (conn.getResponseCode() != 200) return;

            StringBuilder sb = new StringBuilder();
            try (BufferedReader br = new BufferedReader(new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8))) {
                String line;
                while ((line = br.readLine()) != null) sb.append(line);
            }

            JSONObject json = new JSONObject(sb.toString());
            long remoteCode = json.optLong("versionCode", 0L);
            String remoteVer = json.optString("version", "");
            String notes = json.optString("notes", "დაემატა ახალი ფუნქციები და გაუმჯობესებები");
            String apkUrl = json.optString("apkUrl", DEFAULT_APK_URL);
            long localCode = getInstalledVersionCode(ctx);

            if (remoteCode > localCode) {
                long lastNotified = prefs.getLong(KEY_LAST_NOTIFIED, 0L);
                if (force || remoteCode > lastNotified) {
                    prefs.edit().putLong(KEY_LAST_NOTIFIED, remoteCode).apply();
                    postUpdateNotification(ctx, remoteVer, notes, apkUrl);
                }
            }
        } catch (Exception ignored) {
        } finally {
            if (conn != null) conn.disconnect();
        }
    }

    private static void postUpdateNotification(Context ctx, String version, String notes, String apkUrl) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                return;
            }
        }

        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(
                CHANNEL_ID,
                "Garage PRO განახლებები",
                NotificationManager.IMPORTANCE_DEFAULT
            );
            ch.setDescription("შეტყობინება აპლიკაციის ახალი ვერსიის შესახებ");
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

        String title = (version != null && !version.isEmpty())
            ? ("Garage PRO — ახალი განახლება (v" + version + ")")
            : "Garage PRO — ახალი განახლება";
        String body = (notes != null && !notes.isEmpty())
            ? (notes + " • დააჭირე განახლებისთვის")
            : "დააჭირე ავტომატური განახლებისთვის — მონაცემები უცვლელად დარჩება";

        NotificationCompat.Builder nb = new NotificationCompat.Builder(ctx, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.stat_sys_download_done)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setAutoCancel(true)
            .setContentIntent(pi);

        nm.notify(NOTIF_ID, nb.build());
    }
}
