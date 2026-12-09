/* ==========================================================================
   Garage PRO — Simplified 3-Step Add Vehicle Wizard & Garage Manager
   Brand logos immediately at top • Collapsible VIN Auto-Fill • Zero fake dates
   Top 30 Brands in Georgia × 10 Models = 300 Models • Strict Formal KA/EN
   ========================================================================== */

window.GP_WIZARD = (function () {
  let wiz = {
    step: 1,
    brand: 'Toyota',
    model: 'Prius',
    customBrand: '',
    customModel: '',
    year: 2020,
    vin: '',
    vinOpen: false,
    engineType: 'hybrid',
    engineVol: '1.8',
    transmission: 'ავტომატი',
    unit: 'km',
    odometer: 85000,
    search: ''
  };

  function isEn() {
    return !!(window.GP_I18N && window.GP_I18N.isEn());
  }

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
      year: b === 'Alfa Romeo' && m === 'Tonale' ? 2023 : 2019,
      vin: '',
      vinOpen: false,
      engineType: preset.engineType,
      engineVol: preset.engineVol,
      transmission: preset.transmission,
      unit: preset.unit,
      odometer: preset.unit === 'mi' ? 65000 : 85000,
      search: ''
    };
    renderWizard();
  }

  function toggleVinPanel() {
    wiz.vinOpen = !wiz.vinOpen;
    renderWizard();
    if (wiz.vinOpen) {
      const inp = document.getElementById('wizVinInput');
      if (inp) inp.focus();
    }
  }

  async function decodeWizardVin() {
    const IC = window.GP_ICONS;
    const en = isEn();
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

    if (btn) { btn.innerHTML = en ? 'Checking...' : 'მოწმდება...'; btn.disabled = true; }
    const res = await window.GP_VIN.decodeVin(clean);
    if (btn) { btn.innerHTML = IC.search(14) + (en ? ' Decode' : ' შევსება'); btn.disabled = false; }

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

  function brandChipHtml(b) {
    const U = window.GP_UTILS;
    const logo = window.GP_LOGOS.getBrandLogo(b, 20);
    return `<button type="button" class="wiz-chip ${wiz.brand === b ? 'active' : ''}" onclick="window.GP_WIZARD.setBrand('${U.esc(b)}')">${logo}<span>${U.esc(b)}</span></button>`;
  }

  function updateSearch(val) {
    wiz.search = val;
    const grid = document.getElementById('wizBrandGrid');
    if (!grid) return;
    const brands = Object.keys(window.GP_DATA.BRAND_CATALOG).filter(
      b => !wiz.search || b.toLowerCase().includes(wiz.search.toLowerCase())
    );
    grid.innerHTML = brands.length
      ? brands.map(brandChipHtml).join('')
      : `<div style="grid-column:1/-1;text-align:center;color:var(--muted);font-size:12px;padding:10px;">${isEn() ? 'Brand not found — enter manually below' : 'მარკა ვერ მოიძებნა — მიუთითეთ ხელით ქვემოთ'}</div>`;
  }

  function updateField(field, val) {
    wiz[field] = val;
  }

  function renderWizard() {
    const U = window.GP_UTILS;
    const D = window.GP_DATA;
    const IC = window.GP_ICONS;
    const en = isEn();
    const brands = Object.keys(D.BRAND_CATALOG).filter(
      b => !wiz.search || b.toLowerCase().includes(wiz.search.toLowerCase())
    );
    const models = D.BRAND_CATALOG[wiz.brand] || [];
    const activeBrand = wiz.customBrand.trim() || wiz.brand;
    const activeModel = wiz.customModel.trim() || wiz.model;

    let body = '';
    if (wiz.step === 1) {
      // Brand logos appear IMMEDIATELY at top; VIN lookup collapsed into neat expandable button!
      body = `
        <div style="font-size:12px;color:var(--accent-text);font-weight:800;margin-bottom:6px;">${en ? 'Step 1 / 3 • Select Brand & Model' : 'ნაბიჯი 1 / 3 • აირჩიეთ მარკა და მოდელი'}</div>
        <div class="brand-grid" id="wizBrandGrid">
          ${brands.map(brandChipHtml).join('')}
        </div>
        <input type="text" placeholder="${en ? 'Search brand (e.g. Toyota, BMW, Mercedes)...' : 'მოძებნეთ მარკა (მაგ: Toyota, BMW, Mercedes)...'}" value="${U.esc(wiz.search)}" oninput="window.GP_WIZARD.updateSearch(this.value)" style="margin-bottom:8px;" />
        <div style="font-size:11.5px;color:var(--muted);font-weight:700;margin-bottom:5px;">${U.esc(wiz.brand)} — ${en ? 'Popular Models:' : 'პოპულარული მოდელები:'}</div>
        <div class="model-grid">
          ${models.map(m => `<button type="button" class="wiz-chip row-chip ${wiz.model === m && !wiz.customModel ? 'active' : ''}" onclick="window.GP_WIZARD.setModel('${U.esc(m)}')">${U.esc(m)}</button>`).join('')}
        </div>
        <div class="grid-2" style="margin-bottom:8px;">
          <input type="text" placeholder="${en ? 'Other brand (optional)' : 'სხვა მარკა (არასავალდ.)'}" value="${U.esc(wiz.customBrand)}" oninput="window.GP_WIZARD.updateField('customBrand', this.value)" />
          <input type="text" placeholder="${en ? 'Other model (manual)' : 'სხვა მოდელი (ხელით)'}" value="${U.esc(wiz.customModel)}" oninput="window.GP_WIZARD.updateField('customModel', this.value)" />
        </div>
        <div class="vin-collapse-wrap">
          <button type="button" class="vin-collapse-btn" onclick="window.GP_WIZARD.toggleVinPanel()">
            <span class="row" style="gap:6px;">${IC.shield(14)} <span>${en ? 'Have a VIN code? Auto-fill' : 'გაქვთ VIN კოდი? ავტომატური შევსება'}</span></span>
            <span>${wiz.vinOpen ? IC.chevUp(14) : IC.chevDown(14)}</span>
          </button>
          ${wiz.vinOpen ? `
            <div style="margin-top:8px;">
              <div class="row" style="gap:6px;">
                <input type="text" id="wizVinInput" maxlength="17" placeholder="${en ? '17-character VIN' : '17-ნიშნა VIN კოდი'}" value="${U.esc(wiz.vin)}" oninput="window.GP_WIZARD.updateField('vin', window.GP_VIN.cleanVin(this.value))" style="text-transform:uppercase;font-family:monospace;font-size:13px;" />
                <button type="button" id="wizVinBtn" class="btn btn-cyan btn-sm" style="white-space:nowrap;" onclick="window.GP_WIZARD.decodeWizardVin()">${IC.search(14)} ${en ? 'Decode' : 'შევსება'}</button>
              </div>
            </div>
          ` : ''}
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-ghost" onclick="window.GP_UTILS.closeModal()">${en ? 'Cancel' : 'გაუქმება'}</button>
          <button type="button" class="btn btn-cyan" style="flex:2;" onclick="window.GP_WIZARD.setStep(2)">${en ? 'Next →' : 'შემდეგი →'}</button>
        </div>
      `;
    } else if (wiz.step === 2) {
      const isEv = wiz.engineType === 'ev';
      const volChips = isEv ? D.EV_BATTERY_CHIPS : D.VOLUME_CHIPS;
      const cleanVol = String(wiz.engineVol || '').replace(/T$/i, '');

      body = `
        <div style="font-size:12px;color:var(--accent-text);font-weight:800;margin-bottom:7px;display:flex;align-items:center;gap:6px;">
          ${window.GP_LOGOS.getBrandLogo(activeBrand, 18)}
          <span>${en ? 'Step 2 / 3' : 'ნაბიჯი 2 / 3'} • ${U.esc(activeBrand)} ${U.esc(activeModel)}</span>
        </div>
        <div style="font-size:11.5px;color:var(--muted);font-weight:700;margin-bottom:5px;">${en ? 'Engine / Fuel Type:' : 'ძრავის / საწვავის ტიპი:'}</div>
        <div class="engine-grid">
          ${Object.entries(D.ENGINE_TYPES).map(([k, e]) => `
            <button type="button" class="engine-chip ${wiz.engineType === k ? 'active' : ''}" onclick="window.GP_WIZARD.setEngine('${k}')">
              ${IC.engineIcon(k, 15)} <span>${U.esc(e.label)}</span>
            </button>
          `).join('')}
        </div>

        <div class="field" style="margin-bottom:10px;">
          <label>${isEv ? (en ? 'Battery Capacity (kWh)' : 'ბატარეის მოცულობა (kWh)') : (en ? 'Engine Displacement (e.g. 1.4T, 2.0, 2.5)' : 'ძრავის მოცულობა (მაგ: 1.4T, 2.0, 2.5)')}</label>
          <div class="vol-row">
            ${volChips.map(vc => `<button type="button" class="vol-chip ${(cleanVol === vc || wiz.engineVol === vc) ? 'active' : ''}" onclick="window.GP_WIZARD.setVolume('${U.esc(vc)}')">${U.esc(vc)}</button>`).join('')}
          </div>
          <input type="text" value="${U.esc(wiz.engineVol)}" placeholder="${isEv ? '75 kWh' : '1.4T, 2.5, 3.0D'}" oninput="window.GP_WIZARD.updateField('engineVol', this.value)" />
        </div>

        <div class="grid-2">
          <div class="field">
            <label>${en ? 'Year' : 'წელი'}</label>
            <input type="number" value="${wiz.year}" min="1980" max="2027" inputmode="numeric" oninput="window.GP_WIZARD.updateField('year', Number(this.value) || 2020)" />
          </div>
          <div class="field">
            <label>${en ? 'Transmission' : 'გადაცემათა კოლოფი'}</label>
            <select onchange="window.GP_WIZARD.updateField('transmission', this.value)">
              ${D.TRANSMISSIONS.map(tr => `<option value="${U.esc(tr)}" ${wiz.transmission === tr ? 'selected' : ''}>${U.esc(tr)}</option>`).join('')}
            </select>
          </div>
        </div>

        <div class="grid-2" style="margin-bottom:0;">
          <div class="field">
            <label>${en ? 'Distance Unit' : 'გარბენის ერთეული'}</label>
            <div class="row" style="gap:6px;">
              <button type="button" class="wiz-chip row-chip ${wiz.unit === 'km' ? 'active' : ''}" style="flex:1;padding:10px 6px;" onclick="window.GP_WIZARD.setUnit('km')">${en ? 'km' : 'კმ'}</button>
              <button type="button" class="wiz-chip row-chip ${wiz.unit === 'mi' ? 'active' : ''}" style="flex:1;padding:10px 6px;" onclick="window.GP_WIZARD.setUnit('mi')">${en ? 'mi' : 'მილი'}</button>
            </div>
          </div>
          <div class="field">
            <label>${en ? 'Current Odometer' : 'მიმდინარე გარბენი'} (${U.unitShort(wiz.unit)})</label>
            <input type="number" value="${wiz.odometer}" min="0" inputmode="numeric" oninput="window.GP_WIZARD.updateField('odometer', Math.max(0, Number(this.value) || 0))" />
          </div>
        </div>

        <div class="modal-actions">
          <button type="button" class="btn btn-ghost" onclick="window.GP_WIZARD.setStep(1)">${en ? '← Back' : '← უკან'}</button>
          <button type="button" class="btn btn-cyan" style="flex:2;" onclick="window.GP_WIZARD.setStep(3)">${en ? 'Review →' : 'შემდეგი →'}</button>
        </div>
      `;
    } else {
      const eng = D.ENGINE_TYPES[wiz.engineType] || D.ENGINE_TYPES.petrol_na;
      const previewTrackers = D.buildTrackersForVehicle(wiz.engineType, wiz.unit, wiz.odometer, U.makeId);
      const preset = D.getPresetFor(activeBrand, activeModel);

      body = `
        <div style="font-size:12px;color:var(--green-text);font-weight:800;margin-bottom:6px;display:flex;align-items:center;gap:5px;">
          ${IC.check(15)} <span>${en ? 'Step 3 / 3 • Configured for Your Vehicle' : 'ნაბიჯი 3 / 3 • მორგებულია თქვენს ავტომობილზე'}</span>
        </div>
        <div style="background:var(--bg-input);border-radius:13px;padding:12px;margin-bottom:10px;display:flex;align-items:center;gap:11px;">
          <div class="garage-logo-box">${window.GP_LOGOS.getBrandLogo(activeBrand, 22)}</div>
          <div style="min-width:0;">
            <div style="font-size:15px;font-weight:800;">${U.esc(activeBrand)} ${U.esc(activeModel)} (${wiz.year})</div>
            <div style="font-size:12px;color:var(--muted);margin-top:2px;">
              ${U.esc(wiz.engineVol)} • ${U.esc(eng.label)} • ${U.esc(wiz.transmission)} • ${U.fmtInt(wiz.odometer)} ${U.unitLong(wiz.unit)}
            </div>
          </div>
        </div>
        <div style="font-size:11.5px;color:var(--muted);font-weight:700;margin-bottom:6px;">${en ? ('Service intervals (' + previewTrackers.length + ' items):') : ('სერვის-ინტერვალები (' + previewTrackers.length + ' პუნქტი):')}</div>
        <div style="margin-bottom:10px;">
          ${previewTrackers.map(t => `
            <div style="display:flex;justify-content:space-between;gap:8px;font-size:12px;padding:6px 0;border-bottom:1px solid var(--hairline);">
              <span>${U.esc(t.name)}</span>
              <strong class="tnum" style="color:var(--accent-text);white-space:nowrap;">${U.fmtInt(t.interval)} ${U.unitShort(wiz.unit)}</strong>
            </div>
          `).join('')}
        </div>
        <div style="font-size:12px;color:var(--text-soft);background:var(--accent-tint);border-radius:10px;padding:9px 11px;">
          <strong>${en ? 'Vehicle Passport:' : 'ავტომობილის პასპორტი:'}</strong> ${U.esc(preset.oilSpec)} • ${en ? 'All intervals and deadlines can be edited anytime.' : 'ყველა ინტერვალისა და ვადის რედაქტირება ნებისმიერ დროს შეგიძლიათ.'}
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-ghost" onclick="window.GP_WIZARD.setStep(2)">${en ? '← Back' : '← უკან'}</button>
          <button type="button" class="btn btn-green" style="flex:2;" onclick="window.GP_WIZARD.saveNewVehicle()">${IC.check(15)} ${en ? 'Add Vehicle' : 'ავტომობილის დამატება'}</button>
        </div>
      `;
    }

    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.car(18)} ${en ? 'Add Vehicle' : 'ავტომობილის დამატება'}</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>
      ${body}
    `);
  }

  function saveNewVehicle() {
    const U = window.GP_UTILS;
    const D = window.GP_DATA;
    const app = window.GP_APP;
    const wasFirstCar = !app.state.vehicles || app.state.vehicles.length === 0;
    const activeBrand = wiz.customBrand.trim() || wiz.brand;
    const activeModel = wiz.customModel.trim() || wiz.model || (isEn() ? 'Model' : 'მოდელი');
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
        oilSpec: wiz.engineType === 'ev' ? 'ძრავის ზეთი არ აქვს (EV)' : preset.oilSpec,
        coolant: preset.coolant,
        tires: preset.tires,
        tip: preset.tip
      },
      trackers: D.buildTrackersForVehicle(wiz.engineType, wiz.unit, odo, U.makeId),
      deadlines: D.buildDefaultDeadlines(U.makeId), // Empty dates — zero fake future dates
      fuelLogs: [],
      obdLogs: [],
      maintLogs: [],
      tripLogs: [],
      monthlyTripArchive: {}
    });

    app.state.vehicles.unshift(newVehicle);
    app.state.activeVehicleId = newVehicle.id;

    const eng = D.ENGINE_TYPES[newVehicle.engineType];
    if (eng && eng.defaultGrade && eng.defaultGrade !== 'ev') {
      app.state.fuelCalc.grade = eng.defaultGrade;
    }
    window.GP_PRICES.clearCustomCons();

    app.persist();
    U.closeModal();
    app.renderAll();
    U.showToast(activeBrand + ' ' + activeModel + (isEn() ? ' added' : ' დაემატა'));

    if (wasFirstCar && typeof app.maybeStartSpotlightTutorial === 'function') {
      setTimeout(() => app.maybeStartSpotlightTutorial(false), 380);
    }
  }

  /* -------------------- GARAGE MANAGER & SAFE VEHICLE DELETE -------------------- */
  function openGarageManager() {
    const U = window.GP_UTILS;
    const D = window.GP_DATA;
    const IC = window.GP_ICONS;
    const app = window.GP_APP;
    const en = isEn();
    const cars = app.state.vehicles || [];

    const listHtml = cars.length === 0
      ? `<div class="empty-msg">${en ? 'No vehicles yet — add your first vehicle' : 'ავტომობილები ჯერ არ არის დამატებული'}</div>`
      : cars.map(v => {
          const eng = D.ENGINE_TYPES[v.engineType] || D.ENGINE_TYPES.petrol_na;
          const isAct = v.id === app.state.activeVehicleId;
          return `
            <div class="garage-car-row">
              <button type="button" class="garage-car-btn ${isAct ? 'active' : ''}" onclick="window.GP_APP.selectVehicle('${U.esc(v.id)}'); window.GP_UTILS.closeModal();">
                <div class="row" style="min-width:0;gap:10px;">
                  <div class="garage-logo-box">${window.GP_LOGOS.getBrandLogo(v.brand, 21)}</div>
                  <div style="min-width:0;">
                    <div style="font-weight:800;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${U.esc(v.brand)} ${U.esc(v.model)} (${v.year})</div>
                    <div style="font-size:11.5px;color:var(--muted);margin-top:2px;">${v.engineVol ? U.esc(v.engineVol) + ' • ' : ''}${U.esc(eng.short)} • ${U.fmtInt(v.odometer)} ${U.unitShort(v.unit)}</div>
                  </div>
                </div>
                ${isAct ? `<span class="badge badge-ok">${en ? 'Active' : 'აქტიური'}</span>` : ''}
              </button>
              <button type="button" class="btn btn-danger" style="padding:0 11px;flex-shrink:0;" title="${en ? 'Delete vehicle' : 'ავტომობილის წაშლა'}" onclick="window.GP_WIZARD.confirmDeleteVehicle('${U.esc(v.id)}')">${IC.trash(15)}</button>
            </div>
          `;
        }).join('');

    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.car(18)} ${en ? 'My Vehicles' : 'ჩემი ავტომობილები'} (${cars.length})</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>
      <div style="margin-bottom:10px;">${listHtml}</div>
      <button type="button" class="btn btn-cyan" style="width:100%;" onclick="window.GP_WIZARD.openAddWizard()">${IC.plus(16)} ${en ? 'Add New Vehicle' : 'ახალი ავტომობილის დამატება'}</button>
    `);
  }

  function confirmDeleteVehicle(id) {
    const U = window.GP_UTILS;
    const IC = window.GP_ICONS;
    const en = isEn();
    const car = window.GP_APP.state.vehicles.find(v => v.id === id);
    if (!car) return;
    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title" style="color:var(--red-text);">${IC.trash(17)} ${en ? 'Delete Vehicle' : 'ავტომობილის წაშლა'}</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_WIZARD.openGarageManager()">${IC.x(15)}</button>
      </div>
      <p class="modal-sub" style="color:var(--text-soft);line-height:1.45;">
        ${en
          ? ('Are you sure you want to delete <strong>' + U.esc(car.brand + ' ' + car.model + ' (' + car.year + ')') + '</strong>? All associated services, refuels, and trips will be removed.')
          : ('ნამდვილად გსურთ <strong>' + U.esc(car.brand + ' ' + car.model + ' (' + car.year + ')') + '</strong>-ის წაშლა? ამ ავტომობილის სერვისები, ჩასხმები და მგზავრობები წაიშლება.')}
      </p>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="window.GP_WIZARD.openGarageManager()">${en ? 'Back' : 'უკან'}</button>
        <button type="button" class="btn btn-danger" onclick="window.GP_WIZARD.deleteVehicle('${U.esc(car.id)}')">${en ? 'Delete' : 'დიახ, წაშლა'}</button>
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
    if (car) window.GP_UTILS.showToast(car.brand + ' ' + car.model + (isEn() ? ' deleted' : ' წაიშალა'));
  }

  return {
    openAddWizard,
    toggleVinPanel,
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
