/* ==========================================================================
   Garage PRO — Main Application Controller (Stage 1A Core)
   ========================================================================== */

window.GP_APP = (function () {
  const U = window.GP_UTILS;
  const D = window.GP_DATA;

  let loaded = window.GP_STORAGE.loadState();
  let state = loaded.state;
  let activeTab = 'garage';
  let selectedDashIcon = null;
  let deferredPrompt = null;
  let servicesExpanded = false;
  let editingHeroVin = false;
  let pendingVinDecoded = null;

  function renderHeroVin(car) {
    const box = document.getElementById('heroVinBox');
    if (!box || !car) return;
    if (car.vin && !editingHeroVin) {
      box.innerHTML = `
        <div class="vin-hero-lbl">
          <span>🔎 VIN კოდი</span>
          <span style="color:#34d399;">შენახულია ✓</span>
        </div>
        <div class="vin-saved-bar">
          <span class="vin-code-txt">${U.esc(car.vin)}</span>
          <div class="row" style="gap:5px;flex-shrink:0;">
            <button type="button" class="btn btn-ghost btn-sm" style="padding:5px 8px;" onclick="window.GP_VIN.copyVin('${U.esc(car.vin)}')" title="კოპირება">📋</button>
            <button type="button" class="btn btn-ghost btn-sm" style="padding:5px 8px;" onclick="window.GP_APP.startHeroVinEdit()" title="შეცვლა / განახლება">✏️</button>
          </div>
        </div>
      `;
    } else {
      box.innerHTML = `
        <div class="vin-hero-lbl">
          <span>🔎 VIN კოდით მონაცემების ავტო-შევსება</span>
          ${car.vin ? `<button type="button" class="btn btn-ghost btn-sm" style="padding:2px 7px;font-size:11px;" onclick="window.GP_APP.cancelHeroVinEdit()">გაუქმება</button>` : '<span style="color:var(--cyan);">17 ნიშანი</span>'}
        </div>
        <div class="row" style="gap:6px;">
          <input type="text" id="heroVinInput" maxlength="17" value="${U.esc(car.vin || '')}" placeholder="ჩაწერე VIN (მაგ: 3VW267AJ5GM...)" style="text-transform:uppercase;font-family:monospace;font-size:13.5px;" />
          <button type="button" id="heroVinBtn" class="btn btn-blue btn-sm" style="white-space:nowrap;padding:10px 12px;" onclick="window.GP_APP.decodeHeroVin()">🔍 შევსება</button>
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

    if (btn) { btn.textContent = '⏳...'; btn.disabled = true; }
    const res = await window.GP_VIN.decodeVin(clean);
    if (btn) { btn.textContent = '🔍 შევსება'; btn.disabled = false; }

    if (!res.ok) {
      U.showToast(res.error);
      return;
    }

    const d = res.data;
    pendingVinDecoded = d;
    const eng = D.ENGINE_TYPES[d.engineType] || D.ENGINE_TYPES.petrol_na;
    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">🔎 VIN ამოიცნო</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">✕</button>
      </div>
      <p class="modal-sub" style="color:#34d399;font-weight:700;">${U.esc(d.source)} • ${U.esc(d.vin)}</p>
      <div style="background:var(--bg);border:1px solid #26406b;border-radius:13px;padding:11px;margin-bottom:10px;">
        <div class="spec-row"><span class="spec-k">მარკა / მოდელი</span><span class="spec-v">${U.esc(d.brand)} ${U.esc(d.model || car.model)}</span></div>
        <div class="spec-row"><span class="spec-k">წელი</span><span class="spec-v">${d.year}</span></div>
        <div class="spec-row"><span class="spec-k">ძრავი / მოცულობა</span><span class="spec-v">${U.esc(d.engineVol || '—')} • ${eng.icon} ${U.esc(eng.label)}</span></div>
        <div class="spec-row"><span class="spec-k">კოლოფი</span><span class="spec-v">${U.esc(d.transmission || car.transmission)}</span></div>
        ${d.driveType ? `<div class="spec-row"><span class="spec-k">ამძრაობა</span><span class="spec-v">${U.esc(d.driveType)}</span></div>` : ''}
      </div>
      <label style="display:flex;align-items:center;gap:8px;font-size:13px;color:#cbd5e1;margin-bottom:6px;cursor:pointer;">
        <input type="checkbox" id="vinRebuildTrackers" style="width:18px;height:18px;" />
        სერვის-ინტერვალებიც განახლდეს ამ ძრავის ტიპზე
      </label>
      <div style="font-size:11.5px;color:var(--muted);margin-bottom:10px;">
        შენიშვნა: მიმდინარე გარბენი VIN-ში არ ინახება და უცვლელი დარჩება.
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="window.GP_UTILS.closeModal()">გაუქმება</button>
        <button type="button" class="btn btn-green" onclick="window.GP_APP.confirmApplyHeroVin()">✓ მონაცემების შევსება</button>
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
      oilSpec: car.engineType === 'ev' ? 'ძრავის ზეთი არ აქვს ⚡' : preset.oilSpec,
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
    U.showToast('მანქანის მონაცემები VIN-ით შეივსო ✓');
  }

  function toggleServicesPanel() {
    servicesExpanded = !servicesExpanded;
    applyServicesPanelVisibility();
  }

  function applyServicesPanelVisibility() {
    const body = document.getElementById('srvBodyWrap');
    const summary = document.getElementById('srvCollapsedSummary');
    const lbl = document.getElementById('srvToggleLabel');
    const btn = document.getElementById('srvToggleBtn');
    if (!body || !summary || !lbl) return;
    body.style.display = servicesExpanded ? 'block' : 'none';
    summary.style.display = servicesExpanded ? 'none' : 'block';
    lbl.textContent = servicesExpanded ? '▲ დაკეცვა' : '▼ გაშლა';
    if (btn) btn.setAttribute('aria-expanded', servicesExpanded ? 'true' : 'false');
  }

  function persist() {
    window.GP_STORAGE.saveState(state);
  }

  function getActiveVehicle() {
    if (!state.vehicles || state.vehicles.length === 0) return null;
    return state.vehicles.find(v => v.id === state.activeVehicleId) || state.vehicles[0];
  }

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
    persist();
    renderAll();
    U.showToast(car.brand + ' ' + car.model);
  }

  /* ==================== TAB NAVIGATION ==================== */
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

  /* ==================== FONT SIZE SCALER ==================== */
  function clampFontScale(val) {
    const num = Number(val);
    if (isNaN(num)) return 1.1;
    return Math.min(1.55, Math.max(0.9, Math.round(num * 20) / 20));
  }

  function applyFontScale() {
    const fs = clampFontScale(state.fontScale);
    state.fontScale = fs;
    document.documentElement.style.setProperty('--fs', String(fs));
    const pct = Math.round(fs * 100);

    const tabPct = document.getElementById('fsTabPct');
    const tabSlider = document.getElementById('fsTabSlider');
    if (tabPct) tabPct.textContent = pct + '%';
    if (tabSlider) tabSlider.value = pct;

    const modPct = document.getElementById('fsModalPct');
    const modSlider = document.getElementById('fsModalSlider');
    if (modPct) modPct.textContent = pct + '%';
    if (modSlider) modSlider.value = pct;

    document.querySelectorAll('.fs-preset-btn').forEach(btn => {
      const t = parseFloat(btn.getAttribute('data-fs'));
      btn.classList.toggle('active', Math.abs(t - fs) < 0.03);
    });
  }

  function setFontScale(val, silent) {
    state.fontScale = clampFontScale(val);
    applyFontScale();
    persist();
    if (!silent) U.showToast('შრიფტი: ' + Math.round(state.fontScale * 100) + '%');
  }

  function stepFontScale(delta) {
    setFontScale(Number(state.fontScale || 1.1) + delta);
  }

  function openFontModal() {
    const pct = Math.round(clampFontScale(state.fontScale) * 100);
    const car = getActiveVehicle();
    const previewCar = car ? (car.brand + ' ' + car.model) : 'Garage PRO';
    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">შრიფტის ზომა</h3>
        <span id="fsModalPct" style="color:var(--cyan);font-weight:900;">${pct}%</span>
      </div>
      <p class="modal-sub">მოირგე შენს თვალზე — ავტომატურად დაიმახსოვრებს</p>
      <div class="fs-slider-row">
        <button type="button" class="btn btn-ghost" onclick="window.GP_APP.stepFontScale(-0.1)">A-</button>
        <input type="range" class="fs-range" id="fsModalSlider" min="90" max="155" step="5" value="${pct}" oninput="window.GP_APP.setFontScale(this.value / 100, true)" />
        <button type="button" class="btn btn-cyan" onclick="window.GP_APP.stepFontScale(0.1)">A+</button>
      </div>
      <div class="fs-presets">
        <button type="button" class="fs-preset-btn" data-fs="1.0" onclick="window.GP_APP.setFontScale(1.0)">სტანდარტული (100%)</button>
        <button type="button" class="fs-preset-btn" data-fs="1.15" onclick="window.GP_APP.setFontScale(1.15)">კომფორტული (115%)</button>
        <button type="button" class="fs-preset-btn" data-fs="1.35" onclick="window.GP_APP.setFontScale(1.35)">დიდი (135%)</button>
        <button type="button" class="fs-preset-btn" data-fs="1.5" onclick="window.GP_APP.setFontScale(1.5)">მაქსიმუმი (150%)</button>
      </div>
      <div class="fs-preview-box">
        <strong>ნიმუში:</strong> ${U.esc(previewCar)} • ძრავის ზეთის შეცვლამდე დარჩა 2,400 კმ
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-cyan" onclick="window.GP_UTILS.closeModal()">მზადაა ✓</button>
      </div>
    `);
    applyFontScale();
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
    persist();
    renderAll();
    U.showToast('გარბენი განახლდა ✓');
  }

  function bumpOdo(delta) {
    const car = getActiveVehicle();
    if (!car) return;
    car.odometerExact = Math.max(0, Number(car.odometerExact || car.odometer) + delta);
    car.odometer = Math.round(car.odometerExact);
    persist();
    renderAll();
    U.showToast('+' + delta + ' ' + U.unitShort(car.unit) + ' ✓');
  }

  /* Service Tracker Modals */
  function openDoneModal(id) {
    const car = getActiveVehicle();
    if (!car) return;
    const t = car.trackers.find(x => x.id === id);
    if (!t) return;
    const uLong = U.unitLong(car.unit);
    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${U.esc(t.name)}</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">✕</button>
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
        <button type="button" class="btn btn-green" onclick="window.GP_APP.confirmDoneModal('${U.esc(t.id)}')">✓ დაფიქსირება</button>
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
    U.showToast('სერვისი ჩაიწერა ✓');
  }

  function openEditTrackerModal(id) {
    const car = getActiveVehicle();
    if (!car) return;
    const t = car.trackers.find(x => x.id === id);
    if (!t) return;
    const uLong = U.unitLong(car.unit);
    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">ტრეკერის რედაქტირება</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">✕</button>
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
    U.showToast('ტრეკერი განახლდა ✓');
  }

  function openDeleteTrackerModal(id) {
    const car = getActiveVehicle();
    if (!car) return;
    const t = car.trackers.find(x => x.id === id);
    if (!t) return;
    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">ტრეკერის წაშლა</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">✕</button>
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

  function addCustomTracker() {
    const car = getActiveVehicle();
    if (!car) return;
    const nameEl = document.getElementById('newSrvName');
    const intEl = document.getElementById('newSrvInt');
    const name = nameEl.value.trim();
    const interval = parseInt(intEl.value, 10);
    if (!name || isNaN(interval) || interval <= 0) {
      U.showToast('შეავსე დასახელება და ინტერვალი');
      return;
    }
    car.trackers.push({
      id: U.makeId('t'),
      name,
      interval,
      lastOdo: car.odometer,
      note: 'პირადი ტრეკერი'
    });
    nameEl.value = '';
    intEl.value = '';
    persist();
    renderAll();
    U.showToast('ტრეკერი დაემატა ✓');
  }

  /* Calendar Deadlines Modals */
  function openDeadlineModal(id) {
    const car = getActiveVehicle();
    if (!car) return;
    const d = (car.deadlines || []).find(x => x.id === id);
    if (!d) return;
    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">📅 ვადის რედაქტირება</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">✕</button>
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
        <button type="button" class="btn btn-danger" style="flex:0 0 auto;" onclick="window.GP_APP.deleteDeadline('${U.esc(d.id)}')">🗑️</button>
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
    U.showToast('ვადა განახლდა ✓');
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
        <h3 class="modal-title">+ ახალი კალენდარული ვადა</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">✕</button>
      </div>
      <div class="field" style="margin-bottom:8px;">
        <label>დასახელება</label>
        <input type="text" id="newDlName" placeholder="მაგ: დაზღვევა / პარკინგის აბონემენტი" />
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
    U.showToast('ვადა დაემატა ✓');
  }

  /* ==================== TAB 2: FUEL & STATIONS ACTIONS ==================== */
  function setBudgetGel(val, rerenderFull) {
    state.fuelCalc.budgetGel = Math.max(0, Number(val || 0));
    persist();
    if (rerenderFull) renderFuelTab();
    else refreshStationsOnly();
  }

  function setFuelGrade(grade) {
    state.fuelCalc.grade = grade;
    persist();
    renderFuelTab();
  }

  function toggleDiscountCard() {
    state.fuelCalc.discount = state.fuelCalc.discount > 0 ? 0 : 0.15;
    persist();
    renderFuelTab();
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
    const [low, high] = eng.normKm;
    const [hwLow, hwHigh] = eng.highwayKm;
    if (l100 <= hwHigh) {
      box.textContent = '🚀 ტრასის იდეალური წვა (' + eng.short + ' ტრასა: ' + hwLow + '–' + hwHigh + ' ლ)';
      box.className = 'bench-box badge-ok';
    } else if (l100 <= low) {
      box.textContent = '✅ შერეული / ეკონომიური წვა';
      box.className = 'bench-box badge-ok';
    } else if (l100 <= high) {
      box.textContent = '🚦 ქალაქის ნორმა ' + eng.short + '-სთვის (' + low + '–' + high + ' ლ)';
      box.className = 'bench-box badge-info';
    } else {
      box.textContent = '⚠️ მომატებული წვა — შეამოწმე სვეჩები / ფილტრები / საბურავის წნევა';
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
    const tripEl = document.getElementById('tripL100');
    if (tripEl) tripEl.value = l100.toFixed(1);
    updateBenchmark(l100);
    calcTrip();
  }

  function fromL100() {
    const mpgEl = document.getElementById('convMpg');
    const lEl = document.getElementById('convL100');
    if (!mpgEl || !lEl) return;
    const l100 = parseFloat(lEl.value);
    if (!l100 || l100 <= 0) { mpgEl.value = ''; updateBenchmark(0); return; }
    const mpg = D.MPG_FACTOR / l100;
    mpgEl.value = mpg.toFixed(1);
    const tripEl = document.getElementById('tripL100');
    if (tripEl) tripEl.value = l100.toFixed(1);
    updateBenchmark(l100);
    calcTrip();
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
    U.showToast('ჩანაწერი შენახულია ✓');
  }

  function deleteFillUp(id) {
    const car = getActiveVehicle();
    if (!car) return;
    car.fuelLogs = car.fuelLogs.filter(x => x.id !== id);
    persist();
    renderAll();
    U.showToast('წაიშალა');
  }

  /* ==================== TAB 3: OBD ACTIONS ==================== */
  function selectDashIcon(key) {
    selectedDashIcon = key;
    renderDashIcons();
  }

  function quickObd(q) {
    const inp = document.getElementById('obdSearch');
    if (inp) inp.value = q;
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
      if (v >= 12.55) { box.textContent = '✅ იდეალურია (' + v.toFixed(2) + 'V) — სრულად დატენილი აკუმულატორი'; box.className = 'bench-box badge-ok'; }
      else if (v >= 12.2) { box.textContent = '⚠️ ოდნავ დამჯდარია (' + v.toFixed(2) + 'V) — მოკლე მანძილებზე დადიხარ ან დასატენია'; box.className = 'bench-box badge-warn'; }
      else { box.textContent = '🔴 სუსტია (' + v.toFixed(2) + 'V) — ზამთარში შეიძლება გიღალატოს, შეამოწმე დატვირთვაზე'; box.className = 'bench-box badge-red'; }
    } else {
      if (v >= 13.7 && v <= 14.6) { box.textContent = '✅ დინამო იდეალურად ტენის (' + v.toFixed(2) + 'V)'; box.className = 'bench-box badge-ok'; }
      else if (v < 13.7) { box.textContent = '🔴 დაბალი დატენვა (' + v.toFixed(2) + 'V) — დინამო ან რემენი/რელე შესამოწმებელია'; box.className = 'bench-box badge-red'; }
      else { box.textContent = '🔴 ზედმეტი ძაბვა (' + v.toFixed(2) + 'V) — რელე-რეგულატორი არეულია, აკუს გააფუჭებს'; box.className = 'bench-box badge-red'; }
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
    U.showToast('ჩაინიშნა ✓');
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

  /* ==================== TAB 4: LOG, SPECS EDIT & BACKUP ==================== */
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
    U.showToast('ისტორიაში ჩაიწერა ✓');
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
        <h3 class="modal-title">შპარგალკის რედაქტირება</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">✕</button>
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
    U.showToast('მონაცემები განახლდა ✓');
  }

  function exportBackup() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'garage_pro_backup_' + U.todayIso() + '.json';
    a.click();
    URL.revokeObjectURL(url);
    U.showToast('სარეზერვო ასლი ჩამოიტვირთა ✓');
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
          applyFontScale();
          persist();
          renderAll();
          U.showToast('მონაცემები წარმატებით აღდგა ✓');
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
    if (!car) {
      titleEl.textContent = 'Garage PRO';
      subEl.textContent = 'დაამატე პირველი მანქანა';
      return;
    }
    const eng = D.ENGINE_TYPES[car.engineType] || D.ENGINE_TYPES.petrol_na;
    titleEl.textContent = car.brand + ' ' + car.model;
    subEl.textContent = car.year + ' • ' + (car.engineVol ? car.engineVol + ' ' : '') + eng.short + ' • ' + car.transmission;
  }

  function renderOnboarding() {
    const el = document.getElementById('onboardingView');
    if (!el) return;
    el.innerHTML = `
      <div class="onboard-card">
        <div style="font-size:44px;margin-bottom:8px;">🚗</div>
        <h2 style="margin:0 0 6px;font-size:calc(21px * var(--fs));font-weight:900;">მოგესალმები Garage PRO-ში</h2>
        <p style="margin:0 0 14px;font-size:calc(13.5px * var(--fs));color:var(--muted);line-height:1.5;">
          აირჩიე შენი მანქანა საქართველოს ტოპ 30 მარკიდან (300 მოდელი) — აპი ავტომატურად გადაეწყობა ძრავის ტიპზე, სერვისებზე, ვადებზე და წვაზე.
        </p>

        <button type="button" class="btn btn-cyan" style="width:100%;padding:13px;" onclick="window.GP_WIZARD.openAddWizard()">
          + აირჩიე მანქანა (30 მარკა)
        </button>

        <div style="font-size:12px;color:var(--muted);font-weight:700;margin-top:16px;">ან სწრაფი დაწყება პოპულარული მოდელით:</div>
        <div class="quick-preset-grid">
          <button type="button" class="quick-preset-btn" onclick="window.GP_WIZARD.openAddWizard('Alfa Romeo', 'Tonale')">
            <div style="font-weight:800;font-size:13.5px;">🍃 Alfa Romeo Tonale</div>
            <div style="font-size:12px;color:var(--muted);margin-top:2px;">1.5T ჰიბრიდი • კმ</div>
          </button>
          <button type="button" class="quick-preset-btn" onclick="window.GP_WIZARD.openAddWizard('Volkswagen', 'Jetta')">
            <div style="font-weight:800;font-size:13.5px;">🌀 VW Jetta 1.4T</div>
            <div style="font-size:12px;color:var(--muted);margin-top:2px;">ტურბო • მილი</div>
          </button>
          <button type="button" class="quick-preset-btn" onclick="window.GP_WIZARD.openAddWizard('Ford', 'Fusion')">
            <div style="font-weight:800;font-size:13.5px;">🍃 Ford Fusion</div>
            <div style="font-size:12px;color:var(--muted);margin-top:2px;">2.0 ჰიბრიდი • მილი</div>
          </button>
          <button type="button" class="quick-preset-btn" onclick="window.GP_WIZARD.openAddWizard('Toyota', 'Prius')">
            <div style="font-weight:800;font-size:13.5px;">🍃 Toyota Prius</div>
            <div style="font-size:12px;color:var(--muted);margin-top:2px;">1.8 ჰიბრიდი • მილი</div>
          </button>
        </div>

        <label class="btn btn-ghost" style="width:100%;margin-top:4px;">
          📂 ძველი სარეზერვო ასლის აღდგენა (.json)
          <input type="file" accept=".json" style="display:none;" onchange="window.GP_APP.importBackup(event)" />
        </label>
      </div>
    `;
  }

  function renderGarageTab() {
    const car = getActiveVehicle();
    if (!car) return;
    const eng = D.ENGINE_TYPES[car.engineType] || D.ENGINE_TYPES.petrol_na;
    const uShort = U.unitShort(car.unit);
    const uLong = U.unitLong(car.unit);

    // Multi-car pill strip
    document.getElementById('carStrip').innerHTML =
      state.vehicles.map(v => {
        const ve = D.ENGINE_TYPES[v.engineType] || D.ENGINE_TYPES.petrol_na;
        return `<button type="button" class="car-pill ${v.id === car.id ? 'active' : ''}" onclick="window.GP_APP.selectVehicle('${U.esc(v.id)}')">${ve.icon} ${U.esc(v.brand)} ${U.esc(v.model)}</button>`;
      }).join('') +
      `<button type="button" class="car-pill manage" onclick="window.GP_WIZARD.openGarageManager()">⚙️ მართვა</button>`;

    // Odometer Hero
    const altVal = car.unit === 'mi' ? (car.odometer * D.MI_TO_KM) : (car.odometer / D.MI_TO_KM);
    const altLbl = car.unit === 'mi' ? 'კმ' : 'მილი';
    document.getElementById('heroOdoVal').textContent = U.fmtInt(car.odometer);
    document.getElementById('heroOdoUnit').textContent = uLong;
    document.getElementById('heroOdoAlt').textContent = U.fmtInt(altVal);
    document.getElementById('heroOdoAltUnit').textContent = altLbl;
    document.getElementById('heroEngineBadge').textContent = (car.engineVol ? car.engineVol + ' ' : '') + eng.short;
    document.getElementById('odoInput').placeholder = 'ახალი გარბენი (' + uShort + ')';

    const steps = car.unit === 'mi' ? [25, 50, 100] : [50, 100, 250];
    document.getElementById('odoBumpRow').innerHTML = steps.map(s =>
      `<button type="button" class="btn btn-ghost btn-sm" style="flex:1;" onclick="window.GP_APP.bumpOdo(${s})">+${s} ${uShort}</button>`
    ).join('');

    renderHeroVin(car);

    // GPS Trip UI
    window.GP_GPS.renderUi();

    // Calendar Deadlines
    const dlList = car.deadlines || [];
    document.getElementById('deadlineList').innerHTML = dlList.length === 0
      ? '<div class="empty-msg">ვადები ჯერ არ არის — დაამატე ტექდათვალიერება ან დაზღვევა</div>'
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
                <button type="button" class="btn btn-ghost btn-sm" title="შეცვლა" onclick="window.GP_APP.openDeadlineModal('${U.esc(d.id)}')">✏️</button>
              </div>
            </div>
          `;
        }).join('');

    // Service Trackers (with Collapsible Summary + Full Expandable List)
    const trackers = car.trackers || [];
    const srvCountEl = document.getElementById('srvCountNum');
    if (srvCountEl) srvCountEl.textContent = String(trackers.length);
    document.getElementById('srvUnitLabel').textContent = uLong;
    document.getElementById('newSrvInt').placeholder = 'ინტერვალი (' + uShort + ')';
    const evNoteEl = document.getElementById('evServiceNotice');
    if (evNoteEl) evNoteEl.style.display = eng.isEv ? 'block' : 'none';

    let cntRed = 0, cntWarn = 0, cntOk = 0, cntPlan = 0;
    let nearestSrv = null;

    document.getElementById('serviceList').innerHTML = trackers.map(t => {
      let badgeHtml = '', barPct = 0, barCol = '#10b981', metaLeft = '', metaRight = '';
      if (t.lastOdo === null || t.lastOdo === undefined) {
        cntPlan += 1;
        badgeHtml = '<span class="badge badge-info">დასაგეგმი</span>';
        barPct = 0; barCol = '#38bdf8';
        metaLeft = 'ბოლო ცვლა: არ არის აღრიცხული';
        metaRight = 'ინტერვალი: ' + U.fmtInt(t.interval) + ' ' + uShort;
      } else {
        const driven = Math.max(0, car.odometer - t.lastOdo);
        const rem = t.interval - driven;
        const altRem = car.unit === 'mi' ? (Math.abs(rem) * D.MI_TO_KM) : (Math.abs(rem) / D.MI_TO_KM);
        barPct = Math.min(100, (driven / t.interval) * 100);
        if (!nearestSrv || rem < nearestSrv.rem) {
          nearestSrv = { name: t.name, rem };
        }
        if (rem <= 0) {
          cntRed += 1;
          badgeHtml = '<span class="badge badge-red">ვადაგასული +' + U.fmtInt(Math.abs(rem)) + ' ' + uShort + '</span>';
          barCol = '#ef4444';
        } else if (rem <= t.interval * 0.2) {
          cntWarn += 1;
          badgeHtml = '<span class="badge badge-warn">დარჩა ' + U.fmtInt(rem) + ' ' + uShort + '</span>';
          barCol = '#f59e0b';
        } else {
          cntOk += 1;
          badgeHtml = '<span class="badge badge-ok">დარჩა ' + U.fmtInt(rem) + ' ' + uShort + '</span>';
          barCol = '#10b981';
        }
        metaLeft = 'გავლილი: ' + U.fmtInt(driven) + ' / ' + U.fmtInt(t.interval) + ' ' + uShort;
        metaRight = rem > 0 ? ('≈ ' + U.fmtInt(altRem) + ' ' + altLbl + ' დარჩა') : 'შესაცვლელია!';
      }
      return `
        <div class="srv-item">
          <div class="srv-head">
            <div>
              <div class="srv-name">${U.esc(t.name)}</div>
              <div class="srv-note">${U.esc(t.note)}</div>
            </div>
            ${badgeHtml}
          </div>
          <div class="pbar"><div class="pfill" style="width:${barPct.toFixed(1)}%; background:${barCol};"></div></div>
          <div class="srv-meta"><span>${metaLeft}</span><span>${metaRight}</span></div>
          <div class="srv-actions">
            <button type="button" class="btn btn-green btn-sm" onclick="window.GP_APP.openDoneModal('${U.esc(t.id)}')">✓ შევცვალე ახლა</button>
            <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_APP.openEditTrackerModal('${U.esc(t.id)}')">რედაქტირება</button>
            <button type="button" class="btn btn-danger btn-sm" onclick="window.GP_APP.openDeleteTrackerModal('${U.esc(t.id)}')">✕</button>
          </div>
        </div>
      `;
    }).join('');

    const sumEl = document.getElementById('srvCollapsedSummary');
    if (sumEl) {
      const pills = [];
      if (cntRed > 0) pills.push(`<span class="badge badge-red">🔴 ${cntRed} ვადაგასული</span>`);
      if (cntWarn > 0) pills.push(`<span class="badge badge-warn">🟡 ${cntWarn} მალე</span>`);
      if (cntOk > 0) pills.push(`<span class="badge badge-ok">🟢 ${cntOk} ნორმაში</span>`);
      if (cntPlan > 0) pills.push(`<span class="badge badge-info">📋 ${cntPlan} დასაგეგმი</span>`);
      const nextLine = nearestSrv
        ? (nearestSrv.rem <= 0
            ? `<span>უახლოესი: <strong style="color:#f87171;">${U.esc(nearestSrv.name)}</strong></span><strong style="color:#f87171;">ვადაგასული +${U.fmtInt(Math.abs(nearestSrv.rem))} ${uShort}</strong>`
            : `<span>უახლოესი: <strong style="color:#f8fafc;">${U.esc(nearestSrv.name)}</strong></span><strong style="color:var(--cyan);">დარჩა ${U.fmtInt(nearestSrv.rem)} ${uShort}</strong>`)
        : `<span>სულ ${trackers.length} სერვისი</span><span style="color:var(--cyan);">დააჭირე სანახავად</span>`;

      sumEl.innerHTML = `
        <div class="srv-summary-badges">${pills.join('')}</div>
        <div class="srv-summary-next">${nextLine}</div>
      `;
    }
    applyServicesPanelVisibility();

    // Dynamic Car Tip Strip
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

    // Top 7 Stations / EV Chargers Calculator Card
    document.getElementById('stationsCardTitle').textContent = eng.isEv
      ? '⚡ თანხით მანძილი (EV დამტენები)'
      : '⛽ თანხით მანძილი — ტოპ 7 კალონკა';
    document.getElementById('pricesMetaLine').innerHTML =
      '<span>ფასები: <strong style="color:#7dd3fc;">' + U.esc(pData.updatedAt || '—') + '</strong></span>' +
      '<span>' + U.esc(pData.source || 'ოფლაინ') + '</span>';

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
        `<button type="button" class="chip ${Number(state.fuelCalc.budgetGel) === amt ? 'active' : ''}" onclick="window.GP_APP.setBudgetGel(${amt}, true)">${amt} ₾</button>`
      ).join('') +
      (!eng.isEv
        ? `<button type="button" class="chip ${state.fuelCalc.discount > 0 ? 'active' : ''}" onclick="window.GP_APP.toggleDiscountCard()">${state.fuelCalc.discount > 0 ? '🏷️ -0.15₾ ბარათი ✓' : '🏷️ -0.15₾ ბარათი'}</button>`
        : '');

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

    // Offline Analytics Charts
    document.getElementById('consChartAvg').textContent = stats.avg
      ? ('საშუალო: ' + stats.avg.toFixed(1) + ' ' + eng.unitLabel)
      : ('ნორმა: ' + eng.normKm[0] + '–' + eng.normKm[1]);
    document.getElementById('consChartBox').innerHTML = window.GP_CHARTS.renderConsumptionSvg(stats.points, eng.unitLabel);
    document.getElementById('expenseChartBox').innerHTML = window.GP_CHARTS.renderMonthlyExpensesHtml(car);

    // MPG Converter (hide for EV)
    const mpgCard = document.getElementById('mpgConverterCard');
    if (mpgCard) {
      mpgCard.style.display = eng.isEv ? 'none' : 'block';
      document.getElementById('mpgCarBadge').textContent = eng.short;
    }

    // Trip calculator labels
    document.getElementById('tripRateLbl').textContent = 'წვა (' + eng.unitLabel + ')';
    document.getElementById('tripPriceLbl').textContent = eng.isEv ? 'ფასი (₾/კვტ)' : 'ფასი (₾/ლ)';
    const tripRateInp = document.getElementById('tripL100');
    if (tripRateInp && !tripRateInp.dataset.touched) {
      tripRateInp.value = activeCons;
    }
    calcTrip();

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
      ? ('საშ: ' + stats.avg.toFixed(1) + ' ' + eng.unitLabel)
      : '';

    const listEl = document.getElementById('fillLogList');
    if (!car.fuelLogs || car.fuelLogs.length === 0) {
      listEl.innerHTML = '<div class="empty-msg">ჩანაწერები ჯერ არ არის — ჩაწერე 2 სრული ჩასხმა რეალური წვის დასათვლელად</div>';
    } else {
      listEl.innerHTML = car.fuelLogs.map(f => {
        const ppl = f.liters > 0 ? (f.gel / f.liters).toFixed(2) : '0.00';
        const rr = stats.rates[f.id];
        const qtyUnit = eng.isEv ? 'კვტ·სთ' : 'ლ';
        const rrTxt = rr
          ? (' • <strong style="color:#34d399;">' + rr.per100.toFixed(1) + ' ' + eng.unitLabel + (car.unit === 'mi' && !eng.isEv ? ' (' + rr.mpg.toFixed(1) + ' MPG)' : '') + '</strong>')
          : '';
        return `
          <div class="list-item">
            <div>
              <div class="list-main">${U.esc(f.station)} • ${f.liters} ${qtyUnit} (${ppl} ₾)</div>
              <div class="list-sub">${U.esc(f.date)} • ${U.fmtInt(f.odo)} ${uShort}${rrTxt}</div>
            </div>
            <div class="list-right">
              <span style="color:#f87171;">${U.fmtGel(f.gel)}</span>
              <button type="button" class="btn btn-danger btn-sm" onclick="window.GP_APP.deleteFillUp('${U.esc(f.id)}')">✕</button>
            </div>
          </div>
        `;
      }).join('');
    }
  }

  function renderDashIcons() {
    const car = getActiveVehicle();
    const keys = D.getDashIconsForVehicle(car);
    if (!selectedDashIcon || !keys.includes(selectedDashIcon)) {
      selectedDashIcon = keys[0] || 'cel';
    }
    const grid = document.getElementById('dashIconGrid');
    if (!grid) return;
    document.getElementById('dashCarLabel').textContent = car ? (car.brand + ' ' + car.model) : 'უნივერსალური';

    grid.innerHTML = keys.map(k => {
      const it = D.WARN_ICONS[k];
      return `
        <button type="button" class="dash-tile ${selectedDashIcon === k ? 'selected' : ''}" onclick="window.GP_APP.selectDashIcon('${k}')">
          ${it.svg}
          <span class="d-lbl">${U.esc(it.short)}</span>
        </button>
      `;
    }).join('');

    const cur = D.WARN_ICONS[selectedDashIcon];
    const det = document.getElementById('dashIconDetail');
    if (!cur || !det) return;
    const bCls = cur.urgency === 'red' ? 'badge-red' : (cur.urgency === 'warn' ? 'badge-warn' : 'badge-ok');
    det.innerHTML = `
      <div class="dash-detail-head">
        <div class="dash-detail-icon">${cur.svg}</div>
        <div>
          <div style="font-size:calc(14px * var(--fs));font-weight:800;margin-bottom:4px;">${U.esc(cur.title)}</div>
          <span class="badge ${bCls}">${U.esc(cur.urgencyText)}</span>
        </div>
      </div>
      <div style="font-size:calc(13px * var(--fs));color:#cbd5e1;line-height:1.45;">${U.esc(cur.desc)}</div>
    `;
    det.classList.add('show');
  }

  function renderObdDb() {
    const inp = document.getElementById('obdSearch');
    const q = (inp ? inp.value : '').trim().toLowerCase();
    const list = D.OBD_DB.filter(item => {
      if (!q) return true;
      return (item.code + ' ' + item.cat + ' ' + item.title + ' ' + item.causes.join(' ') + ' ' + item.diy).toLowerCase().includes(q);
    });
    const container = document.getElementById('obdDbList');
    if (!container) return;
    if (list.length === 0) {
      container.innerHTML = '<div class="empty-msg">ეს კოდი ცნობარში ვერ მოიძებნა — ჩაინიშნე ქვემოთ „ჩემი OBD ჩანიშვნებში“</div>';
      return;
    }
    container.innerHTML = list.map(item => {
      const bCls = item.urgency === 'red' ? 'badge-red' : (item.urgency === 'warn' ? 'badge-warn' : 'badge-ok');
      const iconsHtml = (item.icons || ['cel']).map(ik => {
        const ic = D.WARN_ICONS[ik];
        return ic ? `<div class="obd-icon-chip" title="${U.esc(ic.short)}">${ic.svg}</div>` : '';
      }).join('');
      return `
        <div class="obd-card">
          <div class="obd-top">
            <div>
              <div class="obd-code">${U.esc(item.code)} <span style="font-size:11.5px;color:var(--muted);font-weight:700;">• ${U.esc(item.cat)}</span></div>
              <div class="obd-title">${U.esc(item.title)}</div>
            </div>
            <span class="badge ${bCls}">${U.esc(item.urgencyText)}</span>
          </div>
          <div class="obd-lights-bar">
            <div class="obd-icons-group">${iconsHtml}</div>
            <div class="obd-lights-txt">${item.lightsText}</div>
          </div>
          <ol class="obd-list">${item.causes.map(c => '<li>' + U.esc(c) + '</li>').join('')}</ol>
          <div class="obd-diy"><strong>შემოწმება:</strong> ${U.esc(item.diy)}</div>
        </div>
      `;
    }).join('');
  }

  function renderObdTab() {
    renderDashIcons();
    renderObdDb();
    checkBattery();

    const car = getActiveVehicle();
    if (!car) return;
    const uShort = U.unitShort(car.unit);
    const listEl = document.getElementById('myObdList');
    if (!car.obdLogs || car.obdLogs.length === 0) {
      listEl.innerHTML = '<div class="empty-msg">აქტიური OBD ჩანიშვნები არ არის — სუფთაა ✓</div>';
    } else {
      listEl.innerHTML = car.obdLogs.map(o => `
        <div class="list-item">
          <div>
            <div class="list-main" style="${o.fixed ? 'text-decoration:line-through;opacity:0.5;' : ''}">
              <span style="color:var(--cyan);">${U.esc(o.code)}</span>${o.note ? ' — ' + U.esc(o.note) : ''}
            </div>
            <div class="list-sub">${U.esc(o.date)} • ${U.fmtInt(o.odo)} ${uShort} • ${o.fixed ? 'გასწორებულია' : 'აქტიური'}</div>
          </div>
          <div class="list-right">
            <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_APP.toggleObdFixed('${U.esc(o.id)}')">${o.fixed ? '↺' : '✓'}</button>
            <button type="button" class="btn btn-danger btn-sm" onclick="window.GP_APP.deleteMyObd('${U.esc(o.id)}')">✕</button>
          </div>
        </div>
      `).join('');
    }
  }

  function renderLogTab() {
    const car = getActiveVehicle();
    if (!car) return;
    const eng = D.ENGINE_TYPES[car.engineType] || D.ENGINE_TYPES.petrol_na;
    const uShort = U.unitShort(car.unit);

    document.getElementById('logOdoLbl').textContent = 'გარბენი (' + U.unitLong(car.unit) + ')';
    document.getElementById('logOdo').placeholder = car.odometer;

    const totMaint = (car.maintLogs || []).reduce((a, b) => a + Number(b.cost || 0), 0);
    document.getElementById('totalMaintSpend').textContent = 'სულ: ' + U.fmtGel(totMaint);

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
            <span style="color:#fbbf24;">${U.fmtGel(m.cost)}</span>
            <button type="button" class="btn btn-danger btn-sm" onclick="window.GP_APP.deleteMaintLog('${U.esc(m.id)}')">✕</button>
          </div>
        </div>
      `).join('');
    }

    // Dynamic Car Specs Cheat Sheet
    document.getElementById('specsCardTitle').textContent = car.brand + ' ' + car.model + ' — შპარგალკა';
    document.getElementById('specsList').innerHTML = `
      <div class="spec-row"><span class="spec-k">წელი / ძრავი</span><span class="spec-v">${car.year} • ${U.esc(car.engineVol || '')} ${U.esc(eng.label)}</span></div>
      <div class="spec-row"><span class="spec-k">VIN კოდი</span><span class="spec-v" style="font-family:monospace;">${car.vin ? U.esc(car.vin) : 'არ არის შეყვანილი'}</span></div>
      <div class="spec-row"><span class="spec-k">გადაცემათა კოლოფი</span><span class="spec-v">${U.esc(car.transmission)}</span></div>
      <div class="spec-row"><span class="spec-k">ძრავის ზეთი</span><span class="spec-v">${U.esc(car.specs.oilSpec || '—')}</span></div>
      <div class="spec-row"><span class="spec-k">ანტიფრიზი</span><span class="spec-v">${U.esc(car.specs.coolant || '—')}</span></div>
      <div class="spec-row"><span class="spec-k">საბურავები / წნევა</span><span class="spec-v">${U.esc(car.specs.tires || '—')}</span></div>
      <div class="spec-row"><span class="spec-k">ქალაქის ნორმა</span><span class="spec-v">${eng.normKm[0]} – ${eng.normKm[1]} ${U.esc(eng.unitLabel)}</span></div>
    `;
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
    applyFontScale();
  }

  /* ==================== INIT & PWA HOOKS ==================== */
  function init() {
    applyFontScale();
    renderAll();
    fromMpg();

    if (loaded.migrated) {
      setTimeout(() => U.showToast('ძველი Jetta-ს მონაცემები უსაფრთხოდ გადავიდა ✓'), 400);
    }

    // Silently fetch fresh daily prices.json & check for app updates if online
    window.GP_PRICES.syncPrices(false);
    if (window.GP_UPDATER) {
      window.GP_UPDATER.renderVersionLabel();
      window.GP_UPDATER.check(false);
    }

    // Check ?autotrip=1 shortcut
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autotrip') === '1' && getActiveVehicle()) {
        window.GP_GPS.startTrip(!!state.activeTrip);
      }
    } catch (e) {}

    // Service Worker registration
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js').catch(() => {});
      });
    }

    // Native PWA Install prompt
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
    setFontScale,
    stepFontScale,
    openFontModal,
    toggleServicesPanel,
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
    addCustomTracker,
    openDeadlineModal,
    saveDeadline,
    deleteDeadline,
    openAddDeadlineModal,
    confirmAddDeadline,
    setBudgetGel,
    setFuelGrade,
    toggleDiscountCard,
    onConsInputChange,
    fromMpg,
    fromL100,
    calcTrip,
    addFillUp,
    deleteFillUp,
    selectDashIcon,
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
    importBackup
  };
})();
