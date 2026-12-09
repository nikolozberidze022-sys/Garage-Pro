package com.garagepro.app;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * 100% Offline Local Maintenance & Deadline Reminder Notifications (Play Store compliant).
 * - Requires ZERO RECEIVE_BOOT_COMPLETED permission and ZERO external servers.
 * - Evaluates daily / onResume / post-trip and posts clean formal KA/EN notifications for:
 *   * Insurance / Technical Inspection within 7 days or 1 day.
 *   * Engine Oil change remaining distance <= 500 km or <= 100 km.
 * - Deduplicates alerts per milestone so notifications never nag repeatedly.
 */
public class LocalReminderManager {
    private static final String PREFS_REM = "garage_pro_reminders_v1";
    private static final String KEY_SNAPSHOT = "reminder_snapshot_json";
    private static final String KEY_LAST_EVAL_MS = "last_eval_ms";
    private static final String CHANNEL_ID = "garage_pro_reminders_v1";
    private static final int NOTIF_BASE_ID = 7100;
    private static final long MIN_EVAL_GAP_MS = 12L * 60L * 60L * 1000L; // max once per 12h unless forced

    public static void saveSnapshot(Context ctx, String snapshotJson) {
        if (ctx == null || snapshotJson == null) return;
        try {
            SharedPreferences prefs = ctx.getSharedPreferences(PREFS_REM, Context.MODE_PRIVATE);
            prefs.edit().putString(KEY_SNAPSHOT, snapshotJson).apply();
        } catch (Throwable ignored) {}
    }

