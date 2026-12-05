package com.garagepro.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.os.IBinder;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

public class AutoTripService extends Service implements LocationListener {
    public static final String ACTION_START = "com.garagepro.app.ACTION_START_TRIP";
    public static final String ACTION_STOP_SAVE = "com.garagepro.app.ACTION_STOP_SAVE";
    public static final String ACTION_STOP_CANCEL = "com.garagepro.app.ACTION_STOP_CANCEL";
    public static final String EXTRA_VEHICLE_ID = "vehicle_id";
    public static final String EXTRA_CAR_NAME = "car_name";
    public static final String EXTRA_TRIGGER_NAME = "trigger_name";

    private static final String CHANNEL_ID = "garage_pro_trip_channel";
    private static final int NOTIF_ID = 7021;
    private static final int DONE_NOTIF_ID = 7022;

    private LocationManager locationManager;
    private boolean isRunning = false;
    private String vehicleId = "";
    private String carName = "Garage PRO";
    private String triggerName = "Auto";
    private long startedAt = 0L;
    private double totalMeters = 0.0;
    private float currentSpeedKmh = 0f;
    private float currentAccM = 0f;
    private Location lastAccepted = null;

    @Override
    public void onCreate() {
        super.onCreate();
        locationManager = (LocationManager) getSystemService(Context.LOCATION_SERVICE);
        ensureChannel();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null ? intent.getAction() : ACTION_START;

        if (ACTION_STOP_SAVE.equals(action)) {
            finishTrip(true);
            return START_NOT_STICKY;
        }
        if (ACTION_STOP_CANCEL.equals(action)) {
            finishTrip(false);
            return START_NOT_STICKY;
        }

        // Guard Android 14+ foregroundServiceType="location" permission
        boolean hasFine = ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
        boolean hasCoarse = ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
        if (!hasFine && !hasCoarse) {
            stopSelf();
            return START_NOT_STICKY;
        }

        if (!isRunning) {
            vehicleId = intent != null && intent.getStringExtra(EXTRA_VEHICLE_ID) != null ? intent.getStringExtra(EXTRA_VEHICLE_ID) : "";
            carName = intent != null && intent.getStringExtra(EXTRA_CAR_NAME) != null ? intent.getStringExtra(EXTRA_CAR_NAME) : "Garage PRO";
            triggerName = intent != null && intent.getStringExtra(EXTRA_TRIGGER_NAME) != null ? intent.getStringExtra(EXTRA_TRIGGER_NAME) : "Auto";
            startedAt = System.currentTimeMillis();
            totalMeters = 0.0;
            currentSpeedKmh = 0f;
            currentAccM = 0f;
            lastAccepted = null;
            isRunning = true;

            Notification notif = buildNotification("იწერს გარბენს • 0.0 კმ");
            try {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    startForeground(NOTIF_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
                } else {
                    startForeground(NOTIF_ID, notif);
                }
            } catch (Exception e) {
                isRunning = false;
                stopSelf();
                return START_NOT_STICKY;
            }

            startGpsUpdates();
            saveLiveState(true);
        }
        return START_STICKY;
    }

    @SuppressLint("MissingPermission")
    private void startGpsUpdates() {
        if (locationManager == null) return;
        try {
            if (locationManager.isProviderEnabled(LocationManager.GPS_PROVIDER)) {
                locationManager.requestLocationUpdates(LocationManager.GPS_PROVIDER, 2000L, 5f, this);
            } else if (locationManager.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) {
                locationManager.requestLocationUpdates(LocationManager.NETWORK_PROVIDER, 3000L, 10f, this);
            }
        } catch (Exception ignored) {}
    }

    @Override
    public void onLocationChanged(Location loc) {
        if (!isRunning || loc == null) return;
        currentAccM = loc.hasAccuracy() ? loc.getAccuracy() : 0f;
        if (loc.hasAccuracy() && loc.getAccuracy() > 45f) {
            saveLiveState(true);
            return;
        }
        if (loc.hasSpeed()) {
            currentSpeedKmh = Math.max(0f, loc.getSpeed() * 3.6f);
        }

        if (lastAccepted == null) {
            lastAccepted = loc;
            saveLiveState(true);
            return;
        }

        float distM = lastAccepted.distanceTo(loc);
        double dtSec = Math.max(0.5, (loc.getTime() - lastAccepted.getTime()) / 1000.0);
        double impliedKmh = (distM / dtSec) * 3.6;
        float minStep = (loc.hasSpeed() && loc.getSpeed() < 1.0f) ? 25f : 15f;

        if (distM >= minStep && impliedKmh <= 240.0) {
            totalMeters += distM;
            if (!loc.hasSpeed()) {
                currentSpeedKmh = (float) impliedKmh;
            }
            lastAccepted = loc;
            updateNotification();
        } else if (distM < minStep && (!loc.hasSpeed() || loc.getSpeed() < 1.0f)) {
            currentSpeedKmh = 0f;
        }

        saveLiveState(true);
    }

