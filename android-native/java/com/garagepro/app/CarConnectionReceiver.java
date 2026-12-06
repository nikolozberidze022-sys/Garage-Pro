package com.garagepro.app;

import android.app.UiModeManager;
import android.bluetooth.BluetoothDevice;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import androidx.core.content.ContextCompat;
import org.json.JSONArray;
import org.json.JSONObject;

public class CarConnectionReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || intent.getAction() == null) return;
        String action = intent.getAction();

        SharedPreferences prefs = context.getSharedPreferences(AutoTripBridge.PREFS_NAME, Context.MODE_PRIVATE);
        String cfgRaw = prefs.getString(AutoTripBridge.KEY_CONFIG, "{}");

        try {
            JSONObject cfg = new JSONObject(cfgRaw != null ? cfgRaw : "{}");
            if (!cfg.optBoolean("enabled", false)) return;

            boolean allowAndroidAuto = cfg.optBoolean("androidAutoTrigger", true);
            String activeVehicleId = cfg.optString("activeVehicleId", "");
            JSONArray bindings = cfg.optJSONArray("vehicleBindings");

            // 1) Android Auto / Car Mode automatic start & stop
            if (UiModeManager.ACTION_ENTER_CAR_MODE.equals(action) && allowAndroidAuto) {
                String carName = findCarName(bindings, activeVehicleId);
                startService(context, activeVehicleId, carName, "Android Auto");
                return;
            }
            if (UiModeManager.ACTION_EXIT_CAR_MODE.equals(action) && allowAndroidAuto) {
                stopService(context);
                return;
            }

            // 2) Bound Car Bluetooth automatic start & stop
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
                            // SmartBox / Wireless Android Auto guard:
                            // Wireless dongles drop Bluetooth once 5GHz Wi-Fi Android Auto starts.
                            // If Car Mode is still active, keep recording until Android Auto exits!
                            if (allowAndroidAuto) {
                                UiModeManager umm = (UiModeManager) context.getSystemService(Context.UI_MODE_SERVICE);
                                if (umm != null && umm.getCurrentModeType() == Configuration.UI_MODE_TYPE_CAR) {
                                    return;
                                }
                            }
                            stopService(context);
                        }
                        return;
                    }
                }
            }
        } catch (Exception ignored) {}
    }

    private String findCarName(JSONArray bindings, String vehicleId) {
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
