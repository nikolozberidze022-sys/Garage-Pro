/* ==========================================================================
   Garage PRO — Top 7 Georgian Fuel Stations Calculator & Daily Sync (v1.0.4)
   Real per-station Self-Service tariffs + Individual Per-Station Loyalty Cards
   Zero system emojis • 100% offline cache fallback
   ========================================================================== */

window.GP_PRICES = (function () {
  const CACHE_KEY = 'garage_pro_prices_cache_v3';

  const FUEL_GRADES = {
    reg: { label: 'რეგულარი 92', short: '92' },
    prem: { label: 'პრემიუმი 95', short: '95' },
    sup: { label: 'სუპერი 98', short: '98' },
    diesel: { label: 'ევრო დიზელი', short: 'დიზელი' },
    lpg: { label: 'გაზი (LPG)', short: 'LPG' }
  };

  const EV_CHARGERS = [
    { id: 'home', name: 'სახლის დენი (ღამე)', color: '#39a57a', price: 0.26 },
    { id: 'ac_pub', name: 'ქალაქის AC დამტენი', color: '#4c8df6', price: 0.55 },
    { id: 'espace', name: 'E-Space (სწრაფი DC)', color: '#d49642', price: 0.85 },
    { id: 'fast_dc', name: 'ტრასის Ultra-Fast DC', color: '#dc5252', price: 1.05 }
  ];

  // Offline bundled snapshot (synced with data/prices.json — includes real selfPrices!)
  const FALLBACK_DATA = {
    updatedAt: '2026-12-06',
    source: 'ოფიციალური ლაივ ტარიფები (სტანდარტული + თვითმომსახურება)',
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
  let customConsOverride = null;
  let syncing = false;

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
      btn.innerHTML = 'იტვირთება...';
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

    syncing = false;
    if (btn) {
      btn.innerHTML = IC.refresh(13) + ' განახლება';
      btn.disabled = false;
    }

    if (loaded) {
      priceData = loaded;
      saveCachedPrices(loaded);
      if (manualClick) window.GP_UTILS.showToast('7 ბენზინის სადგურის ფასები განახლდა');
      if (window.GP_APP && typeof window.GP_APP.renderFuelTab === 'function') {
        window.GP_APP.renderFuelTab();
      }
    } else if (manualClick) {
      window.GP_UTILS.showToast('ოფლაინ რეჟიმი — ნაჩვენებია ბოლო შენახული ფასები');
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
        tag: 'ხელით შეცვლილი',
        tagMuted: false,
        isCustom: true
      };
    }

    if (mode === 'self') {
      const sp = st.selfPrices && typeof st.selfPrices[grade] === 'number' ? Number(st.selfPrices[grade]) : null;
      if (sp !== null && sp > 0) {
        const diff = Math.max(0, stdPrice - sp);
        return {
          effP: Number(sp.toFixed(2)),
          tag: diff >= 0.01 ? ('თვითმომს. −' + diff.toFixed(2) + ' ₾') : 'თვითმომსახურება',
          tagMuted: false,
          isCustom: false
        };
      }
      // No self-service at this station: apply user's personal loyalty card if configured
      if (cardDisc > 0) {
        return {
          effP: Math.max(0.5, Number((stdPrice - cardDisc).toFixed(2))),
          tag: 'ბარათი −' + cardDisc.toFixed(2) + ' ₾',
          tagMuted: false,
          isCustom: false
        };
      }
      return {
        effP: Number(stdPrice.toFixed(2)),
        tag: 'სტანდარტული',
        tagMuted: true,
        isCustom: false
      };
    }

    // Standard mode: apply individual station loyalty card discount if configured
    if (cardDisc > 0) {
      return {
        effP: Math.max(0.5, Number((stdPrice - cardDisc).toFixed(2))),
        tag: 'ბარათი −' + cardDisc.toFixed(2) + ' ₾',
        tagMuted: false,
        isCustom: false
      };
    }

    return {
      effP: Number(stdPrice.toFixed(2)),
      tag: '',
      tagMuted: false,
      isCustom: false
    };
  }

  /* Modal 1: Configure Personal Loyalty Card Discounts for All 7 Stations at once */
  function openAllDiscountsModal() {
    const U = window.GP_UTILS;
    const IC = window.GP_ICONS;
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
        <h3 class="modal-title">${IC.tag(17)} ჩემი ფასდაკლების ბარათები</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>
      <p class="modal-sub">ჩაწერე შენი ბარათის ფასდაკლება თითოეულ ბენზინის სადგურზე (მაგ: Gulf 0.25, Rompetrol 0.08) — აპი დაიმახსოვრებს და ყოველდღიურ ფასს ავტომატურად გამოაკლებს.</p>
      <div style="margin-bottom:8px;">${rowsHtml}</div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="window.GP_PRICES.clearAllCardDiscounts()">განულება</button>
        <button type="button" class="btn btn-cyan" onclick="window.GP_PRICES.saveAllCardDiscounts()">შენახვა</button>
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
    window.GP_UTILS.showToast('ბარათის ფასდაკლებები შენახულია');
  }

  function clearAllCardDiscounts() {
    const app = window.GP_APP;
    app.state.stationDiscounts = {};
    app.persist();
    window.GP_UTILS.closeModal();
    app.renderFuelTab();
    window.GP_UTILS.showToast('ბარათის ფასდაკლებები განულდა');
  }

  /* Modal 2: Edit Individual Station Card Discount & Optional Price Override */
  function openEditStationPriceModal(stationId) {
    const app = window.GP_APP;
    const grade = app.state.fuelCalc.grade || 'prem';
    const mode = app.state.fuelCalc.mode || 'std';
    const st = (priceData.stations || []).find(s => s.id === stationId);
    if (!st) return;
    const U = window.GP_UTILS;
    const IC = window.GP_ICONS;
    const gradeLabel = (FUEL_GRADES[grade] && FUEL_GRADES[grade].label) || grade;
    const stdP = Number((st.prices && st.prices[grade]) || 3.90);
    const selfP = st.selfPrices && typeof st.selfPrices[grade] === 'number' ? Number(st.selfPrices[grade]) : null;
    const cardDisc = getStationCardDiscount(st.id);
    const customKey = st.id + '|' + grade;
    const hasCustom = app.state.customPrices && typeof app.state.customPrices[customKey] === 'number';
    const customVal = hasCustom ? app.state.customPrices[customKey].toFixed(2) : '';

    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.fuel(17)} ${U.esc(st.name)} — ტარიფი და ბარათი</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>
      <div style="background:var(--bg-input);border-radius:11px;padding:9px 11px;margin-bottom:11px;font-size:12px;color:var(--text-soft);">
        <div>${U.esc(gradeLabel)} • სტანდარტული: <strong class="tnum">${stdP.toFixed(2)} ₾/ლ</strong></div>
        ${selfP ? `<div style="margin-top:3px;color:var(--green-text);">თვითმომსახურება: <strong class="tnum">${selfP.toFixed(2)} ₾/ლ</strong> (−${(stdP - selfP).toFixed(2)} ₾)</div>` : `<div style="margin-top:3px;color:var(--muted);">ამ სადგურზე თვითმომსახურების ცალკე ტარიფი არ ფიქსირდება</div>`}
      </div>
      <div class="field" style="margin-bottom:10px;">
        <label>ჩემი ბარათის ფასდაკლება ${U.esc(st.name)}-ზე (₾/ლ)</label>
        <input type="number" id="mStCardDisc" value="${cardDisc > 0 ? cardDisc.toFixed(2) : ''}" placeholder="მაგ: 0.15 ან 0.25 (ცარიელი = 0)" step="0.01" min="0" max="2" inputmode="decimal" />
      </div>
      <div class="field">
        <label>ან ზუსტი ფასის ხელით ჩაწერა (${U.esc(gradeLabel)}, არასავალდ.)</label>
        <input type="number" id="mStPrice" value="${customVal}" placeholder="${mode === 'self' && selfP ? selfP.toFixed(2) : stdP.toFixed(2)}" step="0.01" inputmode="decimal" />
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
    window.GP_UTILS.showToast('სადგურის ტარიფი განახლდა');
  }

  function resetStationPrice(stationId) {
    const app = window.GP_APP;
    const grade = app.state.fuelCalc.grade || 'prem';
    if (app.state.customPrices) delete app.state.customPrices[stationId + '|' + grade];
    if (app.state.stationDiscounts) delete app.state.stationDiscounts[stationId];
    app.persist();
    window.GP_UTILS.closeModal();
    app.renderFuelTab();
    window.GP_UTILS.showToast('დაბრუნდა ოფიციალური ფასი');
  }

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
    if (eng.isEv) return 0.55;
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

  function getBestStationSummary(car, avgReal) {
    const app = window.GP_APP;
    const eng = window.GP_DATA.ENGINE_TYPES[car.engineType] || window.GP_DATA.ENGINE_TYPES.petrol_na;
    const budget = Math.max(0, Number((app && app.state.fuelCalc.budgetGel) || 55));
    const cons = getActiveConsumption(car, avgReal);
    if (budget <= 0 || cons <= 0) return 'თანხით მანძილის შედარება';
    if (eng.isEv) {
      const best = EV_CHARGERS[0];
      const km = Math.round(((budget / best.price) / cons) * 100);
      return budget + ' ₾ • საუკეთესო: ' + best.name + ' (' + km + ' კმ)';
    }
    const grade = (app && app.state.fuelCalc.grade) || 'prem';
    const mode = (app && app.state.fuelCalc.mode) || 'std';
    const stations = priceData.stations || FALLBACK_DATA.stations;
    let bestRow = null;
    stations.forEach(st => {
      const pr = resolveStationPricing(st, grade, mode);
      const km = ((budget / pr.effP) / cons) * 100;
      if (!bestRow || km > bestRow.km) bestRow = { name: st.name, km: Math.round(km), effP: pr.effP };
    });
    if (!bestRow) return 'თანხით მანძილის შედარება';
    return budget + ' ₾ • საუკეთესო: ' + bestRow.name + ' (' + bestRow.km + ' კმ • ' + bestRow.effP.toFixed(2) + ' ₾)';
  }

  function buildStationsListHtml(car, avgReal) {
    const U = window.GP_UTILS;
    const IC = window.GP_ICONS;
    const app = window.GP_APP;
    const eng = window.GP_DATA.ENGINE_TYPES[car.engineType] || window.GP_DATA.ENGINE_TYPES.petrol_na;
    const budget = Math.max(0, Number(app.state.fuelCalc.budgetGel || 0));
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
      const bestKm = rows[0].km || 1;
      const worstKm = rows[rows.length - 1].km;

      return rows.map((r, idx) => {
        const isBest = idx === 0;
        const extraKm = Math.round(r.km - worstKm);
        const primary = car.unit === 'mi' ? (U.fmtInt(r.mi) + ' mi') : (U.fmtInt(r.km) + ' კმ');
        const glowW = Math.max(18, Math.min(100, Math.round((r.km / bestKm) * 100)));
        return `
          <div class="station-row ${isBest ? 'best' : ''}">
            <div class="station-glow ${isBest ? 'best' : ''}" style="width:${glowW}%;"></div>
            <div class="station-left">
              <span class="station-dot" style="background:${r.color};"></span>
              <div>
                <div class="station-name">${U.esc(r.name)} ${isBest ? `<span style="color:var(--green-text);">${IC.award(14)}</span>` : ''}</div>
                <div class="station-sub">${r.price.toFixed(2)} ₾/კვტ·სთ • <strong style="color:var(--text);">${r.qty.toFixed(1)} კვტ·სთ</strong></div>
              </div>
            </div>
            <div class="station-right">
              <div class="station-dist">${primary}</div>
              <div class="station-extra">${extraKm > 0 ? ('+' + extraKm + ' კმ მეტი') : ('≈ ' + U.fmtInt(r.km) + ' კმ')}</div>
            </div>
          </div>
        `;
      }).join('');
    }

    const grade = app.state.fuelCalc.grade || 'prem';
    const mode = app.state.fuelCalc.mode || 'std';
    const stations = priceData.stations || FALLBACK_DATA.stations;

    const rows = stations.map(st => {
      const pr = resolveStationPricing(st, grade, mode);
      const liters = budget / pr.effP;
      const km = (liters / cons) * 100;
      const mi = km / window.GP_DATA.MI_TO_KM;
      return { ...st, effP: pr.effP, tag: pr.tag, tagMuted: pr.tagMuted, isCustom: pr.isCustom, liters, km, mi };
    }).sort((a, b) => b.km - a.km);

    const bestKm = rows[0].km || 1;
    const worstKm = rows[rows.length - 1].km;
    const worstLiters = rows[rows.length - 1].liters;
    const spanKm = Math.max(0.01, bestKm - worstKm);

    return rows.map((r, idx) => {
      const isBest = idx === 0;
      const extraKm = Math.round(r.km - worstKm);
      const extraMi = Math.round(extraKm / window.GP_DATA.MI_TO_KM);
      const extraLiters = r.liters - worstLiters;
      const primaryDist = car.unit === 'mi' ? (U.fmtInt(r.mi) + ' mi') : (U.fmtInt(r.km) + ' კმ');
      const secDist = car.unit === 'mi' ? ('≈ ' + U.fmtInt(r.km) + ' კმ') : ('≈ ' + U.fmtInt(r.mi) + ' mi');
      const extraTxt = car.unit === 'mi'
        ? ('+' + extraMi + ' mi' + (extraLiters >= 0.1 ? (' • +' + extraLiters.toFixed(1) + ' ლ') : ''))
        : ('+' + extraKm + ' კმ' + (extraLiters >= 0.1 ? (' • +' + extraLiters.toFixed(1) + ' ლ') : ''));
      const glowW = spanKm > 0.5
        ? Math.round(16 + ((r.km - worstKm) / spanKm) * 84)
        : 100;

      return `
        <div class="station-row ${isBest ? 'best' : ''}" onclick="window.GP_PRICES.openEditStationPriceModal('${U.esc(r.id)}')" style="cursor:pointer;" title="დააჭირე ბარათის ფასდაკლების ან ფასის შესაცვლელად">
          <div class="station-glow ${isBest ? 'best' : ''}" style="width:${glowW}%;"></div>
          <div class="station-left">
            <span class="station-dot" style="background:${r.color};"></span>
            <div style="min-width:0;">
              <div class="station-name">
                <span>${U.esc(r.name)}</span>
                ${isBest ? `<span style="color:var(--green-text);">${IC.award(14)}</span>` : ''}
                ${r.tag ? `<span class="station-tag ${r.tagMuted ? 'muted' : ''}">${U.esc(r.tag)}</span>` : ''}
              </div>
              <div class="station-sub">${r.effP.toFixed(2)} ₾/ლ • <strong style="color:var(--text);">${r.liters.toFixed(2)} ლ</strong></div>
            </div>
          </div>
          <div class="station-right">
            <div class="station-dist">${primaryDist}</div>
            <div class="station-extra" style="${extraKm > 0 && !isBest ? 'color:var(--green-text);' : ''}">${extraKm > 0 ? extraTxt : secDist}</div>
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
    getReferenceUnitPrice,
    getBestStationSummary,
    countActiveCardDiscounts,
    buildStationsListHtml,
    openAllDiscountsModal,
    saveAllCardDiscounts,
    clearAllCardDiscounts,
    openEditStationPriceModal,
    saveStationPrice,
    resetStationPrice
  };
})();