    private void finishTrip(boolean saveTrip) {
        if (locationManager != null) {
            try { locationManager.removeUpdates(this); } catch (Exception ignored) {}
        }

        if (isRunning && saveTrip && totalMeters >= 80.0) {
            long now = System.currentTimeMillis();
            long durMin = Math.max(1L, Math.round((now - startedAt) / 60000.0));
            try {
                SharedPreferences prefs = getSharedPreferences(AutoTripBridge.PREFS_NAME, Context.MODE_PRIVATE);
                JSONArray arr = new JSONArray(prefs.getString(AutoTripBridge.KEY_PENDING_TRIPS, "[]"));
                JSONObject item = new JSONObject();
                item.put("vehicleId", vehicleId);
                item.put("meters", Math.round(totalMeters));
                item.put("startedAt", startedAt);
                item.put("endedAt", now);
                item.put("durMin", durMin);
                item.put("triggerName", triggerName);
                arr.put(item);
                prefs.edit().putString(AutoTripBridge.KEY_PENDING_TRIPS, arr.toString()).apply();

                showDoneNotification(totalMeters / 1000.0);
            } catch (Exception ignored) {}
        }

        isRunning = false;
        saveLiveState(false);
        stopForeground(true);
        stopSelf();
    }

    private void saveLiveState(boolean active) {
        try {
            JSONObject obj = new JSONObject();
            obj.put("active", active);
            obj.put("vehicleId", vehicleId);
            obj.put("meters", Math.round(totalMeters));
            obj.put("speedKmh", Math.round(currentSpeedKmh));
            obj.put("accuracyM", Math.round(currentAccM));
            obj.put("startedAt", startedAt);
            obj.put("triggerName", triggerName);
            SharedPreferences prefs = getSharedPreferences(AutoTripBridge.PREFS_NAME, Context.MODE_PRIVATE);
            prefs.edit().putString(AutoTripBridge.KEY_LIVE_TRIP, obj.toString()).apply();
        } catch (Exception ignored) {}
    }

    private void ensureChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(
                CHANNEL_ID,
                "Garage PRO ავტო-გარბენი",
                NotificationManager.IMPORTANCE_LOW
            );
            ch.setDescription("მანქანის გარბენის ფონური GPS ათვლა");
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) nm.createNotificationChannel(ch);
        }
    }

    private Notification buildNotification(String text) {
        Intent openIntent = new Intent(this, MainActivity.class);
        PendingIntent pi = PendingIntent.getActivity(
            this, 0, openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        return new NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("Garage PRO • " + carName)
            .setContentText(text)
            .setSmallIcon(android.R.drawable.ic_menu_mylocation)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setContentIntent(pi)
            .build();
    }

    private void updateNotification() {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) {
            String txt = String.format(Locale.US, "იწერს გარბენს • %.2f კმ • %d კმ/სთ", totalMeters / 1000.0, Math.round(currentSpeedKmh));
            nm.notify(NOTIF_ID, buildNotification(txt));
        }
    }

    private void showDoneNotification(double km) {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        Intent openIntent = new Intent(this, MainActivity.class);
        PendingIntent pi = PendingIntent.getActivity(
            this, 1, openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        String txt = String.format(Locale.US, "+%.2f კმ დაემატა (%s)", km, carName);
        Notification n = new NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("Garage PRO • თრიპი შენახულია")
            .setContentText(txt)
            .setSmallIcon(android.R.drawable.ic_menu_mylocation)
            .setAutoCancel(true)
            .setContentIntent(pi)
            .build();
        nm.notify(DONE_NOTIF_ID, n);
    }

    @Override public void onStatusChanged(String provider, int status, Bundle extras) {}
    @Override public void onProviderEnabled(String provider) {}
    @Override public void onProviderDisabled(String provider) {}

    @Override
    public void onDestroy() {
        if (locationManager != null) {
            try { locationManager.removeUpdates(this); } catch (Exception ignored) {}
        }
        saveLiveState(false);
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
