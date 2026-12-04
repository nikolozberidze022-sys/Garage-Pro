/* ==========================================================================
   Garage PRO — Top 7 Georgian Gas Stations Calculator & Daily Online Sync
   Works 100% offline with cached/bundled prices + automatic daily JSON sync!
   ========================================================================== */

window.GP_PRICES = (function () {
  const CACHE_KEY = 'garage_pro_prices_cache_v1';

  const FUEL_GRADES = {
    reg: { label: 'რეგულარი 92', short: '92' },
    prem: { label: 'პრემიუმი 95', short: '95' },
    sup: { label: 'სუპერი 98', short: '98' },
    diesel: { label: 'ევრო დიზელი', short: 'დიზელი' },
    lpg: { label: 'გაზი (LPG)', short: 'LPG' }
  };

  const EV_CHARGERS = [
    { id: 'home', name: 'სახლის დენი (ღამე)', color: '#10b981', price: 0.26 },
    { id: 'ac_pub', name: 'ქალაქის AC დამტენი', color: '#38bdf8', price: 0.55 },
    { id: 'espace', name: 'E-Space (სწრაფი DC)', color: '#f59e0b', price: 0.85 },
    { id: 'fast_dc', name: 'ტრასის Ultra-Fast DC', color: '#ef4444', price: 1.05 }
  ];

  // Fallback offline snapshot (synced with data/prices.json)
  const FALLBACK_DATA = {
    updatedAt: '2026-12-05',
    source: 'ჩაშენებული ოფლაინ ფასები',
    stations: [
      { id: 'connect', name: 'Connect', color: '#a855f7', prices: { reg: 3.70, prem: 3.90, sup: 4.10, diesel: 4.55, lpg: 1.85 } },
      { id: 'portal', name: 'Portal', color: '#38bdf8', prices: { reg: 3.74, prem: 3.94, sup: 4.04, diesel: 4.64, lpg: 1.85 } },
      { id: 'rompetrol', name: 'Rompetrol', color: '#f59e0b', prices: { reg: 3.81, prem: 4.02, sup: 4.42, diesel: 4.79, lpg: 1.90 } },
      { id: 'gulf', name: 'Gulf', color: '#f97316', prices: { reg: 3.89, prem: 4.09, sup: 4.49, diesel: 4.69, lpg: 1.90 } },
      { id: 'socar', name: 'Socar', color: '#10b981', prices: { reg: 3.88, prem: 4.20, sup: 4.50, diesel: 4.85, lpg: 1.75 } },
      { id: 'wissol', name: 'Wissol', color: '#3b82f6', prices: { reg: 3.96, prem: 4.22, sup: 4.56, diesel: 4.84, lpg: 1.90 } },
      { id: 'lukoil', name: 'Lukoil', color: '#ef4444', prices: { reg: 3.97, prem: 4.27, sup: 4.58, diesel: 4.85, lpg: 1.90 } }
    ]
  };

  let priceData = loadCachedPrices();
  let customConsOverride = null;
  let syncing = false;

  function loadCachedPrices() {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && Array.isArray(p.stations) && p.stations.length >= 5) return p;
      }
    } catch (e) {}
    return JSON.parse(JSON.stringify(FALLBACK_DATA));
  }

  function saveCachedPrices(data) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(data));
    } catch (e) {}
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
    const btn = document.getElementById('syncPricesBtn');
    if (btn && manualClick) {
      btn.textContent = '⏳ იტვირთება...';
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
            loaded = json;
            break;
          }
        }
      } catch (e) {}
    }

    syncing = false;
    if (loaded) {
      priceData = loaded;
      saveCachedPrices(loaded);
      if (manualClick) window.GP_UTILS.showToast('7 კალონკის ფასები განახლდა ✓');
      if (window.GP_APP && typeof window.GP_APP.renderFuelTab === 'function') {
        window.GP_APP.renderFuelTab();
      }
    } else if (manualClick) {
      if (btn) { btn.textContent = '🔄 განახლება'; btn.disabled = false; }
      window.GP_UTILS.showToast('ოფლაინ რეჟიმი — ნაჩვენებია ბოლო შენახული ფასები');
    }
  }

  function getEffectiveStationPrice(st, grade) {
    const app = window.GP_APP;
    const key = st.id + '|' + grade;
    if (app && app.state && app.state.customPrices && typeof app.state.customPrices[key] === 'number') {
      return app.state.customPrices[key];
    }
    return Number((st.prices && st.prices[grade]) || 3.8);
  }

  function openEditStationPriceModal(stationId) {
    const app = window.GP_APP;
    const grade = app.state.fuelCalc.grade || 'prem';
    const st = (priceData.stations || []).find(s => s.id === stationId);
    if (!st) return;
    const cur = getEffectiveStationPrice(st, grade);
    const gradeLabel = (FUEL_GRADES[grade] && FUEL_GRADES[grade].label) || grade;
    const U = window.GP_UTILS;

    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${U.esc(st.name)} — ფასის შეცვლა</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">✕</button>
      </div>
      <p class="modal-sub">${U.esc(gradeLabel)} (₾ / ლიტრი) — შენახული იქნება შენს ტელეფონში</p>
      <div class="field">
        <label>ფასი (₾/ლ)</label>
        <input type="number" id="mStPrice" value="${cur.toFixed(2)}" step="0.01" inputmode="decimal" />
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="window.GP_PRICES.resetStationPrice('${U.esc(st.id)}')">სტანდარტული</button>
        <button type="button" class="btn btn-cyan" onclick="window.GP_PRICES.saveStationPrice('${U.esc(st.id)}')">შენახვა</button>
      </div>
    `);
  }

  function saveStationPrice(stationId) {
    const app = window.GP_APP;
    const grade = app.state.fuelCalc.grade || 'prem';
    const val = parseFloat(document.getElementById('mStPrice').value);
    if (isNaN(val) || val <= 0) {
      window.GP_UTILS.showToast('ჩაწერე სწორი ფასი');
      return;
    }
    app.state.customPrices = app.state.customPrices || {};
    app.state.customPrices[stationId + '|' + grade] = Number(val.toFixed(2));
    app.persist();
    window.GP_UTILS.closeModal();
    app.renderFuelTab();
    window.GP_UTILS.showToast('ფასი განახლდა ✓');
  }

  function resetStationPrice(stationId) {
    const app = window.GP_APP;
    const grade = app.state.fuelCalc.grade || 'prem';
    if (app.state.customPrices) {
      delete app.state.customPrices[stationId + '|' + grade];
    }
    app.persist();
    window.GP_UTILS.closeModal();
    app.renderFuelTab();
    window.GP_UTILS.showToast('დაბრუნდა ონლაინ ფასი ✓');
  }

  function getActiveConsumption(car, avgReal) {
    if (customConsOverride !== null && customConsOverride > 0) return customConsOverride;
    if (avgReal && avgReal > 0) return Number(avgReal.toFixed(1));
    const eng = window.GP_DATA.ENGINE_TYPES[car.engineType] || window.GP_DATA.ENGINE_TYPES.petrol_na;
    return Number(((eng.normKm[0] + eng.normKm[1]) / 2).toFixed(1));
  }

  function buildStationsListHtml(car, avgReal) {
    const U = window.GP_UTILS;
    const app = window.GP_APP;
    const eng = window.GP_DATA.ENGINE_TYPES[car.engineType] || window.GP_DATA.ENGINE_TYPES.petrol_na;
    const budget = Math.max(0, Number(app.state.fuelCalc.budgetGel || 0));
    const disc = Math.max(0, Number(app.state.fuelCalc.discount || 0));
    const cons = getActiveConsumption(car, avgReal);

    if (budget <= 0 || cons <= 0) {
      return '<div class="empty-msg">ჩაწერე თანხა (₾) და მანქანის წვა</div>';
    }

    if (eng.isEv) {
      const rows = EV_CHARGERS.map(ch => {
        const kwh = budget / ch.price;
        const km = (kwh / cons) * 100;
        const mi = km / window.GP_DATA.MI_TO_KM;
        return { ...ch, qty: kwh, km, mi };
      }).sort((a, b) => b.km - a.km);
      const worstKm = rows[rows.length - 1].km;

      return rows.map((r, idx) => {
        const isBest = idx === 0;
        const extraKm = Math.round(r.km - worstKm);
        const primary = car.unit === 'mi' ? (U.fmtInt(r.mi) + ' mi') : (U.fmtInt(r.km) + ' კმ');
        return `
          <div class="station-row ${isBest ? 'best' : ''}">
            <div class="station-left">
              <span class="station-dot" style="background:${r.color};"></span>
              <div>
                <div class="station-name">${U.esc(r.name)} ${isBest ? '🏆' : ''}</div>
                <div class="station-sub">${r.price.toFixed(2)} ₾/კვტ·სთ • <strong style="color:#e2e8f0;">${r.qty.toFixed(1)} კვტ·სთ</strong></div>
              </div>
            </div>
            <div class="station-right">
              <div class="station-dist">${primary}</div>
              <div class="station-extra">${isBest && extraKm > 0 ? ('+' + extraKm + ' კმ მეტი') : ('≈ ' + U.fmtInt(r.km) + ' კმ')}</div>
            </div>
          </div>
        `;
      }).join('');
    }

    const grade = app.state.fuelCalc.grade || 'prem';
    const stations = priceData.stations || FALLBACK_DATA.stations;
    const rows = stations.map(st => {
      const baseP = getEffectiveStationPrice(st, grade);
      const effP = Math.max(0.5, Number((baseP - disc).toFixed(2)));
      const liters = budget / effP;
      const km = (liters / cons) * 100;
      const mi = km / window.GP_DATA.MI_TO_KM;
      const isCustom = app.state.customPrices && typeof app.state.customPrices[st.id + '|' + grade] === 'number';
      return { ...st, effP, liters, km, mi, isCustom };
    }).sort((a, b) => b.km - a.km);

    const worstKm = rows[rows.length - 1].km;
    return rows.map((r, idx) => {
      const isBest = idx === 0;
      const extraKm = Math.round(r.km - worstKm);
      const extraMi = Math.round(extraKm / window.GP_DATA.MI_TO_KM);
      const primaryDist = car.unit === 'mi' ? (U.fmtInt(r.mi) + ' mi') : (U.fmtInt(r.km) + ' კმ');
      const secDist = car.unit === 'mi' ? ('≈ ' + U.fmtInt(r.km) + ' კმ') : ('≈ ' + U.fmtInt(r.mi) + ' mi');
      const extraTxt = car.unit === 'mi' ? ('+' + extraMi + ' mi მეტი') : ('+' + extraKm + ' კმ მეტი');

      return `
        <div class="station-row ${isBest ? 'best' : ''}" onclick="window.GP_PRICES.openEditStationPriceModal('${U.esc(r.id)}')" style="cursor:pointer;" title="დააჭირე ფასის შესაცვლელად">
          <div class="station-left">
            <span class="station-dot" style="background:${r.color};"></span>
            <div>
              <div class="station-name">${U.esc(r.name)} ${isBest ? '🏆' : ''}${r.isCustom ? '<span style="font-size:11px;color:var(--cyan);">✏️</span>' : ''}</div>
              <div class="station-sub">${r.effP.toFixed(2)} ₾/ლ • <strong style="color:#e2e8f0;">${r.liters.toFixed(2)} ლ</strong></div>
            </div>
          </div>
          <div class="station-right">
            <div class="station-dist">${primaryDist}</div>
            <div class="station-extra">${isBest && extraKm > 0 ? extraTxt : secDist}</div>
          </div>
        </div>
      `;
    }).join('');
  }

  return {
    FUEL_GRADES,
    getPriceData,
    syncPrices,
    clearCustomCons,
    setCustomCons,
    getActiveConsumption,
    buildStationsListHtml,
    openEditStationPriceModal,
    saveStationPrice,
    resetStationPrice
  };
})();
