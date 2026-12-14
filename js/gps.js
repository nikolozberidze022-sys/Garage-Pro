/* ==========================================================================
   Garage PRO — GPS Trip Tracker, Speed-Tiered Fuel Physics & Native Auto-Sync
   100% offline • A→B District Routing • 0-8 / 8-14.5 km/h Traffic Tiers
   300-Trip Monthly Auto-Archiving • Prominent Disclosure Split Permissions
   Strict formal KA/EN literary copy • Zero system emojis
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
  let calInputMode = 'l100';

  /* ==================== SPEED-TIERED TRAFFIC & ECU PHYSICS MODEL ==================== */
  const IDLE_MAX_KMH = 5.0;
  const HEAVY_TRAFFIC_MAX_KMH = 8.0;
  const TRAFFIC_MAX_KMH = 14.5; // 9 MPH equivalent
  const MPG_FACTOR = 235.214583;
  const COLD_START_GAP_MS = 7200000;
  const MAX_DETAILED_TRIPS = 300;

  function isEn() {
    return !!(window.GP_I18N && window.GP_I18N.isEn());
  }

  function parseTripEndedMs(tr) {
    if (!tr) return 0;
    if (tr.endedAt !== undefined && tr.endedAt !== null && !isNaN(Number(tr.endedAt)) && Number(tr.endedAt) > 0) {
      return Number(tr.endedAt);
    }
    if (tr.date && /^\d{4}-\d{2}-\d{2}$/.test(String(tr.date))) {
      const hhmm = (tr.time && /^\d{2}:\d{2}/.test(String(tr.time))) ? String(tr.time).slice(0, 5) : '12:00';
      const parsed = Date.parse(tr.date + 'T' + hhmm + ':00');
      if (!isNaN(parsed) && parsed > 0) return parsed;
    }
    return 0;
  }

  function detectColdStart(targetCar, startedAtMs) {
    const logs = (targetCar && Array.isArray(targetCar.tripLogs)) ? targetCar.tripLogs : [];
    if (logs.length === 0) return true;
    const prevEnded = parseTripEndedMs(logs[0]);
    if (!prevEnded || !startedAtMs) return true;
    return (startedAtMs - prevEnded) >= COLD_START_GAP_MS;
  }

  function parseEngineLiters(car) {
    if (!car || !car.engineVol) return 2.0;
    const m = String(car.engineVol).match(/(\d+(?:\.\d+)?)/);
    if (!m) return 2.0;
    const val = parseFloat(m[1]);
    if (isNaN(val) || val < 0.6 || val > 8.0) return 2.0;
    return val;
  }

  function resolveDistrictFields(startLat, startLng, endLat, endLng) {
    if (!window.GP_DISTRICTS || typeof window.GP_DISTRICTS.resolveRoute !== 'function') return {};
    const sLat = Number(startLat);
    const sLng = Number(startLng);
    const eLat = Number(endLat);
    const eLng = Number(endLng);
    if (isNaN(sLat) || isNaN(sLng) || isNaN(eLat) || isNaN(eLng)) return {};
    if (Math.abs(sLat) < 0.001 && Math.abs(sLng) < 0.001) return {};
    const res = window.GP_DISTRICTS.resolveRoute(sLat, sLng, eLat, eLng);
    if (!res) return {};
    return {
      fromDistrict: res.fromKa || '',
      toDistrict: res.toKa || '',
      fromDistrictEn: res.fromEn || '',
      toDistrictEn: res.toEn || ''
    };
  }

  function formatTripRouteLabel(tr) {
    if (!tr) return '';
    if (window.GP_DISTRICTS && typeof window.GP_DISTRICTS.formatRoute === 'function') {
      return window.GP_DISTRICTS.formatRoute(tr, isEn());
    }
    const from = isEn() ? (tr.fromDistrictEn || tr.fromDistrict || '') : (tr.fromDistrict || '');
    const to = isEn() ? (tr.toDistrictEn || tr.toDistrict || '') : (tr.toDistrict || '');
    if (!from && !to) return '';
    if (from && to && from !== to) return from + ' → ' + to;
    return from || to;
  }

  function formatTriggerBadge(tr) {
    const en = isEn();
    const raw = String((tr && tr.trigger) || '').trim();
    if (!raw) {
      return tr && tr.auto
        ? { text: 'AUTO', cls: 'badge-ok' }
        : { text: en ? 'Manual' : 'ხელით', cls: 'badge-info' };
    }
    if (/android[\s_]?auto|car mode|automotive/i.test(raw)) {
      return { text: 'Android Auto', cls: 'badge-ok' };
    }
    if (/^ხელით$|^manual$/i.test(raw)) {
      return { text: en ? 'Manual' : 'ხელით', cls: 'badge-info' };
    }
    const clean = raw.length > 16 ? (raw.slice(0, 15) + '…') : raw;
    return { text: 'BT • ' + clean, cls: 'badge-ok' };
  }

  function computeTripAnalytics(tr, car) {
    const app = window.GP_APP;
    const en = isEn();
    const eng = car && window.GP_DATA && window.GP_DATA.ENGINE_TYPES[car.engineType]
      ? window.GP_DATA.ENGINE_TYPES[car.engineType]
      : { short: 'ბენზინი', isEv: false, unitLabel: 'ლ/100კმ', normKm: [8, 10] };

    const km = Math.max(0, Number(tr.km !== undefined ? tr.km : (Number(tr.meters || 0) / 1000)));
    const activeMs = Number(tr.activeMs || 0);

    // Speed-tiered traffic buckets with backward compatibility for legacy trips lacking heavy/slow split
    const hasBucketSplit = (tr.heavyTrafficMs !== undefined || tr.slowTrafficMs !== undefined);
    let heavyTrafficMs = 0;
    let slowTrafficMs = 0;
    let trafficMs = 0;

    if (hasBucketSplit) {
      heavyTrafficMs = Math.min(activeMs || Infinity, Math.max(0, Number(tr.heavyTrafficMs || 0)));
      slowTrafficMs = Math.min(Math.max(0, (activeMs || Infinity) - heavyTrafficMs), Math.max(0, Number(tr.slowTrafficMs || 0)));
      trafficMs = Math.min(activeMs || Infinity, heavyTrafficMs + slowTrafficMs);
    } else {
      trafficMs = Math.min(activeMs || Infinity, Math.max(0, Number(tr.trafficMs || 0)));
      heavyTrafficMs = trafficMs;
      slowTrafficMs = 0;
    }

    const idleMs = Math.min(heavyTrafficMs || trafficMs || Infinity, Math.max(0, Number(tr.idleMs !== undefined ? tr.idleMs : Math.round(heavyTrafficMs * 0.72))));
    const durMin = activeMs > 0
      ? Math.max(1, Math.round(activeMs / 60000))
      : Math.max(1, Number(tr.durMin || 1));
    const durHours = activeMs > 0 ? (activeMs / 3600000) : (durMin / 60);

    const hasTelemetry = activeMs > 0 || tr.trafficPct !== undefined || tr.maxSpeedKmh !== undefined;
    const heavyPct = activeMs > 0 ? Math.min(100, Math.max(0, Math.round((heavyTrafficMs / activeMs) * 100))) : null;
    const slowPct = activeMs > 0 ? Math.min(100 - (heavyPct || 0), Math.max(0, Math.round((slowTrafficMs / activeMs) * 100))) : null;
    const trafficPct = activeMs > 0
      ? Math.min(100, Math.max(0, (heavyPct || 0) + (slowPct || 0)))
      : (typeof tr.trafficPct === 'number' ? tr.trafficPct : null);
    const heavyMin = activeMs > 0 ? Math.round(heavyTrafficMs / 60000) : (trafficPct !== null && !hasBucketSplit ? Math.round((durMin * trafficPct) / 100) : 0);
    const slowMin = activeMs > 0 ? Math.round(slowTrafficMs / 60000) : 0;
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

    // Driving Style Score (0-100) & smooth styleFactor curve
    const kmNorm = Math.max(1, km);
    const eventsPer10Km = ((hardAccel * 1.15) + (hardBrake * 1.0)) / kmNorm * 10;
    const speedPenalty = maxSpeed > 130 ? Math.min(18, Math.round((maxSpeed - 130) * 0.5)) : 0;
    const score = Math.max(15, Math.min(100, Math.round(100 - (eventsPer10Km * 9) - speedPenalty)));

    let styleLabel = en ? 'Economical' : 'ეკონომიური';
    let styleBadge = 'badge-ok';
    if (score >= 85) {
      styleLabel = en ? 'Economical' : 'ეკონომიური';
      styleBadge = 'badge-ok';
    } else if (score >= 65) {
      styleLabel = en ? 'Balanced' : 'დაბალანსებული';
      styleBadge = 'badge-info';
    } else if (score >= 45) {
      styleLabel = en ? 'Dynamic' : 'დინამიკური';
      styleBadge = 'badge-warn';
    } else {
      styleLabel = en ? 'Intensive' : 'ინტენსიური';
      styleBadge = 'badge-red';
    }
    const styleFactor = Number((0.94 + ((100 - score) / 85) * 0.16).toFixed(3));

    const vProf = (window.GP_DATA && typeof window.GP_DATA.getVehicleFuelProfile === 'function' && car)
      ? window.GP_DATA.getVehicleFuelProfile(car)
      : { baseCons: Number(((eng.normKm[0] + eng.normKm[1]) / 2).toFixed(1)), massFactor: 1.0, aeroFactor: 1.0 };
    const massFactor = Number(vProf.massFactor || 1.0);
    const aeroFactor = Number(vProf.aeroFactor || 1.0);

    const baseCons = (app && typeof app.getPhysicsBaseConsumption === 'function' && car)
      ? app.getPhysicsBaseConsumption(car).value
      : ((app && typeof app.getEffectiveBaseConsumption === 'function' && car)
          ? app.getEffectiveBaseConsumption(car).value
          : vProf.baseCons);

    const tFrac = (trafficPct !== null ? trafficPct : 20) / 100;
    const heavyFrac = activeMs > 0 ? (heavyTrafficMs / activeMs) : tFrac;
    const slowFrac = activeMs > 0 ? (slowTrafficMs / activeMs) : 0;

    const isEv = !!eng.isEv;
    const isHybrid = !!(car && (car.engineType === 'hybrid' || car.engineType === 'phev'));
    const isDiesel = !!(car && car.engineType === 'diesel');
    const isLpg = !!(car && car.engineType === 'lpg');
    const isTurbo = !!(car && /turbo|ტურბო|\d\.\d\s*t\b/i.test(
      String(car.engineVol || '') + ' ' + String(car.model || '') + ' ' + String(car.engineType || '')
    ));
    const engineL = parseEngineLiters(car);

    const idleHours = activeMs > 0 ? (idleMs / 3600000) : (durHours * heavyFrac * 0.72);
    const crawlHours = activeMs > 0 ? Math.max(0, (heavyTrafficMs - idleMs) / 3600000) : (durHours * heavyFrac * 0.28);
    const slowHours = activeMs > 0 ? (slowTrafficMs / 3600000) : (durHours * slowFrac);
    const movingHours = Math.max(0.002, durHours - idleHours);
    const movingSpeed = Math.min(Math.max(maxSpeed || 0, avgSpeedExact, 12), km / movingHours);

    let hardAccelL = hardAccel * (0.016 * (0.75 + engineL * 0.16));
    if (isTurbo) hardAccelL *= 1.08;

    const isColdStart = tr.coldStart === true;
    const coldStartL = (isColdStart && !isEv)
      ? ((Math.min(km, 3.0) / 100) * baseCons * (isHybrid ? 0.16 : (isDiesel ? 0.20 : 0.24)))
      : 0;

    const altGainM = Math.max(0, Math.round(Number(tr.altGainM || 0)));
    const altLossM = Math.max(0, Math.round(Number(tr.altLossM || 0)));

    let flatEstQty = (km / 100) * baseCons;
    let trafficOverheadQty = 0;

    if (km >= 0.15) {
      if (isEv) {
        const hvacKwh = idleHours * 0.85 + crawlHours * 0.45 + slowHours * 0.18;
        let spdM = 1.0;
        if (movingSpeed > 100) spdM = 1 + Math.min(0.36, (movingSpeed - 100) * 0.0075 * aeroFactor);
        else if (movingSpeed >= 40 && movingSpeed <= 80) spdM = 0.91;
        else if (movingSpeed >= 14.5 && movingSpeed < 40) spdM = 0.95;
        const driveKwh = (km / 100) * (baseCons * 0.93 * spdM * styleFactor);
        flatEstQty = Math.max(0.05, hvacKwh + driveKwh);
        trafficOverheadQty = hvacKwh;
      } else if (isHybrid) {
        const idleL = idleHours * 0.22;
        const crawlL = crawlHours * 0.26;
        const slowL = slowHours * 0.08;
        let spdM = 1.0;
        if (movingSpeed < 14.5) spdM = 1 + Math.min(0.16, (14.5 - movingSpeed) * 0.012);
        else if (movingSpeed >= 40 && movingSpeed <= 85) spdM = 0.90;
        else if (movingSpeed > 105) spdM = 1 + Math.min(0.32, (movingSpeed - 105) * 0.0065 * aeroFactor);
        const driveL = (km / 100) * (baseCons * 0.91 * spdM * styleFactor) + (hardAccelL * 0.7 * massFactor);
        flatEstQty = Math.max(0.02, idleL + crawlL + slowL + driveL + coldStartL);
        trafficOverheadQty = idleL + crawlL + slowL;
      } else {
        const baseIdleLph = Math.min(1.40, Math.max(0.55, 0.36 + (engineL * 0.20)));
        let idleLph = isDiesel ? (baseIdleLph * 0.72) : baseIdleLph;
        if (isLpg) idleLph *= 1.18;

        // Tiered traffic fuel penalties:
        // 0-5 km/h standstill idle + 5-8 km/h 1st-gear heavy crawl + 8-14.5 km/h moderate urban slowdown
        const idleL = idleHours * idleLph;
        const crawlL = crawlHours * (idleLph * 0.35) * massFactor;
        const slowUrbanL = slowHours * (idleLph * 0.08) * massFactor;

        const movingBaseRate = baseCons * 0.76;
        let speedMult = 1.0;
        if (movingSpeed > 0 && movingSpeed < 14.5) {
          speedMult = 1.08 + Math.min(0.18, (14.5 - movingSpeed) / 55);
        } else if (movingSpeed >= 14.5 && movingSpeed < 40) {
          // Smooth transition from urban slowdown (1.08) to normal urban (1.00)
          speedMult = 1.00 + ((40 - movingSpeed) / 25.5) * 0.08;
        } else if (movingSpeed >= 40 && movingSpeed < 58) {
          // Transition into optimal cruising band (1.00 -> 0.86)
          speedMult = 1.00 - ((movingSpeed - 40) / 18) * 0.14;
        } else if (movingSpeed >= 58 && movingSpeed <= 95) {
          speedMult = 0.86;
        } else if (movingSpeed > 95 && movingSpeed <= 105) {
          speedMult = 0.86 + ((movingSpeed - 95) / 10) * 0.14;
        } else if (movingSpeed > 105) {
          speedMult = 1 + Math.min(0.36, (movingSpeed - 105) * 0.0065 * aeroFactor);
        }
        if (isTurbo && movingSpeed > 115) {
          speedMult += Math.min(0.08, (movingSpeed - 115) * 0.0025);
        }

        const effStops = stopCount > 0 ? stopCount : Math.round((heavyFrac * 1.45 + slowFrac * 0.55) * km);
        const stopStartL = effStops * (0.008 * (0.75 + engineL * 0.15) * massFactor);

        const driveL = (km / 100) * (movingBaseRate * speedMult * styleFactor) + stopStartL + (hardAccelL * massFactor);
        flatEstQty = Math.max(0.02, idleL + crawlL + slowUrbanL + driveL + coldStartL);
        trafficOverheadQty = idleL + crawlL + slowUrbanL + stopStartL;
      }
    }

    // Filtered GPS elevation delta applied before calibration & clamping
    let elevDelta = 0;
    if (km >= 0.15 && (altGainM > 0 || altLossM > 0)) {
      if (isEv) {
        elevDelta = ((altGainM / 100) * 0.38 - (altLossM / 100) * 0.22) * massFactor;
      } else if (isHybrid) {
        elevDelta = ((altGainM / 100) * 0.045 - (altLossM / 100) * 0.030) * massFactor;
      } else {
        elevDelta = ((altGainM / 100) * (0.045 + engineL * 0.012) - (altLossM / 100) * 0.025) * massFactor;
      }
    }

    let rawEstQty = (km >= 0.15) ? Math.max(flatEstQty * 0.60, flatEstQty + elevDelta) : flatEstQty;
    let rawEstRate = baseCons;
    if (km >= 0.15) {
      const rUnclamped = (rawEstQty / km) * 100;
      if (isEv) rawEstRate = Math.min(45, Math.max(8, rUnclamped));
      else if (isHybrid) rawEstRate = Math.min(20, Math.max(2.5, rUnclamped));
      else rawEstRate = Math.min(35, Math.max(2.5, rUnclamped));
      rawEstQty = (km / 100) * rawEstRate;
    }

    const calCount = Math.max(0, Math.round(Number((car && car.fuelCalibrationCount) || 0)));
    const calVal = (car && car.fuelCalibration !== undefined && car.fuelCalibration !== null && !isNaN(Number(car.fuelCalibration)) && Number(car.fuelCalibration) > 0)
      ? Number(car.fuelCalibration)
      : 1.0;
    const calFactor = Math.min(1.35, Math.max(0.75, calVal));

    let estQty = rawEstQty * calFactor;
    let estRate = baseCons * calFactor;
    if (km >= 0.15) {
      const cUnclamped = (estQty / km) * 100;
      if (isEv) estRate = Math.min(45, Math.max(8, cUnclamped));
      else if (isHybrid) estRate = Math.min(20, Math.max(2.5, cUnclamped));
      else estRate = Math.min(35, Math.max(2.5, cUnclamped));
      estQty = (km / 100) * estRate;
    }

    rawEstRate = Number(rawEstRate.toFixed(1));
    rawEstQty = Number(rawEstQty.toFixed(2));
    estRate = Number(estRate.toFixed(1));
    estQty = Number(estQty.toFixed(2));
    const unitPrice = (window.GP_PRICES && typeof window.GP_PRICES.getReferenceUnitPrice === 'function')
      ? window.GP_PRICES.getReferenceUnitPrice(car)
      : (eng.isEv ? 0.65 : 4.05);
    const estGel = Number((estQty * unitPrice).toFixed(2));
    const trafficQty = Math.min(estQty * 0.72, trafficOverheadQty * calFactor);
    const trafficGel = Number((trafficQty * unitPrice).toFixed(2));
    const dashRateL100 = (typeof tr.dashRateL100 === 'number' && !isNaN(tr.dashRateL100) && tr.dashRateL100 > 0)
      ? Number(tr.dashRateL100.toFixed(1))
      : null;

    return {
      hasTelemetry,
      hasBucketSplit,
      km,
      durMin,
      trafficPct,
      trafficMin,
      heavyPct,
      slowPct,
      heavyMin,
      slowMin,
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
      isColdStart,
      altGainM,
      altLossM,
      rawEstRate,
      rawEstQty,
      calFactor,
      calCount,
      dashRateL100,
      estRate,
      estQty,
      estGel,
      trafficGel,
      isEv,
      qtyUnit: isEv ? (en ? 'kWh' : 'კვტ') : (en ? 'L' : 'ლ'),
      rateUnit: isEv ? (en ? 'kWh/100' : 'კვტ/100') : (en ? 'L/100' : 'ლ/100')
    };
  }

  /* ==================== 300-TRIP MONTHLY AUTO-ARCHIVING ==================== */
  function archiveOverflowTrips(targetCar) {
    if (!targetCar || !Array.isArray(targetCar.tripLogs)) return;
    if (targetCar.tripLogs.length <= MAX_DETAILED_TRIPS) return;

    targetCar.monthlyTripArchive = targetCar.monthlyTripArchive || {};
    const overflow = targetCar.tripLogs.slice(MAX_DETAILED_TRIPS);
    targetCar.tripLogs = targetCar.tripLogs.slice(0, MAX_DETAILED_TRIPS);

    overflow.forEach(tr => {
      const ym = (tr.date && /^\d{4}-\d{2}/.test(String(tr.date))) ? String(tr.date).slice(0, 7) : 'legacy';
      const an = computeTripAnalytics(tr, targetCar);
      const cur = targetCar.monthlyTripArchive[ym] || {
        count: 0, km: 0, mi: 0, durMin: 0, trafficMin: 0, heavyMin: 0, slowMin: 0, estGel: 0, trafficGel: 0
      };
      cur.count += 1;
      cur.km = Number((cur.km + Number(tr.km || 0)).toFixed(2));
      cur.mi = Number((cur.mi + Number(tr.mi || 0)).toFixed(2));
      cur.durMin += Number(an.durMin || 0);
      cur.trafficMin += Number(an.trafficMin || 0);
      cur.heavyMin += Number(an.heavyMin || 0);
      cur.slowMin += Number(an.slowMin || 0);
      cur.estGel = Number((cur.estGel + Number(an.estGel || 0)).toFixed(2));
      cur.trafficGel = Number((cur.trafficGel + Number(an.trafficGel || 0)).toFixed(2));
      targetCar.monthlyTripArchive[ym] = cur;
    });
  }

  function computeMonthlySummary(car) {
    const now = new Date();
    const thisYm = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
    const summary = {
      ym: thisYm,
      count: 0,
      km: 0,
      mi: 0,
      durMin: 0,
      trafficMin: 0,
      heavyMin: 0,
      slowMin: 0,
      estGel: 0,
      trafficGel: 0
    };
    if (!car) return summary;

    (car.tripLogs || []).forEach(tr => {
      if (!tr || !tr.date || !String(tr.date).startsWith(thisYm)) return;
      const an = computeTripAnalytics(tr, car);
      summary.count += 1;
      summary.km += Number(tr.km || 0);
      summary.mi += Number(tr.mi || 0);
      summary.durMin += Number(an.durMin || 0);
      summary.trafficMin += Number(an.trafficMin || 0);
      summary.heavyMin += Number(an.heavyMin || 0);
      summary.slowMin += Number(an.slowMin || 0);
      summary.estGel += Number(an.estGel || 0);
      summary.trafficGel += Number(an.trafficGel || 0);
    });

    const arch = car.monthlyTripArchive && car.monthlyTripArchive[thisYm];
    if (arch) {
      summary.count += Number(arch.count || 0);
      summary.km += Number(arch.km || 0);
      summary.mi += Number(arch.mi || 0);
      summary.durMin += Number(arch.durMin || 0);
      summary.trafficMin += Number(arch.trafficMin || 0);
      summary.heavyMin += Number(arch.heavyMin || 0);
      summary.slowMin += Number(arch.slowMin || 0);
      summary.estGel += Number(arch.estGel || 0);
      summary.trafficGel += Number(arch.trafficGel || 0);
    }

    summary.km = Number(summary.km.toFixed(1));
    summary.mi = Number(summary.mi.toFixed(1));
    summary.estGel = Number(summary.estGel.toFixed(1));
    summary.trafficGel = Number(summary.trafficGel.toFixed(1));
    return summary;
  }

  function formatMinutesHuman(totalMin) {
    const m = Math.max(0, Math.round(Number(totalMin || 0)));
    const en = isEn();
    if (m < 60) return m + (en ? ' min' : ' წთ');
    const hrs = Math.floor(m / 60);
    const rem = m % 60;
    return hrs + (en ? 'h ' : ' სთ ') + (rem > 0 ? (rem + (en ? 'm' : ' წთ')) : '');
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
  function isAndroidAutoTriggerEnabled(autoCfg) {
    if (!autoCfg) return false;
    // Default false everywhere unless explicitly enabled in Advanced settings
    return autoCfg.androidAuto === true && autoCfg.androidAutoExplicit === true;
  }

  function pushNativeAutoConfig() {
    if (!hasNativeBridge()) return;
    const app = window.GP_APP;
    if (!app || !app.state) return;
    const autoCfg = app.state.autoGps || { enabled: false, androidAuto: false };
    const bindings = (app.state.vehicles || []).map(v => ({
      vehicleId: v.id,
      carName: (v.brand + ' ' + v.model).trim(),
      unit: v.unit || 'km',
      btAddress: v.btAddress || '',
      btName: v.btName || ''
    }));
    const payload = {
      enabled: !!autoCfg.enabled,
      androidAutoTrigger: isAndroidAutoTriggerEnabled(autoCfg),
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

  /* ==================== STRICT PROMINENT DISCLOSURE & SPLIT PERMISSIONS ==================== */
  const BG_LOC_DISCLOSURE_KEY = 'gp_bg_loc_disclosure_v1';
  let pendingDisclosureCtx = null;

  function hasAcceptedBgDisclosure() {
    try {
      return localStorage.getItem(BG_LOC_DISCLOSURE_KEY) === 'accepted';
    } catch (e) {
      return false;
    }
  }

  function requestForegroundPermissionsOnly() {
    if (!hasNativeBridge()) return;
    try {
      if (typeof window.GarageProNative.requestForegroundAutoTripPermissions === 'function') {
        window.GarageProNative.requestForegroundAutoTripPermissions();
      } else if (typeof window.GarageProNative.requestAutoTripPermissions === 'function') {
        window.GarageProNative.requestAutoTripPermissions();
      }
    } catch (e) {}
  }

  function requestBackgroundPermissionAfterDisclosure() {
    if (!hasNativeBridge()) return;
    try {
      if (typeof window.GarageProNative.requestBackgroundLocationPermission === 'function') {
        window.GarageProNative.requestBackgroundLocationPermission();
      } else if (typeof window.GarageProNative.requestAutoTripPermissions === 'function') {
        window.GarageProNative.requestAutoTripPermissions();
      }
    } catch (e) {}
  }

  function openBgLocationDisclosure(actionType, reopenModal, extra) {
    const U = window.GP_UTILS;
    const IC = window.GP_ICONS;
    const en = isEn();
    pendingDisclosureCtx = { actionType: actionType || 'perm', reopenModal: !!reopenModal, extra: extra || null };

    const title = en ? 'Background Location Access' : 'ფონური ლოკაციის გამოყენება';
    const body = en
      ? 'Garage PRO collects location data in the background even when the app is closed or not in use solely to automatically detect, record, and calculate vehicle trips (distance, elevation, and fuel consumption) locally on your device. No location data is transmitted to external servers.'
      : 'Garage PRO აგროვებს ლოკაციის მონაცემებს ფონურ რეჟიმშიც (მაშინაც კი, როცა აპლიკაცია დახურულია ან არ გამოიყენება) მხოლოდ იმისთვის, რომ ავტომატურად ამოიცნოს, ჩაიწეროს და დათვალოს თქვენი ავტომობილის მგზავრობები (მანძილი, სიმაღლე და საწვავის ხარჯი) ლოკალურად მოწყობილობაზე. მონაცემები გარე სერვერზე არ იგზავნება.';
    const acceptLbl = en ? 'Accept' : 'თანხმობა';
    const declineLbl = en ? 'Decline' : 'უარი';

    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.shield(17)} ${U.esc(title)}</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_GPS.declineBgLocationDisclosure()">${IC.x(15)}</button>
      </div>
      <div class="info-strip" style="margin-bottom:12px;padding:10px 12px;line-height:1.5;font-size:12.5px;">
        ${U.esc(body)}
      </div>
      <div class="modal-actions" style="gap:8px;">
        <button type="button" class="btn btn-ghost" onclick="window.GP_GPS.declineBgLocationDisclosure()">${U.esc(declineLbl)}</button>
        <button type="button" class="btn btn-cyan" onclick="window.GP_GPS.acceptBgLocationDisclosure()">${U.esc(acceptLbl)}</button>
      </div>
    `);
  }

  function acceptBgLocationDisclosure() {
    try { localStorage.setItem(BG_LOC_DISCLOSURE_KEY, 'accepted'); } catch (e) {}
    const ctx = pendingDisclosureCtx || { actionType: 'perm', reopenModal: false };
    pendingDisclosureCtx = null;
    window.GP_UTILS.closeModal();

    if (ctx.actionType === 'enable_auto' || ctx.actionType === 'bind_bt_enable') {
      const app = window.GP_APP;
      app.state.autoGps = app.state.autoGps || { enabled: false, androidAuto: false };
      app.state.autoGps.enabled = true;
      app.persist();
      pushNativeAutoConfig();
      renderUi();
      requestBackgroundPermissionAfterDisclosure();
      if (ctx.reopenModal) openAutoGpsModal();
      window.GP_UTILS.showToast(isEn() ? 'Auto-GPS enabled' : 'ავტომატური GPS ჩართულია');
      return;
    }

    requestBackgroundPermissionAfterDisclosure();
    if (ctx.reopenModal) openAutoGpsModal();
  }

  function declineBgLocationDisclosure() {
    const ctx = pendingDisclosureCtx;
    pendingDisclosureCtx = null;
    window.GP_UTILS.closeModal();
    if (ctx && ctx.reopenModal) openAutoGpsModal();
  }

  function requestNativePermissions() {
    if (!hasNativeBridge()) return;
    if (!hasAcceptedBgDisclosure()) {
      openBgLocationDisclosure('perm', true);
      return;
    }
    requestBackgroundPermissionAfterDisclosure();
  }

  function requestNativeForegroundPermissions() {
    requestForegroundPermissionsOnly();
  }

  function openNativeAppBatterySettings() {
    window.GP_UTILS.closeModal();
    if (!hasNativeBridge() || typeof window.GarageProNative.requestIgnoreBatteryOptimizations !== 'function') return;
    try {
      window.GarageProNative.requestIgnoreBatteryOptimizations();
    } catch (e) {}
  }

  function requestBatteryExemption() {
    if (!hasNativeBridge() || typeof window.GarageProNative.requestIgnoreBatteryOptimizations !== 'function') return;
    const U = window.GP_UTILS;
    const IC = window.GP_ICONS;
    const en = isEn();
    const title = en ? 'Battery Optimization' : 'ბატარეის შეზღუდვა';
    const guide = en
      ? 'To keep automatic trip tracking reliable while the screen is off, open App Settings and select:'
      : 'ეკრანის გამორთვისას ავტომატური აღრიცხვის შეუფერხებელი მუშაობისთვის გახსენით აპლიკაციის პარამეტრები და აირჩიეთ:';
    const pathTxt = en
      ? 'App battery usage → Allow background usage → Unrestricted'
      : 'ბატარეა (App battery usage) → ფონური გამოყენება → შეუზღუდავი (Unrestricted)';
    const openLbl = en ? 'Open App Settings' : 'პარამეტრების გახსნა';
    const backLbl = en ? 'Back' : 'უკან';

    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.shield(17)} ${U.esc(title)}</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>
      <p class="modal-sub" style="margin-bottom:8px;">${U.esc(guide)}</p>
      <div class="info-strip" style="margin-bottom:12px;padding:9px 11px;font-weight:700;font-size:12px;">
        ${U.esc(pathTxt)}
      </div>
      <div class="modal-actions" style="gap:8px;">
        <button type="button" class="btn btn-ghost" onclick="window.GP_UTILS.closeModal()">${U.esc(backLbl)}</button>
        <button type="button" class="btn btn-cyan" onclick="window.GP_GPS.openNativeAppBatterySettings()">${U.esc(openLbl)}</button>
      </div>
    `);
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

        const trEndedAt = tr.endedAt ? Number(tr.endedAt) : Date.now();
        const aMs = Number(tr.activeMs || 0);
        const hMs = Number(tr.heavyTrafficMs !== undefined ? tr.heavyTrafficMs : (tr.trafficMs || 0));
        const sMs = Number(tr.slowTrafficMs || 0);
        const tMs = Math.min(aMs || Infinity, hMs + sMs);
        const trStartedAt = tr.startedAt
          ? Number(tr.startedAt)
          : Math.max(0, trEndedAt - (aMs > 0 ? aMs : Math.max(1, Number(tr.durMin || 1)) * 60000));
        const endDate = new Date(trEndedAt);
        const isoDate = endDate.getFullYear() + '-' + String(endDate.getMonth() + 1).padStart(2, '0') + '-' + String(endDate.getDate()).padStart(2, '0');
        const hhmm = endDate.toTimeString().slice(0, 5);
        const tPct = aMs > 0 ? Math.min(100, Math.max(0, Math.round((tMs / aMs) * 100))) : 0;

        // Offline A -> B district resolution (raw coordinates are NOT stored)
        const distFields = resolveDistrictFields(tr.startLat, tr.startLng, tr.endLat, tr.endLng);

        targetCar.tripLogs = targetCar.tripLogs || [];
        const isCold = detectColdStart(targetCar, trStartedAt);
        targetCar.tripLogs.unshift(Object.assign({
          id: window.GP_UTILS.makeId('tr_auto'),
          date: isoDate,
          time: hhmm,
          startedAt: trStartedAt,
          endedAt: trEndedAt,
          coldStart: isCold,
          mi: Number(mi.toFixed(2)),
          km: Number(km.toFixed(2)),
          durMin: Math.max(1, Number(tr.durMin || 1)),
          activeMs: aMs,
          trafficMs: tMs,
          heavyTrafficMs: hMs,
          slowTrafficMs: sMs,
          idleMs: Number(tr.idleMs || 0),
          stopCount: Math.round(Number(tr.stopCount || 0)),
          trafficPct: tPct,
          maxSpeedKmh: Math.round(Number(tr.maxSpeedKmh || 0)),
          hardAccelCount: Math.round(Number(tr.hardAccelCount || 0)),
          hardBrakeCount: Math.round(Number(tr.hardBrakeCount || 0)),
          altGainM: Math.max(0, Math.round(Number(tr.altGainM || 0))),
          altLossM: Math.max(0, Math.round(Number(tr.altLossM || 0))),
          newOdo: targetCar.odometer,
          auto: true,
          trigger: tr.triggerName || 'Auto'
        }, distFields));

        archiveOverflowTrips(targetCar);
        addedTotalKm += km;
        addedCount += 1;
      });

      if (addedCount > 0) {
        app.persist();
        app.renderAll();
        if (typeof app.syncLocalReminders === 'function') app.syncLocalReminders(true);
        window.GP_UTILS.showToast(isEn()
          ? ('Auto-trip saved: +' + addedTotalKm.toFixed(1) + ' km')
          : ('ავტომატური მგზავრობა: +' + addedTotalKm.toFixed(1) + ' კმ დაემატა'));
      }
    } catch (e) {}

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
    app.state.autoGps = app.state.autoGps || { enabled: false, androidAuto: false };
    const nextEnabled = !app.state.autoGps.enabled;

    if (nextEnabled && hasNativeBridge() && !hasAcceptedBgDisclosure()) {
      openBgLocationDisclosure('enable_auto', reopenModal);
      return;
    }

    app.state.autoGps.enabled = nextEnabled;
    if (app.state.autoGps.enabled && hasNativeBridge()) {
      requestBackgroundPermissionAfterDisclosure();
    }
    app.persist();
    pushNativeAutoConfig();
    renderUi();
    if (reopenModal) openAutoGpsModal();
    window.GP_UTILS.showToast(app.state.autoGps.enabled
      ? (isEn() ? 'Auto-GPS enabled' : 'ავტომატური GPS ჩართულია')
      : (isEn() ? 'Auto-GPS disabled' : 'ავტომატური GPS გამორთულია'));
  }

  function toggleAndroidAutoTrigger(reopenModal) {
    const app = window.GP_APP;
    app.state.autoGps = app.state.autoGps || { enabled: false, androidAuto: false };
    const next = !isAndroidAutoTriggerEnabled(app.state.autoGps);
    app.state.autoGps.androidAuto = next;
    app.state.autoGps.androidAutoExplicit = true;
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
    const en = isEn();
    const autoCfg = app.state.autoGps || { enabled: false, androidAuto: false };
    const aaEnabled = isAndroidAutoTriggerEnabled(autoCfg);

    if (hasNativeBridge()) {
      const carConn = getNativeCarConnection();
      const health = getNativeAutoTripHealth();
      const statusHtml = carConn.connected
        ? `<div class="info-strip" style="margin-bottom:10px;padding:8px 10px;"><strong>${en ? 'Connected:' : 'დაკავშირებულია:'}</strong> ${U.esc(carConn.label || 'Android Auto')}</div>`
        : '';

      const errorHtml = (health && health.lastError)
        ? `<div style="margin-bottom:10px;padding:9px 10px;border-radius:10px;background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.34);font-size:11.5px;color:var(--amber-text);display:flex;align-items:flex-start;justify-content:space-between;gap:8px;">
            <span class="row" style="gap:7px;align-items:flex-start;line-height:1.4;">${IC.alert(15)}<span>${U.esc(health.lastError)}</span></span>
            <button type="button" class="btn btn-ghost btn-sm" style="padding:2px 6px;flex-shrink:0;" onclick="window.GP_GPS.dismissNativeError(true)" aria-label="${en ? 'Clear' : 'გასუფთავება'}">${IC.x(12)}</button>
          </div>`
        : '';

      const bgLocOk = !!(health && health.fineLocation && health.backgroundLocation);
      const batOk = !!(health && health.batteryUnrestricted);
      const auxMissing = !!(health && (!health.bluetoothConnect || !health.notifications));
      const lastDebug = getNativeAutoDebug() || (health && health.lastAutoEvent) || '';

      const healthHtml = (autoCfg.enabled && health)
        ? `<div id="autoGpsHealthBox" style="margin-top:10px;padding:9px 10px;border-radius:11px;background:var(--bg-input);border:1px solid var(--border);">
            <div class="row" style="gap:6px;font-size:11px;font-weight:700;color:var(--text-soft);margin-bottom:7px;">${IC.shield(13)}<span>${en ? 'Background Reliability' : 'ფონური საიმედოობა'}</span></div>
            <div class="row-between" style="gap:8px;margin-bottom:6px;">
              <div style="font-size:12px;font-weight:600;">${en ? 'Background Location' : 'ფონური ლოკაცია'}</div>
              ${bgLocOk
                ? `<span class="badge badge-ok" style="font-size:10px;">${IC.check(11)} ${en ? 'Ready' : 'მზადაა'}</span>`
                : `<button type="button" class="btn btn-cyan btn-sm" style="padding:4px 9px;font-size:11px;" onclick="window.GP_GPS.requestNativePermissions()">${en ? 'Enable' : 'ჩართვა'}</button>`}
            </div>
            <div class="row-between" style="gap:8px;${auxMissing ? 'margin-bottom:6px;' : ''}">
              <div style="font-size:12px;font-weight:600;">${en ? 'Battery Restriction' : 'ბატარეის შეზღუდვა'}</div>
              ${batOk
                ? `<span class="badge badge-ok" style="font-size:10px;">${IC.check(11)} ${en ? 'Unrestricted' : 'შეუზღუდავი'}</span>`
                : `<button type="button" class="btn btn-cyan btn-sm" style="padding:4px 9px;font-size:11px;" onclick="window.GP_GPS.requestBatteryExemption()">${en ? 'Configure' : 'გამართვა'}</button>`}
            </div>
            ${auxMissing ? `
              <div class="row-between" style="gap:8px;">
                <div style="font-size:12px;font-weight:600;">${en ? 'Bluetooth / Notifications' : 'Bluetooth / შეტყობინებები'}</div>
                <button type="button" class="btn btn-ghost btn-sm" style="padding:4px 9px;font-size:11px;" onclick="window.GP_GPS.requestNativeForegroundPermissions()">${en ? 'Allow' : 'დაშვება'}</button>
              </div>
            ` : ''}
            ${lastDebug ? `
              <div style="margin-top:7px;padding-top:7px;border-top:1px solid var(--border);font-size:10px;color:var(--muted);font-family:monospace;word-break:break-word;">
                <strong style="color:var(--text-soft);font-family:inherit;">${en ? 'Last event:' : 'ბოლო მოვლენა:'}</strong> ${U.esc(lastDebug)}
              </div>
            ` : ''}
          </div>`
        : '';

      const advHtml = autoCfg.enabled
        ? `<details class="adv-details" style="margin-top:10px;" ${aaEnabled ? 'open' : ''}>
            <summary class="adv-summary">${IC.sliders(13)} <span>${en ? 'Advanced Trigger Options' : 'დამატებითი პარამეტრები'}</span></summary>
            <div style="padding-top:8px;">
              <div class="toggle-row" style="margin-bottom:6px;">
                <div style="font-size:12.5px;font-weight:700;">Android Auto / Car Mode</div>
                <button type="button" class="toggle-switch ${aaEnabled ? 'on' : ''}" onclick="window.GP_GPS.toggleAndroidAutoTrigger(true)" aria-label="Android Auto"></button>
              </div>
              <div style="font-size:11px;color:var(--amber-text);line-height:1.45;padding:7px 9px;border-radius:9px;background:rgba(245,158,11,0.09);border:1px solid rgba(245,158,11,0.24);">
                ${en
                  ? 'Enable only if your vehicle lacks Bluetooth, because Android Auto triggers recording in any vehicle connected via Android Auto.'
                  : 'გააქტიურეთ მხოლოდ იმ შემთხვევაში, თუ თქვენს ავტომობილს არ აქვს Bluetooth, რადგან Android Auto ტრიგერი გაეშვება ნებისმიერ ავტომობილში Android Auto-ზე დაკავშირებისას.'}
              </div>
            </div>
          </details>`
        : '';

      U.openModal(`
        <div class="modal-head">
          <h3 class="modal-title">${IC.bluetooth(17)} ${en ? 'Auto Trip Tracking' : 'ავტომატური მგზავრობა'}</h3>
          <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
        </div>
        ${errorHtml}
        ${statusHtml}
        <div class="toggle-row">
          <div style="font-size:13px;font-weight:700;">${en ? 'Background Auto-Tracking' : 'ფონური ავტომატური აღრიცხვა'}</div>
          <button type="button" class="toggle-switch ${autoCfg.enabled ? 'on' : ''}" onclick="window.GP_GPS.toggleAutoGpsEnabled(true)" aria-label="Auto-GPS"></button>
        </div>
        ${autoCfg.enabled ? `
          <button type="button" class="btn btn-ghost" style="width:100%;margin-top:6px;justify-content:space-between;" onclick="window.GP_GPS.openBluetoothPicker()">
            <span class="row" style="gap:7px;">${IC.bluetooth(15)} <span>${car.btName ? ((en ? 'Bound: ' : 'მიბმული: ') + U.esc(car.btName)) : (en ? 'Select Vehicle Bluetooth' : 'ავტომობილის Bluetooth-ის არჩევა')}</span></span>
            <span style="color:var(--accent-text);">${car.btName ? (en ? 'Change' : 'შეცვლა') : (en ? 'Select' : 'არჩევა')}</span>
          </button>
          ${healthHtml}
          ${advHtml}
        ` : ''}
        <div class="modal-actions">
          <button type="button" class="btn btn-cyan" onclick="window.GP_UTILS.closeModal()">${en ? 'Done' : 'მზადაა'}</button>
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
    const en = isEn();
    const car = window.GP_APP.getActiveVehicle();
    if (!car) return;

    if (!hasNativeBridge()) {
      openIosShortcutsGuide();
      return;
    }

    let devices = [];
    try {
      const raw = window.GarageProNative.getPairedBluetoothDevices();
      const parsed = JSON.parse(raw || '[]');
      if (parsed && parsed.needPermission) {
        // Strictly foreground permissions ONLY — never triggers ACCESS_BACKGROUND_LOCATION
        requestForegroundPermissionsOnly();
        U.showToast(en ? 'Confirm Bluetooth permission and try again' : 'დაადასტურეთ Bluetooth ნებართვა და სცადეთ ხელახლა');
        return;
      }
      if (Array.isArray(parsed)) devices = parsed;
    } catch (e) {}

    const listHtml = devices.length === 0
      ? `<div class="empty-msg">${en
          ? 'No paired Bluetooth devices found — pair your phone with the vehicle in system settings first.'
          : 'დაწყვილებული Bluetooth მოწყობილობები ვერ მოიძებნა — პირველ რიგში დაუკავშირეთ ტელეფონი ავტომობილს სისტემურ პარამეტრებში.'}</div>`
      : devices.map(d => {
          const isBound = car.btAddress && car.btAddress === d.address;
          return `
            <button type="button" class="garage-car-btn ${isBound ? 'active' : ''}" style="width:100%;margin-bottom:7px;" onclick="window.GP_GPS.bindBluetooth('${U.esc(d.address)}','${U.esc(d.name)}')">
              <div class="row" style="gap:9px;min-width:0;">
                <span style="color:var(--accent-text);">${IC.bluetooth(16)}</span>
                <div style="min-width:0;">
                  <div style="font-weight:700;font-size:13.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${U.esc(d.name || 'Bluetooth')}</div>
                  <div style="font-size:11px;color:var(--muted);font-family:monospace;">${U.esc(d.address)}</div>
                </div>
              </div>
              ${isBound ? `<span class="badge badge-ok">${en ? 'Bound' : 'მიბმულია'}</span>` : ''}
            </button>
          `;
        }).join('');

    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.bluetooth(17)} ${en ? 'Vehicle Bluetooth' : 'ავტომობილის Bluetooth'}</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>
      <p class="modal-sub">${en
        ? ('Select the Bluetooth device of <strong>' + U.esc(car.brand + ' ' + car.model) + '</strong> — trip tracking will start automatically upon connection.')
        : ('აირჩიეთ <strong>' + U.esc(car.brand + ' ' + car.model) + '</strong>-ის Bluetooth — დაკავშირებისთანავე მგზავრობა ავტომატურად ჩაირთვება.')}</p>
      <div style="max-height:260px;overflow-y:auto;">${listHtml}</div>
      ${car.btAddress ? `<button type="button" class="btn btn-danger btn-sm" style="width:100%;margin-top:8px;" onclick="window.GP_GPS.bindBluetooth('','')">${en ? 'Unbind Bluetooth' : 'Bluetooth-ის ჩახსნა'}</button>` : ''}
    `);
  }

  function bindBluetooth(address, name) {
    const app = window.GP_APP;
    const car = app.getActiveVehicle();
    if (!car) return;
    car.btAddress = address || '';
    car.btName = name || '';
    app.state.autoGps = app.state.autoGps || { enabled: false, androidAuto: false };
    app.persist();
    window.GP_UTILS.closeModal();

    if (address) {
      if (hasNativeBridge() && !hasAcceptedBgDisclosure()) {
        // Save BT binding, then show Play Store compliant Prominent Disclosure before enabling background location
        pushNativeAutoConfig();
        renderUi();
        openBgLocationDisclosure('bind_bt_enable', false);
        return;
      }
      app.state.autoGps.enabled = true;
      app.persist();
      pushNativeAutoConfig();
      if (hasNativeBridge()) requestBackgroundPermissionAfterDisclosure();
      renderUi();
      window.GP_UTILS.showToast(isEn() ? ('Bound: ' + name) : ('მიბმულია: ' + name));
      return;
    }

    pushNativeAutoConfig();
    renderUi();
    window.GP_UTILS.showToast(isEn() ? 'Bluetooth unbound' : 'Bluetooth ჩაიხსნა');
  }

  function openIosShortcutsGuide() {
    const U = window.GP_UTILS;
    const IC = window.GP_ICONS;
    const en = isEn();
    const baseUrl = location.origin + location.pathname;
    const startUrl = baseUrl + '?autotrip=start';
    const stopUrl = baseUrl + '?autotrip=stop';
    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.nav(17)} ${en ? 'iPhone CarPlay Automation' : 'iPhone CarPlay ავტომატიზაცია'}</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>
      <p class="modal-sub">${en
        ? 'On iOS web apps, background GPS is restricted by Safari, but Apple Shortcuts can open Garage PRO and start recording automatically when CarPlay or Bluetooth connects:'
        : 'iOS ბრაუზერში ფონური GPS შეზღუდულია, თუმცა Apple Shortcuts-ის მეშვეობით CarPlay-ზე ან Bluetooth-ზე დაკავშირებისას აპლიკაცია ავტომატურად გაიხსნება და დაიწყებს მგზავრობის აღრიცხვას:'}</p>
      <ol class="guide-steps">
        <li>${en ? 'Open <strong>Shortcuts</strong> → <strong>Automation</strong> → <strong>+</strong>.' : 'გახსენით <strong>Shortcuts</strong> → <strong>Automation</strong> → <strong>+</strong>.'}</li>
        <li>${en ? 'Select <strong>CarPlay</strong> (or Bluetooth) → <strong>Connects</strong> → <strong>Run Immediately</strong>.' : 'აირჩიეთ <strong>CarPlay</strong> (ან Bluetooth) → <strong>Connects</strong> → <strong>Run Immediately</strong>.'}</li>
        <li>${en ? 'Add action <strong>Open URLs</strong> and paste the start link:' : 'დაამატეთ მოქმედება <strong>Open URLs</strong> და ჩასვით დაწყების ბმული:'}</li>
      </ol>
      <button type="button" class="btn btn-cyan btn-sm" style="width:100%;margin-bottom:7px;" onclick="window.GP_VIN.copyVin('${U.esc(startUrl)}')">${IC.copy(13)} ${en ? 'Copy Start Link' : 'დაწყების ბმულის კოპირება'}</button>
      <button type="button" class="btn btn-ghost btn-sm" style="width:100%;" onclick="window.GP_VIN.copyVin('${U.esc(stopUrl)}')">${IC.copy(13)} ${en ? 'Copy Stop Link' : 'დასრულების ბმულის კოპირება'}</button>
    `);
  }

  /* ==================== MANUAL / WEB + NATIVE FOREGROUND GPS TRIP ==================== */
  function startTrip(isResume) {
    const app = window.GP_APP;
    const car = app.getActiveVehicle();
    if (!car) {
      window.GP_UTILS.showToast(isEn() ? 'Add a vehicle first' : 'პირველ რიგში დაამატეთ ავტომობილი');
      return;
    }

    // On Android APK/AAB, manual trip requests FOREGROUND permissions ONLY (never ACCESS_BACKGROUND_LOCATION)
    if (hasNativeBridge() && typeof window.GarageProNative.startManualBackgroundTrip === 'function') {
      try {
        requestForegroundPermissionsOnly();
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
        window.GP_UTILS.showToast(isEn() ? 'GPS trip started' : 'მგზავრობის აღრიცხვა დაიწყო');
        return;
      } catch (e) {}
    }

    if (!('geolocation' in navigator)) {
      window.GP_UTILS.showToast(isEn() ? 'Browser does not support GPS' : 'ბრაუზერს GPS მხარდაჭერა არ აქვს');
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
          heavyTrafficMs: 0,
          slowTrafficMs: 0,
          idleMs: 0,
          stopCount: 0,
          maxSpeedKmh: 0,
          prevSpeedKmh: -1,
          prevSpeedAt: 0,
          hardAccelCount: 0,
          hardBrakeCount: 0,
          altGainM: 0,
          altLossM: 0,
          lastRefAltM: null,
          startLat: null,
          startLng: null,
          endLat: null,
          endLng: null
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
          if (effSpeed <= HEAVY_TRAFFIC_MAX_KMH) {
            tr.heavyTrafficMs = (tr.heavyTrafficMs || 0) + dtMs;
          } else if (effSpeed <= TRAFFIC_MAX_KMH) {
            tr.slowTrafficMs = (tr.slowTrafficMs || 0) + dtMs;
          }
          tr.trafficMs = (tr.heavyTrafficMs || 0) + (tr.slowTrafficMs || 0);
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
    window.GP_UTILS.showToast(isEn() ? 'GPS trip started' : 'მგზავრობის აღრიცხვა დაიწყო');
  }

  function onPosition(pos) {
    const app = window.GP_APP;
    if (!app.state.activeTrip) return;
    const { latitude, longitude, accuracy, speed, altitude, altitudeAccuracy } = pos.coords;
    const ts = pos.timestamp || Date.now();
    currentAccuracyM = Math.round(accuracy || 0);

    if (accuracy && accuracy > 45) {
      renderUi();
      return;
    }

    if (typeof speed === 'number' && !isNaN(speed) && speed >= 0) {
      currentSpeedKmh = Math.round(speed * 3.6);
    }

    const tr = app.state.activeTrip;
    if (tr.startLat === null || tr.startLat === undefined) {
      tr.startLat = latitude;
      tr.startLng = longitude;
    }
    tr.endLat = latitude;
    tr.endLng = longitude;

    if (!lastAcceptedPos) {
      lastAcceptedPos = { lat: latitude, lon: longitude, ts };
      tr.points = (tr.points || 0) + 1;
      renderUi();
      return;
    }

    const distM = haversineMeters(lastAcceptedPos.lat, lastAcceptedPos.lon, latitude, longitude);
    const dtSec = Math.max(0.5, (ts - lastAcceptedPos.ts) / 1000);
    const impliedKmh = (distM / dtSec) * 3.6;

    const minStep = (typeof speed === 'number' && !isNaN(speed) && speed >= 1.5) ? 10 : 22;
    if (distM >= minStep && impliedKmh <= 240) {
      tr.meters += distM;
      tr.points = (tr.points || 0) + 1;
      if (typeof speed !== 'number' || isNaN(speed) || speed < 0) {
        currentSpeedKmh = Math.round(impliedKmh);
      }
      if (tr.hasStartedMoving && typeof altitude === 'number' && !isNaN(altitude) &&
          typeof accuracy === 'number' && !isNaN(accuracy) && accuracy <= 30 &&
          (altitudeAccuracy === null || altitudeAccuracy === undefined ||
            (typeof altitudeAccuracy === 'number' && !isNaN(altitudeAccuracy) && altitudeAccuracy <= 25))) {
        if (typeof tr.lastRefAltM !== 'number' || isNaN(tr.lastRefAltM)) {
          tr.lastRefAltM = altitude;
        } else {
          const dAlt = altitude - tr.lastRefAltM;
          if (Math.abs(dAlt) >= 7.0 && Math.abs(dAlt) <= Math.max(25.0, distM * 0.28)) {
            if (dAlt > 0) tr.altGainM = (tr.altGainM || 0) + dAlt;
            else tr.altLossM = (tr.altLossM || 0) + Math.abs(dAlt);
            tr.lastRefAltM = altitude;
          }
        }
      }
      lastAcceptedPos = { lat: latitude, lon: longitude, ts };
    } else if (distM < minStep && (typeof speed !== 'number' || isNaN(speed) || speed < 1.0)) {
      currentSpeedKmh = 0;
    }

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
        if (currentSpeedKmh <= HEAVY_TRAFFIC_MAX_KMH) {
          tr.heavyTrafficMs = (tr.heavyTrafficMs || 0) + dtMs;
        } else if (currentSpeedKmh <= TRAFFIC_MAX_KMH) {
          tr.slowTrafficMs = (tr.slowTrafficMs || 0) + dtMs;
        }
        tr.trafficMs = (tr.heavyTrafficMs || 0) + (tr.slowTrafficMs || 0);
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
    const en = isEn();
    let msg = en ? 'Searching for GPS signal...' : 'GPS სიგნალი იძებნება...';
    if (err.code === 1) {
      msg = en ? 'Location permission denied — enable it in device settings' : 'ლოკაციის წვდომა აკრძალულია — ჩართეთ მოწყობილობის პარამეტრებში';
      stopWatchOnly();
    } else if (err.code === 2) {
      msg = en ? 'GPS signal temporarily unavailable' : 'GPS სიგნალი დროებით მიუწვდომელია';
    }
    const badge = document.getElementById('gpsStatusBadge');
    if (badge) {
      badge.textContent = en ? 'GPS Error' : 'GPS შეცდომა';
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
        setTimeout(() => { syncNativeTrips(); renderUi(); }, 450);
        setTimeout(() => { syncNativeTrips(); renderUi(); }, 1300);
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
    const heavyTrafficMs = Number(trip.heavyTrafficMs || 0);
    const slowTrafficMs = Number(trip.slowTrafficMs || 0);
    const trafficMs = Math.min(effectiveMs, heavyTrafficMs + slowTrafficMs);
    const trafficPct = effectiveMs > 0 ? Math.min(100, Math.max(0, Math.round((trafficMs / effectiveMs) * 100))) : 0;

    if (targetCar && km >= 0.08) {
      const deltaInUnit = targetCar.unit === 'mi' ? mi : km;
      const baseExact = (typeof targetCar.odometerExact === 'number' && !isNaN(targetCar.odometerExact))
        ? targetCar.odometerExact : targetCar.odometer;
      targetCar.odometerExact = Number((baseExact + deltaInUnit).toFixed(3));
      targetCar.odometer = Math.round(targetCar.odometerExact);

      targetCar.tripLogs = targetCar.tripLogs || [];
      const trEndedAt = Date.now();
      const trStartedAt = Number(trip.startedAt || (trEndedAt - effectiveMs));
      const isCold = detectColdStart(targetCar, trStartedAt);
      const distFields = resolveDistrictFields(trip.startLat, trip.startLng, trip.endLat, trip.endLng);

      targetCar.tripLogs.unshift(Object.assign({
        id: window.GP_UTILS.makeId('tr'),
        date: window.GP_UTILS.todayIso(),
        time: new Date(trEndedAt).toTimeString().slice(0, 5),
        startedAt: trStartedAt,
        endedAt: trEndedAt,
        coldStart: isCold,
        mi: Number(mi.toFixed(2)),
        km: Number(km.toFixed(2)),
        durMin: durMin,
        activeMs: effectiveMs,
        trafficMs: trafficMs,
        heavyTrafficMs: heavyTrafficMs,
        slowTrafficMs: slowTrafficMs,
        idleMs: Number(trip.idleMs || 0),
        stopCount: Math.round(Number(trip.stopCount || 0)),
        trafficPct: trafficPct,
        maxSpeedKmh: Math.round(Number(trip.maxSpeedKmh || 0)),
        hardAccelCount: Math.round(Number(trip.hardAccelCount || 0)),
        hardBrakeCount: Math.round(Number(trip.hardBrakeCount || 0)),
        altGainM: Math.max(0, Math.round(Number(trip.altGainM || 0))),
        altLossM: Math.max(0, Math.round(Number(trip.altLossM || 0))),
        newOdo: targetCar.odometer,
        auto: false,
        trigger: 'ხელით'
      }, distFields));

      archiveOverflowTrips(targetCar);
      window.GP_UTILS.showToast('+' + deltaInUnit.toFixed(2) + ' ' + window.GP_UTILS.unitShort(targetCar.unit) + (isEn() ? ' added' : ' დაემატა'));
      if (typeof app.syncLocalReminders === 'function') app.syncLocalReminders(true);
    } else {
      window.GP_UTILS.showToast(isEn() ? 'Distance too short — not saved' : 'მანძილი ძალიან მცირე იყო — არ შეინახა');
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
        window.GP_UTILS.showToast(isEn() ? 'Trip canceled' : 'მგზავრობა გაუქმდა');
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
    window.GP_UTILS.showToast(isEn() ? 'Trip canceled' : 'მგზავრობა გაუქმდა');
  }

  function deleteTripLog(id) {
    const app = window.GP_APP;
    const car = app.getActiveVehicle();
    if (!car) return;
    const removed = (car.tripLogs || []).find(x => x.id === id);
    car.tripLogs = (car.tripLogs || []).filter(x => x.id !== id);
    if (removed && removed.dashRateL100) {
      recomputeCarCalibration(car);
    }
    app.persist();
    renderUi();
  }

  /* ==================== PER-VEHICLE ONBOARD COMPUTER AUTO-CALIBRATION ==================== */
  function recomputeCarCalibration(car) {
    if (!car) return;
    const logs = Array.isArray(car.tripLogs) ? car.tripLogs : [];
    const calibrated = logs
      .filter(t => typeof t.dashRateL100 === 'number' && !isNaN(t.dashRateL100) && t.dashRateL100 > 0)
      .slice()
      .reverse();

    if (calibrated.length === 0) {
      car.fuelCalibration = 1.0;
      car.fuelCalibrationCount = 0;
      return;
    }

    let cal = 1.0;
    calibrated.forEach((t, idx) => {
      const an = computeTripAnalytics(t, car);
      const rawRate = Math.max(0.1, Number(an.rawEstRate || an.baseCons || 8));
      const tripRatio = Math.min(1.40, Math.max(0.70, t.dashRateL100 / rawRate));
      cal = idx === 0
        ? (0.5 * 1.0 + 0.5 * tripRatio)
        : (0.7 * cal + 0.3 * tripRatio);
      cal = Math.min(1.35, Math.max(0.75, cal));
    });

    car.fuelCalibration = Number(cal.toFixed(4));
    car.fuelCalibrationCount = calibrated.length;
  }

  function setCalInputMode(mode) {
    const inp = document.getElementById('calDashInput');
    const prevMode = calInputMode;
    calInputMode = mode;

    const btnMpg = document.getElementById('calModeMpg');
    const btnL100 = document.getElementById('calModeL100');
    if (btnMpg) btnMpg.className = 'btn btn-sm ' + (mode === 'mpg' ? 'btn-cyan' : 'btn-ghost');
    if (btnL100) btnL100.className = 'btn btn-sm ' + (mode === 'l100' ? 'btn-cyan' : 'btn-ghost');

    if (inp) {
      const en = isEn();
      inp.placeholder = mode === 'mpg'
        ? (en ? 'e.g. 26.5 MPG' : 'მაგ: 26.5 MPG')
        : (mode === 'kwh100'
          ? (en ? 'e.g. 16.5 kWh/100' : 'მაგ: 16.5 კვტ/100')
          : (en ? 'e.g. 9.2 L/100' : 'მაგ: 9.2 ლ/100'));
      const curVal = parseFloat(String(inp.value || '').replace(',', '.'));
      if (!isNaN(curVal) && curVal > 0 && prevMode !== mode && ((prevMode === 'mpg' && mode === 'l100') || (prevMode === 'l100' && mode === 'mpg'))) {
        inp.value = (MPG_FACTOR / curVal).toFixed(1);
      }
    }
  }

  function openCalibrationModal(tripId) {
    const U = window.GP_UTILS;
    const IC = window.GP_ICONS;
    const app = window.GP_APP;
    const en = isEn();
    const car = app.getActiveVehicle();
    if (!car) return;
    const tr = (car.tripLogs || []).find(x => x.id === tripId);
    if (!tr) return;

    const an = computeTripAnalytics(tr, car);
    calInputMode = an.isEv ? 'kwh100' : (car.unit === 'mi' ? 'mpg' : 'l100');

    const estMpgStr = (!an.isEv && car.unit === 'mi' && an.estRate > 0)
      ? (' (' + (MPG_FACTOR / an.estRate).toFixed(1) + ' MPG)')
      : '';
    const estLabel = '≈ ' + an.estRate.toFixed(1) + ' ' + (an.isEv ? (en ? 'kWh/100km' : 'კვტ/100კმ') : (en ? 'L/100km' : 'ლ/100კმ')) + estMpgStr;

    let prefillVal = '';
    if (an.dashRateL100 && an.dashRateL100 > 0) {
      prefillVal = (calInputMode === 'mpg')
        ? (MPG_FACTOR / an.dashRateL100).toFixed(1)
        : an.dashRateL100.toFixed(1);
    }

    const calStatusHtml = an.calCount > 0
      ? `<div style="font-size:11px;color:var(--muted);margin-bottom:10px;">${en ? 'Current calibration:' : 'მიმდინარე კალიბრაცია:'} <strong style="color:var(--accent-text);">×${an.calFactor.toFixed(2)}</strong> (${an.calCount} ${en ? 'trips' : 'მგზავრობიდან'})</div>`
      : '';

    const unitToggleHtml = an.isEv
      ? `<div style="font-size:11px;color:var(--muted);margin-bottom:6px;">${en ? 'Unit:' : 'ერთეული:'} <strong style="color:var(--text-soft);">${en ? 'kWh/100km' : 'კვტ/100კმ'}</strong></div>`
      : `<div class="row" style="gap:6px;margin-bottom:8px;">
          <button type="button" id="calModeMpg" class="btn btn-sm ${calInputMode === 'mpg' ? 'btn-cyan' : 'btn-ghost'}" style="flex:1;" onclick="window.GP_GPS.setCalInputMode('mpg')">MPG</button>
          <button type="button" id="calModeL100" class="btn btn-sm ${calInputMode === 'l100' ? 'btn-cyan' : 'btn-ghost'}" style="flex:1;" onclick="window.GP_GPS.setCalInputMode('l100')">${en ? 'L/100' : 'ლ/100'}</button>
        </div>`;

    const placeholder = calInputMode === 'mpg'
      ? (en ? 'e.g. 26.5 MPG' : 'მაგ: 26.5 MPG')
      : (calInputMode === 'kwh100'
        ? (en ? 'e.g. 16.5 kWh/100' : 'მაგ: 16.5 კვტ/100')
        : (en ? 'e.g. 9.2 L/100' : 'მაგ: 9.2 ლ/100'));

    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.gauge(17)} ${en ? 'Onboard Computer Calibration' : 'ბორტკომპიუტერით დაკალიბრება'}</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>
      <div class="info-strip" style="margin-bottom:10px;padding:8px 10px;">
        <strong>${en ? 'Garage PRO Estimate:' : 'Garage PRO-ს შეფასება:'}</strong> ${U.esc(estLabel)}
      </div>
      ${calStatusHtml}
      ${unitToggleHtml}
      <div class="field" style="margin-bottom:10px;">
        <label class="field-label" for="calDashInput">${en ? 'Onboard Computer Reading' : 'ბორტკომპიუტერის მაჩვენებელი'}</label>
        <input id="calDashInput" class="input" type="number" step="0.1" inputmode="decimal" value="${U.esc(prefillVal)}" placeholder="${U.esc(placeholder)}" />
      </div>
      <div class="modal-actions" style="gap:8px;">
        ${an.calCount > 0 ? `<button type="button" class="btn btn-ghost" onclick="window.GP_GPS.resetFuelCalibration()">${en ? 'Reset (1.00)' : 'განულება (1.00)'}</button>` : ''}
        <button type="button" class="btn btn-cyan" style="flex:1;" onclick="window.GP_GPS.applyTripCalibration('${U.esc(tr.id)}')">${en ? 'Save' : 'შენახვა'}</button>
      </div>
    `);
  }

  function applyTripCalibration(tripId) {
    const U = window.GP_UTILS;
    const app = window.GP_APP;
    const en = isEn();
    const car = app.getActiveVehicle();
    if (!car) return;
    const tr = (car.tripLogs || []).find(x => x.id === tripId);
    if (!tr) return;

    const inp = document.getElementById('calDashInput');
    const rawStr = inp ? String(inp.value || '').trim().replace(',', '.') : '';
    const val = parseFloat(rawStr);
    if (isNaN(val) || val <= 0) {
      U.showToast(en ? 'Enter a valid number' : 'მიუთითეთ სწორი რიცხვი');
      return;
    }

    const an = computeTripAnalytics(tr, car);
    let actualL100 = val;
    if (!an.isEv && calInputMode === 'mpg') {
      actualL100 = MPG_FACTOR / val;
    }

    const minBound = an.isEv ? 8 : 2.5;
    const maxBound = an.isEv ? 45 : 35;
    if (actualL100 < minBound || actualL100 > maxBound) {
      U.showToast(an.isEv
        ? (en ? 'Enter realistic consumption (8–45 kWh/100)' : 'მიუთითეთ რეალური ხარჯი (8–45 კვტ/100)')
        : (en ? 'Enter realistic consumption (2.5–35 L/100)' : 'მიუთითეთ რეალური ხარჯი (2.5–35 ლ/100)'));
      return;
    }

    tr.dashRateL100 = Number(actualL100.toFixed(1));
    recomputeCarCalibration(car);

    app.persist();
    U.closeModal();
    if (typeof app.renderAll === 'function') app.renderAll();
    else renderUi();
    U.showToast((en ? 'Calibrated • Factor ×' : 'დაკალიბრდა • კოეფიციენტი ×') + car.fuelCalibration.toFixed(2));
  }

  function resetFuelCalibration() {
    const U = window.GP_UTILS;
    const app = window.GP_APP;
    const car = app.getActiveVehicle();
    if (!car) return;

    (car.tripLogs || []).forEach(t => {
      if (t && Object.prototype.hasOwnProperty.call(t, 'dashRateL100')) {
        delete t.dashRateL100;
      }
    });
    car.fuelCalibration = 1.0;
    car.fuelCalibrationCount = 0;
    app.persist();
    U.closeModal();
    if (typeof app.renderAll === 'function') app.renderAll();
    else renderUi();
    U.showToast(isEn() ? 'Calibration reset (1.00)' : 'კალიბრაცია განულდა (1.00)');
  }

  /* ==================== TAB 3 RENDERING (MONTHLY SUMMARY + LIVE GPS + A→B TRIPS) ==================== */
  function renderMonthlySummary(car) {
    const box = document.getElementById('tripsMonthlySummary');
    if (!box) return;
    const U = window.GP_UTILS;
    const IC = window.GP_ICONS;
    const en = isEn();
    const sum = computeMonthlySummary(car);
    const totalTrips = (car.tripLogs || []).length + Object.values(car.monthlyTripArchive || {}).reduce((s, a) => s + Number(a.count || 0), 0);

    if (totalTrips === 0) {
      box.innerHTML = `
        <div class="trips-onboard-card">
          <div class="trips-onboard-icon">${IC.bluetooth(22)}</div>
          <div class="trips-onboard-title">${en ? 'Automatic Trip & Fuel Tracking' : 'ავტომატური მგზავრობის აღრიცხვა'}</div>
          <p class="trips-onboard-sub">${en
            ? 'Connect your vehicle Bluetooth in 10 seconds — every drive will automatically update your odometer, oil countdown, and monthly fuel cost.'
            : 'დააკავშირეთ ავტომობილის Bluetooth 10 წამში — თითოეული მგზავრობა ავტომატურად განაახლებს ოდომეტრს, ზეთის რესურსსა და საწვავის ხარჯს.'}</p>
          <button type="button" class="btn btn-cyan" style="width:100%;" onclick="window.GP_GPS.openBluetoothPicker()">
            ${IC.bluetooth(15)} ${hasNativeBridge() ? (en ? 'Connect Vehicle Bluetooth' : 'ავტომობილის Bluetooth-ის მიბმა') : (en ? 'Setup Auto-Start' : 'ავტომატური ჩართვის გამართვა')}
          </button>
        </div>
      `;
      return;
    }

    const distPrimary = car.unit === 'mi'
      ? (U.fmtInt(sum.mi) + ' mi')
      : (U.fmtInt(sum.km) + (en ? ' km' : ' კმ'));
    const trafficTimeStr = formatMinutesHuman(sum.trafficMin);
    const trafficBreakdown = (sum.heavyMin > 0 || sum.slowMin > 0)
      ? (en
        ? ('Heavy 0–8: ' + sum.heavyMin + 'm • Slow 8–14.5: ' + sum.slowMin + 'm')
        : ('მძიმე 0–8: ' + sum.heavyMin + ' წთ • ნელი 8–14.5: ' + sum.slowMin + ' წთ'))
      : (en ? '0–14.5 km/h urban traffic' : '0–14.5 კმ/სთ საცობი');

    box.innerHTML = `
      <div class="trips-summary-card">
        <div class="row-between" style="margin-bottom:10px;">
          <span class="trips-summary-kicker">${IC.route(13)} ${en ? 'THIS MONTH SUMMARY' : 'მიმდინარე თვის შეჯამება'}</span>
          <span class="badge badge-info tnum">${sum.count} ${en ? 'trips' : 'მგზავრობა'}</span>
        </div>
        <div class="trips-summary-grid">
          <div class="trips-summary-cell">
            <span class="trips-summary-lbl">${en ? 'Estimated Fuel Spend' : 'საწვავის ხარჯი'}</span>
            <strong class="trips-summary-val tnum">≈ ${sum.estGel.toFixed(0)} ₾</strong>
            <span class="trips-summary-sub tnum">${distPrimary}</span>
          </div>
          <div class="trips-summary-cell">
            <span class="trips-summary-lbl">${en ? 'Time in Traffic' : 'დრო საცობში'}</span>
            <strong class="trips-summary-val tnum">${U.esc(trafficTimeStr)}</strong>
            <span class="trips-summary-sub tnum" style="color:var(--amber-text);">≈ ${sum.trafficGel.toFixed(1)} ₾ ${en ? 'in traffic' : 'საცობში'}</span>
          </div>
        </div>
        <div class="trips-summary-foot">
          <span>${U.esc(trafficBreakdown)}</span>
        </div>
        <div class="trips-summary-note">
          ${IC.sparkles(12)} <span>${en
            ? 'Auto-GPS automatically updates your odometer and oil service countdown.'
            : 'ავტომატური GPS ყოველ მგზავრობაზე თავად ანახლებს ოდომეტრსა და ზეთის შეცვლის რესურსს.'}</span>
        </div>
      </div>
    `;
  }

  function renderUi() {
    const app = window.GP_APP;
    if (!app || typeof app.getActiveVehicle !== 'function') return;
    const car = app.getActiveVehicle();
    if (!car) return;

    renderMonthlySummary(car);

    const card = document.getElementById('gpsCard');
    if (!card) return;

    const U = window.GP_UTILS;
    const IC = window.GP_ICONS;
    const en = isEn();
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

    if (priEl) priEl.textContent = targetCar.unit === 'mi' ? (mi.toFixed(2) + ' mi') : (km.toFixed(2) + (en ? ' km' : ' კმ'));
    if (secEl) secEl.textContent = targetCar.unit === 'mi' ? (km.toFixed(2) + (en ? ' km' : ' კმ')) : (mi.toFixed(2) + ' mi');
    if (spdEl) spdEl.textContent = String(liveSpd);

    const autoOn = hasNativeBridge() && app.state.autoGps && app.state.autoGps.enabled;
    const carConn = getNativeCarConnection();
    const nativeHealth = autoOn ? getNativeAutoTripHealth() : null;

    if (autoChip) {
      if (carConn.connected && isAndroidAutoTriggerEnabled(app.state.autoGps)) {
        const aaLbl = carConn.transport === 'wired' ? (en ? 'AA Wired' : 'AA კაბელი') : (en ? 'AA Wireless' : 'AA უსადენო');
        autoChip.className = 'gps-auto-chip on';
        autoChip.innerHTML = `<span class="gps-auto-dot"></span><span>${aaLbl}</span>${IC.settings(11)}`;
      } else if (autoOn && nativeHealth && nativeHealth.lastError) {
        autoChip.className = 'gps-auto-chip';
        autoChip.innerHTML = `<span style="color:var(--amber-text);display:inline-flex;">${IC.alert(12)}</span><span style="color:var(--amber-text);">${en ? 'Check AUTO' : 'შეამოწმეთ AUTO'}</span>${IC.settings(11)}`;
      } else if (autoOn) {
        const btLbl = car.btName ? (car.btName.length > 11 ? car.btName.slice(0, 10) + '…' : car.btName) : 'AUTO';
        autoChip.className = 'gps-auto-chip on';
        autoChip.innerHTML = `<span class="gps-auto-dot"></span><span>${U.esc(btLbl)}</span>${IC.settings(11)}`;
      } else {
        autoChip.className = 'gps-auto-chip';
        autoChip.innerHTML = `${IC.bluetooth(12)}<span>${en ? 'Auto-Start' : 'ავტო-ჩართვა'}</span>${IC.settings(11)}`;
      }
    }

    if (watching) {
      card.classList.add('recording');
      const mins = Math.floor((Date.now() - (Number(trip.startedAt) || Date.now())) / 60000);
      if (badge) { badge.innerHTML = '<span class="rec-dot"></span>' + mins + (en ? ' min' : ' წთ'); badge.className = 'badge badge-ok'; }
      if (summarySub) summarySub.textContent = (targetCar.unit === 'mi' ? mi.toFixed(2) + ' mi' : km.toFixed(2) + (en ? ' km' : ' კმ')) + ' • ' + liveSpd + (en ? ' km/h' : ' კმ/სთ') + (liveNative ? (en ? ' • Background' : ' • ფონური') : '');
      if (nextOdoEl) {
        nextOdoEl.innerHTML = (tripIsForOtherCar && tripCar ? (U.esc(tripCar.model) + ': ') : (en ? 'Odo: ' : 'ოდომეტრი: ')) + U.fmtInt(Math.round(baseExact)) + ' → <strong style="color:var(--green-text);">' + U.fmtInt(projectedOdo) + ' ' + targetUShort + '</strong>';
      }
      if (accTxt) accTxt.textContent = liveAcc ? ((en ? 'km/h • ±' : 'კმ/სთ • ±') + liveAcc + (en ? 'm' : 'მ')) : (en ? 'km/h • GPS…' : 'კმ/სთ • GPS…');
      if (deckAct) {
        deckAct.innerHTML = `
          <button type="button" class="gps-act-stop" onclick="window.GP_GPS.finishTrip()">${IC.stop(11)} ${en ? 'Finish' : 'დასრულება'}</button>
          <button type="button" class="gps-act-x" onclick="window.GP_GPS.cancelTrip()" aria-label="${en ? 'Cancel' : 'გაუქმება'}">${IC.x(13)}</button>
        `;
      }
    } else if (hasPending) {
      card.classList.remove('recording');
      if (badge) { badge.textContent = en ? 'Paused' : 'პაუზა'; badge.className = 'badge badge-warn'; }
      if (summarySub) summarySub.textContent = (en ? 'Paused: ' : 'შეჩერებულია: ') + (targetCar.unit === 'mi' ? mi.toFixed(2) + ' mi' : km.toFixed(2) + (en ? ' km' : ' კმ'));
      if (nextOdoEl) nextOdoEl.innerHTML = (en ? 'Projected: ' : 'გახდება: ') + '<strong style="color:var(--amber-text);">' + U.fmtInt(projectedOdo) + ' ' + targetUShort + '</strong>';
      if (accTxt) accTxt.textContent = en ? 'km/h • Paused' : 'კმ/სთ • პაუზა';
      if (deckAct) {
        deckAct.innerHTML = `
          <button type="button" class="gps-act-primary" style="padding:8px 10px;" onclick="window.GP_GPS.startTrip(true)" title="${en ? 'Resume' : 'გაგრძელება'}">${IC.play(12)}</button>
          <button type="button" class="gps-act-save" onclick="window.GP_GPS.finishTrip()" title="${en ? 'Save' : 'შენახვა'}">${IC.check(13)}</button>
          <button type="button" class="gps-act-x" onclick="window.GP_GPS.cancelTrip()" title="${en ? 'Cancel' : 'გაუქმება'}">${IC.x(13)}</button>
        `;
      }
    } else {
      card.classList.remove('recording');
      if (badge) { badge.textContent = autoOn ? 'AUTO' : (en ? 'Ready' : 'მზადაა'); badge.className = autoOn ? 'badge badge-ok' : 'badge badge-info'; }
      if (summarySub) {
        summarySub.textContent = autoOn
          ? (car.btName ? ('Bluetooth • ' + car.btName) : (en ? 'Auto-Tracking Active' : 'ავტომატური აღრიცხვა ჩართულია'))
          : ((en ? 'Odometer: ' : 'ოდომეტრი: ') + baseExact.toFixed(1) + ' ' + uShort);
      }
      if (nextOdoEl) nextOdoEl.innerHTML = (en ? 'Odometer: ' : 'ოდომეტრი: ') + '<strong>' + baseExact.toFixed(1) + ' ' + targetUShort + '</strong>';
      if (accTxt) accTxt.textContent = en ? 'km/h' : 'კმ/სთ';
      if (deckAct) {
        deckAct.innerHTML = `<button type="button" class="gps-act-primary" onclick="window.GP_GPS.startTrip(false)">${IC.play(11)} ${en ? 'Start' : 'დაწყება'}</button>`;
      }
    }

    const liveStrip = document.getElementById('gpsLiveAnalyticsBar');
    if (liveStrip) {
      if (watching && trip) {
        const liveAn = computeTripAnalytics(Object.assign({ km: km }, trip), targetCar);
        const trTxt = liveAn.trafficPct !== null
          ? ((en ? 'Traffic ' : 'საცობი ') + liveAn.trafficPct + '%')
          : (en ? 'Tracking begins on movement' : 'ათვლა დაიწყება დაძვრისას');
        liveStrip.style.display = 'block';
        liveStrip.innerHTML = `
          <div class="gps-live-top">
            <span>${liveAn.durMin} ${en ? 'min' : 'წთ'} • <strong>${trTxt}</strong></span>
            <span class="tnum" style="color:var(--accent-text);font-weight:800;">≈ ${liveAn.estRate} ${liveAn.rateUnit}</span>
          </div>
          ${liveAn.trafficPct !== null ? `
            <div class="trip-ribbon-bar" style="margin-top:6px;margin-bottom:0;height:5px;">
              <div class="trip-ribbon-free" style="width:${liveAn.freePct}%;"></div>
              ${liveAn.slowPct > 0 ? `<div class="trip-ribbon-slow" style="width:${liveAn.slowPct}%;"></div>` : ''}
              ${liveAn.heavyPct > 0 ? `<div class="trip-ribbon-heavy" style="width:${liveAn.heavyPct}%;"></div>` : ''}
            </div>
          ` : ''}
        `;
      } else {
        liveStrip.style.display = 'none';
      }
    }

    function buildTripArcSvg(an, uid) {
      const ratio = Math.min(1, Math.max(0.18, (an.estRate / Math.max(1, an.baseCons)) * 0.56));
      const arcLen = 276.5;
      const offset = (arcLen * (1 - ratio)).toFixed(1);
      const gradId = 'gpArc_' + uid.replace(/[^a-zA-Z0-9_-]/g, '');
      const styleCol = an.score >= 85 ? 'var(--green-text)' : (an.score >= 65 ? 'var(--accent-text)' : (an.score >= 45 ? 'var(--amber-text)' : 'var(--red-text)'));
      return `
        <div class="trip-arc-card">
          <svg class="trip-arc-svg" viewBox="0 0 220 118" aria-label="${en ? 'Trip consumption gauge' : 'მგზავრობის ხარჯის მაჩვენებელი'}">
            <defs>
              <linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stop-color="var(--green)"/>
                <stop offset="55%" stop-color="var(--accent)"/>
                <stop offset="100%" stop-color="var(--red)"/>
              </linearGradient>
            </defs>
            <path d="M 22 102 A 88 88 0 0 1 198 102" fill="none" stroke="rgba(128,128,128,0.18)" stroke-width="10" stroke-linecap="round"/>
            <path d="M 22 102 A 88 88 0 0 1 198 102" fill="none" stroke="url(#${gradId})" stroke-width="10" stroke-linecap="round" stroke-dasharray="${arcLen}" stroke-dashoffset="${offset}"/>
            <text x="110" y="70" text-anchor="middle" fill="var(--text)" font-size="25" font-weight="800" class="tnum">≈ ${an.estRate}</text>
            <text x="110" y="87" text-anchor="middle" fill="var(--muted)" font-size="10.5" font-weight="600">${an.rateUnit} • ${en ? 'Norm' : 'ნორმა'} ${an.baseCons.toFixed(1)}</text>
            <text x="110" y="109" text-anchor="middle" fill="${styleCol}" font-size="11.5" font-weight="700">${an.styleLabel} • ${an.score}/100</text>
          </svg>
        </div>
      `;
    }

    const trips = car.tripLogs || [];
    const countLbl = document.getElementById('tripCountLbl');
    if (countLbl) {
      countLbl.innerHTML = trips.length > 5
        ? `<button type="button" class="gps-more-btn" onclick="window.GP_GPS.toggleShowAllTrips()">${showAllTrips ? (en ? 'Collapse' : 'შეკეცვა') : ((en ? 'All (' : 'ყველა (') + trips.length + ')')}</button>`
        : (trips.length + (en ? ' trips' : ' მგზავრობა'));
    }

    const logEl = document.getElementById('tripLogList');
    if (!logEl) return;

    if (trips.length === 0) {
      logEl.innerHTML = `<div class="empty-msg" style="padding:10px 0 4px;">${en ? 'No recorded trips yet' : 'მგზავრობების ისტორია ცარიელია'}</div>`;
    } else {
      const visibleTrips = showAllTrips ? trips.slice(0, 30) : trips.slice(0, 5);
      logEl.innerHTML = visibleTrips.map(tr => {
        const an = computeTripAnalytics(tr, car);
        const isOpen = openTripId === tr.id;
        const primary = car.unit === 'mi'
          ? ('+' + Number(tr.mi).toFixed(2) + ' mi <span style="color:var(--muted);font-weight:600;font-size:11px;">(' + Number(tr.km).toFixed(1) + (en ? ' km)' : ' კმ)') + '</span>')
          : ('+' + Number(tr.km).toFixed(2) + (en ? ' km' : ' კმ'));
        const trig = formatTriggerBadge(tr);
        const trigTag = ` <span class="badge ${trig.cls}" style="padding:1px 6px;font-size:9.5px;">${U.esc(trig.text)}</span>`;
        const routeStr = formatTripRouteLabel(tr);
        const routeHtml = routeStr
          ? `<div class="trip-route-line">${IC.mapPin(11)} <span>${U.esc(routeStr)}</span></div>`
          : '';
        const trafChip = an.trafficPct !== null ? (' • ' + an.trafficPct + (en ? '% traffic' : '% საცობი')) : '';
        const chev = isOpen ? IC.chevUp(14) : IC.chevDown(14);

        const trafficLegendHtml = (an.trafficPct !== null)
          ? `<div class="trip-tier-legend">
              <span><i style="background:var(--green);"></i>${en ? 'Free' : 'თავისუფალი'} ${an.freePct}%</span>
              ${an.hasBucketSplit
                ? `<span><i style="background:var(--amber);"></i>${en ? 'Slow (8–14.5)' : 'ნელი (8–14.5)'} ${an.slowPct || 0}% (${an.slowMin} ${en ? 'm' : 'წთ'})</span>
                   <span><i style="background:var(--red);"></i>${en ? 'Heavy (0–8)' : 'მძიმე (0–8)'} ${an.heavyPct || 0}% (${an.heavyMin} ${en ? 'm' : 'წთ'})</span>`
                : `<span><i style="background:var(--red);"></i>${en ? 'Traffic' : 'საცობი'} ${an.trafficPct}% (${an.trafficMin} ${en ? 'm' : 'წთ'})</span>`}
            </div>`
          : '';

        return `
          <div class="trip-acc ${isOpen ? 'open' : ''}">
            <button type="button" class="trip-acc-head" onclick="window.GP_GPS.toggleTripDetail('${U.esc(tr.id)}')">
              <div style="min-width:0;text-align:left;flex:1;">
                <div class="list-main">${primary}${trigTag}</div>
                ${routeHtml}
                <div class="list-sub">${U.esc(tr.date)} ${U.esc(tr.time || '')} • ${an.durMin} ${en ? 'min' : 'წთ'}${trafChip} • ≈ ${an.estGel.toFixed(1)} ₾</div>
              </div>
              <div class="row" style="gap:6px;flex-shrink:0;">
                <span class="badge ${an.styleBadge}" style="font-size:10px;padding:2px 7px;">${an.styleLabel}</span>
                <span style="color:var(--muted);display:inline-flex;">${chev}</span>
              </div>
            </button>
            ${isOpen ? `
              <div class="trip-acc-body">
                ${buildTripArcSvg(an, tr.id)}

                <div class="trip-grp">
                  <div class="trip-grp-head">
                    <span>${en ? 'Traffic 0–14.5 km/h' : 'საცობი 0–14.5 კმ/სთ'} (${an.durMin} ${en ? 'min' : 'წთ'})</span>
                    <strong style="color:${an.trafficPct >= 35 ? 'var(--amber-text)' : 'var(--green-text)'};">${an.trafficPct !== null ? (an.trafficPct + '% (' + an.trafficMin + (en ? ' min)' : ' წთ)')) : '—'}</strong>
                  </div>
                  ${an.trafficPct !== null ? `
                    <div class="trip-ribbon-bar">
                      <div class="trip-ribbon-free" style="width:${an.freePct}%;"></div>
                      ${an.hasBucketSplit && an.slowPct > 0 ? `<div class="trip-ribbon-slow" style="width:${an.slowPct}%;"></div>` : ''}
                      ${(an.hasBucketSplit ? (an.heavyPct || 0) : an.trafficPct) > 0 ? `<div class="trip-ribbon-heavy" style="width:${an.hasBucketSplit ? an.heavyPct : an.trafficPct}%;"></div>` : ''}
                    </div>
                  ` : ''}
                  ${trafficLegendHtml}
                  <div class="trip-mini-grid">
                    <div class="trip-mini-cell"><span>${en ? 'Consumed' : 'დაიხარჯა'}</span><strong>≈ ${an.estQty.toFixed(2)} ${an.qtyUnit}</strong></div>
                    <div class="trip-mini-cell"><span>${en ? 'Cost' : 'ღირებულება'}</span><strong style="color:var(--accent-text);">≈ ${an.estGel.toFixed(2)} ₾</strong></div>
                    <div class="trip-mini-cell"><span>${en ? 'Avg Speed' : 'საშ. სიჩქარე'}</span><strong>${an.avgSpeed} ${en ? 'km/h' : 'კმ/სთ'}</strong></div>
                  </div>
                </div>

                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px;padding:7px 9px;border-radius:9px;background:var(--bg-input);border:1px solid var(--border);font-size:11px;">
                  <span style="color:var(--muted);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                    ${an.dashRateL100
                      ? ((en ? 'Onboard: ' : 'ბორტკომპიუტერი: ') + '<strong style="color:var(--text-soft);">' + (!an.isEv && car.unit === 'mi' ? ((MPG_FACTOR / an.dashRateL100).toFixed(1) + ' MPG') : (an.dashRateL100.toFixed(1) + ' ' + an.rateUnit)) + '</strong>' + (an.calCount > 0 ? (' • ×' + an.calFactor.toFixed(2)) : ''))
                      : (an.calCount > 0
                        ? ((en ? 'Calibration: ' : 'კალიბრაცია: ') + '<strong style="color:var(--accent-text);">×' + an.calFactor.toFixed(2) + '</strong> (' + an.calCount + ')')
                        : (en ? 'Compare with onboard computer' : 'შეადარეთ ბორტკომპიუტერის ხარჯს'))}
                  </span>
                  <button type="button" class="btn btn-ghost btn-sm" style="padding:4px 9px;font-size:11px;white-space:nowrap;flex-shrink:0;" onclick="window.GP_GPS.openCalibrationModal('${U.esc(tr.id)}')">${an.dashRateL100 ? (en ? 'Edit' : 'შეცვლა') : (en ? 'Calibrate' : 'ბორტკომპიუტერით დაკალიბრება')}</button>
                </div>

                <div class="trip-style-row">
                  <span style="font-size:11px;color:var(--muted);">${en ? 'Max:' : 'მაქს:'} <strong style="color:var(--text-soft);">${an.maxSpeed > 0 ? an.maxSpeed + (en ? ' km/h' : ' კმ/სთ') : '—'}</strong> • ${en ? 'Accel/Brake:' : 'აჩქ/მუხრ:'} <strong style="color:var(--text-soft);">${an.hardAccel}/${an.hardBrake}</strong> • ${en ? 'Odo:' : 'ოდო:'} <strong style="color:var(--text-soft);">${U.fmtInt(tr.newOdo)}</strong>${an.isColdStart ? (en ? ' • Cold Start' : ' • ცივი სტარტი') : ''}${(an.altGainM >= 10 || an.altLossM >= 10) ? (' • ↗ +' + an.altGainM + (en ? 'm ↘ -' : 'მ ↘ -') + an.altLossM + (en ? 'm' : 'მ')) : ''}</span>
                  <button type="button" class="btn btn-danger btn-sm" style="padding:4px 8px;" onclick="window.GP_GPS.deleteTripLog('${U.esc(tr.id)}')" aria-label="${en ? 'Delete' : 'წაშლა'}">${IC.trash(12)}</button>
                </div>
              </div>
            ` : ''}
          </div>
        `;
      }).join('');
    }
  }

  return {
    IDLE_MAX_KMH,
    HEAVY_TRAFFIC_MAX_KMH,
    TRAFFIC_MAX_KMH,
    MAX_DETAILED_TRIPS,
    isWatching,
    startTrip,
    finishTrip,
    cancelTrip,
    stopWatchOnly,
    deleteTripLog,
    toggleTripDetail,
    computeTripAnalytics,
    computeMonthlySummary,
    archiveOverflowTrips,
    formatTripRouteLabel,
    openCalibrationModal,
    applyTripCalibration,
    resetFuelCalibration,
    setCalInputMode,
    syncNativeTrips,
    pushNativeAutoConfig,
    getNativeCarConnection,
    getNativeAutoTripHealth,
    getNativeAutoDebug,
    requestNativePermissions,
    requestNativeForegroundPermissions,
    requestBatteryExemption,
    openNativeAppBatterySettings,
    openBgLocationDisclosure,
    acceptBgLocationDisclosure,
    declineBgLocationDisclosure,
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