    public static void checkAndNotifyIfDue(Context ctx, boolean forceNow) {
        if (ctx == null) return;
        try {
            SharedPreferences prefs = ctx.getSharedPreferences(PREFS_REM, Context.MODE_PRIVATE);
            long now = System.currentTimeMillis();
            if (!forceNow && (now - prefs.getLong(KEY_LAST_EVAL_MS, 0L)) < MIN_EVAL_GAP_MS) {
                return;
            }
            String raw = prefs.getString(KEY_SNAPSHOT, "");
            if (raw == null || raw.isEmpty()) return;

            JSONObject snap = new JSONObject(raw);
            if (!snap.optBoolean("enabled", true)) return;

            if (!canPostNotifications(ctx)) return;

            prefs.edit().putLong(KEY_LAST_EVAL_MS, now).apply();
            boolean isEn = "en".equalsIgnoreCase(snap.optString("lang", "ka"));
            String todayKey = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date(now));

            JSONArray vehicles = snap.optJSONArray("vehicles");
            if (vehicles == null) return;

            int notifOffset = 0;
            for (int i = 0; i < vehicles.length(); i++) {
                JSONObject v = vehicles.optJSONObject(i);
                if (v == null) continue;
                String vid = v.optString("id", "v" + i);
                String carName = v.optString("name", "Garage PRO");

                // 1) Engine Oil threshold check (<= 500 km or <= 100 km)
                if (v.has("oilRemKm") && !v.isNull("oilRemKm")) {
                    int remKm = v.optInt("oilRemKm", 99999);
                    String oilDueAt = v.optString("oilDueOdo", "0");
                    if (remKm <= 100) {
                        String key = "notified_oil100_" + vid + "_" + oilDueAt;
                        if (!prefs.getBoolean(key, false)) {
                            String title = isEn ? (carName + " — Engine Oil Due") : (carName + " — ძრავის ზეთის შეცვლა");
                            String body = isEn
                                ? (remKm <= 0 ? "Engine oil interval reached. Please schedule service." : ("Only " + remKm + " km remaining until engine oil change."))
                                : (remKm <= 0 ? "ძრავის ზეთის შეცვლის ინტერვალი ამოიწურა." : ("ძრავის ზეთის შეცვლამდე დარჩენილია " + remKm + " კმ."));
                            if (post(ctx, NOTIF_BASE_ID + (++notifOffset), isEn, title, body)) {
                                prefs.edit().putBoolean(key, true).apply();
                            }
                        }
                    } else if (remKm <= 500) {
                        String key = "notified_oil500_" + vid + "_" + oilDueAt;
                        if (!prefs.getBoolean(key, false)) {
                            String title = isEn ? (carName + " — Engine Oil Soon") : (carName + " — ძრავის ზეთი მალე შესაცვლელია");
                            String body = isEn
                                ? (remKm + " km remaining until your scheduled engine oil change.")
                                : ("ძრავის ზეთის შეცვლამდე დარჩენილია " + remKm + " კმ.");
                            if (post(ctx, NOTIF_BASE_ID + (++notifOffset), isEn, title, body)) {
                                prefs.edit().putBoolean(key, true).apply();
                            }
                        }
                    }
                }

                // 2) Calendar Deadlines (Insurance / Technical Inspection: <= 7 days or <= 1 day)
                JSONArray dls = v.optJSONArray("deadlines");
                if (dls != null) {
                    for (int j = 0; j < dls.length(); j++) {
                        JSONObject dl = dls.optJSONObject(j);
                        if (dl == null) continue;
                        String dlTitle = dl.optString("title", "");
                        String dlDate = dl.optString("date", "");
                        if (dlDate.isEmpty() || !dl.has("daysLeft")) continue;
                        int daysLeft = dl.optInt("daysLeft", 999);
                        if (daysLeft < -3 || daysLeft > 7) continue;

                        String bucket = (daysLeft <= 1) ? "d1" : "d7";
                        String key = "notified_dl_" + vid + "_" + dlDate + "_" + bucket;
                        if (!prefs.getBoolean(key, false)) {
                            String title = isEn ? (carName + " — Upcoming Deadline") : (carName + " — კალენდარული ვადა");
                            String body;
                            if (daysLeft <= 0) {
                                body = isEn ? (dlTitle + " is due today (" + dlDate + ").") : (dlTitle + " — ვადა დღეს იწურება (" + dlDate + ").");
                            } else if (daysLeft == 1) {
                                body = isEn ? (dlTitle + " expires tomorrow (" + dlDate + ").") : (dlTitle + " — დარჩენილია 1 დღე (" + dlDate + ").");
                            } else {
                                body = isEn ? (dlTitle + " expires in " + daysLeft + " days (" + dlDate + ").") : (dlTitle + " — დარჩენილია " + daysLeft + " დღე (" + dlDate + ").");
                            }
                            if (post(ctx, NOTIF_BASE_ID + (++notifOffset), isEn, title, body)) {
                                prefs.edit().putBoolean(key, true).putString("last_rem_day", todayKey).apply();
                            }
                        }
                    }
                }
            }
        } catch (Throwable ignored) {}
    }

    private static boolean canPostNotifications(Context ctx) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                return false;
            }
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null && !nm.areNotificationsEnabled()) return false;
        }
        return true;
    }

    private static boolean post(Context ctx, int notifId, boolean isEn, String title, String body) {
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return false;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(
                CHANNEL_ID,
                isEn ? "Service & Deadline Reminders" : "სერვისისა და ვადების შეხსენებები",
                NotificationManager.IMPORTANCE_DEFAULT
            );
            ch.setDescription(isEn ? "Local reminders for oil changes, inspection, and insurance" : "ლოკალური შეხსენებები ზეთის შეცვლის, ტექინსპექტირებისა და დაზღვევის შესახებ");
            nm.createNotificationChannel(ch);
        }
        Intent open = new Intent(ctx, MainActivity.class);
        open.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_NEW_TASK);
        PendingIntent pi = PendingIntent.getActivity(ctx, notifId, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        NotificationCompat.Builder nb = new NotificationCompat.Builder(ctx, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_popup_reminder)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setAutoCancel(true)
            .setContentIntent(pi);
        nm.notify(notifId, nb.build());
        return true;
    }
}
