/* ==========================================================================
   Garage PRO v2 — Offline Georgia Safety Camera, Section Control & Cockpit Radar
   100% offline OSM camera/station DB ($0 API cost) • Foreground GPS only
   Fixed Speed Cameras + E60 Section Control Average-Speed HUD + Audio Chimes
   Interactive Dark Cockpit Canvas Map + Yandex / Google Maps / Waze Launcher
   ========================================================================== */

window.GP_RADAR = (function () {
  const CAM_CACHE_KEY = 'garage_pro_cameras_cache_v1';
  const ZOOM_LEVELS_KM = [1.4, 3.2, 7.5, 18.0, 42.0];

  const FALLBACK_CAMERAS = [
    { id: 'cam_tb_gelovani_1', type: 'fixed', limit: 60, lat: 41.7518, lng: 44.7752, roadKa: 'მარშალ გელოვანის გამზირი', roadEn: 'Marshal Gelovani Ave', city: 'თბილისი' },
    { id: 'cam_tb_agmash_1', type: 'fixed', limit: 80, lat: 41.7865, lng: 44.7704, roadKa: 'აღმაშენებლის ხეივანი (მე-9 კმ)', roadEn: 'Agmashenebeli Alley (9th km)', city: 'თბილისი' },
    { id: 'sec_tb_agmash', type: 'section', limit: 80, lat: 41.7755, lng: 44.7716, endLat: 41.8215, endLng: 44.7698, lengthKm: 5.1, roadKa: 'აღმაშენებლის ხეივანი — სექციური', roadEn: 'Agmashenebeli Alley — Section', city: 'თბილისი' },
    { id: 'sec_e60_mtskheta', type: 'section', limit: 110, lat: 41.8425, lng: 44.7390, endLat: 41.9220, endLng: 44.7275, lengthKm: 9.2, roadKa: 'E60 ავტობანი (მცხეთა–ნატახტარი)', roadEn: 'E60 Highway (Mtskheta–Natakhtari)', city: 'მცხეთა' }
  ];

  // Real Tbilisi -> Agmashenebeli -> E60 Mtskheta demo route
  const DEMO_ROUTE = [
    { lat: 41.7425, lng: 44.7795, roadKa: 'მტკვრის მარჯვენა სანაპირო', roadEn: 'Mtkvari Right Embankment', limit: 70 },
    { lat: 41.7518, lng: 44.7752, roadKa: 'მარშალ გელოვანის გამზირი', roadEn: 'Marshal Gelovani Ave', limit: 60 },
    { lat: 41.7755, lng: 44.7716, roadKa: 'აღმაშენებლის ხეივანი', roadEn: 'Agmashenebeli Alley', limit: 80 },
    { lat: 41.8178, lng: 44.7702, roadKa: 'აღმაშენებლის ხეივანი (Tbilisi Mall)', roadEn: 'Agmashenebeli Alley (Tbilisi Mall)', limit: 80 },
    { lat: 41.8425, lng: 44.7390, roadKa: 'E60 ავტობანი (მცხეთა–ნატახტარი)', roadEn: 'E60 Highway (Mtskheta–Natakhtari)', limit: 110 },
    { lat: 41.9180, lng: 44.7280, roadKa: 'E60 ავტობანი • ნატახტარი', roadEn: 'E60 Highway • Natakhtari', limit: 110 }
  ];

  let camerasList = FALLBACK_CAMERAS.slice();
  let fuelList = [];
  let evList = [];
  let dbsLoaded = false;

  let activeLayer = 'cameras'; // 'cameras' | 'fuel' | 'ev'
  let zoomIdx = 1; // default 3.2 km radius
  let mapCenter = { lat: 41.7620, lng: 44.7730 };
  let panOffset = { dLat: 0, dLng: 0 };
  let followUser = true;

  let isLive = false;
  let watchId = null;
  let wakeLockObj = null;
  let pendingPermForLive = false;

  let isDemo = false;
  let demoProgress = 0.14;
  let demoSpeed = 74;
  let demoTimer = null;

  let userPos = { lat: 41.7475, lng: 44.7772, speedKmh: 0, heading: 348, hasFix: false };
  let lastFixPos = null;
  let lastFixTs = 0;

  let activeSection = null; // { id, entryTimeMs, lastLat, lastLng, traveledKm, lastFrac, dir }
  let activeAlert = null;   // { kind: 'fixed'|'section'|'cruise', ... }
  let selectedPoi = null;   // { id, kind, lat, lng, title, sub, limit, badge }
  let screenPins = [];      // [{ x, y, r, poi }]

  let audioCtx = null;
  let lastBeepTs = 0;
  let lastAlertedCamId = '';
  let rafId = null;
  let dragging = false;
  let dragStart = null;

  function isEn() {
    return !!(window.GP_I18N && window.GP_I18N.isEn());
  }

  function getRadarPrefs() {
    const app = window.GP_APP;
    const r = (app && app.state && app.state.radar) || {};
    const distM = Number(r.alertDistanceM || 500);
    return {
      audioEnabled: r.audioEnabled !== false,
      alertDistanceM: [300, 500, 800].includes(distM) ? distM : 500
    };
  }

  function haversineKm(lat1, lng1, lat2, lng2) {
    if (window.GP_DISTRICTS && typeof window.GP_DISTRICTS.haversineKm === 'function') {
      return window.GP_DISTRICTS.haversineKm(lat1, lng1, lat2, lng2);
    }
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function bearingDeg(lat1, lng1, lat2, lng2) {
    const p1 = lat1 * Math.PI / 180;
    const p2 = lat2 * Math.PI / 180;
    const dl = (lng2 - lng1) * Math.PI / 180;
    const y = Math.sin(dl) * Math.cos(p2);
    const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
    return ((Math.atan2(y, x) * 180 / Math.PI) + 360) % 360;
  }

  function angleDiffDeg(a, b) {
    let d = Math.abs((a - b + 540) % 360 - 180);
    return d;
  }

  function distToSegmentKm(pLat, pLng, aLat, aLng, bLat, bLng) {
    const cosLat = Math.cos(((aLat + bLat) * 0.5) * Math.PI / 180);
    const px = pLng * cosLat, py = pLat;
    const ax = aLng * cosLat, ay = aLat;
    const bx = bLng * cosLat, by = bLat;
    const dx = bx - ax, dy = by - ay;
    const lenSq = dx * dx + dy * dy;
    let t = 0;
    if (lenSq > 1e-12) {
      t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
    }
    const projLat = aLat + (bLat - aLat) * t;
    const projLng = aLng + (bLng - aLng) * t;
    return { distKm: haversineKm(pLat, pLng, projLat, projLng), t: t };
  }

  function getSectionPolyline(cam) {
    if (cam && Array.isArray(cam.pts) && cam.pts.length >= 2) {
      return cam.pts;
    }
    return [[cam.lat, cam.lng], [cam.endLat, cam.endLng]];
  }

  function projectOntoPolyline(lat, lng, pts) {
    let totalKm = 0;
    const segLens = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const len = haversineKm(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
      segLens.push(len);
      totalKm += len;
    }
    let bestDistKm = Infinity;
    let bestCumKm = 0;
    let bestBearing = 0;
    let cum = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const seg = distToSegmentKm(lat, lng, a[0], a[1], b[0], b[1]);
      if (seg.distKm < bestDistKm) {
        bestDistKm = seg.distKm;
        bestCumKm = cum + segLens[i] * seg.t;
        bestBearing = bearingDeg(a[0], a[1], b[0], b[1]);
      }
      cum += segLens[i];
    }
    const frac = totalKm > 0.001 ? Math.max(0, Math.min(1, bestCumKm / totalKm)) : 0;
    return { distKm: bestDistKm, t: frac, segBearing: bestBearing, totalKm: totalKm };
  }

  /* ==================== OFFLINE DATABASES ==================== */
  async function loadAllDatabases() {
    if (dbsLoaded) return;
    dbsLoaded = true;

    try {
      const cached = localStorage.getItem(CAM_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && Array.isArray(parsed.cameras) && parsed.cameras.length > 0) {
          camerasList = parsed.cameras;
        }
      }
    } catch (e) {}

    try {
      const res = await fetch('./data/cameras.json', { cache: 'no-cache' });
      if (res && res.ok) {
        const json = await res.json();
        if (json && Array.isArray(json.cameras) && json.cameras.length > 0) {
          camerasList = json.cameras;
          try { localStorage.setItem(CAM_CACHE_KEY, JSON.stringify(json)); } catch (e) {}
        }
      }
    } catch (e) {}

    if (window.GP_PRICES) {
      try {
        const fDb = await window.GP_PRICES.loadStationsDb();
        if (fDb && Array.isArray(fDb.stations)) fuelList = fDb.stations;
      } catch (e) {}
      try {
        const eDb = await window.GP_PRICES.loadEvStationsDb();
        if (eDb && Array.isArray(eDb.stations)) evList = eDb.stations;
      } catch (e) {}
    }

    if (!selectedPoi && camerasList.length > 0) {
      selectCameraPoi(camerasList[0]);
    }
    updateLayerCounts();
    renderSelectedPoiCard();
    drawRadarCanvas();
  }

  /* ==================== AUDIO CHIME ENGINE ==================== */
  function unlockAudio() {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
    } catch (e) {}
  }

  function playRadarChime(urgent) {
    const prefs = getRadarPrefs();
    if (!prefs.audioEnabled) return;
    const now = Date.now();
    if (now - lastBeepTs < (urgent ? 1300 : 3200)) return;
    lastBeepTs = now;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const t = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = urgent ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(urgent ? 920 : 660, t);
      if (urgent) osc.frequency.setValueAtTime(1180, t + 0.09);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(0.11, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + (urgent ? 0.24 : 0.15));
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(t);
      osc.stop(t + 0.26);
    } catch (e) {}
  }

  async function requestWakeLock() {
    try {
      if ('wakeLock' in navigator && !wakeLockObj) {
        wakeLockObj = await navigator.wakeLock.request('screen');
      }
    } catch (e) {}
  }

  function releaseWakeLock() {
    try {
      if (wakeLockObj) {
        wakeLockObj.release();
        wakeLockObj = null;
      }
    } catch (e) {}
  }

  /* ==================== RADAR DETECTION PHYSICS ==================== */
  function evaluateRadarPosition(lat, lng, speedKmh, heading) {
    const prefs = getRadarPrefs();
    const alertDistM = prefs.alertDistanceM;
    const en = isEn();

    // 1. Check Section Control Average-Speed Corridors first (multi-segment polyline, 350m corridor)
    let matchedSection = null;
    let bestSecDist = Infinity;
    for (let i = 0; i < camerasList.length; i++) {
      const c = camerasList[i];
      if (c.type !== 'section' || typeof c.endLat !== 'number' || typeof c.endLng !== 'number') continue;
      const pts = getSectionPolyline(c);
      const proj = projectOntoPolyline(lat, lng, pts);
      if (proj.distKm <= 0.35 && proj.distKm < bestSecDist) {
        bestSecDist = proj.distKm;
        matchedSection = { cam: c, t: proj.t, segBearing: proj.segBearing, polyKm: proj.totalKm };
      }
    }

    if (matchedSection) {
      const c = matchedSection.cam;
      const nowMs = Date.now();
      if (!activeSection || activeSection.id !== c.id) {
        let initDir = 1;
        if (speedKmh >= 8 && typeof heading === 'number' && !isNaN(heading)) {
          const diff = angleDiffDeg(heading, matchedSection.segBearing);
          if (diff > 100) initDir = -1;
          else if (diff < 80) initDir = 1;
          else initDir = matchedSection.t > 0.6 ? -1 : 1;
        } else if (matchedSection.t > 0.65) {
          initDir = -1;
        }
        activeSection = {
          id: c.id,
          entryTimeMs: nowMs,
          lastTickMs: nowMs,
          lastLat: lat,
          lastLng: lng,
          traveledKm: 0,
          lastFrac: matchedSection.t,
          dir: initDir
        };
        playRadarChime(false);
      } else {
        // Update direction from heading or progression delta along polyline
        const dtFrac = matchedSection.t - activeSection.lastFrac;
        if (Math.abs(dtFrac) >= 0.0025) {
          activeSection.dir = dtFrac < 0 ? -1 : 1;
          activeSection.lastFrac = matchedSection.t;
        } else if (speedKmh >= 12 && typeof heading === 'number' && !isNaN(heading)) {
          const diff = angleDiffDeg(heading, matchedSection.segBearing);
          if (diff > 115) activeSection.dir = -1;
          else if (diff < 65) activeSection.dir = 1;
        }
        // True section-camera physics: accumulate real distance traveled (including traffic & stops)
        if (isDemo) {
          const dtDemoH = Math.max(0, (nowMs - (activeSection.lastTickMs || nowMs)) / 3600000);
          activeSection.traveledKm += Math.max(0, speedKmh) * dtDemoH;
          activeSection.lastTickMs = nowMs;
          activeSection.lastLat = lat;
          activeSection.lastLng = lng;
        } else {
          const stepKm = haversineKm(activeSection.lastLat, activeSection.lastLng, lat, lng);
          if (stepKm >= 0.002 && stepKm <= 0.8) {
            activeSection.traveledKm += stepKm;
            activeSection.lastLat = lat;
            activeSection.lastLng = lng;
          }
          activeSection.lastTickMs = nowMs;
        }
      }

      const elapsedHrs = Math.max(0, (nowMs - activeSection.entryTimeMs) / 3600000);
      let avgSpd = Math.round(speedKmh);
      if (elapsedHrs >= (3 / 3600) && activeSection.traveledKm >= 0.025) {
        avgSpd = Math.round(Math.min(240, Math.max(0, activeSection.traveledKm / elapsedHrs)));
      }

      const totalKm = Number(c.lengthKm || matchedSection.polyKm || haversineKm(c.lat, c.lng, c.endLat, c.endLng));
      const isReverse = activeSection.dir === -1;
      const remKm = isReverse
        ? Math.max(0.1, totalKm * matchedSection.t)
        : Math.max(0.1, totalKm * (1 - matchedSection.t));
      const progressFrac = isReverse ? (1 - matchedSection.t) : matchedSection.t;
      const over = avgSpd > c.limit;
      if (over) playRadarChime(true);

      activeAlert = {
        kind: 'section',
        over: over,
        limit: c.limit,
        speed: Math.round(speedKmh),
        avgSpeed: avgSpd,
        remKm: remKm,
        pct: Math.min(100, Math.max(4, Math.round(progressFrac * 100))),
        title: over
          ? (en ? ('Section Over-Speed • ' + avgSpd + '/' + c.limit) : ('სექციური • საშ. ' + avgSpd + ' / ' + c.limit))
          : (en ? ('Section Control • Avg ' + avgSpd + '/' + c.limit) : ('სექციური • საშ. ' + avgSpd + ' / ' + c.limit)),
        sub: (en ? (c.roadEn || c.roadKa) : (c.roadKa || c.roadEn)) + ' • ' + remKm.toFixed(1) + (en ? ' km left' : ' კმ')
      };
      updateRadarHudDom();
      return;
    } else {
      activeSection = null;
    }

    // 2. Check Fixed Speed Cameras within alertDistanceM
    let nearestCam = null;
    let nearestM = Infinity;
    for (let i = 0; i < camerasList.length; i++) {
      const c = camerasList[i];
      if (c.type !== 'fixed') continue;
      const dM = haversineKm(lat, lng, c.lat, c.lng) * 1000;
      if (dM <= alertDistM) {
        // If moving with valid heading, prefer cameras roughly ahead (within 105°) or very close (<120m)
        if (speedKmh >= 12 && dM > 120) {
          const brg = bearingDeg(lat, lng, c.lat, c.lng);
          if (angleDiffDeg(heading, brg) > 105) continue;
        }
        if (dM < nearestM) {
          nearestM = dM;
          nearestCam = c;
        }
      }
    }

    if (nearestCam) {
      const distM = Math.max(10, Math.round(nearestM));
      const spd = Math.round(speedKmh);
      const over = spd > (nearestCam.limit + 3);
      if (over) {
        playRadarChime(true);
      } else if (lastAlertedCamId !== nearestCam.id) {
        lastAlertedCamId = nearestCam.id;
        playRadarChime(false);
      }
      activeAlert = {
        kind: 'fixed',
        over: over,
        limit: nearestCam.limit,
        speed: spd,
        distM: distM,
        pct: Math.max(10, Math.min(100, Math.round((1 - distM / alertDistM) * 100))),
        title: over
          ? (en ? ('Speed Camera • ' + distM + ' m (+' + (spd - nearestCam.limit) + ')') : ('სიჩქარის კამერა • ' + distM + ' მ (+' + (spd - nearestCam.limit) + ')'))
          : (en ? ('Speed Camera • ' + distM + ' m') : ('სიჩქარის კამერა • ' + distM + ' მ')),
        sub: (over ? (en ? 'Slow down! ' : 'შეანელეთ! ') : '') + (en ? (nearestCam.roadEn || nearestCam.roadKa) : (nearestCam.roadKa || nearestCam.roadEn))
      };
      updateRadarHudDom();
      return;
    }

    lastAlertedCamId = '';

    // 3. Normal Cruise — find nearest upcoming camera anywhere in Georgia for subtle distance info
    let closestAny = null;
    let closestAnyKm = Infinity;
    for (let i = 0; i < camerasList.length; i++) {
      const c = camerasList[i];
      const d = haversineKm(lat, lng, c.lat, c.lng);
      if (d < closestAnyKm) { closestAnyKm = d; closestAny = c; }
    }
    const distStr = closestAny
      ? (closestAnyKm < 1 ? (Math.round(closestAnyKm * 1000) + (en ? ' m' : ' მ')) : (closestAnyKm.toFixed(1) + (en ? ' km' : ' კმ')))
      : '—';

    activeAlert = {
      kind: 'cruise',
      over: false,
      limit: closestAny ? closestAny.limit : 60,
      speed: Math.round(speedKmh),
      pct: isLive || isDemo ? Math.min(100, Math.max(8, Math.round((speedKmh / 120) * 100))) : 0,
      title: isLive
        ? (en ? 'Live Safety Radar Active' : 'უსაფრთხოების რადარი აქტიურია')
        : (isDemo ? (en ? 'Demo Mode • Tbilisi → E60' : 'დემო რეჟიმი • თბილისი → E60') : (en ? 'Georgia Safety Camera Radar' : 'საქართველოს სიჩქარის კამერების რადარი')),
      sub: closestAny
        ? ((en ? 'Nearest camera: ' : 'უახლოესი კამერა: ') + distStr + ' • ' + (en ? (closestAny.roadEn || closestAny.roadKa) : (closestAny.roadKa || closestAny.roadEn)))
        : (en ? 'Tap Start Radar for live GPS alerts' : 'დააჭირეთ რადარის ჩართვას ცოცხალი GPS გაფრთხილებისთვის')
    };
    updateRadarHudDom();
  }

  /* ==================== LIVE GPS RADAR (FOREGROUND-ONLY) ==================== */
  function startLiveRadar() {
    unlockAudio();
    if (isDemo) stopDemo();

    const en = isEn();
    const U = window.GP_UTILS;
    const IC = window.GP_ICONS;
    const native = window.GarageProNative;

    if (native && typeof native.hasForegroundLocationPermission === 'function') {
      if (!native.hasForegroundLocationPermission()) {
        pendingPermForLive = true;
        U.openModal(`
          <div class="modal-head">
            <h3 class="modal-title">${IC.radar(17)} ${en ? 'Location Access for Radar' : 'ლოკაციაზე წვდომა რადარისთვის'}</h3>
            <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
          </div>
          <p class="modal-sub" style="line-height:1.55;">
            ${en
              ? 'To calculate live speed and alert you before approaching speed cameras and section-control zones, Garage PRO needs foreground location access while using the app. All camera matching runs 100% offline on your device.'
              : 'სიჩქარის კამერებთან და სექციურ ზონებთან მოახლოების შესახებ გაფრთხილებისთვის საჭიროა მიმდინარე ლოკაციაზე წვდომა (მხოლოდ აპლიკაციის გამოყენებისას). ყველა გამოთვლა მუშაობს 100% ოფლაინ თქვენს მოწყობილობაზე.'}
          </p>
          <div class="modal-actions" style="flex-direction:column;gap:8px;margin-top:12px;">
            <button type="button" class="btn btn-cyan" style="width:100%;" onclick="window.GP_RADAR.requestForegroundPermission()">
              ${IC.mapPin(15)} ${en ? 'Allow Location Access' : 'ლოკაციის დაშვება'}
            </button>
          </div>
        `);
        return;
      }
      if (typeof native.isLocationServiceEnabled === 'function' && !native.isLocationServiceEnabled()) {
        U.showToast(en ? 'Turn on device GPS to start live radar' : 'ჩართეთ მოწყობილობის GPS რადარის გასაშვებად');
        try { if (typeof native.openDeviceLocationSettings === 'function') native.openDeviceLocationSettings(); } catch (e) {}
        return;
      }
    }

    if (!('geolocation' in navigator)) {
      U.showToast(en ? 'GPS not supported in this browser — try Demo mode' : 'GPS მხარდაჭერილი არ არის — სცადეთ დემო რეჟიმი');
      return;
    }

    isLive = true;
    followUser = true;
    panOffset = { dLat: 0, dLng: 0 };
    requestWakeLock();

    watchId = navigator.geolocation.watchPosition(
      pos => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const now = Date.now();
        let spd = (typeof pos.coords.speed === 'number' && !isNaN(pos.coords.speed) && pos.coords.speed >= 0)
          ? (pos.coords.speed * 3.6)
          : null;
        let hdg = (typeof pos.coords.heading === 'number' && !isNaN(pos.coords.heading) && pos.coords.heading >= 0)
          ? pos.coords.heading
          : userPos.heading;

        if (lastFixPos && lastFixTs > 0) {
          const dtSec = (now - lastFixTs) / 1000;
          const dKm = haversineKm(lastFixPos.lat, lastFixPos.lng, lat, lng);
          if (dtSec >= 0.8 && dKm >= 0.006) {
            if (spd === null) spd = Math.min(220, (dKm / dtSec) * 3600);
            if (!(typeof pos.coords.heading === 'number' && !isNaN(pos.coords.heading))) {
              hdg = bearingDeg(lastFixPos.lat, lastFixPos.lng, lat, lng);
            }
          }
        }
        if (spd === null) spd = 0;

        lastFixPos = { lat, lng };
        lastFixTs = now;
        userPos = { lat, lng, speedKmh: spd, heading: hdg, hasFix: true };
        if (followUser) {
          mapCenter = { lat, lng };
          panOffset = { dLat: 0, dLng: 0 };
        }
        evaluateRadarPosition(lat, lng, spd, hdg);
      },
      err => {
        if (err && err.code === 1) {
          stopLiveRadar();
          U.showToast(en ? 'Location access denied' : 'ლოკაციაზე წვდომა უარყოფილია');
        }
      },
      { enableHighAccuracy: true, maximumAge: 1200, timeout: 10000 }
    );

    updateControlsUi();
    evaluateRadarPosition(userPos.lat, userPos.lng, userPos.speedKmh, userPos.heading);
    U.showToast(en ? 'Live Safety Radar started' : 'უსაფრთხოების რადარი ჩართულია');
  }

  function stopLiveRadar() {
    if (watchId !== null) {
      try { navigator.geolocation.clearWatch(watchId); } catch (e) {}
      watchId = null;
    }
    isLive = false;
    activeSection = null;
    releaseWakeLock();
    updateControlsUi();
    evaluateRadarPosition(userPos.lat, userPos.lng, 0, userPos.heading);
  }

  function toggleLiveRadar() {
    if (isLive) stopLiveRadar();
    else startLiveRadar();
  }

  function requestForegroundPermission() {
    window.GP_UTILS.closeModal();
    try {
      if (window.GarageProNative && typeof window.GarageProNative.requestForegroundLocationOnly === 'function') {
        window.GarageProNative.requestForegroundLocationOnly();
        return;
      }
    } catch (e) {}
    pendingPermForLive = false;
    startLiveRadar();
  }

  function onNativeLocationPermissionResult(granted) {
    if (!pendingPermForLive) return;
    pendingPermForLive = false;
    if (granted) startLiveRadar();
    else window.GP_UTILS.showToast(isEn() ? 'Location permission denied' : 'ლოკაციაზე წვდომა არ დაშვებულა');
  }

  /* ==================== INTERACTIVE DEMO SIMULATOR ==================== */
  function getDemoPoint(t) {
    const clamped = Math.max(0, Math.min(0.9999, t));
    const segs = DEMO_ROUTE.length - 1;
    const scaled = clamped * segs;
    const idx = Math.floor(scaled);
    const f = scaled - idx;
    const a = DEMO_ROUTE[idx];
    const b = DEMO_ROUTE[Math.min(segs, idx + 1)];
    const lat = a.lat + (b.lat - a.lat) * f;
    const lng = a.lng + (b.lng - a.lng) * f;
    const hdg = bearingDeg(a.lat, a.lng, b.lat, b.lng);
    return { lat, lng, heading: hdg };
  }

  function startDemo() {
    unlockAudio();
    if (isLive) stopLiveRadar();
    isDemo = true;
    followUser = true;
    panOffset = { dLat: 0, dLng: 0 };
    clearInterval(demoTimer);
    demoTimer = setInterval(() => {
      if (!isDemo) return;
      demoProgress += 0.000045 * demoSpeed;
      if (demoProgress >= 0.99) {
        demoProgress = 0.02;
        activeSection = null;
      }
      const pt = getDemoPoint(demoProgress);
      userPos = { lat: pt.lat, lng: pt.lng, speedKmh: demoSpeed, heading: pt.heading, hasFix: true };
      if (followUser) {
        mapCenter = { lat: pt.lat, lng: pt.lng };
        panOffset = { dLat: 0, dLng: 0 };
      }
      evaluateRadarPosition(pt.lat, pt.lng, demoSpeed, pt.heading);
    }, 180);

    const pt = getDemoPoint(demoProgress);
    userPos = { lat: pt.lat, lng: pt.lng, speedKmh: demoSpeed, heading: pt.heading, hasFix: true };
    mapCenter = { lat: pt.lat, lng: pt.lng };
    evaluateRadarPosition(pt.lat, pt.lng, demoSpeed, pt.heading);
    updateControlsUi();
  }

  function stopDemo() {
    isDemo = false;
    clearInterval(demoTimer);
    demoTimer = null;
    activeSection = null;
    updateControlsUi();
    evaluateRadarPosition(userPos.lat, userPos.lng, 0, userPos.heading);
  }

  function toggleDemo() {
    if (isDemo) stopDemo();
    else startDemo();
  }

  function setDemoSpeed(val) {
    demoSpeed = Math.max(30, Math.min(140, Number(val) || 70));
    const el = document.getElementById('radarDemoSpeedVal');
    if (el) el.textContent = demoSpeed + (isEn() ? ' km/h' : ' კმ/სთ');
    if (isDemo) {
      userPos.speedKmh = demoSpeed;
      evaluateRadarPosition(userPos.lat, userPos.lng, demoSpeed, userPos.heading);
    }
  }

  function jumpDemo(mode) {
    unlockAudio();
    if (!isDemo) startDemo();
    if (mode === 'fixed') {
      demoProgress = 0.175;
      demoSpeed = 76;
      zoomIdx = 0;
      const cFixed = camerasList.find(c => c.id === 'cam_tb_gelovani_1') || camerasList.find(c => c.type === 'fixed');
      if (cFixed) selectCameraPoi(cFixed);
    } else {
      demoProgress = 0.83;
      demoSpeed = 118;
      zoomIdx = 2;
      const ptSec = getDemoPoint(demoProgress);
      activeSection = {
        id: 'sec_e60_mtskheta',
        entryTimeMs: Date.now() - 36000,
        lastTickMs: Date.now(),
        lastLat: ptSec.lat,
        lastLng: ptSec.lng,
        traveledKm: (118 * 36) / 3600,
        lastFrac: 0.22,
        dir: 1
      };
      const cSec = camerasList.find(c => c.id === 'sec_e60_mtskheta') || camerasList.find(c => c.type === 'section');
      if (cSec) selectCameraPoi(cSec);
    }
    renderSelectedPoiCard();
    const sl = document.getElementById('radarDemoSlider');
    if (sl) sl.value = demoSpeed;
    const vl = document.getElementById('radarDemoSpeedVal');
    if (vl) vl.textContent = demoSpeed + (isEn() ? ' km/h' : ' კმ/სთ');
    const pt = getDemoPoint(demoProgress);
    userPos = { lat: pt.lat, lng: pt.lng, speedKmh: demoSpeed, heading: pt.heading, hasFix: true };
    mapCenter = { lat: pt.lat, lng: pt.lng };
    panOffset = { dLat: 0, dLng: 0 };
    followUser = true;
    evaluateRadarPosition(pt.lat, pt.lng, demoSpeed, pt.heading);
    drawRadarCanvas();
  }

  /* ==================== LAYER, ZOOM, AUDIO & POI SELECTION ==================== */
  function setLayer(layer) {
    if (!['cameras', 'fuel', 'ev'].includes(layer)) return;
    activeLayer = layer;
    updateLayerCounts();
    if (layer === 'cameras' && camerasList.length > 0) {
      const closest = findClosestInList(camerasList);
      if (closest) selectCameraPoi(closest);
    } else if (layer === 'fuel' && fuelList.length > 0) {
      const closest = findClosestInList(fuelList);
      if (closest) selectStationPoi(closest, 'fuel');
    } else if (layer === 'ev' && evList.length > 0) {
      const closest = findClosestInList(evList);
      if (closest) selectStationPoi(closest, 'ev');
    }
    renderSelectedPoiCard();
    drawRadarCanvas();
  }

  function findClosestInList(arr) {
    const refLat = mapCenter.lat + panOffset.dLat;
    const refLng = mapCenter.lng + panOffset.dLng;
    let best = null, bestD = Infinity;
    for (let i = 0; i < arr.length; i++) {
      const d = haversineKm(refLat, refLng, Number(arr[i].lat), Number(arr[i].lng));
      if (d < bestD) { bestD = d; best = arr[i]; }
    }
    return best;
  }

  function selectCameraPoi(c) {
    selectedPoi = { id: c.id, kind: c.type === 'section' ? 'section' : 'camera', lat: Number(c.lat), lng: Number(c.lng), raw: c };
  }

  function selectStationPoi(s, kind) {
    selectedPoi = { id: s.id, kind: kind, lat: Number(s.lat), lng: Number(s.lng), raw: s };
  }

  function zoomIn() {
    zoomIdx = Math.max(0, zoomIdx - 1);
    drawRadarCanvas();
  }

  function zoomOut() {
    zoomIdx = Math.min(ZOOM_LEVELS_KM.length - 1, zoomIdx + 1);
    drawRadarCanvas();
  }

  function recenterMap() {
    followUser = true;
    panOffset = { dLat: 0, dLng: 0 };
    if (userPos.hasFix) {
      mapCenter = { lat: userPos.lat, lng: userPos.lng };
    } else if (window.GP_PRICES && typeof window.GP_PRICES.getForegroundPositionOnce === 'function') {
      window.GP_PRICES.getForegroundPositionOnce().then(pos => {
        if (pos) {
          userPos.lat = pos.lat;
          userPos.lng = pos.lng;
          userPos.hasFix = true;
          mapCenter = { lat: pos.lat, lng: pos.lng };
          evaluateRadarPosition(pos.lat, pos.lng, 0, userPos.heading);
          drawRadarCanvas();
        }
      }).catch(() => {});
    }
    drawRadarCanvas();
  }

  function toggleAudio() {
    unlockAudio();
    const app = window.GP_APP;
    if (app && app.state) {
      app.state.radar = app.state.radar || { audioEnabled: true, alertDistanceM: 500 };
      app.state.radar.audioEnabled = !app.state.radar.audioEnabled;
      app.persist();
      if (app.state.radar.audioEnabled) playRadarChime(false);
      updateControlsUi();
      if (typeof app.renderGarageTab === 'function') app.renderGarageTab();
      window.GP_UTILS.showToast(app.state.radar.audioEnabled
        ? (isEn() ? 'Radar audio alerts enabled' : 'რადარის ხმოვანი სიგნალი ჩართულია')
        : (isEn() ? 'Radar audio muted' : 'რადარის ხმა გამორთულია'));
    }
  }

  /* ==================== HIGH-DPI DARK COCKPIT CANVAS ==================== */
  function projectLatLng(lat, lng, cLat, cLng, halfKm, w, h) {
    const cosLat = Math.cos(cLat * Math.PI / 180);
    const dyKm = (lat - cLat) * 111.32;
    const dxKm = (lng - cLng) * 111.32 * cosLat;
    const scale = Math.min(w, h) / (2 * halfKm);
    return {
      x: w * 0.5 + dxKm * scale,
      y: h * 0.5 - dyKm * scale
    };
  }

  function drawRadarCanvas() {
    const canvas = document.getElementById('radarMapCanvas');
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 40) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(rect.width);
    const h = Math.round(rect.height);
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }

    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.scale(dpr, dpr);

    const cLat = mapCenter.lat + panOffset.dLat;
    const cLng = mapCenter.lng + panOffset.dLng;
    const halfKm = ZOOM_LEVELS_KM[zoomIdx];

    // Deep Dark Cockpit Obsidian Background
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0a121f');
    bg.addColorStop(1, '#070b13');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle Coordinate Vector Grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.065)';
    ctx.lineWidth = 1;
    const gridStep = 38;
    for (let gx = (w / 2) % gridStep; gx < w; gx += gridStep) {
      ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke();
    }
    for (let gy = (h / 2) % gridStep; gy < h; gy += gridStep) {
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
    }

    // Concentric Radar Range Rings around Center
    const cx = w * 0.5, cy = h * 0.5;
    const baseR = Math.min(w, h) * 0.18;
    [1, 2, 3].forEach(mult => {
      ctx.beginPath();
      ctx.arc(cx, cy, baseR * mult, 0, Math.PI * 2);
      ctx.strokeStyle = mult === 1 ? 'rgba(16, 229, 137, 0.16)' : 'rgba(56, 189, 248, 0.09)';
      ctx.lineWidth = 1;
      ctx.stroke();
    });

    // Draw Demo Route Corridor subtly when Demo is active
    if (isDemo) {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.30)';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      DEMO_ROUTE.forEach((p, idx) => {
        const pt = projectLatLng(p.lat, p.lng, cLat, cLng, halfKm, w, h);
        if (idx === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    }

    // Draw Section Control Purple Corridors (full multi-segment polyline support)
    camerasList.forEach(c => {
      if (c.type !== 'section' || typeof c.endLat !== 'number' || typeof c.endLng !== 'number') return;
      const rawPts = getSectionPolyline(c);
      const projPts = rawPts.map(p => projectLatLng(p[0], p[1], cLat, cLng, halfKm, w, h));
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      projPts.forEach(p => {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      });
      if (maxX < -40 || minX > w + 40 || maxY < -40 || minY > h + 40) return;

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.30)';
      ctx.lineWidth = 11;
      ctx.beginPath();
      projPts.forEach((p, idx) => { if (idx === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
      ctx.stroke();

      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      projPts.forEach((p, idx) => { if (idx === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    });

    // Draw Interactive POIs & collect hitboxes
    screenPins = [];
    const pulse = (Math.sin(performance.now() / 300) + 1) / 2;

    // Fuel or EV Layer Pins (behind cameras)
    if (activeLayer === 'fuel' && fuelList.length > 0) {
      let drawn = 0;
      for (let i = 0; i < fuelList.length && drawn < 90; i++) {
        const s = fuelList[i];
        const pt = projectLatLng(Number(s.lat), Number(s.lng), cLat, cLng, halfKm, w, h);
        if (pt.x < -16 || pt.x > w + 16 || pt.y < -16 || pt.y > h + 16) continue;
        drawn++;
        const isSel = selectedPoi && selectedPoi.id === s.id;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, isSel ? 11 : 7.5, 0, Math.PI * 2);
        ctx.fillStyle = s.self ? '#10e589' : '#f59e0b';
        ctx.fill();
        ctx.lineWidth = isSel ? 2.5 : 1.5;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        screenPins.push({ x: pt.x, y: pt.y, r: 16, raw: s, kind: 'fuel' });
      }
    } else if (activeLayer === 'ev' && evList.length > 0) {
      for (let i = 0; i < evList.length; i++) {
        const s = evList[i];
        const pt = projectLatLng(Number(s.lat), Number(s.lng), cLat, cLng, halfKm, w, h);
        if (pt.x < -16 || pt.x > w + 16 || pt.y < -16 || pt.y > h + 16) continue;
        const isSel = selectedPoi && selectedPoi.id === s.id;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, isSel ? 12 : 8.5, 0, Math.PI * 2);
        ctx.fillStyle = '#10e589';
        ctx.fill();
        ctx.lineWidth = isSel ? 2.5 : 1.5;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        // Crisp Canvas vector lightning bolt (no system emoji)
        ctx.fillStyle = '#05130d';
        ctx.beginPath();
        ctx.moveTo(pt.x + 1.0, pt.y - 4.8);
        ctx.lineTo(pt.x - 3.3, pt.y + 0.5);
        ctx.lineTo(pt.x - 0.2, pt.y + 0.5);
        ctx.lineTo(pt.x - 1.1, pt.y + 4.8);
        ctx.lineTo(pt.x + 3.3, pt.y - 0.6);
        ctx.lineTo(pt.x + 0.2, pt.y - 0.6);
        ctx.closePath();
        ctx.fill();
        screenPins.push({ x: pt.x, y: pt.y, r: 17, raw: s, kind: 'ev' });
      }
    }

    // Always draw Speed Cameras & Section Gates crisply on top
    camerasList.forEach(c => {
      const isSec = c.type === 'section';
      let lat = c.lat, lng = c.lng;
      if (isSec && typeof c.endLat === 'number' && typeof c.endLng === 'number') {
        const poly = getSectionPolyline(c);
        const midIdx = Math.floor(poly.length / 2);
        lat = poly[midIdx][0];
        lng = poly[midIdx][1];
      }
      const pt = projectLatLng(lat, lng, cLat, cLng, halfKm, w, h);
      if (pt.x < -20 || pt.x > w + 20 || pt.y < -20 || pt.y > h + 20) return;

      const isSel = selectedPoi && selectedPoi.id === c.id;
      const alpha = activeLayer === 'cameras' ? 1 : 0.65;
      ctx.save();
      ctx.globalAlpha = alpha;

      if (isSec) {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 14 + pulse * 5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(168, 85, 247, 0.22)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, isSel ? 13.5 : 11.5, 0, Math.PI * 2);
        ctx.fillStyle = '#2e1065';
        ctx.fill();
        ctx.lineWidth = isSel ? 3 : 2;
        ctx.strokeStyle = '#c084fc';
        ctx.stroke();
        ctx.fillStyle = '#f5f3ff';
        ctx.font = '900 9px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(c.limit), pt.x, pt.y + 0.5);
      } else {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 13 + pulse * 5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 71, 87, 0.18)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, isSel ? 13 : 10.5, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.lineWidth = isSel ? 3.5 : 2.8;
        ctx.strokeStyle = '#e11d48';
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.font = '900 9.5px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(c.limit), pt.x, pt.y + 0.5);
      }
      ctx.restore();
      screenPins.push({ x: pt.x, y: pt.y, r: 18, raw: c, kind: 'camera' });
    });

    // Draw User Vehicle Puck + Directional Radar Sweep Cone
    const uPt = projectLatLng(userPos.lat, userPos.lng, cLat, cLng, halfKm, w, h);
    if (uPt.x >= -24 && uPt.x <= w + 24 && uPt.y >= -24 && uPt.y <= h + 24) {
      const rad = (userPos.heading - 90) * Math.PI / 180;
      ctx.save();
      ctx.translate(uPt.x, uPt.y);
      ctx.rotate(rad);

      const coneGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, 48);
      coneGrad.addColorStop(0, (activeAlert && activeAlert.over) ? 'rgba(255, 71, 87, 0.42)' : 'rgba(16, 229, 137, 0.36)');
      coneGrad.addColorStop(1, 'rgba(16, 229, 137, 0.0)');
      ctx.fillStyle = coneGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 48, -0.58, 0.58);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, 0, 11.5, 0, Math.PI * 2);
      ctx.fillStyle = '#09111d';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = isLive || isDemo ? '#10e589' : '#38bdf8';
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(6.5, 0);
      ctx.lineTo(-4.5, -4.5);
      ctx.lineTo(-2.2, 0);
      ctx.lineTo(-4.5, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Range Scale Label (bottom-left of canvas)
    ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
    ctx.font = '700 10px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('R ≈ ' + halfKm.toFixed(halfKm < 10 ? 1 : 0) + (isEn() ? ' km' : ' კმ'), 12, h - 12);

    ctx.restore();
  }

  function bindCanvasInteractions() {
    const canvas = document.getElementById('radarMapCanvas');
    if (!canvas || canvas.dataset.bound) return;
    canvas.dataset.bound = '1';

    function handleTap(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      let hit = null, bestD = 26;
      for (let i = screenPins.length - 1; i >= 0; i--) {
        const p = screenPins[i];
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < bestD) { bestD = d; hit = p; }
      }
      if (hit) {
        if (hit.kind === 'camera') selectCameraPoi(hit.raw);
        else selectStationPoi(hit.raw, hit.kind);
        renderSelectedPoiCard();
        drawRadarCanvas();
      }
    }

    let movedDist = 0;
    canvas.addEventListener('pointerdown', e => {
      dragging = true;
      movedDist = 0;
      dragStart = { x: e.clientX, y: e.clientY, dLat: panOffset.dLat, dLng: panOffset.dLng };
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    });

    canvas.addEventListener('pointermove', e => {
      if (!dragging || !dragStart) return;
      const dx = e.clientX - dragStart.x;
      const dy = e.clientY - dragStart.y;
      movedDist = Math.hypot(dx, dy);
      if (movedDist > 6) {
        followUser = false;
        const rect = canvas.getBoundingClientRect();
        const halfKm = ZOOM_LEVELS_KM[zoomIdx];
        const scale = Math.min(rect.width, rect.height) / (2 * halfKm);
        const cosLat = Math.cos(mapCenter.lat * Math.PI / 180);
        panOffset.dLat = dragStart.dLat + (dy / scale) / 111.32;
        panOffset.dLng = dragStart.dLng - (dx / scale) / (111.32 * cosLat);
        drawRadarCanvas();
      }
    });

    canvas.addEventListener('pointerup', e => {
      if (dragging && movedDist <= 8) {
        handleTap(e.clientX, e.clientY);
      }
      dragging = false;
      dragStart = null;
    });
  }

  /* ==================== DOM RENDERING ==================== */
  function updateRadarHudDom() {
    const hud = document.getElementById('radarHudCard');
    if (!hud || !activeAlert) return;
    hud.classList.remove('alert-warn', 'alert-danger', 'alert-section');
    if (activeAlert.kind === 'section') {
      hud.classList.add(activeAlert.over ? 'alert-danger' : 'alert-section');
    } else if (activeAlert.kind === 'fixed') {
      hud.classList.add(activeAlert.over ? 'alert-danger' : 'alert-warn');
    }
    const tEl = document.getElementById('radarHudTitle');
    const sEl = document.getElementById('radarHudSub');
    const spdEl = document.getElementById('radarHudSpeed');
    const limEl = document.getElementById('radarHudLimit');
    const barEl = document.getElementById('radarHudBar');
    if (tEl) tEl.textContent = activeAlert.title;
    if (sEl) sEl.textContent = activeAlert.sub;
    if (spdEl) spdEl.textContent = String(activeAlert.speed);
    if (limEl) limEl.textContent = String(activeAlert.limit);
    if (barEl) {
      barEl.style.width = activeAlert.pct + '%';
      barEl.style.background = activeAlert.over
        ? '#ff4757'
        : (activeAlert.kind === 'section' ? '#c084fc' : (activeAlert.kind === 'fixed' ? '#f59e0b' : 'var(--green)'));
    }
  }

  function updateLayerCounts() {
    const en = isEn();
    const bC = document.getElementById('radarLayerCameras');
    const bF = document.getElementById('radarLayerFuel');
    const bE = document.getElementById('radarLayerEv');
    if (bC) {
      bC.classList.toggle('active', activeLayer === 'cameras');
      bC.textContent = (en ? 'Cameras' : 'კამერები') + ' (' + camerasList.length + ')';
    }
    if (bF) {
      bF.classList.toggle('active', activeLayer === 'fuel');
      bF.textContent = (en ? 'Fuel' : 'საწვავი') + (fuelList.length ? (' (' + fuelList.length + ')') : '');
    }
    if (bE) {
      bE.classList.toggle('active', activeLayer === 'ev');
      bE.textContent = 'EV' + (evList.length ? (' (' + evList.length + ')') : '');
    }
  }

  function formatSelectedPoiForLang(poi, en) {
    const raw = poi.raw || {};
    if (poi.kind === 'camera' || poi.kind === 'section') {
      const isSec = poi.kind === 'section';
      const title = en ? (raw.roadEn || raw.roadKa || 'Speed Camera') : (raw.roadKa || raw.roadEn || 'სიჩქარის კამერა');
      const cityMap = { 'თბილისი': 'Tbilisi', 'მცხეთა': 'Mtskheta', 'გორი': 'Gori', 'ქუთაისი': 'Kutaisi', 'ბათუმი': 'Batumi', 'რუსთავი': 'Rustavi', 'ზუგდიდი': 'Zugdidi', 'თელავი': 'Telavi', 'ფოთი': 'Poti', 'ქობულეთი': 'Kobuleti', 'ხაშური': 'Khashuri', 'რიკოთი': 'Rikoti', 'კასპი': 'Kaspi', 'ქარელი': 'Kareli', 'ლანჩხუთი': 'Lanchkhuti', 'მარნეული': 'Marneuli' };
      const cityTxt = raw.city ? (en ? (cityMap[raw.city] || 'Georgia') : raw.city) : '';
      const sub = isSec
        ? ((en ? 'Section Control • ' : 'სექციური კონტროლი • ') + (raw.lengthKm ? (raw.lengthKm + (en ? ' km • ' : ' კმ • ')) : '') + raw.limit + (en ? ' km/h' : ' კმ/სთ'))
        : ((en ? 'Fixed Speed Camera • ' : 'ფიქსირებული კამერა • ') + raw.limit + (en ? ' km/h' : ' კმ/სთ') + (cityTxt ? (' • ' + cityTxt) : ''));
      const badge = isSec ? (en ? 'Section ' + raw.limit : 'სექციური ' + raw.limit) : (raw.limit + (en ? ' km/h' : ' კმ/სთ'));
      return { title, sub, badge };
    }
    const refLat = userPos.hasFix ? userPos.lat : mapCenter.lat;
    const refLng = userPos.hasFix ? userPos.lng : mapCenter.lng;
    const distKm = haversineKm(refLat, refLng, poi.lat, poi.lng);
    const distTxt = distKm < 1 ? (Math.round(distKm * 1000) + (en ? ' m' : ' მ')) : (distKm.toFixed(1) + (en ? ' km' : ' კმ'));
    let place = [raw.address, raw.city].filter(Boolean).join(', ');
    if (en && /[\u10A0-\u10FF]/.test(place)) {
      const resolved = (window.GP_DISTRICTS && typeof window.GP_DISTRICTS.resolvePlace === 'function')
        ? window.GP_DISTRICTS.resolvePlace(poi.lat, poi.lng) : null;
      place = (resolved && resolved.en) || 'Georgia';
    }
    if (!place) place = en ? 'Georgia' : 'საქართველო';
    const title = (en && raw.brand && /[\u10A0-\u10FF]/.test(String(raw.name || '')))
      ? String(raw.brand).toUpperCase()
      : (raw.name || (poi.kind === 'ev' ? 'EV Charging' : (raw.brand || 'Station')));
    const badge = poi.kind === 'ev'
      ? (raw.powerKw ? (Math.round(raw.powerKw) + ' kW') : 'EV')
      : (raw.self ? (en ? 'Self-Service' : 'თვითმომს.') : String(raw.brand || '').toUpperCase());
    return { title, sub: place + ' • ' + distTxt, badge };
  }

  function renderSelectedPoiCard() {
    const box = document.getElementById('radarSelectedPoiBox');
    if (!box) return;
    const U = window.GP_UTILS;
    const en = isEn();
    if (!selectedPoi) {
      box.innerHTML = `<div style="font-size:12px;color:var(--muted);text-align:center;padding:6px;">${en ? 'Tap any marker on the map to navigate' : 'დააჭირეთ ნებისმიერ წერტილს რუკაზე ნავიგაციისთვის'}</div>`;
      return;
    }
    const info = formatSelectedPoiForLang(selectedPoi, en);
    const navHtml = (window.GP_PRICES && typeof window.GP_PRICES.buildNavButtonsHtml === 'function')
      ? window.GP_PRICES.buildNavButtonsHtml(selectedPoi.lat, selectedPoi.lng)
      : '';
    box.innerHTML = `
      <div class="radar-poi-top">
        <div style="min-width:0;flex:1;">
          <div class="radar-poi-title">${U.esc(info.title)}</div>
          <div class="radar-poi-sub">${U.esc(info.sub)}</div>
        </div>
        <span class="badge badge-info tnum" style="flex-shrink:0;">${U.esc(info.badge || 'OSM')}</span>
      </div>
      ${navHtml}
    `;
  }

  function updateControlsUi() {
    const en = isEn();
    const IC = window.GP_ICONS;
    const liveBtn = document.getElementById('radarLiveBtn');
    const demoBtn = document.getElementById('radarDemoBtn');
    const soundBtn = document.getElementById('radarSoundBtn');
    const demoBar = document.getElementById('radarDemoControls');
    const prefs = getRadarPrefs();

    if (liveBtn) {
      liveBtn.classList.toggle('active', isLive);
      liveBtn.innerHTML = isLive
        ? (IC.stop(13) + ' <span>' + (en ? 'Stop Radar' : 'რადარის გაჩერება') + '</span>')
        : (IC.radar(14) + ' <span>' + (en ? 'Start Radar' : 'რადარის ჩართვა') + '</span>');
    }
    if (demoBtn) {
      demoBtn.classList.toggle('active', isDemo);
      demoBtn.textContent = isDemo ? (en ? 'Stop Demo' : 'დემოს გაჩერება') : (en ? 'Demo' : 'დემო');
    }
    if (soundBtn) {
      soundBtn.classList.toggle('active', prefs.audioEnabled);
      soundBtn.innerHTML = prefs.audioEnabled ? IC.volumeOn(15) : IC.volumeOff(15);
      soundBtn.title = prefs.audioEnabled ? (en ? 'Audio On' : 'ხმა ჩართულია') : (en ? 'Audio Muted' : 'ხმა გამორთულია');
    }
    if (demoBar) {
      demoBar.style.display = isDemo ? 'flex' : 'none';
    }
    const fab = document.getElementById('navTabRadar');
    if (fab) fab.classList.toggle('radar-live-pulse', isLive || isDemo);
  }

  function renderUi() {
    const container = document.getElementById('radarTabRoot');
    if (!container) return;
    const en = isEn();
    const IC = window.GP_ICONS;
    const prefs = getRadarPrefs();

    if (!container.dataset.mounted) {
      container.dataset.mounted = '1';
      container.innerHTML = `
        <div class="radar-cockpit-wrap">
          <!-- Live Radar HUD Banner -->
          <div class="radar-hud-card" id="radarHudCard">
            <div class="radar-hud-row">
              <div style="min-width:0;flex:1;">
                <div class="radar-hud-title" id="radarHudTitle"></div>
                <div class="radar-hud-sub" id="radarHudSub"></div>
              </div>
              <div class="radar-hud-metrics">
                <div style="text-align:right;">
                  <div class="radar-hud-speed tnum" id="radarHudSpeed">0</div>
                  <div class="radar-hud-unit" id="radarHudUnit">კმ/სთ</div>
                </div>
                <div class="radar-limit-sign tnum" id="radarHudLimit">60</div>
              </div>
            </div>
            <div class="radar-hud-track"><div class="radar-hud-bar" id="radarHudBar"></div></div>
          </div>

          <!-- Interactive Dark Cockpit Map Canvas -->
          <div class="radar-map-stage">
            <canvas id="radarMapCanvas"></canvas>
            <div class="radar-map-tools">
              <button type="button" class="radar-map-btn" onclick="window.GP_RADAR.zoomIn()" aria-label="Zoom in">+</button>
              <button type="button" class="radar-map-btn" onclick="window.GP_RADAR.zoomOut()" aria-label="Zoom out">−</button>
              <button type="button" class="radar-map-btn" onclick="window.GP_RADAR.recenterMap()" aria-label="Center">${IC.crosshair(15)}</button>
            </div>
          </div>

          <!-- Action Controls Bar -->
          <div class="radar-ctrl-bar">
            <button type="button" class="radar-live-btn" id="radarLiveBtn" onclick="window.GP_RADAR.toggleLiveRadar()"></button>
            <button type="button" class="btn btn-ghost btn-sm" id="radarDemoBtn" onclick="window.GP_RADAR.toggleDemo()"></button>
            <button type="button" class="radar-sound-btn" id="radarSoundBtn" onclick="window.GP_RADAR.toggleAudio()" aria-label="Sound"></button>
          </div>

          <!-- Optional Demo Speed Slider & Quick Camera Jumps -->
          <div class="radar-demo-bar" id="radarDemoControls" style="display:none;">
            <div class="row-between" style="width:100%;gap:6px;">
              <div class="row" style="gap:5px;">
                <button type="button" class="btn btn-ghost btn-sm" style="padding:4px 8px;font-size:11px;" onclick="window.GP_RADAR.jumpDemo('fixed')" id="radarJumpFixedBtn"></button>
                <button type="button" class="btn btn-ghost btn-sm" style="padding:4px 8px;font-size:11px;" onclick="window.GP_RADAR.jumpDemo('section')" id="radarJumpSectionBtn"></button>
              </div>
              <span class="tnum" id="radarDemoSpeedVal" style="font-size:11.5px;font-weight:800;color:var(--accent-text);">74 კმ/სთ</span>
            </div>
            <input type="range" class="fs-range" id="radarDemoSlider" min="35" max="135" value="74" oninput="window.GP_RADAR.setDemoSpeed(this.value)" />
          </div>

          <!-- Layer Switcher Pills -->
          <div class="radar-layer-pills">
            <button type="button" class="radar-layer-pill active" id="radarLayerCameras" onclick="window.GP_RADAR.setLayer('cameras')"></button>
            <button type="button" class="radar-layer-pill" id="radarLayerFuel" onclick="window.GP_RADAR.setLayer('fuel')"></button>
            <button type="button" class="radar-layer-pill" id="radarLayerEv" onclick="window.GP_RADAR.setLayer('ev')"></button>
          </div>

          <!-- Selected POI Card + 3-Navigator Launch Row -->
          <div class="card radar-poi-card" id="radarSelectedPoiBox"></div>

          <!-- Active Cockpit Screen-On Audio Notice -->
          <div class="radar-screen-note" id="radarScreenNote"></div>

          <!-- Transparency & Attribution Footer -->
          <div class="radar-disclaimer" id="radarDisclaimerTxt"></div>
        </div>
      `;
      bindCanvasInteractions();
    }

    const uEl = document.getElementById('radarHudUnit');
    if (uEl) uEl.textContent = en ? 'km/h' : 'კმ/სთ';
    const jf = document.getElementById('radarJumpFixedBtn');
    if (jf) jf.textContent = en ? 'Camera 60' : 'კამერა 60';
    const js = document.getElementById('radarJumpSectionBtn');
    if (js) js.textContent = en ? 'Section 110' : 'სექციური 110';
    const sn = document.getElementById('radarScreenNote');
    if (sn) {
      sn.innerHTML = `<span style="color:var(--accent-text);flex-shrink:0;margin-top:1px;">${IC.volumeOn(13)}</span><span>${en
        ? 'Live audio camera alerts work while the app remains open on screen in Cockpit mode.'
        : 'ცოცხალი ხმოვანი გაფრთხილებები მუშაობს მაშინ, როდესაც აპლიკაცია გახსნილია ეკრანზე (Cockpit რეჟიმი).'}</span>`;
    }
    const ds = document.getElementById('radarDisclaimerTxt');
    if (ds) {
      ds.textContent = en
        ? 'Offline Georgia safety camera database (© OpenStreetMap contributors) • For live traffic routing, launch Yandex Maps, Google Maps, or Waze above.'
        : 'საქართველოს უსაფრთხოების კამერების ოფლაინ ბაზა (© OpenStreetMap contributors) • ცოცხალი საცობის მარშრუტისთვის გახსენით Yandex Maps, Google Maps ან Waze.';
    }

    loadAllDatabases();
    updateLayerCounts();
    updateControlsUi();
    evaluateRadarPosition(userPos.lat, userPos.lng, isLive || isDemo ? userPos.speedKmh : 0, userPos.heading);
    renderSelectedPoiCard();
    drawRadarCanvas();
    startAnimLoop();
  }

  function stopAnimLoop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function startAnimLoop() {
    stopAnimLoop();
    const tab = document.getElementById('tab-radar');
    if (document.visibilityState === 'hidden' || !tab || !tab.classList.contains('active')) {
      return;
    }
    let lastDraw = 0;
    function frame(now) {
      const curTab = document.getElementById('tab-radar');
      if (document.visibilityState === 'hidden' || !curTab || !curTab.classList.contains('active')) {
        rafId = null;
        return;
      }
      if ((now - lastDraw) > 90) {
        lastDraw = now;
        drawRadarCanvas();
      }
      rafId = requestAnimationFrame(frame);
    }
    rafId = requestAnimationFrame(frame);
  }

  function onTabLeave() {
    stopAnimLoop();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      stopAnimLoop();
      releaseWakeLock();
    } else {
      if (isLive) requestWakeLock();
      const tab = document.getElementById('tab-radar');
      if (tab && tab.classList.contains('active')) startAnimLoop();
    }
  });

  return {
    renderUi,
    onTabLeave,
    stopAnimLoop,
    startAnimLoop,
    evaluateRadarPosition,
    projectOntoPolyline,
    getSectionPolyline,
    getActiveAlert: () => activeAlert,
    toggleLiveRadar,
    startLiveRadar,
    stopLiveRadar,
    requestForegroundPermission,
    onNativeLocationPermissionResult,
    toggleDemo,
    setDemoSpeed,
    jumpDemo,
    setLayer,
    zoomIn,
    zoomOut,
    recenterMap,
    toggleAudio,
    isLiveActive: () => isLive || isDemo,
    getCameraCount: () => camerasList.length
  };
})();
