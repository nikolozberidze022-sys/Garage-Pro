/* ==========================================================================
   Garage PRO — Main Application Controller (v1.0.4 Racing Emerald + Stage 1B)
   Zero system emojis • Universal Collapsible Sections • 125+ OBD • Driver Guide
   ========================================================================== */

window.GP_APP = (function () {
  const U = window.GP_UTILS;
  const D = window.GP_DATA;
  const IC = window.GP_ICONS;

  let loaded = window.GP_STORAGE.loadState();
  let state = loaded.state;
  let activeTab = 'garage';
  let obdSubTab = 'obd';
  let selectedDashIcon = null; // Starts collapsed so warning lights stay compact!
  let openObdCode = null;
  let openGuideId = null;
  let odoDrawerOpen = false;
  let consDrawerOpen = false;
  let lastAutoUpdateCheck = 0;
  let deferredPrompt = null;
  let editingHeroVin = false;
  let pendingVinDecoded = null;
  let lastTripCarId = null;
  let selectedHudZone = null;
  let selectedHudTrackerId = null;
  let pickerZone = 'all';
  let pickerSelectedPart = null;
  let pickerCustomOpen = false;

  const THEMES = {
    emerald: { label: 'Racing Emerald', dot: '#c9a96e', meta: '#0a0e0d', isLight: false },
    light:   { label: 'Pearl White',    dot: '#f8faf9', meta: '#f3f5f4', isLight: true },
    cockpit: { label: 'Cockpit Copper', dot: '#d4874d', meta: '#09090b', isLight: false },
    swiss:   { label: 'Swiss Ice Blue', dot: '#4c8df6', meta: '#000000', isLight: false },
    silver:  { label: 'Pure Silver',    dot: '#d4d8df', meta: '#0b0c0e', isLight: false }
  };

  const SECTION_IDS = ['dl', 'hud', 'gps', 'vin', 'qr', 'st', 'mpg', 'fill', 'flog', 'obddb', 'bat', 'myobd', 'pdf', 'mform', 'mlog', 'disp', 'bkp'];

  function persist() {
    window.GP_STORAGE.saveState(state);
  }

  function getActiveVehicle() {
    if (!state.vehicles || state.vehicles.length === 0) return null;
    return state.vehicles.find(v => v.id === state.activeVehicleId) || state.vehicles[0];
  }

  /* ==================== MONOCHROME STATIC SECTION ICONS ==================== */
  function injectStaticIcons() {
    const map = {
      icoHud: IC.car(15),
      icoGps: IC.nav(15),
      icoSrv: IC.wrench(15),
      icoVin: IC.shield(15),
      icoStations: IC.fuel(15),
      icoCharts: IC.barChart(15),
      icoMpg: IC.gauge(15),
      icoTripCalc: IC.calculator(15),
      icoFill: IC.plus(15),
      icoFlog: IC.file(15),
      icoObdDb: IC.search(15),
      icoBat: IC.battery(15),
      icoMyObd: IC.edit(15),
      icoQr: IC.qr(15),
      icoPdf: IC.file(15),
      icoMform: IC.wrench(15),
      icoMlog: IC.calendar(15),
      icoDisp: IC.sliders(15),
      icoBkp: IC.shield(15)
    };
    Object.entries(map).forEach(([id, svg]) => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = svg;
    });
    const syncBtn = document.getElementById('syncPricesBtn');
    if (syncBtn) syncBtn.innerHTML = IC.refresh(13) + ' განახლება';
    const updBtn = document.getElementById('checkUpdateBtn');
    if (updBtn) updBtn.innerHTML = IC.refresh(14) + ' განახლების შემოწმება';
  }

  /* ==================== UNIVERSAL COLLAPSIBLE SECTIONS ==================== */
  function isCollapsed(secId) {
    if (!state.collapsed) state.collapsed = Object.assign({}, window.GP_STORAGE.DEFAULT_COLLAPSED);
    if (state.collapsed[secId] === undefined) {
      return window.GP_STORAGE.DEFAULT_COLLAPSED[secId] !== false;
    }
    return state.collapsed[secId] !== false;
  }

  function toggleSection(secId) {
    if (!state.collapsed) state.collapsed = Object.assign({}, window.GP_STORAGE.DEFAULT_COLLAPSED);
    state.collapsed[secId] = !isCollapsed(secId);
    applySectionVisibility(secId);
    persist();
  }

  function openSection(secId) {
    if (!state.collapsed) state.collapsed = Object.assign({}, window.GP_STORAGE.DEFAULT_COLLAPSED);
    state.collapsed[secId] = false;
    applySectionVisibility(secId);
    persist();
    const el = document.getElementById('secHead-' + secId);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function applySectionVisibility(secId) {
    const body = document.getElementById('secBody-' + secId);
    const chev = document.getElementById('secChev-' + secId);
    const head = document.getElementById('secHead-' + secId);
    const collapsed = isCollapsed(secId);
    if (body) body.style.display = collapsed ? 'none' : 'block';
    if (chev) chev.innerHTML = collapsed ? IC.chevDown(16) : IC.chevUp(16);
    if (head) head.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
  }

  function applyAllCollapsed() {
    SECTION_IDS.forEach(applySectionVisibility);
  }

  function toggleOdoDrawer() {
    odoDrawerOpen = !odoDrawerOpen;
    const el = document.getElementById('odoEditDrawer');
    if (el) el.style.display = odoDrawerOpen ? 'block' : 'none';
    if (odoDrawerOpen) {
      const inp = document.getElementById('odoInput');
      if (inp) inp.focus();
    }
  }

  /* ==================== THEME & FONT ENGINE ==================== */
  function applyTheme() {
    const t = THEMES[state.theme] ? state.theme : 'emerald';
    state.theme = t;
    if (t === 'emerald') {
      document.documentElement.removeAttribute('data-theme');
    } else {
      document.documentElement.setAttribute('data-theme', t);
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', THEMES[t].meta);

    const isLight = !!THEMES[t].isLight;
    try {
      if (window.GarageProNative && typeof window.GarageProNative.setAppearanceMode === 'function') {
        window.GarageProNative.setAppearanceMode(isLight ? 'light' : 'dark');
      }
    } catch (e) {}
    const modeTopBtn = document.getElementById('themeModeTopBtn');
    if (modeTopBtn) {
      modeTopBtn.innerHTML = isLight ? IC.moon(15) : IC.sun(15);
      modeTopBtn.title = isLight ? 'მუქი რეჟიმი' : 'თეთრი რეჟიმი';
    }
    const segD = document.getElementById('modeSegDark');
    const segL = document.getElementById('modeSegLight');
    if (segD) segD.classList.toggle('active', !isLight);
    if (segL) segL.classList.toggle('active', isLight);
    const mSegD = document.getElementById('modalModeDark');
    const mSegL = document.getElementById('modalModeLight');
    if (mSegD) mSegD.classList.toggle('active', !isLight);
    if (mSegL) mSegL.classList.toggle('active', isLight);

    const grid = document.getElementById('themePickerGrid');
    if (grid) {
      grid.innerHTML = Object.entries(THEMES).map(([k, info]) => `
        <button type="button" class="theme-chip ${k === t ? 'active' : ''}" onclick="window.GP_APP.setTheme('${k}')">
          <span class="theme-dot" style="background:${info.dot};"></span>
          <span>${U.esc(info.label)}</span>
        </button>
      `).join('');
    }
    const modGrid = document.getElementById('modalThemeGrid');
    if (modGrid) {
      modGrid.innerHTML = Object.entries(THEMES).map(([k, info]) => `
        <button type="button" class="theme-chip ${k === t ? 'active' : ''}" onclick="window.GP_APP.setTheme('${k}')">
          <span class="theme-dot" style="background:${info.dot};"></span>
          <span>${U.esc(info.label)}</span>
        </button>
      `).join('');
    }
    updateDisplaySubtitle();
  }

  function setTheme(themeKey) {
    if (!THEMES[themeKey]) return;
    if (!THEMES[themeKey].isLight) {
      state.lastDarkTheme = themeKey;
    }
    state.theme = themeKey;
    applyTheme();
    persist();
    U.showToast(THEMES[themeKey].label);
  }

  function setAppearanceMode(mode) {
    if (mode === 'light') {
      setTheme('light');
    } else {
      const darkTarget = (state.lastDarkTheme && THEMES[state.lastDarkTheme] && !THEMES[state.lastDarkTheme].isLight)
        ? state.lastDarkTheme
        : 'emerald';
      setTheme(darkTarget);
    }
  }

  function toggleLightDark() {
    setAppearanceMode(state.theme === 'light' ? 'dark' : 'light');
  }

  function clampFontScale(val) {
    const num = Number(val);
    if (isNaN(num)) return 1.05;
    return Math.min(1.5, Math.max(0.9, Math.round(num * 20) / 20));
  }

  function updateDisplaySubtitle() {
    const pct = Math.round(clampFontScale(state.fontScale) * 100);
    const tName = (THEMES[state.theme] && THEMES[state.theme].label) || 'Racing Emerald';
    const tabPct = document.getElementById('fsTabPct');
    if (tabPct) tabPct.textContent = tName + ' • ' + pct + '%';
  }

  function applyFontScale() {
    const fs = clampFontScale(state.fontScale);
    state.fontScale = fs;
    document.documentElement.style.setProperty('--fs', String(fs));
    const pct = Math.round(fs * 100);

    const tabSlider = document.getElementById('fsTabSlider');
    if (tabSlider) tabSlider.value = pct;

    const modPct = document.getElementById('fsModalPct');
    const modSlider = document.getElementById('fsModalSlider');
    if (modPct) modPct.textContent = pct + '%';
    if (modSlider) modSlider.value = pct;

    document.querySelectorAll('.fs-preset-btn').forEach(btn => {
      const t = parseFloat(btn.getAttribute('data-fs'));
      btn.classList.toggle('active', Math.abs(t - fs) < 0.03);
    });
    updateDisplaySubtitle();
  }

  function setFontScale(val, silent) {
    state.fontScale = clampFontScale(val);
    applyFontScale();
    persist();
    if (!silent) U.showToast('შრიფტი: ' + Math.round(state.fontScale * 100) + '%');
  }

  function stepFontScale(delta) {
    setFontScale(Number(state.fontScale || 1.05) + delta);
  }

  function openFontModal() {
    const pct = Math.round(clampFontScale(state.fontScale) * 100);
    const car = getActiveVehicle();
    const previewCar = car ? (car.brand + ' ' + car.model) : 'Garage PRO';
    const isLight = state.theme === 'light';
    const isEn = window.GP_I18N && window.GP_I18N.isEn();
    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.sliders(17)} დიზაინი და შრიფტი</h3>
        <span id="fsModalPct" style="color:var(--accent-text);font-weight:900;">${pct}%</span>
      </div>
      <div style="font-size:11.5px;color:var(--muted);font-weight:700;margin-bottom:6px;">ენა / Language</div>
      <div class="seg-bar" style="margin-bottom:10px;">
        <button type="button" class="seg-btn ${!isEn ? 'active' : ''}" id="modalLangKa" onclick="window.GP_I18N.setLang('ka')">ქართული (KA)</button>
        <button type="button" class="seg-btn ${isEn ? 'active' : ''}" id="modalLangEn" onclick="window.GP_I18N.setLang('en')">English (EN)</button>
      </div>
      <div style="font-size:11.5px;color:var(--muted);font-weight:700;margin-bottom:6px;">რეჟიმი</div>
      <div class="seg-bar" style="margin-bottom:10px;">
        <button type="button" class="seg-btn ${!isLight ? 'active' : ''}" id="modalModeDark" onclick="window.GP_APP.setAppearanceMode('dark')">მუქი რეჟიმი</button>
        <button type="button" class="seg-btn ${isLight ? 'active' : ''}" id="modalModeLight" onclick="window.GP_APP.setAppearanceMode('light')">თეთრი რეჟიმი</button>
      </div>
      <div style="font-size:11.5px;color:var(--muted);font-weight:700;margin-bottom:6px;">ფერთა პალიტრა</div>
      <div class="theme-grid" id="modalThemeGrid"></div>
      <div style="font-size:11.5px;color:var(--muted);font-weight:700;margin-bottom:4px;">შრიფტის ზომა</div>
      <div class="fs-slider-row">
        <button type="button" class="btn btn-ghost" onclick="window.GP_APP.stepFontScale(-0.1)">A-</button>
        <input type="range" class="fs-range" id="fsModalSlider" min="90" max="150" step="5" value="${pct}" oninput="window.GP_APP.setFontScale(this.value / 100, true)" />
        <button type="button" class="btn btn-cyan" onclick="window.GP_APP.stepFontScale(0.1)">A+</button>
      </div>
      <div class="fs-presets">
        <button type="button" class="fs-preset-btn" data-fs="1.0" onclick="window.GP_APP.setFontScale(1.0)">სტანდარტული (100%)</button>
        <button type="button" class="fs-preset-btn" data-fs="1.1" onclick="window.GP_APP.setFontScale(1.1)">კომფორტული (110%)</button>
        <button type="button" class="fs-preset-btn" data-fs="1.3" onclick="window.GP_APP.setFontScale(1.3)">დიდი (130%)</button>
        <button type="button" class="fs-preset-btn" data-fs="1.45" onclick="window.GP_APP.setFontScale(1.45)">მაქსიმუმი (145%)</button>
      </div>
      <div class="fs-preview-box">
        <strong>ნიმუში:</strong> ${U.esc(previewCar)} • ძრავის ზეთამდე დარჩა 1,200 კმ
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-cyan" onclick="window.GP_UTILS.closeModal()">მზადაა</button>
      </div>
    `);
    applyTheme();
    applyFontScale();
  }

  /* ==================== VEHICLE SELECTION & NAVIGATION ==================== */
  function selectVehicle(id) {
    if (!state.vehicles.some(v => v.id === id)) return;
    state.activeVehicleId = id;
    const car = getActiveVehicle();
    const eng = D.ENGINE_TYPES[car.engineType];
    if (eng && eng.defaultGrade && eng.defaultGrade !== 'ev') {
      state.fuelCalc.grade = eng.defaultGrade;
    }
    window.GP_PRICES.clearCustomCons();
    selectedDashIcon = null;
    editingHeroVin = false;
    odoDrawerOpen = false;
    consDrawerOpen = false;
    lastTripCarId = null;
    selectedHudZone = null;
    selectedHudTrackerId = null;
    persist();
    renderAll();
    U.showToast(car.brand + ' ' + car.model);
  }

  function switchTab(tabId) {
    activeTab = tabId;
    document.querySelectorAll('.tab-view').forEach(s => s.classList.remove('active'));
    const target = document.getElementById('tab-' + tabId);
    if (target) target.classList.add('active');
    document.querySelectorAll('.nav-btn').forEach(b => {
      b.classList.toggle('active', b.getAttribute('data-tab') === tabId);
    });
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  /* ==================== VIN AUTO-FILL ==================== */
  function renderHeroVin(car) {
    const box = document.getElementById('heroVinBox');
    if (!box || !car) return;
    if (car.vin && !editingHeroVin) {
      box.innerHTML = `
        <div class="vin-saved-bar">
          <div style="min-width:0;">
            <div style="font-size:10.5px;color:var(--muted);text-transform:uppercase;letter-spacing:0.5px;">VIN კოდი</div>
            <div class="vin-code-txt">${U.esc(car.vin)}</div>
          </div>
          <div class="row" style="gap:5px;flex-shrink:0;">
            <button type="button" class="btn btn-ghost btn-sm" style="padding:6px 8px;" onclick="window.GP_VIN.copyVin('${U.esc(car.vin)}')" title="კოპირება">${IC.copy(14)}</button>
            <button type="button" class="btn btn-ghost btn-sm" style="padding:6px 8px;" onclick="window.GP_APP.startHeroVinEdit()" title="შეცვლა / განახლება">${IC.edit(14)}</button>
          </div>
        </div>
      `;
    } else {
      box.innerHTML = `
        <div style="margin-bottom:9px;">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;color:var(--muted);margin-bottom:6px;">
            <span>VIN კოდით ავტო-შევსება (17 ნიშანი)</span>
            ${car.vin ? `<button type="button" class="btn btn-ghost btn-sm" style="padding:2px 7px;font-size:11px;" onclick="window.GP_APP.cancelHeroVinEdit()">გაუქმება</button>` : ''}
          </div>
          <div class="row" style="gap:6px;">
            <input type="text" id="heroVinInput" maxlength="17" value="${U.esc(car.vin || '')}" placeholder="ჩაწერე 17-ნიშნა VIN..." style="text-transform:uppercase;font-family:monospace;font-size:13px;" />
            <button type="button" id="heroVinBtn" class="btn btn-cyan btn-sm" style="white-space:nowrap;padding:10px 12px;" onclick="window.GP_APP.decodeHeroVin()">${IC.search(14)} შევსება</button>
          </div>
        </div>
      `;
    }
  }

  function startHeroVinEdit() {
    editingHeroVin = true;
    renderHeroVin(getActiveVehicle());
    const inp = document.getElementById('heroVinInput');
    if (inp) inp.focus();
  }

  function cancelHeroVinEdit() {
    editingHeroVin = false;
    renderHeroVin(getActiveVehicle());
  }

  async function decodeHeroVin() {
    const car = getActiveVehicle();
    if (!car) return;
    const inp = document.getElementById('heroVinInput');
    const btn = document.getElementById('heroVinBtn');
    const clean = window.GP_VIN.cleanVin(inp ? inp.value : '');
    if (inp) inp.value = clean;

    const check = window.GP_VIN.validateVin(clean);
    if (!check.ok) {
      U.showToast(check.reason);
      return;
    }

    if (btn) { btn.innerHTML = 'მოწმდება...'; btn.disabled = true; }
    const res = await window.GP_VIN.decodeVin(clean);
    if (btn) { btn.innerHTML = IC.search(14) + ' შევსება'; btn.disabled = false; }

    if (!res.ok) {
      U.showToast(res.error);
      return;
    }

    const d = res.data;
    pendingVinDecoded = d;
    const eng = D.ENGINE_TYPES[d.engineType] || D.ENGINE_TYPES.petrol_na;
    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.shield(17)} VIN ამოიცნო</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>
      <p class="modal-sub" style="color:var(--green-text);font-weight:700;">${U.esc(d.source)} • ${U.esc(d.vin)}</p>
      <div style="background:var(--bg-input);border-radius:13px;padding:11px;margin-bottom:10px;">
        <div class="spec-row"><span class="spec-k">მარკა / მოდელი</span><span class="spec-v">${U.esc(d.brand)} ${U.esc(d.model || car.model)}</span></div>
        <div class="spec-row"><span class="spec-k">წელი</span><span class="spec-v">${d.year}</span></div>
        <div class="spec-row"><span class="spec-k">ძრავი / მოცულობა</span><span class="spec-v">${U.esc(d.engineVol || '—')} • ${U.esc(eng.label)}</span></div>
        <div class="spec-row"><span class="spec-k">კოლოფი</span><span class="spec-v">${U.esc(d.transmission || car.transmission)}</span></div>
        ${d.driveType ? `<div class="spec-row"><span class="spec-k">ამძრაობა</span><span class="spec-v">${U.esc(d.driveType)}</span></div>` : ''}
      </div>
      <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;color:var(--text-soft);margin-bottom:6px;cursor:pointer;">
        <input type="checkbox" id="vinRebuildTrackers" style="width:18px;height:18px;" />
        სერვის-ინტერვალებიც განახლდეს ამ ძრავის ტიპზე
      </label>
      <div style="font-size:11.5px;color:var(--muted);margin-bottom:10px;">
        მიმდინარე გარბენი VIN-ში არ ინახება და უცვლელი დარჩება.
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="window.GP_UTILS.closeModal()">გაუქმება</button>
        <button type="button" class="btn btn-green" onclick="window.GP_APP.confirmApplyHeroVin()">${IC.check(15)} შევსება</button>
      </div>
    `);
  }

  function confirmApplyHeroVin() {
    const car = getActiveVehicle();
    const d = pendingVinDecoded;
    if (!car || !d) return;
    const rebuild = document.getElementById('vinRebuildTrackers') && document.getElementById('vinRebuildTrackers').checked;

    car.vin = d.vin;
    if (d.brand) car.brand = d.brand;
    if (d.model) car.model = d.model;
    if (d.year) car.year = d.year;
    if (d.engineType) car.engineType = d.engineType;
    if (d.engineVol) car.engineVol = d.engineVol;
    if (d.transmission) car.transmission = d.transmission;

    const preset = D.getPresetFor(car.brand, car.model);
    car.specs = {
      oilSpec: car.engineType === 'ev' ? 'ძრავის ზეთი არ აქვს (EV)' : preset.oilSpec,
      coolant: preset.coolant,
      tires: preset.tires,
      tip: preset.tip
    };

    if (rebuild) {
      car.trackers = D.buildTrackersForVehicle(car.engineType, car.unit, car.odometer, U.makeId);
    }

    const eng = D.ENGINE_TYPES[car.engineType];
    if (eng && eng.defaultGrade && eng.defaultGrade !== 'ev') {
      state.fuelCalc.grade = eng.defaultGrade;
    }

    editingHeroVin = false;
    pendingVinDecoded = null;
    window.GP_PRICES.clearCustomCons();
    U.closeModal();
    persist();
    renderAll();
    U.showToast('მანქანის მონაცემები VIN-ით შეივსო');
  }

  /* ==================== TAB 1: GARAGE ACTIONS ==================== */
  function saveOdometer() {
    const car = getActiveVehicle();
    if (!car) return;
    const inp = document.getElementById('odoInput');
    const val = parseInt(inp.value, 10);
    if (isNaN(val) || val < 0) { U.showToast('ჩაწერე სწორი გარბენი'); return; }
    car.odometer = val;
    car.odometerExact = val;
    inp.value = '';
    odoDrawerOpen = false;
    persist();
    renderAll();
    U.showToast('გარბენი განახლდა');
  }

  function bumpOdo(delta) {
    const car = getActiveVehicle();
    if (!car) return;
    car.odometerExact = Math.max(0, Number(car.odometerExact || car.odometer) + delta);
    car.odometer = Math.round(car.odometerExact);
    persist();
    renderAll();
    U.showToast('+' + delta + ' ' + U.unitShort(car.unit));
  }

  function openDoneModal(id) {
    const car = getActiveVehicle();
    if (!car) return;
    const t = car.trackers.find(x => x.id === id);
    if (!t) return;
    const uLong = U.unitLong(car.unit);
    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.check(17)} ${U.esc(t.name)}</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>
      <p class="modal-sub">დაფიქსირდება ${U.fmtInt(car.odometer)} ${uLong}-ზე და დაემატება ისტორიაში</p>
      <div class="grid-2">
        <div class="field">
          <label>ხარჯი (₾)</label>
          <input type="number" id="mDoneCost" placeholder="0" step="0.5" inputmode="decimal" />
        </div>
        <div class="field">
          <label>ადგილი / ხელოსანი</label>
          <input type="text" id="mDonePlace" placeholder="მაგ: თეგეტა / DIY" />
        </div>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="window.GP_UTILS.closeModal()">გაუქმება</button>
        <button type="button" class="btn btn-green" onclick="window.GP_APP.confirmDoneModal('${U.esc(t.id)}')">დაფიქსირება</button>
      </div>
    `);
  }

  function confirmDoneModal(id) {
    const car = getActiveVehicle();
    if (!car) return;
    const t = car.trackers.find(x => x.id === id);
    if (!t) return;
    const cost = parseFloat(document.getElementById('mDoneCost').value) || 0;
    const place = (document.getElementById('mDonePlace').value || '').trim() || 'სერვისი';
    t.lastOdo = car.odometer;
    car.maintLogs.unshift({
      id: U.makeId('m'),
      date: U.todayIso(),
      title: t.name,
      cost,
      place,
      odo: car.odometer,
      note: 'ტრეკერიდან დაფიქსირებული'
    });
    U.closeModal();
    persist();
    renderAll();
    U.showToast('სერვისი ჩაიწერა');
  }

  function openEditTrackerModal(id) {
    const car = getActiveVehicle();
    if (!car) return;
    const t = car.trackers.find(x => x.id === id);
    if (!t) return;
    const uLong = U.unitLong(car.unit);
    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.edit(16)} ტრეკერის რედაქტირება</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>
      <div class="field" style="margin-bottom:8px;">
        <label>დასახელება</label>
        <input type="text" id="mEditName" value="${U.esc(t.name)}" />
      </div>
      <div class="grid-2">
        <div class="field">
          <label>ბოლო ცვლა (${uLong})</label>
          <input type="number" id="mEditLast" value="${t.lastOdo === null ? '' : t.lastOdo}" placeholder="ცარიელი = დასაგეგმი" inputmode="numeric" />
        </div>
        <div class="field">
          <label>ინტერვალი (${uLong})</label>
          <input type="number" id="mEditInt" value="${t.interval}" inputmode="numeric" />
        </div>
      </div>
      <div class="field">
        <label>შენიშვნა</label>
        <input type="text" id="mEditNote" value="${U.esc(t.note)}" />
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="window.GP_UTILS.closeModal()">გაუქმება</button>
        <button type="button" class="btn btn-cyan" onclick="window.GP_APP.confirmEditTracker('${U.esc(t.id)}')">შენახვა</button>
      </div>
    `);
  }

  function confirmEditTracker(id) {
    const car = getActiveVehicle();
    if (!car) return;
    const t = car.trackers.find(x => x.id === id);
    if (!t) return;
    const nm = document.getElementById('mEditName').value.trim();
    const lastRaw = document.getElementById('mEditLast').value.trim();
    const intVal = parseInt(document.getElementById('mEditInt').value, 10);
    const note = document.getElementById('mEditNote').value.trim();
    if (nm) t.name = nm;
    t.note = note;
    if (lastRaw === '') {
      t.lastOdo = null;
    } else {
      const lm = parseInt(lastRaw, 10);
      if (!isNaN(lm) && lm >= 0) t.lastOdo = lm;
    }
    if (!isNaN(intVal) && intVal > 0) t.interval = intVal;
    U.closeModal();
    persist();
    renderAll();
    U.showToast('ტრეკერი განახლდა');
  }

  function openDeleteTrackerModal(id) {
    const car = getActiveVehicle();
    if (!car) return;
    const t = car.trackers.find(x => x.id === id);
    if (!t) return;
    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.trash(16)} ტრეკერის წაშლა</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>
      <p class="modal-sub">ნამდვილად წაშალო „${U.esc(t.name)}“?</p>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="window.GP_UTILS.closeModal()">გაუქმება</button>
        <button type="button" class="btn btn-danger" onclick="window.GP_APP.confirmDeleteTracker('${U.esc(t.id)}')">წაშლა</button>
      </div>
    `);
  }

  function confirmDeleteTracker(id) {
    const car = getActiveVehicle();
    if (!car) return;
    car.trackers = car.trackers.filter(x => x.id !== id);
    U.closeModal();
    persist();
    renderAll();
    U.showToast('წაიშალა');
  }

  function normalizePartNameForMatch(str) {
    return String(str || '').toLowerCase().replace(/[^ა-ჰa-z0-9]/g, '');
  }

  function isPartAlreadyTracked(car, partName) {
    if (!car || !Array.isArray(car.trackers)) return false;
    const target = normalizePartNameForMatch(partName);
    if (!target) return false;
    return car.trackers.some(t => {
      const cur = normalizePartNameForMatch(t.name);
      return cur === target || (cur.length >= 8 && target.includes(cur)) || (target.length >= 8 && cur.includes(target));
    });
  }

  function openAddTrackerModal(defaultZone) {
    const car = getActiveVehicle();
    if (!car) return;
    const eng = D.ENGINE_TYPES[car.engineType] || D.ENGINE_TYPES.petrol_na;
    const uLong = U.unitLong(car.unit);
    pickerZone = (defaultZone && ['rear', 'hood', 'brakes', 'cabin'].includes(defaultZone)) ? defaultZone : 'all';
    pickerSelectedPart = null;
    pickerCustomOpen = false;

    U.openModal(`
      <div class="modal-head">
        <div>
          <h3 class="modal-title">${IC.wrench(16)} დეტალის დამატება</h3>
          <div style="font-size:11px;color:var(--accent-text);font-weight:700;margin-top:2px;">${U.esc(car.brand)} ${U.esc(car.model)} • ${U.esc(eng.label)}</div>
        </div>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>

      <input type="text" id="partsPickerSearch" placeholder="მოძებნე (მაგ: საბურავი, სვეჩები, ამორტიზატორი)..." oninput="window.GP_APP.renderPartsPickerList()" style="margin-bottom:8px;padding:9px 11px;font-size:13px;" />

      <div class="pill-scroll" id="partsPickerTabs" style="margin-bottom:8px;">
        <button type="button" class="chip ${pickerZone === 'all' ? 'active' : ''}" data-pz="all" onclick="window.GP_APP.setPartsPickerZone('all')">ყველა</button>
        <button type="button" class="chip ${pickerZone === 'rear' ? 'active' : ''}" data-pz="rear" onclick="window.GP_APP.setPartsPickerZone('rear')">სავალი / საბურავი</button>
        <button type="button" class="chip ${pickerZone === 'hood' ? 'active' : ''}" data-pz="hood" onclick="window.GP_APP.setPartsPickerZone('hood')">${eng.isEv ? 'ბატარეა / ძრავი' : 'ძრავი'}</button>
        <button type="button" class="chip ${pickerZone === 'brakes' ? 'active' : ''}" data-pz="brakes" onclick="window.GP_APP.setPartsPickerZone('brakes')">მუხრუჭი</button>
        <button type="button" class="chip ${pickerZone === 'cabin' ? 'active' : ''}" data-pz="cabin" onclick="window.GP_APP.setPartsPickerZone('cabin')">ფილტრი / კოლოფი</button>
      </div>

      <div id="partsPickerList" class="parts-picker-list"></div>

      <div id="partsPickerConfirmBar" class="parts-confirm-bar" style="display:none;"></div>

      <div style="margin-top:8px;border-top:1px solid var(--hairline);padding-top:8px;">
        <button type="button" class="parts-custom-toggle" onclick="window.GP_APP.togglePartsCustomForm()">
          <span>ვერ იპოვე სიაში? ჩაწერე ხელით</span>
          <span id="partsCustomChev">${IC.chevDown(13)}</span>
        </button>
        <div id="partsCustomForm" style="display:none;margin-top:8px;">
          <div class="grid-2" style="margin-bottom:7px;">
            <input type="text" id="mNewSrvName" placeholder="დეტალის დასახელება" />
            <input type="number" id="mNewSrvInt" placeholder="ინტერვალი (${uLong})" inputmode="numeric" />
          </div>
          <div class="row" style="gap:6px;">
            <select id="mNewSrvZone" style="flex:1;">
              <option value="rear" ${pickerZone === 'rear' ? 'selected' : ''}>სავალი / საბურავი</option>
              <option value="hood" ${pickerZone === 'hood' ? 'selected' : ''}>ძრავი / გაგრილება</option>
              <option value="brakes" ${pickerZone === 'brakes' ? 'selected' : ''}>მუხრუჭი</option>
              <option value="cabin" ${pickerZone === 'cabin' ? 'selected' : ''}>ფილტრი / კოლოფი</option>
            </select>
            <button type="button" class="btn btn-green btn-sm" style="padding:10px 14px;" onclick="window.GP_APP.confirmAddTrackerModal()">დამატება</button>
          </div>
        </div>
      </div>
    `);
    renderPartsPickerList();
  }

  function setPartsPickerZone(z) {
    pickerZone = z;
    document.querySelectorAll('#partsPickerTabs .chip').forEach(c => {
      c.classList.toggle('active', c.getAttribute('data-pz') === z);
    });
    renderPartsPickerList();
  }

  function togglePartsCustomForm() {
    pickerCustomOpen = !pickerCustomOpen;
    const f = document.getElementById('partsCustomForm');
    const c = document.getElementById('partsCustomChev');
    if (f) f.style.display = pickerCustomOpen ? 'block' : 'none';
    if (c) c.innerHTML = pickerCustomOpen ? IC.chevUp(13) : IC.chevDown(13);
  }

  function renderPartsPickerList() {
    const car = getActiveVehicle();
    const listEl = document.getElementById('partsPickerList');
    if (!car || !listEl) return;
    const uShort = U.unitShort(car.unit);
    const q = (document.getElementById('partsPickerSearch') ? document.getElementById('partsPickerSearch').value : '').trim().toLowerCase();
    const catalog = D.getPartsCatalogForEngine(car.engineType, car.unit);

    const filtered = catalog.filter(p => {
      if (pickerZone !== 'all' && p.zone !== pickerZone) return false;
      if (q && !(p.name.toLowerCase().includes(q) || p.note.toLowerCase().includes(q))) return false;
      return true;
    });

    if (filtered.length === 0) {
      listEl.innerHTML = '<div class="empty-msg" style="padding:14px 4px;">დეტალი ვერ მოიძებნა — გამოიყენე ქვედა „ჩაწერე ხელით“</div>';
      return;
    }

    listEl.innerHTML = filtered.map(p => {
      const exists = isPartAlreadyTracked(car, p.name);
      const isSel = pickerSelectedPart && pickerSelectedPart.id === p.id;
      return `
        <button type="button" class="part-pick-row ${isSel ? 'selected' : ''} ${exists ? 'added' : ''}" ${exists ? 'disabled' : `onclick="window.GP_APP.selectCatalogPart('${U.esc(p.id)}')"`}>
          <div style="min-width:0;text-align:left;">
            <div class="part-pick-name">${U.esc(p.name)}</div>
            <div class="part-pick-note">${U.esc(p.note)}</div>
          </div>
          <div class="part-pick-right">
            ${exists
              ? '<span class="badge badge-ok" style="font-size:9.5px;padding:2px 6px;">არის</span>'
              : `<span class="part-pick-int tnum">${U.fmtInt(p.interval)} ${uShort}</span>`
            }
          </div>
        </button>
      `;
    }).join('');
  }

  function selectCatalogPart(partId) {
    const car = getActiveVehicle();
    if (!car) return;
    const catalog = D.getPartsCatalogForEngine(car.engineType, car.unit);
    const part = catalog.find(p => p.id === partId);
    if (!part) return;
    pickerSelectedPart = part;
    renderPartsPickerList();

    const bar = document.getElementById('partsPickerConfirmBar');
    if (!bar) return;
    const uShort = U.unitShort(car.unit);
    bar.style.display = 'block';
    bar.innerHTML = `
      <div class="parts-confirm-title">${U.esc(part.name)}</div>
      <div class="row" style="gap:7px;margin-top:6px;">
        <div style="flex:1;min-width:0;">
          <div style="font-size:10px;color:var(--muted);margin-bottom:2px;">ინტერვალი (${uShort})</div>
          <input type="number" id="pickerPartInt" value="${part.interval}" min="500" step="500" inputmode="numeric" style="padding:7px 9px;font-size:13.5px;font-weight:800;" />
        </div>
        <button type="button" class="btn btn-green" style="align-self:flex-end;padding:9px 16px;" onclick="window.GP_APP.confirmCatalogPart()">${IC.plus(14)} დამატება</button>
      </div>
    `;
  }

  function confirmCatalogPart() {
    const car = getActiveVehicle();
    if (!car || !pickerSelectedPart) return;
    const intEl = document.getElementById('pickerPartInt');
    const interval = intEl ? parseInt(intEl.value, 10) : pickerSelectedPart.interval;
    if (isNaN(interval) || interval < 100) {
      U.showToast('ჩაწერე სწორი ინტერვალი');
      return;
    }
    const newId = U.makeId('t');
    car.trackers.push({
      id: newId,
      name: pickerSelectedPart.name,
      interval,
      lastOdo: car.odometer,
      note: pickerSelectedPart.note,
      zone: pickerSelectedPart.zone
    });
    selectedHudZone = pickerSelectedPart.zone;
    selectedHudTrackerId = newId;
    pickerSelectedPart = null;
    U.closeModal();
    persist();
    renderAll();
    U.showToast('დაემატა სერვის-რუკაში');
  }

  function confirmAddTrackerModal() {
    const car = getActiveVehicle();
    if (!car) return;
    const nameEl = document.getElementById('mNewSrvName');
    const intEl = document.getElementById('mNewSrvInt');
    const zoneEl = document.getElementById('mNewSrvZone');
    const name = nameEl ? nameEl.value.trim() : '';
    const interval = intEl ? parseInt(intEl.value, 10) : NaN;
    const zone = zoneEl ? zoneEl.value : 'rear';
    if (!name || isNaN(interval) || interval <= 0) {
      U.showToast('შეავსე დასახელება და ინტერვალი');
      return;
    }
    const newId = U.makeId('t');
    car.trackers.push({
      id: newId,
      name,
      interval,
      lastOdo: car.odometer,
      note: 'პირადი სერვისი',
      zone
    });
    selectedHudZone = zone;
    selectedHudTrackerId = newId;
    U.closeModal();
    persist();
    renderAll();
    U.showToast('ტრეკერი დაემატა');
  }

  /* Calendar Deadlines Modals */
  function openDeadlineModal(id) {
    const car = getActiveVehicle();
    if (!car) return;
    const d = (car.deadlines || []).find(x => x.id === id);
    if (!d) return;
    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.calendar(17)} ვადის რედაქტირება</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>
      <div class="field" style="margin-bottom:8px;">
        <label>დასახელება</label>
        <input type="text" id="mDlName" value="${U.esc(d.name)}" />
      </div>
      <div class="field" style="margin-bottom:8px;">
        <label>გადახდის / განახლების თარიღი</label>
        <input type="date" id="mDlDate" value="${U.esc(d.date)}" />
      </div>
      <div class="field">
        <label>შენიშვნა (არასავალდებულო)</label>
        <input type="text" id="mDlNote" value="${U.esc(d.note)}" />
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-danger" style="flex:0 0 auto;" onclick="window.GP_APP.deleteDeadline('${U.esc(d.id)}')" title="წაშლა">${IC.trash(15)}</button>
        <button type="button" class="btn btn-ghost" onclick="window.GP_UTILS.closeModal()">გაუქმება</button>
        <button type="button" class="btn btn-cyan" onclick="window.GP_APP.saveDeadline('${U.esc(d.id)}')">შენახვა</button>
      </div>
    `);
  }

  function saveDeadline(id) {
    const car = getActiveVehicle();
    if (!car) return;
    const d = (car.deadlines || []).find(x => x.id === id);
    if (!d) return;
    const nm = document.getElementById('mDlName').value.trim();
    const dt = document.getElementById('mDlDate').value;
    const nt = document.getElementById('mDlNote').value.trim();
    if (nm) d.name = nm;
    if (dt) d.date = dt;
    d.note = nt;
    U.closeModal();
    persist();
    renderAll();
    U.showToast('ვადა განახლდა');
  }

  function deleteDeadline(id) {
    const car = getActiveVehicle();
    if (!car) return;
    car.deadlines = (car.deadlines || []).filter(x => x.id !== id);
    U.closeModal();
    persist();
    renderAll();
    U.showToast('ვადა წაიშალა');
  }

  function openAddDeadlineModal() {
    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.plus(16)} ახალი კალენდარული ვადა</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>
      <div class="field" style="margin-bottom:8px;">
        <label>დასახელება</label>
        <input type="text" id="newDlName" placeholder="მაგ: ავტოდაზღვევა / ინსპექტირება" />
      </div>
      <div class="field" style="margin-bottom:8px;">
        <label>თარიღი</label>
        <input type="date" id="newDlDate" value="${U.todayIso()}" />
      </div>
      <div class="field">
        <label>შენიშვნა</label>
        <input type="text" id="newDlNote" placeholder="მაგ: ყოველთვიური შენატანი" />
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="window.GP_UTILS.closeModal()">გაუქმება</button>
        <button type="button" class="btn btn-green" onclick="window.GP_APP.confirmAddDeadline()">დამატება</button>
      </div>
    `);
  }

  function confirmAddDeadline() {
    const car = getActiveVehicle();
    if (!car) return;
    const nm = document.getElementById('newDlName').value.trim();
    const dt = document.getElementById('newDlDate').value;
    const nt = document.getElementById('newDlNote').value.trim();
    if (!nm || !dt) { U.showToast('შეავსე დასახელება და თარიღი'); return; }
    car.deadlines = car.deadlines || [];
    car.deadlines.push({ id: U.makeId('dl'), name: nm, date: dt, note: nt });
    U.closeModal();
    persist();
    renderAll();
    U.showToast('ვადა დაემატა');
  }

  /* ==================== TAB 2: FUEL & STATIONS ACTIONS ==================== */
  function setFuelMode(mode) {
    state.fuelCalc.mode = mode === 'self' ? 'self' : 'std';
    persist();
    renderFuelTab();
  }

  function syncBudgetSliderUi(val) {
    const num = Math.max(0, Number(val || 0));
    const sl = document.getElementById('calcBudgetSlider');
    const lbl = document.getElementById('calcBudgetSliderLbl');
    if (sl) sl.value = String(Math.min(250, Math.max(20, Math.round(num / 5) * 5)));
    if (lbl) lbl.textContent = U.fmtInt(num) + ' ₾';
    const row = document.getElementById('budgetPresetsRow');
    if (row) {
      row.querySelectorAll('.chip').forEach(ch => {
        const amt = Number(ch.getAttribute('data-amt'));
        ch.classList.toggle('active', amt === num);
      });
    }
  }

  function setBudgetGel(val, rerenderFull) {
    state.fuelCalc.budgetGel = Math.max(0, Number(val || 0));
    persist();
    syncBudgetSliderUi(state.fuelCalc.budgetGel);
    if (rerenderFull) renderFuelTab();
    else refreshStationsOnly();
  }

  function onBudgetSliderInput(val) {
    const num = Math.max(20, Number(val || 20));
    state.fuelCalc.budgetGel = num;
    const inp = document.getElementById('calcBudgetGel');
    if (inp) inp.value = String(num);
    syncBudgetSliderUi(num);
    persist();
    refreshStationsOnly();
  }

  function setFuelGrade(grade) {
    state.fuelCalc.grade = grade;
    persist();
    renderFuelTab();
  }

  function getEffectiveBaseConsumption(car) {
    if (!car) return { value: 8.5, source: 'norm' };
    if (typeof car.customConsumption === 'number' && car.customConsumption > 0) {
      return { value: Number(car.customConsumption.toFixed(1)), source: 'custom' };
    }
    const stats = window.GP_CHARTS.computeRealConsumption(car);
    if (stats.avg && stats.avg > 0) {
      return { value: Number(stats.avg.toFixed(1)), source: 'real' };
    }
    const vProf = (D && typeof D.getVehicleFuelProfile === 'function')
      ? D.getVehicleFuelProfile(car)
      : null;
    if (vProf && vProf.baseCons > 0) {
      return { value: vProf.baseCons, source: 'model' };
    }
    const eng = D.ENGINE_TYPES[car.engineType] || D.ENGINE_TYPES.petrol_na;
    return { value: Number(((eng.normKm[0] + eng.normKm[1]) / 2).toFixed(1)), source: 'norm' };
  }

  function toggleConsDrawer() {
    const car = getActiveVehicle();
    if (!car) return;
    consDrawerOpen = !consDrawerOpen;
    const dr = document.getElementById('consEditDrawer');
    if (dr) dr.style.display = consDrawerOpen ? 'block' : 'none';
    if (consDrawerOpen) {
      const eff = getEffectiveBaseConsumption(car);
      const eng = D.ENGINE_TYPES[car.engineType] || D.ENGINE_TYPES.petrol_na;
      const lbl = document.getElementById('consDrawerLbl');
      const inp = document.getElementById('consBaseInput');
      const rst = document.getElementById('consResetBtn');
      if (lbl) lbl.textContent = 'შენი მანქანის საბაზისო წვა (' + eng.unitLabel + ')';
      if (inp) { inp.value = eff.value.toFixed(1); inp.focus(); }
      if (rst) rst.style.display = (typeof car.customConsumption === 'number' && car.customConsumption > 0) ? 'inline-flex' : 'none';
    }
  }

  function saveBaseConsumption(fromFuelTab) {
    const car = getActiveVehicle();
    if (!car) return;
    const inp = document.getElementById(fromFuelTab ? 'calcConsVal' : 'consBaseInput');
    const val = inp ? parseFloat(inp.value) : NaN;
    if (isNaN(val) || val < 0.5 || val > 60) {
      U.showToast('ჩაწერე სწორი წვა (მაგ: 9.5)');
      return;
    }
    const eng = D.ENGINE_TYPES[car.engineType] || D.ENGINE_TYPES.petrol_na;
    car.customConsumption = Number(val.toFixed(1));
    window.GP_PRICES.clearCustomCons();
    const tripRateInp = document.getElementById('tripL100');
    if (tripRateInp) {
      tripRateInp.value = car.customConsumption.toFixed(1);
      delete tripRateInp.dataset.touched;
    }
    consDrawerOpen = false;
    const dr = document.getElementById('consEditDrawer');
    if (dr) dr.style.display = 'none';
    persist();
    renderAll();
    U.showToast('წვა შენახულია: ' + car.customConsumption.toFixed(1) + ' ' + eng.unitLabel);
  }

  function resetBaseConsumption() {
    const car = getActiveVehicle();
    if (!car) return;
    car.customConsumption = null;
    window.GP_PRICES.clearCustomCons();
    consDrawerOpen = false;
    const dr = document.getElementById('consEditDrawer');
    if (dr) dr.style.display = 'none';
    persist();
    renderAll();
    U.showToast('დაბრუნდა ავტომატური წვა');
  }

  function onConsInputChange(val) {
    window.GP_PRICES.setCustomCons(val);
    refreshStationsOnly();
  }

  function refreshStationsOnly() {
    const car = getActiveVehicle();
    if (!car) return;
    const box = document.getElementById('stationsCompareBox');
    if (!box) return;
    const stats = window.GP_CHARTS.computeRealConsumption(car);
    box.innerHTML = window.GP_PRICES.buildStationsListHtml(car, stats.avg);
    const sub = document.getElementById('stationsSummarySub');
    if (sub) sub.textContent = window.GP_PRICES.getBestStationSummary(car, stats.avg);
  }

  function updateBenchmark(l100) {
    const car = getActiveVehicle();
    const box = document.getElementById('fuelBenchmark');
    if (!box || !car) return;
    const eng = D.ENGINE_TYPES[car.engineType] || D.ENGINE_TYPES.petrol_na;
    if (!l100 || l100 <= 0) {
      box.textContent = 'ჩაწერე MPG ან ლ/100კმ';
      box.className = 'bench-box badge-info';
      return;
    }
    const vProf = (D && typeof D.getVehicleFuelProfile === 'function' && car) ? D.getVehicleFuelProfile(car) : null;
    const baseModel = vProf ? vProf.baseCons : Number(((eng.normKm[0] + eng.normKm[1]) / 2).toFixed(1));
    const low = Number((baseModel * 0.88).toFixed(1));
    const high = Number((baseModel * 1.15).toFixed(1));
    const hwLow = Number((baseModel * 0.68).toFixed(1));
    const hwHigh = Number((baseModel * 0.82).toFixed(1));
    const carTag = car ? (car.brand + ' ' + car.model) : eng.short;
    if (l100 <= hwHigh) {
      box.textContent = 'ტრასის იდეალური წვა (' + carTag + ': ' + hwLow + '–' + hwHigh + ' ლ)';
      box.className = 'bench-box badge-ok';
    } else if (l100 <= low) {
      box.textContent = 'შერეული / ეკონომიური წვა';
      box.className = 'bench-box badge-ok';
    } else if (l100 <= high) {
      box.textContent = 'ქალაქის ნორმა ' + carTag + '-სთვის (' + low + '–' + high + ' ლ)';
      box.className = 'bench-box badge-info';
    } else {
      box.textContent = 'მომატებული წვა — შეამოწმე სვეჩები, ფილტრები ან საბურავის წნევა';
      box.className = 'bench-box badge-warn';
    }
  }

  function fromMpg() {
    const mpgEl = document.getElementById('convMpg');
    const lEl = document.getElementById('convL100');
    if (!mpgEl || !lEl) return;
    const mpg = parseFloat(mpgEl.value);
    if (!mpg || mpg <= 0) { lEl.value = ''; updateBenchmark(0); return; }
    const l100 = D.MPG_FACTOR / mpg;
    lEl.value = l100.toFixed(1);
    updateBenchmark(l100);
  }

  function fromL100() {
    const mpgEl = document.getElementById('convMpg');
    const lEl = document.getElementById('convL100');
    if (!mpgEl || !lEl) return;
    const l100 = parseFloat(lEl.value);
    if (!l100 || l100 <= 0) { mpgEl.value = ''; updateBenchmark(0); return; }
    const mpg = D.MPG_FACTOR / l100;
    mpgEl.value = mpg.toFixed(1);
    updateBenchmark(l100);
  }

  function calcTrip() {
    const car = getActiveVehicle();
    const eng = car ? (D.ENGINE_TYPES[car.engineType] || D.ENGINE_TYPES.petrol_na) : D.ENGINE_TYPES.petrol_na;
    const kmEl = document.getElementById('tripKm');
    const lEl = document.getElementById('tripL100');
    const pEl = document.getElementById('tripPrice');
    if (!kmEl || !lEl || !pEl) return;
    const km = parseFloat(kmEl.value) || 0;
    const rate = parseFloat(lEl.value) || 0;
    const price = parseFloat(pEl.value) || 0;
    const qty = (km / 100) * rate;
    const cost = qty * price;
    const perKm = km > 0 ? cost / km : 0;
    document.getElementById('tripLiters').textContent = qty.toFixed(1) + (eng.isEv ? ' კვტ' : ' ლ');
    document.getElementById('tripCost').textContent = U.fmtGel(cost);
    document.getElementById('tripPerKm').textContent = perKm.toFixed(2) + ' ₾';
    const sub = document.getElementById('tripCalcSub');
    if (sub) sub.textContent = km + ' კმ ≈ ' + U.fmtGel(cost) + ' (' + perKm.toFixed(2) + ' ₾/კმ)';
  }

  function addFillUp() {
    const car = getActiveVehicle();
    if (!car) return;
    const odo = parseInt(document.getElementById('fillOdo').value, 10) || car.odometer;
    const liters = parseFloat(document.getElementById('fillLiters').value);
    const gel = parseFloat(document.getElementById('fillGel').value);
    const station = document.getElementById('fillStation').value;
    const full = document.getElementById('fillFull').checked;
    if (isNaN(liters) || liters <= 0 || isNaN(gel) || gel <= 0) {
      U.showToast('ჩაწერე რაოდენობა და თანხა');
      return;
    }
    if (odo > car.odometer) {
      car.odometer = odo;
      car.odometerExact = odo;
    }
    car.fuelLogs.unshift({
      id: U.makeId('f'),
      date: U.todayIso(),
      odo,
      liters,
      gel,
      station,
      full
    });
    document.getElementById('fillLiters').value = '';
    document.getElementById('fillGel').value = '';
    persist();
    renderAll();
    U.showToast('ჩანაწერი შენახულია');
  }

  function deleteFillUp(id) {
    const car = getActiveVehicle();
    if (!car) return;
    car.fuelLogs = car.fuelLogs.filter(x => x.id !== id);
    persist();
    renderAll();
    U.showToast('წაიშალა');
  }

  /* ==================== TAB 3: OBD & DRIVER GUIDE ACTIONS ==================== */
  function setObdSubTab(sub) {
    obdSubTab = sub === 'guide' ? 'guide' : 'obd';
    const vObd = document.getElementById('obdSubView-obd');
    const vGuide = document.getElementById('obdSubView-guide');
    const bObd = document.getElementById('obdSubBtn-obd');
    const bGuide = document.getElementById('obdSubBtn-guide');
    if (vObd) vObd.style.display = obdSubTab === 'obd' ? 'block' : 'none';
    if (vGuide) vGuide.style.display = obdSubTab === 'guide' ? 'block' : 'none';
    if (bObd) bObd.classList.toggle('active', obdSubTab === 'obd');
    if (bGuide) bGuide.classList.toggle('active', obdSubTab === 'guide');
  }

  function selectDashIcon(key) {
    // Tap same icon again to fold explanation back (saves vertical space!)
    selectedDashIcon = selectedDashIcon === key ? null : key;
    renderDashIcons();
  }

  function toggleObdCode(code) {
    openObdCode = openObdCode === code ? null : code;
    renderObdDb();
  }

  function toggleGuide(gid) {
    openGuideId = openGuideId === gid ? null : gid;
    renderDriverGuide();
  }

  function quickObd(q, btnEl) {
    const inp = document.getElementById('obdSearch');
    if (inp) inp.value = q;
    if (btnEl) {
      document.querySelectorAll('#obdFilterChips .chip').forEach(c => c.classList.remove('active'));
      btnEl.classList.add('active');
    }
    renderObdDb();
  }

  function checkBattery() {
    const vEl = document.getElementById('batVolt');
    const mEl = document.getElementById('batMode');
    const box = document.getElementById('batResult');
    if (!vEl || !mEl || !box) return;
    const v = parseFloat(vEl.value);
    const mode = mEl.value;
    if (isNaN(v) || v <= 0) { box.textContent = 'ჩაწერე ძაბვა ვოლტებში'; box.className = 'bench-box badge-info'; return; }
    if (mode === 'off') {
      if (v >= 12.55) { box.textContent = 'იდეალურია (' + v.toFixed(2) + 'V) — სრულად დატენილი აკუმულატორი'; box.className = 'bench-box badge-ok'; }
      else if (v >= 12.2) { box.textContent = 'ოდნავ დამჯდარია (' + v.toFixed(2) + 'V) — დატენვა სასურველია'; box.className = 'bench-box badge-warn'; }
      else { box.textContent = 'სუსტია (' + v.toFixed(2) + 'V) — შეამოწმებინე დატვირთვაზე'; box.className = 'bench-box badge-red'; }
    } else {
      if (v >= 13.7 && v <= 14.6) { box.textContent = 'დინამო იდეალურად ტენის (' + v.toFixed(2) + 'V)'; box.className = 'bench-box badge-ok'; }
      else if (v < 13.7) { box.textContent = 'დაბალი დატენვა (' + v.toFixed(2) + 'V) — დინამო ან ღვედი შესამოწმებელია'; box.className = 'bench-box badge-red'; }
      else { box.textContent = 'ზედმეტი ძაბვა (' + v.toFixed(2) + 'V) — რელე-რეგულატორი არეულია'; box.className = 'bench-box badge-red'; }
    }
  }

  function addMyObd() {
    const car = getActiveVehicle();
    if (!car) return;
    const cEl = document.getElementById('myObdCode');
    const nEl = document.getElementById('myObdNote');
    const code = cEl.value.trim().toUpperCase();
    const note = nEl.value.trim();
    if (!code && !note) { U.showToast('ჩაწერე კოდი ან სიმპტომი'); return; }
    car.obdLogs.unshift({
      id: U.makeId('o'),
      date: U.todayIso(),
      odo: car.odometer,
      code: code || 'სიმპტომი',
      note,
      fixed: false
    });
    cEl.value = '';
    nEl.value = '';
    persist();
    renderObdTab();
    U.showToast('ჩაინიშნა');
  }

  function toggleObdFixed(id) {
    const car = getActiveVehicle();
    if (!car) return;
    const item = car.obdLogs.find(x => x.id === id);
    if (!item) return;
    item.fixed = !item.fixed;
    persist();
    renderObdTab();
  }

  function deleteMyObd(id) {
    const car = getActiveVehicle();
    if (!car) return;
    car.obdLogs = car.obdLogs.filter(x => x.id !== id);
    persist();
    renderObdTab();
  }

  /* ==================== TAB 4: LOG, SPECS & ANDROID-SAFE BACKUP ==================== */
  function addMaintLog() {
    const car = getActiveVehicle();
    if (!car) return;
    const tEl = document.getElementById('logTitle');
    const cEl = document.getElementById('logCost');
    const pEl = document.getElementById('logPlace');
    const mEl = document.getElementById('logOdo');
    const nEl = document.getElementById('logNote');
    const title = tEl.value.trim();
    if (!title) { U.showToast('ჩაწერე რა გაკეთდა'); return; }
    const cost = parseFloat(cEl.value) || 0;
    const odo = parseInt(mEl.value, 10) || car.odometer;
    if (odo > car.odometer) {
      car.odometer = odo;
      car.odometerExact = odo;
    }
    car.maintLogs.unshift({
      id: U.makeId('m'),
      date: U.todayIso(),
      title,
      cost,
      place: pEl.value.trim() || 'სერვისი',
      odo,
      note: nEl.value.trim()
    });
    tEl.value = ''; cEl.value = ''; pEl.value = ''; nEl.value = '';
    persist();
    renderAll();
    U.showToast('ისტორიაში ჩაიწერა');
  }

  function deleteMaintLog(id) {
    const car = getActiveVehicle();
    if (!car) return;
    car.maintLogs = car.maintLogs.filter(x => x.id !== id);
    persist();
    renderAll();
  }

  function openEditSpecsModal() {
    const car = getActiveVehicle();
    if (!car) return;
    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.edit(16)} შპარგალკის რედაქტირება</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>
      <div class="grid-2">
        <div class="field">
          <label>ძრავის მოცულობა</label>
          <input type="text" id="mSpVol" value="${U.esc(car.engineVol)}" />
        </div>
        <div class="field">
          <label>ერთეული</label>
          <select id="mSpUnit">
            <option value="km" ${car.unit === 'km' ? 'selected' : ''}>კილომეტრი (კმ)</option>
            <option value="mi" ${car.unit === 'mi' ? 'selected' : ''}>მილი (mi)</option>
          </select>
        </div>
      </div>
      <div class="field" style="margin-bottom:8px;">
        <label>ძრავის ზეთი / დაშვება</label>
        <input type="text" id="mSpOil" value="${U.esc(car.specs.oilSpec)}" />
      </div>
      <div class="field" style="margin-bottom:8px;">
        <label>ანტიფრიზი</label>
        <input type="text" id="mSpCool" value="${U.esc(car.specs.coolant)}" />
      </div>
      <div class="field" style="margin-bottom:8px;">
        <label>საბურავები და წნევა</label>
        <input type="text" id="mSpTires" value="${U.esc(car.specs.tires)}" />
      </div>
      <div class="field">
        <label>პირადი შეხსენება</label>
        <input type="text" id="mSpTip" value="${U.esc(car.specs.tip)}" />
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="window.GP_UTILS.closeModal()">გაუქმება</button>
        <button type="button" class="btn btn-cyan" onclick="window.GP_APP.saveSpecsModal()">შენახვა</button>
      </div>
    `);
  }

  function saveSpecsModal() {
    const car = getActiveVehicle();
    if (!car) return;
    car.engineVol = document.getElementById('mSpVol').value.trim();
    car.unit = document.getElementById('mSpUnit').value === 'mi' ? 'mi' : 'km';
    car.specs.oilSpec = document.getElementById('mSpOil').value.trim();
    car.specs.coolant = document.getElementById('mSpCool').value.trim();
    car.specs.tires = document.getElementById('mSpTires').value.trim();
    car.specs.tip = document.getElementById('mSpTip').value.trim();
    U.closeModal();
    persist();
    renderAll();
    U.showToast('შპარგალკა განახლდა');
  }

  /* Android WebView + PWA Safe Backup Export (Audit Bug #1 Fixed!) */
  async function exportBackup() {
    const jsonStr = JSON.stringify(state, null, 2);
    const filename = 'garage_pro_backup_' + U.todayIso() + '.json';

    // 1) Native Android bridge share if available
    if (window.GarageProNative && typeof window.GarageProNative.shareTextFile === 'function') {
      try {
        window.GarageProNative.shareTextFile(filename, jsonStr, 'application/json');
        U.showToast('გაზიარების ფანჯარა გაიხსნა');
        return;
      } catch (e) {}
    }

    // 2) Web Share API with File (works great on Android Chrome / iOS Safari / modern WebView)
    try {
      if (navigator.share) {
        const file = new File([jsonStr], filename, { type: 'application/json' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ title: 'Garage PRO სარეზერვო ასლი', files: [file] });
          U.showToast('ასლი გაზიარდა');
          return;
        }
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return;
    }

    // 3) Standard browser download (Desktop / Mobile browser)
    const isNative = !!(window.GP_PRICES_CONFIG && window.GP_PRICES_CONFIG.isNativeApk);
    if (!isNative) {
      try {
        const blob = new Blob([jsonStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        U.showToast('სარეზერვო ასლი ჩამოიტვირთა');
        return;
      } catch (e) {}
    }

    // 4) Guaranteed fallback modal (Copy JSON text on any Android WebView)
    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.download(17)} სარეზერვო ასლი (JSON)</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>
      <p class="modal-sub">დააკოპირე ტექსტი და შეინახე შენიშვნებში ან Telegram Saved Messages-ში.</p>
      <textarea id="backupCopyArea" readonly style="width:100%;height:140px;background:var(--bg-input);color:var(--text-soft);border:none;border-radius:10px;padding:10px;font-family:monospace;font-size:11px;">${U.esc(jsonStr)}</textarea>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="window.GP_UTILS.closeModal()">დახურვა</button>
        <button type="button" class="btn btn-cyan" onclick="window.GP_APP.copyBackupText()">${IC.copy(14)} ტექსტის კოპირება</button>
      </div>
    `);
  }

  function copyBackupText() {
    const ta = document.getElementById('backupCopyArea');
    if (!ta) return;
    ta.select();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(ta.value).then(() => U.showToast('ასლი დაკოპირდა'), () => { document.execCommand('copy'); U.showToast('ასლი დაკოპირდა'); });
    } else {
      document.execCommand('copy');
      U.showToast('ასლი დაკოპირდა');
    }
  }

  function importBackup(ev) {
    const inputEl = ev.target;
    const file = inputEl.files && inputEl.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        const restored = window.GP_STORAGE.parseImportedBackup(parsed);
        if (restored) {
          state = restored;
          window.GP_PRICES.clearCustomCons();
          applyTheme();
          applyFontScale();
          persist();
          renderAll();
          U.showToast('მონაცემები წარმატებით აღდგა');
        } else {
          U.showToast('არასწორი ბექაფის ფაილი');
        }
      } catch (e) {
        U.showToast('ფაილის წაკითხვა ვერ მოხერხდა');
      } finally {
        inputEl.value = '';
      }
    };
    reader.readAsText(file);
  }

  /* ==================== RENDERING ==================== */
  function renderTopBar() {
    const car = getActiveVehicle();
    const titleEl = document.getElementById('topBrandTitle');
    const subEl = document.getElementById('topBrandSub');
    const badgeEl = document.getElementById('topBrandBadge');
    if (!car) {
      titleEl.textContent = 'Garage PRO';
      subEl.textContent = 'დაამატე პირველი მანქანა';
      if (badgeEl) badgeEl.innerHTML = IC.gauge(21);
      return;
    }
    const eng = D.ENGINE_TYPES[car.engineType] || D.ENGINE_TYPES.petrol_na;
    titleEl.textContent = car.brand + ' ' + car.model;
    subEl.textContent = car.year + ' • ' + (car.engineVol ? car.engineVol + ' ' : '') + eng.short;
    if (badgeEl) badgeEl.innerHTML = window.GP_LOGOS.getBrandLogo(car.brand, 23);
  }

  /* Clean Minimal Onboarding (Zero Preset Cars!) */
  function renderOnboarding() {
    const el = document.getElementById('onboardingView');
    if (!el) return;
    el.innerHTML = `
      <div class="onboard-card">
        <div class="onboard-emblem">${IC.car(32)}</div>
        <h2 style="margin:0 0 8px;font-size:calc(21px * var(--fs));font-weight:800;letter-spacing:-0.3px;">მოგესალმები Garage PRO-ში</h2>
        <p style="margin:0 0 22px;font-size:calc(13px * var(--fs));color:var(--muted);line-height:1.55;">
          დაამატე შენი ავტომობილი — აპი ავტომატურად მოერგება შენს მარკას, ძრავის ტიპს, სერვისებს, ინსპექტირებას, საწვავის ფასებსა და OBD დიაგნოსტიკას.
        </p>

        <button type="button" class="btn btn-cyan" style="width:100%;padding:14px;font-size:calc(14.5px * var(--fs));" onclick="window.GP_WIZARD.openAddWizard()">
          ${IC.plus(18)} <span>მანქანის დამატება</span>
        </button>
      </div>
    `;
  }

  function findDeadlineMetric(deadlines, regex) {
    const match = (deadlines || []).find(d => regex.test(String(d.name || '').toLowerCase()));
    if (!match) return { text: 'დააყენე', color: 'var(--muted)' };
    const days = U.daysUntil(match.date);
    if (days === null) return { text: 'თარიღი', color: 'var(--muted)' };
    if (days < 0) return { text: '−' + Math.abs(days) + ' დღე', color: 'var(--red-text)' };
    if (days === 0) return { text: 'დღეს!', color: 'var(--red-text)' };
    if (days <= 25) return { text: days + ' დღე', color: 'var(--amber-text)' };
    return { text: days + ' დღე', color: 'var(--green-text)' };
  }

  /* ==================== INTERACTIVE CAR SERVICE HUD BLUEPRINT ==================== */
  const HUD_ZONES = [
    { key: 'hood',   label: 'ძრავი',   cx: 228, cy: 85,  rx: /ძრავ|ზეთი და|ღვედ|ცეპ|სვეჩ|ბაბინ|ანტიფრიზ|პომპ|თერმოსტატ|რედუქტორ|ბატარე|ტურბო|დროსელ|ფარსუნკ|აკუმულატორ|პადუშკ|ინვერტორ|ვარვარ|dpf|egr|adblue|pcv|soh|დამტენ|oil|spark|belt|coolant/i },
    { key: 'brakes', label: 'მუხრუჭი', cx: 212, cy: 44,  rx: /ხუნდ|კალოდკ|სამუხრუჭ|სუპორტ|დისკ|აპორნ|რუჩნიკ|brake/i },
    { key: 'cabin',  label: 'ფილტრი / კოლოფი', cx: 140, cy: 85, rx: /ფილტრ|სალონ|ჰაერ|კარობკ|კოლოფ|გადაბმულ|სცეპლენ|კონდიციონ|ფრეონ|დვორნიკ|საწმენდ|ჰიდრავლიკ|ფარებ|atf|cvt|dct|dsg|გაზის|filter|trans/i },
    { key: 'rear',   label: 'სავალი / საბურავი', cx: 90, cy: 126, rx: /საბურავ|როტაც|ბალანს|რაზვალ|გათანაბრ|ხიდ|დიფერენციალ|ამორტიზ|სტაბილიზ|სტოიკ|ლინკ|ვტულკ|შარავო|საილენტ|ბერკეტ|რიჩაგ|რულავო|ნაკანეჩ|ტიაგა|სტუპიც|პადშიპ|ყუმბარ|შრუს|პილნიკ|ზამბარ|სავალ|tire|wheel|susp/i }
  ];

  function evalTrackerHealth(t, odo) {
    if (t.lastOdo === null || t.lastOdo === undefined) {
      return { level: 'idle', priority: 1, pct: 0, rem: null, driven: 0 };
    }
    const driven = Math.max(0, odo - t.lastOdo);
    const rem = t.interval - driven;
    const pct = Math.min(100, Math.max(4, Math.round((driven / t.interval) * 100)));
    if (rem <= 0) return { level: 'danger', priority: 4, pct: 100, rem, driven };
    if (rem <= t.interval * 0.2) return { level: 'warn', priority: 3, pct, rem, driven };
    return { level: 'ok', priority: 2, pct, rem, driven };
  }

  function hudLevelMeta(level) {
    if (level === 'danger') return { stroke: 'var(--red-text)', fill: 'var(--red)', bg: 'var(--red-tint)', fg: 'var(--red-text)', badge: 'ვადაგასული', pulse: true };
    if (level === 'warn') return { stroke: 'var(--amber-text)', fill: 'var(--amber)', bg: 'var(--amber-tint)', fg: 'var(--amber-text)', badge: 'მალე შესაცვლელი', pulse: true };
    if (level === 'ok') return { stroke: 'var(--green-text)', fill: 'var(--green)', bg: 'var(--green-tint)', fg: 'var(--green-text)', badge: 'ნორმაშია', pulse: false };
    return { stroke: 'var(--accent-text)', fill: 'var(--accent)', bg: 'var(--accent-tint)', fg: 'var(--accent-text)', badge: 'დასაგეგმი', pulse: false };
  }

  function mapTrackersToHudZones(car) {
    const trackers = car.trackers || [];
    const buckets = { hood: [], brakes: [], cabin: [], rear: [] };

    trackers.forEach(t => {
      if (t.zone && buckets[t.zone]) {
        buckets[t.zone].push(t);
        return;
      }
      const name = String(t.name || '');
      let placed = false;
      for (let i = 0; i < HUD_ZONES.length; i++) {
        if (HUD_ZONES[i].rx.test(name)) {
          buckets[HUD_ZONES[i].key].push(t);
          placed = true;
          break;
        }
      }
      if (!placed) buckets.rear.push(t);
    });

    const zones = HUD_ZONES.map(z => {
      const items = buckets[z.key].map(t => ({
        tracker: t,
        health: evalTrackerHealth(t, car.odometer)
      })).sort((a, b) => {
        if (b.health.priority !== a.health.priority) return b.health.priority - a.health.priority;
        const ar = a.health.rem === null ? Infinity : a.health.rem;
        const br = b.health.rem === null ? Infinity : b.health.rem;
        return ar - br;
      });
      const worst = items.length > 0 ? items[0].health.level : 'empty';
      const maxPrio = items.length > 0 ? items[0].health.priority : 0;
      return { ...z, items, level: worst, priority: maxPrio };
    });

    return zones;
  }

  function selectHudZone(zoneKey) {
    selectedHudZone = zoneKey;
    selectedHudTrackerId = null;
    const car = getActiveVehicle();
    if (car) renderServiceHud(car);
  }

  function selectHudTracker(trackerId) {
    selectedHudTrackerId = trackerId;
    const car = getActiveVehicle();
    if (car) renderServiceHud(car);
  }

  function renderServiceHud(car) {
    const wrap = document.getElementById('serviceHudWrap');
    if (!wrap || !car) return;
    const uShort = U.unitShort(car.unit);
    const zones = mapTrackersToHudZones(car);

    const hasDanger = zones.some(z => z.level === 'danger');
    const hasWarn = zones.some(z => z.level === 'warn');
    const pillEl = document.getElementById('hudStatusPill');
    const subEl = document.getElementById('hudSummarySub');

    if (pillEl) {
      if (hasDanger) pillEl.innerHTML = '<span class="badge badge-red">ყურადღება</span>';
      else if (hasWarn) pillEl.innerHTML = '<span class="badge badge-warn">მალე სერვისი</span>';
      else pillEl.innerHTML = '<span class="badge badge-ok">ნორმაშია</span>';
    }

    // Auto-select the most urgent non-empty zone if none is selected
    const validZones = zones.filter(z => z.items.length > 0);
    let activeZone = zones.find(z => z.key === selectedHudZone && z.items.length > 0);
    if (!activeZone && validZones.length > 0) {
      activeZone = validZones.slice().sort((a, b) => b.priority - a.priority)[0];
      selectedHudZone = activeZone.key;
    }

    if (subEl) {
      if (activeZone && activeZone.items.length > 0) {
        const topItem = activeZone.items[0];
        const remTxt = topItem.health.rem === null
          ? 'ათვლა დასაწყებია'
          : (topItem.health.rem <= 0
              ? ('ვადაგასული +' + U.fmtInt(Math.abs(topItem.health.rem)) + ' ' + uShort)
              : ('დარჩა ' + U.fmtInt(topItem.health.rem) + ' ' + uShort));
        subEl.textContent = topItem.tracker.name + ' • ' + remTxt;
      } else {
        subEl.textContent = '';
      }
    }

    const hotspotsSvg = zones.map(z => {
      const isEmpty = z.items.length === 0;
      const m = isEmpty
        ? { stroke: 'var(--muted)', fill: 'var(--muted)', pulse: false }
        : hudLevelMeta(z.level);
      const isSel = activeZone && activeZone.key === z.key;
      const countTag = z.items.length > 1
        ? `<circle cx="${z.cx + 9}" cy="${z.cy - 9}" r="6.2" fill="var(--bg-hero)" stroke="${m.stroke}" stroke-width="1.2"/><text x="${z.cx + 9}" y="${z.cy - 6.3}" text-anchor="middle" fill="var(--text)" font-size="8" font-weight="800">${z.items.length}</text>`
        : '';
      return `
        <g class="hud-hotspot ${isSel ? 'selected' : ''} ${isEmpty ? 'empty' : ''}" onclick="${isEmpty ? "window.GP_APP.openAddTrackerModal('" + z.key + "')" : "window.GP_APP.selectHudZone('" + z.key + "')"}" role="button" tabindex="0" aria-label="${U.esc(z.label)}">
          ${m.pulse ? `<circle class="hud-pulse" cx="${z.cx}" cy="${z.cy}" r="8.5" fill="${m.fill}" opacity="0.42"/>` : ''}
          <circle class="hud-ring" cx="${z.cx}" cy="${z.cy}" r="10.5" fill="var(--bg-card)" stroke="${m.stroke}" stroke-width="${isSel ? '2.4' : '1.7'}"/>
          <circle cx="${z.cx}" cy="${z.cy}" r="${isEmpty ? '2.5' : '4.2'}" fill="${m.stroke}"/>
          ${countTag}
        </g>
      `;
    }).join('');

    let sheetHtml = '';
    if (activeZone && activeZone.items.length > 0) {
      let activeItem = activeZone.items.find(it => it.tracker.id === selectedHudTrackerId) || activeZone.items[0];
      selectedHudTrackerId = activeItem.tracker.id;
      const t = activeItem.tracker;
      const h = activeItem.health;
      const m = hudLevelMeta(h.level);

      const remHtml = h.rem === null
        ? 'ბოლო ცვლა არ არის მითითებული'
        : (h.rem <= 0
            ? ('გადაცილება: <strong style="color:var(--red-text);">+' + U.fmtInt(Math.abs(h.rem)) + ' ' + uShort + '</strong>')
            : ('დარჩენილია <strong>' + U.fmtInt(h.rem) + ' ' + uShort + '</strong>'));

      const subPills = activeZone.items.length > 1
        ? `<div class="hud-sub-pills">${activeZone.items.map(it => {
            const im = hudLevelMeta(it.health.level);
            const activeCls = it.tracker.id === t.id ? 'active' : '';
            const shortName = it.tracker.name.length > 22 ? (it.tracker.name.slice(0, 20) + '…') : it.tracker.name;
            return `<button type="button" class="hud-sub-pill ${activeCls}" onclick="window.GP_APP.selectHudTracker('${U.esc(it.tracker.id)}')"><span class="hud-dot" style="background:${im.fill};"></span><span>${U.esc(shortName)}</span></button>`;
          }).join('')}</div>`
        : '';

      sheetHtml = `
        <div class="hud-sheet">
          ${subPills}
          <div class="hud-sheet-top">
            <div style="min-width:0;">
              <div class="hud-sheet-name">${U.esc(t.name)}</div>
              <div class="hud-sheet-spec">${U.esc(t.note || ('ინტერვალი: ' + U.fmtInt(t.interval) + ' ' + uShort))}</div>
            </div>
            <span class="badge" style="background:${m.bg};color:${m.fg};flex-shrink:0;">${m.badge}</span>
          </div>
          <div class="hud-track"><div class="hud-fill" style="width:${h.pct}%;background:${m.fill};"></div></div>
          <div class="hud-sheet-foot">
            <span class="hud-rem tnum">${remHtml}</span>
            <div class="row" style="gap:5px;flex-shrink:0;">
              <button type="button" class="btn btn-ghost btn-sm" style="padding:5px 7px;" onclick="window.GP_APP.openEditTrackerModal('${U.esc(t.id)}')" title="რედაქტირება" aria-label="რედაქტირება">${IC.edit(13)}</button>
              <button type="button" class="btn btn-danger btn-sm" style="padding:5px 7px;" onclick="window.GP_APP.openDeleteTrackerModal('${U.esc(t.id)}')" title="წაშლა" aria-label="წაშლა">${IC.trash(13)}</button>
              <button type="button" class="hud-action-btn" onclick="window.GP_APP.openDoneModal('${U.esc(t.id)}')">${IC.check(12)} ${h.rem === null ? 'ათვლა' : 'შევცვალე'}</button>
            </div>
          </div>
        </div>
      `;
    } else {
      sheetHtml = `
        <div class="hud-sheet" style="text-align:center;">
          <div class="hud-sheet-spec" style="margin-bottom:8px;">დაამატე სერვის-ტრეკერები რუკაზე სანახავად</div>
          <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_APP.openAddTrackerModal()">+ სერვისის დამატება</button>
        </div>
      `;
    }

    wrap.innerHTML = `
      <div class="hud-stage">
        <div class="hud-stage-labels">
          <span>${U.esc(car.brand)} ${U.esc(car.model)} • ${(car.trackers || []).length} სერვისი</span>
          <button type="button" class="hud-add-pill" onclick="window.GP_APP.openAddTrackerModal()">${IC.plus(11)} დამატება</button>
        </div>
        <svg class="hud-car-svg" viewBox="0 0 300 170" fill="none" aria-label="მანქანის სერვის-რუკა">
          <ellipse cx="150" cy="85" rx="116" ry="52" fill="var(--accent)" fill-opacity="0.045"/>
          <g stroke="var(--accent)" stroke-opacity="0.48" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round">
            <path d="M 52 54 C 44 62, 42 74, 42 85 C 42 96, 44 108, 52 116 L 86 122 C 132 126, 178 126, 224 120 L 252 112 C 261 105, 264 96, 264 85 C 264 74, 261 65, 252 58 L 224 50 C 178 44, 132 44, 86 48 Z" fill="var(--bg-hero)" fill-opacity="0.92"/>
            <path d="M 186 56 C 198 63, 202 74, 202 85 C 202 96, 198 107, 186 114 L 166 110 C 172 100, 174 92, 174 85 C 174 78, 172 70, 166 60 Z" fill="var(--accent)" fill-opacity="0.08" stroke-opacity="0.34"/>
            <path d="M 96 60 C 86 67, 83 76, 83 85 C 83 94, 86 103, 96 110 L 114 107 C 109 98, 108 91, 108 85 C 108 79, 109 72, 114 63 Z" fill="var(--accent)" fill-opacity="0.06" stroke-opacity="0.28"/>
            <rect x="115" y="63" width="50" height="44" rx="10" stroke-opacity="0.22" fill="none"/>
            <path d="M 208 66 L 248 70" stroke-opacity="0.22"/>
            <path d="M 208 104 L 248 100" stroke-opacity="0.22"/>
            <rect x="74" y="40" width="32" height="8" rx="3" fill="var(--bg-input)" stroke-opacity="0.52"/>
            <rect x="74" y="122" width="32" height="8" rx="3" fill="var(--bg-input)" stroke-opacity="0.52"/>
            <rect x="198" y="40" width="32" height="8" rx="3" fill="var(--bg-input)" stroke-opacity="0.52"/>
            <rect x="198" y="122" width="32" height="8" rx="3" fill="var(--bg-input)" stroke-opacity="0.52"/>
            <path d="M 256 62 L 263 68" stroke="var(--accent-text)" stroke-width="2" stroke-opacity="0.85"/>
            <path d="M 256 108 L 263 102" stroke="var(--accent-text)" stroke-width="2" stroke-opacity="0.85"/>
          </g>
          ${hotspotsSvg}
        </svg>
        <div class="hud-zone-bar">
          ${zones.map(z => {
            const isSel = activeZone && activeZone.key === z.key;
            const isEmpty = z.items.length === 0;
            const m = isEmpty ? { fill: 'var(--muted)' } : hudLevelMeta(z.level);
            return `<button type="button" class="hud-zone-chip ${isSel ? 'active' : ''}" onclick="${isEmpty ? "window.GP_APP.openAddTrackerModal('" + z.key + "')" : "window.GP_APP.selectHudZone('" + z.key + "')"}"><span class="hud-dot" style="background:${m.fill};"></span><span>${U.esc(z.label.split(' / ')[0])}</span></button>`;
          }).join('')}
        </div>
      </div>
      ${sheetHtml}
    `;
  }

  function renderGarageTab() {
    const car = getActiveVehicle();
    if (!car) return;
    const eng = D.ENGINE_TYPES[car.engineType] || D.ENGINE_TYPES.petrol_na;
    const uShort = U.unitShort(car.unit);
    const uLong = U.unitLong(car.unit);

    // Multi-car strip with crisp brand logos
    const stripEl = document.getElementById('carStrip');
    if (state.vehicles.length > 1) {
      stripEl.style.display = 'flex';
      stripEl.innerHTML =
        state.vehicles.map(v =>
          `<button type="button" class="car-pill ${v.id === car.id ? 'active' : ''}" onclick="window.GP_APP.selectVehicle('${U.esc(v.id)}')">${window.GP_LOGOS.getBrandLogo(v.brand, 15)} <span>${U.esc(v.brand)} ${U.esc(v.model)}</span></button>`
        ).join('') +
        `<button type="button" class="car-pill manage" onclick="window.GP_WIZARD.openGarageManager()">${IC.settings(13)} მართვა</button>`;
    } else {
      stripEl.style.display = 'none';
    }

    // Editorial Odometer Hero
    const altVal = car.unit === 'mi' ? (car.odometer * D.MI_TO_KM) : (car.odometer / D.MI_TO_KM);
    const altLbl = car.unit === 'mi' ? 'კმ' : 'მილი';
    document.getElementById('heroOdoVal').textContent = U.fmtInt(car.odometer);
    document.getElementById('heroOdoUnit').textContent = uLong;
    document.getElementById('heroOdoAlt').textContent = U.fmtInt(altVal);
    document.getElementById('heroOdoAltUnit').textContent = altLbl;
    document.getElementById('heroEngineBadge').textContent = (car.engineVol ? car.engineVol + ' ' : '') + eng.short;
    document.getElementById('odoInput').placeholder = 'ახალი გარბენი (' + uShort + ')';
    document.getElementById('odoEditDrawer').style.display = odoDrawerOpen ? 'block' : 'none';

    const steps = car.unit === 'mi' ? [25, 50, 100] : [50, 100, 250];
    document.getElementById('odoBumpRow').innerHTML = steps.map(s =>
      `<button type="button" class="btn btn-ghost btn-sm" style="flex:1;" onclick="window.GP_APP.bumpOdo(${s})">+${s} ${uShort}</button>`
    ).join('');

    // 3-Column Interactive Metric Bar (Insurance | Inspection | Avg Consumption)
    const dlList = car.deadlines || [];
    const insM = findDeadlineMetric(dlList, /დაზღვ|insur/);
    const inspM = findDeadlineMetric(dlList, /ინსპექტ|ტექდათვ|პტი|pti/);
    const effCons = getEffectiveBaseConsumption(car);
    const avgVal = effCons.value.toFixed(1) + (eng.isEv ? ' კვტ' : ' ლ');

    const mIns = document.getElementById('metricInsVal');
    const mInsp = document.getElementById('metricInspVal');
    const mFuel = document.getElementById('metricFuelVal');
    const mFuelLbl = document.getElementById('metricFuelLbl');
    if (mIns) { mIns.textContent = insM.text; mIns.style.color = insM.color; }
    if (mInsp) { mInsp.textContent = inspM.text; mInsp.style.color = inspM.color; }
    if (mFuel) { mFuel.textContent = avgVal; mFuel.style.color = effCons.source === 'custom' ? 'var(--accent-text)' : 'var(--text)'; }
    if (mFuelLbl) mFuelLbl.textContent = effCons.source === 'norm' ? 'ნორმა წვა' : 'საშ. წვა';
    const cDr = document.getElementById('consEditDrawer');
    if (cDr) cDr.style.display = consDrawerOpen ? 'block' : 'none';

    const dlHint = document.getElementById('dlBarHint');
    if (dlHint) dlHint.textContent = 'ვადების რედაქტირება (' + dlList.length + ')';

    // Deadlines Drawer (Expands right under the 3-column Metric Bar!)
    document.getElementById('deadlineList').innerHTML = dlList.length === 0
      ? '<div class="empty-msg">ვადები ჯერ არ არის — დაამატე ინსპექტირება ან დაზღვევა</div>'
      : dlList.map(d => {
          const days = U.daysUntil(d.date);
          let bCls = 'badge-ok', bTxt = days + ' დღე';
          if (days === null) { bCls = 'badge-info'; bTxt = 'თარიღი'; }
          else if (days < 0) { bCls = 'badge-red'; bTxt = 'ვადაგასული (' + Math.abs(days) + ' დღე)'; }
          else if (days === 0) { bCls = 'badge-red'; bTxt = 'დღეს!'; }
          else if (days <= 25) { bCls = 'badge-warn'; bTxt = 'დარჩა ' + days + ' დღე'; }
          return `
            <div class="dl-item">
              <div style="min-width:0;">
                <div class="dl-name">${U.esc(d.name)}</div>
                <div class="dl-sub">ვადა: ${U.esc(d.date)}${d.note ? ' • ' + U.esc(d.note) : ''}</div>
              </div>
              <div class="dl-right">
                <span class="badge ${bCls}">${bTxt}</span>
                <button type="button" class="btn btn-ghost btn-sm" title="შეცვლა" onclick="window.GP_APP.openDeadlineModal('${U.esc(d.id)}')">${IC.edit(13)}</button>
              </div>
            </div>
          `;
        }).join('');

    // GPS Trip UI
    window.GP_GPS.renderUi();

    // Service Trackers (Interactive HUD Blueprint + Hero Nearest Bar)
    renderServiceHud(car);
    const trackers = car.trackers || [];
    let nearestSrv = null;
    trackers.forEach(t => {
      if (t.lastOdo === null || t.lastOdo === undefined) return;
      const driven = Math.max(0, car.odometer - t.lastOdo);
      const rem = t.interval - driven;
      const barPct = Math.min(100, (driven / t.interval) * 100);
      if (!nearestSrv || rem < nearestSrv.rem) {
        nearestSrv = { name: t.name, rem, pct: barPct, interval: t.interval };
      }
    });

    // Hero nearest service bar
    const hName = document.getElementById('heroNearestName');
    const hRem = document.getElementById('heroNearestRem');
    const hBar = document.getElementById('heroNearestBar');

    if (nearestSrv) {
      if (hName) hName.textContent = nearestSrv.name;
      if (hRem) {
        hRem.textContent = nearestSrv.rem <= 0
          ? ('ვადაგასული +' + U.fmtInt(Math.abs(nearestSrv.rem)) + ' ' + uShort)
          : (U.fmtInt(nearestSrv.rem) + ' ' + uShort);
        hRem.style.color = nearestSrv.rem <= 0 ? 'var(--red-text)' : (nearestSrv.rem <= nearestSrv.interval * 0.2 ? 'var(--amber-text)' : 'var(--accent-text)');
      }
      if (hBar) {
        hBar.style.width = Math.max(4, nearestSrv.pct).toFixed(1) + '%';
        hBar.style.background = nearestSrv.rem <= 0 ? 'var(--red)' : (nearestSrv.rem <= nearestSrv.interval * 0.2 ? 'var(--amber)' : 'var(--accent)');
      }
    } else {
      if (hName) hName.textContent = 'სერვისების ათვლა';
      if (hRem) hRem.textContent = trackers.length + ' სერვისი';
      if (hBar) hBar.style.width = '0%';
    }

    // VIN & Specs (შპარგალკა) Section
    renderHeroVin(car);
    const vinSub = document.getElementById('vinSummarySub');
    if (vinSub) {
      vinSub.textContent = (car.vin ? car.vin.slice(0, 8) + '… • ' : '') + (car.specs.oilSpec || car.specs.tires || 'ტექნიკური მონაცემები');
    }
    const specsGrid = document.getElementById('garageSpecsGrid');
    if (specsGrid) {
      const mBase = getEffectiveBaseConsumption(car).value;
      specsGrid.innerHTML = `
        <div class="spec-tile"><div class="spec-tile-k">ძრავის ზეთი</div><div class="spec-tile-v">${U.esc(car.specs.oilSpec || '—')}</div></div>
        <div class="spec-tile"><div class="spec-tile-k">საბურავები / წნევა</div><div class="spec-tile-v">${U.esc(car.specs.tires || '—')}</div></div>
        <div class="spec-tile"><div class="spec-tile-k">ანტიფრიზი</div><div class="spec-tile-v">${U.esc(car.specs.coolant || '—')}</div></div>
        <div class="spec-tile"><div class="spec-tile-k">კოლოფი / ნორმა</div><div class="spec-tile-v">${U.esc(car.transmission)} • ≈ ${mBase.toFixed(1)} ${U.esc(eng.unitLabel)}</div></div>
      `;
    }
    const tipEl = document.getElementById('carTipStrip');
    if (tipEl) {
      tipEl.innerHTML = '<strong>' + U.esc(car.brand) + ' ' + U.esc(car.model) + ' რჩევა:</strong> ' + U.esc(car.specs.tip || 'დროულად აკონტროლე სერვისები და ვადები.');
    }
  }

  function renderFuelTab() {
    const car = getActiveVehicle();
    if (!car) return;
    const eng = D.ENGINE_TYPES[car.engineType] || D.ENGINE_TYPES.petrol_na;
    const uShort = U.unitShort(car.unit);
    const stats = window.GP_CHARTS.computeRealConsumption(car);
    const pData = window.GP_PRICES.getPriceData();
    const activeCons = window.GP_PRICES.getActiveConsumption(car, stats.avg);

    // Top 7 Fuel Stations / EV Chargers Card
    document.getElementById('stationsCardTitle').textContent = eng.isEv
      ? 'EV დამტენები — თანხით მანძილი'
      : 'ტოპ 7 ბენზინის სადგური';
    document.getElementById('stationsSummarySub').textContent = window.GP_PRICES.getBestStationSummary(car, stats.avg);
    document.getElementById('pricesMetaLine').innerHTML =
      'განახლება: <strong style="color:var(--accent-text);">' + U.esc(pData.updatedAt || '—') + '</strong>';

    const modeBar = document.getElementById('fuelModeBar');
    const cardsBtn = document.getElementById('myCardsBtn');
    if (modeBar) modeBar.style.display = eng.isEv ? 'none' : 'flex';
    if (cardsBtn) {
      cardsBtn.style.display = eng.isEv ? 'none' : 'inline-flex';
      const cnt = window.GP_PRICES.countActiveCardDiscounts();
      cardsBtn.innerHTML = IC.tag(13) + (cnt > 0 ? (' ბარათები (' + cnt + ')') : ' ჩემი ბარათები');
    }
    const isSelf = state.fuelCalc.mode === 'self';
    const btnStd = document.getElementById('fuelModeStd');
    const btnSelf = document.getElementById('fuelModeSelf');
    if (btnStd) btnStd.classList.toggle('active', !isSelf);
    if (btnSelf) btnSelf.classList.toggle('active', isSelf);

    const budgetInp = document.getElementById('calcBudgetGel');
    if (budgetInp && document.activeElement !== budgetInp) {
      budgetInp.value = state.fuelCalc.budgetGel;
    }
    document.getElementById('calcConsLbl').textContent = 'შენი წვა (' + eng.unitLabel + ')';
    const consInp = document.getElementById('calcConsVal');
    if (consInp && document.activeElement !== consInp) {
      consInp.value = activeCons;
    }

    document.getElementById('budgetPresetsRow').innerHTML =
      [30, 55, 100, 150].map(amt =>
        `<button type="button" class="chip ${Number(state.fuelCalc.budgetGel) === amt ? 'active' : ''}" data-amt="${amt}" onclick="window.GP_APP.setBudgetGel(${amt}, true)">${amt} ₾</button>`
      ).join('');
    syncBudgetSliderUi(state.fuelCalc.budgetGel);

    const gradeRow = document.getElementById('fuelGradeRow');
    if (eng.isEv) {
      gradeRow.style.display = 'none';
    } else {
      gradeRow.style.display = 'flex';
      gradeRow.innerHTML = Object.entries(window.GP_PRICES.FUEL_GRADES).map(([gk, gv]) =>
        `<button type="button" class="chip ${state.fuelCalc.grade === gk ? 'active' : ''}" onclick="window.GP_APP.setFuelGrade('${gk}')">${U.esc(gv.label)}</button>`
      ).join('');
    }

    document.getElementById('stationsCompareBox').innerHTML = window.GP_PRICES.buildStationsListHtml(car, stats.avg);

    // MPG Converter (hidden for EV)
    const mpgCard = document.getElementById('mpgConverterCard');
    if (mpgCard) {
      mpgCard.style.display = eng.isEv ? 'none' : 'block';
      const mBase = getEffectiveBaseConsumption(car).value;
      document.getElementById('mpgCarBadge').textContent = car.model + ' • ≈ ' + mBase.toFixed(1) + ' ლ/100კმ';
    }

    // Fill-up form labels
    document.getElementById('fillFormTitle').textContent = eng.isEv ? 'დატენვის ჩანიშვნა' : 'საწვავის ჩასხმის ჩანიშვნა';
    document.getElementById('fillOdoLbl').textContent = 'ოდომეტრი (' + U.unitLong(car.unit) + ')';
    document.getElementById('fillOdo').placeholder = car.odometer;
    document.getElementById('fillQtyLbl').textContent = eng.isEv ? 'ენერგია (კვტ·სთ)' : 'ლიტრაჟი (ლ)';

    // Monthly fuel spend & history
    const thisMonthPrefix = U.todayIso().slice(0, 7);
    const monthFuelGel = (car.fuelLogs || [])
      .filter(f => String(f.date || '').startsWith(thisMonthPrefix))
      .reduce((acc, f) => acc + Number(f.gel || 0), 0);
    document.getElementById('fuelMonthTotal').textContent = 'ამ თვეში: ' + U.fmtGel(monthFuelGel);
    document.getElementById('realAvgFuel').textContent = stats.avg
      ? ((car.fuelLogs || []).length + ' ჩანაწერი • საშ: ' + stats.avg.toFixed(1) + ' ' + eng.unitLabel)
      : ((car.fuelLogs || []).length + ' ჩანაწერი');

    const listEl = document.getElementById('fillLogList');
    if (!car.fuelLogs || car.fuelLogs.length === 0) {
      listEl.innerHTML = '<div class="empty-msg">ჩანაწერები ჯერ არ არის — ჩაწერე 2 სრული ჩასხმა რეალური წვის დასათვლელად</div>';
    } else {
      listEl.innerHTML = car.fuelLogs.map(f => {
        const ppl = f.liters > 0 ? (f.gel / f.liters).toFixed(2) : '0.00';
        const rr = stats.rates[f.id];
        const qtyUnit = eng.isEv ? 'კვტ·სთ' : 'ლ';
        const rrTxt = rr
          ? (' • <strong style="color:var(--green-text);">' + rr.per100.toFixed(1) + ' ' + eng.unitLabel + (car.unit === 'mi' && !eng.isEv ? ' (' + rr.mpg.toFixed(1) + ' MPG)' : '') + '</strong>')
          : '';
        return `
          <div class="list-item">
            <div>
              <div class="list-main">${U.esc(f.station)} • ${f.liters} ${qtyUnit} (${ppl} ₾)</div>
              <div class="list-sub">${U.esc(f.date)} • ${U.fmtInt(f.odo)} ${uShort}${rrTxt}</div>
            </div>
            <div class="list-right">
              <span style="color:var(--red-text);">${U.fmtGel(f.gel)}</span>
              <button type="button" class="btn btn-danger btn-sm" onclick="window.GP_APP.deleteFillUp('${U.esc(f.id)}')" aria-label="წაშლა">${IC.x(13)}</button>
            </div>
          </div>
        `;
      }).join('');
    }
  }

  function renderDashIcons() {
    const car = getActiveVehicle();
    const keys = D.getDashIconsForVehicle(car);
    if (selectedDashIcon && !keys.includes(selectedDashIcon)) {
      selectedDashIcon = null;
    }
    const grid = document.getElementById('dashIconGrid');
    if (!grid) return;
    document.getElementById('dashCarLabel').textContent = selectedDashIcon ? 'დააჭირე დასაკეცად' : 'დააჭირე განმარტებისთვის';

    grid.innerHTML = keys.map(k => {
      const it = D.WARN_ICONS[k];
      return `
        <button type="button" class="dash-tile ${selectedDashIcon === k ? 'selected' : ''}" onclick="window.GP_APP.selectDashIcon('${k}')">
          ${it.svg}
          <span class="d-lbl">${U.esc(it.short)}</span>
        </button>
      `;
    }).join('');

    const det = document.getElementById('dashIconDetail');
    if (!det) return;
    if (!selectedDashIcon) {
      det.classList.remove('show');
      det.innerHTML = '';
      return;
    }
    const cur = D.WARN_ICONS[selectedDashIcon];
    const bCls = cur.urgency === 'red' ? 'badge-red' : (cur.urgency === 'warn' ? 'badge-warn' : 'badge-ok');
    const borderCol = cur.urgency === 'red' ? 'var(--red)' : (cur.urgency === 'warn' ? 'var(--amber)' : 'var(--green)');
    det.style.borderLeftColor = borderCol;
    det.innerHTML = `
      <div class="dash-detail-head">
        <div class="row" style="gap:10px;min-width:0;">
          <div class="dash-detail-icon">${cur.svg}</div>
          <div style="min-width:0;">
            <div style="font-size:calc(13.5px * var(--fs));font-weight:800;margin-bottom:4px;">${U.esc(cur.title)}</div>
            <span class="badge ${bCls}">${U.esc(cur.urgencyText)}</span>
          </div>
        </div>
        <button type="button" class="btn btn-ghost btn-sm" style="padding:5px 7px;" onclick="window.GP_APP.selectDashIcon('${selectedDashIcon}')" aria-label="დაკეცვა">${IC.x(14)}</button>
      </div>
      <div style="font-size:calc(12.5px * var(--fs));color:var(--text-soft);line-height:1.5;">${U.esc(cur.desc)}</div>
    `;
    det.classList.add('show');
  }

  function renderObdDb() {
    const inp = document.getElementById('obdSearch');
    const qRaw = (inp ? inp.value : '').trim().toLowerCase();
    const enAliases = {
      ignition: 'აალება', misfire: 'აალება', coil: 'ბაბინ', spark: 'სვეჩ',
      turbo: 'ტურბო', boost: 'ტურბო', hybrid: 'ჰიბრიდი', gearbox: 'კოლოფი',
      transmission: 'კოლოფი', diesel: 'დიზელი', brands: 'მარკების', fuel: 'საწვავ',
      lean: 'ღარიბი', rich: 'მდიდარი', brake: 'სამუხრუჭე', coolant: 'გაგრილ',
      oil: 'ზეთ', catalyst: 'კატალიზ', battery: 'ბატარე'
    };
    const qAlt = enAliases[qRaw] || '';
    const list = D.OBD_DB.filter(item => {
      if (!qRaw) return true;
      const hay = (item.code + ' ' + item.cat + ' ' + item.title + ' ' + item.causes.join(' ') + ' ' + item.diy).toLowerCase();
      return hay.includes(qRaw) || (qAlt && hay.includes(qAlt));
    });
    const cntEl = document.getElementById('obdCountBadge');
    if (cntEl) cntEl.textContent = list.length + ' / ' + D.OBD_DB.length;

    const container = document.getElementById('obdDbList');
    if (!container) return;
    if (list.length === 0) {
      container.innerHTML = '<div class="empty-msg">ეს კოდი ცნობარში ვერ მოიძებნა — ჩაინიშნე ქვემოთ „ჩემი OBD ჩანიშვნებში“</div>';
      return;
    }

    // Show up to 35 matching collapsed rows (if unfiltered, show first 25 + hint to search/filter)
    const shown = (!qRaw && list.length > 25) ? list.slice(0, 25) : list;
    container.innerHTML = shown.map(item => {
      const opened = openObdCode === item.code;
      const bCls = item.urgency === 'red' ? 'badge-red' : (item.urgency === 'warn' ? 'badge-warn' : 'badge-ok');
      const iconsHtml = opened ? (item.icons || ['cel']).map(ik => {
        const ic = D.WARN_ICONS[ik];
        return ic ? `<div class="obd-icon-chip" title="${U.esc(ic.short)}">${ic.svg}</div>` : '';
      }).join('') : '';

      return `
        <div class="obd-acc">
          <button type="button" class="obd-acc-btn" onclick="window.GP_APP.toggleObdCode('${U.esc(item.code)}')">
            <div style="min-width:0;flex:1;">
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <span class="obd-code">${U.esc(item.code)}</span>
                <span style="font-size:11px;color:var(--muted);font-weight:600;">${U.esc(item.cat)}</span>
                <span class="badge ${bCls}" style="padding:2px 7px;font-size:10.5px;">${U.esc(item.urgencyText)}</span>
              </div>
              <div class="obd-title">${U.esc(item.title)}</div>
            </div>
            <span style="color:var(--muted);flex-shrink:0;">${opened ? IC.chevUp(16) : IC.chevDown(16)}</span>
          </button>
          ${opened ? `
            <div class="obd-acc-body">
              <div class="obd-lights-bar">
                <div class="obd-icons-group">${iconsHtml}</div>
                <div class="obd-lights-txt">${item.lightsText}</div>
              </div>
              <ol class="obd-list">${item.causes.map(c => '<li>' + U.esc(c) + '</li>').join('')}</ol>
              <div class="obd-diy"><strong>შემოწმება:</strong> ${U.esc(item.diy)}</div>
            </div>
          ` : ''}
        </div>
      `;
    }).join('') + (!qRaw && list.length > 25 ? `<div class="empty-msg" style="padding:8px 0;">ნაჩვენებია პირველი 25 კოდი ${D.OBD_DB.length}-დან — გამოიყენე ძებნა ან კატეგორიის ფილტრი</div>` : '');
  }

  function openExternalLink(url) {
    if (!url) return false;
    if (window.GarageProNative && typeof window.GarageProNative.openExternalUrl === 'function') {
      try {
        window.GarageProNative.openExternalUrl(url);
        return false;
      } catch (e) {}
    }
    return true;
  }

  function renderDriverGuide() {
    const car = getActiveVehicle();
    const carName = car ? (car.brand + ' ' + car.model) : 'ავტომობილი';
    const lbl = document.getElementById('guideCarLabel');
    if (lbl) lbl.textContent = carName;

    const listEl = document.getElementById('driverGuideList');
    if (!listEl) return;
    const guides = D.DRIVER_GUIDES || [];
    listEl.innerHTML = guides.map(g => {
      const opened = openGuideId === g.id;
      const ytUrl = g.ytUrl || ('https://www.youtube.com/results?search_query=' + encodeURIComponent(g.ytQuery || g.title));
      return `
        <div class="guide-item">
          <button type="button" class="obd-acc-btn" onclick="window.GP_APP.toggleGuide('${U.esc(g.id)}')">
            <div style="min-width:0;flex:1;">
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <span style="font-weight:700;font-size:calc(13.5px * var(--fs));">${U.esc(g.title)}</span>
                <span class="badge badge-info" style="padding:2px 7px;font-size:10px;">${U.esc(g.badge)}</span>
              </div>
              <div style="font-size:calc(11.5px * var(--fs));color:var(--muted);margin-top:2px;">${U.esc(g.sub)}</div>
            </div>
            <span style="color:var(--muted);flex-shrink:0;">${opened ? IC.chevUp(16) : IC.chevDown(16)}</span>
          </button>
          ${opened ? `
            <div class="obd-acc-body">
              <div class="guide-diagram">${g.svg}</div>
              <ol class="guide-steps">${g.steps.map(s => '<li>' + U.esc(s) + '</li>').join('')}</ol>
              <a href="${U.esc(ytUrl)}" target="_blank" rel="noopener" onclick="return window.GP_APP.openExternalLink('${U.esc(ytUrl)}')" class="btn btn-cyan btn-sm" style="width:100%;text-align:center;">
                ${IC.youtube(15)} <span>ვიდეო ინსტრუქცია</span>
              </a>
            </div>
          ` : ''}
        </div>
      `;
    }).join('');
  }

  function renderObdTab() {
    setObdSubTab(obdSubTab);
    renderDashIcons();
    renderObdDb();
    renderDriverGuide();
    checkBattery();

    const car = getActiveVehicle();
    if (!car) return;
    const uShort = U.unitShort(car.unit);
    const sub = document.getElementById('myObdSub');
    if (sub) sub.textContent = (car.obdLogs || []).length + ' ჩანაწერი';

    const listEl = document.getElementById('myObdList');
    if (!car.obdLogs || car.obdLogs.length === 0) {
      listEl.innerHTML = '<div class="empty-msg">აქტიური OBD ჩანიშვნები არ არის — სუფთაა</div>';
    } else {
      listEl.innerHTML = car.obdLogs.map(o => `
        <div class="list-item">
          <div>
            <div class="list-main" style="${o.fixed ? 'text-decoration:line-through;opacity:0.5;' : ''}">
              <span style="color:var(--accent-text);font-family:monospace;">${U.esc(o.code)}</span>${o.note ? ' — ' + U.esc(o.note) : ''}
            </div>
            <div class="list-sub">${U.esc(o.date)} • ${U.fmtInt(o.odo)} ${uShort} • ${o.fixed ? 'გასწორებულია' : 'აქტიური'}</div>
          </div>
          <div class="list-right">
            <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_APP.toggleObdFixed('${U.esc(o.id)}')">${o.fixed ? IC.rotateCcw(13) : IC.check(13)}</button>
            <button type="button" class="btn btn-danger btn-sm" onclick="window.GP_APP.deleteMyObd('${U.esc(o.id)}')">${IC.x(13)}</button>
          </div>
        </div>
      `).join('');
    }
  }

  function renderLogTab() {
    const car = getActiveVehicle();
    if (!car) return;
    const uShort = U.unitShort(car.unit);

    document.getElementById('logOdoLbl').textContent = 'გარბენი (' + U.unitLong(car.unit) + ')';
    document.getElementById('logOdo').placeholder = car.odometer;

    const totMaint = (car.maintLogs || []).reduce((a, b) => a + Number(b.cost || 0), 0);
    document.getElementById('totalMaintSpend').textContent = 'სულ: ' + U.fmtGel(totMaint);
    const cntSub = document.getElementById('maintCountSub');
    if (cntSub) cntSub.textContent = (car.maintLogs || []).length + ' ჩანაწერი • ' + U.fmtGel(totMaint);

    const listEl = document.getElementById('maintLogList');
    if (!car.maintLogs || car.maintLogs.length === 0) {
      listEl.innerHTML = '<div class="empty-msg">სერვისების ისტორია ცარიელია</div>';
    } else {
      listEl.innerHTML = car.maintLogs.map(m => `
        <div class="list-item">
          <div>
            <div class="list-main">${U.esc(m.title)}</div>
            <div class="list-sub">${U.esc(m.date)} • ${U.fmtInt(m.odo)} ${uShort} • ${U.esc(m.place)}${m.note ? ' • ' + U.esc(m.note) : ''}</div>
          </div>
          <div class="list-right">
            <span style="color:var(--accent-text);">${U.fmtGel(m.cost)}</span>
            <button type="button" class="btn btn-danger btn-sm" onclick="window.GP_APP.deleteMaintLog('${U.esc(m.id)}')" aria-label="წაშლა">${IC.x(13)}</button>
          </div>
        </div>
      `).join('');
    }
  }

  function renderAll() {
    renderTopBar();
    const car = getActiveVehicle();
    const obView = document.getElementById('onboardingView');
    const appTabs = document.getElementById('appTabsWrap');
    const bottomNav = document.getElementById('bottomNav');

    if (!car) {
      obView.style.display = 'block';
      appTabs.style.display = 'none';
      bottomNav.style.display = 'none';
      renderOnboarding();
      return;
    }

    obView.style.display = 'none';
    appTabs.style.display = 'block';
    bottomNav.style.display = 'grid';

    renderGarageTab();
    renderFuelTab();
    renderObdTab();
    renderLogTab();
    applyTheme();
    applyFontScale();
    if (window.GP_QR_CARD && typeof window.GP_QR_CARD.syncForCar === 'function') {
      window.GP_QR_CARD.syncForCar();
    }
    applyAllCollapsed();
    if (window.GP_I18N && window.GP_I18N.isEn()) {
      window.GP_I18N.applyToDom();
    }
  }

  /* ==================== INIT & PWA / SHORTCUTS HOOKS ==================== */
  function init() {
    injectStaticIcons();
    if (window.GP_I18N && typeof window.GP_I18N.init === 'function') {
      window.GP_I18N.init(state.lang || 'ka');
    }
    applyTheme();
    applyFontScale();
    renderAll();
    fromMpg();

    if (loaded.migrated) {
      setTimeout(() => U.showToast('ძველი Jetta-ს მონაცემები უსაფრთხოდ გადავიდა'), 400);
    }

    // Sync any trips recorded in background by Android Native Auto-GPS service
    if (window.GP_GPS && typeof window.GP_GPS.syncNativeTrips === 'function') {
      window.GP_GPS.syncNativeTrips();
    }

    window.GP_PRICES.syncPrices(false);
    if (window.GP_UPDATER) {
      window.GP_UPDATER.renderVersionLabel();
      if (typeof window.GP_UPDATER.checkPendingNotificationUpdate === 'function') {
        window.GP_UPDATER.checkPendingNotificationUpdate();
      }
      window.GP_UPDATER.check(false);
      lastAutoUpdateCheck = Date.now();
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && (Date.now() - lastAutoUpdateCheck) > 1200000) {
          lastAutoUpdateCheck = Date.now();
          window.GP_UPDATER.check(false);
        }
      });
    }

    // Support URL Automation Shortcuts (?autotrip=start / ?autotrip=1 / ?autotrip=stop) for iOS CarPlay Shortcuts
    try {
      const params = new URLSearchParams(window.location.search);
      const autoParam = params.get('autotrip');
      if ((autoParam === '1' || autoParam === 'start') && getActiveVehicle()) {
        openSection('gps');
        window.GP_GPS.startTrip(!!state.activeTrip);
      } else if (autoParam === 'stop' && state.activeTrip) {
        window.GP_GPS.finishTrip();
      }
    } catch (e) {}

    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
      });
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
      const ban = document.getElementById('installBanner');
      if (ban) ban.classList.add('show');
    });

    const installBtn = document.getElementById('installBtn');
    if (installBtn) {
      installBtn.addEventListener('click', async () => {
        if (!deferredPrompt) return;
        deferredPrompt.prompt();
        await deferredPrompt.userChoice;
        deferredPrompt = null;
        document.getElementById('installBanner').classList.remove('show');
      });
    }
  }

  function openPrivacyPolicy() {
    const lang = (window.GP_I18N && window.GP_I18N.isEn()) ? 'en' : 'ka';
    const url = 'https://garagepro.pages.dev/privacy.html?lang=' + lang;
    try {
      if (window.GarageProNative && typeof window.GarageProNative.openExternalUrl === 'function') {
        window.GarageProNative.openExternalUrl(url);
        return;
      }
    } catch (e) {}
    window.open(url, '_blank', 'noopener');
  }

  document.addEventListener('DOMContentLoaded', init);

  return {
    get state() { return state; },
    persist,
    getActiveVehicle,
    selectVehicle,
    switchTab,
    renderAll,
    renderFuelTab,
    renderObdDb,
    toggleSection,
    openSection,
    toggleOdoDrawer,
    setTheme,
    setAppearanceMode,
    toggleLightDark,
    setFontScale,
    stepFontScale,
    openFontModal,
    openPrivacyPolicy,
    startHeroVinEdit,
    cancelHeroVinEdit,
    decodeHeroVin,
    confirmApplyHeroVin,
    saveOdometer,
    bumpOdo,
    openDoneModal,
    confirmDoneModal,
    openEditTrackerModal,
    confirmEditTracker,
    openDeleteTrackerModal,
    confirmDeleteTracker,
    openAddTrackerModal,
    confirmAddTrackerModal,
    setPartsPickerZone,
    togglePartsCustomForm,
    renderPartsPickerList,
    selectCatalogPart,
    confirmCatalogPart,
    openDeadlineModal,
    saveDeadline,
    deleteDeadline,
    openAddDeadlineModal,
    confirmAddDeadline,
    setFuelMode,
    setBudgetGel,
    onBudgetSliderInput,
    setFuelGrade,
    selectHudZone,
    selectHudTracker,
    onConsInputChange,
    getEffectiveBaseConsumption,
    toggleConsDrawer,
    saveBaseConsumption,
    resetBaseConsumption,
    fromMpg,
    fromL100,
    calcTrip,
    addFillUp,
    deleteFillUp,
    setObdSubTab,
    selectDashIcon,
    toggleObdCode,
    toggleGuide,
    openExternalLink,
    quickObd,
    checkBattery,
    addMyObd,
    toggleObdFixed,
    deleteMyObd,
    addMaintLog,
    deleteMaintLog,
    openEditSpecsModal,
    saveSpecsModal,
    exportBackup,
    copyBackupText,
    importBackup
  };
})();
