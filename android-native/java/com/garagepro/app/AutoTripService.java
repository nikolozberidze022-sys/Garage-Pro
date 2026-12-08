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
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Hardened Foreground GPS Auto-Trip Service:
 * 1) Smart Disconnect Watchdog + GPS Motion Guard (ACTION_TRIGGER_DISCONNECTED):
 *    - Never immediately kills a trip on wireless Android Auto / SmartBox BT handoff.
 *    - Only starts a 60-second stationary watchdog when BOTH Bluetooth & Android Auto are disconnected.
 *    - Cancels pending stop immediately on reconnect (ACTION_START or live AA projection).
 *    - Resets the 60s stationary timer whenever GPS detects movement (speed >= 6 km/h or >= 20m delta).
 *    - Finishes & saves ONLY after 60 continuous seconds stationary (speed < 4 km/h).
 * 2) Reliable Background Wake & GPS Step Precision:
 *    - PowerManager.PARTIAL_WAKE_LOCK with 4-hour safety timeout (always released in finishTrip & onDestroy).
 *    - Dynamic minStep: 10f moving (>= 1.5 m/s) / 22f stationary or very slow.
 *    - Dual GPS + Fused/Network fallback + START_STICKY process-kill state recovery.
 * 3) Diagnostic Error Logging:
 *    - Records events & errors to SharedPreferences ("lastAutoEvent" + "auto_last_error").
 */
public class AutoTripService extends Service implements LocationListener {
    public static final String ACTION_START = "com.garagepro.app.ACTION_START_TRIP";
    public static final String ACTION_TRIGGER_DISCONNECTED = "com.garagepro.app.ACTION_TRIGGER_DISCONNECTED";
    public static final String ACTION_STOP_SAVE = "com.garagepro.app.ACTION_STOP_SAVE";
    public static final String ACTION_STOP_CANCEL = "com.garagepro.app.ACTION_STOP_CANCEL";
    public static final String EXTRA_VEHICLE_ID = "vehicle_id";
    public static final String EXTRA_CAR_NAME = "car_name";
    public static final String EXTRA_TRIGGER_NAME = "trigger_name";
    public static final String EXTRA_TRIGGER_TYPE = "trigger_type";

    private static final String CHANNEL_ID = "garage_pro_trip_channel";
    private static final int NOTIF_ID = 7021;
    private static final int DONE_NOTIF_ID = 7022;
    private static final int ERR_NOTIF_ID = 7023;

    private static final float TRAFFIC_MAX_KMH = 7.0f;
    private static final float IDLE_MAX_KMH = 5.0f;
    private static final long DISCONNECT_WATCHDOG_MS = 60_000L;
    private static final float WATCHDOG_MOVE_KMH = 6.0f;
    private static final double WATCHDOG_MOVE_METERS = 20.0;
    private static final float WATCHDOG_STATIONARY_KMH = 4.0f;
    private static final long STALE_PARKED_CAP_MS = 60L * 60L * 1000L;
    private static final long WAKE_LOCK_MAX_MS = 4L * 60L * 60L * 1000L;

    private LocationManager locationManager;
    private PowerManager.WakeLock wakeLock;
    private final Handler tickerHandler = new Handler(Looper.getMainLooper());
    private boolean isRunning = false;
    private String vehicleId = "";
    private String carName = "Garage PRO";
    private String triggerName = "Auto";
    private long startedAt = 0L;
    private double totalMeters = 0.0;
    private float currentSpeedKmh = 0f;
    private float currentAccM = 0f;
    private Location lastAccepted = null;
    private boolean hasStartedMoving = false;
    private long lastSampleAt = 0L;
    private long lastLocationAt = 0L;
    private long lastMovementAt = 0L;
    private long lastGpsFixAt = 0L;
    private long activeMs = 0L;
    private long trafficMs = 0L;
    private long idleMs = 0L;
    private int stopCount = 0;
    private boolean wasInStop = false;

    // Trigger & Smart Disconnect Watchdog state
    private boolean btTriggerConnected = false;
    private boolean trackedByCarProjection = false;
    private boolean disconnectWatchdogActive = false;
    private long stationarySinceMs = 0L;
    private double watchdogBaselineMeters = 0.0;

