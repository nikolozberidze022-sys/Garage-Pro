/* ==========================================================================
   Garage PRO — GPS Trip Tracker Engine (Real Geolocation + Wake Lock)
   Tied to active vehicleId so switching cars never mixes up mileage!
   ========================================================================== */

window.GP_GPS = (function () {
  let gpsWatchId = null;
  let wakeLockSentinel = null;
  let lastAcceptedPos = null;
  let gpsTimerInterval = null;
  let currentSpeedKmh = 0;
  let currentAccuracyM = null;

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
    if (document.visibilityState === 'visible' && gpsWatchId !== null) {
      requestWakeLock();
    }
  });

  function isWatching() {
    return gpsWatchId !== null;
  }

  function startTrip(isResume) {
    const app = window.GP_APP;
    const car = app.getActiveVehicle();
    if (!car) {
      window.GP_UTILS.showToast('ჯერ დაამატე მანქანა');
      return;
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
    window.GP_UTILS.showToast('GPS თრიპი დაიწყო 🛰️');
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
      msg = 'ლოკაციის წვდომა აკრძალულია — ჩართე ბრაუზერის/ტელეფონის პარამეტრებში';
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
      if (targetCar.tripLogs.length > 50) targetCar.tripLogs = targetCar.tripLogs.slice(0, 50);
      window.GP_UTILS.showToast('+' + deltaInUnit.toFixed(2) + ' ' + window.GP_UTILS.unitShort(targetCar.unit) + ' დაემატა ✓');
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

  function renderUi() {
    const card = document.getElementById('gpsCard');
    if (!card) return;
    const app = window.GP_APP;
    const car = app.getActiveVehicle();
    if (!car) return;

    const uShort = window.GP_UTILS.unitShort(car.unit);
    const badge = document.getElementById('gpsStatusBadge');
    const btnIdle = document.getElementById('gpsBtnIdle');
    const btnActive = document.getElementById('gpsBtnActive');
    const accTxt = document.getElementById('gpsAccTxt');
    const nextOdoEl = document.getElementById('gpsNextOdo');
    const notice = document.getElementById('gpsNotice');

    const trip = app.state.activeTrip;
    const tripIsForOtherCar = trip && trip.vehicleId && trip.vehicleId !== car.id;
    const tripCar = tripIsForOtherCar ? app.state.vehicles.find(v => v.id === trip.vehicleId) : car;

    const watching = gpsWatchId !== null;
    const hasPending = !!trip;
    const meters = hasPending ? Number(trip.meters || 0) : 0;
    const km = meters / 1000;
    const mi = km / window.GP_DATA.MI_TO_KM;

    const targetCar = tripCar || car;
    const deltaForTarget = targetCar.unit === 'mi' ? mi : km;
    const baseExact = (typeof targetCar.odometerExact === 'number' && !isNaN(targetCar.odometerExact))
      ? targetCar.odometerExact : targetCar.odometer;
    const projectedOdo = Math.round(baseExact + deltaForTarget);

    document.getElementById('gpsTripMi').textContent = mi.toFixed(2) + ' mi';
    document.getElementById('gpsTripKm').textContent = km.toFixed(2) + ' კმ';
    document.getElementById('gpsSpeed').textContent = currentSpeedKmh + ' კმ/სთ';
    nextOdoEl.innerHTML = 'ოდომეტრი გახდება: <strong>' + window.GP_UTILS.fmtInt(projectedOdo) + ' ' + window.GP_UTILS.unitShort(targetCar.unit) + '</strong>';

    if (watching) {
      card.classList.add('recording');
      const mins = Math.floor((Date.now() - (trip.startedAt || Date.now())) / 60000);
      badge.innerHTML = '<span class="rec-dot"></span>იწერს (' + mins + ' წთ)';
      badge.className = 'badge badge-ok';
      btnIdle.style.display = 'none';
      btnActive.style.display = 'flex';
      accTxt.textContent = currentAccuracyM
        ? ('GPS ±' + currentAccuracyM + ' მ' + (wakeLockSentinel ? ' • ეკრანი ღიაა' : ''))
        : 'GPS სიგნალი იძებნება...';
      notice.textContent = tripIsForOtherCar && tripCar
        ? ('თრიპი იწერება მანქანაზე: ' + tripCar.brand + ' ' + tripCar.model + '.')
        : 'დასრულებისას დააჭირე „დასრულება და დამატება“ — გარბენი ავტომატურად აისახება სერვისებზეც.';
    } else if (hasPending) {
      card.classList.remove('recording');
      badge.textContent = 'დაპაუზებულია';
      badge.className = 'badge badge-warn';
      btnIdle.innerHTML = '<button type="button" class="btn btn-green" onclick="window.GP_GPS.startTrip(true)">▶ გაგრძელება</button><button type="button" class="btn btn-cyan" onclick="window.GP_GPS.finishTrip()">✓ დამატება</button><button type="button" class="btn btn-danger" style="flex:0 0 auto; min-width:auto;" onclick="window.GP_GPS.cancelTrip()">✕</button>';
      btnIdle.style.display = 'flex';
      btnActive.style.display = 'none';
      accTxt.textContent = 'აღდგენილი თრიპი (' + (targetCar.unit === 'mi' ? mi.toFixed(2) + ' mi' : km.toFixed(2) + ' კმ') + ')';
      notice.textContent = 'დაუსრულებელი თრიპი შენახულია — შეგიძლია გააგრძელო ან ახლავე დაამატო ოდომეტრს.';
    } else {
      card.classList.remove('recording');
      badge.textContent = 'მზადაა';
      badge.className = 'badge badge-info';
      btnIdle.innerHTML = '<button type="button" class="btn btn-green" onclick="window.GP_GPS.startTrip(false)">▶ თრიპის დაწყება</button>';
      btnIdle.style.display = 'flex';
      btnActive.style.display = 'none';
      accTxt.textContent = 'ზუსტი ოდომეტრი: ' + baseExact.toFixed(1) + ' ' + uShort;
      notice.textContent = 'ჩართე დაძვრამდე — ეკრანი არ ჩაქრება და დასრულებისას გავლილი მანძილი ავტომატურად დაემატება ოდომეტრს.';
    }

    const trips = car.tripLogs || [];
    document.getElementById('tripCountLbl').textContent = trips.length + ' თრიპი';
    const logEl = document.getElementById('tripLogList');
    if (trips.length === 0) {
      logEl.innerHTML = '<div class="empty-msg" style="padding:6px 0;">GPS თრიპები ჯერ არ ჩაწერილა</div>';
    } else {
      logEl.innerHTML = trips.slice(0, 6).map(tr => {
        const primary = car.unit === 'mi'
          ? ('+' + Number(tr.mi).toFixed(2) + ' mi <span style="color:var(--muted); font-weight:600;">(' + Number(tr.km).toFixed(1) + ' კმ)</span>')
          : ('+' + Number(tr.km).toFixed(2) + ' კმ <span style="color:var(--muted); font-weight:600;">(' + Number(tr.mi).toFixed(1) + ' mi)</span>');
        return `
          <div class="list-item" style="padding:7px 0;">
            <div>
              <div class="list-main">${primary}</div>
              <div class="list-sub">${window.GP_UTILS.esc(tr.date)} ${window.GP_UTILS.esc(tr.time || '')} • ${tr.durMin || 1} წთ • ოდო: ${window.GP_UTILS.fmtInt(tr.newOdo)} ${uShort}</div>
            </div>
            <div class="list-right">
              <button type="button" class="btn btn-danger btn-sm" onclick="window.GP_GPS.deleteTripLog('${window.GP_UTILS.esc(tr.id)}')">✕</button>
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
    renderUi
  };
})();
