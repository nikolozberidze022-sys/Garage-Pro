/* ==========================================================================
   Garage PRO — GPS Trip Tracker + Android Native Bluetooth/Auto Background Sync
   Works 100% offline • Ties trips to exact vehicleId • Supports Android Auto-GPS
   ========================================================================== */

window.GP_GPS = (function () {
  let gpsWatchId = null;
  let wakeLockSentinel = null;
  let lastAcceptedPos = null;
  let gpsTimerInterval = null;
  let currentSpeedKmh = 0;
  let currentAccuracyM = null;
  let nativePollInterval = null;
  let openTripId = null;
  let showAllTrips = false;

  /* ==================== SMART TRIP ANALYTICS ENGINE (ECU PHYSICS MODEL) ==================== */
  const TRAFFIC_MAX_KMH = 7;
  const IDLE_MAX_KMH = 5;

  function parseEngineLiters(car) {
    if (!car || !car.engineVol) return 2.0;
    const m = String(car.engineVol).match(/(\d+(?:\.\d+)?)/);
    if (!m) return 2.0;
    const val = parseFloat(m[1]);
    if (isNaN(val) || val < 0.6 || val > 8.0) return 2.0;
    return val;
  }

  function computeTripAnalytics(tr, car) {
    const app = window.GP_APP;
    const eng = car && window.GP_DATA && window.GP_DATA.ENGINE_TYPES[car.engineType]
      ? window.GP_DATA.ENGINE_TYPES[car.engineType]
      : { short: 'ბენზინი', isEv: false, unitLabel: 'ლ/100კმ', normKm: [8, 10] };

    const km = Math.max(0, Number(tr.km !== undefined ? tr.km : (Number(tr.meters || 0) / 1000)));
    const activeMs = Number(tr.activeMs || 0);
    const trafficMs = Math.min(activeMs || Infinity, Math.max(0, Number(tr.trafficMs || 0)));
    const idleMs = Math.min(trafficMs || Infinity, Math.max(0, Number(tr.idleMs !== undefined ? tr.idleMs : Math.round(trafficMs * 0.72))));
    const durMin = activeMs > 0
      ? Math.max(1, Math.round(activeMs / 60000))
      : Math.max(1, Number(tr.durMin || 1));
    const durHours = activeMs > 0 ? (activeMs / 3600000) : (durMin / 60);

    const hasTelemetry = activeMs > 0 || tr.trafficPct !== undefined || tr.maxSpeedKmh !== undefined;
    const trafficPct = activeMs > 0
      ? Math.min(100, Math.max(0, Math.round((trafficMs / activeMs) * 100)))
      : (typeof tr.trafficPct === 'number' ? tr.trafficPct : null);
    const trafficMin = activeMs > 0
      ? Math.round(trafficMs / 60000)
      : (trafficPct !== null ? Math.round((durMin * trafficPct) / 100) : 0);
    const freePct = trafficPct !== null ? Math.max(0, 100 - trafficPct) : 100;

    const avgSpeedExact = durHours > 0 ? (km / durHours) : 0;
    const avgSpeed = Math.round(avgSpeedExact);
    const maxSpeed = Math.max(avgSpeed, Math.round(Number(tr.maxSpeedKmh || 0)));
    const hardAccel = Math.max(0, Math.round(Number(tr.hardAccelCount || 0)));
    const hardBrake = Math.max(0, Math.round(Number(tr.hardBrakeCount || 0)));
    const stopCount = Math.max(0, Math.round(Number(tr.stopCount || 0)));

    // Official Driving Style Score (0-100)
    const kmNorm = Math.max(1, km);
    const eventsPer10Km = ((hardAccel * 1.15) + (hardBrake * 1.0)) / kmNorm * 10;
    const speedPenalty = maxSpeed > 130 ? Math.min(18, Math.round((maxSpeed - 130) * 0.5)) : 0;
    const score = Math.max(15, Math.min(100, Math.round(100 - (eventsPer10Km * 9) - speedPenalty)));

    let styleLabel = 'ეკონომიური';
    let styleBadge = 'badge-ok';
    let styleFactor = 0.94;
    if (score >= 85) {
      styleLabel = 'ეკონომიური';
      styleBadge = 'badge-ok';
      styleFactor = 0.94;
    } else if (score >= 65) {
      styleLabel = 'დაბალანსებული';
      styleBadge = 'badge-info';
      styleFactor = 1.0;
    } else if (score >= 45) {
      styleLabel = 'დინამიკური';
      styleBadge = 'badge-warn';
      styleFactor = 1.12;
    } else {
      styleLabel = 'ინტენსიური';
      styleBadge = 'badge-red';
      styleFactor = 1.24;
    }

    // Physics-based ECU fuel estimation synced to Page 1 saved consumption + real idle/stop-go burn!
    const baseCons = (app && typeof app.getEffectiveBaseConsumption === 'function' && car)
      ? app.getEffectiveBaseConsumption(car).value
      : Number(((eng.normKm[0] + eng.normKm[1]) / 2).toFixed(1));

    const tFrac = (trafficPct !== null ? trafficPct : 20) / 100;
    const isEv = !!eng.isEv;
    const isHybrid = !!(car && (car.engineType === 'hybrid' || car.engineType === 'phev'));
    const isDiesel = !!(car && car.engineType === 'diesel');
    const engineL = parseEngineLiters(car);

    let estRate = baseCons;
    let estQty = (km / 100) * baseCons;

    if (km >= 0.15) {
      const trafficHours = activeMs > 0 ? (trafficMs / 3600000) : (durHours * tFrac);
      if (isEv) {
        // EVs sip minimal HVAC power at idle (~0.8 kW) and regen in slow city traffic
        const hvacKwh = trafficHours * 0.85;
        let spdM = 1.0;
        if (avgSpeedExact > 100) spdM = 1 + Math.min(0.32, (avgSpeedExact - 100) * 0.0075);
        else if (avgSpeedExact >= 28 && avgSpeedExact <= 65) spdM = 0.92;
        const driveKwh = (km / 100) * (baseCons * 0.94 * spdM * styleFactor);
        estQty = Math.max(0.05, hvacKwh + driveKwh);
        estRate = Math.min(42, Math.max(8, (estQty / km) * 100));
      } else if (isHybrid) {
        // Hybrids turn off ICE at idle (minimal ~0.22 L/h average warmup/AC recharge)
        const idleL = trafficHours * 0.22;
        const lowSpdBoost = avgSpeedExact < 18 ? (1 + Math.min(0.24, (18 - avgSpeedExact) * 0.016)) : 1.0;
        const highSpdBoost = avgSpeedExact > 105 ? (1 + Math.min(0.28, (avgSpeedExact - 105) * 0.0065)) : 1.0;
        const driveL = (km / 100) * (baseCons * 0.92 * lowSpdBoost * highSpdBoost * styleFactor);
        estQty = Math.max(0.02, idleL + driveL);
        estRate = Math.min(18, Math.max(2.8, (estQty / km) * 100));
      } else {
        // ICE / Turbo / Diesel / LPG: real 2-component ECU model (Idle L/h + Moving/Stop-Go burn)
        const baseIdleLph = Math.min(1.55, Math.max(0.75, 0.54 + (engineL * 0.23)));
        const idleLph = isDiesel ? (baseIdleLph * 0.72) : baseIdleLph;
        const idleL = trafficHours * idleLph;

        // Moving fuel: unobstructed rolling cruise is ~76% of mixed city baseline
        const movingBaseRate = baseCons * 0.76;
        // Low average speed (1st-2nd gear stop-and-go) increases per-km burn sharply
        let speedMult = 1.0;
        if (avgSpeedExact > 0 && avgSpeedExact < 26) {
          speedMult = 1 + Math.min(0.62, ((26 - avgSpeedExact) / 34));
        } else if (avgSpeedExact >= 60 && avgSpeedExact <= 95 && tFrac < 0.14) {
          speedMult = 0.88;
        } else if (avgSpeedExact > 105) {
          speedMult = 1 + Math.min(0.32, (avgSpeedExact - 105) * 0.006);
        }

        // Extra acceleration fuel per stop-and-go restart (estimated if older trip lacks stopCount)
        const effStops = stopCount > 0 ? stopCount : Math.round(tFrac * km * 1.4);
        const stopStartL = effStops * (0.014 * (0.75 + engineL * 0.18));

        const driveL = (km / 100) * (movingBaseRate * speedMult * styleFactor) + stopStartL;
        estQty = Math.max(0.02, idleL + driveL);
        estRate = Math.min(28.0, Math.max(3.5, (estQty / km) * 100));
      }
    }

    estRate = Number(estRate.toFixed(1));
    estQty = Number(estQty.toFixed(2));
    const unitPrice = (window.GP_PRICES && typeof window.GP_PRICES.getReferenceUnitPrice === 'function')
      ? window.GP_PRICES.getReferenceUnitPrice(car)
      : (eng.isEv ? 0.55 : 4.05);
    const estGel = Number((estQty * unitPrice).toFixed(2));

    return {
      hasTelemetry,
      km,
      durMin,
      trafficPct,
      trafficMin,
      freePct,
      avgSpeed,
      maxSpeed,
      hardAccel,
      hardBrake,
      stopCount,
      score,
      styleLabel,
      styleBadge,
      baseCons,
      estRate,
      estQty,
      estGel,
      isEv,
      qtyUnit: isEv ? 'კვტ' : 'ლ',
      rateUnit: isEv ? 'კვტ/100' : 'ლ/100'
    };
  }

  function toggleTripDetail(id) {
    openTripId = (openTripId === id) ? null : id;
    renderUi();
  }

  function hasNativeBridge() {
    try {
      return !!(window.GarageProNative && typeof window.GarageProNative.isAvailable === 'function' && window.GarageProNative.isAvailable());
    } catch (e) {
      return false;
    }
  }

  function haversineMeters(lat1, lon1, lat2, lon2) {
    const R = 6371000;
    const toRad = (d) => d * Math.PI / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  async function requestWakeLock() {
    try {
      if ('wakeLock' in navigator && !wakeLockSentinel) {
        wakeLockSentinel = await navigator.wakeLock.request('screen');
        wakeLockSentinel.addEventListener('release', () => { wakeLockSentinel = null; });
      }
    } catch (e) {}
  }

  async function releaseWakeLock() {
    try {
      if (wakeLockSentinel) {
        await wakeLockSentinel.release();
        wakeLockSentinel = null;
      }
    } catch (e) {}
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      if (gpsWatchId !== null) requestWakeLock();
      syncNativeTrips();
      if (document.getElementById('autoGpsHealthBox')) {
        openAutoGpsModal();
      } else {
        renderUi();
      }
    }
  });

  function isWatching() {
    return gpsWatchId !== null;
  }

  /* ==================== ANDROID NATIVE AUTO-GPS BRIDGE ==================== */
  function pushNativeAutoConfig() {
    if (!hasNativeBridge()) return;
    const app = window.GP_APP;
    if (!app || !app.state) return;
    const autoCfg = app.state.autoGps || { enabled: false, androidAuto: true };
    const bindings = (app.state.vehicles || []).map(v => ({
      vehicleId: v.id,
      carName: (v.brand + ' ' + v.model).trim(),
      unit: v.unit || 'km',
      btAddress: v.btAddress || '',
      btName: v.btName || ''
    }));
    const payload = {
      enabled: !!autoCfg.enabled,
      androidAutoTrigger: autoCfg.androidAuto !== false,
      activeVehicleId: app.state.activeVehicleId || (bindings[0] ? bindings[0].vehicleId : ''),
      vehicleBindings: bindings
    };
    try {
      window.GarageProNative.saveAutoTripConfig(JSON.stringify(payload));
    } catch (e) {}
  }

  function getNativeLiveTrip() {
    if (!hasNativeBridge() || typeof window.GarageProNative.getLiveBackgroundTrip !== 'function') return null;
    try {
      const raw = window.GarageProNative.getLiveBackgroundTrip();
      if (!raw) return null;
      const obj = JSON.parse(raw);
      return obj && obj.active ? obj : null;
    } catch (e) {
      return null;
    }
  }

  /* Safe systemic Android Auto / Car Mode probe — strict no-op fallback on Web/PWA & iOS */
  function getNativeCarConnection() {
    const fallback = { available: false, connected: false, type: 'none', transport: 'none', label: '' };
    if (!hasNativeBridge() || typeof window.GarageProNative.getCarConnectionState !== 'function') {
      return fallback;
    }
    try {
      const raw = window.GarageProNative.getCarConnectionState();
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return fallback;
      return {
        available: !!parsed.available,
        connected: !!parsed.connected,
        type: String(parsed.type || 'none'),
        transport: String(parsed.transport || 'none'),
        label: String(parsed.label || '')
      };
    } catch (e) {
      return fallback;
    }
  }

  /* Safe native auto-trip health diagnostics — returns null on Web/PWA/iOS or older APK */
  function getNativeAutoTripHealth() {
    if (!hasNativeBridge() || typeof window.GarageProNative.getAutoTripHealth !== 'function') {
      return null;
    }
    try {
      const raw = window.GarageProNative.getAutoTripHealth();
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return null;
      return {
        available: !!parsed.available,
        fineLocation: !!parsed.fineLocation,
        backgroundLocation: !!parsed.backgroundLocation,
        bluetoothConnect: !!parsed.bluetoothConnect,
        notifications: !!parsed.notifications,
        batteryUnrestricted: !!parsed.batteryUnrestricted,
        lastError: String(parsed.lastError || ''),
        lastAutoEvent: String(parsed.lastAutoEvent || '')
      };
    } catch (e) {
      return null;
    }
  }

  function getNativeAutoDebug() {
    if (!hasNativeBridge() || typeof window.GarageProNative.getLastAutoDebug !== 'function') {
      return '';
    }
    try {
      return String(window.GarageProNative.getLastAutoDebug() || '');
    } catch (e) {
      return '';
    }
  }

  function requestNativePermissions() {
    if (!hasNativeBridge() || typeof window.GarageProNative.requestAutoTripPermissions !== 'function') return;
    try {
      window.GarageProNative.requestAutoTripPermissions();
    } catch (e) {}
  }

  function requestBatteryExemption() {
    if (!hasNativeBridge() || typeof window.GarageProNative.requestIgnoreBatteryOptimizations !== 'function') return;
    try {
      window.GarageProNative.requestIgnoreBatteryOptimizations();
    } catch (e) {}
  }

  function dismissNativeError(reopenModal) {
    if (hasNativeBridge() && typeof window.GarageProNative.clearAutoTripError === 'function') {
      try { window.GarageProNative.clearAutoTripError(); } catch (e) {}
    }
    renderUi();
    if (reopenModal) openAutoGpsModal();
  }

  function syncNativeTrips() {
    if (!hasNativeBridge()) return;
    const app = window.GP_APP;
    if (!app || !app.state) return;

    pushNativeAutoConfig();

    try {
      const raw = window.GarageProNative.consumePendingTrips();
      if (!raw) return;
      const trips = JSON.parse(raw);
      if (!Array.isArray(trips) || trips.length === 0) return;

      let addedTotalKm = 0;
      let addedCount = 0;

      trips.forEach(tr => {
        const meters = Number(tr.meters || 0);
        const km = meters / 1000;
        if (km < 0.08) return;
        const mi = km / window.GP_DATA.MI_TO_KM;
        const targetCar = app.state.vehicles.find(v => v.id === tr.vehicleId) || app.getActiveVehicle();
        if (!targetCar) return;

        const deltaInUnit = targetCar.unit === 'mi' ? mi : km;
        const baseExact = (typeof targetCar.odometerExact === 'number' && !isNaN(targetCar.odometerExact))
          ? targetCar.odometerExact : targetCar.odometer;
        targetCar.odometerExact = Number((baseExact + deltaInUnit).toFixed(3));
        targetCar.odometer = Math.round(targetCar.odometerExact);

        const endDate = tr.endedAt ? new Date(Number(tr.endedAt)) : new Date();
        const isoDate = endDate.getFullYear() + '-' + String(endDate.getMonth() + 1).padStart(2, '0') + '-' + String(endDate.getDate()).padStart(2, '0');
        const hhmm = endDate.toTimeString().slice(0, 5);

        const aMs = Number(tr.activeMs || 0);
        const tMs = Number(tr.trafficMs || 0);
        const tPct = aMs > 0 ? Math.min(100, Math.max(0, Math.round((tMs / aMs) * 100))) : 0;

        targetCar.tripLogs = targetCar.tripLogs || [];
        targetCar.tripLogs.unshift({
          id: window.GP_UTILS.makeId('tr_auto'),
          date: isoDate,
          time: hhmm,
          mi: Number(mi.toFixed(2)),
          km: Number(km.toFixed(2)),
          durMin: Math.max(1, Number(tr.durMin || 1)),
          activeMs: aMs,
          trafficMs: tMs,
          idleMs: Number(tr.idleMs || 0),
          stopCount: Math.round(Number(tr.stopCount || 0)),
          trafficPct: tPct,
          maxSpeedKmh: Math.round(Number(tr.maxSpeedKmh || 0)),
          hardAccelCount: Math.round(Number(tr.hardAccelCount || 0)),
          hardBrakeCount: Math.round(Number(tr.hardBrakeCount || 0)),
          newOdo: targetCar.odometer,
          auto: true,
          trigger: tr.triggerName || 'Auto'
        });
        if (targetCar.tripLogs.length > 60) targetCar.tripLogs = targetCar.tripLogs.slice(0, 60);
        addedTotalKm += km;
        addedCount += 1;
      });

      if (addedCount > 0) {
        app.persist();
        app.renderAll();
        window.GP_UTILS.showToast('ავტო-გარბენი: +' + addedTotalKm.toFixed(1) + ' კმ დაემატა');
      }
    } catch (e) {}

    // If a background trip is currently active, keep refreshing UI every 2s
    const live = getNativeLiveTrip();
    if (live && !nativePollInterval) {
      nativePollInterval = setInterval(() => {
        if (!getNativeLiveTrip()) {
          clearInterval(nativePollInterval);
          nativePollInterval = null;
          syncNativeTrips();
        }
        renderUi();
      }, 2000);
    }
  }

  function toggleAutoGpsEnabled(reopenModal) {
    const app = window.GP_APP;
    app.state.autoGps = app.state.autoGps || { enabled: false, androidAuto: true };
    app.state.autoGps.enabled = !app.state.autoGps.enabled;
    if (app.state.autoGps.enabled && hasNativeBridge()) {
      try { window.GarageProNative.requestAutoTripPermissions(); } catch (e) {}
    }
    app.persist();
    pushNativeAutoConfig();
    renderUi();
    if (reopenModal) openAutoGpsModal();
    window.GP_UTILS.showToast(app.state.autoGps.enabled ? 'ავტო-GPS ჩაირთო' : 'ავტო-GPS გამოირთო');
  }

  function toggleAndroidAutoTrigger(reopenModal) {
    const app = window.GP_APP;
    app.state.autoGps = app.state.autoGps || { enabled: false, androidAuto: true };
    app.state.autoGps.androidAuto = !app.state.autoGps.androidAuto;
    app.persist();
    pushNativeAutoConfig();
    renderUi();
    if (reopenModal) openAutoGpsModal();
  }

  function openAutoGpsModal() {
    const U = window.GP_UTILS;
    const IC = window.GP_ICONS;
    const app = window.GP_APP;
    const car = app.getActiveVehicle();
    if (!car) return;
    const autoCfg = app.state.autoGps || { enabled: false, androidAuto: true };

    if (hasNativeBridge()) {
      const carConn = getNativeCarConnection();
      const health = getNativeAutoTripHealth();
      const statusHtml = carConn.connected
        ? `<div class="info-strip" style="margin-bottom:10px;padding:8px 10px;"><strong>დაკავშირებულია:</strong> ${U.esc(carConn.label || 'Android Auto')}</div>`
        : `<div style="font-size:11px;color:var(--muted);background:var(--bg-input);border-radius:10px;padding:7px 10px;margin-bottom:10px;">სტატუსი: მზადაა • ამოიცნობს კაბელიან და უსადენო (SmartBox) Android Auto-ს და Bluetooth-ს</div>`;

      const errorHtml = (health && health.lastError)
        ? `<div style="margin-bottom:10px;padding:9px 10px;border-radius:10px;background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.34);font-size:11.5px;color:var(--amber-text);display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">
            <span class="row" style="gap:7px;align-items:flex-start;line-height:1.4;">${IC.alert(15)}<span>${U.esc(health.lastError)}</span></span>
            <button type="button" class="btn btn-ghost btn-sm" style="padding:2px 6px;flex-shrink:0;" onclick="window.GP_GPS.dismissNativeError(true)" aria-label="გასუფთავება">${IC.x(12)}</button>
          </div>`
        : '';

      const bgLocOk = !!(health && health.fineLocation && health.backgroundLocation);
      const batOk = !!(health && health.batteryUnrestricted);
      const auxMissing = !!(health && (!health.bluetoothConnect || !health.notifications));
      const lastDebug = getNativeAutoDebug() || (health && health.lastAutoEvent) || '';
      const healthHtml = (autoCfg.enabled && health)
        ? `<div id="autoGpsHealthBox" style="margin-top:8px;padding:9px 10px;border-radius:11px;background:var(--bg-input);border:1px solid var(--border);">
            <div class="row" style="gap:6px;font-size:11px;font-weight:700;color:var(--text-soft);margin-bottom:7px;">${IC.shield(13)}<span>ფონური საიმედოობა (Android)</span></div>
            <div class="row-between" style="gap:8px;margin-bottom:6px;">
              <div style="min-width:0;">
                <div style="font-size:11.5px;font-weight:600;">ფონური ლოკაცია</div>
                <div style="font-size:10px;color:var(--muted);">„Allow all the time“ — ეკრანჩამქრალზე ათვლა</div>
              </div>
              ${bgLocOk
                ? `<span class="badge badge-ok" style="font-size:10px;">${IC.check(11)} მზადაა</span>`
                : `<button type="button" class="btn btn-cyan btn-sm" style="padding:4px 9px;font-size:11px;" onclick="window.GP_GPS.requestNativePermissions()">ჩართვა</button>`}
            </div>
            <div class="row-between" style="gap:8px;${auxMissing ? 'margin-bottom:6px;' : ''}">
              <div style="min-width:0;">
                <div style="font-size:11.5px;font-weight:600;">ბატარეის შეზღუდვა (Doze)</div>
                <div style="font-size:10px;color:var(--muted);">Android-მა რომ არ გააჩეროს სერვისი</div>
              </div>
              ${batOk
                ? `<span class="badge badge-ok" style="font-size:10px;">${IC.check(11)} შეუზღუდავი</span>`
                : `<button type="button" class="btn btn-cyan btn-sm" style="padding:4px 9px;font-size:11px;" onclick="window.GP_GPS.requestBatteryExemption()">მოხსნა</button>`}
            </div>
            ${auxMissing ? `
              <div class="row-between" style="gap:8px;">
                <div style="min-width:0;">
                  <div style="font-size:11.5px;font-weight:600;">Bluetooth / შეტყობინებები</div>
                  <div style="font-size:10px;color:var(--muted);">საჭიროა ავტო-სტარტის დასტურისთვის</div>
                </div>
                <button type="button" class="btn btn-ghost btn-sm" style="padding:4px 9px;font-size:11px;" onclick="window.GP_GPS.requestNativePermissions()">დაშვება</button>
              </div>
            ` : ''}
            ${lastDebug ? `
              <div style="margin-top:7px;padding-top:7px;border-top:1px solid var(--border);font-size:10px;color:var(--muted);font-family:monospace;word-break:break-word;">
                <strong style="color:var(--text-soft);font-family:inherit;">ბოლო მოვლენა:</strong> ${U.esc(lastDebug)}
              </div>
            ` : ''}
          </div>`
        : '';

      U.openModal(`
        <div class="modal-head">
          <h3 class="modal-title">${IC.bluetooth(17)} ავტო-გარბენის პარამეტრები</h3>
          <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
        </div>
        <p class="modal-sub">მანქანასთან დაკავშირებისას აპი ფონურად დაიწყებს ათვლას და დასრულებისას ოდომეტრს ავტომატურად განაახლებს.</p>
        ${errorHtml}
        ${statusHtml}
        <div class="toggle-row">
          <div style="min-width:0;">
            <div style="font-size:13px;font-weight:700;">ფონური ავტო-გარბენი</div>
            <div style="font-size:11px;color:var(--muted);">${autoCfg.enabled ? 'აქტიურია • აპის გაუხსნელად იწერს' : 'გამორთულია • მხოლოდ ხელით'}</div>
          </div>
          <button type="button" class="toggle-switch ${autoCfg.enabled ? 'on' : ''}" onclick="window.GP_GPS.toggleAutoGpsEnabled(true)" aria-label="ავტო-გარბენი"></button>
        </div>
        ${autoCfg.enabled ? `
          <div class="toggle-row">
            <div style="min-width:0;">
              <div style="font-size:12.5px;font-weight:700;">Android Auto / Car Mode</div>
              <div style="font-size:11px;color:var(--muted);">კაბელიანი და უსადენო (SmartBox) Android Auto ტრიგერი</div>
            </div>
            <button type="button" class="toggle-switch ${autoCfg.androidAuto !== false ? 'on' : ''}" onclick="window.GP_GPS.toggleAndroidAutoTrigger(true)" aria-label="Android Auto"></button>
          </div>
          <button type="button" class="btn btn-ghost" style="width:100%;margin-top:6px;justify-content:space-between;" onclick="window.GP_GPS.openBluetoothPicker()">
            <span class="row" style="gap:7px;">${IC.bluetooth(15)} <span>${car.btName ? ('მიბმული: ' + U.esc(car.btName)) : 'მანქანის Bluetooth-ის არჩევა'}</span></span>
            <span style="color:var(--accent-text);">${car.btName ? 'შეცვლა' : 'არჩევა'}</span>
          </button>
          ${healthHtml}
        ` : ''}
        <div class="modal-actions">
          <button type="button" class="btn btn-cyan" onclick="window.GP_UTILS.closeModal()">მზადაა</button>
        </div>
      `);
    } else {
      openIosShortcutsGuide();
    }
  }

  function toggleShowAllTrips() {
    showAllTrips = !showAllTrips;
    renderUi();
  }

  function openBluetoothPicker() {
    const U = window.GP_UTILS;
    const IC = window.GP_ICONS;
    const car = window.GP_APP.getActiveVehicle();
    if (!car) return;

    if (!hasNativeBridge()) {
      U.showToast('Bluetooth ავტო-მიბმა მუშაობს Android APK აპლიკაციაში');
      return;
    }

    let devices = [];
    try {
      const raw = window.GarageProNative.getPairedBluetoothDevices();
      const parsed = JSON.parse(raw || '[]');
      if (parsed && parsed.needPermission) {
        window.GarageProNative.requestAutoTripPermissions();
        U.showToast('დაადასტურე Bluetooth ნებართვა და სცადე ხელახლა');
        return;
      }
      if (Array.isArray(parsed)) devices = parsed;
    } catch (e) {}

    const listHtml = devices.length === 0
      ? '<div class="empty-msg">დაწყვილებული Bluetooth მოწყობილობები ვერ მოიძებნა — ჯერ დაუკავშირე ტელეფონი მანქანას პარამეტრებიდან.</div>'
      : devices.map(d => {
          const isBound = car.btAddress && car.btAddress === d.address;
          return `
            <button type="button" class="garage-car-btn ${isBound ? 'active' : ''}" style="width:100%;margin-bottom:7px;" onclick="window.GP_GPS.bindBluetooth('${U.esc(d.address)}','${U.esc(d.name)}')">
              <div class="row" style="gap:9px;min-width:0;">
                <span style="color:var(--accent-text);">${IC.bluetooth(16)}</span>
                <div style="min-width:0;">
                  <div style="font-weight:700;font-size:13.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${U.esc(d.name || 'Bluetooth მოწყობილობა')}</div>
                  <div style="font-size:11px;color:var(--muted);font-family:monospace;">${U.esc(d.address)}</div>
                </div>
              </div>
              ${isBound ? '<span class="badge badge-ok">მიბმულია</span>' : ''}
            </button>
          `;
        }).join('');

    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.bluetooth(17)} მანქანის Bluetooth</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>
      <p class="modal-sub">აირჩიე <strong>${U.esc(car.brand)} ${U.esc(car.model)}</strong>-ის Bluetooth — დაკავშირებისთანავე აპი ფონურად ჩართავს GPS-ს.</p>
      <div style="max-height:260px;overflow-y:auto;">${listHtml}</div>
      ${car.btAddress ? `<button type="button" class="btn btn-danger btn-sm" style="width:100%;margin-top:8px;" onclick="window.GP_GPS.bindBluetooth('','')">Bluetooth-ის ჩახსნა</button>` : ''}
    `);
  }

  function bindBluetooth(address, name) {
    const app = window.GP_APP;
    const car = app.getActiveVehicle();
    if (!car) return;
    car.btAddress = address || '';
    car.btName = name || '';
    if (address) {
      app.state.autoGps = app.state.autoGps || { enabled: true, androidAuto: true };
      app.state.autoGps.enabled = true;
    }
    app.persist();
    pushNativeAutoConfig();
    window.GP_UTILS.closeModal();
    renderUi();
    window.GP_UTILS.showToast(address ? ('მიება: ' + name) : 'Bluetooth ჩაიხსნა');
  }

  function openIosShortcutsGuide() {
    const U = window.GP_UTILS;
    const IC = window.GP_ICONS;
    const baseUrl = location.origin + location.pathname;
    const startUrl = baseUrl + '?autotrip=start';
    const stopUrl = baseUrl + '?autotrip=stop';
    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.nav(17)} iPhone CarPlay ავტომატიზაცია</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>
      <p class="modal-sub">Apple-ის ბრაუზერში ფონური GPS შეზღუდულია, თუმცა Shortcuts-ით CarPlay-ზე შეერთებისას აპი ავტომატურად გაიხსნება და დაიწყებს ათვლას:</p>
      <ol class="guide-steps">
        <li>გახსენი iPhone-ზე <strong>Shortcuts</strong> → <strong>Automation</strong> → <strong>+</strong>.</li>
        <li>აირჩიე <strong>CarPlay</strong> (ან Bluetooth) → <strong>Connects</strong> → <strong>Run Immediately</strong>.</li>
        <li>დაამატე მოქმედება <strong>Open URLs</strong> და ჩასვი დაწყების ბმული:</li>
      </ol>
      <button type="button" class="btn btn-cyan btn-sm" style="width:100%;margin-bottom:7px;" onclick="window.GP_VIN.copyVin('${U.esc(startUrl)}')">${IC.copy(13)} დაწყების ბმულის კოპირება</button>
      <button type="button" class="btn btn-ghost btn-sm" style="width:100%;" onclick="window.GP_VIN.copyVin('${U.esc(stopUrl)}')">${IC.copy(13)} დასრულების ბმულის კოპირება</button>
    `);
  }

  /* ==================== MANUAL / WEB + NATIVE GPS TRIP ==================== */
  function startTrip(isResume) {
    const app = window.GP_APP;
    const car = app.getActiveVehicle();
    if (!car) {
      window.GP_UTILS.showToast('ჯერ დაამატე მანქანა');
      return;
    }

    // On Android APK, also start native Foreground Location Service so trip survives screen lock!
    if (hasNativeBridge() && typeof window.GarageProNative.startManualBackgroundTrip === 'function') {
      try {
        window.GarageProNative.requestAutoTripPermissions();
        window.GarageProNative.startManualBackgroundTrip(car.id, car.brand + ' ' + car.model);
        if (!nativePollInterval) {
          nativePollInterval = setInterval(() => {
            if (!getNativeLiveTrip()) {
              clearInterval(nativePollInterval);
              nativePollInterval = null;
              syncNativeTrips();
            }
            renderUi();
          }, 1500);
        }
        renderUi();
        window.GP_UTILS.showToast('ფონური GPS თრიპი დაიწყო');
        return;
      } catch (e) {}
    }

    if (!('geolocation' in navigator)) {
      window.GP_UTILS.showToast('ბრაუზერს GPS მხარდაჭერა არ აქვს');
      return;
    }

    if (!app.state.activeTrip || !isResume) {
      if (!app.state.activeTrip) {
        app.state.activeTrip = {
          vehicleId: car.id,
          startedAt: Date.now(),
          meters: 0,
          points: 0,
          hasStartedMoving: false,
          lastSampleAt: 0,
          activeMs: 0,
          trafficMs: 0,
          maxSpeedKmh: 0,
          prevSpeedKmh: -1,
          prevSpeedAt: 0,
          hardAccelCount: 0,
          hardBrakeCount: 0
        };
      }
    }
    lastAcceptedPos = null;
    app.persist();
    requestWakeLock();

    if (gpsWatchId !== null) {
      navigator.geolocation.clearWatch(gpsWatchId);
    }

    gpsWatchId = navigator.geolocation.watchPosition(
      onPosition,
      onError,
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 15000 }
    );

    if (gpsTimerInterval) clearInterval(gpsTimerInterval);
    gpsTimerInterval = setInterval(() => {
      const tr = app.state.activeTrip;
      if (tr && tr.hasStartedMoving) {
        const now = Date.now();
        const effSpeed = (now - (tr.lastLocationAt || now) > 4500) ? 0 : currentSpeedKmh;
        if (now - (tr.lastLocationAt || now) > 4500) currentSpeedKmh = 0;
        const dtMs = Math.min(5000, Math.max(0, now - (tr.lastSampleAt || now)));
        if (dtMs > 0) {
          tr.activeMs = (tr.activeMs || 0) + dtMs;
          if (effSpeed <= TRAFFIC_MAX_KMH) tr.trafficMs = (tr.trafficMs || 0) + dtMs;
          if (effSpeed <= IDLE_MAX_KMH) {
            tr.idleMs = (tr.idleMs || 0) + dtMs;
            if (!tr.wasInStop) { tr.wasInStop = true; tr.stopCount = (tr.stopCount || 0) + 1; }
          } else if (effSpeed >= 14) {
            tr.wasInStop = false;
          }
          tr.lastSampleAt = now;
        }
      }
      renderUi();
    }, 2000);
    renderUi();
    window.GP_UTILS.showToast('GPS თრიპი დაიწყო');
  }

  function onPosition(pos) {
    const app = window.GP_APP;
    if (!app.state.activeTrip) return;
    const { latitude, longitude, accuracy, speed } = pos.coords;
    const ts = pos.timestamp || Date.now();
    currentAccuracyM = Math.round(accuracy || 0);

    if (accuracy && accuracy > 45) {
      renderUi();
      return;
    }

    if (typeof speed === 'number' && !isNaN(speed) && speed >= 0) {
      currentSpeedKmh = Math.round(speed * 3.6);
    }

    if (!lastAcceptedPos) {
      lastAcceptedPos = { lat: latitude, lon: longitude, ts };
      app.state.activeTrip.points = (app.state.activeTrip.points || 0) + 1;
      renderUi();
      return;
    }

    const distM = haversineMeters(lastAcceptedPos.lat, lastAcceptedPos.lon, latitude, longitude);
    const dtSec = Math.max(0.5, (ts - lastAcceptedPos.ts) / 1000);
    const impliedKmh = (distM / dtSec) * 3.6;

    const minStep = (typeof speed === 'number' && !isNaN(speed) && speed >= 1.5) ? 10 : 22;
    if (distM >= minStep && impliedKmh <= 240) {
      app.state.activeTrip.meters += distM;
      app.state.activeTrip.points = (app.state.activeTrip.points || 0) + 1;
      if (typeof speed !== 'number' || isNaN(speed) || speed < 0) {
        currentSpeedKmh = Math.round(impliedKmh);
      }
      lastAcceptedPos = { lat: latitude, lon: longitude, ts };
    } else if (distM < minStep && (typeof speed !== 'number' || isNaN(speed) || speed < 1.0)) {
      currentSpeedKmh = 0;
    }

    // Track traffic (0-7 km/h) & stop-and-go cycles only after the vehicle actually starts moving
    const tr = app.state.activeTrip;
    tr.lastLocationAt = ts;
    if (!tr.hasStartedMoving && (currentSpeedKmh >= 8 || tr.meters >= 40)) {
      tr.hasStartedMoving = true;
      tr.lastSampleAt = ts;
      tr.prevSpeedKmh = currentSpeedKmh;
      tr.prevSpeedAt = ts;
    }
    if (tr.hasStartedMoving) {
      const dtMs = Math.min(5000, Math.max(0, ts - (tr.lastSampleAt || ts)));
      if (dtMs > 0) {
        tr.activeMs = (tr.activeMs || 0) + dtMs;
        if (currentSpeedKmh <= TRAFFIC_MAX_KMH) {
          tr.trafficMs = (tr.trafficMs || 0) + dtMs;
        }
        if (currentSpeedKmh <= IDLE_MAX_KMH) {
          tr.idleMs = (tr.idleMs || 0) + dtMs;
          if (!tr.wasInStop) { tr.wasInStop = true; tr.stopCount = (tr.stopCount || 0) + 1; }
        } else if (currentSpeedKmh >= 14) {
          tr.wasInStop = false;
        }
        tr.lastSampleAt = ts;
      }
      if (currentSpeedKmh > (tr.maxSpeedKmh || 0) && currentSpeedKmh <= 240) {
        tr.maxSpeedKmh = currentSpeedKmh;
      }
      if (typeof tr.prevSpeedKmh === 'number' && tr.prevSpeedKmh >= 0 && tr.prevSpeedAt > 0) {
        const spDt = (ts - tr.prevSpeedAt) / 1000;
        if (spDt >= 0.8 && spDt <= 6.0) {
          const accelMs2 = ((currentSpeedKmh - tr.prevSpeedKmh) / 3.6) / spDt;
          if (accelMs2 >= 2.6 && currentSpeedKmh >= 20) tr.hardAccelCount = (tr.hardAccelCount || 0) + 1;
          else if (accelMs2 <= -3.0 && tr.prevSpeedKmh >= 22) tr.hardBrakeCount = (tr.hardBrakeCount || 0) + 1;
          tr.prevSpeedKmh = currentSpeedKmh;
          tr.prevSpeedAt = ts;
        } else if (spDt > 6.0) {
          tr.prevSpeedKmh = currentSpeedKmh;
          tr.prevSpeedAt = ts;
        }
      } else {
        tr.prevSpeedKmh = currentSpeedKmh;
        tr.prevSpeedAt = ts;
      }
    }
    app.persist();

    renderUi();
  }

  function onError(err) {
    let msg = 'GPS სიგნალი იძებნება...';
    if (err.code === 1) {
      msg = 'ლოკაციის წვდომა აკრძალულია — ჩართე ტელეფონის პარამეტრებში';
      stopWatchOnly();
    } else if (err.code === 2) {
      msg = 'GPS სიგნალი დროებით მიუწვდომელია';
    }
    const badge = document.getElementById('gpsStatusBadge');
    if (badge) {
      badge.textContent = 'GPS შეცდომა';
      badge.className = 'badge badge-warn';
    }
    const notice = document.getElementById('gpsNotice');
    if (notice) notice.textContent = msg;
  }

  function stopWatchOnly() {
    if (gpsWatchId !== null) {
      navigator.geolocation.clearWatch(gpsWatchId);
      gpsWatchId = null;
    }
    if (gpsTimerInterval) {
      clearInterval(gpsTimerInterval);
      gpsTimerInterval = null;
    }
    currentSpeedKmh = 0;
    releaseWakeLock();
  }

  function finishTrip() {
    const liveNative = getNativeLiveTrip();
    if (liveNative && hasNativeBridge() && typeof window.GarageProNative.stopBackgroundTrip === 'function') {
      try {
        window.GarageProNative.stopBackgroundTrip(true);
        setTimeout(() => { syncNativeTrips(); renderUi(); }, 350);
        return;
      } catch (e) {}
    }

    stopWatchOnly();
    const app = window.GP_APP;
    const trip = app.state.activeTrip;
    if (!trip) { renderUi(); return; }

    const targetCar = app.state.vehicles.find(v => v.id === trip.vehicleId) || app.getActiveVehicle();
    const meters = Number(trip.meters || 0);
    const km = meters / 1000;
    const mi = km / window.GP_DATA.MI_TO_KM;
    const effectiveMs = Number(trip.activeMs || 0) > 0 ? Number(trip.activeMs) : Math.max(60000, Date.now() - (trip.startedAt || Date.now()));
    const durMin = Math.max(1, Math.round(effectiveMs / 60000));
    const trafficMs = Number(trip.trafficMs || 0);
    const trafficPct = effectiveMs > 0 ? Math.min(100, Math.max(0, Math.round((trafficMs / effectiveMs) * 100))) : 0;

    if (targetCar && km >= 0.08) {
      const deltaInUnit = targetCar.unit === 'mi' ? mi : km;
      const baseExact = (typeof targetCar.odometerExact === 'number' && !isNaN(targetCar.odometerExact))
        ? targetCar.odometerExact : targetCar.odometer;
      targetCar.odometerExact = Number((baseExact + deltaInUnit).toFixed(3));
      targetCar.odometer = Math.round(targetCar.odometerExact);

      targetCar.tripLogs = targetCar.tripLogs || [];
      targetCar.tripLogs.unshift({
        id: window.GP_UTILS.makeId('tr'),
        date: window.GP_UTILS.todayIso(),
        time: new Date().toTimeString().slice(0, 5),
        mi: Number(mi.toFixed(2)),
        km: Number(km.toFixed(2)),
        durMin: durMin,
        activeMs: effectiveMs,
        trafficMs: trafficMs,
        idleMs: Number(trip.idleMs || 0),
        stopCount: Math.round(Number(trip.stopCount || 0)),
        trafficPct: trafficPct,
        maxSpeedKmh: Math.round(Number(trip.maxSpeedKmh || 0)),
        hardAccelCount: Math.round(Number(trip.hardAccelCount || 0)),
        hardBrakeCount: Math.round(Number(trip.hardBrakeCount || 0)),
        newOdo: targetCar.odometer
      });
      if (targetCar.tripLogs.length > 60) targetCar.tripLogs = targetCar.tripLogs.slice(0, 60);
      window.GP_UTILS.showToast('+' + deltaInUnit.toFixed(2) + ' ' + window.GP_UTILS.unitShort(targetCar.unit) + ' დაემატა');
    } else {
      window.GP_UTILS.showToast('მანძილი ძალიან მცირე იყო — არ დაემატა');
    }

    app.state.activeTrip = null;
    lastAcceptedPos = null;
    currentAccuracyM = null;
    app.persist();
    app.renderAll();
  }

  function cancelTrip() {
    const liveNative = getNativeLiveTrip();
    if (liveNative && hasNativeBridge() && typeof window.GarageProNative.stopBackgroundTrip === 'function') {
      try {
        window.GarageProNative.stopBackgroundTrip(false);
        setTimeout(() => renderUi(), 250);
        window.GP_UTILS.showToast('თრიპი გაუქმდა');
        return;
      } catch (e) {}
    }

    stopWatchOnly();
    const app = window.GP_APP;
    app.state.activeTrip = null;
    lastAcceptedPos = null;
    currentAccuracyM = null;
    app.persist();
    renderUi();
    window.GP_UTILS.showToast('თრიპი გაუქმდა');
  }

  function deleteTripLog(id) {
    const app = window.GP_APP;
    const car = app.getActiveVehicle();
    if (!car) return;
    car.tripLogs = (car.tripLogs || []).filter(x => x.id !== id);
    app.persist();
    renderUi();
  }

  function renderAutoPanel(car) {
    const panel = document.getElementById('autoGpsPanel');
    if (!panel) return;
    const U = window.GP_UTILS;
    const IC = window.GP_ICONS;
    const app = window.GP_APP;
    const autoCfg = app.state.autoGps || { enabled: false, androidAuto: true };

    if (hasNativeBridge()) {
      panel.innerHTML = `
        <div class="toggle-row">
          <div class="row" style="gap:9px;min-width:0;">
            <span style="color:var(--accent-text);">${IC.bluetooth(16)}</span>
            <div style="min-width:0;">
              <div style="font-size:12.5px;font-weight:700;">ფონური ავტო-გარბენი (Bluetooth / Auto)</div>
              <div style="font-size:11px;color:var(--muted);">${autoCfg.enabled ? 'ჩართულია • აპის გაუხსნელად იწერს' : 'გამორთულია • მხოლოდ ხელით'}</div>
            </div>
          </div>
          <button type="button" class="toggle-switch ${autoCfg.enabled ? 'on' : ''}" onclick="window.GP_GPS.toggleAutoGpsEnabled()" aria-label="ავტო-გარბენის გადამრთველი"></button>
        </div>
        ${autoCfg.enabled ? `
          <div class="toggle-row">
            <div style="min-width:0;">
              <div style="font-size:12px;font-weight:700;">Android Auto / Car Mode ტრიგერი</div>
              <div style="font-size:10.5px;color:var(--muted);">ავტომატური ჩართვა Android Auto-ზე მიერთებისას</div>
            </div>
            <button type="button" class="toggle-switch ${autoCfg.androidAuto !== false ? 'on' : ''}" onclick="window.GP_GPS.toggleAndroidAutoTrigger()" aria-label="Android Auto ტრიგერი"></button>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" style="width:100%;margin-bottom:10px;justify-content:space-between;" onclick="window.GP_GPS.openBluetoothPicker()">
            <span class="row" style="gap:6px;">${IC.bluetooth(14)} <span>${car.btName ? ('მიბმული: ' + U.esc(car.btName)) : 'მანქანის Bluetooth-ის არჩევა'}</span></span>
            <span style="color:var(--accent-text);">${car.btName ? 'შეცვლა' : 'არჩევა'}</span>
          </button>
        ` : ''}
      `;
    } else {
      panel.innerHTML = `
        <div class="toggle-row" style="margin-bottom:10px;">
          <div class="row" style="gap:9px;min-width:0;">
            <span style="color:var(--accent-text);">${IC.bluetooth(15)}</span>
            <div style="min-width:0;">
              <div style="font-size:12px;font-weight:700;">ავტო-სტარტი: Android APK / iPhone Shortcuts</div>
              <div style="font-size:10.5px;color:var(--muted);">Android აპში ფონურად ირთვება Bluetooth/Auto-ზე</div>
            </div>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" style="white-space:nowrap;" onclick="window.GP_GPS.openIosShortcutsGuide()">iPhone</button>
        </div>
      `;
    }
  }

  function renderUi() {
    const card = document.getElementById('gpsCard');
    if (!card) return;
    const app = window.GP_APP;
    const car = app.getActiveVehicle();
    if (!car) return;

    const U = window.GP_UTILS;
    const IC = window.GP_ICONS;
    const uShort = U.unitShort(car.unit);
    const badge = document.getElementById('gpsStatusBadge');
    const summarySub = document.getElementById('gpsSummarySub');
    const accTxt = document.getElementById('gpsAccTxt');
    const nextOdoEl = document.getElementById('gpsNextOdo');
    const autoChip = document.getElementById('gpsAutoChip');
    const deckAct = document.getElementById('gpsDeckActions');
    const priEl = document.getElementById('gpsTripPrimary');
    const secEl = document.getElementById('gpsTripSecondary');
    const spdEl = document.getElementById('gpsSpeed');

    const liveNative = getNativeLiveTrip();
    const trip = liveNative || app.state.activeTrip;
    const tripIsForOtherCar = trip && trip.vehicleId && trip.vehicleId !== car.id;
    const tripCar = tripIsForOtherCar ? app.state.vehicles.find(v => v.id === trip.vehicleId) : car;

    const watching = !!liveNative || gpsWatchId !== null;
    const hasPending = !!trip;
    const meters = hasPending ? Number(trip.meters || 0) : 0;
    const km = meters / 1000;
    const mi = km / window.GP_DATA.MI_TO_KM;
    const liveSpd = liveNative ? Math.round(Number(liveNative.speedKmh || 0)) : currentSpeedKmh;
    const liveAcc = liveNative ? Math.round(Number(liveNative.accuracyM || 0)) : currentAccuracyM;

    const targetCar = tripCar || car;
    const targetUShort = U.unitShort(targetCar.unit);
    const deltaForTarget = targetCar.unit === 'mi' ? mi : km;
    const baseExact = (typeof targetCar.odometerExact === 'number' && !isNaN(targetCar.odometerExact))
      ? targetCar.odometerExact : targetCar.odometer;
    const projectedOdo = Math.round(baseExact + deltaForTarget);

    if (priEl) priEl.textContent = targetCar.unit === 'mi' ? (mi.toFixed(2) + ' mi') : (km.toFixed(2) + ' კმ');
    if (secEl) secEl.textContent = targetCar.unit === 'mi' ? (km.toFixed(2) + ' კმ') : (mi.toFixed(2) + ' mi');
    if (spdEl) spdEl.textContent = String(liveSpd);

    const autoOn = hasNativeBridge() && app.state.autoGps && app.state.autoGps.enabled;
    const carConn = getNativeCarConnection();
    const nativeHealth = autoOn ? getNativeAutoTripHealth() : null;

    if (autoChip) {
      if (carConn.connected) {
        const aaLbl = carConn.transport === 'wired' ? 'AA კაბელი' : 'AA უსადენო';
        autoChip.className = 'gps-auto-chip on';
        autoChip.innerHTML = `<span class="gps-auto-dot"></span><span>${aaLbl}</span>${IC.settings(11)}`;
      } else if (autoOn && nativeHealth && nativeHealth.lastError) {
        autoChip.className = 'gps-auto-chip';
        autoChip.innerHTML = `<span style="color:var(--amber-text);display:inline-flex;">${IC.alert(12)}</span><span style="color:var(--amber-text);">შეამოწმე AUTO</span>${IC.settings(11)}`;
      } else if (autoOn) {
        const btLbl = car.btName ? (car.btName.length > 11 ? car.btName.slice(0, 10) + '…' : car.btName) : 'AUTO';
        autoChip.className = 'gps-auto-chip on';
        autoChip.innerHTML = `<span class="gps-auto-dot"></span><span>${U.esc(btLbl)}</span>${IC.settings(11)}`;
      } else {
        autoChip.className = 'gps-auto-chip';
        autoChip.innerHTML = `${IC.bluetooth(12)}<span>ავტო-სტარტი</span>${IC.settings(11)}`;
      }
    }

    if (watching) {
      card.classList.add('recording');
      const mins = Math.floor((Date.now() - (Number(trip.startedAt) || Date.now())) / 60000);
      if (badge) { badge.innerHTML = '<span class="rec-dot"></span>' + mins + ' წთ'; badge.className = 'badge badge-ok'; }
      if (summarySub) summarySub.textContent = (targetCar.unit === 'mi' ? mi.toFixed(2) + ' mi' : km.toFixed(2) + ' კმ') + ' • ' + liveSpd + ' კმ/სთ' + (liveNative ? ' • ფონური' : '');
      if (nextOdoEl) {
        nextOdoEl.innerHTML = (tripIsForOtherCar && tripCar ? (U.esc(tripCar.model) + ': ') : 'ოდო: ') + U.fmtInt(Math.round(baseExact)) + ' → <strong style="color:var(--green-text);">' + U.fmtInt(projectedOdo) + ' ' + targetUShort + '</strong>';
      }
      if (accTxt) accTxt.textContent = liveAcc ? ('კმ/სთ • ±' + liveAcc + 'მ') : 'კმ/სთ • GPS…';
      if (deckAct) {
        deckAct.innerHTML = `
          <button type="button" class="gps-act-stop" onclick="window.GP_GPS.finishTrip()">${IC.stop(11)} დასრულება</button>
          <button type="button" class="gps-act-x" onclick="window.GP_GPS.cancelTrip()" aria-label="გაუქმება">${IC.x(13)}</button>
        `;
      }
    } else if (hasPending) {
      card.classList.remove('recording');
      if (badge) { badge.textContent = 'პაუზა'; badge.className = 'badge badge-warn'; }
      if (summarySub) summarySub.textContent = 'შეჩერებულია: ' + (targetCar.unit === 'mi' ? mi.toFixed(2) + ' mi' : km.toFixed(2) + ' კმ');
      if (nextOdoEl) nextOdoEl.innerHTML = 'ოდო გახდება: <strong style="color:var(--amber-text);">' + U.fmtInt(projectedOdo) + ' ' + targetUShort + '</strong>';
      if (accTxt) accTxt.textContent = 'კმ/სთ • პაუზა';
      if (deckAct) {
        deckAct.innerHTML = `
          <button type="button" class="gps-act-primary" style="padding:8px 10px;" onclick="window.GP_GPS.startTrip(true)" title="გაგრძელება">${IC.play(12)}</button>
          <button type="button" class="gps-act-save" onclick="window.GP_GPS.finishTrip()" title="დამატება">${IC.check(13)}</button>
          <button type="button" class="gps-act-x" onclick="window.GP_GPS.cancelTrip()" title="გაუქმება">${IC.x(13)}</button>
        `;
      }
    } else {
      card.classList.remove('recording');
      if (badge) { badge.textContent = autoOn ? 'AUTO' : 'მზადაა'; badge.className = autoOn ? 'badge badge-ok' : 'badge badge-info'; }
      if (summarySub) {
        summarySub.textContent = autoOn
          ? (car.btName ? ('ავტო • ' + car.btName) : 'ავტო • Android Auto / BT')
          : ('ოდომეტრი: ' + baseExact.toFixed(1) + ' ' + uShort);
      }
      if (nextOdoEl) nextOdoEl.innerHTML = 'ოდომეტრი: <strong>' + baseExact.toFixed(1) + ' ' + targetUShort + '</strong>';
      if (accTxt) accTxt.textContent = 'კმ/სთ';
      if (deckAct) {
        deckAct.innerHTML = `<button type="button" class="gps-act-primary" onclick="window.GP_GPS.startTrip(false)">${IC.play(11)} დაწყება</button>`;
      }
    }

    const liveStrip = document.getElementById('gpsLiveAnalyticsBar');
    if (liveStrip) {
      if (watching && trip) {
        const liveAn = computeTripAnalytics(Object.assign({ km: km }, trip), targetCar);
        const trTxt = liveAn.trafficPct !== null ? ('საცობი ' + liveAn.trafficPct + '%') : 'ათვლა დაიწყება დაძვრისას';
        liveStrip.style.display = 'block';
        liveStrip.innerHTML = `
          <div class="gps-live-top">
            <span>${liveAn.durMin} წთ • <strong>${trTxt}</strong></span>
            <span class="tnum" style="color:var(--accent-text);font-weight:800;">≈ ${liveAn.estRate} ${liveAn.rateUnit}</span>
          </div>
          ${liveAn.trafficPct !== null ? `
            <div class="trip-ribbon-bar" style="margin-top:6px;margin-bottom:0;height:5px;">
              <div class="trip-ribbon-free" style="width:${liveAn.freePct}%;"></div>
              <div class="trip-ribbon-jam" style="width:${liveAn.trafficPct}%;"></div>
            </div>
          ` : ''}
        `;
      } else {
        liveStrip.style.display = 'none';
      }
    }

    function buildTripCockpitArc(an, uid) {
      const ratio = Math.min(1, Math.max(0.18, (an.estRate / Math.max(1, an.baseCons)) * 0.56));
      const arcLen = 276.5;
      const offset = (arcLen * (1 - ratio)).toFixed(1);
      const gradId = 'gpArc_' + uid.replace(/[^a-zA-Z0-9_-]/g, '');
      const styleCol = an.score >= 85 ? 'var(--green-text)' : (an.score >= 65 ? 'var(--accent-text)' : (an.score >= 45 ? 'var(--amber-text)' : 'var(--red-text)'));
      return `
        <div class="trip-arc-card">
          <svg class="trip-arc-svg" viewBox="0 0 220 118" aria-label="თრიპის წვის რკალი">
            <defs>
              <linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stop-color="var(--green)"/>
                <stop offset="55%" stop-color="var(--accent)"/>
                <stop offset="100%" stop-color="var(--red)"/>
              </linearGradient>
            </defs>
            <path d="M 22 102 A 88 88 0 0 1 198 102" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="10" stroke-linecap="round"/>
            <path d="M 22 102 A 88 88 0 0 1 198 102" fill="none" stroke="url(#${gradId})" stroke-width="10" stroke-linecap="round" stroke-dasharray="${arcLen}" stroke-dashoffset="${offset}"/>
            <text x="110" y="70" text-anchor="middle" fill="var(--text)" font-size="25" font-weight="800" class="tnum">≈ ${an.estRate}</text>
            <text x="110" y="87" text-anchor="middle" fill="var(--muted)" font-size="10.5" font-weight="600">${an.rateUnit} • ნორმა ${an.baseCons.toFixed(1)}</text>
            <text x="110" y="109" text-anchor="middle" fill="${styleCol}" font-size="11.5" font-weight="700">${an.styleLabel} • ${an.score}/100</text>
          </svg>
        </div>
      `;
    }

    const trips = car.tripLogs || [];
    const countLbl = document.getElementById('tripCountLbl');
    if (countLbl) {
      countLbl.innerHTML = trips.length > 4
        ? `<button type="button" class="gps-more-btn" onclick="window.GP_GPS.toggleShowAllTrips()">${showAllTrips ? 'შეკეცვა' : ('ყველა (' + trips.length + ')')}</button>`
        : (trips.length + ' თრიპი');
    }
    const logEl = document.getElementById('tripLogList');
    if (trips.length === 0) {
      logEl.innerHTML = '<div class="empty-msg" style="padding:8px 0 2px;">თრიპების ისტორია ცარიელია</div>';
    } else {
      const visibleTrips = showAllTrips ? trips.slice(0, 15) : trips.slice(0, 4);
      logEl.innerHTML = visibleTrips.map(tr => {
        const an = computeTripAnalytics(tr, car);
        const isOpen = openTripId === tr.id;
        const primary = car.unit === 'mi'
          ? ('+' + Number(tr.mi).toFixed(2) + ' mi <span style="color:var(--muted);font-weight:600;font-size:11px;">(' + Number(tr.km).toFixed(1) + ' კმ)</span>')
          : ('+' + Number(tr.km).toFixed(2) + ' კმ');
        const autoTag = tr.auto ? ' <span class="badge badge-ok" style="padding:1px 5px;font-size:9px;">AUTO</span>' : '';
        const trafChip = an.trafficPct !== null ? (' • ' + an.trafficPct + '% საცობი') : '';
        const chev = isOpen ? IC.chevUp(14) : IC.chevDown(14);

        return `
          <div class="trip-acc ${isOpen ? 'open' : ''}">
            <button type="button" class="trip-acc-head" onclick="window.GP_GPS.toggleTripDetail('${U.esc(tr.id)}')">
              <div style="min-width:0; text-align:left;">
                <div class="list-main">${primary}${autoTag}</div>
                <div class="list-sub">${U.esc(tr.date)} ${U.esc(tr.time || '')} • ${an.durMin} წთ${trafChip}</div>
              </div>
              <div class="row" style="gap:6px; flex-shrink:0;">
                <span class="badge ${an.styleBadge}" style="font-size:10px; padding:2px 7px;">${an.styleLabel}</span>
                <span style="color:var(--muted); display:inline-flex;">${chev}</span>
              </div>
            </button>
            ${isOpen ? `
              <div class="trip-acc-body">
                ${buildTripCockpitArc(an, tr.id)}

                <div class="trip-grp">
                  <div class="trip-grp-head">
                    <span>საცობი 0–7 კმ/სთ (${an.durMin} წთ)</span>
                    <strong style="color:${an.trafficPct >= 35 ? 'var(--amber-text)' : 'var(--green-text)'};">${an.trafficPct !== null ? (an.trafficPct + '% (' + an.trafficMin + ' წთ)') : '—'}</strong>
                  </div>
                  ${an.trafficPct !== null ? `
                    <div class="trip-ribbon-bar" title="თავისუფალი ${an.freePct}% • საცობი ${an.trafficPct}%">
                      <div class="trip-ribbon-free" style="width:${an.freePct}%;"></div>
                      <div class="trip-ribbon-jam" style="width:${an.trafficPct}%;"></div>
                    </div>
                  ` : ''}
                  <div class="trip-mini-grid">
                    <div class="trip-mini-cell"><span>დაიხარჯა</span><strong>≈ ${an.estQty.toFixed(2)} ${an.qtyUnit}</strong></div>
                    <div class="trip-mini-cell"><span>ღირებულება</span><strong style="color:var(--accent-text);">≈ ${an.estGel.toFixed(2)} ₾</strong></div>
                    <div class="trip-mini-cell"><span>საშ. სიჩქარე</span><strong>${an.avgSpeed} კმ/სთ</strong></div>
                  </div>
                </div>

                <div class="trip-style-row">
                  <span style="font-size:11px; color:var(--muted);">მაქს: <strong style="color:var(--text-soft);">${an.maxSpeed > 0 ? an.maxSpeed + ' კმ/სთ' : '—'}</strong> • მკვ. აჩქ/მუხრ: <strong style="color:var(--text-soft);">${an.hardAccel}/${an.hardBrake}</strong> • ოდო: <strong style="color:var(--text-soft);">${U.fmtInt(tr.newOdo)}</strong></span>
                  <button type="button" class="btn btn-danger btn-sm" style="padding:4px 8px;" onclick="window.GP_GPS.deleteTripLog('${U.esc(tr.id)}')" aria-label="წაშლა">${IC.trash(12)}</button>
                </div>
              </div>
            ` : ''}
          </div>
        `;
      }).join('');
    }
  }

  return {
    isWatching,
    startTrip,
    finishTrip,
    cancelTrip,
    stopWatchOnly,
    deleteTripLog,
    toggleTripDetail,
    computeTripAnalytics,
    syncNativeTrips,
    pushNativeAutoConfig,
    getNativeCarConnection,
    getNativeAutoTripHealth,
    getNativeAutoDebug,
    requestNativePermissions,
    requestBatteryExemption,
    dismissNativeError,
    toggleAutoGpsEnabled,
    toggleAndroidAutoTrigger,
    openAutoGpsModal,
    toggleShowAllTrips,
    openBluetoothPicker,
    bindBluetooth,
    openIosShortcutsGuide,
    renderUi
  };
})();