    private float maxSpeedKmh = 0f;
    private float prevSpeedKmh = -1f;
    private long prevSpeedAt = 0L;
    private int hardAccelCount = 0;
    private int hardBrakeCount = 0;
    private double altGainM = 0.0;
    private double altLossM = 0.0;
    private double lastRefAltM = Double.NaN;

    private final Runnable trafficTicker = new Runnable() {
        @Override
        public void run() {
            if (!isRunning) return;
            long now = System.currentTimeMillis();
            float effSpeed = (now - lastLocationAt > 4500L) ? 0f : currentSpeedKmh;
            if (now - lastLocationAt > 4500L) {
                currentSpeedKmh = 0f;
            }

            if (hasStartedMoving) {
                long dtMs = Math.min(5000L, Math.max(0L, now - lastSampleAt));
                if (dtMs > 0L) {
                    activeMs += dtMs;
                    if (effSpeed <= TRAFFIC_MAX_KMH) {
                        trafficMs += dtMs;
                    }
                    if (effSpeed <= IDLE_MAX_KMH) {
                        idleMs += dtMs;
                        if (!wasInStop) {
                            wasInStop = true;
                            stopCount++;
                        }
                    } else if (effSpeed >= 14.0f) {
                        wasInStop = false;
                    }
                    lastSampleAt = now;
                }
                saveLiveState(true);
            }

            if (!"ხელით".equals(triggerName)) {
                boolean carNow = CarModeDetector.isCarConnected(AutoTripService.this);
                if (carNow) {
                    // Android Auto projection is active -> cancel any pending disconnect watchdog!
                    if (disconnectWatchdogActive) {
                        cancelDisconnectWatchdog("Android Auto projection active");
                    }
                    if (!trackedByCarProjection) {
                        trackedByCarProjection = true;
                        CarModeDetector.CarState cs = CarModeDetector.detect(AutoTripService.this);
                        if (cs.label != null && !cs.label.isEmpty()) {
                            triggerName = cs.label;
                        }
                    }
                } else if (trackedByCarProjection && !btTriggerConnected && !disconnectWatchdogActive) {
                    // Projection dropped silently while Bluetooth is also disconnected -> arm 60s watchdog
                    armDisconnectWatchdog(now, "Android Auto disconnected");
                }

                // Smart Disconnect Watchdog + GPS Motion Guard (60 continuous stationary seconds)
                if (disconnectWatchdogActive) {
                    if (btTriggerConnected || carNow) {
                        cancelDisconnectWatchdog("trigger reconnected");
                    } else if (evaluateWatchdogShouldStop(now, effSpeed)) {
                        AutoTripBridge.recordAutoEvent(
                            AutoTripService.this,
                            "WATCHDOG_FINISH: 60s stationary -> save " + Math.round(totalMeters) + "m"
                        );
                        finishTripFromWatchdog(now);
                        return;
                    }
                }

                // Stale parked safety cap (60 min zero movement + no car projection)
                if (!carNow && !btTriggerConnected && lastMovementAt > 0L && (now - lastMovementAt) >= STALE_PARKED_CAP_MS) {
                    AutoTripBridge.recordAutoEvent(AutoTripService.this, "STALE_PARKED_FINISH: 60m idle");
                    finishTrip(true);
                    return;
                }
            }
            tickerHandler.postDelayed(this, 2000L);
        }
    };

    private void armDisconnectWatchdog(long now, String reason) {
        if (disconnectWatchdogActive) return;
        disconnectWatchdogActive = true;
        watchdogBaselineMeters = totalMeters;
        float effSpeed = (now - lastLocationAt > 4500L) ? 0f : currentSpeedKmh;
        stationarySinceMs = (effSpeed < WATCHDOG_STATIONARY_KMH) ? now : 0L;
        AutoTripBridge.recordAutoEvent(this, "WATCHDOG_ARMED (60s): " + reason);
    }

    private void cancelDisconnectWatchdog(String reason) {
        if (!disconnectWatchdogActive) return;
        disconnectWatchdogActive = false;
        stationarySinceMs = 0L;
        watchdogBaselineMeters = totalMeters;
        AutoTripBridge.recordAutoEvent(this, "WATCHDOG_CANCELLED: " + reason);
    }

