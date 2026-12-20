/* ==========================================================================
   Garage PRO — Top 7 Georgian Fuel Stations, 2026 EV Tariffs & Offline Finder
   Real per-station Self-Service tariffs + Personal Loyalty Cards + Offline
   Georgia Fuel & EV Charging Station Finder (Google Maps / Waze navigation)
   Zero system emojis • 100% offline cache fallback • Formal KA/EN copy
   ========================================================================== */

window.GP_PRICES = (function () {
  const CACHE_KEY = 'garage_pro_prices_cache_v3';
  const STATIONS_CACHE_KEY = 'garage_pro_stations_cache_v2';
  const EV_STATIONS_CACHE_KEY = 'garage_pro_ev_stations_cache_v1';

  const FUEL_GRADES = {
    reg: { label: 'რეგულარი 92', labelEn: 'Regular 92', short: '92' },
    prem: { label: 'პრემიუმი 95', labelEn: 'Premium 95', short: '95' },
    sup: { label: 'სუპერი 98', labelEn: 'Super 98', short: '98' },
    diesel: { label: 'ევრო დიზელი', labelEn: 'Euro Diesel', short: 'დიზელი' },
    lpg: { label: 'გაზი (LPG)', labelEn: 'LPG Gas', short: 'LPG' }
  };

  const EV_CHARGERS = [
    { id: 'home', name: 'სახლის დამუხტვა (301+ კვტ·სთ)', nameEn: 'Home Charging (301+ kWh)', color: '#10b981', price: 0.29, isPublic: false },
    { id: 'electrify', name: 'Electrify Georgia (AC/DC)', nameEn: 'Electrify Georgia (AC/DC)', color: '#22c55e', price: 0.60, isPublic: true, queryName: 'Electrify Georgia' },
    { id: 'ac_pub', name: 'საჯარო AC დამუხტვის სადგური', nameEn: 'Public AC Charging Station', color: '#38bdf8', price: 0.65, isPublic: true, queryName: 'EV charging station' },
    { id: 'datene', name: 'Da-Tene (სწრაფი DC)', nameEn: 'Da-Tene (Fast DC)', color: '#a855f7', price: 0.69, isPublic: true, queryName: 'Da-Tene' },
    { id: 'espace', name: 'E-Space (AC/DC)', nameEn: 'E-Space (AC/DC)', color: '#f59e0b', price: 0.75, isPublic: true, queryName: 'E-Space' },
    { id: 'ev_power', name: 'EV Power (სწრაფი DC)', nameEn: 'EV Power (Fast DC)', color: '#06b6d4', price: 0.76, isPublic: true, queryName: 'EV Power' },
    { id: 'ecocars', name: 'EcoCars (სწრაფი DC)', nameEn: 'EcoCars (Fast DC)', color: '#f97316', price: 0.78, isPublic: true, queryName: 'EcoCars' },
    { id: 'mart_ev', name: 'mart EV (სწრაფი DC)', nameEn: 'mart EV (Fast DC)', color: '#3b82f6', price: 0.80, isPublic: true, queryName: 'mart EV' }
  ];

  const HOME_EV_TIERS = [
    { price: 0.20, labelKa: '0.20 ₾ (≤101)', labelEn: '0.20 ₾ (≤101)' },
    { price: 0.24, labelKa: '0.24 ₾ (101–301)', labelEn: '0.24 ₾ (101–301)' },
    { price: 0.29, labelKa: '0.29 ₾ (301+)', labelEn: '0.29 ₾ (301+)' }
  ];

  // Offline bundled snapshot (synced with data/prices.json — includes real selfPrices)
  const FALLBACK_DATA = {
    updatedAt: '2026-12-06',
    source: 'ოფიციალური მიმდინარე ტარიფები (სტანდარტული + თვითმომსახურება)',
    stations: [
      { id: 'connect', name: 'Connect', color: '#a855f7', prices: { reg: 3.70, prem: 3.90, sup: 4.10, diesel: 4.55, lpg: 1.85 }, selfPrices: { reg: 3.50, prem: 3.70, sup: 4.00, diesel: 4.40 } },
      { id: 'portal', name: 'Portal', color: '#38bdf8', prices: { reg: 3.74, prem: 3.94, sup: 4.04, diesel: 4.64, lpg: 1.85 }, selfPrices: { reg: 3.44, prem: 3.64, sup: 3.74, diesel: 4.34 } },
      { id: 'rompetrol', name: 'Rompetrol', color: '#f59e0b', prices: { reg: 3.91, prem: 4.12, sup: 4.52, diesel: 4.89, lpg: 1.90 }, selfPrices: { reg: 3.81, prem: 4.02, sup: 4.42, diesel: 4.79 } },
      { id: 'gulf', name: 'Gulf', color: '#f97316', prices: { reg: 3.89, prem: 4.09, sup: 4.49, diesel: 4.69, lpg: 1.90 }, selfPrices: { reg: 3.79, prem: 3.99, sup: 4.39, diesel: 4.59 } },
      { id: 'socar', name: 'Socar', color: '#10b981', prices: { reg: 3.88, prem: 4.17, sup: 4.50, diesel: 4.80, lpg: 2.09 }, selfPrices: null },
      { id: 'wissol', name: 'Wissol', color: '#3b82f6', prices: { reg: 3.93, prem: 4.19, sup: 4.53, diesel: 4.82, lpg: 1.90 }, selfPrices: { reg: 3.78, prem: 4.09, sup: 4.43, diesel: 4.62 } },
      { id: 'lukoil', name: 'Lukoil', color: '#ef4444', prices: { reg: 3.87, prem: 4.12, sup: 4.48, diesel: 4.80, lpg: 1.90 }, selfPrices: null }
    ]
  };

  let priceData = loadCachedPrices();
  let stationsDb = loadCachedStationsDb();
  let stationsDbPromise = null;
  let evStationsDb = loadCachedEvStationsDb();
  let evStationsDbPromise = null;
  let pendingNearestLookup = null; // { kind: 'fuel' | 'ev', id: string }
  let customConsOverride = null;
  let syncing = false;

  function isEn() {
    return !!(window.GP_I18N && window.GP_I18N.isEn());
  }

  function mergeWithFallback(incoming) {
    if (!incoming || !Array.isArray(incoming.stations)) return JSON.parse(JSON.stringify(FALLBACK_DATA));
    const fbMap = {};
    FALLBACK_DATA.stations.forEach(s => { fbMap[s.id] = s; });
    const mergedStations = incoming.stations.map(s => {
      const fb = fbMap[s.id] || {};
      return Object.assign({}, fb, s, {
        prices: Object.assign({}, fb.prices || {}, s.prices || {}),
        selfPrices: s.selfPrices !== undefined ? s.selfPrices : (fb.selfPrices || null)
      });
    });
    return {
      updatedAt: incoming.updatedAt || FALLBACK_DATA.updatedAt,
      source: incoming.source || FALLBACK_DATA.source,
      stations: mergedStations
    };
  }

  function loadCachedPrices() {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && Array.isArray(p.stations) && p.stations.length >= 5) return mergeWithFallback(p);
      }
    } catch (e) {}
    return JSON.parse(JSON.stringify(FALLBACK_DATA));
  }

  function saveCachedPrices(data) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(data));
    } catch (e) {}
  }

  function loadCachedStationsDb() {
    try {
      // Purge v1 cache that could contain mojibake strings from older build
      localStorage.removeItem('garage_pro_stations_cache_v1');
      const raw = localStorage.getItem(STATIONS_CACHE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && Array.isArray(p.stations) && p.stations.length > 0) return p;
      }
    } catch (e) {}
    return null;
  }

  async function loadStationsDb() {
    if (stationsDb && Array.isArray(stationsDb.stations) && stationsDb.stations.length > 0) {
      return stationsDb;
    }
    if (stationsDbPromise) return stationsDbPromise;
    stationsDbPromise = (async () => {
      try {
        const res = await fetch('./data/stations.json');
        if (res.ok) {
          const json = await res.json();
          if (json && Array.isArray(json.stations) && json.stations.length > 0) {
            stationsDb = json;
            try { localStorage.setItem(STATIONS_CACHE_KEY, JSON.stringify(json)); } catch (e) {}
            return stationsDb;
          }
        }
      } catch (e) {}
      return stationsDb || { stations: [] };
    })();
    const result = await stationsDbPromise;
    stationsDbPromise = null;
    return result;
  }

  function loadCachedEvStationsDb() {
    try {
      const raw = localStorage.getItem(EV_STATIONS_CACHE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && Array.isArray(p.stations) && p.stations.length > 0) return p;
      }
    } catch (e) {}
    return null;
  }

  async function loadEvStationsDb() {
    if (evStationsDb && Array.isArray(evStationsDb.stations) && evStationsDb.stations.length > 0) {
      return evStationsDb;
    }
    if (evStationsDbPromise) return evStationsDbPromise;
    evStationsDbPromise = (async () => {
      try {
        const res = await fetch('./data/ev-stations.json');
        if (res.ok) {
          const json = await res.json();
          if (json && Array.isArray(json.stations) && json.stations.length > 0) {
            evStationsDb = json;
            try { localStorage.setItem(EV_STATIONS_CACHE_KEY, JSON.stringify(json)); } catch (e) {}
            return evStationsDb;
          }
        }
      } catch (e) {}
      return evStationsDb || { stations: [] };
    })();
    const result = await evStationsDbPromise;
    evStationsDbPromise = null;
    return result;
  }

  function getPriceData() {
    return priceData;
  }

  function clearCustomCons() {
    customConsOverride = null;
  }

  function setCustomCons(val) {
    const n = parseFloat(val);
    customConsOverride = (!isNaN(n) && n > 0) ? n : null;
  }

  async function syncPrices(manualClick) {
    if (syncing) return;
    syncing = true;
    const IC = window.GP_ICONS;
    const btn = document.getElementById('syncPricesBtn');
    if (btn && manualClick) {
      btn.innerHTML = isEn() ? 'Loading...' : 'იტვირთება...';
      btn.disabled = true;
    }

    const urls = [];
    const cfgUrl = (window.GP_PRICES_CONFIG && window.GP_PRICES_CONFIG.remoteUrl) || '';
    if (cfgUrl) urls.push(cfgUrl + (cfgUrl.includes('?') ? '&' : '?') + 't=' + Date.now());
    urls.push('./data/prices.json?t=' + Date.now());

    let loaded = null;
    for (const u of urls) {
      try {
        const res = await fetch(u, { cache: 'no-store' });
        if (res.ok) {
          const json = await res.json();
          if (json && Array.isArray(json.stations) && json.stations.length >= 5) {
            loaded = mergeWithFallback(json);
            break;
          }
        }
      } catch (e) {}
    }

    // Warm offline station databases in parallel (non-blocking)
    loadStationsDb().catch(() => {});
    loadEvStationsDb().catch(() => {});

    syncing = false;
    if (btn) {
      btn.innerHTML = IC.refresh(13) + (isEn() ? ' Refresh' : ' განახლება');
      btn.disabled = false;
    }

    if (loaded) {
      priceData = loaded;
      saveCachedPrices(loaded);
      if (manualClick) {
        window.GP_UTILS.showToast(isEn() ? 'Fuel prices updated for 7 chains' : '7 ავტოგასამართი ქსელის ფასები განახლდა');
      }
      if (window.GP_APP && typeof window.GP_APP.renderFuelTab === 'function') {
        window.GP_APP.renderFuelTab();
      }
    } else if (manualClick) {
      window.GP_UTILS.showToast(isEn() ? 'Offline mode — showing last saved prices' : 'ოფლაინ რეჟიმი — ნაჩვენებია ბოლო შენახული ფასები');
    }
  }

  function getStationCardDiscount(stationId) {
    const app = window.GP_APP;
    if (!app || !app.state || !app.state.stationDiscounts) return 0;
    const val = Number(app.state.stationDiscounts[stationId] || 0);
    return (!isNaN(val) && val > 0) ? val : 0;
  }

  function countActiveCardDiscounts() {
    const app = window.GP_APP;
    if (!app || !app.state || !app.state.stationDiscounts) return 0;
    return Object.values(app.state.stationDiscounts).filter(v => Number(v) > 0).length;
  }

  function resolveStationPricing(st, grade, mode) {
    const app = window.GP_APP;
    const key = st.id + '|' + grade;
    const hasCustom = app && app.state && app.state.customPrices && typeof app.state.customPrices[key] === 'number';
    const stdPrice = Number((st.prices && st.prices[grade]) || 3.90);
    const cardDisc = getStationCardDiscount(st.id);

    if (hasCustom) {
      return {
        effP: Math.max(0.5, Number(app.state.customPrices[key].toFixed(2))),
        tag: isEn() ? 'Custom' : 'ხელით მითითებული',
        tagMuted: false,
        isCustom: true,
        hasCard: cardDisc > 0
      };
    }

    if (mode === 'self') {
      const sp = st.selfPrices && typeof st.selfPrices[grade] === 'number' ? Number(st.selfPrices[grade]) : null;
      if (sp !== null && sp > 0) {
        const diff = Math.max(0, stdPrice - sp);
        return {
          effP: Number(sp.toFixed(2)),
          tag: diff >= 0.01
            ? ((isEn() ? 'Self −' : 'თვითმომს. −') + diff.toFixed(2) + ' ₾')
            : (isEn() ? 'Self-Service' : 'თვითმომსახურება'),
          tagMuted: false,
          isCustom: false,
          hasCard: cardDisc > 0
        };
      }
      if (cardDisc > 0) {
        return {
          effP: Math.max(0.5, Number((stdPrice - cardDisc).toFixed(2))),
          tag: (isEn() ? 'Card −' : 'ბარათი −') + cardDisc.toFixed(2) + ' ₾',
          tagMuted: false,
          isCustom: false,
          hasCard: true
        };
      }
      return {
        effP: Number(stdPrice.toFixed(2)),
        tag: isEn() ? 'Standard' : 'სტანდარტული',
        tagMuted: true,
        isCustom: false,
        hasCard: false
      };
    }

    if (cardDisc > 0) {
      return {
        effP: Math.max(0.5, Number((stdPrice - cardDisc).toFixed(2))),
        tag: (isEn() ? 'Card −' : 'ბარათი −') + cardDisc.toFixed(2) + ' ₾',
        tagMuted: false,
        isCustom: false,
        hasCard: true
      };
    }

    return {
      effP: Number(stdPrice.toFixed(2)),
      tag: '',
      tagMuted: false,
      isCustom: false,
      hasCard: false
    };
  }

  /* Helper for Refuels form: auto-calculate effective unit price for a chosen station name or id */
  function getStationUnitPrice(stationNameOrId, grade, mode) {
    const app = window.GP_APP;
    const g = grade || (app && app.state && app.state.fuelCalc && app.state.fuelCalc.grade) || 'prem';
    const m = mode || (app && app.state && app.state.fuelCalc && app.state.fuelCalc.mode) || 'std';
    const stations = priceData.stations || FALLBACK_DATA.stations;
    const q = String(stationNameOrId || '').trim().toLowerCase();
    const st = stations.find(s => s.id === q || s.name.toLowerCase() === q);
    if (!st) return null;
    const pr = resolveStationPricing(st, g, m);
    return pr ? pr.effP : null;
  }

  function getEvChargerUnitPrice(chargerNameOrId) {
    const q = String(chargerNameOrId || '').trim().toLowerCase();
    if (!q || q === 'სხვა' || q === 'other') return null;
    const mappedId = q === 'e-space / ev' ? 'espace' : q;
    const ch = EV_CHARGERS.find(c =>
      c.id === mappedId ||
      c.name.toLowerCase() === q ||
      c.nameEn.toLowerCase() === q ||
      (c.queryName && c.queryName.toLowerCase() === q)
    );
    if (!ch) return null;
    const app = window.GP_APP;
    const customMap = (app && app.state && app.state.customEvPrices) || {};
    const custom = Number(customMap[ch.id]);
    if (!isNaN(custom) && custom > 0) return Number(custom.toFixed(2));
    return Number(ch.price.toFixed(2));
  }

  /* ==================== OFFLINE NEAREST FUEL STATION FINDER ==================== */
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

  function openExternalUrl(url) {
    try {
      if (window.GarageProNative && typeof window.GarageProNative.openExternalUrl === 'function') {
        window.GarageProNative.openExternalUrl(url);
        return;
      }
    } catch (e) {}
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  function getDefaultNavigator() {
    const app = window.GP_APP;
    const val = app && app.state && app.state.defaultNavigator;
    return ['yandex', 'gmaps', 'waze'].includes(val) ? val : 'gmaps';
  }

  function navigateToStation(lat, lng, provider) {
    const la = Number(lat);
    const lo = Number(lng);
    if (isNaN(la) || isNaN(lo)) return;
    const p = provider || getDefaultNavigator();
    if (p === 'yandex') {
      openExternalUrl('https://yandex.com/maps/?rtext=~' + la.toFixed(6) + ',' + lo.toFixed(6) + '&rtt=auto');
      return;
    }
    if (p === 'waze') {
      openExternalUrl('https://waze.com/ul?ll=' + la.toFixed(6) + ',' + lo.toFixed(6) + '&navigate=yes');
      return;
    }
    openExternalUrl('https://www.google.com/maps/dir/?api=1&destination=' + la.toFixed(6) + ',' + lo.toFixed(6) + '&travelmode=driving');
  }

  function buildNavButtonsHtml(lat, lng) {
    const la = Number(lat);
    const lo = Number(lng);
    const defNav = getDefaultNavigator();
    const list = [
      { id: 'yandex', label: 'Yandex', dot: '#fc3f1d' },
      { id: 'gmaps',  label: 'Google', dot: '#34a853' },
      { id: 'waze',   label: 'Waze',   dot: '#33ccff' }
    ].sort((a, b) => (a.id === defNav ? -1 : (b.id === defNav ? 1 : 0)));

    return `
      <div class="nav3-grid">
        ${list.map(item => {
          const isDef = item.id === defNav;
          return `
            <button type="button" class="nav3-btn ${isDef ? 'is-default' : ''}" onclick="window.GP_PRICES.navigateToStation(${la}, ${lo}, '${item.id}')">
              <span class="nav3-dot" style="background:${item.dot};"></span>
              <span>${item.label}</span>
              ${isDef ? '<span class="nav3-star" aria-hidden="true">★</span>' : ''}
            </button>
          `;
        }).join('')}
      </div>
    `;
  }

  function openBrandSearchOnMaps(brandName, userLat, userLng) {
    const q = encodeURIComponent(String(brandName || 'Fuel') + ' gas station');
    if (typeof userLat === 'number' && typeof userLng === 'number' && !isNaN(userLat) && !isNaN(userLng)) {
      openExternalUrl('https://www.google.com/maps/search/' + q + '/@' + userLat.toFixed(5) + ',' + userLng.toFixed(5) + ',13z');
      return;
    }
    openExternalUrl('https://www.google.com/maps/search/?api=1&query=' + q);
  }

  function openEvSearchOnMaps(queryName, userLat, userLng) {
    const raw = String(queryName || 'EV charging station').trim();
    const qStr = /charging/i.test(raw) ? raw : (raw + ' EV charging station');
    const q = encodeURIComponent(qStr);
    if (typeof userLat === 'number' && typeof userLng === 'number' && !isNaN(userLat) && !isNaN(userLng)) {
      openExternalUrl('https://www.google.com/maps/search/' + q + '/@' + userLat.toFixed(5) + ',' + userLng.toFixed(5) + ',13z');
      return;
    }
    openExternalUrl('https://www.google.com/maps/search/?api=1&query=' + q);
  }

  function formatDistLabel(km) {
    const en = isEn();
    if (km < 1) return Math.round(km * 1000) + (en ? ' m' : ' მ');
    return (km < 10 ? km.toFixed(1) : Math.round(km)) + (en ? ' km' : ' კმ');
  }

  function getNativeLastLocationFallback() {
    try {
      if (window.GarageProNative && typeof window.GarageProNative.getLastKnownForegroundLocation === 'function') {
        const raw = window.GarageProNative.getLastKnownForegroundLocation();
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed.lat === 'number' && typeof parsed.lng === 'number' && isFinite(parsed.lat) && isFinite(parsed.lng)) {
            return { lat: parsed.lat, lng: parsed.lng };
          }
        }
      }
    } catch (e) {}
    return null;
  }

  function getForegroundPositionOnce() {
    return new Promise((resolve, reject) => {
      if (!('geolocation' in navigator)) {
        const fb = getNativeLastLocationFallback();
        if (fb) { resolve(fb); return; }
        reject(new Error('unsupported'));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        pos => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        err => {
          const fb = getNativeLastLocationFallback();
          if (fb && !(err && err.code === 1)) {
            resolve(fb);
            return;
          }
          reject(err);
        },
        { enableHighAccuracy: true, timeout: 7500, maximumAge: 60000 }
      );
    });
  }

  function formatStationLocation(s, en) {
    let addr = String(s.address || '').trim();
    if (/^[\d\s\-/]+$/.test(addr)) addr = '';
    const city = String(s.city || '').trim();
    let place = '';
    if (window.GP_DISTRICTS && typeof window.GP_DISTRICTS.resolvePlace === 'function') {
      const resolved = window.GP_DISTRICTS.resolvePlace(s.lat, s.lng);
      if (resolved) place = en ? resolved.en : resolved.ka;
    }
    if (addr && city) {
      if (addr.toLowerCase().includes(city.toLowerCase())) return addr;
      return addr + ', ' + city;
    }
    if (addr) {
      if (place && !addr.toLowerCase().includes(place.toLowerCase())) return addr + ', ' + place;
      return addr;
    }
    if (city) {
      if (place && !city.toLowerCase().includes(place.toLowerCase()) && !place.toLowerCase().includes(city.toLowerCase())) {
        return place + ', ' + city;
      }
      return city;
    }
    return place || (en ? 'Georgia' : 'საქართველო');
  }

  function formatStationTitle(s, stMeta, en) {
    const nm = String(s.name || '').trim();
    if (!nm) return stMeta.name;
    if (en && /[\u10A0-\u10FF]/.test(nm) && nm.length <= 14) {
      return stMeta.name;
    }
    return nm;
  }

  function requestNearestLocationPermission() {
    try {
      if (window.GarageProNative && typeof window.GarageProNative.requestForegroundLocationOnly === 'function') {
        window.GarageProNative.requestForegroundLocationOnly();
        return;
      }
    } catch (e) {}
    if (pendingNearestLookup) {
      const lookup = pendingNearestLookup;
      pendingNearestLookup = null;
      if (lookup.kind === 'ev') openNearestEvStationsModal(lookup.id);
      else openNearestStationsModal(lookup.id);
    }
  }

  function openAppLocationSettings() {
    try {
      if (window.GarageProNative && typeof window.GarageProNative.openAppLocationSettings === 'function') {
        window.GarageProNative.openAppLocationSettings();
      }
    } catch (e) {}
  }

  function openDeviceLocationSettings() {
    try {
      if (window.GarageProNative && typeof window.GarageProNative.openDeviceLocationSettings === 'function') {
        window.GarageProNative.openDeviceLocationSettings();
      }
    } catch (e) {}
  }

  function onNativeLocationPermissionResult(granted) {
    if (window.GP_RADAR && typeof window.GP_RADAR.onNativeLocationPermissionResult === 'function') {
      window.GP_RADAR.onNativeLocationPermissionResult(granted);
    }
    const lookup = pendingNearestLookup;
    if (!lookup || !lookup.id) return;
    if (granted) {
      pendingNearestLookup = null;
      if (lookup.kind === 'ev') openNearestEvStationsModal(lookup.id);
      else openNearestStationsModal(lookup.id);
      return;
    }
    if (lookup.kind === 'ev') {
      const chMeta = EV_CHARGERS.find(c => c.id === lookup.id) || {
        id: 'all',
        name: 'საჯარო დამუხტვის სადგურები',
        nameEn: 'Public Charging Stations',
        color: '#10b981',
        queryName: 'EV charging station'
      };
      renderNearestEvResultsModal(chMeta, null, evStationsDb, 'denied');
      return;
    }
    const stations = priceData.stations || FALLBACK_DATA.stations;
    const stMeta = stations.find(s => s.id === lookup.id) || { id: lookup.id, name: lookup.id, color: 'var(--accent)' };
    const app = window.GP_APP;
    const mode = (app && app.state && app.state.fuelCalc && app.state.fuelCalc.mode) || 'std';
    renderNearestResultsModal(stMeta, mode, null, stationsDb, 'denied');
  }

  function renderNearestResultsModal(stMeta, mode, userPos, db, errReason) {
    const U = window.GP_UTILS;
    const IC = window.GP_ICONS;
    const en = isEn();
    const isNative = !!(window.GarageProNative && typeof window.GarageProNative.isAvailable === 'function' && window.GarageProNative.isAvailable());
    const allBrand = (db && Array.isArray(db.stations) ? db.stations : []).filter(s => s.brand === stMeta.id);

    const title = en
      ? ('Nearest ' + stMeta.name + ' Stations')
      : ('უახლოესი ' + stMeta.name + ' სადგურები');

    let bodyHtml = '';
    if (userPos && allBrand.length > 0) {
      let pool = allBrand;
      let fallbackNote = '';
      if (mode === 'self') {
        const selfOnly = allBrand.filter(s => s.self === true);
        if (selfOnly.length > 0) {
          pool = selfOnly;
        } else {
          fallbackNote = en
            ? 'No self-service station is tagged nearby for this brand — showing the nearest standard stations.'
            : 'ამ ქსელის თვითმომსახურების სადგური მახლობლად არ მოიძებნა — ნაჩვენებია ყველა უახლოესი სადგური.';
        }
      }

      const ranked = pool.map(s => ({
        ...s,
        distKm: haversineKm(userPos.lat, userPos.lng, Number(s.lat), Number(s.lng))
      })).sort((a, b) => a.distKm - b.distKm);

      // If self-service pool exists but closest self-service is > 40km away, fall back to all brand stations with clear note
      let top3 = ranked.slice(0, 3);
      if (mode === 'self' && !fallbackNote && top3.length > 0 && top3[0].distKm > 40) {
        fallbackNote = en
          ? 'No self-service station found within 40 km — showing the nearest stations of this chain.'
          : '40 კმ რადიუსში თვითმომსახურების სადგური არ მოიძებნა — ნაჩვენებია ამ ქსელის ყველა უახლოესი სადგური.';
        top3 = allBrand.map(s => ({
          ...s,
          distKm: haversineKm(userPos.lat, userPos.lng, Number(s.lat), Number(s.lng))
        })).sort((a, b) => a.distKm - b.distKm).slice(0, 3);
      }

      bodyHtml = `
        ${fallbackNote ? `<div class="info-strip" style="margin-bottom:10px;padding:8px 10px;font-size:11.5px;">${U.esc(fallbackNote)}</div>` : ''}
        <div class="nearest-list">
          ${top3.map((s, i) => {
            const addrLine = formatStationLocation(s, en);
            const titleLine = formatStationTitle(s, stMeta, en);
            return `
              <div class="nearest-item">
                <div class="nearest-item-top">
                  <div style="min-width:0;flex:1;">
                    <div class="nearest-name">
                      <span class="nearest-rank">${i + 1}</span>
                      <span>${U.esc(titleLine)}</span>
                      ${s.self ? `<span class="badge badge-ok" style="font-size:9.5px;padding:1px 6px;">${en ? 'Self' : 'თვითმომს.'}</span>` : ''}
                    </div>
                    <div class="nearest-addr">${U.esc(addrLine)}</div>
                  </div>
                  <div class="nearest-dist tnum">${U.esc(formatDistLabel(s.distKm))}</div>
                </div>
                <div class="nearest-actions">
                  ${buildNavButtonsHtml(s.lat, s.lng)}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    } else {
      const msg = errReason === 'gps_off'
        ? (en
          ? 'Device Location (GPS) is turned off. Turn on Location to calculate distances to nearby stations, or view them directly on Google Maps.'
          : 'მოწყობილობაზე ლოკაცია (GPS) გამორთულია. ჩართეთ GPS უახლოესი სადგურების საპოვნელად ან გახსენით Google Maps პირდაპირ.')
        : (errReason === 'denied'
          ? (en
            ? 'Location permission was not granted. Allow Location access in device settings to find nearby stations, or open Google Maps directly.'
            : 'ლოკაციაზე წვდომა არ არის დაშვებული. დაუშვით ლოკაცია მოწყობილობის პარამეტრებში ან გახსენით Google Maps პირდაპირ.')
          : (en
            ? 'Could not determine your current GPS position right now. Make sure Location is enabled or view stations directly on Google Maps.'
            : 'მიმდინარე GPS კოორდინატების განსაზღვრა ვერ მოხერხდა. შეამოწმეთ, ჩართულია თუ არა ლოკაცია, ან იხილეთ სადგურები Google Maps-ზე.'));

      bodyHtml = `
        <div class="info-strip" style="margin-bottom:12px;padding:10px 12px;line-height:1.5;font-size:12.5px;">
          ${U.esc(msg)}
        </div>
        ${isNative && errReason === 'gps_off' ? `
          <button type="button" class="btn btn-cyan btn-sm" style="width:100%;margin-bottom:8px;" onclick="window.GP_PRICES.openDeviceLocationSettings()">
            ${IC.mapPin(13)} ${en ? 'Turn on GPS' : 'GPS-ის ჩართვა'}
          </button>
        ` : ''}
        ${isNative && errReason === 'denied' ? `
          <button type="button" class="btn btn-cyan btn-sm" style="width:100%;margin-bottom:8px;" onclick="window.GP_PRICES.openAppLocationSettings()">
            ${IC.settings(13)} ${en ? 'Open App Settings' : 'პარამეტრების გახსნა'}
          </button>
        ` : ''}
        <button type="button" class="btn btn-ghost btn-sm" style="width:100%;margin-bottom:8px;" onclick="window.GP_PRICES.openNearestStationsModal('${U.esc(stMeta.id)}')">
          ${IC.refresh(13)} ${en ? 'Try GPS again' : 'ხელახლა ცდა'}
        </button>
      `;
    }

    const latArg = userPos ? userPos.lat : 'null';
    const lngArg = userPos ? userPos.lng : 'null';

    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title"><span class="station-dot" style="background:${stMeta.color};"></span> ${U.esc(title)}</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>
      ${bodyHtml}
      <div class="modal-actions" style="margin-top:10px;flex-direction:column;gap:8px;">
        <button type="button" class="btn btn-ghost" style="width:100%;" onclick="window.GP_PRICES.openBrandSearchOnMaps('${U.esc(stMeta.name)}', ${latArg}, ${lngArg})">
          ${IC.externalLink(14)} ${en ? 'View all on Google Maps' : 'ყველას ნახვა Google Maps-ზე'}
        </button>
      </div>
      <div style="text-align:center;font-size:10px;color:var(--muted);margin-top:8px;opacity:0.85;">
        ${en ? 'Station locations: © OpenStreetMap contributors' : 'სადგურების რუკის მონაცემები: © OpenStreetMap contributors'}
      </div>
    `);
  }

  async function openNearestStationsModal(brandId, ev) {
    if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation();
    const U = window.GP_UTILS;
    const IC = window.GP_ICONS;
    const app = window.GP_APP;
    const en = isEn();
    const stations = priceData.stations || FALLBACK_DATA.stations;
    const stMeta = stations.find(s => s.id === brandId) || { id: brandId, name: brandId, color: 'var(--accent)' };
    const mode = (app && app.state && app.state.fuelCalc && app.state.fuelCalc.mode) || 'std';

    // Strict foreground-only Location check on Native Android — NEVER triggers ACCESS_BACKGROUND_LOCATION
    const native = window.GarageProNative;
    if (native && typeof native.hasForegroundLocationPermission === 'function') {
      if (!native.hasForegroundLocationPermission()) {
        pendingNearestLookup = { kind: 'fuel', id: stMeta.id };
        U.openModal(`
          <div class="modal-head">
            <h3 class="modal-title">${IC.mapPin(17)} ${en ? 'Location Access Required' : 'ლოკაციაზე წვდომა'}</h3>
            <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
          </div>
          <p class="modal-sub" style="line-height:1.55;">
            ${en
              ? ('To find the nearest ' + U.esc(stMeta.name) + ' stations and calculate exact distances, Garage PRO needs foreground location access (only while using the app). Your coordinates stay 100% on your device.')
              : ('უახლოესი ' + U.esc(stMeta.name) + ' ავტოგასამართი სადგურების საპოვნელად და მანძილის გამოსათვლელად საჭიროა მიმდინარე ლოკაციაზე წვდომა (მხოლოდ აპლიკაციის გამოყენებისას). კოორდინატები მუშავდება მხოლოდ თქვენს მოწყობილობაზე.')}
          </p>
          <div class="modal-actions" style="flex-direction:column;gap:8px;margin-top:12px;">
            <button type="button" class="btn btn-cyan" style="width:100%;" onclick="window.GP_PRICES.requestNearestLocationPermission()">
              ${IC.mapPin(15)} ${en ? 'Allow Location Access' : 'ლოკაციის დაშვება'}
            </button>
            <button type="button" class="btn btn-ghost" style="width:100%;" onclick="window.GP_PRICES.openBrandSearchOnMaps('${U.esc(stMeta.name)}', null, null)">
              ${IC.externalLink(14)} ${en ? 'View all on Google Maps' : 'ყველას ნახვა Google Maps-ზე'}
            </button>
          </div>
        `);
        return;
      }
      if (typeof native.isLocationServiceEnabled === 'function' && !native.isLocationServiceEnabled()) {
        const dbEarly = await loadStationsDb();
        renderNearestResultsModal(stMeta, mode, null, dbEarly, 'gps_off');
        return;
      }
    }

    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.mapPin(17)} ${U.esc(en ? ('Finding nearest ' + stMeta.name) : ('იძებნება უახლოესი ' + stMeta.name))}</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>
      <div style="text-align:center;padding:22px 10px;color:var(--muted);font-size:13px;">
        ${en ? 'Determining your current location...' : 'მიმდინარე ლოკაციის განსაზღვრა...'}
      </div>
    `);

    const dbPromise = loadStationsDb();
    let userPos = null;
    let errReason = '';
    try {
      userPos = await getForegroundPositionOnce();
    } catch (err) {
      errReason = (err && err.code === 1) ? 'denied' : 'unavailable';
    }
    const db = await dbPromise;
    renderNearestResultsModal(stMeta, mode, userPos, db, errReason);
  }

  /* ==================== OFFLINE NEAREST EV CHARGING STATION FINDER ==================== */
  function formatEvChargerSpecBadge(s) {
    const t = String(s.chargerType || '').toLowerCase();
    const typeLbl = t === 'dc' ? 'DC' : (t === 'ac' ? 'AC' : (t === 'both' ? 'AC/DC' : ''));
    const kw = (typeof s.powerKw === 'number' && !isNaN(s.powerKw) && s.powerKw > 0)
      ? (Math.round(s.powerKw) + ' kW')
      : '';
    if (typeLbl && kw) return typeLbl + ' • ' + kw;
    return typeLbl || kw;
  }

  function renderNearestEvResultsModal(chMeta, userPos, db, errReason) {
    const U = window.GP_UTILS;
    const IC = window.GP_ICONS;
    const en = isEn();
    const isNative = !!(window.GarageProNative && typeof window.GarageProNative.isAvailable === 'function' && window.GarageProNative.isAvailable());
    const allEv = (db && Array.isArray(db.stations)) ? db.stations : [];

    const modalTitle = en ? 'Nearest Charging Stations' : 'უახლოესი დამუხტვის სადგურები';
    const subNetworkLabel = chMeta && chMeta.id !== 'all' ? (en ? chMeta.nameEn : chMeta.name) : '';

    let bodyHtml = '';
    if (userPos && allEv.length > 0) {
      let pool = allEv;
      let fallbackNote = '';

      if (chMeta && chMeta.id === 'ac_pub') {
        pool = allEv.filter(s => s.chargerType === 'ac' || s.chargerType === 'both');
      } else if (chMeta && chMeta.id && chMeta.id !== 'all') {
        pool = allEv.filter(s => s.network === chMeta.id);
      }

      let ranked = pool.map(s => ({
        ...s,
        distKm: haversineKm(userPos.lat, userPos.lng, Number(s.lat), Number(s.lng))
      })).sort((a, b) => a.distKm - b.distKm);

      if (chMeta && chMeta.id !== 'all' && (ranked.length === 0 || ranked[0].distKm > 40)) {
        fallbackNote = en
          ? 'No charging station for this network was found nearby — showing all nearest public charging stations.'
          : 'ამ ქსელის დამუხტვის სადგური მახლობლად არ მოიძებნა — ნაჩვენებია ყველა უახლოესი საჯარო დამუხტვის სადგური.';
        ranked = allEv.map(s => ({
          ...s,
          distKm: haversineKm(userPos.lat, userPos.lng, Number(s.lat), Number(s.lng))
        })).sort((a, b) => a.distKm - b.distKm);
      }

      const top3 = ranked.slice(0, 3);

      bodyHtml = `
        ${subNetworkLabel ? `<div style="font-size:11.5px;color:var(--muted);margin:-4px 0 10px;">${U.esc(subNetworkLabel)}</div>` : ''}
        ${fallbackNote ? `<div class="info-strip" style="margin-bottom:10px;padding:8px 10px;font-size:11.5px;">${U.esc(fallbackNote)}</div>` : ''}
        <div class="nearest-list">
          ${top3.map((s, i) => {
            const addrLine = formatStationLocation(s, en);
            const specBadge = formatEvChargerSpecBadge(s);
            const connStr = Array.isArray(s.connectors) && s.connectors.length > 0
              ? s.connectors.slice(0, 3).join(', ')
              : (typeof s.connectors === 'string' && s.connectors.trim() ? s.connectors.trim() : '');
            const metaLine = connStr ? (addrLine + ' • ' + connStr) : addrLine;
            return `
              <div class="nearest-item">
                <div class="nearest-item-top">
                  <div style="min-width:0;flex:1;">
                    <div class="nearest-name">
                      <span class="nearest-rank">${i + 1}</span>
                      <span>${U.esc(s.name || 'EV Charging Station')}</span>
                      ${specBadge ? `<span class="badge badge-info tnum" style="font-size:9.5px;padding:1px 6px;">${U.esc(specBadge)}</span>` : ''}
                    </div>
                    <div class="nearest-addr">${U.esc(metaLine)}</div>
                  </div>
                  <div class="nearest-dist tnum">${U.esc(formatDistLabel(s.distKm))}</div>
                </div>
                <div class="nearest-actions">
                  ${buildNavButtonsHtml(s.lat, s.lng)}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    } else {
      const msg = errReason === 'gps_off'
        ? (en
          ? 'Device Location (GPS) is turned off. Turn on Location to calculate distances to nearby charging stations, or view them directly on Google Maps.'
          : 'მოწყობილობაზე ლოკაცია (GPS) გამორთულია. ჩართეთ GPS უახლოესი დამუხტვის სადგურების საპოვნელად ან გახსენით Google Maps პირდაპირ.')
        : (errReason === 'denied'
          ? (en
            ? 'Location permission was not granted. Allow Location access in device settings to find nearby charging stations, or open Google Maps directly.'
            : 'ლოკაციაზე წვდომა არ არის დაშვებული. დაუშვით ლოკაცია მოწყობილობის პარამეტრებში ან გახსენით Google Maps პირდაპირ.')
          : (en
            ? 'Could not determine your current GPS position right now. Make sure Location is enabled or view charging stations directly on Google Maps.'
            : 'მიმდინარე GPS კოორდინატების განსაზღვრა ვერ მოხერხდა. შეამოწმეთ, ჩართულია თუ არა ლოკაცია, ან იხილეთ სადგურები Google Maps-ზე.'));

      bodyHtml = `
        <div class="info-strip" style="margin-bottom:12px;padding:10px 12px;line-height:1.5;font-size:12.5px;">
          ${U.esc(msg)}
        </div>
        ${isNative && errReason === 'gps_off' ? `
          <button type="button" class="btn btn-cyan btn-sm" style="width:100%;margin-bottom:8px;" onclick="window.GP_PRICES.openDeviceLocationSettings()">
            ${IC.mapPin(13)} ${en ? 'Turn on GPS' : 'GPS-ის ჩართვა'}
          </button>
        ` : ''}
        ${isNative && errReason === 'denied' ? `
          <button type="button" class="btn btn-cyan btn-sm" style="width:100%;margin-bottom:8px;" onclick="window.GP_PRICES.openAppLocationSettings()">
            ${IC.settings(13)} ${en ? 'Open App Settings' : 'პარამეტრების გახსნა'}
          </button>
        ` : ''}
        <button type="button" class="btn btn-ghost btn-sm" style="width:100%;margin-bottom:8px;" onclick="window.GP_PRICES.openNearestEvStationsModal('${U.esc(chMeta.id)}')">
          ${IC.refresh(13)} ${en ? 'Try GPS again' : 'ხელახლა ცდა'}
        </button>
      `;
    }

    const latArg = userPos ? userPos.lat : 'null';
    const lngArg = userPos ? userPos.lng : 'null';
    const searchQuery = (chMeta && chMeta.queryName) ? chMeta.queryName : 'EV charging station';

    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title"><span class="station-dot" style="background:${chMeta.color || '#10b981'};"></span> ${U.esc(modalTitle)}</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>
      ${bodyHtml}
      <div class="modal-actions" style="margin-top:10px;flex-direction:column;gap:8px;">
        <button type="button" class="btn btn-ghost" style="width:100%;" onclick="window.GP_PRICES.openEvSearchOnMaps('${U.esc(searchQuery)}', ${latArg}, ${lngArg})">
          ${IC.externalLink(14)} ${en ? 'View all on Google Maps' : 'ყველას ნახვა Google Maps-ზე'}
        </button>
      </div>
      <div style="text-align:center;font-size:10px;color:var(--muted);margin-top:8px;opacity:0.85;">
        ${en ? 'Station locations: © OpenStreetMap contributors' : 'სადგურების რუკის მონაცემები: © OpenStreetMap contributors'}
      </div>
    `);
  }

  async function openNearestEvStationsModal(chargerId, ev) {
    if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation();
    const U = window.GP_UTILS;
    const IC = window.GP_ICONS;
    const en = isEn();

    const found = EV_CHARGERS.find(c => c.id === chargerId && c.isPublic);
    const chMeta = found || {
      id: 'all',
      name: 'საჯარო დამუხტვის სადგურები',
      nameEn: 'Public Charging Stations',
      color: '#10b981',
      queryName: 'EV charging station'
    };

    // Strict foreground-only Location check on Native Android — NEVER triggers ACCESS_BACKGROUND_LOCATION
    const native = window.GarageProNative;
    if (native && typeof native.hasForegroundLocationPermission === 'function') {
      if (!native.hasForegroundLocationPermission()) {
        pendingNearestLookup = { kind: 'ev', id: chMeta.id };
        const targetLbl = chMeta.id === 'all'
          ? (en ? 'public EV charging' : 'საჯარო დამუხტვის')
          : U.esc(en ? chMeta.nameEn : chMeta.name);
        U.openModal(`
          <div class="modal-head">
            <h3 class="modal-title">${IC.mapPin(17)} ${en ? 'Location Access Required' : 'ლოკაციაზე წვდომა'}</h3>
            <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
          </div>
          <p class="modal-sub" style="line-height:1.55;">
            ${en
              ? ('To find the nearest ' + targetLbl + ' stations and calculate exact distances, Garage PRO needs foreground location access (only while using the app). Your coordinates stay 100% on your device.')
              : ('უახლოესი ' + targetLbl + ' სადგურების საპოვნელად და მანძილის გამოსათვლელად საჭიროა მიმდინარე ლოკაციაზე წვდომა (მხოლოდ აპლიკაციის გამოყენებისას). კოორდინატები მუშავდება მხოლოდ თქვენს მოწყობილობაზე.')}
          </p>
          <div class="modal-actions" style="flex-direction:column;gap:8px;margin-top:12px;">
            <button type="button" class="btn btn-cyan" style="width:100%;" onclick="window.GP_PRICES.requestNearestLocationPermission()">
              ${IC.mapPin(15)} ${en ? 'Allow Location Access' : 'ლოკაციის დაშვება'}
            </button>
            <button type="button" class="btn btn-ghost" style="width:100%;" onclick="window.GP_PRICES.openEvSearchOnMaps('${U.esc(chMeta.queryName)}', null, null)">
              ${IC.externalLink(14)} ${en ? 'View all on Google Maps' : 'ყველას ნახვა Google Maps-ზე'}
            </button>
          </div>
        `);
        return;
      }
      if (typeof native.isLocationServiceEnabled === 'function' && !native.isLocationServiceEnabled()) {
        const dbEarly = await loadEvStationsDb();
        renderNearestEvResultsModal(chMeta, null, dbEarly, 'gps_off');
        return;
      }
    }

    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.mapPin(17)} ${en ? 'Nearest Charging Stations' : 'უახლოესი დამუხტვის სადგურები'}</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>
      <div style="text-align:center;padding:22px 10px;color:var(--muted);font-size:13px;">
        ${en ? 'Determining your current location...' : 'მიმდინარე ლოკაციის განსაზღვრა...'}
      </div>
    `);

    const dbPromise = loadEvStationsDb();
    let userPos = null;
    let errReason = '';
    try {
      userPos = await getForegroundPositionOnce();
    } catch (err) {
      errReason = (err && err.code === 1) ? 'denied' : 'unavailable';
    }
    const db = await dbPromise;
    renderNearestEvResultsModal(chMeta, userPos, db, errReason);
  }

  /* ==================== EV CHARGING TARIFF EDITOR MODAL ==================== */
  function resolveEvChargerPricing(ch) {
    const app = window.GP_APP;
    const customMap = (app && app.state && app.state.customEvPrices) || {};
    const customVal = customMap[ch.id];
    if (typeof customVal === 'number' && !isNaN(customVal) && customVal > 0) {
      return { effP: Number(customVal.toFixed(2)), isCustom: true };
    }
    return { effP: Number(ch.price.toFixed(2)), isCustom: false };
  }

  function applyEvPresetPrice(val) {
    const inp = document.getElementById('mEvPrice');
    if (inp) inp.value = Number(val).toFixed(2);
    document.querySelectorAll('[data-ev-tier]').forEach(el => {
      el.classList.toggle('active', Number(el.getAttribute('data-ev-tier')) === Number(val));
    });
  }

  function openEditEvPriceModal(chargerId) {
    const ch = EV_CHARGERS.find(c => c.id === chargerId);
    if (!ch) return;
    const U = window.GP_UTILS;
    const IC = window.GP_ICONS;
    const en = isEn();
    const pr = resolveEvChargerPricing(ch);
    const titleName = en ? ch.nameEn : ch.name;

    const homeTiersHtml = ch.id === 'home'
      ? `
        <div class="field" style="margin-bottom:10px;">
          <label>${en ? 'Georgia Household Electricity Tiers' : 'საყოფაცხოვრებო ელექტროენერგიის საფეხურები'}</label>
          <div class="chip-row" style="margin-top:4px;">
            ${HOME_EV_TIERS.map(t => `
              <button type="button" class="chip ${Math.abs(pr.effP - t.price) < 0.005 ? 'active' : ''}" data-ev-tier="${t.price.toFixed(2)}" onclick="window.GP_PRICES.applyEvPresetPrice(${t.price.toFixed(2)})">
                ${U.esc(en ? t.labelEn : t.labelKa)}
              </button>
            `).join('')}
          </div>
        </div>
      `
      : '';

    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title"><span class="station-dot" style="background:${ch.color};"></span> ${en ? 'Edit Tariff' : 'ტარიფის შეცვლა'}</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>
      <div style="background:var(--bg-input);border-radius:11px;padding:9px 11px;margin-bottom:11px;font-size:12px;color:var(--text-soft);">
        <div style="font-weight:700;color:var(--text);">${U.esc(titleName)}</div>
        <div style="margin-top:3px;color:var(--muted);">${en ? 'Default tariff' : 'საბაზისო ტარიფი'}: <strong class="tnum" style="color:var(--text-soft);">${ch.price.toFixed(2)} ₾/${en ? 'kWh' : 'კვტ·სთ'}</strong></div>
      </div>
      ${homeTiersHtml}
      <div class="field">
        <label>${en ? 'Tariff per kWh (GEL)' : 'ტარიფი 1 კვტ·სთ-ზე (₾)'}</label>
        <input type="number" id="mEvPrice" value="${pr.effP.toFixed(2)}" placeholder="${ch.price.toFixed(2)}" step="0.01" min="0.05" max="5" inputmode="decimal" />
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="window.GP_PRICES.resetEvPrice('${U.esc(ch.id)}')">${en ? 'Reset to Default' : 'სტანდარტულზე დაბრუნება'}</button>
        <button type="button" class="btn btn-cyan" onclick="window.GP_PRICES.saveEvPrice('${U.esc(ch.id)}')">${en ? 'Save' : 'შენახვა'}</button>
      </div>
    `);
  }

  function saveEvPrice(chargerId) {
    const app = window.GP_APP;
    const ch = EV_CHARGERS.find(c => c.id === chargerId);
    if (!ch || !app) return;
    const inp = document.getElementById('mEvPrice');
    const val = parseFloat(inp ? inp.value.trim() : '');
    if (isNaN(val) || val < 0.05 || val > 5.0) {
      window.GP_UTILS.showToast(isEn() ? 'Enter a valid tariff (0.05–5.00 ₾)' : 'მიუთითეთ სწორი ტარიფი (0.05–5.00 ₾)');
      return;
    }
    app.state.customEvPrices = app.state.customEvPrices || {};
    const rounded = Number(val.toFixed(2));
    if (Math.abs(rounded - ch.price) < 0.005) {
      delete app.state.customEvPrices[chargerId];
    } else {
      app.state.customEvPrices[chargerId] = rounded;
    }
    app.persist();
    window.GP_UTILS.closeModal();
    if (typeof app.renderAll === 'function') app.renderAll();
    else app.renderFuelTab();
    window.GP_UTILS.showToast(isEn() ? 'Charging tariff updated' : 'დამუხტვის ტარიფი განახლდა');
  }

  function resetEvPrice(chargerId) {
    const app = window.GP_APP;
    if (!app) return;
    if (app.state.customEvPrices) delete app.state.customEvPrices[chargerId];
    app.persist();
    window.GP_UTILS.closeModal();
    if (typeof app.renderAll === 'function') app.renderAll();
    else app.renderFuelTab();
    window.GP_UTILS.showToast(isEn() ? 'Default charging tariff restored' : 'დაბრუნდა საბაზისო ტარიფი');
  }

  /* ==================== LOYALTY CARD & PRICE MODALS ==================== */
  function openAllDiscountsModal() {
    const U = window.GP_UTILS;
    const IC = window.GP_ICONS;
    const en = isEn();
    const stations = priceData.stations || FALLBACK_DATA.stations;

    const rowsHtml = stations.map(st => {
      const disc = getStationCardDiscount(st.id);
      return `
        <div class="row" style="justify-content:space-between;padding:7px 0;border-bottom:1px solid var(--hairline);">
          <div class="row" style="gap:8px;min-width:0;">
            <span class="station-dot" style="background:${st.color};"></span>
            <span style="font-weight:700;font-size:13.5px;">${U.esc(st.name)}</span>
          </div>
          <div class="row" style="gap:5px;width:128px;flex-shrink:0;">
            <span style="color:var(--muted);font-size:12.5px;font-weight:700;">−</span>
            <input type="number" id="mCardDisc_${U.esc(st.id)}" value="${disc > 0 ? disc.toFixed(2) : ''}" placeholder="0.00" step="0.01" min="0" max="2" inputmode="decimal" style="padding:7px 9px;font-size:13.5px;text-align:right;" />
            <span style="color:var(--muted);font-size:12px;">₾</span>
          </div>
        </div>
      `;
    }).join('');

    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.tag(17)} ${en ? 'My Loyalty Discount Cards' : 'ფასდაკლების ბარათები'}</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>
      <p class="modal-sub">${en
        ? 'Enter your per-liter card discount for each fuel chain (e.g. Gulf 0.25, Rompetrol 0.08). Daily tariffs will adjust automatically.'
        : 'მიუთითეთ თქვენი ბარათის ფასდაკლება თითოეულ ქსელზე (მაგ: Gulf 0.25, Rompetrol 0.08) — დღის ტარიფს ავტომატურად გამოაკლდება.'}</p>
      <div style="margin-bottom:8px;">${rowsHtml}</div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="window.GP_PRICES.clearAllCardDiscounts()">${en ? 'Reset' : 'განულება'}</button>
        <button type="button" class="btn btn-cyan" onclick="window.GP_PRICES.saveAllCardDiscounts()">${en ? 'Save' : 'შენახვა'}</button>
      </div>
    `);
  }

  function saveAllCardDiscounts() {
    const app = window.GP_APP;
    app.state.stationDiscounts = app.state.stationDiscounts || {};
    const stations = priceData.stations || FALLBACK_DATA.stations;
    stations.forEach(st => {
      const el = document.getElementById('mCardDisc_' + st.id);
      if (!el) return;
      const val = parseFloat(el.value);
      if (!isNaN(val) && val > 0) {
        app.state.stationDiscounts[st.id] = Number(Math.min(2.5, val).toFixed(2));
      } else {
        delete app.state.stationDiscounts[st.id];
      }
    });
    app.persist();
    window.GP_UTILS.closeModal();
    app.renderFuelTab();
    window.GP_UTILS.showToast(isEn() ? 'Card discounts saved' : 'ფასდაკლების ბარათები შენახულია');
  }

  function clearAllCardDiscounts() {
    const app = window.GP_APP;
    app.state.stationDiscounts = {};
    app.persist();
    window.GP_UTILS.closeModal();
    app.renderFuelTab();
    window.GP_UTILS.showToast(isEn() ? 'Card discounts reset' : 'ფასდაკლების ბარათები განულდა');
  }

  function openEditStationPriceModal(stationId) {
    const app = window.GP_APP;
    const grade = app.state.fuelCalc.grade || 'prem';
    const mode = app.state.fuelCalc.mode || 'std';
    const st = (priceData.stations || []).find(s => s.id === stationId);
    if (!st) return;
    const U = window.GP_UTILS;
    const IC = window.GP_ICONS;
    const en = isEn();
    const gradeObj = FUEL_GRADES[grade];
    const gradeLabel = gradeObj ? (en ? gradeObj.labelEn : gradeObj.label) : grade;
    const stdP = Number((st.prices && st.prices[grade]) || 3.90);
    const selfP = st.selfPrices && typeof st.selfPrices[grade] === 'number' ? Number(st.selfPrices[grade]) : null;
    const cardDisc = getStationCardDiscount(st.id);
    const customKey = st.id + '|' + grade;
    const hasCustom = app.state.customPrices && typeof app.state.customPrices[customKey] === 'number';
    const customVal = hasCustom ? app.state.customPrices[customKey].toFixed(2) : '';

    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.fuel(17)} ${U.esc(st.name)} — ${en ? 'Tariff & Card' : 'ტარიფი და ბარათი'}</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>
      <div style="background:var(--bg-input);border-radius:11px;padding:9px 11px;margin-bottom:11px;font-size:12px;color:var(--text-soft);">
        <div>${U.esc(gradeLabel)} • ${en ? 'Standard' : 'სტანდარტული'}: <strong class="tnum">${stdP.toFixed(2)} ₾/ლ</strong></div>
        ${selfP
          ? `<div style="margin-top:3px;color:var(--green-text);">${en ? 'Self-Service' : 'თვითმომსახურება'}: <strong class="tnum">${selfP.toFixed(2)} ₾/ლ</strong> (−${(stdP - selfP).toFixed(2)} ₾)</div>`
          : `<div style="margin-top:3px;color:var(--muted);">${en ? 'No separate self-service tariff listed for this chain' : 'ამ ქსელზე თვითმომსახურების ცალკე ტარიფი არ ფიქსირდება'}</div>`}
      </div>
      <div class="field" style="margin-bottom:10px;">
        <label>${en ? ('My card discount at ' + st.name + ' (GEL/L)') : ('ფასდაკლების ბარათი ' + st.name + '-ზე (₾/ლ)')}</label>
        <input type="number" id="mStCardDisc" value="${cardDisc > 0 ? cardDisc.toFixed(2) : ''}" placeholder="${en ? 'e.g. 0.15 or 0.25' : 'მაგ: 0.15 ან 0.25 (ცარიელი = 0)'}" step="0.01" min="0" max="2" inputmode="decimal" />
      </div>
      <div class="field">
        <label>${en ? ('Or manual exact price (' + gradeLabel + ', optional)') : ('ან ზუსტი ფასის ხელით მითითება (' + gradeLabel + ', არასავალდებულო)')}</label>
        <input type="number" id="mStPrice" value="${customVal}" placeholder="${mode === 'self' && selfP ? selfP.toFixed(2) : stdP.toFixed(2)}" step="0.01" inputmode="decimal" />
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="window.GP_PRICES.resetStationPrice('${U.esc(st.id)}')">${en ? 'Default' : 'სტანდარტული'}</button>
        <button type="button" class="btn btn-cyan" onclick="window.GP_PRICES.saveStationPrice('${U.esc(st.id)}')">${en ? 'Save' : 'შენახვა'}</button>
      </div>
    `);
  }

  function saveStationPrice(stationId) {
    const app = window.GP_APP;
    const grade = app.state.fuelCalc.grade || 'prem';
    const discRaw = document.getElementById('mStCardDisc').value.trim();
    const priceRaw = document.getElementById('mStPrice').value.trim();

    app.state.stationDiscounts = app.state.stationDiscounts || {};
    const dVal = parseFloat(discRaw);
    if (!isNaN(dVal) && dVal > 0) {
      app.state.stationDiscounts[stationId] = Number(Math.min(2.5, dVal).toFixed(2));
    } else {
      delete app.state.stationDiscounts[stationId];
    }

    app.state.customPrices = app.state.customPrices || {};
    if (priceRaw !== '') {
      const pVal = parseFloat(priceRaw);
      if (!isNaN(pVal) && pVal > 0) {
        app.state.customPrices[stationId + '|' + grade] = Number(pVal.toFixed(2));
      }
    } else {
      delete app.state.customPrices[stationId + '|' + grade];
    }

    app.persist();
    window.GP_UTILS.closeModal();
    app.renderFuelTab();
    window.GP_UTILS.showToast(isEn() ? 'Station tariff updated' : 'სადგურის ტარიფი განახლდა');
  }

  function resetStationPrice(stationId) {
    const app = window.GP_APP;
    const grade = app.state.fuelCalc.grade || 'prem';
    if (app.state.customPrices) delete app.state.customPrices[stationId + '|' + grade];
    if (app.state.stationDiscounts) delete app.state.stationDiscounts[stationId];
    app.persist();
    window.GP_UTILS.closeModal();
    app.renderFuelTab();
    window.GP_UTILS.showToast(isEn() ? 'Official tariff restored' : 'დაბრუნდა ოფიციალური ფასი');
  }

  /* ==================== CONSUMPTION & STATION LIST / HERO ==================== */
  function getActiveConsumption(car, avgReal) {
    if (customConsOverride !== null && customConsOverride > 0) return customConsOverride;
    if (car && typeof car.customConsumption === 'number' && car.customConsumption > 0) return Number(car.customConsumption.toFixed(1));
    if (avgReal && avgReal > 0) return Number(avgReal.toFixed(1));
    if (window.GP_DATA && typeof window.GP_DATA.getVehicleFuelProfile === 'function') {
      return window.GP_DATA.getVehicleFuelProfile(car).baseCons;
    }
    const eng = window.GP_DATA.ENGINE_TYPES[car.engineType] || window.GP_DATA.ENGINE_TYPES.petrol_na;
    return Number(((eng.normKm[0] + eng.normKm[1]) / 2).toFixed(1));
  }

  function getReferenceUnitPrice(car) {
    const app = window.GP_APP;
    const eng = car ? (window.GP_DATA.ENGINE_TYPES[car.engineType] || window.GP_DATA.ENGINE_TYPES.petrol_na) : window.GP_DATA.ENGINE_TYPES.petrol_na;
    if (eng.isEv) {
      const customEv = (app && app.state && app.state.customEvPrices) || {};
      const validCustom = EV_CHARGERS
        .map(ch => customEv[ch.id])
        .filter(v => typeof v === 'number' && !isNaN(v) && v > 0);
      if (validCustom.length > 0) {
        const avg = validCustom.reduce((a, b) => a + b, 0) / validCustom.length;
        return Number(avg.toFixed(2));
      }
      return 0.65;
    }
    const grade = (app && app.state && app.state.fuelCalc && app.state.fuelCalc.grade) || eng.defaultGrade || 'prem';
    const mode = (app && app.state && app.state.fuelCalc && app.state.fuelCalc.mode) || 'std';
    const stations = priceData.stations || FALLBACK_DATA.stations;
    let sum = 0, cnt = 0;
    stations.forEach(st => {
      const pr = resolveStationPricing(st, grade, mode);
      if (pr && pr.effP > 0) { sum += pr.effP; cnt++; }
    });
    return cnt > 0 ? Number((sum / cnt).toFixed(2)) : 4.05;
  }

  function getRankedEvRows(car, avgReal) {
    const app = window.GP_APP;
    const budget = Math.max(0, Number((app && app.state.fuelCalc.budgetGel) || 50));
    const cons = getActiveConsumption(car, avgReal);
    return EV_CHARGERS.map(ch => {
      const pr = resolveEvChargerPricing(ch);
      const qty = budget > 0 ? (budget / pr.effP) : 0;
      const km = (qty > 0 && cons > 0) ? ((qty / cons) * 100) : 0;
      const mi = km / window.GP_DATA.MI_TO_KM;
      return { ...ch, effP: pr.effP, isCustom: pr.isCustom, qty, km, mi };
    }).sort((a, b) => a.effP - b.effP);
  }

  function getRankedFuelRows(car, avgReal) {
    const app = window.GP_APP;
    const budget = Math.max(0, Number((app && app.state.fuelCalc.budgetGel) || 50));
    const cons = getActiveConsumption(car, avgReal);
    const grade = (app && app.state.fuelCalc.grade) || 'prem';
    const mode = (app && app.state.fuelCalc.mode) || 'std';
    const stations = priceData.stations || FALLBACK_DATA.stations;

    return stations.map(st => {
      const pr = resolveStationPricing(st, grade, mode);
      const liters = budget > 0 ? (budget / pr.effP) : 0;
      const km = (liters > 0 && cons > 0) ? ((liters / cons) * 100) : 0;
      const mi = km / window.GP_DATA.MI_TO_KM;
      return { ...st, effP: pr.effP, tag: pr.tag, tagMuted: pr.tagMuted, isCustom: pr.isCustom, hasCard: pr.hasCard, liters, km, mi };
    }).sort((a, b) => a.effP - b.effP);
  }

  function getBestStationSummary(car, avgReal) {
    const app = window.GP_APP;
    const eng = window.GP_DATA.ENGINE_TYPES[car.engineType] || window.GP_DATA.ENGINE_TYPES.petrol_na;
    const budget = Math.max(0, Number((app && app.state.fuelCalc.budgetGel) || 50));
    const cons = getActiveConsumption(car, avgReal);
    const en = isEn();
    if (budget <= 0 || cons <= 0) return en ? 'Compare distance by budget' : 'თანხით მანძილის შედარება';
    if (eng.isEv) {
      const rows = getRankedEvRows(car, avgReal);
      const best = rows[0];
      if (!best) return en ? 'Compare distance by budget' : 'თანხით მანძილის შედარება';
      return budget + ' ₾ • ' + (en ? best.nameEn : best.name) + ' (' + Math.round(best.km) + (en ? ' km)' : ' კმ)');
    }
    const rows = getRankedFuelRows(car, avgReal);
    const best = rows[0];
    if (!best) return en ? 'Compare distance by budget' : 'თანხით მანძილის შედარება';
    return budget + ' ₾ • ' + best.name + ' (' + Math.round(best.km) + (en ? ' km • ' : ' კმ • ') + best.effP.toFixed(2) + ' ₾)';
  }

  /* Studio Tab 2 Cheapest Station Hero Card */
  function buildCheapestHeroHtml(car, avgReal) {
    const U = window.GP_UTILS;
    const IC = window.GP_ICONS;
    const app = window.GP_APP;
    const en = isEn();
    const eng = window.GP_DATA.ENGINE_TYPES[car.engineType] || window.GP_DATA.ENGINE_TYPES.petrol_na;
    const budget = Math.max(10, Number((app && app.state.fuelCalc.budgetGel) || 50));
    const cons = getActiveConsumption(car, avgReal);

    if (eng.isEv) {
      const rows = getRankedEvRows(car, avgReal);
      const best = rows[0];
      if (!best) return '';
      const kwh = budget / best.effP;
      const km = (kwh / Math.max(1, cons)) * 100;
      const mi = km / window.GP_DATA.MI_TO_KM;
      const distTxt = car.unit === 'mi' ? (U.fmtInt(mi) + ' mi') : (U.fmtInt(km) + (en ? ' km' : ' კმ'));
      const nearestTargetId = best.isPublic ? best.id : 'all';
      return `
        <div class="cheapest-hero">
          <div class="cheapest-hero-top">
            <span class="badge badge-ok">${IC.award(12)} ${en ? 'Most Economical Tariff' : 'ყველაზე ხელმისაწვდომი'}</span>
            <span class="cheapest-hero-price tnum">${best.effP.toFixed(2)} <span>₾/${en ? 'kWh' : 'კვტ·სთ'}</span></span>
          </div>
          <div class="cheapest-hero-name">
            <span class="station-dot" style="background:${best.color};"></span>
            <strong>${U.esc(en ? best.nameEn : best.name)}</strong>
            ${best.isCustom ? `<span class="station-tag">${en ? 'Custom' : 'ხელით მითითებული'}</span>` : ''}
          </div>
          <div class="cheapest-hero-meta tnum">
            <span>${budget} ₾ → <strong>${kwh.toFixed(1)} ${en ? 'kWh' : 'კვტ·სთ'}</strong></span>
            <span>•</span>
            <strong>${distTxt}</strong>
          </div>
          <div class="cheapest-hero-actions">
            <button type="button" class="btn btn-cyan btn-sm" style="flex:1;" onclick="window.GP_PRICES.openNearestEvStationsModal('${U.esc(nearestTargetId)}', event)">
              ${IC.mapPin(13)} ${en ? 'Nearest Charging Station' : 'უახლოესი დამუხტვის სადგური'}
            </button>
            <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_PRICES.openEditEvPriceModal('${U.esc(best.id)}')">
              ${IC.edit(13)} ${en ? 'Edit Tariff' : 'ტარიფის შეცვლა'}
            </button>
          </div>
        </div>
      `;
    }

    const rows = getRankedFuelRows(car, avgReal);
    if (!rows.length) return '';
    const best = rows[0];
    const worst = rows[rows.length - 1];
    const extraKm = Math.round(best.km - worst.km);
    const extraMi = Math.round(extraKm / window.GP_DATA.MI_TO_KM);
    const extraLiters = best.liters - worst.liters;
    const distTxt = car.unit === 'mi'
      ? (U.fmtInt(best.mi) + ' mi')
      : (U.fmtInt(best.km) + (en ? ' km' : ' კმ'));
    const saveTxt = extraKm > 0
      ? (car.unit === 'mi'
        ? ('+' + extraMi + ' mi' + (extraLiters >= 0.1 ? (' / +' + extraLiters.toFixed(1) + ' L') : ''))
        : ('+' + extraKm + (en ? ' km' : ' კმ') + (extraLiters >= 0.1 ? (' / +' + extraLiters.toFixed(1) + (en ? ' L' : ' ლ')) : '')))
      : '';

    return `
      <div class="cheapest-hero">
        <div class="cheapest-hero-top">
          <span class="badge badge-ok">${IC.award(12)} ${en ? 'Best Price Today' : 'ყველაზე ხელმისაწვდომი'}</span>
          <span class="cheapest-hero-price tnum">${best.effP.toFixed(2)} <span>₾/${en ? 'L' : 'ლ'}</span></span>
        </div>
        <div class="cheapest-hero-main">
          <div style="min-width:0;">
            <div class="cheapest-hero-name">
              <span class="station-dot" style="background:${best.color};"></span>
              <strong>${U.esc(best.name)}</strong>
              ${best.tag ? `<span class="station-tag ${best.tagMuted ? 'muted' : ''}">${U.esc(best.tag)}</span>` : ''}
            </div>
            <div class="cheapest-hero-meta tnum">
              <span>${budget} ₾ → <strong>${best.liters.toFixed(1)} ${en ? 'L' : 'ლ'}</strong></span>
              <span>•</span>
              <strong>${distTxt}</strong>
              ${saveTxt ? `<span class="cheapest-hero-save">${U.esc(saveTxt)}</span>` : ''}
            </div>
          </div>
        </div>
        <div class="cheapest-hero-actions">
          <button type="button" class="btn btn-cyan btn-sm" style="flex:1;" onclick="window.GP_PRICES.openNearestStationsModal('${U.esc(best.id)}', event)">
            ${IC.mapPin(13)} ${en ? 'Nearest Station' : 'უახლოესი სადგური'}
          </button>
          <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_PRICES.openEditStationPriceModal('${U.esc(best.id)}')">
            ${IC.tag(13)} ${best.hasCard ? (en ? 'Edit Card' : 'ბარათი') : (en ? 'Card +' : 'ბარათი +')}
          </button>
        </div>
      </div>
    `;
  }

  function buildStationsListHtml(car, avgReal) {
    const U = window.GP_UTILS;
    const IC = window.GP_ICONS;
    const app = window.GP_APP;
    const en = isEn();
    const eng = window.GP_DATA.ENGINE_TYPES[car.engineType] || window.GP_DATA.ENGINE_TYPES.petrol_na;
    const budget = Math.max(0, Number(app.state.fuelCalc.budgetGel || 0));
    const cons = getActiveConsumption(car, avgReal);

    if (budget <= 0 || cons <= 0) {
      return `<div class="empty-msg">${en ? 'Enter budget (GEL) and vehicle consumption' : 'მიუთითეთ თანხა (₾) და საწვავის ხარჯი'}</div>`;
    }

    if (eng.isEv) {
      const rows = getRankedEvRows(car, avgReal);
      const bestKm = rows[0].km || 1;
      const worstKm = rows[rows.length - 1].km;

      return rows.map((r, idx) => {
        const isBest = idx === 0;
        const extraKm = Math.round(r.km - worstKm);
        const extraMi = Math.round(extraKm / window.GP_DATA.MI_TO_KM);
        const primary = car.unit === 'mi' ? (U.fmtInt(r.mi) + ' mi') : (U.fmtInt(r.km) + (en ? ' km' : ' კმ'));
        const secDist = car.unit === 'mi'
          ? ('≈ ' + U.fmtInt(r.km) + (en ? ' km' : ' კმ'))
          : ('≈ ' + U.fmtInt(r.mi) + ' mi');
        const extraTxt = extraKm > 0
          ? (car.unit === 'mi'
              ? ('+' + extraMi + (en ? ' mi more' : ' mi მეტი'))
              : ('+' + extraKm + (en ? ' km more' : ' კმ მეტი')))
          : secDist;
        const glowW = Math.max(18, Math.min(100, Math.round((r.km / bestKm) * 100)));
        const tagHtml = r.isCustom
          ? `<span class="station-tag">${en ? 'Custom' : 'ხელით მითითებული'}</span>`
          : '';
        return `
          <div class="station-row ${isBest ? 'best' : ''}" onclick="window.GP_PRICES.openEditEvPriceModal('${U.esc(r.id)}')" style="cursor:pointer;">
            <div class="station-glow ${isBest ? 'best' : ''}" style="width:${glowW}%;"></div>
            <div class="station-left">
              <span class="station-dot" style="background:${r.color};"></span>
              <div style="min-width:0;">
                <div class="station-name">
                  <span>${U.esc(en ? r.nameEn : r.name)}</span>
                  ${isBest ? `<span style="color:var(--green-text);">${IC.award(13)}</span>` : ''}
                  ${tagHtml}
                </div>
                <div class="station-sub tnum">${r.effP.toFixed(2)} ₾/${en ? 'kWh' : 'კვტ·სთ'} • <strong style="color:var(--text);">${r.qty.toFixed(1)} ${en ? 'kWh' : 'კვტ·სთ'}</strong></div>
              </div>
            </div>
            <div class="station-row-end">
              <div class="station-right">
                <div class="station-dist tnum">${primary}</div>
                <div class="station-extra tnum">${extraTxt}</div>
              </div>
              ${r.isPublic ? `
                <button type="button" class="station-pin-btn" onclick="window.GP_PRICES.openNearestEvStationsModal('${U.esc(r.id)}', event)" title="${en ? 'Nearest charging station' : 'უახლოესი დამუხტვის სადგური'}" aria-label="${en ? 'Nearest charging station' : 'უახლოესი დამუხტვის სადგური'}">
                  ${IC.mapPin(14)}
                </button>
              ` : ''}
            </div>
          </div>
        `;
      }).join('') + `<div style="font-size:10.5px;color:var(--muted);text-align:center;padding:8px 4px 2px;line-height:1.4;">${en ? 'Charging tariffs are informational and may differ from the price shown in the operator’s app.' : 'დამუხტვის ტარიფები საინფორმაციო ხასიათისაა და შესაძლოა განსხვავდებოდეს ოპერატორის აპლიკაციაში მითითებული ფასისგან.'}</div>`;
    }

    const rows = getRankedFuelRows(car, avgReal);
    const bestKm = rows[0].km || 1;
    const worstKm = rows[rows.length - 1].km;
    const worstLiters = rows[rows.length - 1].liters;
    const spanKm = Math.max(0.01, bestKm - worstKm);

    return rows.map((r, idx) => {
      const isBest = idx === 0;
      const extraKm = Math.round(r.km - worstKm);
      const extraMi = Math.round(extraKm / window.GP_DATA.MI_TO_KM);
      const extraLiters = r.liters - worstLiters;
      const primaryDist = car.unit === 'mi' ? (U.fmtInt(r.mi) + ' mi') : (U.fmtInt(r.km) + (en ? ' km' : ' კმ'));
      const secDist = car.unit === 'mi' ? ('≈ ' + U.fmtInt(r.km) + (en ? ' km' : ' კმ')) : ('≈ ' + U.fmtInt(r.mi) + ' mi');
      const extraTxt = car.unit === 'mi'
        ? ('+' + extraMi + ' mi' + (extraLiters >= 0.1 ? (' • +' + extraLiters.toFixed(1) + ' L') : ''))
        : ('+' + extraKm + (en ? ' km' : ' კმ') + (extraLiters >= 0.1 ? (' • +' + extraLiters.toFixed(1) + (en ? ' L' : ' ლ')) : ''));
      const glowW = spanKm > 0.5
        ? Math.round(16 + ((r.km - worstKm) / spanKm) * 84)
        : 100;

      const cardBadgeHtml = r.tag
        ? `<span class="station-tag ${r.tagMuted ? 'muted' : ''}">${U.esc(r.tag)}</span>`
        : `<span class="station-card-add">${en ? 'Card +' : 'ფასდაკლების ბარათი +'}</span>`;

      return `
        <div class="station-row ${isBest ? 'best' : ''}" onclick="window.GP_PRICES.openEditStationPriceModal('${U.esc(r.id)}')" style="cursor:pointer;">
          <div class="station-glow ${isBest ? 'best' : ''}" style="width:${glowW}%;"></div>
          <div class="station-left">
            <span class="station-dot" style="background:${r.color};"></span>
            <div style="min-width:0;">
              <div class="station-name">
                <span>${U.esc(r.name)}</span>
                ${isBest ? `<span style="color:var(--green-text);">${IC.award(13)}</span>` : ''}
                ${cardBadgeHtml}
              </div>
              <div class="station-sub tnum">${r.effP.toFixed(2)} ₾/${en ? 'L' : 'ლ'} • <strong style="color:var(--text);">${r.liters.toFixed(1)} ${en ? 'L' : 'ლ'}</strong></div>
            </div>
          </div>
          <div class="station-row-end">
            <div class="station-right">
              <div class="station-dist tnum">${primaryDist}</div>
              <div class="station-extra tnum" style="${extraKm > 0 && !isBest ? 'color:var(--green-text);' : ''}">${extraKm > 0 ? extraTxt : secDist}</div>
            </div>
            <button type="button" class="station-pin-btn" onclick="window.GP_PRICES.openNearestStationsModal('${U.esc(r.id)}', event)" title="${en ? 'Nearest station' : 'უახლოესი სადგური'}" aria-label="${en ? 'Nearest' : 'უახლოესი'}">
              ${IC.mapPin(14)}
            </button>
          </div>
        </div>
      `;
    }).join('') + `<div style="font-size:10.5px;color:var(--muted);text-align:center;padding:8px 4px 2px;line-height:1.4;">${en ? 'Fuel prices are informational and may vary slightly at the station.' : 'საწვავის ფასები საინფორმაციო ხასიათისაა და შესაძლოა მცირედ განსხვავდებოდეს სადგურზე არსებული ტარიფისგან.'}</div>`;
  }

  return {
    FUEL_GRADES,
    EV_CHARGERS,
    getPriceData,
    loadStationsDb,
    loadEvStationsDb,
    syncPrices,
    clearCustomCons,
    setCustomCons,
    getActiveConsumption,
    getReferenceUnitPrice,
    getStationUnitPrice,
    getEvChargerUnitPrice,
    getBestStationSummary,
    countActiveCardDiscounts,
    buildCheapestHeroHtml,
    buildStationsListHtml,
    openNearestStationsModal,
    openNearestEvStationsModal,
    requestNearestLocationPermission,
    onNativeLocationPermissionResult,
    openAppLocationSettings,
    openDeviceLocationSettings,
    getDefaultNavigator,
    buildNavButtonsHtml,
    getForegroundPositionOnce,
    navigateToStation,
    openBrandSearchOnMaps,
    openEvSearchOnMaps,
    openAllDiscountsModal,
    saveAllCardDiscounts,
    clearAllCardDiscounts,
    openEditStationPriceModal,
    saveStationPrice,
    resetStationPrice,
    openEditEvPriceModal,
    saveEvPrice,
    resetEvPrice,
    applyEvPresetPrice
  };
})();
