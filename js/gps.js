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

        targetCar.tripLogs = targetCar.tripLogs || [];
        targetCar.tripLogs.unshift({
          id: window.GP_UTILS.makeId('tr_auto'),
          date: isoDate,
          time: hhmm,
          mi: Number(mi.toFixed(2)),
          km: Number(km.toFixed(2)),
          durMin: Math.max(1, Number(tr.durMin || 1)),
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

  function toggleAutoGpsEnabled() {
    const app = window.GP_APP;
    app.state.autoGps = app.state.autoGps || { enabled: false, androidAuto: true };
    app.state.autoGps.enabled = !app.state.autoGps.enabled;
    if (app.state.autoGps.enabled && hasNativeBridge()) {
      try { window.GarageProNative.requestAutoTripPermissions(); } catch (e) {}
    }
    app.persist();
    pushNativeAutoConfig();
    renderUi();
    window.GP_UTILS.showToast(app.state.autoGps.enabled ? 'ავტო-GPS ჩაირთო' : 'ავტო-GPS გამოირთო');
  }

  function toggleAndroidAutoTrigger() {
    const app = window.GP_APP;
    app.state.autoGps = app.state.autoGps || { enabled: false, androidAuto: true };
    app.state.autoGps.androidAuto = !app.state.autoGps.androidAuto;
    app.persist();
    pushNativeAutoConfig();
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
          points: 0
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
    gpsTimerInterval = setInterval(() => renderUi(), 1000);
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

    const minStep = (typeof speed === 'number' && speed !== null && speed < 1.0) ? 25 : 15;
    if (distM >= minStep && impliedKmh <= 240) {
      app.state.activeTrip.meters += distM;
      app.state.activeTrip.points = (app.state.activeTrip.points || 0) + 1;
      if (typeof speed !== 'number' || isNaN(speed) || speed < 0) {
        currentSpeedKmh = Math.round(impliedKmh);
      }
      lastAcceptedPos = { lat: latitude, lon: longitude, ts };
      app.persist();
    } else if (distM < minStep && (typeof speed !== 'number' || isNaN(speed) || speed < 1.0)) {
      currentSpeedKmh = 0;
    }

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
    const durMin = Math.max(1, Math.round((Date.now() - (trip.startedAt || Date.now())) / 60000));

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

    const IC = window.GP_ICONS;
    const uShort = window.GP_UTILS.unitShort(car.unit);
    const badge = document.getElementById('gpsStatusBadge');
    const summarySub = document.getElementById('gpsSummarySub');
    const btnIdle = document.getElementById('gpsBtnIdle');
    const btnActive = document.getElementById('gpsBtnActive');
    const accTxt = document.getElementById('gpsAccTxt');
    const nextOdoEl = document.getElementById('gpsNextOdo');
    const notice = document.getElementById('gpsNotice');

    renderAutoPanel(car);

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
    const deltaForTarget = targetCar.unit === 'mi' ? mi : km;
    const baseExact = (typeof targetCar.odometerExact === 'number' && !isNaN(targetCar.odometerExact))
      ? targetCar.odometerExact : targetCar.odometer;
    const projectedOdo = Math.round(baseExact + deltaForTarget);

    document.getElementById('gpsTripMi').textContent = mi.toFixed(2) + ' mi';
    document.getElementById('gpsTripKm').textContent = km.toFixed(2) + ' კმ';
    document.getElementById('gpsSpeed').textContent = liveSpd + ' კმ/სთ';
    nextOdoEl.innerHTML = 'ოდომეტრი გახდება: <strong>' + window.GP_UTILS.fmtInt(projectedOdo) + ' ' + window.GP_UTILS.unitShort(targetCar.unit) + '</strong>';

    const autoOn = hasNativeBridge() && app.state.autoGps && app.state.autoGps.enabled;

    if (watching) {
      card.classList.add('recording');
      const mins = Math.floor((Date.now() - (Number(trip.startedAt) || Date.now())) / 60000);
      badge.innerHTML = '<span class="rec-dot"></span>იწერს (' + mins + ' წთ)';
      badge.className = 'badge badge-ok';
      if (summarySub) summarySub.textContent = km.toFixed(2) + ' კმ • ' + liveSpd + ' კმ/სთ' + (liveNative ? ' • ფონური' : '');
      btnIdle.style.display = 'none';
      btnActive.style.display = 'flex';
      btnActive.innerHTML = `<button type="button" class="btn btn-cyan" onclick="window.GP_GPS.finishTrip()">${IC.stop(13)} დასრულება და დამატება</button><button type="button" class="btn btn-danger" style="flex:0 0 auto;min-width:auto;" onclick="window.GP_GPS.cancelTrip()" aria-label="გაუქმება">${IC.x(14)}</button>`;
      accTxt.textContent = liveAcc
        ? ('GPS ±' + liveAcc + ' მ' + (liveNative ? ' • ფონური რეჟიმი' : (wakeLockSentinel ? ' • ეკრანი ღიაა' : '')))
        : 'GPS სიგნალი იძებნება...';
      notice.textContent = tripIsForOtherCar && tripCar
        ? ('თრიპი იწერება მანქანაზე: ' + tripCar.brand + ' ' + tripCar.model + '.')
        : (liveNative ? 'ფონური ჩაწერა აქტიურია — ეკრანის დაბლოკვაზეც გააგრძელებს ათვლას.' : 'დასრულებისას დააჭირე „დასრულება და დამატება“ — გარბენი აისახება ოდომეტრსა და სერვისებზე.');
    } else if (hasPending) {
      card.classList.remove('recording');
      badge.textContent = 'დაპაუზებულია';
      badge.className = 'badge badge-warn';
      if (summarySub) summarySub.textContent = 'დაუსრულებელი თრიპი: ' + km.toFixed(2) + ' კმ';
      btnIdle.innerHTML = `<button type="button" class="btn btn-green" onclick="window.GP_GPS.startTrip(true)">${IC.play(12)} გაგრძელება</button><button type="button" class="btn btn-cyan" onclick="window.GP_GPS.finishTrip()">${IC.check(14)} დამატება</button><button type="button" class="btn btn-danger" style="flex:0 0 auto;min-width:auto;" onclick="window.GP_GPS.cancelTrip()">${IC.x(14)}</button>`;
      btnIdle.style.display = 'flex';
      btnActive.style.display = 'none';
      accTxt.textContent = 'აღდგენილი თრიპი (' + (targetCar.unit === 'mi' ? mi.toFixed(2) + ' mi' : km.toFixed(2) + ' კმ') + ')';
      notice.textContent = 'დაუსრულებელი თრიპი შენახულია — შეგიძლია გააგრძელო ან ახლავე დაამატო ოდომეტრს.';
    } else {
      card.classList.remove('recording');
      badge.textContent = autoOn ? 'AUTO' : 'მზადაა';
      badge.className = autoOn ? 'badge badge-ok' : 'badge badge-info';
      if (summarySub) {
        summarySub.textContent = autoOn
          ? (car.btName ? ('ავტო-სტარტი • ' + car.btName) : 'ავტო-სტარტი • Android Auto / Bluetooth')
          : 'ზუსტი ოდომეტრი: ' + baseExact.toFixed(1) + ' ' + uShort;
      }
      btnIdle.innerHTML = `<button type="button" class="btn btn-green" onclick="window.GP_GPS.startTrip(false)">${IC.play(12)} თრიპის დაწყება</button>`;
      btnIdle.style.display = 'flex';
      btnActive.style.display = 'none';
      accTxt.textContent = 'ზუსტი ოდომეტრი: ' + baseExact.toFixed(1) + ' ' + uShort;
      notice.textContent = autoOn
        ? 'მანქანის Bluetooth-ზე ან Android Auto-ზე დაკავშირებისას ათვლა თავისით დაიწყება.'
        : 'ჩართე დაძვრამდე — დასრულებისას გავლილი მანძილი ავტომატურად დაემატება ოდომეტრს.';
    }

    const trips = car.tripLogs || [];
    document.getElementById('tripCountLbl').textContent = trips.length + ' თრიპი';
    const logEl = document.getElementById('tripLogList');
    if (trips.length === 0) {
      logEl.innerHTML = '<div class="empty-msg" style="padding:6px 0;">GPS თრიპები ჯერ არ ჩაწერილა</div>';
    } else {
      logEl.innerHTML = trips.slice(0, 6).map(tr => {
        const primary = car.unit === 'mi'
          ? ('+' + Number(tr.mi).toFixed(2) + ' mi <span style="color:var(--muted);font-weight:600;">(' + Number(tr.km).toFixed(1) + ' კმ)</span>')
          : ('+' + Number(tr.km).toFixed(2) + ' კმ <span style="color:var(--muted);font-weight:600;">(' + Number(tr.mi).toFixed(1) + ' mi)</span>');
        const autoTag = tr.auto ? ' <span class="badge badge-ok" style="padding:1px 6px;font-size:10px;">AUTO</span>' : '';
        return `
          <div class="list-item" style="padding:7px 0;">
            <div>
              <div class="list-main">${primary}${autoTag}</div>
              <div class="list-sub">${window.GP_UTILS.esc(tr.date)} ${window.GP_UTILS.esc(tr.time || '')} • ${tr.durMin || 1} წთ • ოდო: ${window.GP_UTILS.fmtInt(tr.newOdo)} ${uShort}</div>
            </div>
            <div class="list-right">
              <button type="button" class="btn btn-danger btn-sm" onclick="window.GP_GPS.deleteTripLog('${window.GP_UTILS.esc(tr.id)}')" aria-label="წაშლა">${IC.x(13)}</button>
            </div>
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
    syncNativeTrips,
    pushNativeAutoConfig,
    toggleAutoGpsEnabled,
    toggleAndroidAutoTrigger,
    openBluetoothPicker,
    bindBluetooth,
    openIosShortcutsGuide,
    renderUi
  };
})();
