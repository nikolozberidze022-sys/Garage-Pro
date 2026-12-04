/* ==========================================================================
   Garage PRO — 3-Step Add/Edit Vehicle Wizard & Garage Manager (Safe Delete)
   Top 30 Brands in Georgia × 10 Models = 300 Models (incl. Alfa Romeo Tonale)
   ========================================================================== */

window.GP_WIZARD = (function () {
  let wiz = {
    step: 1,
    brand: 'Alfa Romeo',
    model: 'Tonale',
    customBrand: '',
    customModel: '',
    year: 2022,
    vin: '',
    engineType: 'hybrid',
    engineVol: '1.5T',
    transmission: 'ავტომატი',
    unit: 'km',
    odometer: 50000,
    search: ''
  };

  function openAddWizard(presetBrand, presetModel) {
    const b = presetBrand || 'Toyota';
    const models = window.GP_DATA.BRAND_CATALOG[b] || [];
    const m = presetModel || models[0] || '';
    const preset = window.GP_DATA.getPresetFor(b, m);
    wiz = {
      step: 1,
      brand: b,
      model: m,
      customBrand: '',
      customModel: '',
      year: b === 'Alfa Romeo' && m === 'Tonale' ? 2023 : 2018,
      vin: '',
      engineType: preset.engineType,
      engineVol: preset.engineVol,
      transmission: preset.transmission,
      unit: preset.unit,
      odometer: preset.unit === 'mi' ? 65000 : 85000,
      search: ''
    };
    renderWizard();
  }

  async function decodeWizardVin() {
    const inp = document.getElementById('wizVinInput');
    const btn = document.getElementById('wizVinBtn');
    const raw = inp ? inp.value : wiz.vin;
    const clean = window.GP_VIN.cleanVin(raw);
    wiz.vin = clean;
    if (inp) inp.value = clean;

    const check = window.GP_VIN.validateVin(clean);
    if (!check.ok) {
      window.GP_UTILS.showToast(check.reason);
      return;
    }

    if (btn) { btn.textContent = '⏳...'; btn.disabled = true; }
    const res = await window.GP_VIN.decodeVin(clean);
    if (btn) { btn.textContent = '🔍 შევსება'; btn.disabled = false; }

    if (!res.ok) {
      window.GP_UTILS.showToast(res.error);
      return;
    }

    const d = res.data;
    if (d.brand) {
      if (window.GP_DATA.BRAND_CATALOG[d.brand]) {
        wiz.brand = d.brand;
        wiz.customBrand = '';
      } else {
        wiz.customBrand = d.brand;
      }
    }
    if (d.model) {
      const catModels = window.GP_DATA.BRAND_CATALOG[wiz.brand] || [];
      if (catModels.includes(d.model)) {
        wiz.model = d.model;
        wiz.customModel = '';
      } else {
        wiz.customModel = d.model;
      }
    }
    if (d.year) wiz.year = d.year;
    if (d.engineType) wiz.engineType = d.engineType;
    if (d.engineVol) wiz.engineVol = d.engineVol;
    if (d.transmission) wiz.transmission = d.transmission;
    if (d.unit) wiz.unit = d.unit;

    wiz.step = d.model ? 2 : 1;
    renderWizard();
    window.GP_UTILS.showToast((d.brand + ' ' + d.model + ' ' + d.year).trim() + ' • ' + d.source);
  }

  function applyPresetDefaults() {
    const activeBrand = wiz.customBrand.trim() || wiz.brand;
    const activeModel = wiz.customModel.trim() || wiz.model;
    const preset = window.GP_DATA.getPresetFor(activeBrand, activeModel);
    wiz.engineType = preset.engineType;
    wiz.engineVol = preset.engineVol;
    wiz.transmission = preset.transmission;
    wiz.unit = preset.unit;
  }

  function setBrand(b) {
    wiz.brand = b;
    wiz.customBrand = '';
    const models = window.GP_DATA.BRAND_CATALOG[b] || [];
    wiz.model = models[0] || '';
    wiz.customModel = '';
    applyPresetDefaults();
    renderWizard();
  }

  function setModel(m) {
    wiz.model = m;
    wiz.customModel = '';
    applyPresetDefaults();
    renderWizard();
  }

  function setEngine(key) {
    wiz.engineType = key;
    if (key === 'ev') {
      wiz.transmission = 'რედუქტორი (EV)';
      if (!wiz.engineVol.includes('kWh')) wiz.engineVol = '75 kWh';
    } else {
      if (wiz.transmission === 'რედუქტორი (EV)') wiz.transmission = 'ავტომატი';
      if (wiz.engineVol.includes('kWh')) {
        wiz.engineVol = key === 'petrol_turbo' ? '1.4T' : '2.0';
      } else if (key === 'petrol_turbo' && !/T$/i.test(wiz.engineVol) && wiz.engineVol.length <= 4) {
        wiz.engineVol = wiz.engineVol + 'T';
      } else if (key !== 'petrol_turbo' && /T$/i.test(wiz.engineVol)) {
        wiz.engineVol = wiz.engineVol.slice(0, -1);
      }
    }
    renderWizard();
  }

  function setVolume(v) {
    wiz.engineVol = (wiz.engineType === 'petrol_turbo' && !/T$/i.test(v) && !v.includes('kWh')) ? (v + 'T') : v;
    renderWizard();
  }

  function setUnit(u) {
    wiz.unit = u;
    renderWizard();
  }

  function setStep(s) {
    wiz.step = s;
    renderWizard();
  }

  function updateSearch(val) {
    wiz.search = val;
    const grid = document.getElementById('wizBrandGrid');
    if (!grid) return;
    const U = window.GP_UTILS;
    const brands = Object.keys(window.GP_DATA.BRAND_CATALOG).filter(
      b => !wiz.search || b.toLowerCase().includes(wiz.search.toLowerCase())
    );
    grid.innerHTML = brands.length
      ? brands.map(b => `<button type="button" class="wiz-chip ${wiz.brand === b ? 'active' : ''}" onclick="window.GP_WIZARD.setBrand('${U.esc(b)}')">${U.esc(b)}</button>`).join('')
      : '<div style="grid-column:1/-1;text-align:center;color:var(--muted);font-size:12.5px;padding:10px;">მარკა ვერ მოიძებნა — ჩაწერე ხელით ქვემოთ</div>';
  }

  function updateField(field, val) {
    wiz[field] = val;
  }

  function renderWizard() {
    const U = window.GP_UTILS;
    const D = window.GP_DATA;
    const brands = Object.keys(D.BRAND_CATALOG).filter(
      b => !wiz.search || b.toLowerCase().includes(wiz.search.toLowerCase())
    );
    const models = D.BRAND_CATALOG[wiz.brand] || [];
    const activeBrand = wiz.customBrand.trim() || wiz.brand;
    const activeModel = wiz.customModel.trim() || wiz.model;

    let body = '';
    if (wiz.step === 1) {
      body = `
        <div class="vin-quick-box">
          <div style="font-size:12px;color:var(--cyan);font-weight:800;margin-bottom:5px;">🔎 VIN კოდით ავტომატური შევსება (არასავალდებულო)</div>
          <div class="row" style="gap:6px;">
            <input type="text" id="wizVinInput" maxlength="17" placeholder="17-ნიშნა VIN (მაგ: 3VW267AJ5GM...)" value="${U.esc(wiz.vin)}" oninput="window.GP_WIZARD.updateField('vin', window.GP_VIN.cleanVin(this.value))" style="text-transform:uppercase;font-family:monospace;font-size:13.5px;" />
            <button type="button" id="wizVinBtn" class="btn btn-cyan btn-sm" style="white-space:nowrap;" onclick="window.GP_WIZARD.decodeWizardVin()">🔍 შევსება</button>
          </div>
        </div>
        <div style="font-size:12.5px;color:var(--cyan);font-weight:800;margin-bottom:6px;">ნაბიჯი 1 / 3 • ან აირჩიე მარკა და მოდელი (ტოპ 30)</div>
        <input type="text" placeholder="მოძებნე მარკა (მაგ: Alfa, BMW, Ford, Toyota)..." value="${U.esc(wiz.search)}" oninput="window.GP_WIZARD.updateSearch(this.value)" style="margin-bottom:8px;" />
        <div class="brand-grid" id="wizBrandGrid">
          ${brands.map(b => `<button type="button" class="wiz-chip ${wiz.brand === b ? 'active' : ''}" onclick="window.GP_WIZARD.setBrand('${U.esc(b)}')">${U.esc(b)}</button>`).join('')}
        </div>
        <div style="font-size:12px;color:var(--muted);font-weight:700;margin-bottom:5px;">${U.esc(wiz.brand)} — ტოპ 10 მოდელი:</div>
        <div class="model-grid">
          ${models.map(m => `<button type="button" class="wiz-chip ${wiz.model === m && !wiz.customModel ? 'active' : ''}" onclick="window.GP_WIZARD.setModel('${U.esc(m)}')">${U.esc(m)}</button>`).join('')}
        </div>
        <div class="grid-2" style="margin-bottom:0;">
          <input type="text" placeholder="სხვა მარკა (არასავალდ.)" value="${U.esc(wiz.customBrand)}" oninput="window.GP_WIZARD.updateField('customBrand', this.value)" />
          <input type="text" placeholder="სხვა მოდელი (ხელით)" value="${U.esc(wiz.customModel)}" oninput="window.GP_WIZARD.updateField('customModel', this.value)" />
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-ghost" onclick="window.GP_UTILS.closeModal()">გაუქმება</button>
          <button type="button" class="btn btn-cyan" style="flex:2;" onclick="window.GP_WIZARD.setStep(2)">შემდეგი →</button>
        </div>
      `;
    } else if (wiz.step === 2) {
      const isEv = wiz.engineType === 'ev';
      const volChips = isEv ? D.EV_BATTERY_CHIPS : D.VOLUME_CHIPS;
      const cleanVol = String(wiz.engineVol || '').replace(/T$/i, '');

      body = `
        <div style="font-size:12.5px;color:var(--cyan);font-weight:800;margin-bottom:6px;">ნაბიჯი 2 / 3 • ${U.esc(activeBrand)} ${U.esc(activeModel)}</div>
        <div style="font-size:12px;color:var(--muted);font-weight:700;margin-bottom:5px;">ძრავის / საწვავის ტიპი:</div>
        <div class="engine-grid">
          ${Object.entries(D.ENGINE_TYPES).map(([k, e]) => `
            <button type="button" class="engine-chip ${wiz.engineType === k ? 'active' : ''}" onclick="window.GP_WIZARD.setEngine('${k}')">
              ${e.icon} ${U.esc(e.label)}
            </button>
          `).join('')}
        </div>

        <div class="field" style="margin-bottom:10px;">
          <label>${isEv ? 'ბატარეის მოცულობა (kWh)' : 'ძრავის მოცულობა (მაგ: 1.4T, 2.0, 2.5)'}</label>
          <div class="vol-row">
            ${volChips.map(vc => `<button type="button" class="vol-chip ${(cleanVol === vc || wiz.engineVol === vc) ? 'active' : ''}" onclick="window.GP_WIZARD.setVolume('${U.esc(vc)}')">${U.esc(vc)}</button>`).join('')}
          </div>
          <input type="text" value="${U.esc(wiz.engineVol)}" placeholder="${isEv ? 'მაგ: 75 kWh' : 'მაგ: 1.4T, 2.5, 3.0D'}" oninput="window.GP_WIZARD.updateField('engineVol', this.value)" />
        </div>

        <div class="grid-2">
          <div class="field">
            <label>წელი</label>
            <input type="number" value="${wiz.year}" min="1980" max="2027" inputmode="numeric" oninput="window.GP_WIZARD.updateField('year', Number(this.value) || 2020)" />
          </div>
          <div class="field">
            <label>კოლოფი</label>
            <select onchange="window.GP_WIZARD.updateField('transmission', this.value)">
              ${D.TRANSMISSIONS.map(tr => `<option value="${U.esc(tr)}" ${wiz.transmission === tr ? 'selected' : ''}>${U.esc(tr)}</option>`).join('')}
            </select>
          </div>
        </div>

        <div class="grid-2" style="margin-bottom:0;">
          <div class="field">
            <label>გარბენის ერთეული</label>
            <div class="row" style="gap:6px;">
              <button type="button" class="wiz-chip ${wiz.unit === 'km' ? 'active' : ''}" style="flex:1;padding:10px 6px;" onclick="window.GP_WIZARD.setUnit('km')">კმ</button>
              <button type="button" class="wiz-chip ${wiz.unit === 'mi' ? 'active' : ''}" style="flex:1;padding:10px 6px;" onclick="window.GP_WIZARD.setUnit('mi')">მილი</button>
            </div>
          </div>
          <div class="field">
            <label>მიმდინარე გარბენი (${U.unitShort(wiz.unit)})</label>
            <input type="number" value="${wiz.odometer}" min="0" inputmode="numeric" oninput="window.GP_WIZARD.updateField('odometer', Math.max(0, Number(this.value) || 0))" />
          </div>
        </div>

        <div class="modal-actions">
          <button type="button" class="btn btn-ghost" onclick="window.GP_WIZARD.setStep(1)">← უკან</button>
          <button type="button" class="btn btn-cyan" style="flex:2;" onclick="window.GP_WIZARD.setStep(3)">ავტო-მორგება →</button>
        </div>
      `;
    } else {
      const eng = D.ENGINE_TYPES[wiz.engineType] || D.ENGINE_TYPES.petrol_na;
      const previewTrackers = D.buildTrackersForVehicle(wiz.engineType, wiz.unit, wiz.odometer, U.makeId);
      const preset = D.getPresetFor(activeBrand, activeModel);

      body = `
        <div style="font-size:12.5px;color:#34d399;font-weight:800;margin-bottom:6px;">ნაბიჯი 3 / 3 • აპი მორგებულია შენს მანქანაზე ✓</div>
        <div style="background:var(--bg);border:1px solid #26406b;border-radius:13px;padding:11px;margin-bottom:10px;">
          <div style="font-size:15.5px;font-weight:900;">${eng.icon} ${U.esc(activeBrand)} ${U.esc(activeModel)} (${wiz.year})</div>
          <div style="font-size:12.5px;color:var(--muted);margin-top:3px;">
            ${U.esc(wiz.engineVol)} • ${U.esc(eng.label)} • ${U.esc(wiz.transmission)} • ${U.fmtInt(wiz.odometer)} ${U.unitLong(wiz.unit)}
          </div>
        </div>
        <div style="font-size:12px;color:var(--muted);font-weight:700;margin-bottom:6px;">ავტომატურად დაყენდება (${previewTrackers.length} სერვისი + 3 კალენდარული ვადა):</div>
        <div style="margin-bottom:10px;">
          ${previewTrackers.map(t => `
            <div style="display:flex;justify-content:space-between;gap:8px;font-size:12.5px;padding:5px 0;border-bottom:1px solid var(--border);">
              <span>${U.esc(t.name)}</span>
              <strong style="color:var(--cyan);white-space:nowrap;">${U.fmtInt(t.interval)} ${U.unitShort(wiz.unit)}</strong>
            </div>
          `).join('')}
        </div>
        <div style="font-size:12px;color:#cbd5e1;background:rgba(56,189,248,0.09);border:1px solid rgba(56,189,248,0.25);border-radius:10px;padding:8px 10px;">
          <strong>შპარგალკა:</strong> ${U.esc(preset.oilSpec)} • ყველა ინტერვალის და ვადის შეცვლა ნებისმიერ დროს შეგეძლება.
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-ghost" onclick="window.GP_WIZARD.setStep(2)">← უკან</button>
          <button type="button" class="btn btn-green" style="flex:2;" onclick="window.GP_WIZARD.saveNewVehicle()">✓ გარაჟში დამატება</button>
        </div>
      `;
    }

    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">მანქანის დამატება</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">✕</button>
      </div>
      ${body}
    `);
  }

  function saveNewVehicle() {
    const U = window.GP_UTILS;
    const D = window.GP_DATA;
    const app = window.GP_APP;
    const activeBrand = wiz.customBrand.trim() || wiz.brand;
    const activeModel = wiz.customModel.trim() || wiz.model || 'მოდელი';
    const preset = D.getPresetFor(activeBrand, activeModel);
    const odo = Math.max(0, Math.round(Number(wiz.odometer || 0)));

    const newVehicle = window.GP_STORAGE.normalizeVehicle({
      id: U.makeId('v'),
      brand: activeBrand,
      model: activeModel,
      year: Number(wiz.year || 2020),
      vin: window.GP_VIN.cleanVin(wiz.vin),
      engineType: wiz.engineType,
      engineVol: String(wiz.engineVol || '').trim(),
      transmission: wiz.transmission,
      unit: wiz.unit,
      odometer: odo,
      odometerExact: odo,
      specs: {
        oilSpec: wiz.engineType === 'ev' ? 'ძრავის ზეთი არ აქვს ⚡' : preset.oilSpec,
        coolant: preset.coolant,
        tires: preset.tires,
        tip: preset.tip
      },
      trackers: D.buildTrackersForVehicle(wiz.engineType, wiz.unit, odo, U.makeId),
      deadlines: D.buildDefaultDeadlines(U.makeId),
      fuelLogs: [],
      obdLogs: [],
      maintLogs: [],
      tripLogs: []
    });

    app.state.vehicles.unshift(newVehicle);
    app.state.activeVehicleId = newVehicle.id;

    // Auto-select matching fuel grade for this vehicle
    const eng = D.ENGINE_TYPES[newVehicle.engineType];
    if (eng && eng.defaultGrade && eng.defaultGrade !== 'ev') {
      app.state.fuelCalc.grade = eng.defaultGrade;
    }
    window.GP_PRICES.clearCustomCons();

    app.persist();
    U.closeModal();
    app.renderAll();
    U.showToast(activeBrand + ' ' + activeModel + ' დაემატა ✓');
  }

  /* -------------------- GARAGE MANAGER & SAFE VEHICLE DELETE -------------------- */
  function openGarageManager() {
    const U = window.GP_UTILS;
    const D = window.GP_DATA;
    const app = window.GP_APP;
    const cars = app.state.vehicles || [];

    const listHtml = cars.length === 0
      ? '<div class="empty-msg">გარაჟი ცარიელია — დაამატე პირველი მანქანა</div>'
      : cars.map(v => {
          const eng = D.ENGINE_TYPES[v.engineType] || D.ENGINE_TYPES.petrol_na;
          const isAct = v.id === app.state.activeVehicleId;
          return `
            <div class="garage-car-row">
              <button type="button" class="garage-car-btn ${isAct ? 'active' : ''}" onclick="window.GP_APP.selectVehicle('${U.esc(v.id)}'); window.GP_UTILS.closeModal();">
                <div style="min-width:0;">
                  <div style="font-weight:800;font-size:14.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${eng.icon} ${U.esc(v.brand)} ${U.esc(v.model)} (${v.year})</div>
                  <div style="font-size:12px;color:var(--muted);margin-top:2px;">${v.engineVol ? U.esc(v.engineVol) + ' • ' : ''}${U.esc(eng.short)} • ${U.fmtInt(v.odometer)} ${U.unitShort(v.unit)}</div>
                </div>
                ${isAct ? '<span class="badge badge-ok">აქტიური</span>' : ''}
              </button>
              <button type="button" class="btn btn-danger" style="padding:0 12px;flex-shrink:0;" title="მანქანის წაშლა" onclick="window.GP_WIZARD.confirmDeleteVehicle('${U.esc(v.id)}')">🗑️</button>
            </div>
          `;
        }).join('');

    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">ჩემი გარაჟი (${cars.length})</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">✕</button>
      </div>
      <div style="margin-bottom:10px;">${listHtml}</div>
      <button type="button" class="btn btn-cyan" style="width:100%;" onclick="window.GP_WIZARD.openAddWizard()">+ ახალი მანქანის დამატება</button>
    `);
  }

  function confirmDeleteVehicle(id) {
    const U = window.GP_UTILS;
    const car = window.GP_APP.state.vehicles.find(v => v.id === id);
    if (!car) return;
    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title" style="color:#fca5a5;">🗑️ მანქანის წაშლა</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_WIZARD.openGarageManager()">✕</button>
      </div>
      <p class="modal-sub" style="color:#cbd5e1;line-height:1.45;">
        ნამდვილად წაშალო <strong>${U.esc(car.brand)} ${U.esc(car.model)} (${car.year})</strong>? ამ მანქანის სერვისები, ჩასხმები და ვადები წაიშლება.
      </p>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="window.GP_WIZARD.openGarageManager()">უკან</button>
        <button type="button" class="btn btn-danger" onclick="window.GP_WIZARD.deleteVehicle('${U.esc(car.id)}')">✓ დიახ, წაშლა</button>
      </div>
    `);
  }

  function deleteVehicle(id) {
    const app = window.GP_APP;
    const car = app.state.vehicles.find(v => v.id === id);
    if (app.state.activeTrip && app.state.activeTrip.vehicleId === id) {
      window.GP_GPS.cancelTrip();
    }
    app.state.vehicles = app.state.vehicles.filter(v => v.id !== id);
    if (app.state.activeVehicleId === id) {
      app.state.activeVehicleId = app.state.vehicles[0] ? app.state.vehicles[0].id : null;
      window.GP_PRICES.clearCustomCons();
    }
    app.persist();
    window.GP_UTILS.closeModal();
    app.renderAll();
    if (car) window.GP_UTILS.showToast(car.brand + ' ' + car.model + ' წაიშალა');
  }

  return {
    openAddWizard,
    decodeWizardVin,
    openGarageManager,
    confirmDeleteVehicle,
    deleteVehicle,
    setBrand,
    setModel,
    setEngine,
    setVolume,
    setUnit,
    setStep,
    updateSearch,
    updateField,
    saveNewVehicle
  };
})();
