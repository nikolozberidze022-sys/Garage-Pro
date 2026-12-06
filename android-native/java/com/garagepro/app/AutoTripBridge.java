package com.garagepro.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

public class AutoTripBridge {
    public static final String PREFS_NAME = "garage_pro_auto_gps";
    public static final String KEY_CONFIG = "auto_config_json";
    public static final String KEY_PENDING_TRIPS = "pending_trips_json";
    public static final String KEY_LIVE_TRIP = "live_trip_json";
    private static final int REQ_PERMS = 4041;

    private final Activity activity;

    public AutoTripBridge(Activity activity) {
        this.activity = activity;
    }

    @JavascriptInterface
    public boolean isAvailable() {
        return true;
    }

    @JavascriptInterface
    public void requestAutoTripPermissions() {
        activity.runOnUiThread(() -> {
            List<String> needed = new ArrayList<>();
            if (ContextCompat.checkSelfPermission(activity, Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
                needed.add(Manifest.permission.ACCESS_FINE_LOCATION);
                needed.add(Manifest.permission.ACCESS_COARSE_LOCATION);
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                if (ContextCompat.checkSelfPermission(activity, Manifest.permission.BLUETOOTH_CONNECT) != PackageManager.PERMISSION_GRANTED) {
                    needed.add(Manifest.permission.BLUETOOTH_CONNECT);
                }
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                if (ContextCompat.checkSelfPermission(activity, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                    needed.add(Manifest.permission.POST_NOTIFICATIONS);
                }
            }
            if (!needed.isEmpty()) {
                ActivityCompat.requestPermissions(activity, needed.toArray(new String[0]), REQ_PERMS);
            } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                if (ContextCompat.checkSelfPermission(activity, Manifest.permission.ACCESS_BACKGROUND_LOCATION) != PackageManager.PERMISSION_GRANTED) {
                    ActivityCompat.requestPermissions(activity, new String[]{ Manifest.permission.ACCESS_BACKGROUND_LOCATION }, REQ_PERMS + 1);
                }
            }
        });
    }

    @SuppressLint("MissingPermission")
    @JavascriptInterface
    public String getPairedBluetoothDevices() {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                if (ContextCompat.checkSelfPermission(activity, Manifest.permission.BLUETOOTH_CONNECT) != PackageManager.PERMISSION_GRANTED) {
                    return "{\"needPermission\":true}";
                }
            }
            BluetoothAdapter adapter = BluetoothAdapter.getDefaultAdapter();
            if (adapter == null) {
                return "[]";
            }
            Set<BluetoothDevice> bonded = adapter.getBondedDevices();
            JSONArray arr = new JSONArray();
            if (bonded != null) {
                for (BluetoothDevice dev : bonded) {
                    JSONObject obj = new JSONObject();
                    obj.put("name", dev.getName() != null ? dev.getName() : "Bluetooth");
                    obj.put("address", dev.getAddress() != null ? dev.getAddress() : "");
                    arr.put(obj);
                }
            }
            return arr.toString();
        } catch (Exception e) {
            return "[]";
        }
    }

    @JavascriptInterface
    public void saveAutoTripConfig(String jsonConfig) {
        SharedPreferences prefs = activity.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit().putString(KEY_CONFIG, jsonConfig != null ? jsonConfig : "{}").apply();
    }

    @JavascriptInterface
    public String getAutoTripConfig() {
        SharedPreferences prefs = activity.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        return prefs.getString(KEY_CONFIG, "{}");
    }

    @JavascriptInterface
    public String consumePendingTrips() {
        SharedPreferences prefs = activity.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String raw = prefs.getString(KEY_PENDING_TRIPS, "[]");
        if (raw != null && !raw.equals("[]")) {
            prefs.edit().putString(KEY_PENDING_TRIPS, "[]").apply();
        }
        return raw != null ? raw : "[]";
    }

    @JavascriptInterface
    public String getLiveBackgroundTrip() {
        SharedPreferences prefs = activity.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        return prefs.getString(KEY_LIVE_TRIP, "{\"active\":false}");
    }

    @JavascriptInterface
    public void startManualBackgroundTrip(String vehicleId, String carName) {
        Intent i = new Intent(activity, AutoTripService.class);
        i.setAction(AutoTripService.ACTION_START);
        i.putExtra(AutoTripService.EXTRA_VEHICLE_ID, vehicleId != null ? vehicleId : "");
        i.putExtra(AutoTripService.EXTRA_CAR_NAME, carName != null ? carName : "Garage PRO");
        i.putExtra(AutoTripService.EXTRA_TRIGGER_NAME, "ხელით");
        ContextCompat.startForegroundService(activity, i);
    }

    @JavascriptInterface
    public void stopBackgroundTrip(boolean saveTrip) {
        Intent i = new Intent(activity, AutoTripService.class);
        i.setAction(saveTrip ? AutoTripService.ACTION_STOP_SAVE : AutoTripService.ACTION_STOP_CANCEL);
        activity.startService(i);
    }

    @JavascriptInterface
    public void openExternalUrl(String url) {
        if (url == null || url.trim().isEmpty()) return;
        activity.runOnUiThread(() -> {
            try {
                Intent browserIntent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                browserIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                activity.startActivity(browserIntent);
            } catch (Exception ignored) {}
        });
    }

    @JavascriptInterface
    public void shareTextFile(String filename, String content, String mimeType) {
        activity.runOnUiThread(() -> {
            String safeName = (filename != null && !filename.isEmpty()) ? filename.replaceAll("[^a-zA-Z0-9._-]", "_") : "garage_pro_export.txt";
            String mime = (mimeType != null && !mimeType.isEmpty()) ? mimeType : "text/plain";
            try {
                File outFile = new File(activity.getCacheDir(), safeName);
                try (FileOutputStream fos = new FileOutputStream(outFile)) {
                    fos.write((content != null ? content : "").getBytes(StandardCharsets.UTF_8));
                }
                Uri uri = FileProvider.getUriForFile(activity, activity.getPackageName() + ".fileprovider", outFile);
                Intent share = new Intent(Intent.ACTION_SEND);
                share.setType(mime);
                share.putExtra(Intent.EXTRA_STREAM, uri);
                share.putExtra(Intent.EXTRA_SUBJECT, safeName);
                share.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                activity.startActivity(Intent.createChooser(share, "გაზიარება — Garage PRO"));
            } catch (Exception e) {
                try {
                    Intent fallback = new Intent(Intent.ACTION_SEND);
                    fallback.setType("text/plain");
                    fallback.putExtra(Intent.EXTRA_TEXT, content != null ? content : "");
                    activity.startActivity(Intent.createChooser(fallback, "გაზიარება — Garage PRO"));
                } catch (Exception ignored) {}
            }
        });
    }

    @JavascriptInterface
    public void shareImageBase64(String filename, String base64Data) {
        activity.runOnUiThread(() -> {
            String safeName = (filename != null && !filename.isEmpty()) ? filename.replaceAll("[^a-zA-Z0-9._-]", "_") : "GaragePRO_QR.png";
            try {
                byte[] imgBytes = Base64.decode(base64Data != null ? base64Data : "", Base64.DEFAULT);
                File outFile = new File(activity.getCacheDir(), safeName);
                try (FileOutputStream fos = new FileOutputStream(outFile)) {
                    fos.write(imgBytes);
                }
                Uri uri = FileProvider.getUriForFile(activity, activity.getPackageName() + ".fileprovider", outFile);
                Intent share = new Intent(Intent.ACTION_SEND);
                share.setType("image/png");
                share.putExtra(Intent.EXTRA_STREAM, uri);
                share.putExtra(Intent.EXTRA_SUBJECT, safeName);
                share.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                activity.startActivity(Intent.createChooser(share, "QR ბარათის გაზიარება — Garage PRO"));
            } catch (Exception ignored) {}
        });
    }
}
