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
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Hardened Car Connection Receiver:
 * - Bluetooth MAC matching is the ONLY default auto-trip trigger (androidAutoTrigger defaults to false).
 * - Tracks connected Bluetooth ACL MACs so even if Android Auto trigger is manually enabled under Advanced,
 *   a trip will NOT start for an active vehicle whose bound btAddress conflicts with a different connected BT device.
 * - Sends ACTION_TRIGGER_DISCONNECTED (never hard stop) so AutoTripService's 60s stationary + motion watchdog handles handoffs.
 */
public class CarConnectionReceiver extends BroadcastReceiver {
    private static final String CHANNEL_ID = "garage_pro_trip_channel";
    private static final int ERR_NOTIF_ID = 7024;

    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null || intent == null || intent.getAction() == null) return;
        String action = intent.getAction();

        SharedPreferences prefs = context.getSharedPreferences(AutoTripBridge.PREFS_NAME, Context.MODE_PRIVATE);

        // Track live Bluetooth ACL connections even before filtering bindings
        if (BluetoothDevice.ACTION_ACL_CONNECTED.equals(action) || BluetoothDevice.ACTION_ACL_DISCONNECTED.equals(action)) {
            BluetoothDevice dev = intent.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE);
            if (dev != null && dev.getAddress() != null && !dev.getAddress().isEmpty()) {
                updateConnectedBtSet(prefs, dev.getAddress(), BluetoothDevice.ACTION_ACL_CONNECTED.equals(action));
            }
        }

        String cfgRaw = prefs.getString(AutoTripBridge.KEY_CONFIG, "{}");
        try {
            JSONObject cfg = new JSONObject(cfgRaw != null ? cfgRaw : "{}");
            if (!cfg.optBoolean("enabled", false)) return;

            // Default strictly false: Bluetooth MAC is the sole default trigger
            boolean allowAndroidAuto = cfg.optBoolean("androidAutoTrigger", false);
            String activeVehicleId = cfg.optString("activeVehicleId", "");
            JSONArray bindings = cfg.optJSONArray("vehicleBindings");

            // 1) Official Android Auto Projection state update (Advanced opt-in only)
            if (CarModeDetector.ACTION_CAR_CONNECTION_UPDATED.equals(action) && allowAndroidAuto) {
                CarModeDetector.CarState st = CarModeDetector.detect(context);
                if (st.connected) {
                    if (isConflictingBluetoothConnected(prefs, bindings, activeVehicleId)) {
                        AutoTripBridge.recordAutoEvent(context, "AA_BLOCKED: different BT device connected");
                        return;
                    }
                    String carName = findCarNameStatic(bindings, activeVehicleId);
                    startServiceSafe(context, activeVehicleId, carName, st.label.isEmpty() ? "Android Auto" : st.label, "car_mode", true);
                } else {
                    notifyTriggerDisconnected(context, prefs, "car_mode", "Android Auto", "");
                }
                return;
            }

            // 2) System Car Mode enter / exit (Advanced opt-in only)
            if ((UiModeManager.ACTION_ENTER_CAR_MODE.equals(action)
                    || CarModeDetector.ACTION_ENTER_CAR_MODE_PRIORITIZED.equals(action)) && allowAndroidAuto) {
                if (isConflictingBluetoothConnected(prefs, bindings, activeVehicleId)) {
                    AutoTripBridge.recordAutoEvent(context, "CARMODE_BLOCKED: different BT device connected");
                    return;
                }
                CarModeDetector.CarState st = CarModeDetector.detect(context);
                String carName = findCarNameStatic(bindings, activeVehicleId);
                String trig = (st.label != null && !st.label.isEmpty()) ? st.label : "Android Auto";
                startServiceSafe(context, activeVehicleId, carName, trig, "car_mode", true);
                return;
            }
            if ((UiModeManager.ACTION_EXIT_CAR_MODE.equals(action)
                    || CarModeDetector.ACTION_EXIT_CAR_MODE_PRIORITIZED.equals(action)) && allowAndroidAuto) {
                if (!CarModeDetector.isCarConnected(context)) {
                    notifyTriggerDisconnected(context, prefs, "car_mode", "Car Mode", "");
                }
                return;
            }

            // 3) Car Dock event (Advanced opt-in only)
            if (Intent.ACTION_DOCK_EVENT.equals(action) && allowAndroidAuto) {
                int dockState = intent.getIntExtra(Intent.EXTRA_DOCK_STATE, Intent.EXTRA_DOCK_STATE_UNDOCKED);
                if (dockState == Intent.EXTRA_DOCK_STATE_CAR) {
                    if (isConflictingBluetoothConnected(prefs, bindings, activeVehicleId)) {
                        AutoTripBridge.recordAutoEvent(context, "DOCK_BLOCKED: different BT device connected");
                        return;
                    }
                    String carName = findCarNameStatic(bindings, activeVehicleId);
                    startServiceSafe(context, activeVehicleId, carName, "Android Auto", "car_mode", true);
                } else if (dockState == Intent.EXTRA_DOCK_STATE_UNDOCKED) {
                    if (!CarModeDetector.isCarConnected(context)) {
                        notifyTriggerDisconnected(context, prefs, "car_mode", "Car Dock", "");
                    }
                }
                return;
            }

            // 4) Bound Car Bluetooth MAC trigger (PRIMARY & DEFAULT)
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
                        String boundVehId = b.optString("vehicleId", activeVehicleId);
                        if (BluetoothDevice.ACTION_ACL_CONNECTED.equals(action)) {
                            startServiceSafe(
                                context,
                                boundVehId,
                                b.optString("carName", "Garage PRO"),
                                btName,
                                "bluetooth",
                                true
                            );
                        } else {
                            notifyTriggerDisconnected(context, prefs, "bluetooth", btName, boundVehId);
                        }
                        return;
                    }
                }
            }
        } catch (Throwable e) {
            recordStartFailure(context, action, e);
        }
    }

    private static void updateConnectedBtSet(SharedPreferences prefs, String rawMac, boolean connected) {
        try {
            String mac = rawMac.trim().toUpperCase(Locale.US);
            Set<String> prev = prefs.getStringSet(AutoTripBridge.KEY_CONNECTED_BT, null);
            Set<String> next = (prev != null) ? new HashSet<>(prev) : new HashSet<>();
            if (connected) {
                next.add(mac);
            } else {
                next.remove(mac);
            }
            prefs.edit().putStringSet(AutoTripBridge.KEY_CONNECTED_BT, next).apply();
        } catch (Throwable ignored) {}
    }

    /**
     * Returns true if the active vehicle has a bound btAddress AND a different Bluetooth device
     * is currently connected (preventing Android Auto in a friend's/rental car from polluting the user's vehicle).
     */
    private static boolean isConflictingBluetoothConnected(SharedPreferences prefs, JSONArray bindings, String activeVehicleId) {
        if (bindings == null || activeVehicleId == null || activeVehicleId.isEmpty()) return false;
        String activeBoundMac = "";
        for (int i = 0; i < bindings.length(); i++) {
            JSONObject b = bindings.optJSONObject(i);
            if (b != null && activeVehicleId.equals(b.optString("vehicleId", ""))) {
                activeBoundMac = b.optString("btAddress", "").trim().toUpperCase(Locale.US);
                break;
            }
        }
        if (activeBoundMac.isEmpty()) return false;
        Set<String> connected = prefs.getStringSet(AutoTripBridge.KEY_CONNECTED_BT, null);
        if (connected == null || connected.isEmpty()) return false;
        if (connected.contains(activeBoundMac)) return false;
        return true;
    }

    public static void ensureStartedIfCarConnected(Context context) {
        if (context == null) return;
        try {
            SharedPreferences prefs = context.getSharedPreferences(AutoTripBridge.PREFS_NAME, Context.MODE_PRIVATE);
            JSONObject cfg = new JSONObject(prefs.getString(AutoTripBridge.KEY_CONFIG, "{}"));
            if (!cfg.optBoolean("enabled", false)) return;
            if (!cfg.optBoolean("androidAutoTrigger", false)) return;

            CarModeDetector.CarState st = CarModeDetector.detect(context);
            if (!st.connected) return;
            if (isLiveTripActive(prefs)) return;

            String activeVehicleId = cfg.optString("activeVehicleId", "");
            JSONArray bindings = cfg.optJSONArray("vehicleBindings");
            if (isConflictingBluetoothConnected(prefs, bindings, activeVehicleId)) {
                AutoTripBridge.recordAutoEvent(context, "AA_ENSURE_BLOCKED: different BT device connected");
                return;
            }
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
            saveErrorAndNotify(context, "ლოკაციის ნებართვა გამორთულია — ჩართეთ ავტომატური გარბენისთვის.");
            return;
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            boolean hasBgLoc = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_BACKGROUND_LOCATION) == PackageManager.PERMISSION_GRANTED;
            if (!hasBgLoc) {
                if (fromBackground) {
                    AutoTripBridge.recordAutoEvent(context, "BLOCKED: missing ACCESS_BACKGROUND_LOCATION (" + trigger + ")");
                    saveErrorAndNotify(context, "ფონური ლოკაციის ნებართვა აკლია — აირჩიეთ „Allow all the time“.");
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

    private static void notifyTriggerDisconnected(Context context, SharedPreferences prefs, String triggerType, String triggerName, String disconnectedVehicleId) {
        if (!isLiveTripActive(prefs)) {
            AutoTripBridge.recordAutoEvent(context, "DISCONNECT_IDLE: " + triggerType + " (" + triggerName + ")");
            return;
        }
        try {
            Intent i = new Intent(context, AutoTripService.class);
            i.setAction(AutoTripService.ACTION_TRIGGER_DISCONNECTED);
            i.putExtra(AutoTripService.EXTRA_TRIGGER_TYPE, triggerType);
            i.putExtra(AutoTripService.EXTRA_TRIGGER_NAME, triggerName);
            i.putExtra(AutoTripService.EXTRA_VEHICLE_ID, disconnectedVehicleId != null ? disconnectedVehicleId : "");
            context.startService(i);
            AutoTripBridge.recordAutoEvent(context, "DISCONNECT_SENT: " + triggerType + " (" + triggerName + ")");
        } catch (Throwable e) {
            AutoTripBridge.recordAutoEvent(context, "DISCONNECT_ERR: " + triggerType + " -> " + e.getClass().getSimpleName());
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
            msg = "Android-მა დაბლოკა ფონური ავტომატური გარბენი — შეამოწმეთ ბატარეის შეზღუდვა პარამეტრებში.";
        } else if (e instanceof SecurityException) {
            msg = "ფონური ლოკაციის ნებართვა აკლია — აირჩიეთ „Allow all the time“.";
        } else {
            msg = "ავტომატური გარბენი ვერ გაეშვა (" + cls + ") — შეამოწმეთ ნებართვები აპში.";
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
                    "Garage PRO ავტომატური გარბენი",
                    NotificationManager.IMPORTANCE_LOW
                );
                ch.setDescription("ავტომობილის გარბენის ფონური GPS აღრიცხვა");
                nm.createNotificationChannel(ch);
            }

            Intent openIntent = new Intent(context, MainActivity.class);
            openIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent pi = PendingIntent.getActivity(
                context, 3, openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );

            Notification n = new NotificationCompat.Builder(context, CHANNEL_ID)
                .setContentTitle("Garage PRO • ავტომატური გარბენი")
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