    /**
     * Evaluates GPS Motion Guard while disconnect watchdog is active.
     * - If speed >= 6 km/h or distance increased by >= 20m -> reset 60s stationary timer & keep recording.
     * - Returns true ONLY once speed < 4 km/h continuously for 60 seconds.
     */
    private boolean evaluateWatchdogShouldStop(long now, float effSpeedKmh) {
        boolean movedDist = (totalMeters - watchdogBaselineMeters) >= WATCHDOG_MOVE_METERS;
        if (effSpeedKmh >= WATCHDOG_MOVE_KMH || movedDist) {
            stationarySinceMs = 0L;
            watchdogBaselineMeters = totalMeters;
            return false;
        }
        if (effSpeedKmh < WATCHDOG_STATIONARY_KMH) {
            if (stationarySinceMs == 0L) {
                stationarySinceMs = now;
            }
            return (now - stationarySinceMs) >= DISCONNECT_WATCHDOG_MS;
        }
        // Speed between 4 and 6 km/h: not stationary, so continuous 60s timer resets
        stationarySinceMs = 0L;
        return false;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        locationManager = (LocationManager) getSystemService(Context.LOCATION_SERVICE);
        ensureChannel();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        // Handle START_STICKY process restart (intent == null) by recovering active trip cleanly
        if (intent == null) {
            if (!isRunning && restoreFromLiveState()) {
                if (!promoteToForeground()) {
                    return START_NOT_STICKY;
                }
                acquireWakeLock();
                startGpsUpdates();
                tickerHandler.removeCallbacks(trafficTicker);
                tickerHandler.postDelayed(trafficTicker, 2000L);
                saveLiveState(true);
                AutoTripBridge.recordAutoEvent(this, "SERVICE_RECOVERED: START_STICKY (" + Math.round(totalMeters) + "m)");
                return START_STICKY;
            }
            if (!isRunning) {
                stopSelf();
                return START_NOT_STICKY;
            }
            return START_STICKY;
        }

        String action = intent.getAction() != null ? intent.getAction() : ACTION_START;

        if (ACTION_STOP_SAVE.equals(action)) {
            finishTrip(true);
            return START_NOT_STICKY;
        }
        if (ACTION_STOP_CANCEL.equals(action)) {
            finishTrip(false);
            return START_NOT_STICKY;
        }
        if (ACTION_TRIGGER_DISCONNECTED.equals(action)) {
            if (isRunning) {
                if ("ხელით".equals(triggerName)) {
                    AutoTripBridge.recordAutoEvent(this, "DISCONNECT_IGNORED: manual trip");
                    return START_STICKY;
                }
                String trigType = intent.getStringExtra(EXTRA_TRIGGER_TYPE);
                String trigLabel = intent.getStringExtra(EXTRA_TRIGGER_NAME);
                if ("bluetooth".equals(trigType)) {
                    btTriggerConnected = false;
                }
                boolean aaConnected = CarModeDetector.isCarConnected(this);
                if (!btTriggerConnected && !aaConnected) {
                    armDisconnectWatchdog(
                        System.currentTimeMillis(),
                        (trigLabel != null && !trigLabel.isEmpty()) ? trigLabel : (trigType != null ? trigType : "disconnect")
                    );
                } else {
                    // Either Android Auto or bound Bluetooth is still connected -> keep recording!
                    if (aaConnected) {
                        trackedByCarProjection = true;
                    }
                    AutoTripBridge.recordAutoEvent(
                        this,
                        "DISCONNECT_IGNORED: bt=" + btTriggerConnected + ", aa=" + aaConnected
                    );
                }
                saveLiveState(true);
            } else {
                stopSelf();
            }
            return isRunning ? START_STICKY : START_NOT_STICKY;
        }

        // Guard Android 14+ foregroundServiceType="location" permission
        boolean hasFine = ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
        boolean hasCoarse = ContextCompat.checkSelfPermission(this, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
        if (!hasFine && !hasCoarse) {
            recordFailure("ლოკაციის ნებართვა არ არის ჩართული — ჩართე ავტო-გარბენისთვის.");
            stopSelf();
            return START_NOT_STICKY;
        }

        String incomingTrig = intent.getStringExtra(EXTRA_TRIGGER_NAME);
        String incomingType = intent.getStringExtra(EXTRA_TRIGGER_TYPE);

        if (isRunning) {
            // Keep manually started trips strictly manual — never overwrite with Android Auto / Bluetooth
            if ("ხელით".equals(triggerName)) {
                AutoTripBridge.recordAutoEvent(
                    this,
                    "START_IGNORED: manual trip preserved (" + (incomingTrig != null ? incomingTrig : "Auto") + ")"
                );
                return START_STICKY;
            }
            // Reconnect of Bluetooth or Android Auto -> cancel pending stop & keep the same trip!
            if ("bluetooth".equals(incomingType)) {
                btTriggerConnected = true;
            }
            if ("car_mode".equals(incomingType)
                    || (incomingTrig != null && (incomingTrig.contains("Android Auto") || incomingTrig.contains("Car Mode") || incomingTrig.contains("Automotive")))) {
                trackedByCarProjection = true;
                if (incomingTrig != null && !incomingTrig.isEmpty()) {
                    triggerName = incomingTrig;
                }
            }
            cancelDisconnectWatchdog("ACTION_START reconnect (" + (incomingTrig != null ? incomingTrig : "Auto") + ")");
            saveLiveState(true);
            return START_STICKY;
        }

        // Start a brand-new trip
        vehicleId = intent.getStringExtra(EXTRA_VEHICLE_ID) != null ? intent.getStringExtra(EXTRA_VEHICLE_ID) : "";
        carName = intent.getStringExtra(EXTRA_CAR_NAME) != null ? intent.getStringExtra(EXTRA_CAR_NAME) : "Garage PRO";
        triggerName = (incomingTrig != null && !incomingTrig.isEmpty()) ? incomingTrig : "Auto";
        startedAt = System.currentTimeMillis();
        totalMeters = 0.0;
        currentSpeedKmh = 0f;
        currentAccM = 0f;
        lastAccepted = null;
        hasStartedMoving = false;
        lastSampleAt = 0L;
        lastLocationAt = startedAt;
        lastMovementAt = startedAt;
        lastGpsFixAt = 0L;
        activeMs = 0L;
        trafficMs = 0L;
        idleMs = 0L;
        stopCount = 0;
        wasInStop = false;
        btTriggerConnected = "bluetooth".equals(incomingType);
        trackedByCarProjection = !"ხელით".equals(triggerName) && (
            "car_mode".equals(incomingType)
            || triggerName.contains("Android Auto")
            || triggerName.contains("Car Mode")
            || triggerName.contains("Automotive")
            || CarModeDetector.isCarConnected(this)
        );
        disconnectWatchdogActive = false;
        stationarySinceMs = 0L;
        watchdogBaselineMeters = 0.0;
        maxSpeedKmh = 0f;
        prevSpeedKmh = -1f;
        prevSpeedAt = 0L;
        hardAccelCount = 0;
        hardBrakeCount = 0;
        altGainM = 0.0;
        altLossM = 0.0;
        lastRefAltM = Double.NaN;
        isRunning = true;

        if (!promoteToForeground()) {
            return START_NOT_STICKY;
        }

        clearFailure();
        acquireWakeLock();
        startGpsUpdates();
        tickerHandler.removeCallbacks(trafficTicker);
        tickerHandler.postDelayed(trafficTicker, 2000L);
        saveLiveState(true);
        AutoTripBridge.recordAutoEvent(this, "TRIP_STARTED: " + triggerName + " (" + carName + ")");
        return START_STICKY;
    }

    private boolean promoteToForeground() {
        Notification notif = buildNotification(
            totalMeters > 10.0
                ? String.format(Locale.US, "იწერს გარბენს • %.2f კმ", totalMeters / 1000.0)
                : "იწერს გარბენს • 0.0 კმ"
        );
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                startForeground(NOTIF_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
            } else {
                startForeground(NOTIF_ID, notif);
            }
            return true;
        } catch (Throwable e) {
            isRunning = false;
            AutoTripBridge.recordAutoEvent(this, "FGS_PROMOTE_ERR: " + e.getClass().getSimpleName() + ": " + e.getMessage());
            recordFailure("ფონური GPS დაიბლოკა სისტემის მიერ — ჩართე „Allow all the time“ და გამორთე ბატარეის შეზღუდვა.");
            stopSelf();
            return false;
        }
    }

