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
import java.util.Calendar;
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
                boolean isMi = "mi".equalsIgnoreCase(v.optString("unit", "km"));
                double odo = v.optDouble("odometer", 0.0);

                // 1) Engine Oil threshold check (<= 500 km or <= 100 km)
                Integer remKmObj = null;
                int remDisp = 0;
                String oilDueAt = v.optString("oilDueOdo", "0");

                if (v.has("oilRemKm") && !v.isNull("oilRemKm")) {
                    int rKm = v.optInt("oilRemKm", 99999);
                    remKmObj = rKm;
                    remDisp = v.has("oilRemDisp") ? v.optInt("oilRemDisp", rKm) : (isMi ? (int) Math.round(rKm / 1.609344) : rKm);
                } else {
                    JSONArray trackers = v.optJSONArray("trackers");
                    if (trackers != null) {
                        for (int tIdx = 0; tIdx < trackers.length(); tIdx++) {
                            JSONObject tr = trackers.optJSONObject(tIdx);
                            if (tr == null) continue;
                            String tName = tr.optString("name", "").toLowerCase(Locale.ROOT);
                            boolean isEngineOil = (tName.contains("ზეთ") || tName.contains("oil"))
                                && !tName.contains("კარობ")
                                && !tName.contains("კოლოფ")
                                && !tName.contains("რედუქტორ")
                                && !tName.contains("ხიდ")
                                && !tName.contains("დიფერ")
                                && !tName.contains("ჰიდრავ")
                                && !tName.contains("gear")
                                && !tName.contains("trans")
                                && !tName.contains("diff");
                            if (!isEngineOil) continue;
                            if (tr.isNull("lastOdo") || !tr.has("lastOdo")) continue;
                            double interval = tr.optDouble("interval", 0.0);
                            if (interval <= 0) continue;
                            double lastOdo = tr.optDouble("lastOdo", 0.0);
                            double remNative = interval - Math.max(0.0, odo - lastOdo);
                            remDisp = (int) Math.round(remNative);
                            remKmObj = (int) Math.round(isMi ? (remNative * 1.609344) : remNative);
                            oilDueAt = String.valueOf(Math.round(lastOdo + interval));
                            break;
                        }
                    }
                }

                if (remKmObj != null) {
                    int remKm = remKmObj;
                    String unitTxt = isMi ? (isEn ? " mi" : " მილი") : (isEn ? " km" : " კმ");
                    if (remKm <= 100) {
                        String key = "notified_oil100_" + vid + "_" + oilDueAt;
                        if (!prefs.getBoolean(key, false)) {
                            String title = isEn ? (carName + " — Engine Oil Due") : (carName + " — ძრავის ზეთის შეცვლა");
                            String body = isEn
                                ? (remDisp <= 0 ? "Engine oil interval reached. Please schedule service." : ("Only " + remDisp + unitTxt + " remaining until engine oil change."))
                                : (remDisp <= 0 ? "ძრავის ზეთის შეცვლის ინტერვალი ამოიწურა." : ("ძრავის ზეთის შეცვლამდე დარჩენილია " + remDisp + unitTxt + "."));
                            if (post(ctx, NOTIF_BASE_ID + (++notifOffset), isEn, title, body)) {
                                prefs.edit().putBoolean(key, true).apply();
                            }
                        }
                    } else if (remKm <= 500) {
                        String key = "notified_oil500_" + vid + "_" + oilDueAt;
                        if (!prefs.getBoolean(key, false)) {
                            String title = isEn ? (carName + " — Engine Oil Soon") : (carName + " — ძრავის ზეთი მალე შესაცვლელია");
                            String body = isEn
                                ? (remDisp + unitTxt + " remaining until your scheduled engine oil change.")
                                : ("ძრავის ზეთის შეცვლამდე დარჩენილია " + remDisp + unitTxt + ".");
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
                        if (dlTitle.isEmpty()) {
                            dlTitle = dl.optString("name", "");
                        }
                        if (isEn) {
                            if ("ტექინსპექტირება".equals(dlTitle)) dlTitle = "Technical Inspection";
                            else if ("ავტოდაზღვევა".equals(dlTitle)) dlTitle = "Auto Insurance";
                        }
                        String dlDate = dl.optString("date", "").trim();
                        if (dlDate.isEmpty()) continue;

                        Integer daysLeftObj = computeDaysUntilIso(dlDate, now);
                        int daysLeft;
                        if (daysLeftObj != null) {
                            daysLeft = daysLeftObj;
                        } else if (dl.has("daysLeft") && !dl.isNull("daysLeft")) {
                            daysLeft = dl.optInt("daysLeft", 999);
                        } else {
                            continue;
                        }
                        if (daysLeft < -3 || daysLeft > 7) continue;

                        String dlId = dl.optString("id", "").trim();
                        if (dlId.isEmpty()) dlId = String.valueOf(j);
                        String bucket = (daysLeft <= 1) ? "d1" : "d7";
                        String key = "notified_dl_" + vid + "_" + dlId + "_" + dlDate + "_" + bucket;
                        if (!prefs.getBoolean(key, false)) {
                            String title = isEn ? (carName + " — Upcoming Deadline") : (carName + " — კალენდარული ვადა");
                            String body;
                            if (daysLeft < 0) {
                                body = isEn ? (dlTitle + " expired (" + dlDate + ").") : (dlTitle + " — ვადა ამოიწურა (" + dlDate + ").");
                            } else if (daysLeft == 0) {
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

    private static Integer computeDaysUntilIso(String isoDate, long nowMs) {
        if (isoDate == null) return null;
        String[] parts = isoDate.trim().split("-");
        if (parts.length != 3) return null;
        try {
            int y = Integer.parseInt(parts[0]);
            int m = Integer.parseInt(parts[1]) - 1;
            int d = Integer.parseInt(parts[2]);

            Calendar today = Calendar.getInstance();
            today.setTimeInMillis(nowMs);
            today.set(Calendar.HOUR_OF_DAY, 0);
            today.set(Calendar.MINUTE, 0);
            today.set(Calendar.SECOND, 0);
            today.set(Calendar.MILLISECOND, 0);

            Calendar target = Calendar.getInstance();
            target.set(Calendar.YEAR, y);
            target.set(Calendar.MONTH, m);
            target.set(Calendar.DAY_OF_MONTH, d);
            target.set(Calendar.HOUR_OF_DAY, 0);
            target.set(Calendar.MINUTE, 0);
            target.set(Calendar.SECOND, 0);
            target.set(Calendar.MILLISECOND, 0);

            long diffMs = target.getTimeInMillis() - today.getTimeInMillis();
            return Math.round(diffMs / 86400000.0f);
        } catch (Throwable e) {
            return null;
        }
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
