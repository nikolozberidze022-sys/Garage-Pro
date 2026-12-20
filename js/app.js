/* ==========================================================================
   Garage PRO — v1 Studio Application Controller
   3+1 Cockpit Nav • Studio Health Ring • 2x2 Status Grid • Quick Tools Sheet
   5-Step Interactive Spotlight • Local Reminders • Editable Logs • Formal KA/EN
   Zero system emojis • Zero Export/Import Backup UI • Zero slang
   ========================================================================== */

window.GP_APP = (function () {
  const U = window.GP_UTILS;
  const D = window.GP_DATA;
  const IC = window.GP_ICONS;

  const SPOTLIGHT_SEEN_KEY = 'garage_pro_v2_spotlight_seen';
  const REMINDER_DISMISS_KEY = 'garage_pro_reminder_dismiss_day';

  let loaded = window.GP_STORAGE.loadState();
  let state = loaded.state;
  let activeTab = 'garage';
  let fuelSubTab = 'prices';
  let diagSubTab = 'obd';
  let selectedDashIcon = null;
  let openObdCode = null;
  let openGuideId = null;
  let odoDrawerOpen = false;
  let lastAutoUpdateCheck = 0;
  let deferredPrompt = null;
  let editingHeroVin = false;
  let pendingVinDecoded = null;
  let selectedHudZone = null;
  let selectedHudTrackerId = null;
  let highlightedStudioZone = null;
  let pickerZone = 'all';
  let pickerSelectedPart = null;
  let pickerCustomOpen = false;
  let fillLitersManual = false;
  let onboardSlideIdx = 0;
  let spotlightStepIdx = -1;

  const THEMES = {
    carbon:  { label: 'Carbon Obsidian', dot: '#10e589', meta: '#0b0e13', isLight: false },
    emerald: { label: 'Racing Emerald',  dot: '#c9a96e', meta: '#0a0e0d', isLight: false },
    swiss:   { label: 'Nordic Cobalt',   dot: '#4c8df6', meta: '#070b14', isLight: false },
    light:   { label: 'Ceramic Studio',  dot: '#f4f5f2', meta: '#f4f5f2', isLight: true }
  };

  function isEn() {
    return !!(window.GP_I18N && window.GP_I18N.isEn());
  }

  function persist() {
    window.GP_STORAGE.saveState(state);
    syncLocalReminders(false);
  }

  function getActiveVehicle() {
    if (!state.vehicles || state.vehicles.length === 0) return null;
    return state.vehicles.find(v => v.id === state.activeVehicleId) || state.vehicles[0];
  }

  /* ==================== THEME & FONT ENGINE ==================== */
  function applyTheme() {
    const t = THEMES[state.theme] ? state.theme : 'carbon';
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

    const mSegD = document.getElementById('modalModeDark');
    const mSegL = document.getElementById('modalModeLight');
    if (mSegD) mSegD.classList.toggle('active', !isLight);
    if (mSegL) mSegL.classList.toggle('active', isLight);

    const modGrid = document.getElementById('modalThemeGrid');
    if (modGrid) {
      modGrid.innerHTML = Object.entries(THEMES).map(([k, info]) => `
        <button type="button" class="theme-chip ${k === t ? 'active' : ''}" onclick="window.GP_APP.setTheme('${k}')">
          <span class="theme-dot" style="background:${info.dot};"></span>
          <span>${U.esc(info.label)}</span>
        </button>
      `).join('');
    }
  }

  function setTheme(themeKey) {
    if (!THEMES[themeKey]) return;
    if (!THEMES[themeKey].isLight) state.lastDarkTheme = themeKey;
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
        ? state.lastDarkTheme : 'carbon';
      setTheme(darkTarget);
    }
  }

  function toggleLightDark() {
    setAppearanceMode(state.theme === 'light' ? 'dark' : 'light');
  }

  function clampFontScale(val) {
    const num = Number(val);
    if (isNaN(num)) return 1.05;
    return Math.min(1.45, Math.max(0.9, Math.round(num * 20) / 20));
  }

  function applyFontScale() {
    const fs = clampFontScale(state.fontScale);
    state.fontScale = fs;
    document.documentElement.style.setProperty('--fs', String(fs));
    const pct = Math.round(fs * 100);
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
    if (!silent) U.showToast((isEn() ? 'Font size: ' : 'შრიფტის ზომა: ') + Math.round(state.fontScale * 100) + '%');
  }

  function stepFontScale(delta) {
    setFontScale(Number(state.fontScale || 1.05) + delta);
  }

  /* ==================== LOCAL MAINTENANCE & DEADLINE REMINDERS ==================== */
  function findEngineOilTracker(v) {
    if (!v || !Array.isArray(v.trackers)) return null;
    return v.trackers.find(t => {
      const nm = String((t && t.name) || '');
      return /ზეთ|oil/i.test(nm) && !/კარობ|კოლოფ|რედუქტორ|ხიდ|დიფერ|ჰიდრავ|gear|trans|diff|power steering/i.test(nm);
    }) || null;
  }

  function buildReminderSnapshot() {
    return {
      enabled: state.remindersEnabled !== false,
      lang: state.lang === 'en' ? 'en' : 'ka',
      vehicles: (state.vehicles || []).map(v => {
        const isMi = v.unit === 'mi';
        const odo = Math.round(Number(v.odometer || 0));
        const oilTr = findEngineOilTracker(v);
        let oilRemKm = null;
        let oilRemDisp = null;
        let oilDueOdo = '0';
        if (oilTr && oilTr.lastOdo !== null && oilTr.lastOdo !== undefined && Number(oilTr.interval) > 0) {
          const remNative = Number(oilTr.interval) - Math.max(0, odo - Number(oilTr.lastOdo));
          oilRemDisp = Math.round(remNative);
          oilRemKm = Math.round(isMi ? (remNative * D.MI_TO_KM) : remNative);
          oilDueOdo = String(Math.round(Number(oilTr.lastOdo) + Number(oilTr.interval)));
        }
        return {
          id: v.id,
          name: (v.brand + ' ' + v.model).trim(),
          unit: v.unit || 'km',
          odometer: odo,
          oilRemKm,
          oilRemDisp,
          oilDueOdo,
          trackers: (v.trackers || []).map(t => ({
            id: t.id, name: t.name, interval: t.interval, lastOdo: t.lastOdo
          })),
          deadlines: (v.deadlines || []).filter(d => d && d.date).map(d => ({
            id: d.id,
            name: d.name,
            title: d.name,
            date: d.date,
            daysLeft: U.daysUntil(d.date)
          }))
        };
      })
    };
  }

  function syncLocalReminders(forceEval) {
    const snap = buildReminderSnapshot();
    try {
      if (window.GarageProNative && typeof window.GarageProNative.syncReminderSnapshot === 'function') {
        window.GarageProNative.syncReminderSnapshot(JSON.stringify(snap));
      }
    } catch (e) {}
    if (forceEval) renderReminderBanner();
  }

  function localizeDeadlineName(name, en) {
    const raw = String(name || '').trim();
    if (!en) return raw;
    if (raw === 'ტექინსპექტირება') return 'Technical Inspection';
    if (raw === 'ავტოდაზღვევა') return 'Auto Insurance';
    if (raw === 'დაზღვევა') return 'Insurance';
    return raw;
  }

  function findUrgentWebAlerts(car) {
    if (!car || state.remindersEnabled === false) return [];
    const en = isEn();
    const alerts = [];
    const uShort = U.unitShort(car.unit);

    // Oil tracker check (<= 500 km / ~310 mi)
    const oilT = findEngineOilTracker(car);
    if (oilT && oilT.lastOdo !== null && oilT.lastOdo !== undefined) {
      const rem = oilT.interval - Math.max(0, car.odometer - oilT.lastOdo);
      const remKm = car.unit === 'mi' ? (rem * D.MI_TO_KM) : rem;
      if (remKm <= 500) {
        alerts.push({
          kind: 'oil',
          urgent: remKm <= 100,
          text: rem <= 0
            ? (en ? ('Engine oil overdue by ' + U.fmtInt(Math.abs(rem)) + ' ' + uShort) : ('ძრავის ზეთის შეცვლას გადაცილდა ' + U.fmtInt(Math.abs(rem)) + ' ' + uShort))
            : (en ? ('Engine oil due in ' + U.fmtInt(rem) + ' ' + uShort) : ('ძრავის ზეთის შეცვლამდე დარჩა ' + U.fmtInt(rem) + ' ' + uShort))
        });
      }
    }

    // Deadlines check (<= 7 days)
    (car.deadlines || []).forEach(d => {
      if (!d || !d.date) return;
      const days = U.daysUntil(d.date);
      if (days !== null && days <= 7) {
        const dlTitle = localizeDeadlineName(d.name, en);
        alerts.push({
          kind: 'deadline',
          urgent: days <= 1,
          text: days < 0
            ? (dlTitle + (en ? ' expired' : ' — ვადაგასულია'))
            : (days === 0
              ? (dlTitle + (en ? ' expires today' : ' — იწურება დღეს'))
              : (dlTitle + (en ? (' in ' + days + (days === 1 ? ' day' : ' days')) : (' — დარჩა ' + days + ' დღე'))))
        });
      }
    });
    return alerts;
  }

  function handleReminderBannerClick(kind) {
    if (kind === 'deadline') openDeadlinesModal();
    else openServiceMapModal('hood');
  }

  function renderReminderBanner() {
    const el = document.getElementById('reminderAlertBanner');
    if (!el) return;
    const car = getActiveVehicle();
    if (!car || state.remindersEnabled === false) {
      el.style.display = 'none';
      return;
    }
    try {
      if (localStorage.getItem(REMINDER_DISMISS_KEY) === U.todayIso()) {
        el.style.display = 'none';
        return;
      }
    } catch (e) {}

    const alerts = findUrgentWebAlerts(car);
    if (alerts.length === 0) {
      el.style.display = 'none';
      return;
    }
    const top = alerts[0];
    el.style.display = 'block';
    el.innerHTML = `
      <div class="reminder-alert-banner ${top.urgent ? 'urgent' : ''}" role="button" tabindex="0" onclick="window.GP_APP.handleReminderBannerClick('${U.esc(top.kind || 'oil')}')">
        <div class="row" style="gap:8px;min-width:0;flex:1;">
          <span style="color:${top.urgent ? 'var(--red-text)' : 'var(--amber-text)'};">${IC.bell(16)}</span>
          <div style="font-size:12px;font-weight:700;line-height:1.35;">${U.esc(top.text)}${alerts.length > 1 ? (' (+' + (alerts.length - 1) + ')') : ''}</div>
        </div>
        <button type="button" class="btn btn-ghost btn-sm" style="padding:4px 6px;flex-shrink:0;" onclick="event.stopPropagation(); window.GP_APP.dismissReminderBanner()" aria-label="${isEn() ? 'Dismiss' : 'დახურვა'}">${IC.x(13)}</button>
      </div>
    `;
  }

  function dismissReminderBanner() {
    try { localStorage.setItem(REMINDER_DISMISS_KEY, U.todayIso()); } catch (e) {}
    const el = document.getElementById('reminderAlertBanner');
    if (el) el.style.display = 'none';
  }

  function toggleRemindersEnabled() {
    state.remindersEnabled = state.remindersEnabled === false;
    if (state.remindersEnabled) {
      try {
        if (window.GarageProNative && typeof window.GarageProNative.areNotificationsEnabled === 'function' &&
            !window.GarageProNative.areNotificationsEnabled() &&
            typeof window.GarageProNative.requestNotificationPermission === 'function') {
          window.GarageProNative.requestNotificationPermission();
        }
      } catch (e) {}
    }
    persist();
    renderReminderBanner();
    openSettingsModal();
    U.showToast(state.remindersEnabled
      ? (isEn() ? 'Reminders enabled' : 'შეხსენებები ჩართულია')
      : (isEn() ? 'Reminders paused' : 'შეხსენებები გამორთულია'));
  }

  function setDefaultNavigator(navId) {
    if (!['yandex', 'gmaps', 'waze'].includes(navId)) return;
    state.defaultNavigator = navId;
    persist();
    if (window.GP_RADAR && activeTab === 'radar') window.GP_RADAR.renderUi();
    openSettingsModal();
    const lbl = navId === 'yandex' ? 'Yandex Maps' : (navId === 'waze' ? 'Waze' : 'Google Maps');
    U.showToast((isEn() ? 'Default navigator: ' : 'ძირითადი ნავიგატორი: ') + lbl);
  }

  function setRadarDistance(distM) {
    const d = Number(distM);
    if (![300, 500, 800].includes(d)) return;
    state.radar = state.radar || { audioEnabled: true, alertDistanceM: 500 };
    state.radar.alertDistanceM = d;
    persist();
    openSettingsModal();
    U.showToast((isEn() ? 'Radar alert distance: ' : 'რადარის გაფრთხილება: ') + d + (isEn() ? ' m' : ' მ'));
  }

  function toggleRadarAudioSetting(reopenSettings) {
    state.radar = state.radar || { audioEnabled: true, alertDistanceM: 500 };
    state.radar.audioEnabled = state.radar.audioEnabled === false;
    persist();
    renderGarageTab();
    if (window.GP_RADAR && activeTab === 'radar') window.GP_RADAR.renderUi();
    if (reopenSettings) openSettingsModal();
    U.showToast(state.radar.audioEnabled
      ? (isEn() ? 'Radar audio alerts enabled' : 'რადარის ხმოვანი სიგნალი ჩართულია')
      : (isEn() ? 'Radar audio muted' : 'რადარის ხმა გამორთულია'));
  }

  /* ==================== SETTINGS MODAL (TOP-RIGHT GEAR ICON) ==================== */
  function openSettingsModal() {
    const en = isEn();
    const pct = Math.round(clampFontScale(state.fontScale) * 100);
    const isLight = state.theme === 'light';
    const playStore = window.GP_UPDATER && window.GP_UPDATER.isPlayStoreBuild();
    const isNative = !!(window.GarageProNative && typeof window.GarageProNative.isAvailable === 'function' && window.GarageProNative.isAvailable());
    const cfg = window.GP_PRICES_CONFIG || {};
    const verStr = 'v' + (cfg.appVersionName || '1.0.29');
    const defNav = ['yandex', 'gmaps', 'waze'].includes(state.defaultNavigator) ? state.defaultNavigator : 'gmaps';
    const rPrefs = state.radar || { audioEnabled: true, alertDistanceM: 500 };

    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.settings(17)} ${en ? 'Settings' : 'პარამეტრები'}</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>

      <div style="font-size:11.5px;color:var(--muted);font-weight:700;margin-bottom:6px;">${en ? 'Language / ენა' : 'ენა / Language'}</div>
      <div class="seg-bar" style="margin-bottom:12px;">
        <button type="button" class="seg-btn ${!en ? 'active' : ''}" onclick="window.GP_I18N.setLang('ka'); window.GP_APP.openSettingsModal();">ქართული (KA)</button>
        <button type="button" class="seg-btn ${en ? 'active' : ''}" onclick="window.GP_I18N.setLang('en'); window.GP_APP.openSettingsModal();">English (EN)</button>
      </div>

      <div style="font-size:11.5px;color:var(--muted);font-weight:700;margin-bottom:6px;">${en ? 'Default Navigator (Yandex / Google / Waze)' : 'ძირითადი ნავიგატორი (Yandex / Google / Waze)'}</div>
      <div class="nav3-grid" style="margin-bottom:12px;">
        <button type="button" class="nav3-btn ${defNav === 'yandex' ? 'is-default' : ''}" onclick="window.GP_APP.setDefaultNavigator('yandex')"><span class="nav3-dot" style="background:#fc3f1d;"></span><span>Yandex</span>${defNav === 'yandex' ? '<span class="nav3-star">★</span>' : ''}</button>
        <button type="button" class="nav3-btn ${defNav === 'gmaps' ? 'is-default' : ''}" onclick="window.GP_APP.setDefaultNavigator('gmaps')"><span class="nav3-dot" style="background:#34a853;"></span><span>Google</span>${defNav === 'gmaps' ? '<span class="nav3-star">★</span>' : ''}</button>
        <button type="button" class="nav3-btn ${defNav === 'waze' ? 'is-default' : ''}" onclick="window.GP_APP.setDefaultNavigator('waze')"><span class="nav3-dot" style="background:#33ccff;"></span><span>Waze</span>${defNav === 'waze' ? '<span class="nav3-star">★</span>' : ''}</button>
      </div>

      <div style="font-size:11.5px;color:var(--muted);font-weight:700;margin-bottom:6px;">${en ? 'Appearance Mode' : 'რეჟიმი'}</div>
      <div class="seg-bar" style="margin-bottom:10px;">
        <button type="button" class="seg-btn ${!isLight ? 'active' : ''}" id="modalModeDark" onclick="window.GP_APP.setAppearanceMode('dark')">${en ? 'Dark' : 'მუქი რეჟიმი'}</button>
        <button type="button" class="seg-btn ${isLight ? 'active' : ''}" id="modalModeLight" onclick="window.GP_APP.setAppearanceMode('light')">${en ? 'Light' : 'თეთრი რეჟიმი'}</button>
      </div>

      <div style="font-size:11.5px;color:var(--muted);font-weight:700;margin-bottom:6px;">${en ? 'Showroom Theme' : 'ფერთა პალიტრა'}</div>
      <div class="theme-grid" id="modalThemeGrid"></div>

      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
        <span style="font-size:11.5px;color:var(--muted);font-weight:700;">${en ? 'Font Scale' : 'შრიფტის ზომა'}</span>
        <span id="fsModalPct" style="color:var(--accent-text);font-weight:800;font-size:12px;">${pct}%</span>
      </div>
      <div class="fs-slider-row" style="margin-top:4px;">
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_APP.stepFontScale(-0.1)">A-</button>
        <input type="range" class="fs-range" id="fsModalSlider" min="90" max="145" step="5" value="${pct}" oninput="window.GP_APP.setFontScale(this.value / 100, true)" />
        <button type="button" class="btn btn-cyan btn-sm" onclick="window.GP_APP.stepFontScale(0.1)">A+</button>
      </div>

      <div style="border-top:1px solid var(--hairline);margin:12px 0;padding-top:12px;">
        <div class="toggle-row" style="margin-bottom:8px;">
          <div style="min-width:0;">
            <div style="font-size:13px;font-weight:700;">${en ? 'Safety Camera Audio Alerts' : 'რადარის ხმოვანი გაფრთხილება'}</div>
            <div style="font-size:11px;color:var(--muted);">${en ? 'Alert distance before camera' : 'გაფრთხილების დისტანცია კამერამდე'}</div>
          </div>
          <button type="button" class="toggle-switch ${rPrefs.audioEnabled !== false ? 'on' : ''}" onclick="window.GP_APP.toggleRadarAudioSetting(true)" aria-label="Radar Audio"></button>
        </div>
        <div class="row" style="gap:6px;margin-bottom:10px;">
          ${[300, 500, 800].map(d => `<button type="button" class="btn ${Number(rPrefs.alertDistanceM || 500) === d ? 'btn-cyan' : 'btn-ghost'} btn-sm" style="flex:1;" onclick="window.GP_APP.setRadarDistance(${d})">${d} ${en ? 'm' : 'მ'}</button>`).join('')}
        </div>

        <div class="toggle-row" style="margin-bottom:8px;">
          <div style="min-width:0;">
            <div style="font-size:13px;font-weight:700;">${en ? 'Maintenance & Deadline Reminders' : 'სერვისისა და ვადების შეხსენებები'}</div>
            <div style="font-size:11px;color:var(--muted);">${en ? 'Oil (500/100 km) & deadlines (7/1 days)' : 'ზეთი (500/100 კმ) და ვადები (7/1 დღე)'}</div>
          </div>
          <button type="button" class="toggle-switch ${state.remindersEnabled !== false ? 'on' : ''}" onclick="window.GP_APP.toggleRemindersEnabled()" aria-label="Reminders"></button>
        </div>

        ${isNative ? `
          <button type="button" class="settings-link-row" style="margin-bottom:7px;" onclick="window.GP_GPS.openAutoGpsModal()">
            <span class="row" style="gap:8px;">${IC.bluetooth(15)} <span>${en ? 'Auto-GPS & Battery Optimization' : 'ავტომატური GPS და ბატარეის პარამეტრები'}</span></span>
            <span style="color:var(--muted);">›</span>
          </button>
        ` : ''}

        <button type="button" class="settings-link-row" style="margin-bottom:7px;" onclick="window.GP_UTILS.closeModal(); window.GP_APP.startSpotlightTutorial(0);">
          <span class="row" style="gap:8px;">${IC.helpCircle(15)} <span>${en ? 'App Interactive Guide' : 'აპლიკაციის გზამკვლევი'}</span></span>
          <span style="color:var(--accent-text);font-size:11.5px;font-weight:700;">5 ${en ? 'steps' : 'ნაბიჯი'}</span>
        </button>

        ${!playStore ? `
          <div id="updateNotifStatusRow"></div>
          <button type="button" id="checkUpdateBtn" class="settings-link-row" style="margin-bottom:7px;" onclick="window.GP_UPDATER.check(true)">
            <span class="row" style="gap:8px;">${IC.refresh(15)} <span>${en ? 'Check for Updates' : 'განახლების შემოწმება'}</span></span>
            <span style="color:var(--muted);font-size:11.5px;">${U.esc(verStr)}</span>
          </button>
        ` : ''}

        <button type="button" class="settings-link-row" onclick="window.GP_APP.openPrivacyPolicy()">
          <span class="row" style="gap:8px;">${IC.shield(15)} <span>${en ? 'Privacy Policy' : 'კონფიდენციალურობის პოლიტიკა'}</span></span>
          <span style="color:var(--muted);font-size:12px;">↗</span>
        </button>
      </div>

      <p class="trademark-disclaimer" style="margin:6px 0 0;">
        ${en
          ? 'All vehicle brand names, model names, and trademarks belong to their respective owners and are used solely for factual identification and informational purposes without affiliation.'
          : 'ყველა ავტომობილის მარკის, მოდელისა და ქსელის სახელწოდება და სავაჭრო ნიშანი ეკუთვნის მათ შესაბამის მფლობელებს და გამოიყენება მხოლოდ იდენტიფიკაციისა და საინფორმაციო მიზნებისთვის.'}
      </p>
      <p class="trademark-disclaimer" style="margin:5px 0 0;opacity:0.85;">
        ${en
          ? 'Stations & safety cameras: © OpenStreetMap contributors (ODbL). Diagnostics and prices are informational only.'
          : 'სადგურებისა და უსაფრთხოების კამერების ბაზა: © OpenStreetMap contributors (ODbL). დიაგნოსტიკა და ფასები საინფორმაციო ხასიათისაა.'}
      </p>
    `);
    applyTheme();
    applyFontScale();
    if (window.GP_UPDATER && typeof window.GP_UPDATER.renderNotifStatus === 'function') {
      window.GP_UPDATER.renderNotifStatus();
    }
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
    selectedHudZone = null;
    selectedHudTrackerId = null;
    highlightedStudioZone = null;
    persist();
    renderAll();
    U.showToast(car.brand + ' ' + car.model);
  }

  function stepVehicle(delta) {
    if (!state.vehicles || state.vehicles.length < 2) return;
    const idx = state.vehicles.findIndex(v => v.id === state.activeVehicleId);
    const cur = idx >= 0 ? idx : 0;
    const next = (cur + delta + state.vehicles.length) % state.vehicles.length;
    selectVehicle(state.vehicles[next].id);
  }

  function switchTab(tabId) {
    const prevTab = activeTab;
    const valid = ['garage', 'radar', 'fuel', 'trips'].includes(tabId) ? tabId : 'garage';
    activeTab = valid;
    if (prevTab === 'radar' && valid !== 'radar' && window.GP_RADAR && typeof window.GP_RADAR.onTabLeave === 'function') {
      window.GP_RADAR.onTabLeave();
    }
    document.querySelectorAll('.tab-view').forEach(s => s.classList.remove('active'));
    const target = document.getElementById('tab-' + valid);
    if (target) target.classList.add('active');
    document.querySelectorAll('.nav-btn').forEach(b => {
      b.classList.toggle('active', b.getAttribute('data-tab') === valid);
    });
    const radarFab = document.getElementById('navTabRadar');
    const radarLbl = document.getElementById('navTabRadarLbl');
    if (radarFab) radarFab.classList.toggle('active', valid === 'radar');
    if (radarLbl) radarLbl.classList.toggle('active', valid === 'radar');
    if (valid === 'radar' && window.GP_RADAR) window.GP_RADAR.renderUi();
    if (valid === 'fuel') renderFuelTab();
    if (valid === 'trips' && window.GP_GPS) window.GP_GPS.renderUi();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function setFuelSubTab(sub) {
    fuelSubTab = sub === 'refuels' ? 'refuels' : 'prices';
    const vP = document.getElementById('fuelSubView-prices');
    const vR = document.getElementById('fuelSubView-refuels');
    const bP = document.getElementById('fuelSubBtn-prices');
    const bR = document.getElementById('fuelSubBtn-refuels');
    if (vP) vP.style.display = fuelSubTab === 'prices' ? 'block' : 'none';
    if (vR) vR.style.display = fuelSubTab === 'refuels' ? 'block' : 'none';
    if (bP) bP.classList.toggle('active', fuelSubTab === 'prices');
    if (bR) bR.classList.toggle('active', fuelSubTab === 'refuels');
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

  function saveOdometer() {
    const car = getActiveVehicle();
    if (!car) return;
    const inp = document.getElementById('odoInput');
    const val = parseInt(inp.value, 10);
    if (isNaN(val) || val < 0) { U.showToast(isEn() ? 'Enter a valid odometer value' : 'მიუთითეთ სწორი გარბენი'); return; }
    car.odometer = val;
    car.odometerExact = val;
    inp.value = '';
    odoDrawerOpen = false;
    persist();
    renderAll();
    U.showToast(isEn() ? 'Odometer updated' : 'გარბენი განახლდა');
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

  /* ==================== TAB 1: STUDIO HEALTH RING & 2x2 GRID ==================== */
  const HUD_ZONES = [
    { key: 'hood',   label: 'ძრავი',   labelEn: 'Engine', cx: 228, cy: 85, sCx: 100, sCy: 66, rx: /ძრავ|ზეთი და|ღვედ|ცეპ|სვეჩ|ბაბინ|ანტიფრიზ|პომპ|თერმოსტატ|რედუქტორ|ბატარე|ტურბო|დროსელ|ფარსუნკ|აკუმულატორ|პადუშკ|ინვერტორ|ვარვარ|dpf|egr|adblue|pcv|soh|დამტენ|oil|spark|belt|coolant/i },
    { key: 'brakes', label: 'მუხრუჭი', labelEn: 'Brakes', cx: 212, cy: 44, sCx: 78, sCy: 84, rx: /ხუნდ|კალოდკ|სამუხრუჭ|სუპორტ|დისკ|აპორნ|რუჩნიკ|brake/i },
    { key: 'cabin',  label: 'ფილტრი / კოლოფი', labelEn: 'Filters & Gearbox', cx: 140, cy: 85, sCx: 100, sCy: 104, rx: /ფილტრ|სალონ|ჰაერ|კარობკ|კოლოფ|გადაბმულ|სცეპლენ|კონდიციონ|ფრეონ|დვორნიკ|საწმენდ|ჰიდრავლიკ|ფარებ|atf|cvt|dct|dsg|გაზის|filter|trans/i },
    { key: 'rear',   label: 'სავალი / საბურავი', labelEn: 'Chassis & Tires', cx: 90, cy: 126, sCx: 122, sCy: 126, rx: /საბურავ|როტაც|ბალანს|რაზვალ|გათანაბრ|ხიდ|დიფერენციალ|ამორტიზ|სტაბილიზ|სტოიკ|ლინკ|ვტულკ|შარავო|საილენტ|ბერკეტ|რიჩაგ|რულავო|ნაკანეჩ|ტიაგა|სტუპიც|პადშიპ|ყუმბარ|შრუს|პილნიკ|ზამბარ|სავალ|tire|wheel|susp/i }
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
    const en = isEn();
    if (level === 'danger') return { stroke: 'var(--red-text)', fill: 'var(--red)', bg: 'var(--red-tint)', fg: 'var(--red-text)', badge: en ? 'Overdue' : 'ვადაგასული', pulse: true };
    if (level === 'warn') return { stroke: 'var(--amber-text)', fill: 'var(--amber)', bg: 'var(--amber-tint)', fg: 'var(--amber-text)', badge: en ? 'Due Soon' : 'მალე შესაცვლელი', pulse: true };
    if (level === 'ok') return { stroke: 'var(--green-text)', fill: 'var(--green)', bg: 'var(--green-tint)', fg: 'var(--green-text)', badge: en ? 'Optimal' : 'ნორმაშია', pulse: false };
    return { stroke: 'var(--accent-text)', fill: 'var(--accent)', bg: 'var(--accent-tint)', fg: 'var(--accent-text)', badge: en ? 'Unscheduled' : 'დასაგეგმი', pulse: false };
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

    return HUD_ZONES.map(z => {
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
  }

  function computeVehicleHealthScore(car, zones) {
    let score = 100;
    zones.forEach(z => {
      z.items.forEach(it => {
        if (it.health.level === 'danger') score -= 18;
        else if (it.health.level === 'warn') score -= 8;
      });
    });
    (car.deadlines || []).forEach(d => {
      if (!d || !d.date) return;
      const days = U.daysUntil(d.date);
      if (days !== null) {
        if (days < 0) score -= 16;
        else if (days <= 7) score -= 7;
      }
    });
    return Math.max(20, Math.min(100, Math.round(score)));
  }

  function resolveCarBodyType(car) {
    if (!car) return 'sedan';
    if (car.bodyType && D.BODY_TYPES && D.BODY_TYPES.some(b => b.id === car.bodyType)) {
      return car.bodyType;
    }
    if (D && typeof D.detectBodyType === 'function') {
      return D.detectBodyType(car.brand, car.model, car.engineType);
    }
    return 'sedan';
  }

  function renderStudioCarBodySvg(bodyType) {
    const mirror = '<path d="M 69 78 L 62 75 L 63 80 L 69 81 Z" fill="var(--bg-card)" stroke-opacity="0.55"/><path d="M 131 78 L 138 75 L 137 80 L 131 81 Z" fill="var(--bg-card)" stroke-opacity="0.55"/>';
    switch (bodyType) {
      case 'suv':
        return (
          '<g stroke="var(--accent)" stroke-opacity="0.62" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' +
            '<path d="M 70 46 C 74 39, 86 37, 100 37 C 114 37, 126 39, 130 46 L 134 66 L 135 144 C 134 155, 130 161, 122 162 L 78 162 C 70 161, 66 155, 65 144 L 66 66 Z" fill="var(--bg-card)" fill-opacity="0.95"/>' +
            '<path d="M 76 74 C 84 68, 116 68, 124 74 L 122 86 C 112 83, 88 83, 78 86 Z" fill="var(--accent)" fill-opacity="0.11" stroke-opacity="0.4"/>' +
            '<path d="M 78 148 L 122 148 L 120 156 C 110 157, 90 157, 80 156 Z" fill="var(--accent)" fill-opacity="0.09" stroke-opacity="0.35"/>' +
            '<rect x="78" y="88" width="44" height="57" rx="5" fill="none" stroke-opacity="0.24"/>' +
            '<line x1="82" y1="90" x2="82" y2="144" stroke-opacity="0.45" stroke-width="1.3"/>' +
            '<line x1="118" y1="90" x2="118" y2="144" stroke-opacity="0.45" stroke-width="1.3"/>' +
            '<path d="M 80 46 L 82 65 M 120 46 L 118 65" stroke-opacity="0.26"/>' +
            '<path d="M 74 42 L 84 40 M 126 42 L 116 40" stroke="var(--accent-text)" stroke-width="2" stroke-opacity="0.88"/>' +
            '<path d="M 74 160 L 84 160 M 116 160 L 126 160" stroke="var(--red-text)" stroke-width="1.8" stroke-opacity="0.72"/>' +
            mirror +
          '</g>'
        );
      case 'crossover':
        return (
          '<g stroke="var(--accent)" stroke-opacity="0.62" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' +
            '<path d="M 72 52 C 77 41, 88 38, 100 38 C 112 38, 123 41, 128 52 L 133 78 C 134 102, 134 128, 130 146 L 124 157 C 117 161, 83 161, 76 157 L 70 146 C 66 128, 66 102, 67 78 Z" fill="var(--bg-card)" fill-opacity="0.95"/>' +
            '<path d="M 78 76 C 85 69, 115 69, 122 76 L 119 89 C 110 86, 90 86, 81 89 Z" fill="var(--accent)" fill-opacity="0.11" stroke-opacity="0.4"/>' +
            '<path d="M 81 139 C 89 144, 111 144, 119 139 L 116 149 C 108 152, 92 152, 84 149 Z" fill="var(--accent)" fill-opacity="0.09" stroke-opacity="0.34"/>' +
            '<rect x="81" y="92" width="38" height="44" rx="8" fill="none" stroke-opacity="0.24"/>' +
            '<path d="M 84 50 L 86 67 M 116 50 L 114 67" stroke-opacity="0.25"/>' +
            '<path d="M 77 45 L 87 42 M 123 45 L 113 42" stroke="var(--accent-text)" stroke-width="2" stroke-opacity="0.88"/>' +
            '<path d="M 79 156 L 89 158 M 121 156 L 111 158" stroke="var(--red-text)" stroke-width="1.8" stroke-opacity="0.7"/>' +
            mirror +
          '</g>'
        );
      case 'hatchback':
        return (
          '<g stroke="var(--accent)" stroke-opacity="0.62" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' +
            '<path d="M 74 56 C 79 45, 89 43, 100 43 C 111 43, 121 45, 126 56 L 130 82 C 131 106, 130 130, 126 146 C 122 153, 112 155, 100 155 C 88 155, 78 153, 74 146 C 70 130, 69 106, 70 82 Z" fill="var(--bg-card)" fill-opacity="0.95"/>' +
            '<path d="M 79 77 C 86 70, 114 70, 121 77 L 118 90 C 110 87, 90 87, 82 90 Z" fill="var(--accent)" fill-opacity="0.11" stroke-opacity="0.4"/>' +
            '<path d="M 81 135 C 88 140, 112 140, 119 135 L 116 146 C 108 148, 92 148, 84 146 Z" fill="var(--accent)" fill-opacity="0.09" stroke-opacity="0.34"/>' +
            '<rect x="82" y="92" width="36" height="40" rx="8" fill="none" stroke-opacity="0.24"/>' +
            '<path d="M 79 50 L 88 47 M 121 50 L 112 47" stroke="var(--accent-text)" stroke-width="2" stroke-opacity="0.88"/>' +
            '<path d="M 80 152 L 90 153 M 120 152 L 110 153" stroke="var(--red-text)" stroke-width="1.8" stroke-opacity="0.7"/>' +
            mirror +
          '</g>'
        );
      case 'coupe':
        return (
          '<g stroke="var(--accent)" stroke-opacity="0.64" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' +
            '<path d="M 73 56 C 78 42, 88 37, 100 37 C 112 37, 122 42, 127 56 L 128 84 C 132 106, 134 128, 129 147 L 122 158 C 115 162, 85 162, 78 158 L 71 147 C 66 128, 68 106, 72 84 Z" fill="var(--bg-card)" fill-opacity="0.95"/>' +
            '<path d="M 81 84 C 87 75, 113 75, 119 84 L 115 97 C 108 94, 92 94, 85 97 Z" fill="var(--accent)" fill-opacity="0.12" stroke-opacity="0.42"/>' +
            '<path d="M 85 122 C 91 124, 109 124, 115 122 L 111 144 C 106 147, 94 147, 89 144 Z" fill="var(--accent)" fill-opacity="0.10" stroke-opacity="0.34"/>' +
            '<path d="M 85 99 L 115 99 L 113 120 L 87 120 Z" fill="none" stroke-opacity="0.24"/>' +
            '<path d="M 86 46 L 90 73 M 114 46 L 110 73" stroke-opacity="0.32"/>' +
            '<path d="M 79 47 L 88 43 M 121 47 L 112 43" stroke="var(--accent-text)" stroke-width="2" stroke-opacity="0.9"/>' +
            '<path d="M 79 156 L 121 156" stroke="var(--red-text)" stroke-width="1.8" stroke-opacity="0.72"/>' +
            mirror +
          '</g>'
        );
      case 'ev_fastback':
        return (
          '<g stroke="var(--accent)" stroke-opacity="0.62" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' +
            '<path d="M 74 55 C 79 42, 89 38, 100 38 C 111 38, 121 42, 126 55 L 130 84 C 132 108, 131 130, 127 148 L 120 158 C 113 162, 87 162, 80 158 L 73 148 C 69 130, 68 108, 70 84 Z" fill="var(--bg-card)" fill-opacity="0.95"/>' +
            '<path d="M 80 76 C 87 68, 113 68, 120 76 L 118 134 C 113 146, 87 146, 82 134 Z" fill="var(--accent)" fill-opacity="0.11" stroke-opacity="0.38"/>' +
            '<line x1="82" y1="95" x2="118" y2="95" stroke-opacity="0.26"/>' +
            '<line x1="82" y1="122" x2="118" y2="122" stroke-opacity="0.22"/>' +
            '<path d="M 81 45 C 90 42, 110 42, 119 45" stroke="var(--accent-text)" stroke-width="2" stroke-opacity="0.88"/>' +
            '<path d="M 82 156 C 92 158, 108 158, 118 156" stroke="var(--red-text)" stroke-width="1.8" stroke-opacity="0.72"/>' +
            mirror +
          '</g>'
        );
      case 'minivan':
        return (
          '<g stroke="var(--accent)" stroke-opacity="0.62" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' +
            '<path d="M 71 49 C 75 40, 86 38, 100 38 C 114 38, 125 40, 129 49 L 133 70 L 133 149 C 132 158, 127 162, 119 162 L 81 162 C 73 162, 68 158, 67 149 L 67 70 Z" fill="var(--bg-card)" fill-opacity="0.95"/>' +
            '<path d="M 75 64 C 84 58, 116 58, 125 64 L 123 78 C 113 75, 87 75, 77 78 Z" fill="var(--accent)" fill-opacity="0.11" stroke-opacity="0.4"/>' +
            '<rect x="78" y="81" width="44" height="68" rx="6" fill="none" stroke-opacity="0.24"/>' +
            '<line x1="80" y1="104" x2="120" y2="104" stroke-opacity="0.18"/>' +
            '<line x1="80" y1="128" x2="120" y2="128" stroke-opacity="0.18"/>' +
            '<path d="M 78 151 L 122 151 L 120 158 L 80 158 Z" fill="var(--accent)" fill-opacity="0.09" stroke-opacity="0.34"/>' +
            '<path d="M 75 44 L 85 42 M 125 44 L 115 42" stroke="var(--accent-text)" stroke-width="2" stroke-opacity="0.88"/>' +
            mirror +
          '</g>'
        );
      case 'pickup':
        return (
          '<g stroke="var(--accent)" stroke-opacity="0.62" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' +
            '<path d="M 70 46 C 74 39, 85 37, 100 37 C 115 37, 126 39, 130 46 L 134 68 L 134 154 C 134 159, 130 162, 124 162 L 76 162 C 70 162, 66 159, 66 154 L 66 68 Z" fill="var(--bg-card)" fill-opacity="0.95"/>' +
            '<path d="M 76 72 C 84 67, 116 67, 124 72 L 122 83 C 112 80, 88 80, 78 83 Z" fill="var(--accent)" fill-opacity="0.11" stroke-opacity="0.4"/>' +
            '<rect x="78" y="85" width="44" height="25" rx="4" fill="none" stroke-opacity="0.28"/>' +
            '<rect x="74" y="116" width="52" height="40" rx="3" fill="var(--accent)" fill-opacity="0.06" stroke-opacity="0.44"/>' +
            '<line x1="84" y1="119" x2="84" y2="153" stroke-opacity="0.22"/>' +
            '<line x1="94" y1="119" x2="94" y2="153" stroke-opacity="0.22"/>' +
            '<line x1="106" y1="119" x2="106" y2="153" stroke-opacity="0.22"/>' +
            '<line x1="116" y1="119" x2="116" y2="153" stroke-opacity="0.22"/>' +
            '<path d="M 74 42 L 85 40 M 126 42 L 115 40" stroke="var(--accent-text)" stroke-width="2" stroke-opacity="0.88"/>' +
            mirror +
          '</g>'
        );
      default: // sedan
        return (
          '<g stroke="var(--accent)" stroke-opacity="0.62" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">' +
            '<path d="M 74 56 C 79 44, 89 39, 100 39 C 111 39, 121 44, 126 56 L 130 82 C 131 106, 131 128, 127 147 L 121 157 C 115 161, 85 161, 79 157 L 73 147 C 69 128, 69 106, 70 82 Z" fill="var(--bg-card)" fill-opacity="0.95"/>' +
            '<path d="M 80 79 C 86 71, 114 71, 120 79 L 117 92 C 109 89, 91 89, 83 92 Z" fill="var(--accent)" fill-opacity="0.11" stroke-opacity="0.4"/>' +
            '<path d="M 83 128 C 90 135, 110 135, 117 128 L 114 119 C 107 121, 93 121, 86 119 Z" fill="var(--accent)" fill-opacity="0.09" stroke-opacity="0.34"/>' +
            '<rect x="84" y="94" width="32" height="23" rx="6" fill="none" stroke-opacity="0.24"/>' +
            '<path d="M 84 49 L 87 69 M 116 49 L 113 69" stroke-opacity="0.25"/>' +
            '<path d="M 82 145 L 118 145" stroke-opacity="0.22"/>' +
            '<path d="M 80 47 L 90 44 M 120 47 L 110 44" stroke="var(--accent-text)" stroke-width="2" stroke-opacity="0.88"/>' +
            '<path d="M 80 156 L 91 157 M 120 156 L 109 157" stroke="var(--red-text)" stroke-width="1.8" stroke-opacity="0.7"/>' +
            mirror +
          '</g>'
        );
    }
  }

  function renderStudioHealthRing(car, zones) {
    const wrap = document.getElementById('studioHealthRingWrap');
    if (!wrap || !car) return;
    const en = isEn();
    const score = computeVehicleHealthScore(car, zones);
    const radius = 84;
    const circum = 2 * Math.PI * radius;
    const dashOffset = (circum * (1 - score / 100)).toFixed(1);
    const ringCol = score >= 80 ? 'var(--green)' : (score >= 55 ? 'var(--amber)' : 'var(--red)');
    const statusLabel = score >= 80
      ? (en ? 'Optimal' : 'ოპტიმალური')
      : (score >= 55 ? (en ? 'Attention Soon' : 'საჭიროებს ყურადღებას') : (en ? 'Action Needed' : 'დაუყოვნებელი შემოწმება'));

    const hasPhoto = !!(car.photoDataUrl && car.photoDataUrl.startsWith('data:image/'));
    const bodyType = resolveCarBodyType(car);
    const photoDotCoords = {
      hood:   { x: 100, y: 34 },
      brakes: { x: 34,  y: 100 },
      cabin:  { x: 166, y: 100 },
      rear:   { x: 100, y: 166 }
    };

    // ONLY 4 small pulsing zone dots — ZERO floating text labels!
    const dotsSvg = zones.map(z => {
      const m = z.items.length === 0 ? { fill: 'var(--accent)', pulse: false } : hudLevelMeta(z.level);
      const isHi = highlightedStudioZone === z.key;
      const cx = hasPhoto ? (photoDotCoords[z.key] ? photoDotCoords[z.key].x : z.sCx) : z.sCx;
      const cy = hasPhoto ? (photoDotCoords[z.key] ? photoDotCoords[z.key].y : z.sCy) : z.sCy;
      return `
        <g class="studio-dot-btn" onclick="window.GP_APP.openServiceMapModal('${z.key}')" role="button" tabindex="0" aria-label="${U.esc(en ? z.labelEn : z.label)}">
          <circle class="studio-dot-pulse" cx="${cx}" cy="${cy}" r="${isHi ? '7.5' : '5.5'}" fill="${m.fill}" opacity="0.45"/>
          <circle cx="${cx}" cy="${cy}" r="${isHi ? '5.2' : '4.0'}" fill="${m.fill}" stroke="var(--bg-card)" stroke-width="1.6"/>
        </g>
      `;
    }).join('');

    const centerpieceSvg = hasPhoto
      ? `<defs><clipPath id="studioPhotoClip"><circle cx="100" cy="100" r="71"/></clipPath></defs>
         <image href="${U.esc(car.photoDataUrl)}" x="29" y="29" width="142" height="142" preserveAspectRatio="xMidYMid slice" clip-path="url(#studioPhotoClip)"/>
         <circle cx="100" cy="100" r="71" fill="none" stroke="var(--accent)" stroke-opacity="0.38" stroke-width="1.5"/>`
      : `<ellipse cx="100" cy="100" rx="46" ry="62" fill="var(--accent)" fill-opacity="0.045"/>
         ${renderStudioCarBodySvg(bodyType)}`;

    wrap.innerHTML = `
      <div class="studio-ring-wrap">
        <button type="button" class="studio-visual-btn" onclick="window.GP_APP.openVehicleVisualModal()" title="${en ? 'Vehicle silhouette & photo' : 'ავტომობილის ვიზუალი / ფოტო'}" aria-label="${en ? 'Vehicle silhouette and photo' : 'ავტომობილის ვიზუალი'}">
          ${IC.camera(14)}
        </button>
        <div class="studio-ring-box">
          <svg class="studio-ring-svg" viewBox="0 0 200 200" fill="none" aria-label="${en ? 'Vehicle health score' : 'ავტომობილის მდგომარეობა'}">
            <circle cx="100" cy="100" r="${radius}" stroke="var(--hairline)" stroke-width="6.5"/>
            <circle cx="100" cy="100" r="${radius}" stroke="${ringCol}" stroke-width="6.5" stroke-linecap="round"
              stroke-dasharray="${circum.toFixed(1)}" stroke-dashoffset="${dashOffset}"
              transform="rotate(-90 100 100)"/>
            ${centerpieceSvg}
            ${dotsSvg}
          </svg>
        </div>
        <!-- Percentage pill cleanly BELOW the ring (NEVER overlapping car or ring) -->
        <div class="studio-health-pill tnum" id="studioHealthPill">
          <span class="studio-health-dot" style="background:${ringCol};"></span>
          <span>${score}% • ${U.esc(statusLabel)}</span>
        </div>
      </div>
    `;
  }

  function openVehicleVisualModal() {
    const car = getActiveVehicle();
    if (!car) return;
    const en = isEn();
    const hasPhoto = !!(car.photoDataUrl && car.photoDataUrl.startsWith('data:image/'));
    const curType = resolveCarBodyType(car);
    const isAuto = !car.bodyType;
    const bodyList = D.BODY_TYPES || [];

    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.camera(17)} ${en ? 'Vehicle Visual & Photo' : 'ავტომობილის ვიზუალი'}</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>
      <p class="modal-sub">${en
        ? 'Upload a photo of your car (stored 100% locally on your device) or pick your body silhouette.'
        : 'ატვირთეთ თქვენი ავტომობილის რეალური ფოტო (ინახება 100% ლოკალურად) ან აირჩიეთ ძარის სილუეტი.'}</p>

      <input type="file" id="vehPhotoFileInp" accept="image/*" style="display:none;" onchange="window.GP_APP.handleVehiclePhotoFile(this)" />
      <div class="row" style="gap:8px;margin-bottom:14px;">
        <button type="button" class="btn btn-cyan" style="flex:1;" onclick="document.getElementById('vehPhotoFileInp').click()">
          ${IC.camera(15)} ${hasPhoto ? (en ? 'Change Photo' : 'ფოტოს შეცვლა') : (en ? 'Upload My Car Photo' : 'ჩემი ავტომობილის ფოტო')}
        </button>
        ${hasPhoto ? `
          <button type="button" class="btn btn-danger btn-sm" style="flex:0 0 auto;padding:9px 11px;" onclick="window.GP_APP.clearVehiclePhoto()" title="${en ? 'Remove photo' : 'ფოტოს წაშლა'}">
            ${IC.trash(15)}
          </button>
        ` : ''}
      </div>

      <div class="row-between" style="margin-bottom:7px;">
        <span style="font-size:11.5px;font-weight:700;color:var(--muted);">${en ? 'Studio Silhouette' : 'ძარის ტიპი (სილუეტი)'}</span>
        ${!isAuto ? `<button type="button" class="btn btn-ghost btn-sm" style="padding:3px 8px;font-size:11px;" onclick="window.GP_APP.setVehicleBodyType('')">${en ? 'Auto-detect' : 'ავტომატური'}</button>` : `<span style="font-size:11px;color:var(--accent-text);font-weight:700;">${en ? 'Auto' : 'ავტომატური'}</span>`}
      </div>

      <div class="body-render-grid">
        ${bodyList.map(bt => {
          const active = !hasPhoto && curType === bt.id;
          return `
            <button type="button" class="body-render-card ${active ? 'active' : ''}" onclick="window.GP_APP.setVehicleBodyType('${bt.id}')">
              <img src="./data/cars/${bt.id}.jpg" alt="${U.esc(en ? bt.en : bt.ka)}" loading="lazy" />
              <span>${U.esc(en ? bt.en : bt.ka)}</span>
            </button>
          `;
        }).join('')}
      </div>
    `);
  }

  function setVehicleBodyType(typeId) {
    const car = getActiveVehicle();
    if (!car) return;
    car.bodyType = typeId || '';
    car.photoDataUrl = '';
    persist();
    renderGarageTab();
    U.closeModal();
    U.showToast(isEn() ? 'Vehicle silhouette updated' : 'ძარის სილუეტი განახლდა');
  }

  function clearVehiclePhoto() {
    const car = getActiveVehicle();
    if (!car) return;
    car.photoDataUrl = '';
    persist();
    renderGarageTab();
    openVehicleVisualModal();
    U.showToast(isEn() ? 'Photo removed' : 'ფოტო წაიშალა');
  }

  function handleVehiclePhotoFile(input) {
    const car = getActiveVehicle();
    if (!car || !input || !input.files || !input.files[0]) return;
    const file = input.files[0];
    const reader = new FileReader();
    reader.onload = function (ev) {
      const img = new Image();
      img.onload = function () {
        try {
          const outW = 640;
          const outH = 380;
          const targetRatio = outW / outH;
          const imgRatio = img.width / Math.max(1, img.height);
          let sx = 0, sy = 0, sw = img.width, sh = img.height;
          if (imgRatio > targetRatio) {
            sw = img.height * targetRatio;
            sx = Math.max(0, (img.width - sw) / 2);
          } else {
            sh = img.width / targetRatio;
            sy = Math.max(0, (img.height - sh) / 2);
          }
          const canvas = document.createElement('canvas');
          canvas.width = outW;
          canvas.height = outH;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
          if (dataUrl && dataUrl.length < 280000) {
            car.photoDataUrl = dataUrl;
            persist();
            renderGarageTab();
            U.closeModal();
            U.showToast(isEn() ? 'Vehicle photo saved locally' : 'ავტომობილის ფოტო შენახულია');
          } else {
            U.showToast(isEn() ? 'Image is too large' : 'სურათის ზომა ძალიან დიდია');
          }
        } catch (err) {
          U.showToast(isEn() ? 'Could not process image' : 'სურათის დამუშავება ვერ მოხერხდა');
        }
      };
      img.onerror = function () {
        U.showToast(isEn() ? 'Unsupported image format' : 'სურათის ფორმატი მხარდაჭერილი არ არის');
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  function highlightStudioZone(zoneKey) {
    highlightedStudioZone = zoneKey;
    const car = getActiveVehicle();
    if (car) renderStudioHealthRing(car, mapTrackersToHudZones(car));
  }

  function getPhysicsBaseConsumption(car) {
    if (!car) return { value: 8.5, source: 'norm' };
    if (typeof car.customConsumption === 'number' && car.customConsumption > 0) {
      return { value: Number(car.customConsumption.toFixed(1)), source: 'custom' };
    }
    const vProf = (D && typeof D.getVehicleFuelProfile === 'function') ? D.getVehicleFuelProfile(car) : null;
    if (vProf && vProf.baseCons > 0) {
      return { value: vProf.baseCons, source: 'model' };
    }
    const eng = D.ENGINE_TYPES[car.engineType] || D.ENGINE_TYPES.petrol_na;
    return { value: Number(((eng.normKm[0] + eng.normKm[1]) / 2).toFixed(1)), source: 'norm' };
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
    const vProf = (D && typeof D.getVehicleFuelProfile === 'function') ? D.getVehicleFuelProfile(car) : null;
    if (vProf && vProf.baseCons > 0) {
      return { value: vProf.baseCons, source: 'model' };
    }
    const eng = D.ENGINE_TYPES[car.engineType] || D.ENGINE_TYPES.petrol_na;
    return { value: Number(((eng.normKm[0] + eng.normKm[1]) / 2).toFixed(1)), source: 'norm' };
  }

  function computeMonthlySpendGel(car) {
    if (!car) return { total: 0, source: 'logs' };
    const monthPrefix = U.todayIso().slice(0, 7);
    let logSum = 0;
    (car.fuelLogs || []).forEach(f => {
      if (f && String(f.date || '').startsWith(monthPrefix)) logSum += Number(f.gel || 0);
    });
    (car.maintLogs || []).forEach(m => {
      if (m && String(m.date || '').startsWith(monthPrefix)) logSum += Number(m.cost || 0);
    });
    if (logSum > 0) return { total: Math.round(logSum), source: 'logs' };

    // Fallback to current-month GPS trip estimated fuel spend if no refuel/service logs yet
    let tripEst = 0;
    if (window.GP_GPS && typeof window.GP_GPS.computeTripAnalytics === 'function') {
      (car.tripLogs || []).forEach(tr => {
        if (tr && String(tr.date || '').startsWith(monthPrefix)) {
          const a = window.GP_GPS.computeTripAnalytics(tr, car);
          if (a && a.estGel > 0) tripEst += a.estGel;
        }
      });
    }
    if (tripEst > 0) return { total: Math.round(tripEst), source: 'gps' };
    return { total: 0, source: 'none' };
  }

  function computeZoneRemainingPct(zone) {
    if (!zone || !zone.items || zone.items.length === 0) return { pct: 85, color: 'var(--accent)', unset: true };
    const active = zone.items.filter(it => it.health && it.health.rem !== null);
    if (active.length === 0) return { pct: 80, color: 'var(--accent)', unset: true };
    const worst = active[0];
    const remPct = worst.health.rem <= 0 ? 8 : Math.max(10, Math.min(100, 100 - worst.health.pct));
    const col = worst.health.level === 'danger' ? 'var(--red)' : (worst.health.level === 'warn' ? 'var(--amber)' : 'var(--green)');
    return { pct: Math.round(remPct), color: col, unset: false };
  }

  function computeDeadlinesBarPct(car) {
    const en = isEn();
    const dated = (car.deadlines || [])
      .filter(d => d && d.date && U.daysUntil(d.date) !== null)
      .map(d => ({ ...d, days: U.daysUntil(d.date) }))
      .sort((a, b) => a.days - b.days);
    if (dated.length === 0) return { pct: 50, color: 'var(--accent)', label: '+', unset: true };
    const d = dated[0].days;
    if (d < 0) return { pct: 10, color: 'var(--red)', label: en ? (d + 'd') : (d + ' დღე'), unset: false };
    if (d === 0) return { pct: 14, color: 'var(--red)', label: en ? 'Today' : 'დღეს!', unset: false };
    const dayTxt = en ? (d + 'd') : (d + ' დღე');
    if (d <= 14) return { pct: Math.max(18, Math.round(18 + d * 1.4)), color: 'var(--amber)', label: dayTxt, unset: false };
    if (d <= 30) return { pct: Math.round(40 + (d - 14) * 1.2), color: 'var(--amber)', label: dayTxt, unset: false };
    const p = Math.min(100, Math.round(62 + Math.min(38, d / 7)));
    return { pct: p, color: 'var(--green)', label: dayTxt, unset: false };
  }

  function renderGarageTab() {
    const car = getActiveVehicle();
    if (!car) return;
    const en = isEn();
    const eng = D.ENGINE_TYPES[car.engineType] || D.ENGINE_TYPES.petrol_na;
    const uShort = U.unitShort(car.unit);
    const zones = mapTrackersToHudZones(car);
    const score = computeVehicleHealthScore(car, zones);
    renderReminderBanner();

    // Top Active Status Pill (Radar + Primary Oil / EV Service Countdown)
    const statusWrap = document.getElementById('showroomStatusPillWrap');
    if (statusWrap) {
      const oilT = eng.isEv ? (car.trackers || [])[0] : (findEngineOilTracker(car) || (car.trackers || [])[0]);
      let oilShort = '';
      if (oilT) {
        const oh = evalTrackerHealth(oilT, car.odometer);
        if (oh.rem !== null) {
          if (eng.isEv) {
            oilShort = oh.rem <= 0
              ? (en ? ('Service overdue +' + U.fmtInt(Math.abs(oh.rem)) + ' ' + uShort) : ('სერვისს გადაცილდა +' + U.fmtInt(Math.abs(oh.rem)) + ' ' + uShort))
              : (en ? ('Service in ' + U.fmtInt(oh.rem) + ' ' + uShort) : ('სერვისამდე ' + U.fmtInt(oh.rem) + ' ' + uShort));
          } else {
            oilShort = oh.rem <= 0
              ? (en ? ('Oil overdue +' + U.fmtInt(Math.abs(oh.rem)) + ' ' + uShort) : ('ზეთს გადაცილდა +' + U.fmtInt(Math.abs(oh.rem)) + ' ' + uShort))
              : (en ? ('Oil in ' + U.fmtInt(oh.rem) + ' ' + uShort) : ('ზეთამდე ' + U.fmtInt(oh.rem) + ' ' + uShort));
          }
        }
      }
      const radarOn = window.GP_RADAR && window.GP_RADAR.isLiveActive();
      const radarTxt = radarOn
        ? (en ? 'Radar active' : 'რადარი აქტიურია')
        : (en ? 'Radar ready' : 'რადარი მზადაა');
      statusWrap.innerHTML = `
        <button type="button" class="showroom-status-pill" onclick="window.GP_APP.switchTab('radar')">
          <div class="row" style="gap:8px;min-width:0;flex:1;">
            <span class="showroom-pulse-dot"></span>
            <span style="font-size:11.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
              ${U.esc(radarTxt)}${oilShort ? (' • ' + U.esc(oilShort)) : ''}
            </span>
          </div>
          <span class="showroom-status-cta">${en ? 'Radar ›' : 'რადარი ›'}</span>
        </button>
      `;
    }

    // Carbon Dotted-Grid Showroom Hero Card
    const heroBody = document.getElementById('studioHeroBody');
    if (heroBody) {
      const hasPhoto = !!(car.photoDataUrl && car.photoDataUrl.startsWith('data:image/'));
      const bodyType = resolveCarBodyType(car);
      const carImgSrc = hasPhoto ? car.photoDataUrl : ('./data/cars/' + bodyType + '.jpg');
      const btLabel = car.btName ? car.btName : (en ? 'Auto-GPS' : 'ავტო-GPS');
      const curIdx = Math.max(0, state.vehicles.findIndex(v => v.id === car.id));

      const switcherHtml = state.vehicles.length > 1 ? `
        <div class="carbon-switcher-bar">
          <button type="button" class="carbon-switch-btn" onclick="window.GP_APP.stepVehicle(-1)" aria-label="${en ? 'Previous vehicle' : 'წინა ავტომობილი'}">${IC.chevLeft(15)}</button>
          <div class="carbon-switch-dots">
            ${state.vehicles.map((v, i) => `<button type="button" class="carbon-switch-dot ${i === curIdx ? 'active' : ''}" onclick="window.GP_APP.selectVehicle('${U.esc(v.id)}')" aria-label="${U.esc(v.brand + ' ' + v.model)}"></button>`).join('')}
          </div>
          <button type="button" class="carbon-switch-btn" onclick="window.GP_APP.stepVehicle(1)" aria-label="${en ? 'Next vehicle' : 'შემდეგი ავტომობილი'}">${IC.chevRight(15)}</button>
        </div>
      ` : '';

      heroBody.innerHTML = `
        <div class="carbon-hero-top">
          <button type="button" class="carbon-bt-pill ${car.btName ? '' : 'idle'}" onclick="window.GP_GPS.openAutoGpsModal()">
            <span class="showroom-pulse-dot" style="width:6px;height:6px;${car.btName ? '' : 'background:#94a3b8;box-shadow:none;animation:none;'}"></span>
            <span>${U.esc(btLabel)}</span>
          </button>
          <button type="button" class="carbon-photo-btn" onclick="window.GP_APP.openVehicleVisualModal()">
            ${IC.camera(12)}
            <span>${en ? 'Photo / Body' : 'ფოტო / კუზაო'}</span>
          </button>
        </div>

        <div class="carbon-car-stage">
          <img class="carbon-car-img ${hasPhoto ? 'is-custom-photo' : ''}" src="${U.esc(carImgSrc)}" alt="${U.esc(car.brand + ' ' + car.model)}" />
        </div>

        <div class="carbon-hero-bottom">
          <div style="min-width:0;flex:1;">
            <div class="carbon-model-name">${U.esc(car.model || car.brand)}</div>
            <div class="carbon-meta-row">
              <span>${U.esc(car.brand)} • ${U.esc(String(car.year || ''))}</span>
              <button type="button" class="carbon-odo-chip tnum" onclick="window.GP_APP.toggleOdoDrawer()">
                <span>${U.fmtInt(car.odometer)} ${uShort}</span>
                ${IC.edit(10)}
              </button>
            </div>
          </div>
          <div class="carbon-crest-box" title="${U.esc(car.brand)}">
            ${window.GP_LOGOS.getBrandLogo(car.brand, 38)}
          </div>
        </div>
        ${switcherHtml}
      `;
    }

    // Odometer Drawer inside Hero Card
    const odoInp = document.getElementById('odoInput');
    if (odoInp) odoInp.placeholder = (en ? 'New odometer (' : 'ახალი გარბენი (') + uShort + ')';
    const odoDr = document.getElementById('odoEditDrawer');
    if (odoDr) odoDr.style.display = odoDrawerOpen ? 'block' : 'none';
    const steps = car.unit === 'mi' ? [25, 50, 100] : [50, 100, 250];
    const bumpRow = document.getElementById('odoBumpRow');
    if (bumpRow) {
      bumpRow.innerHTML = steps.map(s =>
        `<button type="button" class="btn btn-ghost btn-sm" style="flex:1;" onclick="window.GP_APP.bumpOdo(${s})">+${s} ${uShort}</button>`
      ).join('');
    }

    // 2 Side-by-Side KPI Cards (Monthly Spend + Avg Consumption)
    const kpiGrid = document.getElementById('studioKpiGrid');
    if (kpiGrid) {
      const spend = computeMonthlySpendGel(car);
      const effCons = getEffectiveBaseConsumption(car);
      const consValStr = (!eng.isEv && car.unit === 'mi')
        ? ((D.MPG_FACTOR / effCons.value).toFixed(1) + ' MPG')
        : (effCons.value.toFixed(1) + ' ' + (eng.isEv ? (en ? 'kWh' : 'კვტ') : (en ? 'L/100' : 'ლ/100')));
      const consTag = eng.isEv ? 'EV' : (effCons.source === 'real' ? (en ? 'Real' : 'რეალ.') : (effCons.source === 'custom' ? (en ? 'Custom' : 'ხელით') : (en ? 'Auto' : 'ავტო')));
      const spendTag = spend.source === 'gps' ? 'GPS' : (en ? 'Month' : 'თვე');

      kpiGrid.innerHTML = `
        <button type="button" class="showroom-kpi-card" onclick="window.GP_APP.switchTab('fuel'); window.GP_APP.setFuelSubTab('refuels');">
          <span class="showroom-kpi-lbl">${en ? 'Monthly Spend' : 'თვის ხარჯი'}</span>
          <div class="showroom-kpi-row">
            <span class="showroom-kpi-val tnum">${U.fmtInt(spend.total)} ₾</span>
            <span class="showroom-kpi-tag">${spendTag}</span>
          </div>
        </button>

        <button type="button" class="showroom-kpi-card" onclick="window.GP_APP.openConsumptionModal()">
          <span class="showroom-kpi-lbl">${en ? 'Avg Consumption' : 'საშუალო წვა'}</span>
          <div class="showroom-kpi-row">
            <span class="showroom-kpi-val tnum">${U.esc(consValStr)}</span>
            <span class="showroom-kpi-tag">${U.esc(consTag)}</span>
          </div>
        </button>
      `;
    }

    // Signature Telemetry Condition Block (Left Glowing Capsule + Radar Audio Toggle | Right 4 Vertical Equalizer Bars)
    const telCard = document.getElementById('studioTelemetryCard');
    if (telCard) {
      const zHood = zones.find(z => z.key === 'hood');
      const zCabin = zones.find(z => z.key === 'cabin');
      const zRear = zones.find(z => z.key === 'rear');
      const zBrakes = zones.find(z => z.key === 'brakes');

      const barHood = computeZoneRemainingPct(zHood);
      const barCabin = computeZoneRemainingPct(zCabin);
      let barOil = barHood;
      let barOilZone = 'hood';
      if (!barCabin.unset && (barHood.unset || barCabin.pct < barHood.pct)) {
        barOil = barCabin;
        barOilZone = 'cabin';
      }
      const barRear = computeZoneRemainingPct(zRear);
      const barBrakes = computeZoneRemainingPct(zBrakes);
      const barDl = computeDeadlinesBarPct(car);

      const rAudio = !state.radar || state.radar.audioEnabled !== false;
      const condTitle = eng.isEv
        ? (en ? 'EV Condition' : 'EV მდგომარეობა')
        : (en ? 'Vehicle Condition' : 'ავტომობილის მდგომარეობა');
      const healthSub = score >= 80
        ? (en ? 'Optimal' : 'ინდექსი')
        : (score >= 55 ? (en ? 'Check Soon' : 'ყურადღება') : (en ? 'Action Due' : 'სერვისი'));

      const eqBars = [
        { lbl: eng.isEv ? (en ? 'Drive' : 'ძრავი') : (en ? 'Oil' : 'ზეთი'), pct: barOil.pct, txt: barOil.unset ? '—' : (barOil.pct + '%'), col: barOil.color, act: "window.GP_APP.openServiceMapModal('" + barOilZone + "')" },
        { lbl: en ? 'Chassis' : 'სავალი', pct: barRear.pct, txt: barRear.unset ? '—' : (barRear.pct + '%'), col: barRear.color, act: "window.GP_APP.openServiceMapModal('rear')" },
        { lbl: en ? 'Brakes' : 'მუხრუჭი', pct: barBrakes.pct, txt: barBrakes.unset ? '—' : (barBrakes.pct + '%'), col: barBrakes.color, act: "window.GP_APP.openServiceMapModal('brakes')" },
        { lbl: en ? 'Deadlines' : 'ვადები', pct: barDl.pct, txt: barDl.label || '+', col: barDl.color, act: 'window.GP_APP.openDeadlinesModal()' }
      ];

      telCard.innerHTML = `
        <div class="showroom-tel-head">
          <span class="showroom-tel-title">${U.esc(condTitle)}</span>
          <button type="button" class="showroom-tel-link" onclick="window.GP_APP.openServiceMapModal()">${en ? 'Service Map ›' : 'სერვის-რუკა ›'}</button>
        </div>

        <div class="showroom-tel-body">
          <div class="showroom-tel-left">
            <button type="button" class="showroom-gauge-capsule" onclick="window.GP_APP.openServiceMapModal()">
              <div class="showroom-gauge-fill" style="width:${score}%;"></div>
              <div class="showroom-gauge-txt">
                <div class="showroom-gauge-val tnum">${score}%</div>
                <div class="showroom-gauge-sub">${U.esc(healthSub)}</div>
              </div>
            </button>

            <div class="showroom-radar-toggle-row">
              <div style="min-width:0;">
                <div style="font-size:10.5px;font-weight:800;line-height:1.15;">${en ? 'Radar Audio' : 'რადარის ხმა'}</div>
                <div style="font-size:9.5px;color:var(--muted);margin-top:1px;">${rAudio ? (en ? 'Active' : 'აქტიური') : (en ? 'Muted' : 'გამორთული')}</div>
              </div>
              <button type="button" class="toggle-switch ${rAudio ? 'on' : ''}" onclick="window.GP_APP.toggleRadarAudioSetting(false)" aria-label="${en ? 'Toggle Radar Audio' : 'რადარის ხმა'}"></button>
            </div>
          </div>

          <div class="showroom-eq-grid">
            ${eqBars.map(b => `
              <button type="button" class="showroom-eq-col" onclick="${b.act}">
                <span class="showroom-eq-pct tnum" style="color:${b.pct < 45 ? b.col : 'var(--text)'};">${U.esc(b.txt)}</span>
                <div class="showroom-eq-track">
                  <div class="showroom-eq-fill" style="height:${b.pct}%;background:${b.col};"></div>
                </div>
                <span class="showroom-eq-lbl">${U.esc(b.lbl)}</span>
              </button>
            `).join('')}
          </div>
        </div>
      `;
    }
  }

  /* ==================== PRESERVED INTERACTIVE SERVICE MAP MODAL ==================== */
  function openServiceMapModal(zoneKey) {
    const car = getActiveVehicle();
    if (!car) return;
    if (zoneKey && ['hood', 'brakes', 'cabin', 'rear'].includes(zoneKey)) {
      selectedHudZone = zoneKey;
      selectedHudTrackerId = null;
    }
    const en = isEn();
    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.car(17)} ${en ? 'Interactive Service Map' : 'სერვის-რუკა'}</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>
      <div id="serviceHudModalWrap"></div>
    `);
    renderServiceHud(car);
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
    const wrap = document.getElementById('serviceHudModalWrap');
    if (!wrap || !car) return;
    const en = isEn();
    const uShort = U.unitShort(car.unit);
    const zones = mapTrackersToHudZones(car);

    const validZones = zones.filter(z => z.items.length > 0);
    let activeZone = zones.find(z => z.key === selectedHudZone && z.items.length > 0);
    if (!activeZone && validZones.length > 0) {
      activeZone = validZones.slice().sort((a, b) => b.priority - a.priority)[0];
      selectedHudZone = activeZone.key;
    }

    const hotspotsSvg = zones.map(z => {
      const isEmpty = z.items.length === 0;
      const m = isEmpty ? { stroke: 'var(--muted)', fill: 'var(--muted)', pulse: false } : hudLevelMeta(z.level);
      const isSel = activeZone && activeZone.key === z.key;
      const countTag = z.items.length > 1
        ? `<circle cx="${z.cx + 9}" cy="${z.cy - 9}" r="6.2" fill="var(--bg-hero)" stroke="${m.stroke}" stroke-width="1.2"/><text x="${z.cx + 9}" y="${z.cy - 6.3}" text-anchor="middle" fill="var(--text)" font-size="8" font-weight="800">${z.items.length}</text>`
        : '';
      return `
        <g class="hud-hotspot ${isSel ? 'selected' : ''} ${isEmpty ? 'empty' : ''}" onclick="${isEmpty ? "window.GP_APP.openAddTrackerModal('" + z.key + "')" : "window.GP_APP.selectHudZone('" + z.key + "')"}" role="button" tabindex="0">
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
        ? (en ? 'Last change not recorded' : 'ბოლო ცვლა არ არის მითითებული')
        : (h.rem <= 0
            ? ((en ? 'Overdue: ' : 'გადაცილება: ') + '<strong style="color:var(--red-text);">+' + U.fmtInt(Math.abs(h.rem)) + ' ' + uShort + '</strong>')
            : ((en ? 'Remaining: ' : 'დარჩენილია ') + '<strong>' + U.fmtInt(h.rem) + ' ' + uShort + '</strong>'));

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
              <div class="hud-sheet-spec">${U.esc(t.note || ((en ? 'Interval: ' : 'ინტერვალი: ') + U.fmtInt(t.interval) + ' ' + uShort))}</div>
            </div>
            <span class="badge" style="background:${m.bg};color:${m.fg};flex-shrink:0;">${m.badge}</span>
          </div>
          <div class="hud-track"><div class="hud-fill" style="width:${h.pct}%;background:${m.fill};"></div></div>
          <div class="hud-sheet-foot">
            <span class="hud-rem tnum">${remHtml}</span>
            <div class="row" style="gap:5px;flex-shrink:0;">
              <button type="button" class="btn btn-ghost btn-sm" style="padding:5px 7px;" onclick="window.GP_APP.openEditTrackerModal('${U.esc(t.id)}')" aria-label="Edit">${IC.edit(13)}</button>
              <button type="button" class="btn btn-danger btn-sm" style="padding:5px 7px;" onclick="window.GP_APP.openDeleteTrackerModal('${U.esc(t.id)}')" aria-label="Delete">${IC.trash(13)}</button>
              <button type="button" class="hud-action-btn" onclick="window.GP_APP.openDoneModal('${U.esc(t.id)}')">${IC.check(12)} ${h.rem === null ? (en ? 'Start' : 'ათვლა') : (en ? 'Mark Done' : 'შესრულდა')}</button>
            </div>
          </div>
        </div>
      `;
    } else {
      sheetHtml = `
        <div class="hud-sheet" style="text-align:center;">
          <div class="hud-sheet-spec" style="margin-bottom:8px;">${en ? 'Add service trackers to view on the map' : 'დაამატეთ სერვისები რუკაზე სანახავად'}</div>
          <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_APP.openAddTrackerModal()">+ ${en ? 'Add Service' : 'სერვისის დამატება'}</button>
        </div>
      `;
    }

    wrap.innerHTML = `
      <div class="hud-stage">
        <div class="hud-stage-labels">
          <span>${U.esc(car.brand)} ${U.esc(car.model)} • ${(car.trackers || []).length} ${en ? 'items' : 'სერვისი'}</span>
          <button type="button" class="hud-add-pill" onclick="window.GP_APP.openAddTrackerModal()">${IC.plus(11)} ${en ? 'Add' : 'დამატება'}</button>
        </div>
        <svg class="hud-car-svg" viewBox="0 0 300 170" fill="none">
          <ellipse cx="150" cy="85" rx="116" ry="52" fill="var(--accent)" fill-opacity="0.045"/>
          <g stroke="var(--accent)" stroke-opacity="0.48" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round">
            <path d="M 52 54 C 44 62, 42 74, 42 85 C 42 96, 44 108, 52 116 L 86 122 C 132 126, 178 126, 224 120 L 252 112 C 261 105, 264 96, 264 85 C 264 74, 261 65, 252 58 L 224 50 C 178 44, 132 44, 86 48 Z" fill="var(--bg-hero)" fill-opacity="0.92"/>
            <path d="M 186 56 C 198 63, 202 74, 202 85 C 202 96, 198 107, 186 114 L 166 110 C 172 100, 174 92, 174 85 C 174 78, 172 70, 166 60 Z" fill="var(--accent)" fill-opacity="0.08" stroke-opacity="0.34"/>
            <path d="M 96 60 C 86 67, 83 76, 83 85 C 83 94, 86 103, 96 110 L 114 107 C 109 98, 108 91, 108 85 C 108 79, 109 72, 114 63 Z" fill="var(--accent)" fill-opacity="0.06" stroke-opacity="0.28"/>
            <rect x="115" y="63" width="50" height="44" rx="10" stroke-opacity="0.22" fill="none"/>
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
            return `<button type="button" class="hud-zone-chip ${isSel ? 'active' : ''}" onclick="${isEmpty ? "window.GP_APP.openAddTrackerModal('" + z.key + "')" : "window.GP_APP.selectHudZone('" + z.key + "')"}"><span class="hud-dot" style="background:${m.fill};"></span><span>${U.esc((en ? z.labelEn : z.label).split(' / ')[0])}</span></button>`;
          }).join('')}
        </div>
      </div>
      ${sheetHtml}
    `;
  }

  /* ==================== UNIFIED CONSUMPTION & DEADLINES MODALS ==================== */
  let consInputMode = 'l100'; // 'l100' | 'mpg'

  function openConsumptionModal() {
    const car = getActiveVehicle();
    if (!car) return;
    const en = isEn();
    const eng = D.ENGINE_TYPES[car.engineType] || D.ENGINE_TYPES.petrol_na;
    const eff = getEffectiveBaseConsumption(car);
    const hasCustom = typeof car.customConsumption === 'number' && car.customConsumption > 0;
    consInputMode = (!eng.isEv && car.unit === 'mi') ? 'mpg' : 'l100';
    const initDispVal = (consInputMode === 'mpg' && eff.value > 0)
      ? (235.214583 / eff.value).toFixed(1)
      : eff.value.toFixed(1);

    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.gauge(17)} ${en ? 'Vehicle Fuel Consumption' : 'საწვავის საბაზისო ხარჯი'}</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>
      <p class="modal-sub">${en
        ? 'Used across the vehicle panel, fuel calculator, and trip estimates. Automatically improves when you log full-tank refuels.'
        : 'გამოიყენება მთავარ პანელზე, საწვავის კალკულატორსა და მგზავრობის გათვლებში.'}</p>
      ${!eng.isEv ? `
        <div class="seg-bar" style="margin-bottom:10px;">
          <button type="button" class="seg-btn ${consInputMode === 'l100' ? 'active' : ''}" id="consModeL100" onclick="window.GP_APP.setConsInputMode('l100')">${en ? 'L / 100 km' : 'ლ / 100 კმ'}</button>
          <button type="button" class="seg-btn ${consInputMode === 'mpg' ? 'active' : ''}" id="consModeMpg" onclick="window.GP_APP.setConsInputMode('mpg')">MPG (US)</button>
        </div>
      ` : ''}
      <div class="field" style="margin-bottom:10px;">
        <label id="consBaseLbl">${consInputMode === 'mpg'
          ? (en ? 'Baseline (MPG US)' : 'საბაზისო ხარჯი (MPG US)')
          : (en ? ('Baseline (' + eng.unitLabel + ')') : ('საბაზისო ხარჯი (' + eng.unitLabel + ')'))}</label>
        <input type="number" id="consBaseInput" value="${initDispVal}" step="0.1" min="0.5" max="95" inputmode="decimal" />
      </div>
      <div class="modal-actions">
        ${hasCustom ? `<button type="button" class="btn btn-ghost" onclick="window.GP_APP.resetBaseConsumption()">${en ? 'Auto' : 'ავტომატური'}</button>` : `<button type="button" class="btn btn-ghost" onclick="window.GP_UTILS.closeModal()">${en ? 'Cancel' : 'გაუქმება'}</button>`}
        <button type="button" class="btn btn-cyan" onclick="window.GP_APP.saveBaseConsumption()">${en ? 'Save' : 'შენახვა'}</button>
      </div>
    `);
  }

  function setConsInputMode(mode) {
    const next = mode === 'mpg' ? 'mpg' : 'l100';
    if (next === consInputMode) return;
    const inp = document.getElementById('consBaseInput');
    if (inp) {
      const cur = parseFloat(inp.value);
      if (!isNaN(cur) && cur > 0) {
        inp.value = (235.214583 / cur).toFixed(1);
      }
    }
    consInputMode = next;
    const bL = document.getElementById('consModeL100');
    const bM = document.getElementById('consModeMpg');
    if (bL) bL.classList.toggle('active', next === 'l100');
    if (bM) bM.classList.toggle('active', next === 'mpg');
    const lbl = document.getElementById('consBaseLbl');
    if (lbl) {
      const en = isEn();
      lbl.textContent = next === 'mpg'
        ? (en ? 'Baseline (MPG US)' : 'საბაზისო ხარჯი (MPG US)')
        : (en ? 'Baseline (L/100km)' : 'საბაზისო ხარჯი (ლ/100კმ)');
    }
  }

  function saveBaseConsumption() {
    const car = getActiveVehicle();
    if (!car) return;
    const en = isEn();
    const eng = D.ENGINE_TYPES[car.engineType] || D.ENGINE_TYPES.petrol_na;
    const inp = document.getElementById('consBaseInput');
    const rawVal = inp ? parseFloat(inp.value) : NaN;
    if (!eng.isEv && consInputMode === 'mpg') {
      if (isNaN(rawVal) || rawVal < 4 || rawVal > 95) {
        U.showToast(en ? 'Enter realistic MPG (e.g. 26.5)' : 'მიუთითეთ სწორი MPG მაჩვენებელი (მაგ: 26.5)');
        return;
      }
      const l100 = 235.214583 / rawVal;
      car.customConsumption = Number(l100.toFixed(1));
    } else {
      if (isNaN(rawVal) || rawVal < 0.5 || rawVal > 60) {
        U.showToast(en ? 'Enter realistic consumption (e.g. 9.5)' : 'მიუთითეთ სწორი ხარჯი (მაგ: 9.5)');
        return;
      }
      car.customConsumption = Number(rawVal.toFixed(1));
    }
    window.GP_PRICES.clearCustomCons();
    if (window.GP_GPS && typeof window.GP_GPS.recomputeAutoLearning === 'function') {
      window.GP_GPS.recomputeAutoLearning(car);
    }
    U.closeModal();
    persist();
    renderAll();
    const dispMsg = (!eng.isEv && car.unit === 'mi')
      ? ((235.214583 / car.customConsumption).toFixed(1) + ' MPG (' + car.customConsumption.toFixed(1) + ' ' + (en ? 'L/100km' : 'ლ/100კმ') + ')')
      : (car.customConsumption.toFixed(1) + ' ' + (en ? (eng.isEv ? 'kWh/100km' : 'L/100km') : eng.unitLabel));
    U.showToast((en ? 'Consumption saved: ' : 'ხარჯი შენახულია: ') + dispMsg);
  }

  function resetBaseConsumption() {
    const car = getActiveVehicle();
    if (!car) return;
    car.customConsumption = null;
    window.GP_PRICES.clearCustomCons();
    if (window.GP_GPS && typeof window.GP_GPS.recomputeAutoLearning === 'function') {
      window.GP_GPS.recomputeAutoLearning(car);
    }
    U.closeModal();
    persist();
    renderAll();
    U.showToast(isEn() ? 'Reset to automatic baseline' : 'დაბრუნდა ავტომატური ხარჯი');
  }

  function addOneYearIso(isoDate) {
    const parts = String(isoDate || '').split('-');
    if (parts.length !== 3) return '';
    const y = parseInt(parts[0], 10) + 1;
    const m = parseInt(parts[1], 10);
    let day = parseInt(parts[2], 10);
    if (isNaN(y) || isNaN(m) || isNaN(day)) return '';
    if (m === 2 && day === 29) {
      const isLeap = (y % 4 === 0 && y % 100 !== 0) || (y % 400 === 0);
      if (!isLeap) day = 28;
    }
    return String(y).padStart(4, '0') + '-' + String(m).padStart(2, '0') + '-' + String(day).padStart(2, '0');
  }

  function renewDeadlineOneYear(id) {
    const car = getActiveVehicle();
    if (!car) return;
    const d = (car.deadlines || []).find(x => x.id === id);
    if (!d) return;
    const days = d.date ? U.daysUntil(d.date) : null;
    const baseIso = (days !== null && days > 0) ? d.date : U.todayIso();
    const nextIso = addOneYearIso(baseIso);
    if (!nextIso) return;
    d.date = nextIso;
    persist();
    syncLocalReminders(true);
    renderAll();
    openDeadlinesModal();
    const en = isEn();
    U.showToast(en
      ? (localizeDeadlineName(d.name, true) + ' renewed until ' + nextIso)
      : (d.name + ' გახანგრძლივდა (+1 წელი): ' + nextIso));
  }

  function openDeadlinesModal() {
    const car = getActiveVehicle();
    if (!car) return;
    const en = isEn();
    const dlList = car.deadlines || [];

    const rowsHtml = dlList.length === 0
      ? `<div class="empty-msg">${en ? 'No deadlines yet — add technical inspection or insurance' : 'ვადები ჯერ არ არის მითითებული'}</div>`
      : dlList.map(d => {
          const days = d.date ? U.daysUntil(d.date) : null;
          const dispName = localizeDeadlineName(d.name, en);
          const isRenewable = /ტექინსპექტ|ინსპექტირ|დაზღვევ|inspection|insur/i.test(String(d.name || '')) || d.id === 'dl_insp' || d.id === 'dl_ins';
          let badgeHtml = `<button type="button" class="set-chip" style="border:none;cursor:pointer;" onclick="window.GP_APP.openDeadlineModal('${U.esc(d.id)}')">${IC.plus(11)} ${en ? 'Set' : 'მითითება'}</button>`;
          if (days !== null) {
            let bCls = 'badge-ok', bTxt = days + (en ? ' d' : ' დღე');
            if (days < 0) { bCls = 'badge-red'; bTxt = (en ? 'Expired ' : 'ვადაგასული ') + Math.abs(days) + (en ? 'd' : ' დღე'); }
            else if (days === 0) { bCls = 'badge-red'; bTxt = en ? 'Today!' : 'დღეს!'; }
            else if (days <= 25) { bCls = 'badge-warn'; bTxt = (en ? 'In ' : 'დარჩა ') + days + (en ? ' d' : ' დღე'); }
            badgeHtml = `<span class="badge ${bCls}">${bTxt}</span>`;
          }
          return `
            <div class="dl-item" style="flex-direction:column;align-items:stretch;">
              <div class="row-between" style="gap:8px;">
                <div style="min-width:0;flex:1;">
                  <div class="dl-name">${U.esc(dispName)}</div>
                  <div class="dl-sub">${d.date ? ((en ? 'Due: ' : 'ვადა: ') + U.esc(d.date)) : (en ? 'Date not set' : 'თარიღი მითითებული არ არის')}${d.note ? ' • ' + U.esc(d.note) : ''}</div>
                </div>
                <div class="dl-right">
                  ${badgeHtml}
                  <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_APP.openDeadlineModal('${U.esc(d.id)}')" aria-label="Edit">${IC.edit(13)}</button>
                </div>
              </div>
              ${isRenewable ? `
                <div class="dl-renew-row">
                  <button type="button" class="btn btn-green btn-sm" style="padding:5px 10px;font-size:11px;" onclick="window.GP_APP.renewDeadlineOneYear('${U.esc(d.id)}')">
                    ${IC.check(12)} ${en ? 'Completed (+1 Year)' : 'გავიარე (+1 წელი)'}
                  </button>
                </div>
              ` : ''}
            </div>
          `;
        }).join('');

    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.calendar(17)} ${en ? 'Calendar Deadlines' : 'კალენდარული ვადები'}</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>
      <div style="margin-bottom:10px;">${rowsHtml}</div>
      <button type="button" class="btn btn-cyan" style="width:100%;" onclick="window.GP_APP.openAddDeadlineModal()">${IC.plus(15)} ${en ? 'Add New Deadline' : 'ახალი ვადის დამატება'}</button>
      <a href="https://pti.ge" target="_blank" rel="noopener" onclick="return window.GP_APP.openExternalLink('https://pti.ge')" class="btn btn-ghost btn-sm" style="width:100%;margin-top:8px;justify-content:center;text-decoration:none;">
        ${IC.shield(13)} <span>${en ? 'Verify inspection date on pti.ge ↗' : 'ტექინსპექტირების ვადის შემოწმება (pti.ge) ↗'}</span>
      </a>
    `);
  }

  function openDeadlineModal(id) {
    const car = getActiveVehicle();
    if (!car) return;
    const d = (car.deadlines || []).find(x => x.id === id);
    if (!d) return;
    const en = isEn();
    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.calendar(17)} ${en ? 'Edit Deadline' : 'ვადის რედაქტირება'}</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_APP.openDeadlinesModal()">${IC.x(15)}</button>
      </div>
      <div class="field" style="margin-bottom:8px;">
        <label>${en ? 'Title' : 'დასახელება'}</label>
        <input type="text" id="mDlName" value="${U.esc(d.name)}" />
      </div>
      <div class="field" style="margin-bottom:8px;">
        <label>${en ? 'Renewal / Due Date' : 'თარიღი'}</label>
        <input type="date" id="mDlDate" value="${U.esc(d.date || '')}" />
      </div>
      <div class="field">
        <label>${en ? 'Note (optional)' : 'შენიშვნა (არასავალდებულო)'}</label>
        <input type="text" id="mDlNote" value="${U.esc(d.note)}" />
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-danger" style="flex:0 0 auto;" onclick="window.GP_APP.deleteDeadline('${U.esc(d.id)}')" aria-label="Delete">${IC.trash(15)}</button>
        <button type="button" class="btn btn-ghost" onclick="window.GP_APP.openDeadlinesModal()">${en ? 'Back' : 'უკან'}</button>
        <button type="button" class="btn btn-cyan" onclick="window.GP_APP.saveDeadline('${U.esc(d.id)}')">${en ? 'Save' : 'შენახვა'}</button>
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
    d.date = dt || '';
    d.note = nt;
    persist();
    renderAll();
    openDeadlinesModal();
    U.showToast(isEn() ? 'Deadline updated' : 'ვადა განახლდა');
  }

  function deleteDeadline(id) {
    const car = getActiveVehicle();
    if (!car) return;
    car.deadlines = (car.deadlines || []).filter(x => x.id !== id);
    persist();
    renderAll();
    openDeadlinesModal();
    U.showToast(isEn() ? 'Deadline deleted' : 'ვადა წაიშალა');
  }

  function openAddDeadlineModal() {
    const en = isEn();
    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.plus(16)} ${en ? 'New Calendar Deadline' : 'ახალი კალენდარული ვადა'}</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_APP.openDeadlinesModal()">${IC.x(15)}</button>
      </div>
      <div class="field" style="margin-bottom:8px;">
        <label>${en ? 'Title' : 'დასახელება'}</label>
        <input type="text" id="newDlName" placeholder="${en ? 'e.g. Car Insurance / Inspection' : 'მაგ: ავტოდაზღვევა / ტექინსპექტირება'}" />
      </div>
      <div class="field" style="margin-bottom:8px;">
        <label>${en ? 'Date' : 'თარიღი'}</label>
        <input type="date" id="newDlDate" value="${U.todayIso()}" />
      </div>
      <div class="field">
        <label>${en ? 'Note' : 'შენიშვნა'}</label>
        <input type="text" id="newDlNote" placeholder="${en ? 'Optional note' : 'არასავალდებულო შენიშვნა'}" />
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="window.GP_APP.openDeadlinesModal()">${en ? 'Back' : 'უკან'}</button>
        <button type="button" class="btn btn-green" onclick="window.GP_APP.confirmAddDeadline()">${en ? 'Add' : 'დამატება'}</button>
      </div>
    `);
  }

  function confirmAddDeadline() {
    const car = getActiveVehicle();
    if (!car) return;
    const nm = document.getElementById('newDlName').value.trim();
    const dt = document.getElementById('newDlDate').value;
    const nt = document.getElementById('newDlNote').value.trim();
    if (!nm || !dt) { U.showToast(isEn() ? 'Enter title and date' : 'მიუთითეთ დასახელება და თარიღი'); return; }
    car.deadlines = car.deadlines || [];
    car.deadlines.push({ id: U.makeId('dl'), name: nm, date: dt, note: nt });
    persist();
    renderAll();
    openDeadlinesModal();
    U.showToast(isEn() ? 'Deadline added' : 'ვადა დაემატა');
  }

  /* ==================== TRACKER CRUD & 54-PART ENGINE CATALOG PICKER ==================== */
  function openDoneModal(id) {
    const car = getActiveVehicle();
    if (!car) return;
    const t = car.trackers.find(x => x.id === id);
    if (!t) return;
    const en = isEn();
    const uLong = U.unitLong(car.unit);
    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.check(17)} ${U.esc(t.name)}</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_APP.openServiceMapModal()">${IC.x(15)}</button>
      </div>
      <p class="modal-sub">${en ? ('Will be logged at ' + U.fmtInt(car.odometer) + ' ' + uLong + ' in service history') : ('დაფიქსირდება ' + U.fmtInt(car.odometer) + ' ' + uLong + '-ზე და შეინახება ჟურნალში')}</p>
      <div class="grid-2">
        <div class="field">
          <label>${en ? 'Cost (GEL)' : 'ხარჯი (₾)'}</label>
          <input type="number" id="mDoneCost" placeholder="0" step="0.5" inputmode="decimal" />
        </div>
        <div class="field">
          <label>${en ? 'Service Center' : 'სერვისცენტრი'}</label>
          <input type="text" id="mDonePlace" placeholder="${en ? 'e.g. Tegeta / DIY' : 'მაგ: თეგეტა'}" />
        </div>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="window.GP_APP.openServiceMapModal()">${en ? 'Back' : 'უკან'}</button>
        <button type="button" class="btn btn-green" onclick="window.GP_APP.confirmDoneModal('${U.esc(t.id)}')">${en ? 'Log Service' : 'დაფიქსირება'}</button>
      </div>
    `);
  }

  function confirmDoneModal(id) {
    const car = getActiveVehicle();
    if (!car) return;
    const t = car.trackers.find(x => x.id === id);
    if (!t) return;
    const cost = parseFloat(document.getElementById('mDoneCost').value) || 0;
    const place = (document.getElementById('mDonePlace').value || '').trim() || (isEn() ? 'Service' : 'სერვისი');
    t.lastOdo = car.odometer;
    car.maintLogs.unshift({
      id: U.makeId('m'),
      date: U.todayIso(),
      title: t.name,
      cost,
      place,
      odo: car.odometer,
      note: isEn() ? 'Logged from Service Map' : 'დაფიქსირებული სერვის-რუკიდან'
    });
    persist();
    renderAll();
    openServiceMapModal();
    U.showToast(isEn() ? 'Service logged' : 'სერვისი შენახულია');
  }

  function openEditTrackerModal(id) {
    const car = getActiveVehicle();
    if (!car) return;
    const t = car.trackers.find(x => x.id === id);
    if (!t) return;
    const en = isEn();
    const uLong = U.unitLong(car.unit);
    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.edit(16)} ${en ? 'Edit Service Tracker' : 'სერვისის რედაქტირება'}</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_APP.openServiceMapModal()">${IC.x(15)}</button>
      </div>
      <div class="field" style="margin-bottom:8px;">
        <label>${en ? 'Title' : 'დასახელება'}</label>
        <input type="text" id="mEditName" value="${U.esc(t.name)}" />
      </div>
      <div class="grid-2">
        <div class="field">
          <label>${en ? 'Last Service' : 'ბოლო ცვლა'} (${uLong})</label>
          <input type="number" id="mEditLast" value="${t.lastOdo === null ? '' : t.lastOdo}" placeholder="${en ? 'Empty = unscheduled' : 'ცარიელი = დასაგეგმი'}" inputmode="numeric" />
        </div>
        <div class="field">
          <label>${en ? 'Interval' : 'ინტერვალი'} (${uLong})</label>
          <input type="number" id="mEditInt" value="${t.interval}" inputmode="numeric" />
        </div>
      </div>
      <div class="field">
        <label>${en ? 'Note' : 'შენიშვნა'}</label>
        <input type="text" id="mEditNote" value="${U.esc(t.note)}" />
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="window.GP_APP.openServiceMapModal()">${en ? 'Back' : 'უკან'}</button>
        <button type="button" class="btn btn-cyan" onclick="window.GP_APP.confirmEditTracker('${U.esc(t.id)}')">${en ? 'Save' : 'შენახვა'}</button>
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
    if (lastRaw === '') t.lastOdo = null;
    else {
      const lm = parseInt(lastRaw, 10);
      if (!isNaN(lm) && lm >= 0) t.lastOdo = lm;
    }
    if (!isNaN(intVal) && intVal > 0) t.interval = intVal;
    persist();
    renderAll();
    openServiceMapModal();
    U.showToast(isEn() ? 'Tracker updated' : 'სერვისი განახლდა');
  }

  function openDeleteTrackerModal(id) {
    const car = getActiveVehicle();
    if (!car) return;
    const t = car.trackers.find(x => x.id === id);
    if (!t) return;
    const en = isEn();
    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.trash(16)} ${en ? 'Delete Tracker' : 'სერვისის წაშლა'}</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_APP.openServiceMapModal()">${IC.x(15)}</button>
      </div>
      <p class="modal-sub">${en ? ('Remove "' + U.esc(t.name) + '"?') : ('ნამდვილად გსურთ წაშლა: „' + U.esc(t.name) + '“?')}</p>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="window.GP_APP.openServiceMapModal()">${en ? 'Back' : 'უკან'}</button>
        <button type="button" class="btn btn-danger" onclick="window.GP_APP.confirmDeleteTracker('${U.esc(t.id)}')">${en ? 'Delete' : 'წაშლა'}</button>
      </div>
    `);
  }

  function confirmDeleteTracker(id) {
    const car = getActiveVehicle();
    if (!car) return;
    car.trackers = car.trackers.filter(x => x.id !== id);
    persist();
    renderAll();
    openServiceMapModal();
    U.showToast(isEn() ? 'Deleted' : 'წაიშალა');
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
    const en = isEn();
    const eng = D.ENGINE_TYPES[car.engineType] || D.ENGINE_TYPES.petrol_na;
    const uLong = U.unitLong(car.unit);
    pickerZone = (defaultZone && ['rear', 'hood', 'brakes', 'cabin'].includes(defaultZone)) ? defaultZone : 'all';
    pickerSelectedPart = null;
    pickerCustomOpen = false;

    U.openModal(`
      <div class="modal-head">
        <div>
          <h3 class="modal-title">${IC.wrench(16)} ${en ? 'Add Service Component' : 'დეტალის დამატება'}</h3>
          <div style="font-size:11px;color:var(--accent-text);font-weight:700;margin-top:2px;">${U.esc(car.brand)} ${U.esc(car.model)} • ${U.esc(eng.label)}</div>
        </div>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_APP.openServiceMapModal()">${IC.x(15)}</button>
      </div>
      <input type="text" id="partsPickerSearch" placeholder="${en ? 'Search parts...' : 'მოძებნეთ დეტალი (მაგ: საბურავი, სვეჩები)...'}" oninput="window.GP_APP.renderPartsPickerList()" style="margin-bottom:8px;padding:9px 11px;font-size:13px;" />
      <div class="pill-scroll" id="partsPickerTabs" style="margin-bottom:8px;">
        <button type="button" class="chip ${pickerZone === 'all' ? 'active' : ''}" data-pz="all" onclick="window.GP_APP.setPartsPickerZone('all')">${en ? 'All' : 'ყველა'}</button>
        <button type="button" class="chip ${pickerZone === 'rear' ? 'active' : ''}" data-pz="rear" onclick="window.GP_APP.setPartsPickerZone('rear')">${en ? 'Chassis' : 'სავალი'}</button>
        <button type="button" class="chip ${pickerZone === 'hood' ? 'active' : ''}" data-pz="hood" onclick="window.GP_APP.setPartsPickerZone('hood')">${eng.isEv ? (en ? 'Battery' : 'ბატარეა') : (en ? 'Engine' : 'ძრავი')}</button>
        <button type="button" class="chip ${pickerZone === 'brakes' ? 'active' : ''}" data-pz="brakes" onclick="window.GP_APP.setPartsPickerZone('brakes')">${en ? 'Brakes' : 'მუხრუჭი'}</button>
        <button type="button" class="chip ${pickerZone === 'cabin' ? 'active' : ''}" data-pz="cabin" onclick="window.GP_APP.setPartsPickerZone('cabin')">${en ? 'Filters' : 'ფილტრი'}</button>
      </div>
      <div id="partsPickerList" class="parts-picker-list"></div>
      <div id="partsPickerConfirmBar" class="parts-confirm-bar" style="display:none;"></div>
      <div style="margin-top:8px;border-top:1px solid var(--hairline);padding-top:8px;">
        <button type="button" class="parts-custom-toggle" onclick="window.GP_APP.togglePartsCustomForm()">
          <span>${en ? 'Not in the list? Enter manually' : 'ვერ იპოვეთ სიაში? მიუთითეთ ხელით'}</span>
          <span id="partsCustomChev">${IC.chevDown(13)}</span>
        </button>
        <div id="partsCustomForm" style="display:none;margin-top:8px;">
          <div class="grid-2" style="margin-bottom:7px;">
            <input type="text" id="mNewSrvName" placeholder="${en ? 'Component name' : 'დეტალის დასახელება'}" />
            <input type="number" id="mNewSrvInt" placeholder="${en ? 'Interval' : 'ინტერვალი'} (${uLong})" inputmode="numeric" />
          </div>
          <div class="row" style="gap:6px;">
            <select id="mNewSrvZone" style="flex:1;">
              <option value="rear" ${pickerZone === 'rear' ? 'selected' : ''}>${en ? 'Chassis / Tires' : 'სავალი / საბურავი'}</option>
              <option value="hood" ${pickerZone === 'hood' ? 'selected' : ''}>${en ? 'Engine / Cooling' : 'ძრავი / გაგრილება'}</option>
              <option value="brakes" ${pickerZone === 'brakes' ? 'selected' : ''}>${en ? 'Brakes' : 'მუხრუჭი'}</option>
              <option value="cabin" ${pickerZone === 'cabin' ? 'selected' : ''}>${en ? 'Filters / Gearbox' : 'ფილტრი / კოლოფი'}</option>
            </select>
            <button type="button" class="btn btn-green btn-sm" style="padding:10px 14px;" onclick="window.GP_APP.confirmAddTrackerModal()">${en ? 'Add' : 'დამატება'}</button>
          </div>
        </div>
      </div>
    `);
    renderPartsPickerList();
  }

  function setPartsPickerZone(z) {
    pickerZone = z;
    document.querySelectorAll('#partsPickerTabs .chip').forEach(c => c.classList.toggle('active', c.getAttribute('data-pz') === z));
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
    const filtered = catalog.filter(p => (pickerZone === 'all' || p.zone === pickerZone) && (!q || p.name.toLowerCase().includes(q) || p.note.toLowerCase().includes(q)));

    if (filtered.length === 0) {
      listEl.innerHTML = `<div class="empty-msg" style="padding:14px 4px;">${isEn() ? 'No matches — enter manually below' : 'დეტალი ვერ მოიძებნა — გამოიყენეთ ხელით შეყვანა'}</div>`;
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
            ${exists ? `<span class="badge badge-ok" style="font-size:9.5px;padding:2px 6px;">${isEn() ? 'Added' : 'არის'}</span>` : `<span class="part-pick-int tnum">${U.fmtInt(p.interval)} ${uShort}</span>`}
          </div>
        </button>
      `;
    }).join('');
  }

  function selectCatalogPart(partId) {
    const car = getActiveVehicle();
    if (!car) return;
    const part = D.getPartsCatalogForEngine(car.engineType, car.unit).find(p => p.id === partId);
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
          <div style="font-size:10px;color:var(--muted);margin-bottom:2px;">${isEn() ? 'Interval' : 'ინტერვალი'} (${uShort})</div>
          <input type="number" id="pickerPartInt" value="${part.interval}" min="500" step="500" inputmode="numeric" style="padding:7px 9px;font-size:13.5px;font-weight:800;" />
        </div>
        <button type="button" class="btn btn-green" style="align-self:flex-end;padding:9px 16px;" onclick="window.GP_APP.confirmCatalogPart()">${IC.plus(14)} ${isEn() ? 'Add' : 'დამატება'}</button>
      </div>
    `;
  }

  function confirmCatalogPart() {
    const car = getActiveVehicle();
    if (!car || !pickerSelectedPart) return;
    const intEl = document.getElementById('pickerPartInt');
    const interval = intEl ? parseInt(intEl.value, 10) : pickerSelectedPart.interval;
    if (isNaN(interval) || interval < 100) { U.showToast(isEn() ? 'Enter valid interval' : 'მიუთითეთ სწორი ინტერვალი'); return; }
    const newId = U.makeId('t');
    car.trackers.push({ id: newId, name: pickerSelectedPart.name, interval, lastOdo: car.odometer, note: pickerSelectedPart.note, zone: pickerSelectedPart.zone });
    selectedHudZone = pickerSelectedPart.zone;
    selectedHudTrackerId = newId;
    pickerSelectedPart = null;
    persist();
    renderAll();
    openServiceMapModal();
    U.showToast(isEn() ? 'Added to Service Map' : 'დაემატა სერვის-რუკაში');
  }

  function confirmAddTrackerModal() {
    const car = getActiveVehicle();
    if (!car) return;
    const name = (document.getElementById('mNewSrvName') || {}).value ? document.getElementById('mNewSrvName').value.trim() : '';
    const interval = parseInt((document.getElementById('mNewSrvInt') || {}).value, 10);
    const zone = (document.getElementById('mNewSrvZone') || {}).value || 'rear';
    if (!name || isNaN(interval) || interval <= 0) { U.showToast(isEn() ? 'Enter title and interval' : 'შეავსეთ დასახელება და ინტერვალი'); return; }
    const newId = U.makeId('t');
    car.trackers.push({ id: newId, name, interval, lastOdo: car.odometer, note: isEn() ? 'Custom service' : 'პირადი სერვისი', zone });
    selectedHudZone = zone;
    selectedHudTrackerId = newId;
    persist();
    renderAll();
    openServiceMapModal();
    U.showToast(isEn() ? 'Tracker added' : 'სერვისი დაემატა');
  }

  /* ==================== TAB 2: FUEL PRICES, AUTO-LITERS & EDITABLE REFUELS ==================== */
  function setFuelMode(mode) {
    state.fuelCalc.mode = mode === 'self' ? 'self' : 'std';
    persist();
    renderFuelTab();
  }

  function getFullTankGel(car) {
    const refP = window.GP_PRICES.getReferenceUnitPrice(car);
    const eng = D.ENGINE_TYPES[car.engineType] || D.ENGINE_TYPES.petrol_na;
    const tankCap = eng.isEv ? 65 : (car.engineType === 'lpg' ? 45 : 52);
    return Math.max(40, Math.round((tankCap * refP) / 5) * 5);
  }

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

  function refreshStationsOnly() {
    const car = getActiveVehicle();
    if (!car) return;
    const stats = window.GP_CHARTS.computeRealConsumption(car);
    const hero = document.getElementById('cheapestHeroBox');
    if (hero) hero.innerHTML = window.GP_PRICES.buildCheapestHeroHtml(car, stats.avg);
    const box = document.getElementById('stationsCompareBox');
    if (box) box.innerHTML = window.GP_PRICES.buildStationsListHtml(car, stats.avg);
  }

  function markFillLitersManual() {
    fillLitersManual = true;
  }

  function getStationOptionsForCar(car, existingStation) {
    const en = isEn();
    const eng = car ? (D.ENGINE_TYPES[car.engineType] || D.ENGINE_TYPES.petrol_na) : D.ENGINE_TYPES.petrol_na;
    const opts = [];
    if (eng.isEv && window.GP_PRICES && Array.isArray(window.GP_PRICES.EV_CHARGERS)) {
      window.GP_PRICES.EV_CHARGERS.forEach(c => {
        opts.push({ value: c.name, label: en ? c.nameEn : c.name });
      });
    } else {
      ['Connect', 'Portal', 'Rompetrol', 'Gulf', 'Socar', 'Wissol', 'Lukoil'].forEach(s => {
        opts.push({ value: s, label: s });
      });
    }
    opts.push({ value: 'სხვა', label: en ? 'Other' : 'სხვა' });
    if (existingStation && !opts.some(o => o.value === existingStation)) {
      opts.unshift({ value: existingStation, label: existingStation });
    }
    return opts;
  }

  function onFillInputAutoCalc() {
    const car = getActiveVehicle();
    if (!car) return;
    const stEl = document.getElementById('fillStation');
    const gelEl = document.getElementById('fillGel');
    const litEl = document.getElementById('fillLiters');
    const hintEl = document.getElementById('fillAutoPriceHint');
    if (!stEl || !gelEl || !litEl) return;

    const eng = D.ENGINE_TYPES[car.engineType] || D.ENGINE_TYPES.petrol_na;
    const stName = stEl.value;
    const unitP = eng.isEv
      ? ((window.GP_PRICES.getEvChargerUnitPrice && window.GP_PRICES.getEvChargerUnitPrice(stName)) || window.GP_PRICES.getReferenceUnitPrice(car))
      : window.GP_PRICES.getStationUnitPrice(stName, state.fuelCalc.grade, state.fuelCalc.mode);

    const gel = parseFloat(gelEl.value);
    if (unitP && unitP > 0) {
      if (hintEl) {
        hintEl.textContent = (isEn() ? 'Live tariff: ' : 'მიმდინარე ტარიფი: ') + unitP.toFixed(2) + (eng.isEv ? ' ₾/kWh' : ' ₾/ლ');
      }
      if (!fillLitersManual && !isNaN(gel) && gel > 0) {
        litEl.value = (gel / unitP).toFixed(2);
      }
    } else if (hintEl) {
      hintEl.textContent = '';
    }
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
      U.showToast(isEn() ? 'Enter amount and quantity' : 'მიუთითეთ თანხა და რაოდენობა');
      return;
    }
    if (odo > car.odometer) {
      car.odometer = odo;
      car.odometerExact = odo;
    }
    car.fuelLogs.unshift({
      id: U.makeId('f'),
      date: U.todayIso(),
      createdAt: Date.now(),
      odo,
      liters: Number(liters.toFixed(2)),
      gel: Number(gel.toFixed(2)),
      station,
      full
    });
    document.getElementById('fillLiters').value = '';
    document.getElementById('fillGel').value = '';
    fillLitersManual = false;
    if (window.GP_GPS && typeof window.GP_GPS.recomputeAutoLearning === 'function') {
      window.GP_GPS.recomputeAutoLearning(car);
    }
    persist();
    renderAll();
    U.showToast(isEn() ? 'Refuel saved' : 'ჩასხმა შენახულია');
  }

  function openEditFuelModal(id) {
    const car = getActiveVehicle();
    if (!car) return;
    const f = (car.fuelLogs || []).find(x => x.id === id);
    if (!f) return;
    const en = isEn();
    const stOpts = getStationOptionsForCar(car, f.station);
    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.edit(16)} ${en ? 'Edit Refuel Record' : 'ჩასხმის რედაქტირება'}</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>
      <div class="grid-2">
        <div class="field">
          <label>${en ? 'Date' : 'თარიღი'}</label>
          <input type="date" id="efDate" value="${U.esc(f.date)}" />
        </div>
        <div class="field">
          <label>${en ? 'Station' : 'სადგური'}</label>
          <select id="efStation">
            ${stOpts.map(o => `<option value="${U.esc(o.value)}" ${f.station === o.value ? 'selected' : ''}>${U.esc(o.label)}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label>${en ? 'Paid (GEL)' : 'თანხა (₾)'}</label>
          <input type="number" id="efGel" value="${f.gel}" step="0.01" inputmode="decimal" />
        </div>
        <div class="field">
          <label>${en ? 'Quantity' : 'რაოდენობა'}</label>
          <input type="number" id="efLiters" value="${f.liters}" step="0.01" inputmode="decimal" />
        </div>
      </div>
      <div class="field" style="margin-bottom:10px;">
        <label>${en ? 'Odometer' : 'ოდომეტრი'}</label>
        <input type="number" id="efOdo" value="${f.odo}" inputmode="numeric" />
      </div>
      <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;color:var(--text-soft);margin-bottom:6px;cursor:pointer;">
        <input type="checkbox" id="efFull" ${f.full ? 'checked' : ''} style="width:18px;height:18px;" />
        <span>${en ? 'Full tank' : 'სრული ავზი'}</span>
      </label>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="window.GP_UTILS.closeModal()">${en ? 'Cancel' : 'გაუქმება'}</button>
        <button type="button" class="btn btn-cyan" onclick="window.GP_APP.saveEditedFuelLog('${U.esc(f.id)}')">${en ? 'Save' : 'შენახვა'}</button>
      </div>
    `);
  }

  function saveEditedFuelLog(id) {
    const car = getActiveVehicle();
    if (!car) return;
    const f = (car.fuelLogs || []).find(x => x.id === id);
    if (!f) return;
    const gel = parseFloat(document.getElementById('efGel').value);
    const liters = parseFloat(document.getElementById('efLiters').value);
    if (isNaN(gel) || gel <= 0 || isNaN(liters) || liters <= 0) {
      U.showToast(isEn() ? 'Enter valid amount and quantity' : 'მიუთითეთ სწორი თანხა და რაოდენობა');
      return;
    }
    f.date = document.getElementById('efDate').value || f.date;
    f.station = document.getElementById('efStation').value || f.station;
    f.gel = Number(gel.toFixed(2));
    f.liters = Number(liters.toFixed(2));
    f.odo = parseInt(document.getElementById('efOdo').value, 10) || f.odo;
    f.full = document.getElementById('efFull').checked;
    if (window.GP_GPS && typeof window.GP_GPS.recomputeAutoLearning === 'function') {
      window.GP_GPS.recomputeAutoLearning(car);
    }
    U.closeModal();
    persist();
    renderAll();
    U.showToast(isEn() ? 'Refuel updated' : 'ჩასხმა განახლდა');
  }

  function deleteFillUp(id) {
    const car = getActiveVehicle();
    if (!car) return;
    car.fuelLogs = car.fuelLogs.filter(x => x.id !== id);
    if (window.GP_GPS && typeof window.GP_GPS.recomputeAutoLearning === 'function') {
      window.GP_GPS.recomputeAutoLearning(car);
    }
    persist();
    renderAll();
    U.showToast(isEn() ? 'Deleted' : 'წაიშალა');
  }

  function renderFuelTab() {
    const car = getActiveVehicle();
    if (!car) return;
    const en = isEn();
    const eng = D.ENGINE_TYPES[car.engineType] || D.ENGINE_TYPES.petrol_na;
    const uShort = U.unitShort(car.unit);
    const stats = window.GP_CHARTS.computeRealConsumption(car);
    const pData = window.GP_PRICES.getPriceData();
    const activeCons = window.GP_PRICES.getActiveConsumption(car, stats.avg);

    setFuelSubTab(fuelSubTab);

    const gradeRow = document.getElementById('fuelGradeRow');
    if (gradeRow) {
      if (eng.isEv) {
        gradeRow.style.display = 'none';
      } else {
        gradeRow.style.display = 'flex';
        gradeRow.innerHTML = Object.entries(window.GP_PRICES.FUEL_GRADES).map(([gk, gv]) =>
          `<button type="button" class="chip ${state.fuelCalc.grade === gk ? 'active' : ''}" onclick="window.GP_APP.setFuelGrade('${gk}')">${U.esc(en ? gv.labelEn : gv.label)}</button>`
        ).join('');
      }
    }

    const modeBar = document.getElementById('fuelModeBar');
    if (modeBar) modeBar.style.display = eng.isEv ? 'none' : 'flex';
    const isSelf = state.fuelCalc.mode === 'self';
    const btnStd = document.getElementById('fuelModeStd');
    const btnSelf = document.getElementById('fuelModeSelf');
    if (btnStd) btnStd.classList.toggle('active', !isSelf);
    if (btnSelf) btnSelf.classList.toggle('active', isSelf);

    const syncBtn = document.getElementById('syncPricesBtn');
    if (syncBtn && !syncBtn.disabled) syncBtn.innerHTML = IC.refresh(13) + (en ? ' Refresh' : ' განახლება');

    // Immediate Cheapest Station Hero Card
    const heroBox = document.getElementById('cheapestHeroBox');
    if (heroBox) heroBox.innerHTML = window.GP_PRICES.buildCheapestHeroHtml(car, stats.avg);

    // Compact Budget Strip (50 ₾ / 100 ₾ / Full Tank + editable amount + inline consumption)
    const fullGel = getFullTankGel(car);
    const presetsEl = document.getElementById('budgetPresetsRow');
    if (presetsEl) {
      const curB = Number(state.fuelCalc.budgetGel || 50);
      presetsEl.innerHTML = `
        <button type="button" class="chip ${curB === 50 ? 'active' : ''}" onclick="window.GP_APP.setBudgetGel(50, true)">50 ₾</button>
        <button type="button" class="chip ${curB === 100 ? 'active' : ''}" onclick="window.GP_APP.setBudgetGel(100, true)">100 ₾</button>
        <button type="button" class="chip ${curB === fullGel ? 'active' : ''}" onclick="window.GP_APP.setBudgetGel(${fullGel}, true)">${en ? 'Full Tank' : 'სრული ავზი'}</button>
      `;
    }
    const budgetInp = document.getElementById('calcBudgetGel');
    if (budgetInp && document.activeElement !== budgetInp) budgetInp.value = state.fuelCalc.budgetGel;

    const metaLine = document.getElementById('pricesMetaLine');
    if (metaLine) metaLine.innerHTML = (en ? 'Updated: ' : 'განახლება: ') + '<strong>' + U.esc(pData.updatedAt || '—') + '</strong>';

    const inlineConsBtn = document.getElementById('fuelInlineConsBtn');
    if (inlineConsBtn) inlineConsBtn.innerHTML = IC.gauge(11) + ' ' + activeCons.toFixed(1) + ' ' + (eng.isEv ? (en ? 'kWh' : 'კვტ') : (en ? 'L/100' : 'ლ/100'));

    const cardsBtn = document.getElementById('myCardsBtn');
    if (cardsBtn) {
      cardsBtn.style.display = eng.isEv ? 'none' : 'inline-flex';
      const cnt = window.GP_PRICES.countActiveCardDiscounts();
      cardsBtn.innerHTML = IC.tag(11) + (cnt > 0 ? ((en ? ' Cards (' : ' ბარათები (') + cnt + ')') : (en ? ' Cards' : ' ბარათები'));
    }

    const stBox = document.getElementById('stationsCompareBox');
    if (stBox) stBox.innerHTML = window.GP_PRICES.buildStationsListHtml(car, stats.avg);

    // Refuels Sub-Tab
    const fillTitle = document.getElementById('fillFormTitle');
    if (fillTitle) fillTitle.textContent = eng.isEv ? (en ? 'Log Charging Session' : 'დატენვის აღრიცხვა') : (en ? 'Log Refuel' : 'საწვავის ჩასხმის აღრიცხვა');
    const fillOdoLbl = document.getElementById('fillOdoLbl');
    if (fillOdoLbl) fillOdoLbl.textContent = (en ? 'Odometer (' : 'ოდომეტრი (') + U.unitLong(car.unit) + ')';
    const fillOdo = document.getElementById('fillOdo');
    if (fillOdo) fillOdo.placeholder = car.odometer;
    const fillQtyLbl = document.getElementById('fillQtyLbl');
    if (fillQtyLbl) fillQtyLbl.textContent = eng.isEv ? (en ? 'Energy (kWh)' : 'ენერგია (კვტ·სთ)') : (en ? 'Liters (L) • Auto' : 'ლიტრაჟი (ლ) • ავტო');
    const fillStSel = document.getElementById('fillStation');
    if (fillStSel) {
      const prevSt = fillStSel.value;
      const stOpts = getStationOptionsForCar(car, null);
      fillStSel.innerHTML = stOpts.map(o => `<option value="${U.esc(o.value)}">${U.esc(o.label)}</option>`).join('');
      if (prevSt && stOpts.some(o => o.value === prevSt)) {
        fillStSel.value = prevSt;
      } else if (eng.isEv) {
        const defEv = stOpts.find(o => o.value.includes('Electrify') || o.value.includes('E-Space'));
        if (defEv) fillStSel.value = defEv.value;
      }
      onFillInputAutoCalc();
    }

    const thisMonthPrefix = U.todayIso().slice(0, 7);
    const monthFuelGel = (car.fuelLogs || [])
      .filter(f => String(f.date || '').startsWith(thisMonthPrefix))
      .reduce((acc, f) => acc + Number(f.gel || 0), 0);
    const mTot = document.getElementById('fuelMonthTotal');
    if (mTot) mTot.textContent = (en ? 'This month: ' : 'ამ თვეში: ') + U.fmtGel(monthFuelGel);
    const rAvg = document.getElementById('realAvgFuel');
    if (rAvg) rAvg.textContent = stats.avg ? ((en ? 'Avg: ' : 'საშ: ') + stats.avg.toFixed(1) + ' ' + eng.unitLabel) : '';

    // Live SVG Charts via GP_CHARTS
    const consChartBox = document.getElementById('fuelConsChartBox');
    if (consChartBox) consChartBox.innerHTML = window.GP_CHARTS.renderConsumptionSvg(stats.points, eng.unitLabel);
    const expChartBox = document.getElementById('fuelExpenseChartBox');
    if (expChartBox) expChartBox.innerHTML = window.GP_CHARTS.renderMonthlyExpensesHtml(car);

    const listEl = document.getElementById('fillLogList');
    if (listEl) {
      if (!car.fuelLogs || car.fuelLogs.length === 0) {
        listEl.innerHTML = `<div class="empty-msg">${en ? 'No refuel records yet — log 2 full tanks to measure real consumption' : 'ჩასხმების ისტორია ცარიელია'}</div>`;
      } else {
        listEl.innerHTML = car.fuelLogs.map(f => {
          const ppl = f.liters > 0 ? (f.gel / f.liters).toFixed(2) : '0.00';
          const rr = stats.rates[f.id];
          const qtyUnit = eng.isEv ? (en ? 'kWh' : 'კვტ·სთ') : (en ? 'L' : 'ლ');
          const rrTxt = rr ? (' • <strong style="color:var(--green-text);">' + rr.per100.toFixed(1) + ' ' + eng.unitLabel + '</strong>') : '';
          return `
            <div class="list-item">
              <div style="min-width:0;flex:1;">
                <div class="list-main">${U.esc(f.station)} • ${f.liters} ${qtyUnit} (${ppl} ₾)</div>
                <div class="list-sub">${U.esc(f.date)} • ${U.fmtInt(f.odo)} ${uShort}${rrTxt}</div>
              </div>
              <div class="list-right">
                <span style="color:var(--accent-text);">${U.fmtGel(f.gel)}</span>
                <button type="button" class="btn btn-ghost btn-sm" style="padding:5px 7px;" onclick="window.GP_APP.openEditFuelModal('${U.esc(f.id)}')" aria-label="Edit">${IC.edit(13)}</button>
                <button type="button" class="btn btn-danger btn-sm" style="padding:5px 7px;" onclick="window.GP_APP.deleteFillUp('${U.esc(f.id)}')" aria-label="Delete">${IC.trash(13)}</button>
              </div>
            </div>
          `;
        }).join('');
      }
    }
    onFillInputAutoCalc();
  }

  /* ==================== "+" QUICK TOOLS ACTION SHEET ==================== */
  function openQuickToolsSheet() {
    const en = isEn();
    const tools = [
      {
        ico: IC.fuel(17),
        title: en ? 'Quick Refuel' : 'სწრაფი ჩასხმა',
        sub: en ? 'Log refuel with automatic liter calculation' : 'საწვავის ჩასხმის აღრიცხვა ავტომატური ლიტრაჟით',
        act: "window.GP_UTILS.closeModal(); window.GP_APP.switchTab('fuel'); window.GP_APP.setFuelSubTab('refuels'); setTimeout(()=>{ const el=document.getElementById('fillGel'); if(el) el.focus(); }, 120);"
      },
      {
        ico: IC.calendar(17),
        title: en ? 'Calendar Deadlines (Inspection & Insurance)' : 'კალენდარული ვადები (ტექინსპექტირება და დაზღვევა)',
        sub: en ? 'Manage due dates, 1-tap +1 year renewal & pti.ge check' : 'ვადების კონტროლი, 1-კლიკით +1 წლით განახლება და pti.ge',
        act: 'window.GP_APP.openDeadlinesModal()'
      },
      {
        ico: IC.activity(17),
        title: en ? 'Diagnostics & Error Codes' : 'დიაგნოსტიკა და შეცდომის კოდები',
        sub: en ? '199 OBD-II codes, warning lights & notes' : '199 OBD-II კოდი, დაფის ნათურები და ჩანიშვნები',
        act: 'window.GP_APP.openDiagnosticsModal()'
      },
      {
        ico: IC.file(17),
        title: en ? 'Service Log & PDF Export' : 'სერვისის ჟურნალი და PDF ამონაწერი',
        sub: en ? 'Maintenance history & shareable PDF report' : 'ჩატარებული სამუშაოების ისტორია და PDF დოკუმენტი',
        act: 'window.GP_APP.openServiceLogModal()'
      },
      {
        ico: IC.shield(17),
        title: en ? 'Vehicle Passport' : 'ავტომობილის პასპორტი',
        sub: en ? 'Engine oil spec, tire pressure, coolant & VIN' : 'ძრავის ზეთი, საბურავების წნევა, ანტიფრიზი და VIN',
        act: 'window.GP_APP.openVehiclePassportModal()'
      },
      {
        ico: IC.qr(17),
        title: en ? 'Parking QR Card' : 'პარკირების QR ბარათი',
        sub: en ? 'Let drivers reach you without exposing your phone number' : 'დაგიკავშირდნენ ტელეფონის ნომრის გასაჯაროების გარეშე',
        act: 'window.GP_APP.openQrCardModal()'
      },
      {
        ico: IC.book(17),
        title: en ? 'Driver Guides' : 'მძღოლის გზამკვლევი',
        sub: en ? 'Offline illustrated roadside instructions' : 'ოფლაინ ილუსტრირებული საგზაო ინსტრუქციები',
        act: 'window.GP_APP.openDriverGuidesModal()'
      },
      {
        ico: IC.battery(17),
        title: en ? 'Utilities (12V Battery & MPG)' : 'დამხმარე ინსტრუმენტები',
        sub: en ? '12V battery voltage tester & MPG ↔ L/100 converter' : '12V აკუმულატორის ტესტერი და MPG ↔ ლ/100 კონვერტერი',
        act: 'window.GP_APP.openUtilitiesModal()'
      }
    ];

    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.sparkles(17)} ${en ? 'Quick Tools' : 'სწრაფი ინსტრუმენტები'}</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>
      <div class="quick-tools-list">
        ${tools.map(t => `
          <button type="button" class="quick-tool-row" onclick="${t.act}">
            <span class="quick-tool-ico">${t.ico}</span>
            <div style="min-width:0;flex:1;">
              <div class="quick-tool-title">${U.esc(t.title)}</div>
              <div class="quick-tool-sub">${U.esc(t.sub)}</div>
            </div>
            <span style="color:var(--muted);font-size:15px;">›</span>
          </button>
        `).join('')}
      </div>
    `);
  }

  /* ==================== QUICK TOOL MODALS (DIAGNOSTICS, SERVICE LOG, PASSPORT, QR, GUIDES, UTILITIES) ==================== */
  function openDiagnosticsModal(sub) {
    if (sub) diagSubTab = sub;
    const en = isEn();
    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.activity(17)} ${en ? 'Diagnostics & Error Codes' : 'დიაგნოსტიკა და შეცდომის კოდები'}</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>
      <div class="seg-bar" style="margin-bottom:10px;">
        <button type="button" class="seg-btn ${diagSubTab === 'obd' ? 'active' : ''}" onclick="window.GP_APP.openDiagnosticsModal('obd')">OBD-II (${D.OBD_DB.length})</button>
        <button type="button" class="seg-btn ${diagSubTab === 'lights' ? 'active' : ''}" onclick="window.GP_APP.openDiagnosticsModal('lights')">${en ? 'Warning Lights' : 'დაფის ნათურები'}</button>
        <button type="button" class="seg-btn ${diagSubTab === 'notes' ? 'active' : ''}" onclick="window.GP_APP.openDiagnosticsModal('notes')">${en ? 'My Notes' : 'ჩანიშვნები'}</button>
      </div>
      <div id="diagModalBody"></div>
    `);
    renderDiagnosticsModalBody();
  }

  function renderDiagnosticsModalBody() {
    const body = document.getElementById('diagModalBody');
    const car = getActiveVehicle();
    if (!body || !car) return;
    const en = isEn();

    if (diagSubTab === 'obd') {
      // OBD search input is IMMEDIATELY open at the top — never hidden in an accordion!
      body.innerHTML = `
        <input type="text" id="obdSearch" placeholder="${en ? 'Search code (e.g. P0420, P0300) or EVAP, turbo...' : 'ჩაწერეთ კოდი (მაგ: P0420, P0300) ან EVAP, ტურბო, ჰიბრიდი...'}" oninput="window.GP_APP.renderObdDb()" style="margin-bottom:8px;" />
        <div class="pill-scroll" id="obdFilterChips" style="margin-bottom:8px;">
          <button type="button" class="chip active" onclick="window.GP_APP.quickObd('', this)">${en ? 'All' : 'ყველა'}</button>
          <button type="button" class="chip" onclick="window.GP_APP.quickObd('აალება', this)">${en ? 'Ignition' : 'აალება'}</button>
          <button type="button" class="chip" onclick="window.GP_APP.quickObd('EVAP', this)">EVAP</button>
          <button type="button" class="chip" onclick="window.GP_APP.quickObd('ტურბო', this)">${en ? 'Turbo' : 'ტურბო'}</button>
          <button type="button" class="chip" onclick="window.GP_APP.quickObd('ჰიბრიდი', this)">${en ? 'Hybrid' : 'ჰიბრიდი'}</button>
          <button type="button" class="chip" onclick="window.GP_APP.quickObd('კოლოფი', this)">${en ? 'Gearbox' : 'კოლოფი'}</button>
          <button type="button" class="chip" onclick="window.GP_APP.quickObd('დიზელი', this)">${en ? 'Diesel' : 'დიზელი'}</button>
          <button type="button" class="chip" onclick="window.GP_APP.quickObd('ABS', this)">ABS</button>
        </div>
        <div id="obdDbList" style="max-height:360px;overflow-y:auto;"></div>
      `;
      renderObdDb();
      return;
    }

    if (diagSubTab === 'lights') {
      body.innerHTML = `
        <div class="dash-grid" id="dashIconGrid"></div>
        <div class="dash-detail" id="dashIconDetail"></div>
      `;
      renderDashIcons();
      return;
    }

    // Editable My OBD Notes
    const uShort = U.unitShort(car.unit);
    const notesHtml = (!car.obdLogs || car.obdLogs.length === 0)
      ? `<div class="empty-msg">${en ? 'No saved diagnostic notes' : 'დიაგნოსტიკის ჩანიშვნები ცარიელია'}</div>`
      : car.obdLogs.map(o => `
          <div class="list-item">
            <div style="min-width:0;flex:1;">
              <div class="list-main" style="${o.fixed ? 'text-decoration:line-through;opacity:0.55;' : ''}">
                <span style="color:var(--accent-text);font-family:monospace;">${U.esc(o.code)}</span>${o.note ? ' — ' + U.esc(o.note) : ''}
              </div>
              <div class="list-sub">${U.esc(o.date)} • ${U.fmtInt(o.odo)} ${uShort} • ${o.fixed ? (en ? 'Resolved' : 'აღმოფხვრილია') : (en ? 'Active' : 'აქტიური')}</div>
            </div>
            <div class="list-right">
              <button type="button" class="btn btn-ghost btn-sm" style="padding:5px 7px;" onclick="window.GP_APP.openEditObdModal('${U.esc(o.id)}')" aria-label="Edit">${IC.edit(13)}</button>
              <button type="button" class="btn btn-ghost btn-sm" style="padding:5px 7px;" onclick="window.GP_APP.toggleObdFixed('${U.esc(o.id)}')" aria-label="Toggle">${o.fixed ? IC.rotateCcw(13) : IC.check(13)}</button>
              <button type="button" class="btn btn-danger btn-sm" style="padding:5px 7px;" onclick="window.GP_APP.deleteMyObd('${U.esc(o.id)}')" aria-label="Delete">${IC.trash(13)}</button>
            </div>
          </div>
        `).join('');

    body.innerHTML = `
      <div class="grid-2" style="margin-bottom:8px;">
        <input type="text" id="myObdCode" placeholder="${en ? 'Code (e.g. P0456)' : 'კოდი (მაგ: P0456)'}" />
        <input type="text" id="myObdNote" placeholder="${en ? 'Symptom / note' : 'სიმპტომი / შენიშვნა'}" />
      </div>
      <button type="button" class="btn btn-cyan btn-sm" style="width:100%;margin-bottom:10px;" onclick="window.GP_APP.addMyObd()">${en ? 'Add Note' : 'ჩანიშვნის დამატება'}</button>
      <div style="max-height:280px;overflow-y:auto;">${notesHtml}</div>
    `;
  }

  function selectDashIcon(key) {
    selectedDashIcon = selectedDashIcon === key ? null : key;
    renderDashIcons();
  }

  function renderDashIcons() {
    const car = getActiveVehicle();
    const grid = document.getElementById('dashIconGrid');
    if (!grid || !car) return;
    const keys = D.getDashIconsForVehicle(car);
    if (selectedDashIcon && !keys.includes(selectedDashIcon)) selectedDashIcon = null;

    grid.innerHTML = keys.map(k => {
      const it = D.WARN_ICONS[k];
      return `<button type="button" class="dash-tile ${selectedDashIcon === k ? 'selected' : ''}" onclick="window.GP_APP.selectDashIcon('${k}')">${it.svg}<span class="d-lbl">${U.esc(it.short)}</span></button>`;
    }).join('');

    const det = document.getElementById('dashIconDetail');
    if (!det) return;
    if (!selectedDashIcon) { det.classList.remove('show'); det.innerHTML = ''; return; }
    const cur = D.WARN_ICONS[selectedDashIcon];
    const bCls = cur.urgency === 'red' ? 'badge-red' : (cur.urgency === 'warn' ? 'badge-warn' : 'badge-ok');
    det.style.borderLeftColor = cur.urgency === 'red' ? 'var(--red)' : (cur.urgency === 'warn' ? 'var(--amber)' : 'var(--green)');
    det.innerHTML = `
      <div class="dash-detail-head">
        <div class="row" style="gap:10px;min-width:0;">
          <div class="dash-detail-icon">${cur.svg}</div>
          <div style="min-width:0;">
            <div style="font-size:13.5px;font-weight:800;margin-bottom:4px;">${U.esc(cur.title)}</div>
            <span class="badge ${bCls}">${U.esc(cur.urgencyText)}</span>
          </div>
        </div>
        <button type="button" class="btn btn-ghost btn-sm" style="padding:5px 7px;" onclick="window.GP_APP.selectDashIcon('${selectedDashIcon}')">${IC.x(14)}</button>
      </div>
      <div style="font-size:12.5px;color:var(--text-soft);line-height:1.5;">${U.esc(cur.desc)}</div>
    `;
    det.classList.add('show');
  }

  function toggleObdCode(code) {
    openObdCode = openObdCode === code ? null : code;
    renderObdDb();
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

  function renderObdDb() {
    const en = isEn();
    const inp = document.getElementById('obdSearch');
    const qRaw = (inp ? inp.value : '').trim().toLowerCase();
    const enAliases = {
      ignition: 'აალება', misfire: 'აალება', coil: 'ბაბინ', spark: 'სვეჩ',
      turbo: 'ტურბო', boost: 'ტურბო', hybrid: 'ჰიბრიდი', gearbox: 'კოლოფი',
      transmission: 'კოლოფი', diesel: 'დიზელი', fuel: 'საწვავ', brake: 'სამუხრუჭე',
      coolant: 'გაგრილ', oil: 'ზეთ', catalyst: 'კატალიზ', battery: 'ბატარე'
    };
    const qAlt = enAliases[qRaw] || '';
    const obdEnMap = D.OBD_EN || {};
    const catEnMap = D.OBD_CAT_EN || {};
    const list = D.OBD_DB.filter(item => {
      if (!qRaw) return true;
      const enEntry = obdEnMap[item.code];
      const enBlob = enEntry ? (enEntry[0] + ' ' + enEntry[1] + ' ' + (enEntry[3] || []).join(' ') + ' ' + (enEntry[4] || '')) : '';
      const hay = (item.code + ' ' + item.cat + ' ' + (catEnMap[item.cat] || '') + ' ' + item.title + ' ' + item.causes.join(' ') + ' ' + item.diy + ' ' + enBlob).toLowerCase();
      return hay.includes(qRaw) || (qAlt && hay.includes(qAlt));
    });
    const container = document.getElementById('obdDbList');
    if (!container) return;
    if (list.length === 0) {
      container.innerHTML = `<div class="empty-msg">${en ? 'Code not found — add it under My Notes' : 'კოდი ვერ მოიძებნა — შეგიძლიათ შეინახოთ „ჩანიშვნებში“'}</div>`;
      return;
    }
    const shown = (!qRaw && list.length > 25) ? list.slice(0, 25) : list;
    container.innerHTML = shown.map(item => {
      const opened = openObdCode === item.code;
      const bCls = item.urgency === 'red' ? 'badge-red' : (item.urgency === 'warn' ? 'badge-warn' : 'badge-ok');
      const iconsHtml = opened ? (item.icons || ['cel']).map(ik => {
        const ic = D.WARN_ICONS[ik];
        return ic ? `<div class="obd-icon-chip">${ic.svg}</div>` : '';
      }).join('') : '';
      const enRec = en ? obdEnMap[item.code] : null;
      const dispCat = en ? (catEnMap[item.cat] || item.cat) : item.cat;
      const dispTitle = enRec ? enRec[0] : item.title;
      const dispUrg = enRec ? enRec[1] : item.urgencyText;
      const dispLights = enRec ? enRec[2] : item.lightsText;
      const dispCauses = enRec ? enRec[3] : item.causes;
      const dispDiy = enRec ? enRec[4] : item.diy;
      return `
        <div class="obd-acc">
          <button type="button" class="obd-acc-btn" onclick="window.GP_APP.toggleObdCode('${U.esc(item.code)}')">
            <div style="min-width:0;flex:1;">
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <span class="obd-code">${U.esc(item.code)}</span>
                <span style="font-size:11px;color:var(--muted);font-weight:600;">${U.esc(dispCat)}</span>
                <span class="badge ${bCls}" style="padding:2px 7px;font-size:10.5px;">${U.esc(dispUrg)}</span>
              </div>
              <div class="obd-title">${U.esc(dispTitle)}</div>
            </div>
            <span style="color:var(--muted);flex-shrink:0;">${opened ? IC.chevUp(16) : IC.chevDown(16)}</span>
          </button>
          ${opened ? `
            <div class="obd-acc-body">
              <div class="obd-lights-bar"><div class="obd-icons-group">${iconsHtml}</div><div class="obd-lights-txt">${dispLights}</div></div>
              <ol class="obd-list">${dispCauses.map(c => '<li>' + U.esc(c) + '</li>').join('')}</ol>
              <div class="obd-diy"><strong>${en ? 'Check:' : 'შემოწმება:'}</strong> ${U.esc(dispDiy)}</div>
            </div>
          ` : ''}
        </div>
      `;
    }).join('');
  }

  function addMyObd() {
    const car = getActiveVehicle();
    if (!car) return;
    const cEl = document.getElementById('myObdCode');
    const nEl = document.getElementById('myObdNote');
    const code = cEl.value.trim().toUpperCase();
    const note = nEl.value.trim();
    if (!code && !note) { U.showToast(isEn() ? 'Enter code or symptom' : 'მიუთითეთ კოდი ან სიმპტომი'); return; }
    car.obdLogs.unshift({ id: U.makeId('o'), date: U.todayIso(), odo: car.odometer, code: code || (isEn() ? 'Note' : 'სიმპტომი'), note, fixed: false });
    persist();
    renderDiagnosticsModalBody();
    U.showToast(isEn() ? 'Saved' : 'შენახულია');
  }

  function openEditObdModal(id) {
    const car = getActiveVehicle();
    if (!car) return;
    const o = (car.obdLogs || []).find(x => x.id === id);
    if (!o) return;
    const en = isEn();
    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.edit(16)} ${en ? 'Edit Diagnostic Note' : 'ჩანიშვნის რედაქტირება'}</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_APP.openDiagnosticsModal('notes')">${IC.x(15)}</button>
      </div>
      <div class="field" style="margin-bottom:8px;">
        <label>${en ? 'Error Code' : 'შეცდომის კოდი'}</label>
        <input type="text" id="eoCode" value="${U.esc(o.code)}" style="text-transform:uppercase;font-family:monospace;" />
      </div>
      <div class="field" style="margin-bottom:8px;">
        <label>${en ? 'Symptom / Note' : 'სიმპტომი / შენიშვნა'}</label>
        <input type="text" id="eoNote" value="${U.esc(o.note)}" />
      </div>
      <div class="grid-2">
        <div class="field"><label>${en ? 'Date' : 'თარიღი'}</label><input type="date" id="eoDate" value="${U.esc(o.date)}" /></div>
        <div class="field"><label>${en ? 'Odometer' : 'ოდომეტრი'}</label><input type="number" id="eoOdo" value="${o.odo}" inputmode="numeric" /></div>
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="window.GP_APP.openDiagnosticsModal('notes')">${en ? 'Back' : 'უკან'}</button>
        <button type="button" class="btn btn-cyan" onclick="window.GP_APP.saveEditedObdLog('${U.esc(o.id)}')">${en ? 'Save' : 'შენახვა'}</button>
      </div>
    `);
  }

  function saveEditedObdLog(id) {
    const car = getActiveVehicle();
    if (!car) return;
    const o = (car.obdLogs || []).find(x => x.id === id);
    if (!o) return;
    o.code = (document.getElementById('eoCode').value || '').trim().toUpperCase() || o.code;
    o.note = (document.getElementById('eoNote').value || '').trim();
    o.date = document.getElementById('eoDate').value || o.date;
    o.odo = parseInt(document.getElementById('eoOdo').value, 10) || o.odo;
    persist();
    openDiagnosticsModal('notes');
    U.showToast(isEn() ? 'Note updated' : 'ჩანიშვნა განახლდა');
  }

  function toggleObdFixed(id) {
    const car = getActiveVehicle();
    if (!car) return;
    const item = car.obdLogs.find(x => x.id === id);
    if (!item) return;
    item.fixed = !item.fixed;
    persist();
    renderDiagnosticsModalBody();
  }

  function deleteMyObd(id) {
    const car = getActiveVehicle();
    if (!car) return;
    car.obdLogs = car.obdLogs.filter(x => x.id !== id);
    persist();
    renderDiagnosticsModalBody();
  }

  /* Service Log & PDF Modal (with Editable maintLogs) */
  function openServiceLogModal() {
    const car = getActiveVehicle();
    if (!car) return;
    const en = isEn();
    const uShort = U.unitShort(car.unit);
    const totMaint = (car.maintLogs || []).reduce((a, b) => a + Number(b.cost || 0), 0);

    const rowsHtml = (!car.maintLogs || car.maintLogs.length === 0)
      ? `<div class="empty-msg">${en ? 'Service log is empty' : 'სერვისების ისტორია ცარიელია'}</div>`
      : car.maintLogs.map(m => `
          <div class="list-item">
            <div style="min-width:0;flex:1;">
              <div class="list-main">${U.esc(m.title)}</div>
              <div class="list-sub">${U.esc(m.date)} • ${U.fmtInt(m.odo)} ${uShort} • ${U.esc(m.place)}${m.note ? ' • ' + U.esc(m.note) : ''}</div>
            </div>
            <div class="list-right">
              <span style="color:var(--accent-text);">${U.fmtGel(m.cost)}</span>
              <button type="button" class="btn btn-ghost btn-sm" style="padding:5px 7px;" onclick="window.GP_APP.openEditMaintModal('${U.esc(m.id)}')" aria-label="Edit">${IC.edit(13)}</button>
              <button type="button" class="btn btn-danger btn-sm" style="padding:5px 7px;" onclick="window.GP_APP.deleteMaintLog('${U.esc(m.id)}')" aria-label="Delete">${IC.trash(13)}</button>
            </div>
          </div>
        `).join('');

    U.openModal(`
      <div class="modal-head">
        <div>
          <h3 class="modal-title">${IC.file(17)} ${en ? 'Service Log & PDF' : 'სერვისის ჟურნალი'}</h3>
          <div style="font-size:11px;color:var(--muted);margin-top:2px;">${en ? 'Total:' : 'სულ:'} <strong style="color:var(--accent-text);">${U.fmtGel(totMaint)}</strong></div>
        </div>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>
      <button type="button" class="btn btn-cyan btn-sm" style="width:100%;margin-bottom:10px;" onclick="window.GP_PDF.openPreview()">
        ${IC.printer(14)} ${en ? 'View & Share Official PDF Report' : 'სერვის-ამონაწერის ნახვა (PDF)'}
      </button>
      <div style="background:var(--bg-input);border-radius:13px;padding:10px;margin-bottom:10px;">
        <div class="grid-2" style="margin-bottom:6px;">
          <input type="text" id="logTitle" placeholder="${en ? 'Work / part' : 'სამუშაო / ნაწილი'}" />
          <input type="number" id="logCost" placeholder="${en ? 'Cost (GEL)' : 'ხარჯი (₾)'}" step="0.5" inputmode="decimal" />
          <input type="text" id="logPlace" placeholder="${en ? 'Service center' : 'სერვისცენტრი'}" />
          <input type="number" id="logOdo" placeholder="${car.odometer}" inputmode="numeric" />
        </div>
        <div class="row" style="gap:6px;">
          <input type="text" id="logNote" placeholder="${en ? 'Optional note' : 'შენიშვნა (არასავალდებულო)'}" />
          <button type="button" class="btn btn-green btn-sm" style="white-space:nowrap;" onclick="window.GP_APP.addMaintLog()">${en ? 'Save' : 'შენახვა'}</button>
        </div>
      </div>
      <div style="max-height:240px;overflow-y:auto;">${rowsHtml}</div>
    `);
  }

  function addMaintLog() {
    const car = getActiveVehicle();
    if (!car) return;
    const title = (document.getElementById('logTitle') || {}).value ? document.getElementById('logTitle').value.trim() : '';
    if (!title) { U.showToast(isEn() ? 'Enter service title' : 'მიუთითეთ ჩატარებული სამუშაო'); return; }
    const cost = parseFloat(document.getElementById('logCost').value) || 0;
    const odo = parseInt(document.getElementById('logOdo').value, 10) || car.odometer;
    if (odo > car.odometer) { car.odometer = odo; car.odometerExact = odo; }
    car.maintLogs.unshift({
      id: U.makeId('m'),
      date: U.todayIso(),
      title,
      cost,
      place: document.getElementById('logPlace').value.trim() || (isEn() ? 'Service' : 'სერვისი'),
      odo,
      note: document.getElementById('logNote').value.trim()
    });
    persist();
    renderAll();
    openServiceLogModal();
    U.showToast(isEn() ? 'Service saved' : 'ჩანაწერი შენახულია');
  }

  function openEditMaintModal(id) {
    const car = getActiveVehicle();
    if (!car) return;
    const m = (car.maintLogs || []).find(x => x.id === id);
    if (!m) return;
    const en = isEn();
    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.edit(16)} ${en ? 'Edit Service Record' : 'სერვისის რედაქტირება'}</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_APP.openServiceLogModal()">${IC.x(15)}</button>
      </div>
      <div class="field" style="margin-bottom:8px;">
        <label>${en ? 'Work / Part' : 'სამუშაო / ნაწილი'}</label>
        <input type="text" id="emTitle" value="${U.esc(m.title)}" />
      </div>
      <div class="grid-2">
        <div class="field"><label>${en ? 'Date' : 'თარიღი'}</label><input type="date" id="emDate" value="${U.esc(m.date)}" /></div>
        <div class="field"><label>${en ? 'Cost (GEL)' : 'ხარჯი (₾)'}</label><input type="number" id="emCost" value="${m.cost}" step="0.5" inputmode="decimal" /></div>
        <div class="field"><label>${en ? 'Service Center' : 'სერვისცენტრი'}</label><input type="text" id="emPlace" value="${U.esc(m.place)}" /></div>
        <div class="field"><label>${en ? 'Odometer' : 'ოდომეტრი'}</label><input type="number" id="emOdo" value="${m.odo}" inputmode="numeric" /></div>
      </div>
      <div class="field">
        <label>${en ? 'Note' : 'შენიშვნა'}</label>
        <input type="text" id="emNote" value="${U.esc(m.note)}" />
      </div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="window.GP_APP.openServiceLogModal()">${en ? 'Back' : 'უკან'}</button>
        <button type="button" class="btn btn-cyan" onclick="window.GP_APP.saveEditedMaintLog('${U.esc(m.id)}')">${en ? 'Save' : 'შენახვა'}</button>
      </div>
    `);
  }

  function saveEditedMaintLog(id) {
    const car = getActiveVehicle();
    if (!car) return;
    const m = (car.maintLogs || []).find(x => x.id === id);
    if (!m) return;
    const title = document.getElementById('emTitle').value.trim();
    if (!title) { U.showToast(isEn() ? 'Enter title' : 'მიუთითეთ დასახელება'); return; }
    m.title = title;
    m.date = document.getElementById('emDate').value || m.date;
    m.cost = parseFloat(document.getElementById('emCost').value) || 0;
    m.place = document.getElementById('emPlace').value.trim() || m.place;
    m.odo = parseInt(document.getElementById('emOdo').value, 10) || m.odo;
    m.note = document.getElementById('emNote').value.trim();
    persist();
    renderAll();
    openServiceLogModal();
    U.showToast(isEn() ? 'Service updated' : 'ჩანაწერი განახლდა');
  }

  function deleteMaintLog(id) {
    const car = getActiveVehicle();
    if (!car) return;
    car.maintLogs = car.maintLogs.filter(x => x.id !== id);
    persist();
    renderAll();
    openServiceLogModal();
  }

  /* Vehicle Passport Modal (VIN + Oil/Tires/Coolant Specs) */
  function openVehiclePassportModal() {
    const car = getActiveVehicle();
    if (!car) return;
    const en = isEn();
    const eng = D.ENGINE_TYPES[car.engineType] || D.ENGINE_TYPES.petrol_na;
    const mBase = getEffectiveBaseConsumption(car).value;

    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.shield(17)} ${en ? 'Vehicle Passport' : 'ავტომობილის პასპორტი'}</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>
      <div id="heroVinBox"></div>
      <div class="specs-grid-2" style="margin:10px 0;">
        <div class="spec-tile"><div class="spec-tile-k">${en ? 'Engine Oil' : 'ძრავის ზეთი'}</div><div class="spec-tile-v">${U.esc(car.specs.oilSpec || '—')}</div></div>
        <div class="spec-tile"><div class="spec-tile-k">${en ? 'Tires / Pressure' : 'საბურავები / წნევა'}</div><div class="spec-tile-v">${U.esc(car.specs.tires || '—')}</div></div>
        <div class="spec-tile"><div class="spec-tile-k">${en ? 'Coolant' : 'ანტიფრიზი'}</div><div class="spec-tile-v">${U.esc(car.specs.coolant || '—')}</div></div>
        <div class="spec-tile"><div class="spec-tile-k">${en ? 'Gearbox / Norm' : 'კოლოფი / ნორმა'}</div><div class="spec-tile-v">${U.esc(car.transmission)} • ≈ ${mBase.toFixed(1)} ${U.esc(eng.unitLabel)}</div></div>
      </div>
      <div class="warn-strip" style="margin-bottom:10px;"><strong>${U.esc(car.brand)} ${U.esc(car.model)}:</strong> ${U.esc(car.specs.tip || (en ? 'Keep service intervals up to date.' : 'დროულად აკონტროლეთ სერვისები და ვადები.'))}</div>
      <button type="button" class="btn btn-cyan" style="width:100%;" onclick="window.GP_APP.openEditSpecsModal()">${IC.edit(14)} ${en ? 'Edit Passport Details' : 'პასპორტის რედაქტირება'}</button>
    `);
    renderHeroVin(car);
  }

  function renderHeroVin(car) {
    const box = document.getElementById('heroVinBox');
    if (!box || !car) return;
    const en = isEn();
    if (car.vin && !editingHeroVin) {
      box.innerHTML = `
        <div class="vin-saved-bar">
          <div style="min-width:0;">
            <div style="font-size:10.5px;color:var(--muted);text-transform:uppercase;letter-spacing:0.5px;">${en ? 'VIN Code' : 'VIN კოდი'}</div>
            <div class="vin-code-txt">${U.esc(car.vin)}</div>
          </div>
          <div class="row" style="gap:5px;flex-shrink:0;">
            <button type="button" class="btn btn-ghost btn-sm" style="padding:6px 8px;" onclick="window.GP_VIN.copyVin('${U.esc(car.vin)}')" aria-label="Copy">${IC.copy(14)}</button>
            <button type="button" class="btn btn-ghost btn-sm" style="padding:6px 8px;" onclick="window.GP_APP.startHeroVinEdit()" aria-label="Edit">${IC.edit(14)}</button>
          </div>
        </div>
      `;
    } else {
      box.innerHTML = `
        <div style="margin-bottom:9px;">
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;color:var(--muted);margin-bottom:6px;">
            <span>${en ? 'VIN Auto-Fill (17 characters)' : 'VIN კოდით ავტომატური შევსება'}</span>
            ${car.vin ? `<button type="button" class="btn btn-ghost btn-sm" style="padding:2px 7px;font-size:11px;" onclick="window.GP_APP.cancelHeroVinEdit()">${en ? 'Cancel' : 'გაუქმება'}</button>` : ''}
          </div>
          <div class="row" style="gap:6px;">
            <input type="text" id="heroVinInput" maxlength="17" value="${U.esc(car.vin || '')}" placeholder="${en ? '17-character VIN...' : '17-ნიშნა VIN კოდი...'}" style="text-transform:uppercase;font-family:monospace;font-size:13px;" />
            <button type="button" id="heroVinBtn" class="btn btn-cyan btn-sm" style="white-space:nowrap;padding:10px 12px;" onclick="window.GP_APP.decodeHeroVin()">${IC.search(14)} ${en ? 'Decode' : 'შევსება'}</button>
          </div>
        </div>
      `;
    }
  }

  function startHeroVinEdit() { editingHeroVin = true; renderHeroVin(getActiveVehicle()); }
  function cancelHeroVinEdit() { editingHeroVin = false; renderHeroVin(getActiveVehicle()); }

  async function decodeHeroVin() {
    const car = getActiveVehicle();
    if (!car) return;
    const inp = document.getElementById('heroVinInput');
    const btn = document.getElementById('heroVinBtn');
    const clean = window.GP_VIN.cleanVin(inp ? inp.value : '');
    if (inp) inp.value = clean;
    const check = window.GP_VIN.validateVin(clean);
    if (!check.ok) { U.showToast(check.reason); return; }
    if (btn) { btn.innerHTML = isEn() ? 'Checking...' : 'მოწმდება...'; btn.disabled = true; }
    const res = await window.GP_VIN.decodeVin(clean);
    if (btn) { btn.innerHTML = IC.search(14) + (isEn() ? ' Decode' : ' შევსება'); btn.disabled = false; }
    if (!res.ok) { U.showToast(res.error); return; }

    const d = res.data;
    pendingVinDecoded = d;
    const eng = D.ENGINE_TYPES[d.engineType] || D.ENGINE_TYPES.petrol_na;
    const en = isEn();
    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.shield(17)} ${en ? 'VIN Decoded' : 'VIN ამოცნობილია'}</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_APP.openVehiclePassportModal()">${IC.x(15)}</button>
      </div>
      <p class="modal-sub" style="color:var(--green-text);font-weight:700;">${U.esc(d.source)} • ${U.esc(d.vin)}</p>
      <div style="background:var(--bg-input);border-radius:13px;padding:11px;margin-bottom:10px;">
        <div class="spec-row"><span class="spec-k">${en ? 'Brand / Model' : 'მარკა / მოდელი'}</span><span class="spec-v">${U.esc(d.brand)} ${U.esc(d.model || car.model)}</span></div>
        <div class="spec-row"><span class="spec-k">${en ? 'Year' : 'წელი'}</span><span class="spec-v">${d.year}</span></div>
        <div class="spec-row"><span class="spec-k">${en ? 'Engine' : 'ძრავი'}</span><span class="spec-v">${U.esc(d.engineVol || '—')} • ${U.esc(eng.label)}</span></div>
      </div>
      <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;color:var(--text-soft);margin-bottom:10px;cursor:pointer;">
        <input type="checkbox" id="vinRebuildTrackers" style="width:18px;height:18px;" />
        <span>${en ? 'Also refresh service intervals for this engine' : 'განახლდეს სერვის-ინტერვალებიც'}</span>
      </label>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="window.GP_APP.openVehiclePassportModal()">${en ? 'Cancel' : 'გაუქმება'}</button>
        <button type="button" class="btn btn-green" onclick="window.GP_APP.confirmApplyHeroVin()">${IC.check(15)} ${en ? 'Apply' : 'შევსება'}</button>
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
    car.specs = { oilSpec: car.engineType === 'ev' ? 'ძრავის ზეთი არ აქვს (EV)' : preset.oilSpec, coolant: preset.coolant, tires: preset.tires, tip: preset.tip };
    if (rebuild) car.trackers = D.buildTrackersForVehicle(car.engineType, car.unit, car.odometer, U.makeId);
    editingHeroVin = false;
    pendingVinDecoded = null;
    window.GP_PRICES.clearCustomCons();
    persist();
    renderAll();
    openVehiclePassportModal();
    U.showToast(isEn() ? 'Vehicle updated via VIN' : 'მონაცემები VIN-ით განახლდა');
  }

  function openEditSpecsModal() {
    const car = getActiveVehicle();
    if (!car) return;
    const en = isEn();
    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.edit(16)} ${en ? 'Edit Vehicle Passport' : 'ავტომობილის პასპორტის რედაქტირება'}</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_APP.openVehiclePassportModal()">${IC.x(15)}</button>
      </div>
      <div class="grid-2">
        <div class="field"><label>${en ? 'Displacement' : 'ძრავის მოცულობა'}</label><input type="text" id="mSpVol" value="${U.esc(car.engineVol)}" /></div>
        <div class="field">
          <label>${en ? 'Unit' : 'ერთეული'}</label>
          <select id="mSpUnit">
            <option value="km" ${car.unit === 'km' ? 'selected' : ''}>${en ? 'Kilometers (km)' : 'კილომეტრი (კმ)'}</option>
            <option value="mi" ${car.unit === 'mi' ? 'selected' : ''}>${en ? 'Miles (mi)' : 'მილი (mi)'}</option>
          </select>
        </div>
      </div>
      <div class="field" style="margin-bottom:8px;"><label>${en ? 'Engine Oil Spec' : 'ძრავის ზეთი / დაშვება'}</label><input type="text" id="mSpOil" value="${U.esc(car.specs.oilSpec)}" /></div>
      <div class="field" style="margin-bottom:8px;"><label>${en ? 'Coolant' : 'ანტიფრიზი'}</label><input type="text" id="mSpCool" value="${U.esc(car.specs.coolant)}" /></div>
      <div class="field" style="margin-bottom:8px;"><label>${en ? 'Tires & Pressure' : 'საბურავები და წნევა'}</label><input type="text" id="mSpTires" value="${U.esc(car.specs.tires)}" /></div>
      <div class="field"><label>${en ? 'Personal Note' : 'პირადი შეხსენება'}</label><input type="text" id="mSpTip" value="${U.esc(car.specs.tip)}" /></div>
      <div class="modal-actions">
        <button type="button" class="btn btn-ghost" onclick="window.GP_APP.openVehiclePassportModal()">${en ? 'Back' : 'უკან'}</button>
        <button type="button" class="btn btn-cyan" onclick="window.GP_APP.saveSpecsModal()">${en ? 'Save' : 'შენახვა'}</button>
      </div>
    `);
  }

  function saveSpecsModal() {
    const car = getActiveVehicle();
    if (!car) return;
    const prevUnit = car.unit === 'mi' ? 'mi' : 'km';
    const nextUnit = document.getElementById('mSpUnit').value === 'mi' ? 'mi' : 'km';
    car.engineVol = document.getElementById('mSpVol').value.trim();
    if (prevUnit !== nextUnit) {
      const factor = nextUnit === 'mi' ? (1 / D.MI_TO_KM) : D.MI_TO_KM;
      const prevExact = typeof car.odometerExact === 'number' ? car.odometerExact : Number(car.odometer || 0);
      car.odometerExact = Number((prevExact * factor).toFixed(2));
      car.odometer = Math.max(0, Math.round(car.odometerExact));
      (car.trackers || []).forEach(t => {
        if (typeof t.interval === 'number' && t.interval > 0) {
          t.interval = Math.max(100, Math.round((t.interval * factor) / 100) * 100);
        }
        if (t.lastOdo !== null && t.lastOdo !== undefined && !isNaN(Number(t.lastOdo))) {
          t.lastOdo = Math.max(0, Math.round(Number(t.lastOdo) * factor));
        }
      });
      (car.fuelLogs || []).forEach(f => {
        if (typeof f.odo === 'number' && f.odo > 0) f.odo = Math.round(f.odo * factor);
      });
      (car.maintLogs || []).forEach(m => {
        if (typeof m.odo === 'number' && m.odo > 0) m.odo = Math.round(m.odo * factor);
      });
      (car.obdLogs || []).forEach(o => {
        if (typeof o.odo === 'number' && o.odo > 0) o.odo = Math.round(o.odo * factor);
      });
    }
    car.unit = nextUnit;
    car.specs.oilSpec = document.getElementById('mSpOil').value.trim();
    car.specs.coolant = document.getElementById('mSpCool').value.trim();
    car.specs.tires = document.getElementById('mSpTires').value.trim();
    car.specs.tip = document.getElementById('mSpTip').value.trim();
    persist();
    renderAll();
    openVehiclePassportModal();
    U.showToast(isEn() ? 'Vehicle passport updated' : 'პასპორტი განახლდა');
  }

  /* Parking QR Card Modal (Preserves 100% of GP_QR_CARD) */
  function openQrCardModal() {
    const en = isEn();
    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.qr(17)} ${en ? 'Parking QR Card' : 'პარკირების QR ბარათი'}</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>
      <p class="modal-sub">${en
        ? 'Your phone number stays hidden — scanning opens a 1-tap Call / WhatsApp mini-page.'
        : 'ტელეფონის ნომერი არ საჯაროვდება — QR კოდის დასკანერებისას მძღოლს შეუძლია პირდაპირ დაკავშირება.'}</p>
      <div class="grid-2" style="margin-bottom:8px;">
        <div class="field"><label>${en ? 'Phone Number' : 'თქვენი ნომერი'}</label><input type="tel" id="qrPhoneInput" placeholder="5XX-XX-XX-XX" inputmode="tel" oninput="window.GP_QR_CARD.updatePreview(true)" /></div>
        <div class="field"><label>${en ? 'License Plate' : 'სახელმწიფო ნომერი'}</label><input type="text" id="qrPlateInput" placeholder="XX-100-XX" maxlength="14" oninput="window.GP_QR_CARD.updatePreview(true)" style="text-transform:uppercase;" /></div>
      </div>
      <div class="seg-bar" style="margin-bottom:10px;">
        <button type="button" class="seg-btn active" id="qrStyleDark" onclick="window.GP_QR_CARD.setStyle('dark')">${en ? 'Dark (Premium)' : 'მუქი (პრემიუმ)'}</button>
        <button type="button" class="seg-btn" id="qrStyleLight" onclick="window.GP_QR_CARD.setStyle('light')">${en ? 'Light (Printable)' : 'თეთრი (საბეჭდი)'}</button>
      </div>
      <div id="qrEmptyHint" style="font-size:12px;color:var(--muted);text-align:center;padding:10px 8px;border:1px dashed var(--hairline);border-radius:12px;">
        ${en ? 'Enter your phone number to generate a permanent printable QR card.' : 'მიუთითეთ ტელეფონის ნომერი დასაბეჭდი QR ბარათის გენერაციისთვის.'}
      </div>
      <div id="qrPreviewWrap" style="display:none;">
        <button type="button" class="btn btn-cyan" style="width:100%;margin-bottom:8px;" onclick="window.GP_QR_CARD.openPrintPreview()">${en ? 'Preview Printable Card' : 'დასაბეჭდი სურათის ნახვა'}</button>
        <div class="row" style="gap:8px;">
          <button type="button" class="btn btn-green btn-sm" style="flex:1;" onclick="window.GP_QR_CARD.shareOrSavePng()">${en ? 'Save / Share' : 'შენახვა / გაზიარება'}</button>
          <button type="button" class="btn btn-ghost btn-sm" style="flex:1;" onclick="window.GP_QR_CARD.openMiniPage()">${en ? 'Mini-Page' : 'მინი-გვერდი'}</button>
          <button type="button" class="btn btn-ghost btn-sm" style="flex:1;" onclick="window.GP_QR_CARD.copyMiniLink()">${en ? 'Copy Link' : 'ბმულის კოპირება'}</button>
        </div>
      </div>
    `);
    if (window.GP_QR_CARD && typeof window.GP_QR_CARD.syncForCar === 'function') {
      window.GP_QR_CARD.syncForCar();
    }
  }

  /* Driver Guides Modal */
  function openDriverGuidesModal() {
    const en = isEn();
    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.book(17)} ${en ? 'Driver Guides' : 'მძღოლის გზამკვლევი'}</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>
      <div id="driverGuideList" style="max-height:420px;overflow-y:auto;"></div>
    `);
    renderDriverGuide();
  }

  function toggleGuide(gid) { openGuideId = openGuideId === gid ? null : gid; renderDriverGuide(); }

  function renderDriverGuide() {
    const listEl = document.getElementById('driverGuideList');
    if (!listEl) return;
    const en = isEn();
    const guides = D.DRIVER_GUIDES || [];
    listEl.innerHTML = guides.map(g => {
      const opened = openGuideId === g.id;
      const ytUrl = g.ytUrl || ('https://www.youtube.com/results?search_query=' + encodeURIComponent(g.ytQuery || g.title));
      const gTitle = (en && g.titleEn) ? g.titleEn : g.title;
      const gBadge = (en && g.badgeEn) ? g.badgeEn : g.badge;
      const gSub = (en && g.subEn) ? g.subEn : g.sub;
      const gSvg = (en && g.svgEn) ? g.svgEn : g.svg;
      const gSteps = (en && Array.isArray(g.stepsEn)) ? g.stepsEn : g.steps;
      return `
        <div class="guide-item">
          <button type="button" class="obd-acc-btn" onclick="window.GP_APP.toggleGuide('${U.esc(g.id)}')">
            <div style="min-width:0;flex:1;">
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <span style="font-weight:700;font-size:13.5px;">${U.esc(gTitle)}</span>
                <span class="badge badge-info" style="padding:2px 7px;font-size:10px;">${U.esc(gBadge)}</span>
              </div>
              <div style="font-size:11.5px;color:var(--muted);margin-top:2px;">${U.esc(gSub)}</div>
            </div>
            <span style="color:var(--muted);flex-shrink:0;">${opened ? IC.chevUp(16) : IC.chevDown(16)}</span>
          </button>
          ${opened ? `
            <div class="obd-acc-body">
              <div class="guide-diagram">${gSvg}</div>
              <ol class="guide-steps">${gSteps.map(s => '<li>' + U.esc(s) + '</li>').join('')}</ol>
              <a href="${U.esc(ytUrl)}" target="_blank" rel="noopener" onclick="return window.GP_APP.openExternalLink('${U.esc(ytUrl)}')" class="btn btn-cyan btn-sm" style="width:100%;text-align:center;">
                ${IC.youtube(15)} <span>${en ? 'Video Tutorial' : 'ვიდეო ინსტრუქცია'}</span>
              </a>
            </div>
          ` : ''}
        </div>
      `;
    }).join('');
  }

  /* Utilities Modal: 12V Battery Tester + MPG Converter */
  function openUtilitiesModal() {
    const car = getActiveVehicle();
    const en = isEn();
    const eng = car ? (D.ENGINE_TYPES[car.engineType] || D.ENGINE_TYPES.petrol_na) : D.ENGINE_TYPES.petrol_na;
    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.battery(17)} ${en ? 'Utilities' : 'დამხმარე ინსტრუმენტები'}</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>
      <div style="font-size:12px;font-weight:800;color:var(--accent-text);margin-bottom:7px;">${en ? '12V Battery Tester' : '12V აკუმულატორის ტესტერი'}</div>
      <div class="grid-2" style="margin-bottom:8px;">
        <div class="field"><label>${en ? 'Voltage (V)' : 'ძაბვა (V)'}</label><input type="number" id="batVolt" value="12.6" step="0.05" inputmode="decimal" oninput="window.GP_APP.checkBattery()" /></div>
        <div class="field">
          <label>${en ? 'Engine State' : 'მდგომარეობა'}</label>
          <select id="batMode" onchange="window.GP_APP.checkBattery()">
            <option value="off">${en ? 'Engine Off' : 'გამორთული ძრავი'}</option>
            <option value="on">${en ? 'Engine Running' : 'დაქოქილი (გენერატორი)'}</option>
          </select>
        </div>
      </div>
      <div id="batResult" class="bench-box" style="margin-bottom:14px;"></div>

      ${!eng.isEv ? `
        <div style="border-top:1px solid var(--hairline);padding-top:12px;">
          <div style="font-size:12px;font-weight:800;color:var(--accent-text);margin-bottom:7px;">${en ? 'Fuel Converter (US MPG ↔ L/100km)' : 'ხარჯის კონვერტერი (US MPG ↔ ლ/100კმ)'}</div>
          <div class="grid-2" style="margin-bottom:8px;">
            <div class="conv-box"><label>US MPG</label><input type="number" id="convMpg" value="26" step="0.1" inputmode="decimal" oninput="window.GP_APP.fromMpg()" /></div>
            <div class="conv-box"><label>${en ? 'L / 100 km' : 'ლიტრი / 100 კმ'}</label><input type="number" id="convL100" value="9.0" step="0.1" inputmode="decimal" oninput="window.GP_APP.fromL100()" /></div>
          </div>
          <div id="fuelBenchmark" class="bench-box badge-ok"></div>
        </div>
      ` : ''}
    `);
    checkBattery();
    if (!eng.isEv) fromMpg();
  }

  function checkBattery() {
    const vEl = document.getElementById('batVolt');
    const mEl = document.getElementById('batMode');
    const box = document.getElementById('batResult');
    if (!vEl || !mEl || !box) return;
    const en = isEn();
    const v = parseFloat(vEl.value);
    const mode = mEl.value;
    if (isNaN(v) || v <= 0) { box.textContent = en ? 'Enter voltage in volts' : 'მიუთითეთ ძაბვა ვოლტებში'; box.className = 'bench-box badge-info'; return; }
    if (mode === 'off') {
      if (v >= 12.55) { box.textContent = (en ? 'Optimal (' : 'ოპტიმალური (') + v.toFixed(2) + (en ? 'V) — Fully charged' : 'V) — სრულად დატენილი'); box.className = 'bench-box badge-ok'; }
      else if (v >= 12.2) { box.textContent = (en ? 'Low charge (' : 'დაბალი მუხტი (') + v.toFixed(2) + (en ? 'V) — Recharge recommended' : 'V) — სასურველია დატენვა'); box.className = 'bench-box badge-warn'; }
      else { box.textContent = (en ? 'Weak (' : 'სუსტი (') + v.toFixed(2) + (en ? 'V) — Load test advised' : 'V) — საჭიროებს შემოწმებას'); box.className = 'bench-box badge-red'; }
    } else {
      if (v >= 13.7 && v <= 14.6) { box.textContent = (en ? 'Alternator charging normally (' : 'გენერატორი გამართულად ტენის (') + v.toFixed(2) + 'V)'; box.className = 'bench-box badge-ok'; }
      else if (v < 13.7) { box.textContent = (en ? 'Undercharging (' : 'დაბალი დატენვა (') + v.toFixed(2) + 'V)'; box.className = 'bench-box badge-red'; }
      else { box.textContent = (en ? 'Overcharging (' : 'ზედმეტი ძაბვა (') + v.toFixed(2) + 'V)'; box.className = 'bench-box badge-red'; }
    }
  }

  function updateBenchmark(l100) {
    const car = getActiveVehicle();
    const box = document.getElementById('fuelBenchmark');
    if (!box || !car) return;
    const en = isEn();
    if (!l100 || l100 <= 0) { box.textContent = en ? 'Enter MPG or L/100km' : 'მიუთითეთ MPG ან ლ/100კმ'; box.className = 'bench-box badge-info'; return; }
    const baseModel = getEffectiveBaseConsumption(car).value;
    if (l100 <= baseModel * 0.85) { box.textContent = en ? 'Highway / Economical efficiency' : 'ეკონომიური / მაგისტრალის ხარჯი'; box.className = 'bench-box badge-ok'; }
    else if (l100 <= baseModel * 1.15) { box.textContent = (en ? 'Normal urban range for ' : 'ქალაქის ნორმა: ') + car.brand + ' ' + car.model; box.className = 'bench-box badge-info'; }
    else { box.textContent = en ? 'Elevated consumption — inspect filters, plugs, or tire pressure' : 'მომატებული ხარჯი — შეამოწმეთ ფილტრები, სანთლები ან საბურავების წნევა'; box.className = 'bench-box badge-warn'; }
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
    mpgEl.value = (D.MPG_FACTOR / l100).toFixed(1);
    updateBenchmark(l100);
  }

  function openExternalLink(url) {
    if (!url) return false;
    if (window.GarageProNative && typeof window.GarageProNative.openExternalUrl === 'function') {
      try { window.GarageProNative.openExternalUrl(url); return false; } catch (e) {}
    }
    return true;
  }

  function openPrivacyPolicy() {
    const lang = isEn() ? 'en' : 'ka';
    const url = 'https://garagepro.pages.dev/privacy.html?lang=' + lang;
    try {
      if (window.GarageProNative && typeof window.GarageProNative.openExternalUrl === 'function') {
        window.GarageProNative.openExternalUrl(url);
        return;
      }
    } catch (e) {}
    window.open(url, '_blank', 'noopener');
  }

  /* ==================== 3-SLIDE FIRST-LAUNCH ONBOARDING (0 VEHICLES) ==================== */
  function setOnboardSlide(idx) {
    onboardSlideIdx = Math.max(0, Math.min(2, idx));
    renderOnboarding();
  }

  function renderOnboarding() {
    const el = document.getElementById('onboardingView');
    if (!el) return;
    const en = isEn();
    const slides = [
      {
        ico: IC.fuel(30),
        title: en ? 'Know Where to Refuel for Less' : 'იცოდეთ, სად ჩაასხათ ყველაზე იაფად',
        body: en
          ? 'Compare daily standard and self-service prices across all 7 Georgian chains, apply your loyalty cards, and navigate to the nearest station offline.'
          : 'შეადარეთ საქართველოს 7 ქსელის სტანდარტული და თვითმომსახურების ფასები, გამოიყენეთ ფასდაკლების ბარათები და იპოვეთ უახლოესი სადგური ოფლაინ.'
      },
      {
        ico: IC.route(30),
        title: en ? 'Automatic Mileage & Fuel Tracking' : 'ავტომობილი თავად ითვლის გარბენსა და ხარჯს',
        body: en
          ? 'Connect your vehicle Bluetooth once — every drive automatically records distance, A → B districts, traffic time, and estimated fuel cost.'
          : 'ერთხელ დააკავშირეთ ავტომობილის Bluetooth — თითოეული მგზავრობა ავტომატურად განაახლებს ოდომეტრს, A → B მიმართულებასა და საწვავის ხარჯს.'
      },
      {
        ico: IC.shield(30),
        title: en ? 'Your Vehicle Passport — Free & Offline' : 'ავტომობილის პასპორტი ჯიბეში — უფასოდ და ოფლაინ',
        body: en
          ? 'Oil & service reminders, 199 OBD-II error codes, privacy parking QR card, and official PDF service history — 100% private on your phone.'
          : 'სერვისის შეხსენებები, 199 OBD-II შეცდომის კოდი, პარკირების QR ბარათი და PDF სერვის-ამონაწერი — 100% ლოკალურად თქვენს მოწყობილობაზე.'
      }
    ];
    const cur = slides[onboardSlideIdx] || slides[0];
    const isLast = onboardSlideIdx === 2;

    el.innerHTML = `
      <div class="onboard-card">
        <div class="onboard-emblem">${cur.ico}</div>
        <h2 style="margin:0 0 9px;font-size:calc(19px * var(--fs));font-weight:900;letter-spacing:-0.3px;line-height:1.3;">${U.esc(cur.title)}</h2>
        <p style="margin:0;font-size:calc(13px * var(--fs));color:var(--muted);line-height:1.55;">${U.esc(cur.body)}</p>
        <div class="onboard-dots">
          ${slides.map((_, i) => `<button type="button" class="onboard-dot ${i === onboardSlideIdx ? 'active' : ''}" onclick="window.GP_APP.setOnboardSlide(${i})" aria-label="Slide ${i + 1}"></button>`).join('')}
        </div>
        <div class="row" style="gap:8px;">
          ${!isLast
            ? `<button type="button" class="btn btn-ghost" style="flex:1;" onclick="window.GP_WIZARD.openAddWizard()">${en ? 'Skip' : 'გამოტოვება'}</button>
               <button type="button" class="btn btn-cyan" style="flex:2;" onclick="window.GP_APP.setOnboardSlide(${onboardSlideIdx + 1})">${en ? 'Next →' : 'შემდეგი →'}</button>`
            : `<button type="button" class="btn btn-cyan" style="width:100%;padding:13px;" onclick="window.GP_WIZARD.openAddWizard()">${IC.plus(17)} <span>${en ? 'Add My Vehicle' : 'ავტომობილის დამატება'}</span></button>`}
        </div>
      </div>
    `;
  }

  /* ==================== MANDATORY 5-STEP INTERACTIVE SPOTLIGHT TUTORIAL ==================== */
  function getSpotlightSteps() {
    const en = isEn();
    return [
      {
        tab: 'garage',
        selector: '#studioTelemetryCard',
        title: en ? 'Carbon Showroom & Condition Bars' : 'განახლებული გარაჟი და მდგომარეობის პანელი',
        desc: en
          ? 'View your 3/4 studio vehicle, monthly spend, and 4 interactive condition bars (Oil, Chassis, Brakes, Deadlines). Tap any bar or Service Map for full details.'
          : 'თვალი ადევნეთ ავტომობილის სტუდიურ ხედს, თვიურ ხარჯსა და 4 ინტერაქტიულ ბარს (ზეთი, სავალი, მუხრუჭი, ვადები). დააჭირეთ ნებისმიერ ბარს დეტალებისთვის.'
      },
      {
        tab: 'radar',
        selector: '#navTabRadar',
        title: en ? 'Center Safety Camera Radar' : 'ცენტრალური სიჩქარის კამერების რადარი',
        desc: en
          ? 'Tap the elevated center Radar button for offline Georgia fixed speed cameras, E60 section-control average speed tracking, and 1-tap Yandex / Google / Waze launch.'
          : 'ცენტრალური ღილაკით გახსენით საქართველოს ფიქსირებული და E60 სექციური კამერების ოფლაინ რადარი ხმოვანი გაფრთხილებით და Yandex / Google / Waze ნავიგაციით.'
      },
      {
        tab: 'fuel',
        selector: '#navTabFuel',
        title: en ? 'Fuel & EV Prices + 3 Navigators' : 'საწვავისა და EV ფასები + 3 ნავიგატორი',
        desc: en
          ? 'Compare 7 fuel chains or 8 EV charging networks, find the Top 3 nearest stations offline, and navigate with your choice of Yandex Maps, Google Maps, or Waze.'
          : 'შეადარეთ 7 ქსელის საწვავის ან 8 EV დამუხტვის ტარიფი, იპოვეთ უახლოესი სადგურები ოფლაინ და აირჩიეთ Yandex, Google ან Waze ნავიგაცია.'
      },
      {
        tab: 'trips',
        selector: '#navTabTrips',
        title: en ? 'Automatic Trips, A → B Routes & Traffic' : 'ავტომატური მგზავრობა და საცობის ანალიზი',
        desc: en
          ? 'Bind your vehicle Bluetooth once to automatically record mileage, A → B districts, monthly fuel spend, and 0–14.5 km/h traffic impact.'
          : 'დააკავშირეთ ავტომობილის Bluetooth ერთხელ — აპლიკაცია თავად აღრიცხავს გარბენს, A → B უბნებს, საცობში დახარჯულ დროსა და თვიურ ხარჯს.'
      },
      {
        tab: 'garage',
        selector: '#navQuickToolsBtn',
        title: en ? 'Tools (OBD-II, QR Card, PDF & Passport)' : 'ხელსაწყოები (OBD-II, QR ბარათი, PDF)',
        desc: en
          ? 'Instant 1-tap access to Quick Refuel, 199 OBD-II error codes, Service Log & PDF export, Vehicle Passport, Parking QR Card, and Driver Guides.'
          : 'ერთი შეხებით გახსენით სწრაფი ჩასხმა, 199 OBD-II კოდის ცნობარი, სერვისის PDF ამონაწერი, ავტომობილის პასპორტი და პარკირების QR ბარათი.'
      }
    ];
  }

  function hasSeenSpotlight() {
    try { return localStorage.getItem(SPOTLIGHT_SEEN_KEY) === '1'; } catch (e) { return false; }
  }

  function markSpotlightSeen() {
    try { localStorage.setItem(SPOTLIGHT_SEEN_KEY, '1'); } catch (e) {}
  }

  function maybeStartSpotlightTutorial(force) {
    if (!getActiveVehicle()) return;
    if (!force && hasSeenSpotlight()) return;
    startSpotlightTutorial(0);
  }

  function startSpotlightTutorial(idx) {
    const steps = getSpotlightSteps();
    if (!getActiveVehicle()) return;
    spotlightStepIdx = Math.max(0, Math.min(steps.length - 1, idx || 0));
    const step = steps[spotlightStepIdx];
    if (step.tab && activeTab !== step.tab) switchTab(step.tab);
    setTimeout(renderSpotlightStep, 90);
  }

  function renderSpotlightStep() {
    const overlay = document.getElementById('spotlightOverlay');
    const cutout = document.getElementById('spotlightCutout');
    const card = document.getElementById('spotlightCard');
    if (!overlay || !cutout || !card) return;
    const steps = getSpotlightSteps();
    if (spotlightStepIdx < 0 || spotlightStepIdx >= steps.length) {
      closeSpotlightTutorial();
      return;
    }

    const step = steps[spotlightStepIdx];
    const en = isEn();
    const targetEl = document.querySelector(step.selector);

    overlay.style.display = 'block';
    let rect = { left: 16, top: 120, width: window.innerWidth - 32, height: 120 };
    if (targetEl) {
      const r = targetEl.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) rect = r;
    }

    const pad = 6;
    const cLeft = Math.max(6, rect.left - pad);
    const cTop = Math.max(6, rect.top - pad);
    const cWidth = Math.min(window.innerWidth - 12, rect.width + pad * 2);
    const cHeight = Math.min(window.innerHeight - 12, rect.height + pad * 2);

    cutout.style.left = cLeft + 'px';
    cutout.style.top = cTop + 'px';
    cutout.style.width = cWidth + 'px';
    cutout.style.height = cHeight + 'px';

    // Position tooltip cleanly above or below target so it never overlaps target!
    const spaceBelow = window.innerHeight - (cTop + cHeight);
    if (spaceBelow >= 210) {
      card.style.top = Math.min(window.innerHeight - 210, cTop + cHeight + 14) + 'px';
      card.style.bottom = 'auto';
    } else {
      card.style.top = 'auto';
      card.style.bottom = Math.min(window.innerHeight - 210, (window.innerHeight - cTop) + 14) + 'px';
    }

    const isFirst = spotlightStepIdx === 0;
    const isLast = spotlightStepIdx === steps.length - 1;

    card.innerHTML = `
      <div class="row-between">
        <span class="spotlight-step-pill">${spotlightStepIdx + 1} / ${steps.length}</span>
        <button type="button" class="btn btn-ghost btn-sm" style="padding:4px 8px;font-size:11.5px;" onclick="window.GP_APP.closeSpotlightTutorial()">${en ? 'Skip' : 'გამოტოვება'}</button>
      </div>
      <div class="spotlight-title">${U.esc(step.title)}</div>
      <p class="spotlight-desc">${U.esc(step.desc)}</p>
      <div class="row" style="gap:8px;">
        ${!isFirst ? `<button type="button" class="btn btn-ghost btn-sm" style="flex:1;" onclick="window.GP_APP.startSpotlightTutorial(${spotlightStepIdx - 1})">${en ? '← Back' : '← უკან'}</button>` : ''}
        <button type="button" class="btn btn-cyan btn-sm" style="flex:2;" onclick="${isLast ? 'window.GP_APP.closeSpotlightTutorial()' : 'window.GP_APP.startSpotlightTutorial(' + (spotlightStepIdx + 1) + ')'}">
          ${isLast ? (en ? 'Get Started' : 'დაწყება') : (en ? 'Next →' : 'შემდეგი →')}
        </button>
      </div>
    `;
  }

  function closeSpotlightTutorial() {
    spotlightStepIdx = -1;
    markSpotlightSeen();
    const overlay = document.getElementById('spotlightOverlay');
    if (overlay) overlay.style.display = 'none';
    switchTab('garage');
  }

  /* ==================== TOP BAR & MASTER RENDER ==================== */
  function renderTopBar() {
    const car = getActiveVehicle();
    const titleEl = document.getElementById('topBrandTitle');
    const subEl = document.getElementById('topBrandSub');
    const badgeEl = document.getElementById('topBrandBadge');
    const en = isEn();
    if (!car) {
      titleEl.textContent = 'Garage PRO';
      subEl.textContent = en ? 'Add your first vehicle' : 'დაამატეთ პირველი ავტომობილი';
      if (badgeEl) badgeEl.innerHTML = IC.gauge(21);
      return;
    }
    const eng = D.ENGINE_TYPES[car.engineType] || D.ENGINE_TYPES.petrol_na;
    titleEl.textContent = car.brand + ' ' + car.model;
    subEl.textContent = car.year + ' • ' + (car.engineVol ? car.engineVol + ' ' : '') + eng.short;
    if (badgeEl) badgeEl.innerHTML = window.GP_LOGOS.getBrandLogo(car.brand, 23);
  }

  function renderAll() {
    renderTopBar();
    const car = getActiveVehicle();
    const obView = document.getElementById('onboardingView');
    const appTabs = document.getElementById('appTabsWrap');
    const bottomNav = document.getElementById('bottomNav');

    if (!car) {
      if (obView) obView.style.display = 'block';
      if (appTabs) appTabs.style.display = 'none';
      if (bottomNav) bottomNav.style.display = 'none';
      renderOnboarding();
      applyTheme();
      applyFontScale();
      return;
    }

    if (obView) obView.style.display = 'none';
    if (appTabs) appTabs.style.display = 'block';
    if (bottomNav) bottomNav.style.display = 'grid';

    renderGarageTab();
    renderFuelTab();
    if (activeTab === 'radar' && window.GP_RADAR && typeof window.GP_RADAR.renderUi === 'function') {
      window.GP_RADAR.renderUi();
    }
    if (window.GP_GPS && typeof window.GP_GPS.renderUi === 'function') {
      window.GP_GPS.renderUi();
    }
    applyTheme();
    applyFontScale();
    if (window.GP_I18N && window.GP_I18N.isEn()) {
      window.GP_I18N.applyToDom();
    }
  }

  /* ==================== INIT & LIFECYCLE ==================== */
  function init() {
    if (window.GP_I18N && typeof window.GP_I18N.init === 'function') {
      window.GP_I18N.init(state.lang || 'ka');
    }
    applyTheme();
    applyFontScale();
    renderAll();

    if (loaded.migrated) {
      setTimeout(() => U.showToast(isEn() ? 'Legacy data safely migrated' : 'წინა მონაცემები უსაფრთხოდ გადავიდა'), 400);
    }

    if (window.GP_GPS && typeof window.GP_GPS.syncNativeTrips === 'function') {
      window.GP_GPS.syncNativeTrips();
    }

    window.GP_PRICES.syncPrices(false);
    syncLocalReminders(false);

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

    // Auto-launch Mandatory 5-Step Spotlight ONCE for existing upgraded users who already have vehicles
    if (getActiveVehicle() && !hasSeenSpotlight()) {
      setTimeout(() => maybeStartSpotlightTutorial(false), 650);
    }

    window.addEventListener('resize', () => {
      if (spotlightStepIdx >= 0) renderSpotlightStep();
    });

    // Support iOS CarPlay Shortcuts (?autotrip=start / ?autotrip=stop)
    try {
      const params = new URLSearchParams(window.location.search);
      const autoParam = params.get('autotrip');
      if ((autoParam === '1' || autoParam === 'start') && getActiveVehicle()) {
        switchTab('trips');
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

  document.addEventListener('DOMContentLoaded', init);

  return {
    get state() { return state; },
    persist,
    getActiveVehicle,
    selectVehicle,
    stepVehicle,
    switchTab,
    setFuelSubTab,
    renderAll,
    renderGarageTab,
    renderFuelTab,
    renderObdDb,
    toggleOdoDrawer,
    saveOdometer,
    bumpOdo,
    setTheme,
    setAppearanceMode,
    toggleLightDark,
    setFontScale,
    stepFontScale,
    setDefaultNavigator,
    setRadarDistance,
    toggleRadarAudioSetting,
    openSettingsModal,
    openPrivacyPolicy,
    syncLocalReminders,
    handleReminderBannerClick,
    dismissReminderBanner,
    toggleRemindersEnabled,
    highlightStudioZone,
    openVehicleVisualModal,
    setVehicleBodyType,
    clearVehiclePhoto,
    handleVehiclePhotoFile,
    openServiceMapModal,
    selectHudZone,
    selectHudTracker,
    openConsumptionModal,
    setConsInputMode,
    saveBaseConsumption,
    resetBaseConsumption,
    getEffectiveBaseConsumption,
    getPhysicsBaseConsumption,
    openDeadlinesModal,
    renewDeadlineOneYear,
    openDeadlineModal,
    saveDeadline,
    deleteDeadline,
    openAddDeadlineModal,
    confirmAddDeadline,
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
    setFuelMode,
    setBudgetGel,
    setFuelGrade,
    markFillLitersManual,
    onFillInputAutoCalc,
    addFillUp,
    openEditFuelModal,
    saveEditedFuelLog,
    deleteFillUp,
    openQuickToolsSheet,
    openDiagnosticsModal,
    selectDashIcon,
    toggleObdCode,
    quickObd,
    addMyObd,
    openEditObdModal,
    saveEditedObdLog,
    toggleObdFixed,
    deleteMyObd,
    openServiceLogModal,
    addMaintLog,
    openEditMaintModal,
    saveEditedMaintLog,
    deleteMaintLog,
    openVehiclePassportModal,
    startHeroVinEdit,
    cancelHeroVinEdit,
    decodeHeroVin,
    confirmApplyHeroVin,
    openEditSpecsModal,
    saveSpecsModal,
    openQrCardModal,
    openDriverGuidesModal,
    toggleGuide,
    openUtilitiesModal,
    checkBattery,
    fromMpg,
    fromL100,
    openExternalLink,
    setOnboardSlide,
    maybeStartSpotlightTutorial,
    startSpotlightTutorial,
    closeSpotlightTutorial
  };
})();
