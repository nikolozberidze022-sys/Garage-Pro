package com.garagepro.app;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.UiModeManager;
import android.bluetooth.BluetoothDevice;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Hardened Systemic Car Connection Receiver:
 * - Detects wired & wireless Android Auto (CarConnection projection + UiModeManager Car Mode + Car Dock)
 *   alongside bound Car Bluetooth triggers.
 * - Sends ACTION_TRIGGER_DISCONNECTED (never hard ACTION_STOP_SAVE) on ACL_DISCONNECTED / EXIT_CAR_MODE
 *   so AutoTripService's 60-second stationary + GPS motion watchdog protects wireless SmartBox handoffs.
 * - Verifies ACCESS_BACKGROUND_LOCATION on Android 10+ before starting the foreground location service.
 * - Persists timestamped diagnostic events (lastAutoEvent) on every trigger or error (zero silent catches).
 */
public class CarConnectionReceiver extends BroadcastReceiver {
    private static final String CHANNEL_ID = "garage_pro_trip_channel";
    private static final int ERR_NOTIF_ID = 7024;

    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null || intent == null || intent.getAction() == null) return;
        String action = intent.getAction();

        SharedPreferences prefs = context.getSharedPreferences(AutoTripBridge.PREFS_NAME, Context.MODE_PRIVATE);
        String cfgRaw = prefs.getString(AutoTripBridge.KEY_CONFIG, "{}");

        try {
            JSONObject cfg = new JSONObject(cfgRaw != null ? cfgRaw : "{}");
            if (!cfg.optBoolean("enabled", false)) return;

            boolean allowAndroidAuto = cfg.optBoolean("androidAutoTrigger", true);
            String activeVehicleId = cfg.optString("activeVehicleId", "");
            JSONArray bindings = cfg.optJSONArray("vehicleBindings");

            // 1) Official Android Auto Projection state update (Wired & Wireless)
            if (CarModeDetector.ACTION_CAR_CONNECTION_UPDATED.equals(action) && allowAndroidAuto) {
                CarModeDetector.CarState st = CarModeDetector.detect(context);
                if (st.connected) {
                    String carName = findCarNameStatic(bindings, activeVehicleId);
                    startServiceSafe(context, activeVehicleId, carName, st.label.isEmpty() ? "Android Auto" : st.label, "car_mode", true);
                } else {
                    notifyTriggerDisconnected(context, prefs, "car_mode", "Android Auto");
                }
                return;
            }

            // 2) System Car Mode enter / exit (Standard + Android 10+ Prioritized)
            if ((UiModeManager.ACTION_ENTER_CAR_MODE.equals(action)
                    || CarModeDetector.ACTION_ENTER_CAR_MODE_PRIORITIZED.equals(action)) && allowAndroidAuto) {
                CarModeDetector.CarState st = CarModeDetector.detect(context);
                String carName = findCarNameStatic(bindings, activeVehicleId);
                String trig = (st.label != null && !st.label.isEmpty()) ? st.label : "Android Auto";
                startServiceSafe(context, activeVehicleId, carName, trig, "car_mode", true);
                return;
            }
            if ((UiModeManager.ACTION_EXIT_CAR_MODE.equals(action)
                    || CarModeDetector.ACTION_EXIT_CAR_MODE_PRIORITIZED.equals(action)) && allowAndroidAuto) {
                if (!CarModeDetector.isCarConnected(context)) {
                    notifyTriggerDisconnected(context, prefs, "car_mode", "Car Mode");
                }
                return;
            }

            // 3) Car Dock event (wired car dock / head unit)
            if (Intent.ACTION_DOCK_EVENT.equals(action) && allowAndroidAuto) {
                int dockState = intent.getIntExtra(Intent.EXTRA_DOCK_STATE, Intent.EXTRA_DOCK_STATE_UNDOCKED);
                if (dockState == Intent.EXTRA_DOCK_STATE_CAR) {
                    String carName = findCarNameStatic(bindings, activeVehicleId);
                    startServiceSafe(context, activeVehicleId, carName, "Android Auto (კაბელი)", "car_mode", true);
                } else if (dockState == Intent.EXTRA_DOCK_STATE_UNDOCKED) {
                    if (!CarModeDetector.isCarConnected(context)) {
                        notifyTriggerDisconnected(context, prefs, "car_mode", "Car Dock");
                    }
                }
                return;
            }

            // 4) Bound Car Bluetooth automatic start & SmartBox-safe disconnect trigger
            if (BluetoothDevice.ACTION_ACL_CONNECTED.equals(action) || BluetoothDevice.ACTION_ACL_DISCONNECTED.equals(action)) {
                BluetoothDevice device = intent.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE);
                if (device == null || device.getAddress() == null || bindings == null) return;
                String addr = device.getAddress();

                for (int i = 0; i < bindings.length(); i++) {
                    JSONObject b = bindings.optJSONObject(i);
                    if (b == null) continue;
                    String boundAddr = b.optString("btAddress", "");
                    if (!boundAddr.isEmpty() && boundAddr.equalsIgnoreCase(addr)) {
                        String btName = b.optString("btName", "Bluetooth");
                        if (BluetoothDevice.ACTION_ACL_CONNECTED.equals(action)) {
                            startServiceSafe(
                                context,
                                b.optString("vehicleId", activeVehicleId),
                                b.optString("carName", "Garage PRO"),
                                btName,
                                "bluetooth",
                                true
                            );
                        } else {
                            // Never immediately stop on ACL_DISCONNECTED — send ACTION_TRIGGER_DISCONNECTED
                            // so AutoTripService verifies both BT & AA disconnected + 60s GPS stationary guard!
                            notifyTriggerDisconnected(context, prefs, "bluetooth", btName);
                        }
                        return;
                    }
                }
            }
        } catch (Throwable e) {
            recordStartFailure(context, action, e);
        }
    }

    public static void ensureStartedIfCarConnected(Context context) {
        if (context == null) return;
        try {
            SharedPreferences prefs = context.getSharedPreferences(AutoTripBridge.PREFS_NAME, Context.MODE_PRIVATE);
            JSONObject cfg = new JSONObject(prefs.getString(AutoTripBridge.KEY_CONFIG, "{}"));
            if (!cfg.optBoolean("enabled", false)) return;
            if (!cfg.optBoolean("androidAutoTrigger", true)) return;

            CarModeDetector.CarState st = CarModeDetector.detect(context);
            if (!st.connected) return;

            // Avoid restarting if already active
            if (isLiveTripActive(prefs)) return;

            String activeVehicleId = cfg.optString("activeVehicleId", "");
            JSONArray bindings = cfg.optJSONArray("vehicleBindings");
            String carName = findCarNameStatic(bindings, activeVehicleId);

            startServiceSafe(
                context,
                activeVehicleId,
                carName,
                st.label.isEmpty() ? "Android Auto" : st.label,
                "car_mode",
                false
            );
        } catch (Throwable e) {
            recordStartFailure(context, "ensureStartedIfCarConnected", e);
        }
    }

    private static boolean isLiveTripActive(SharedPreferences prefs) {
        try {
            JSONObject live = new JSONObject(prefs.getString(AutoTripBridge.KEY_LIVE_TRIP, "{\"active\":false}"));
            return live.optBoolean("active", false);
        } catch (Throwable e) {
            return false;
        }
    }

    private static String findCarNameStatic(JSONArray bindings, String vehicleId) {
        if (bindings != null) {
            for (int i = 0; i < bindings.length(); i++) {
                JSONObject b = bindings.optJSONObject(i);
                if (b != null && vehicleId.equals(b.optString("vehicleId", ""))) {
                    return b.optString("carName", "Garage PRO");
                }
            }
        }
        return "Garage PRO";
    }

    private static void startServiceSafe(Context context, String vehicleId, String carName, String trigger, String triggerType, boolean fromBackground) {
        boolean hasFine = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
        boolean hasCoarse = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
        if (!hasFine && !hasCoarse) {
            AutoTripBridge.recordAutoEvent(context, "BLOCKED: no location perm (" + trigger + ")");
            saveErrorAndNotify(context, "ლოკაციის ნებართვა გამორთულია — ჩართე ავტო-გარბენისთვის.");
            return;
        }

        // Android 10+ (API 29+): verify ACCESS_BACKGROUND_LOCATION before starting foreground location service
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            boolean hasBgLoc = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_BACKGROUND_LOCATION) == PackageManager.PERMISSION_GRANTED;
            if (!hasBgLoc) {
                if (fromBackground) {
                    AutoTripBridge.recordAutoEvent(context, "BLOCKED: missing ACCESS_BACKGROUND_LOCATION (" + trigger + ")");
                    saveErrorAndNotify(context, "ფონური ლოკაციის ნებართვა აკლია — აირჩიე „Allow all the time“.");
                    return;
                } else {
                    AutoTripBridge.recordAutoEvent(context, "WARN: foreground start without ACCESS_BACKGROUND_LOCATION (" + trigger + ")");
                }
            }
        }

        try {
            Intent i = new Intent(context, AutoTripService.class);
            i.setAction(AutoTripService.ACTION_START);
            i.putExtra(AutoTripService.EXTRA_VEHICLE_ID, vehicleId);
            i.putExtra(AutoTripService.EXTRA_CAR_NAME, carName);
            i.putExtra(AutoTripService.EXTRA_TRIGGER_NAME, trigger);
            i.putExtra(AutoTripService.EXTRA_TRIGGER_TYPE, triggerType);
            ContextCompat.startForegroundService(context, i);
            AutoTripBridge.recordAutoEvent(context, "START_SENT: " + triggerType + " (" + trigger + ")");
        } catch (Throwable e) {
            recordStartFailure(context, trigger, e);
        }
    }

    private static void notifyTriggerDisconnected(Context context, SharedPreferences prefs, String triggerType, String triggerName) {
        // Avoid invoking startService from background if no trip is currently active
        if (!isLiveTripActive(prefs)) {
            AutoTripBridge.recordAutoEvent(context, "DISCONNECT_IDLE: " + triggerType + " (" + triggerName + ")");
            return;
        }
        try {
            Intent i = new Intent(context, AutoTripService.class);
            i.setAction(AutoTripService.ACTION_TRIGGER_DISCONNECTED);
            i.putExtra(AutoTripService.EXTRA_TRIGGER_TYPE, triggerType);
            i.putExtra(AutoTripService.EXTRA_TRIGGER_NAME, triggerName);
            context.startService(i);
            AutoTripBridge.recordAutoEvent(context, "DISCONNECT_SENT: " + triggerType + " (" + triggerName + ")");
        } catch (Throwable e) {
            AutoTripBridge.recordAutoEvent(context, "DISCONNECT_ERR: " + triggerType + " -> " + e.getClass().getSimpleName());
            // If Android already terminated the service process, clear stale live flag safely
            try {
                JSONObject live = new JSONObject(prefs.getString(AutoTripBridge.KEY_LIVE_TRIP, "{\"active\":false}"));
                if (live.optBoolean("active", false)) {
                    live.put("active", false);
                    prefs.edit().putString(AutoTripBridge.KEY_LIVE_TRIP, live.toString()).apply();
                }
            } catch (Throwable e2) {
                AutoTripBridge.recordAutoEvent(context, "LIVE_CLEAR_ERR: " + e2.getClass().getSimpleName());
            }
        }
    }

    private static void recordStartFailure(Context context, String trigger, Throwable e) {
        if (context == null) return;
        String cls = (e != null) ? e.getClass().getSimpleName() : "Error";
        String detail = (e != null && e.getMessage() != null) ? e.getMessage() : "";
        AutoTripBridge.recordAutoEvent(context, "START_ERR [" + trigger + "]: " + cls + (detail.isEmpty() ? "" : (": " + detail)));

        String msg;
        if (cls.contains("ForegroundServiceStartNotAllowed")) {
            msg = "Android-მა დაბლოკა ფონური ავტო-გარბენი — გახსენი „ავტო-სტარტი“ და მოხსენი ბატარეის შეზღუდვა.";
        } else if (e instanceof SecurityException) {
            msg = "ფონური ლოკაციის ნებართვა აკლია — აირჩიე „Allow all the time“.";
        } else {
            msg = "ავტო-გარბენი ვერ გაეშვა (" + cls + ") — შეამოწმე ნებართვები აპში.";
        }
        saveErrorAndNotify(context, msg);
    }

    private static void saveErrorAndNotify(Context context, String reason) {
        try {
            SharedPreferences prefs = context.getSharedPreferences(AutoTripBridge.PREFS_NAME, Context.MODE_PRIVATE);
            prefs.edit().putString(AutoTripBridge.KEY_LAST_ERROR, reason).apply();

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                if (ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                    return;
                }
            }
            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                NotificationChannel ch = new NotificationChannel(
                    CHANNEL_ID,
                    "Garage PRO ავტო-გარბენი",
                    NotificationManager.IMPORTANCE_LOW
                );
                ch.setDescription("მანქანის გარბენის ფონური GPS ათვლა");
                nm.createNotificationChannel(ch);
            }

            Intent openIntent = new Intent(context, MainActivity.class);
            openIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent pi = PendingIntent.getActivity(
                context, 3, openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );

            Notification n = new NotificationCompat.Builder(context, CHANNEL_ID)
                .setContentTitle("Garage PRO • ავტო-გარბენი ვერ ჩაირთო")
                .setContentText(reason)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(reason))
                .setSmallIcon(android.R.drawable.ic_dialog_alert)
                .setAutoCancel(true)
                .setContentIntent(pi)
                .build();
            nm.notify(ERR_NOTIF_ID, n);
        } catch (Throwable e) {
            AutoTripBridge.recordAutoEvent(context, "ERR_NOTIF_FAIL: " + e.getClass().getSimpleName());
        }
    }
}
