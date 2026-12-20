/* ==========================================================================
   Garage PRO — Multi-Vehicle Storage & Safe Backward-Compatible Migration
   100% backward-compatible with garage_pro_v1 AND legacy nika_jetta_garage_v1
   ========================================================================== */

window.GP_STORAGE = (function () {
  const STORAGE_KEY = 'garage_pro_v1';
  const LEGACY_KEY = 'nika_jetta_garage_v1';

  function createEmptyRootState() {
    return {
      schemaVersion: 5,
      theme: 'carbon',
      lastDarkTheme: 'carbon',
      lang: 'ka',
      fontScale: 1.05,
      remindersEnabled: true,
      defaultNavigator: 'gmaps',
      radar: { audioEnabled: true, alertDistanceM: 500 },
      activeVehicleId: null,
      plan: 'free',
      cloudSync: null,
      fuelCalc: { budgetGel: 50, grade: 'prem', discount: 0, mode: 'std' },
      stationDiscounts: {},
      customPrices: {},
      customEvPrices: {},
      gpsAcActive: false,
      autoGps: { enabled: false, androidAuto: false, androidAutoExplicit: false },
      vehicles: [],
      activeTrip: null
    };
  }

  function normalizeThemeKey(raw) {
    if (raw === 'light' || raw === 'ceramic') return 'light';
    if (raw === 'carbon' || raw === 'cockpit' || raw === 'silver' || raw === 'titanium') return 'carbon';
    if (raw === 'swiss' || raw === 'nordic' || raw === 'cobalt') return 'swiss';
    if (raw === 'emerald') return 'emerald';
    return 'carbon';
  }

  function normalizeVehicle(v) {
    const makeId = window.GP_UTILS.makeId;
    const odoInt = Math.max(0, Math.round(Number(v.odometer || 0)));
    const odoEx = (typeof v.odometerExact === 'number' && !isNaN(v.odometerExact)) ? Math.max(0, v.odometerExact) : odoInt;
    const unit = v.unit === 'mi' ? 'mi' : 'km';
    const engineType = window.GP_DATA.ENGINE_TYPES[v.engineType] ? v.engineType : 'petrol_na';
    const preset = window.GP_DATA.getPresetFor(v.brand || 'სხვა', v.model || '');

    return {
      id: v.id || makeId('v'),
      brand: String(v.brand || 'ჩემი ავტომობილი'),
      model: String(v.model || ''),
      year: Number(v.year || 2020),
      vin: String(v.vin || '').trim().toUpperCase(),
      engineType: engineType,
      engineVol: String(v.engineVol || preset.engineVol || ''),
      transmission: String(v.transmission || preset.transmission || 'ავტომატი'),
      unit: unit,
      odometer: Math.round(odoEx),
      odometerExact: odoEx,
      customConsumption: (v.customConsumption !== null && v.customConsumption !== undefined && !isNaN(Number(v.customConsumption)) && Number(v.customConsumption) > 0)
        ? Number(Number(v.customConsumption).toFixed(1))
        : null,
      fuelCalibration: (v.fuelCalibration !== null && v.fuelCalibration !== undefined && !isNaN(Number(v.fuelCalibration)) && Number(v.fuelCalibration) > 0)
        ? Math.min(1.35, Math.max(0.75, Number(v.fuelCalibration)))
        : 1.0,
      fuelCalibrationCount: Math.max(0, Math.round(Number(v.fuelCalibrationCount || 0))),
      urbanCalib: (v.urbanCalib !== null && v.urbanCalib !== undefined && !isNaN(Number(v.urbanCalib)) && Number(v.urbanCalib) > 0)
        ? Math.min(1.25, Math.max(0.80, Number(v.urbanCalib)))
        : 1.0,
      highwayCalib: (v.highwayCalib !== null && v.highwayCalib !== undefined && !isNaN(Number(v.highwayCalib)) && Number(v.highwayCalib) > 0)
        ? Math.min(1.25, Math.max(0.80, Number(v.highwayCalib)))
        : 1.0,
      autoCalibCount: Math.max(0, Math.round(Number(v.autoCalibCount || 0))),
      autoCalibResetAt: Math.max(0, Number(v.autoCalibResetAt || 0)),
      btAddress: String(v.btAddress || ''),
      btName: String(v.btName || ''),
      bodyType: String(v.bodyType || ''),
      photoDataUrl: (typeof v.photoDataUrl === 'string' && v.photoDataUrl.startsWith('data:image/') && v.photoDataUrl.length < 300000) ? v.photoDataUrl : '',
      specs: {
        oilSpec: (v.specs && v.specs.oilSpec) || preset.oilSpec,
        coolant: (v.specs && v.specs.coolant) || preset.coolant,
        tires: (v.specs && v.specs.tires) || preset.tires,
        tip: (v.specs && v.specs.tip) || preset.tip
      },
      trackers: Array.isArray(v.trackers) ? v.trackers.map(t => ({
        id: t.id || makeId('t'),
        name: String(t.name || 'სერვისი'),
        interval: Math.max(100, Number(t.interval || 10000)),
        lastOdo: (t.lastOdo === null || t.lastOdo === undefined)
          ? (t.lastMi === null || t.lastMi === undefined ? null : Number(t.lastMi))
          : Number(t.lastOdo),
        note: String(t.note || ''),
        zone: t.zone ? String(t.zone) : ''
      })) : window.GP_DATA.buildTrackersForVehicle(engineType, unit, odoInt, makeId),
      deadlines: Array.isArray(v.deadlines) ? v.deadlines.map(d => ({
        id: d.id || makeId('dl'),
        name: String(d.name || 'ვადა'),
        date: d.date ? String(d.date) : '',
        note: String(d.note || '')
      })) : window.GP_DATA.buildDefaultDeadlines(makeId),
      fuelLogs: Array.isArray(v.fuelLogs) ? v.fuelLogs.map(f => ({
        id: f.id || makeId('f'),
        date: String(f.date || window.GP_UTILS.todayIso()),
        odo: Number(f.odo || 0),
        liters: Number(f.liters || 0),
        gel: Number(f.gel || 0),
        station: String(f.station || 'სხვა'),
        full: f.full !== false
      })) : [],
      obdLogs: Array.isArray(v.obdLogs) ? v.obdLogs.map(o => ({
        id: o.id || makeId('o'),
        date: String(o.date || window.GP_UTILS.todayIso()),
        odo: Number(o.odo !== undefined ? o.odo : (o.mi || 0)),
        code: String(o.code || 'სიმპტომი'),
        note: String(o.note || ''),
        fixed: !!o.fixed
      })) : [],
      maintLogs: Array.isArray(v.maintLogs) ? v.maintLogs.map(m => ({
        id: m.id || makeId('m'),
        date: String(m.date || window.GP_UTILS.todayIso()),
        title: String(m.title || 'სერვისი'),
        cost: Number(m.cost || 0),
        place: String(m.place || 'სერვისი'),
        odo: Number(m.odo !== undefined ? m.odo : (m.mi || 0)),
        note: String(m.note || '')
      })) : [],
      tripLogs: Array.isArray(v.tripLogs) ? v.tripLogs : [],
      monthlyTripArchive: (v.monthlyTripArchive && typeof v.monthlyTripArchive === 'object') ? v.monthlyTripArchive : {}
    };
  }

  function hydrateRoot(parsed) {
    const root = createEmptyRootState();
    root.theme = normalizeThemeKey(parsed.theme);
    root.lastDarkTheme = normalizeThemeKey(parsed.lastDarkTheme || (root.theme !== 'light' ? root.theme : 'carbon'));
    if (root.lastDarkTheme === 'light') root.lastDarkTheme = 'carbon';
    root.lang = parsed.lang === 'en' ? 'en' : 'ka';
    root.fontScale = Number(parsed.fontScale || 1.05);
    root.remindersEnabled = parsed.remindersEnabled !== false;
    root.defaultNavigator = ['yandex', 'gmaps', 'waze'].includes(parsed.defaultNavigator) ? parsed.defaultNavigator : 'gmaps';
    const rawRadar = (parsed.radar && typeof parsed.radar === 'object') ? parsed.radar : {};
    const distM = Number(rawRadar.alertDistanceM || 500);
    root.radar = {
      audioEnabled: rawRadar.audioEnabled !== false,
      alertDistanceM: [300, 500, 800].includes(distM) ? distM : 500
    };
    root.plan = parsed.plan || 'free';
    root.cloudSync = parsed.cloudSync || null;
    root.fuelCalc = Object.assign({ budgetGel: 50, grade: 'prem', discount: 0, mode: 'std' }, parsed.fuelCalc || {});
    root.stationDiscounts = (parsed.stationDiscounts && typeof parsed.stationDiscounts === 'object') ? parsed.stationDiscounts : {};
    root.customPrices = (parsed.customPrices && typeof parsed.customPrices === 'object') ? parsed.customPrices : {};
    root.customEvPrices = (parsed.customEvPrices && typeof parsed.customEvPrices === 'object') ? parsed.customEvPrices : {};
    root.gpsAcActive = !!parsed.gpsAcActive;

    const rawAuto = (parsed.autoGps && typeof parsed.autoGps === 'object') ? parsed.autoGps : {};
    const explicitAa = rawAuto.androidAutoExplicit === true;
    root.autoGps = {
      enabled: !!rawAuto.enabled,
      androidAuto: explicitAa ? (rawAuto.androidAuto === true) : false,
      androidAutoExplicit: explicitAa
    };

    root.vehicles = parsed.vehicles.map(normalizeVehicle);
    root.activeVehicleId = root.vehicles.some(v => v.id === parsed.activeVehicleId)
      ? parsed.activeVehicleId
      : (root.vehicles[0] ? root.vehicles[0].id : null);
    root.activeTrip = parsed.activeTrip || null;
    return root;
  }

  /* Safe migration from legacy single-car VW Jetta Garage (nika_jetta_garage_v1) */
  function migrateLegacyJetta(legacy) {
    const makeId = window.GP_UTILS.makeId;
    const odoInt = Math.max(0, Math.round(Number(legacy.odometer || 82867)));
    const odoEx = (typeof legacy.odometerExact === 'number' && !isNaN(legacy.odometerExact)) ? legacy.odometerExact : odoInt;
    const preset = window.GP_DATA.getPresetFor('Volkswagen', 'Jetta');

    const vId = makeId('v_jetta');
    const migratedVehicle = normalizeVehicle({
      id: vId,
      brand: 'Volkswagen',
      model: 'Jetta',
      year: 2016,
      engineType: 'petrol_turbo',
      engineVol: '1.4T',
      transmission: 'ავტომატი',
      unit: 'mi',
      odometer: odoInt,
      odometerExact: odoEx,
      specs: {
        oilSpec: preset.oilSpec,
        coolant: preset.coolant,
        tires: preset.tires,
        tip: preset.tip
      },
      trackers: Array.isArray(legacy.trackers) ? legacy.trackers : undefined,
      deadlines: window.GP_DATA.buildDefaultDeadlines(makeId),
      fuelLogs: Array.isArray(legacy.fuelLogs) ? legacy.fuelLogs : [],
      obdLogs: Array.isArray(legacy.obdLogs) ? legacy.obdLogs : [],
      maintLogs: Array.isArray(legacy.maintLogs) ? legacy.maintLogs : [],
      tripLogs: Array.isArray(legacy.tripLogs) ? legacy.tripLogs : []
    });

    const root = createEmptyRootState();
    root.fontScale = Number(legacy.fontScale || 1.05);
    root.vehicles = [migratedVehicle];
    root.activeVehicleId = vId;
    if (legacy.activeTrip && typeof legacy.activeTrip === 'object') {
      root.activeTrip = Object.assign({ vehicleId: vId }, legacy.activeTrip);
    }
    return root;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.vehicles)) {
          return { state: hydrateRoot(parsed), migrated: false };
        }
      }

      const legacyRaw = localStorage.getItem(LEGACY_KEY);
      if (legacyRaw) {
        const legacyParsed = JSON.parse(legacyRaw);
        if (legacyParsed && typeof legacyParsed === 'object') {
          const migrated = migrateLegacyJetta(legacyParsed);
          saveState(migrated);
          return { state: migrated, migrated: true };
        }
      }
    } catch (e) {
      console.warn('State load fallback:', e);
    }
    return { state: createEmptyRootState(), migrated: false };
  }

  function saveState(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('Storage save error:', e);
    }
  }

  return {
    STORAGE_KEY,
    LEGACY_KEY,
    loadState,
    saveState,
    normalizeVehicle
  };
})();