    private boolean restoreFromLiveState() {
        try {
            SharedPreferences prefs = getSharedPreferences(AutoTripBridge.PREFS_NAME, Context.MODE_PRIVATE);
            JSONObject obj = new JSONObject(prefs.getString(AutoTripBridge.KEY_LIVE_TRIP, "{\"active\":false}"));
            if (!obj.optBoolean("active", false)) return false;

            long now = System.currentTimeMillis();
            long oldStart = obj.optLong("startedAt", 0L);
            if (oldStart <= 0L || (now - oldStart) > (6L * 60L * 60L * 1000L)) {
                saveLiveState(false);
                return false;
            }

            vehicleId = obj.optString("vehicleId", "");
            carName = obj.optString("carName", "Garage PRO");
            triggerName = obj.optString("triggerName", "Auto");
            startedAt = oldStart;
            totalMeters = obj.optDouble("meters", 0.0);
            activeMs = obj.optLong("activeMs", 0L);
            trafficMs = obj.optLong("trafficMs", 0L);
            idleMs = obj.optLong("idleMs", 0L);
            stopCount = obj.optInt("stopCount", 0);
            maxSpeedKmh = (float) obj.optDouble("maxSpeedKmh", 0.0);
            hardAccelCount = obj.optInt("hardAccelCount", 0);
            hardBrakeCount = obj.optInt("hardBrakeCount", 0);
            altGainM = obj.optDouble("altGainM", 0.0);
            altLossM = obj.optDouble("altLossM", 0.0);
            lastRefAltM = Double.NaN;
            btTriggerConnected = obj.optBoolean("btTriggerConnected", false);
            trackedByCarProjection = obj.optBoolean("trackedByCarProjection", CarModeDetector.isCarConnected(this));
            hasStartedMoving = totalMeters >= 40.0 || activeMs > 0L;
            lastSampleAt = now;
            lastLocationAt = now;
            lastMovementAt = now;
            lastAccepted = null;
            disconnectWatchdogActive = false;
            stationarySinceMs = 0L;
            watchdogBaselineMeters = totalMeters;
            isRunning = true;
            return true;
        } catch (Throwable e) {
            AutoTripBridge.recordAutoEvent(this, "RESTORE_ERR: " + e.getClass().getSimpleName());
            return false;
        }
    }

