package com.garagepro.app;

import android.app.UiModeManager;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.res.Configuration;
import android.database.Cursor;
import android.hardware.usb.UsbAccessory;
import android.hardware.usb.UsbManager;
import android.net.Uri;
import android.os.BatteryManager;
import org.json.JSONObject;

/**
 * Systemic Android Auto (Wired + Wireless) & Car Mode Detector.
 * Uses Android's official CarConnection ContentProvider contract
 * (content://androidx.car.app.connection -> CarConnectionState),
 * UiModeManager UI_MODE_TYPE_CAR, and Car Dock state with zero external
 * dependency risk and safe fallback on all Android versions.
 */
public final class CarModeDetector {
    public static final String ACTION_CAR_CONNECTION_UPDATED =
        "androidx.car.app.connection.action.CAR_CONNECTION_UPDATED";
    public static final String ACTION_ENTER_CAR_MODE_PRIORITIZED =
        "android.app.action.ENTER_CAR_MODE_PRIORITIZED";
    public static final String ACTION_EXIT_CAR_MODE_PRIORITIZED =
        "android.app.action.EXIT_CAR_MODE_PRIORITIZED";

    public static final int CONNECTION_TYPE_NOT_CONNECTED = 0;
    public static final int CONNECTION_TYPE_NATIVE = 1;
    public static final int CONNECTION_TYPE_PROJECTION = 2;

    private static final Uri CAR_CONNECTION_URI =
        Uri.parse("content://androidx.car.app.connection");
    private static final String COL_CAR_CONNECTION_STATE = "CarConnectionState";

    private CarModeDetector() {}

    public static final class CarState {
        public final boolean connected;
        public final int connectionCode;
        public final boolean carUiMode;
        public final boolean carDock;
        public final String type;
        public final String transport;
        public final String label;

        CarState(boolean connected, int connectionCode, boolean carUiMode, boolean carDock,
                 String type, String transport, String label) {
            this.connected = connected;
            this.connectionCode = connectionCode;
            this.carUiMode = carUiMode;
            this.carDock = carDock;
            this.type = type;
            this.transport = transport;
            this.label = label;
        }
    }

    /**
     * Queries the official Android Auto CarConnection ContentProvider.
     * Returns 0 (not connected), 1 (Android Automotive OS), or 2 (Android Auto wired/wireless).
     */
    public static int queryProjectionState(Context context) {
        if (context == null) return CONNECTION_TYPE_NOT_CONNECTED;
        Cursor cursor = null;
        try {
            cursor = context.getContentResolver().query(
                CAR_CONNECTION_URI,
                new String[]{ COL_CAR_CONNECTION_STATE },
                null,
                null,
                null
            );
            if (cursor != null && cursor.moveToFirst()) {
                int idx = cursor.getColumnIndex(COL_CAR_CONNECTION_STATE);
                if (idx >= 0) {
                    return cursor.getInt(idx);
                }
            }
        } catch (Throwable ignored) {
            // Safely ignore SecurityException / missing provider on devices without Android Auto
        } finally {
            if (cursor != null) {
                try { cursor.close(); } catch (Throwable ignored) {}
            }
        }
        return CONNECTION_TYPE_NOT_CONNECTED;
    }

    public static boolean isCarUiMode(Context context) {
        if (context == null) return false;
        try {
            UiModeManager umm = (UiModeManager) context.getSystemService(Context.UI_MODE_SERVICE);
            return umm != null && umm.getCurrentModeType() == Configuration.UI_MODE_TYPE_CAR;
        } catch (Throwable ignored) {
            return false;
        }
    }

    public static boolean isCarDockActive(Context context) {
        if (context == null) return false;
        try {
            Intent dockIntent = context.registerReceiver(null, new IntentFilter(Intent.ACTION_DOCK_EVENT));
            if (dockIntent != null) {
                int state = dockIntent.getIntExtra(Intent.EXTRA_DOCK_STATE, Intent.EXTRA_DOCK_STATE_UNDOCKED);
                return state == Intent.EXTRA_DOCK_STATE_CAR;
            }
        } catch (Throwable ignored) {}
        return false;
    }

    private static String detectTransport(Context context) {
        if (context == null) return "unknown";
        try {
            UsbManager usb = (UsbManager) context.getSystemService(Context.USB_SERVICE);
            if (usb != null) {
                UsbAccessory[] accs = usb.getAccessoryList();
                if (accs != null && accs.length > 0) {
                    return "wired";
                }
            }
        } catch (Throwable ignored) {}
        try {
            Intent bat = context.registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
            if (bat != null) {
                int plugged = bat.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0);
                if (plugged == BatteryManager.BATTERY_PLUGGED_USB) {
                    return "wired";
                }
                if (plugged == 0 || plugged == BatteryManager.BATTERY_PLUGGED_WIRELESS) {
                    return "wireless";
                }
            }
        } catch (Throwable ignored) {}
        return "wireless";
    }

    public static CarState detect(Context context) {
        int code = queryProjectionState(context);
        boolean uiCar = isCarUiMode(context);
        boolean dockCar = isCarDockActive(context);
        boolean connected = (code == CONNECTION_TYPE_PROJECTION)
            || (code == CONNECTION_TYPE_NATIVE)
            || uiCar
            || dockCar;

        if (!connected) {
            return new CarState(false, CONNECTION_TYPE_NOT_CONNECTED, false, false, "none", "none", "");
        }

        if (code == CONNECTION_TYPE_NATIVE) {
            return new CarState(true, code, uiCar, dockCar, "native", "native", "Android Automotive");
        }

        String transport = detectTransport(context);
        if (code == CONNECTION_TYPE_PROJECTION) {
            String lbl = "wired".equals(transport) ? "Android Auto (კაბელი)" : "Android Auto (უსადენო)";
            return new CarState(true, code, uiCar, dockCar, "projection", transport, lbl);
        }

        String lbl = "wired".equals(transport) ? "Android Auto / Car Mode" : "Car Mode (უსადენო)";
        return new CarState(true, code, uiCar, dockCar, "car_mode", transport, lbl);
    }

    public static boolean isCarConnected(Context context) {
        return detect(context).connected;
    }

    public static String getConnectionStateJson(Context context) {
        try {
            CarState st = detect(context);
            JSONObject obj = new JSONObject();
            obj.put("available", true);
            obj.put("connected", st.connected);
            obj.put("type", st.type);
            obj.put("connectionCode", st.connectionCode);
            obj.put("carUiMode", st.carUiMode);
            obj.put("carDock", st.carDock);
            obj.put("transport", st.transport);
            obj.put("label", st.label);
            return obj.toString();
        } catch (Throwable e) {
            return "{\"available\":true,\"connected\":false,\"type\":\"none\",\"transport\":\"none\",\"label\":\"\"}";
        }
    }
}
