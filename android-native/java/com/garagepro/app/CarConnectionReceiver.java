package com.garagepro.app;

import android.app.UiModeManager;
import android.bluetooth.BluetoothDevice;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import androidx.core.content.ContextCompat;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Systemic Car Connection Receiver:
 * Detects wired & wireless Android Auto (CarConnection projection + UiModeManager Car Mode + Car Dock)
 * alongside bound Car Bluetooth triggers, with SmartBox wireless handoff protection.
 */
public class CarConnectionReceiver extends BroadcastReceiver {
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

            // 1) Official Android Auto Projection state update (Wired & Wireless!)
            if (CarModeDetector.ACTION_CAR_CONNECTION_UPDATED.equals(action) && allowAndroidAuto) {
                CarModeDetector.CarState st = CarModeDetector.detect(context);
                if (st.connected) {
                    String carName = findCarName(bindings, activeVehicleId);
                    startService(context, activeVehicleId, carName, st.label.isEmpty() ? "Android Auto" : st.label);
                } else {
                    stopService(context);
                }
                return;
            }

            // 2) System Car Mode enter / exit (Standard + Android 10+ Prioritized)
            if ((UiModeManager.ACTION_ENTER_CAR_MODE.equals(action)
                    || CarModeDetector.ACTION_ENTER_CAR_MODE_PRIORITIZED.equals(action)) && allowAndroidAuto) {
                CarModeDetector.CarState st = CarModeDetector.detect(context);
                String carName = findCarName(bindings, activeVehicleId);
                String trig = (st.label != null && !st.label.isEmpty()) ? st.label : "Android Auto";
                startService(context, activeVehicleId, carName, trig);
                return;
            }
            if ((UiModeManager.ACTION_EXIT_CAR_MODE.equals(action)
                    || CarModeDetector.ACTION_EXIT_CAR_MODE_PRIORITIZED.equals(action)) && allowAndroidAuto) {
                // Only stop if projection is also truly disconnected
                if (!CarModeDetector.isCarConnected(context)) {
                    stopService(context);
                }
                return;
            }

            // 3) Car Dock event (wired car dock / head unit)
            if (Intent.ACTION_DOCK_EVENT.equals(action) && allowAndroidAuto) {
                int dockState = intent.getIntExtra(Intent.EXTRA_DOCK_STATE, Intent.EXTRA_DOCK_STATE_UNDOCKED);
                if (dockState == Intent.EXTRA_DOCK_STATE_CAR) {
                    String carName = findCarName(bindings, activeVehicleId);
                    startService(context, activeVehicleId, carName, "Android Auto (კაბელი)");
                } else if (dockState == Intent.EXTRA_DOCK_STATE_UNDOCKED) {
                    if (!CarModeDetector.isCarConnected(context)) {
                        stopService(context);
                    }
                }
                return;
            }

            // 4) Bound Car Bluetooth automatic start & stop
            if (BluetoothDevice.ACTION_ACL_CONNECTED.equals(action) || BluetoothDevice.ACTION_ACL_DISCONNECTED.equals(action)) {
                BluetoothDevice device = intent.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE);
                if (device == null || device.getAddress() == null || bindings == null) return;
                String addr = device.getAddress();

                for (int i = 0; i < bindings.length(); i++) {
                    JSONObject b = bindings.optJSONObject(i);
                    if (b == null) continue;
                    String boundAddr = b.optString("btAddress", "");
                    if (!boundAddr.isEmpty() && boundAddr.equalsIgnoreCase(addr)) {
                        if (BluetoothDevice.ACTION_ACL_CONNECTED.equals(action)) {
                            startService(
                                context,
                                b.optString("vehicleId", activeVehicleId),
                                b.optString("carName", "Garage PRO"),
                                b.optString("btName", "Bluetooth")
                            );
                        } else {
                            // SmartBox / Wireless Android Auto handoff guard:
                            // Wireless adapters drop initial Bluetooth once 5GHz Wi-Fi Android Auto starts.
                            // Check official CarConnection projection + Car Mode before stopping!
                            if (allowAndroidAuto && CarModeDetector.isCarConnected(context)) {
                                return;
                            }
                            stopService(context);
                        }
                        return;
                    }
                }
            }
        } catch (Exception ignored) {}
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
            JSONObject live = new JSONObject(prefs.getString(AutoTripBridge.KEY_LIVE_TRIP, "{\"active\":false}"));
            if (live.optBoolean("active", false)) return;

            String activeVehicleId = cfg.optString("activeVehicleId", "");
            JSONArray bindings = cfg.optJSONArray("vehicleBindings");
            String carName = findCarNameStatic(bindings, activeVehicleId);

            Intent i = new Intent(context, AutoTripService.class);
            i.setAction(AutoTripService.ACTION_START);
            i.putExtra(AutoTripService.EXTRA_VEHICLE_ID, activeVehicleId);
            i.putExtra(AutoTripService.EXTRA_CAR_NAME, carName);
            i.putExtra(AutoTripService.EXTRA_TRIGGER_NAME, st.label.isEmpty() ? "Android Auto" : st.label);
            ContextCompat.startForegroundService(context, i);
        } catch (Exception ignored) {}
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

    private String findCarName(JSONArray bindings, String vehicleId) {
        return findCarNameStatic(bindings, vehicleId);
    }

    private void startService(Context context, String vehicleId, String carName, String trigger) {
        try {
            Intent i = new Intent(context, AutoTripService.class);
            i.setAction(AutoTripService.ACTION_START);
            i.putExtra(AutoTripService.EXTRA_VEHICLE_ID, vehicleId);
            i.putExtra(AutoTripService.EXTRA_CAR_NAME, carName);
            i.putExtra(AutoTripService.EXTRA_TRIGGER_NAME, trigger);
            ContextCompat.startForegroundService(context, i);
        } catch (Exception ignored) {}
    }

    private void stopService(Context context) {
        try {
            Intent i = new Intent(context, AutoTripService.class);
            i.setAction(AutoTripService.ACTION_STOP_SAVE);
            context.startService(i);
        } catch (Exception ignored) {}
    }
}