    @SuppressLint("WakelockTimeout")
    private void acquireWakeLock() {
        try {
            if (wakeLock == null) {
                PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                if (pm != null) {
                    wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "GaragePRO:AutoTripWake");
                    wakeLock.setReferenceCounted(false);
                }
            }
            if (wakeLock != null && !wakeLock.isHeld()) {
                wakeLock.acquire(WAKE_LOCK_MAX_MS);
            }
        } catch (Throwable e) {
            AutoTripBridge.recordAutoEvent(this, "WAKELOCK_ERR: " + e.getClass().getSimpleName());
        }
    }

    private void releaseWakeLock() {
        try {
            if (wakeLock != null && wakeLock.isHeld()) {
                wakeLock.release();
            }
        } catch (Throwable e) {
            AutoTripBridge.recordAutoEvent(this, "WAKELOCK_REL_ERR: " + e.getClass().getSimpleName());
        }
    }

    @SuppressLint("MissingPermission")
    private void startGpsUpdates() {
        if (locationManager == null) return;
        try {
            boolean anyStarted = false;
            if (locationManager.isProviderEnabled(LocationManager.GPS_PROVIDER)) {
                locationManager.requestLocationUpdates(LocationManager.GPS_PROVIDER, 2000L, 0f, this);
                anyStarted = true;
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && locationManager.isProviderEnabled(LocationManager.FUSED_PROVIDER)) {
                locationManager.requestLocationUpdates(LocationManager.FUSED_PROVIDER, 3000L, 0f, this);
                anyStarted = true;
            } else if (locationManager.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) {
                locationManager.requestLocationUpdates(LocationManager.NETWORK_PROVIDER, 4000L, 0f, this);
                anyStarted = true;
            }
            if (!anyStarted) {
                AutoTripBridge.recordAutoEvent(this, "GPS_PROVIDER_OFF: no enabled providers");
                recordFailure("GPS გამორთულია ტელეფონში — ჩართე ლოკაცია ავტო-გარბენისთვის.");
            }
        } catch (Throwable e) {
            AutoTripBridge.recordAutoEvent(this, "GPS_START_ERR: " + e.getClass().getSimpleName() + ": " + e.getMessage());
            recordFailure("ლოკაციის სენსორი ვერ ჩაირთო.");
        }
    }

    @Override
    public void onLocationChanged(Location loc) {
        if (!isRunning || loc == null) return;
        long now = System.currentTimeMillis();
        String provider = loc.getProvider();
        boolean isGps = LocationManager.GPS_PROVIDER.equals(provider);

        // If fresh GPS fixes are arriving (<6s old), ignore noisier non-GPS fixes
        if (!isGps && lastGpsFixAt > 0L && (now - lastGpsFixAt) < 6000L) {
            return;
        }
        if (isGps) {
            lastGpsFixAt = now;
        }

        currentAccM = loc.hasAccuracy() ? loc.getAccuracy() : 0f;
        if (loc.hasAccuracy() && loc.getAccuracy() > 45f) {
            saveLiveState(true);
            return;
        }
        if (loc.hasSpeed()) {
            currentSpeedKmh = Math.max(0f, loc.getSpeed() * 3.6f);
        }

        lastLocationAt = now;
        if (lastAccepted == null) {
            lastAccepted = loc;
            if (currentSpeedKmh >= 8.0f) {
                hasStartedMoving = true;
                lastSampleAt = now;
                lastMovementAt = now;
                prevSpeedKmh = currentSpeedKmh;
                prevSpeedAt = now;
                if (currentSpeedKmh > maxSpeedKmh && currentSpeedKmh <= 240f) maxSpeedKmh = currentSpeedKmh;
            }
            if (disconnectWatchdogActive) {
                evaluateWatchdogShouldStop(now, currentSpeedKmh);
            }
            saveLiveState(true);
            return;
        }

        float distM = lastAccepted.distanceTo(loc);
        double dtSec = Math.max(0.5, (loc.getTime() - lastAccepted.getTime()) / 1000.0);
        double impliedKmh = (distM / dtSec) * 3.6;
        float minStep = (loc.hasSpeed() && loc.getSpeed() >= 1.5f) ? 10f : 22f;

        if (distM >= minStep && impliedKmh <= 240.0) {
            totalMeters += distM;
            lastMovementAt = now;
            if (!loc.hasSpeed()) {
                currentSpeedKmh = (float) impliedKmh;
            }
            // Filtered GPS elevation (uphill/downhill): only after moving & accepted horizontal step
            if (hasStartedMoving && loc.hasAltitude() && loc.hasAccuracy() && loc.getAccuracy() <= 30f) {
                boolean vAccOk = Build.VERSION.SDK_INT < Build.VERSION_CODES.O
                    || !loc.hasVerticalAccuracy()
                    || loc.getVerticalAccuracyMeters() <= 25f;
                if (vAccOk) {
                    double alt = loc.getAltitude();
                    if (Double.isNaN(lastRefAltM)) {
                        lastRefAltM = alt;
                    } else {
                        double dAlt = alt - lastRefAltM;
                        if (Math.abs(dAlt) >= 7.0 && Math.abs(dAlt) <= Math.max(25.0, distM * 0.28)) {
                            if (dAlt > 0.0) {
                                altGainM += dAlt;
                            } else {
                                altLossM += Math.abs(dAlt);
                            }
                            lastRefAltM = alt;
                        }
                    }
                }
            }
            lastAccepted = loc;
            updateNotification();
        } else if (distM < minStep && (!loc.hasSpeed() || loc.getSpeed() < 1.0f)) {
            currentSpeedKmh = 0f;
        }

        // Update GPS Motion Guard immediately on fresh fixes
        if (disconnectWatchdogActive) {
            if (evaluateWatchdogShouldStop(now, currentSpeedKmh)) {
                AutoTripBridge.recordAutoEvent(this, "WATCHDOG_FINISH_GPS: 60s stationary -> save " + Math.round(totalMeters) + "m");
                finishTripFromWatchdog(now);
                return;
            }
        }

        if (!hasStartedMoving && (currentSpeedKmh >= 8.0f || totalMeters >= 40.0)) {
            hasStartedMoving = true;
            lastSampleAt = now;
            lastMovementAt = now;
            prevSpeedKmh = currentSpeedKmh;
            prevSpeedAt = now;
        }

        if (hasStartedMoving) {
            long dtMs = Math.min(5000L, Math.max(0L, now - lastSampleAt));
            if (dtMs > 0L) {
                activeMs += dtMs;
                if (currentSpeedKmh <= TRAFFIC_MAX_KMH) {
                    trafficMs += dtMs;
                }
                if (currentSpeedKmh <= IDLE_MAX_KMH) {
                    idleMs += dtMs;
                    if (!wasInStop) {
                        wasInStop = true;
                        stopCount++;
                    }
                } else if (currentSpeedKmh >= 14.0f) {
                    wasInStop = false;
                }
                lastSampleAt = now;
            }
            if (currentSpeedKmh > maxSpeedKmh && currentSpeedKmh <= 240f) {
                maxSpeedKmh = currentSpeedKmh;
            }
            if (prevSpeedKmh >= 0f && prevSpeedAt > 0L) {
                double spDt = (now - prevSpeedAt) / 1000.0;
                if (spDt >= 0.8 && spDt <= 6.0) {
                    double accelMs2 = ((currentSpeedKmh - prevSpeedKmh) / 3.6) / spDt;
                    if (accelMs2 >= 2.6 && currentSpeedKmh >= 20f) {
                        hardAccelCount++;
                    } else if (accelMs2 <= -3.0 && prevSpeedKmh >= 22f) {
                        hardBrakeCount++;
                    }
                    prevSpeedKmh = currentSpeedKmh;
                    prevSpeedAt = now;
                } else if (spDt > 6.0) {
                    prevSpeedKmh = currentSpeedKmh;
                    prevSpeedAt = now;
                }
            } else {
                prevSpeedKmh = currentSpeedKmh;
                prevSpeedAt = now;
            }
        }

        saveLiveState(true);
    }

    private void finishTripFromWatchdog(long now) {
        long stopAt = (stationarySinceMs > 0L) ? stationarySinceMs : now;
        long waitMs = Math.max(0L, now - stopAt);
        activeMs = Math.max(0L, activeMs - waitMs);
        trafficMs = Math.max(0L, trafficMs - waitMs);
        idleMs = Math.max(0L, idleMs - waitMs);
        finishTrip(true, stopAt);
    }

    private void finishTrip(boolean saveTrip) {
        finishTrip(saveTrip, System.currentTimeMillis());
    }

    private void finishTrip(boolean saveTrip, long customEndedAt) {
        tickerHandler.removeCallbacks(trafficTicker);
        disconnectWatchdogActive = false;
        stationarySinceMs = 0L;
        btTriggerConnected = false;
        if (locationManager != null) {
            try {
                locationManager.removeUpdates(this);
            } catch (Throwable e) {
                AutoTripBridge.recordAutoEvent(this, "GPS_STOP_ERR: " + e.getClass().getSimpleName());
            }
        }

        if (isRunning && saveTrip && totalMeters >= 80.0) {
            long endTs = (customEndedAt > 0L) ? customEndedAt : System.currentTimeMillis();
            long effectiveMs = activeMs > 0L ? activeMs : Math.max(60000L, Math.max(0L, endTs - startedAt));
            long durMin = Math.max(1L, Math.round(effectiveMs / 60000.0));
            try {
                SharedPreferences prefs = getSharedPreferences(AutoTripBridge.PREFS_NAME, Context.MODE_PRIVATE);
                JSONArray arr = new JSONArray(prefs.getString(AutoTripBridge.KEY_PENDING_TRIPS, "[]"));
                JSONObject item = new JSONObject();
                item.put("vehicleId", vehicleId);
                item.put("meters", Math.round(totalMeters));
                item.put("startedAt", startedAt);
                item.put("endedAt", endTs);
                item.put("durMin", durMin);
                item.put("activeMs", effectiveMs);
                item.put("trafficMs", trafficMs);
                item.put("idleMs", idleMs);
                item.put("stopCount", stopCount);
                item.put("maxSpeedKmh", Math.round(maxSpeedKmh));
                item.put("hardAccelCount", hardAccelCount);
                item.put("hardBrakeCount", hardBrakeCount);
                item.put("altGainM", Math.round(altGainM));
                item.put("altLossM", Math.round(altLossM));
                item.put("triggerName", triggerName);
                arr.put(item);
                prefs.edit().putString(AutoTripBridge.KEY_PENDING_TRIPS, arr.toString()).apply();

                showDoneNotification(totalMeters / 1000.0);
                if (!BuildConfig.IS_PLAY_STORE) {
                    UpdateCheckReceiver.checkNowInBackground(this, false);
                }
                AutoTripBridge.recordAutoEvent(this, "TRIP_SAVED: +" + String.format(Locale.US, "%.2f", totalMeters / 1000.0) + "km (" + triggerName + ")");
            } catch (Throwable e) {
                AutoTripBridge.recordAutoEvent(this, "TRIP_SAVE_ERR: " + e.getClass().getSimpleName());
            }
        } else if (isRunning) {
            AutoTripBridge.recordAutoEvent(this, saveTrip ? ("TRIP_SHORT_DISCARDED: " + Math.round(totalMeters) + "m") : "TRIP_CANCELLED");
        }

        isRunning = false;
        releaseWakeLock();
        saveLiveState(false);
        stopForeground(true);
        stopSelf();
    }

    private void saveLiveState(boolean active) {
        try {
            JSONObject obj = new JSONObject();
            obj.put("active", active);
            obj.put("vehicleId", vehicleId);
            obj.put("carName", carName);
            obj.put("meters", Math.round(totalMeters));
            obj.put("speedKmh", Math.round(currentSpeedKmh));
            obj.put("accuracyM", Math.round(currentAccM));
            obj.put("startedAt", startedAt);
            obj.put("activeMs", activeMs);
            obj.put("trafficMs", trafficMs);
            obj.put("idleMs", idleMs);
            obj.put("stopCount", stopCount);
            obj.put("maxSpeedKmh", Math.round(maxSpeedKmh));
            obj.put("hardAccelCount", hardAccelCount);
            obj.put("hardBrakeCount", hardBrakeCount);
            obj.put("altGainM", Math.round(altGainM));
            obj.put("altLossM", Math.round(altLossM));
            obj.put("triggerName", triggerName);
            obj.put("btTriggerConnected", btTriggerConnected);
            obj.put("trackedByCarProjection", trackedByCarProjection);
            SharedPreferences prefs = getSharedPreferences(AutoTripBridge.PREFS_NAME, Context.MODE_PRIVATE);
            prefs.edit().putString(AutoTripBridge.KEY_LIVE_TRIP, obj.toString()).apply();
        } catch (Throwable e) {
            AutoTripBridge.recordAutoEvent(this, "LIVE_STATE_ERR: " + e.getClass().getSimpleName());
        }
    }

    private void recordFailure(String reason) {
        try {
            SharedPreferences prefs = getSharedPreferences(AutoTripBridge.PREFS_NAME, Context.MODE_PRIVATE);
            prefs.edit().putString(AutoTripBridge.KEY_LAST_ERROR, reason).apply();
            showErrorNotification(reason);
        } catch (Throwable ignored) {}
    }

    private void clearFailure() {
        try {
            SharedPreferences prefs = getSharedPreferences(AutoTripBridge.PREFS_NAME, Context.MODE_PRIVATE);
            if (!prefs.getString(AutoTripBridge.KEY_LAST_ERROR, "").isEmpty()) {
                prefs.edit().putString(AutoTripBridge.KEY_LAST_ERROR, "").apply();
            }
        } catch (Throwable ignored) {}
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

    private void showErrorNotification(String reason) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                return;
            }
        }
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        Intent openIntent = new Intent(this, MainActivity.class);
        PendingIntent pi = PendingIntent.getActivity(
            this, 2, openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        Notification n = new NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("Garage PRO • ავტო-გარბენის ნებართვა")
            .setContentText(reason)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(reason))
            .setSmallIcon(android.R.drawable.ic_dialog_alert)
            .setAutoCancel(true)
            .setContentIntent(pi)
            .build();
        nm.notify(ERR_NOTIF_ID, n);
    }

    @Override public void onStatusChanged(String provider, int status, Bundle extras) {}
    @Override public void onProviderEnabled(String provider) {}
    @Override public void onProviderDisabled(String provider) {}

    @Override
    public void onDestroy() {
        tickerHandler.removeCallbacks(trafficTicker);
        if (locationManager != null) {
            try {
                locationManager.removeUpdates(this);
            } catch (Throwable e) {
                AutoTripBridge.recordAutoEvent(this, "DESTROY_GPS_ERR: " + e.getClass().getSimpleName());
            }
        }
        releaseWakeLock();
        if (!isRunning) {
            saveLiveState(false);
        }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
