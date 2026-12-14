/* ==========================================================================
   Garage PRO — Automatic In-App Update Notification Checker (v1.0.4)
   Android APK WebView-safe external link opener + Zero system emojis
   ========================================================================== */

window.GP_UPDATER = (function () {
  let latestInfo = null;
  let dismissedCode = null;
  let handlingNotifUpdate = false;
  const SEEN_WHATS_NEW_KEY = 'gp_seen_whats_new_vcode';
  const SEEN_WHATS_NEW_FP_KEY = 'gp_seen_whats_new_fp';

  function isPlayStoreBuild() {
    if (window.GP_IS_PLAY_STORE === true) return true;
    if (window.GP_PRICES_CONFIG && window.GP_PRICES_CONFIG.isPlayStore === true) return true;
    try {
      if (window.GarageProNative && typeof window.GarageProNative.isPlayStoreBuild === 'function') {
        return !!window.GarageProNative.isPlayStoreBuild();
      }
    } catch (e) {}
    return false;
  }

  function notesFingerprint(ka, en) {
    const norm = (String(ka || '') + '|' + String(en || '')).replace(/\s+/g, ' ').trim();
    return norm;
  }

  function getCurrentConfig() {
    return Object.assign(
      {
        versionUrl: '',
        appVersionCode: 104,
        appVersionName: '1.0.4',
        appReleaseNotes: '',
        appReleaseNotesEn: '',
        apkUrl: 'https://github.com/nikolozberidze022-sys/Garage-Pro/releases/download/latest/GaragePRO.apk',
        isNativeApk: false,
        isPlayStore: false
      },
      window.GP_PRICES_CONFIG || {}
    );
  }

  function renderNotifStatus() {
    const row = document.getElementById('updateNotifStatusRow');
    const checkBtn = document.getElementById('checkUpdateBtn');
    const playStore = isPlayStoreBuild();
    if (checkBtn) {
      checkBtn.style.display = playStore ? 'none' : '';
    }
    if (!row) return;
    const nat = window.GarageProNative;
    if (playStore || !nat || typeof nat.areNotificationsEnabled !== 'function') {
      row.innerHTML = '';
      return;
    }
    const IC = window.GP_ICONS;
    let enabled = true;
    try { enabled = !!nat.areNotificationsEnabled(); } catch (e) {}
    row.innerHTML = `
      <div class="toggle-row" style="margin-bottom:8px;">
        <div class="row" style="gap:8px;min-width:0;">
          <span style="color:${enabled ? 'var(--green-text)' : 'var(--amber-text)'};">${IC.bell ? IC.bell(15) : ''}</span>
          <div style="font-size:12.5px;font-weight:700;">შეტყობინება</div>
        </div>
        ${enabled
          ? `<span class="badge badge-ok" style="font-size:10.5px;">${IC.check(11)} ჩართულია</span>`
          : `<button type="button" class="btn btn-cyan btn-sm" style="padding:5px 10px;font-size:11px;white-space:nowrap;" onclick="window.GP_UPDATER.requestNotifPerm()">ჩართვა</button>`}
      </div>
    `;
    if (window.GP_I18N && window.GP_I18N.isEn()) {
      window.GP_I18N.applyToDom(row);
    }
  }

  function requestNotifPerm() {
    try {
      if (window.GarageProNative && typeof window.GarageProNative.requestNotificationPermission === 'function') {
        window.GarageProNative.requestNotificationPermission();
        setTimeout(() => { renderNotifStatus(); }, 1200);
      }
    } catch (e) {}
  }

  function renderWhatsNew(remoteOverride) {
    const box = document.getElementById('whatsNewBanner');
    if (!box) return;
    const updBan = document.getElementById('updateBanner');
    if (updBan && updBan.classList.contains('show')) {
      box.classList.remove('show');
      return;
    }

    const cfg = getCurrentConfig();
    const curCode = Number(cfg.appVersionCode || 0);
    if (!curCode) {
      box.classList.remove('show');
      return;
    }

    let seenCode = 0;
    let seenFp = '';
    try {
      seenCode = Number(localStorage.getItem(SEEN_WHATS_NEW_KEY) || 0);
      seenFp = String(localStorage.getItem(SEEN_WHATS_NEW_FP_KEY) || '');
    } catch (e) {}
    if (seenCode >= curCode) {
      box.classList.remove('show');
      return;
    }

    const isEn = window.GP_I18N && window.GP_I18N.isEn();
    const src = (remoteOverride && Number(remoteOverride.versionCode) === curCode)
      ? remoteOverride
      : ((latestInfo && Number(latestInfo.versionCode) === curCode) ? latestInfo : null);

    const notesKa = (src && src.notes) || cfg.appReleaseNotes || '';
    const notesEn = (src && src.notesEn) || cfg.appReleaseNotesEn || notesKa;
    const fp = notesFingerprint(notesKa, notesEn);
    if (!fp || (seenFp && seenFp === fp)) {
      box.classList.remove('show');
      return;
    }
    const bodyTxt = isEn ? (notesEn || notesKa) : (notesKa || notesEn);
    if (!bodyTxt) {
      box.classList.remove('show');
      return;
    }

    const titleEl = document.getElementById('whatsNewTitle');
    const bodyEl = document.getElementById('whatsNewBody');
    const ver = (src && src.version) || cfg.appVersionName || '';
    if (titleEl) {
      titleEl.textContent = isEn
        ? ('What\'s New' + (ver ? (' • v' + ver) : ''))
        : ('რა დაემატა' + (ver ? (' • v' + ver) : ''));
    }
    if (bodyEl) {
      bodyEl.textContent = bodyTxt;
    }
    box.classList.add('show');
  }

  function dismissWhatsNew() {
    const box = document.getElementById('whatsNewBanner');
    if (box) box.classList.remove('show');
    const cfg = getCurrentConfig();
    const curCode = Number(cfg.appVersionCode || 0);
    const src = (latestInfo && Number(latestInfo.versionCode) === curCode) ? latestInfo : null;
    const fp = notesFingerprint((src && src.notes) || cfg.appReleaseNotes || '', (src && src.notesEn) || cfg.appReleaseNotesEn || '');
    try {
      if (curCode > 0) localStorage.setItem(SEEN_WHATS_NEW_KEY, String(curCode));
      if (fp) localStorage.setItem(SEEN_WHATS_NEW_FP_KEY, fp);
    } catch (e) {}
  }

  function renderVersionLabel() {
    const el = document.getElementById('appVersionLabel');
    if (el) {
      const cfg = getCurrentConfig();
      el.textContent = 'ვერსია v' + cfg.appVersionName;
      if (window.GP_I18N && window.GP_I18N.isEn()) {
        window.GP_I18N.applyToDom(el);
      }
    }
    renderNotifStatus();
    if (latestInfo && latestInfo.versionCode > Number(getCurrentConfig().appVersionCode || 0)) {
      const ban = document.getElementById('updateBanner');
      if (ban && ban.classList.contains('show')) showBanner(latestInfo);
    }
    renderWhatsNew();
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') renderNotifStatus();
  });

  function showBanner(remote) {
    if (isPlayStoreBuild()) return;
    const ban = document.getElementById('updateBanner');
    if (!ban || !remote) return;
    if (dismissedCode === remote.versionCode) return;

    const titleEl = document.getElementById('updateBannerTitle');
    const subEl = document.getElementById('updateBannerSub');
    const isEn = window.GP_I18N && window.GP_I18N.isEn();
    if (titleEl) {
      titleEl.textContent = isEn
        ? ('New Version Available (v' + (remote.version || '') + ')')
        : ('დაემატა ახალი ვერსია (v' + (remote.version || '') + ')');
    }
    if (subEl) {
      if (isEn) {
        subEl.textContent = remote.notesEn
          ? (remote.notesEn + ' • Your data stays safe')
          : 'New features & improvements • Your data stays safe';
      } else {
        subEl.textContent = remote.notes
          ? (remote.notes + ' • თქვენი მონაცემები უცვლელად შეინახება')
          : 'განაახლეთ აპლიკაცია — თქვენი მონაცემები უცვლელად შეინახება';
      }
    }
    ban.classList.add('show');
    const wn = document.getElementById('whatsNewBanner');
    if (wn) wn.classList.remove('show');
  }

  function dismiss() {
    const ban = document.getElementById('updateBanner');
    if (ban) ban.classList.remove('show');
    if (latestInfo) dismissedCode = latestInfo.versionCode;
    renderWhatsNew();
  }

  function openDownloadProgressModal(version) {
    const U = window.GP_UTILS;
    const IC = window.GP_ICONS;
    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.download(17)} განახლება ${version ? ('v' + U.esc(version)) : ''}</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>
      <p class="modal-sub" id="updDlStatus">მიმდინარეობს ახალი ვერსიის ჩამოტვირთვა — თქვენი მონაცემები უცვლელად შეინახება...</p>
      <div class="pbar" style="height:8px;margin:10px 0 6px;">
        <div class="pfill" id="updDlBar" style="width:2%;background:var(--accent);"></div>
      </div>
      <div id="updDlPct" class="tnum" style="text-align:right;font-size:12px;font-weight:800;color:var(--accent-text);">1%</div>
    `);
  }

  function onDownloadProgress(pct) {
    const p = Math.max(1, Math.min(100, Math.round(Number(pct || 0))));
    const bar = document.getElementById('updDlBar');
    const txt = document.getElementById('updDlPct');
    const st = document.getElementById('updDlStatus');
    if (bar) bar.style.width = p + '%';
    if (txt) txt.textContent = p + '%';
    if (st && p >= 100) st.textContent = 'ჩამოტვირთვა დასრულდა — იხსნება ინსტალერი...';
  }

  function onInstallPermissionNeeded() {
    const st = document.getElementById('updDlStatus');
    if (st) st.textContent = 'ჩართე „Allow from this source“ Garage PRO-სთვის და დაბრუნდი უკან — განახლება ავტომატურად გაგრძელდება.';
    window.GP_UTILS.showToast('ჩართე ინსტალაციის ნებართვა და დაბრუნდი აპში');
  }

  function onDownloadDone() {
    window.GP_UTILS.closeModal();
  }

  function onDownloadError(msg) {
    const cfg = getCurrentConfig();
    const targetUrl = (latestInfo && latestInfo.apkUrl) || cfg.apkUrl;
    const U = window.GP_UTILS;
    const IC = window.GP_ICONS;
    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.download(17)} განახლება</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>
      <p class="modal-sub">${U.esc(msg || 'ჩამოტვირთვა ვერ მოხერხდა')} — სცადე ხელახლა ან გადმოწერე ბრაუზერიდან:</p>
      <button type="button" class="btn btn-green" style="width:100%;margin-bottom:8px;" onclick="window.GP_UPDATER.startUpdate()">ხელახლა ცდა</button>
      <button type="button" class="btn btn-ghost btn-sm" style="width:100%;" onclick="window.GarageProNative && window.GarageProNative.openExternalUrl('${U.esc(targetUrl)}')">ბრაუზერით ჩამოტვირთვა</button>
    `);
  }

  function startUpdateFromNotification(url, ver, vcode) {
    if (isPlayStoreBuild() || !url || handlingNotifUpdate) return;
    handlingNotifUpdate = true;
    latestInfo = Object.assign({}, latestInfo || {}, {
      apkUrl: url,
      version: ver || '',
      versionCode: Number(vcode || 0) || (latestInfo && latestInfo.versionCode) || 0
    });
    try {
      startUpdate();
    } finally {
      setTimeout(() => { handlingNotifUpdate = false; }, 1500);
    }
  }

  function checkPendingNotificationUpdate() {
    if (isPlayStoreBuild()) return false;
    try {
      const nat = window.GarageProNative;
      if (!nat || typeof nat.consumePendingNotificationUpdate !== 'function') return false;
      const raw = nat.consumePendingNotificationUpdate();
      if (!raw || !String(raw).trim()) return false;
      const payload = JSON.parse(raw);
      if (payload && payload.url) {
        startUpdateFromNotification(payload.url, payload.versionName || '', payload.versionCode || 0);
        return true;
      }
    } catch (e) {}
    return false;
  }

  /* Native In-App APK Auto-Downloader + Installer (GitHub APK builds only; disabled on Play Store) */
  function startUpdate() {
    if (isPlayStoreBuild()) return;
    const cfg = getCurrentConfig();
    const U = window.GP_UTILS;
    const IC = window.GP_ICONS;
    const isApk = cfg.isNativeApk || (window.GarageProNative && window.GarageProNative.isAvailable && window.GarageProNative.isAvailable()) || location.protocol === 'capacitor:';

    if (isApk) {
      const targetUrl = (latestInfo && latestInfo.apkUrl) || cfg.apkUrl;
      const targetVer = (latestInfo && latestInfo.version) || '';
      if (targetUrl) {
        if (window.GarageProNative && typeof window.GarageProNative.downloadAndInstallApk === 'function') {
          try {
            openDownloadProgressModal(targetVer);
            window.GarageProNative.downloadAndInstallApk(targetUrl, targetVer);
            return;
          } catch (e) {}
        }
        if (window.GarageProNative && typeof window.GarageProNative.openExternalUrl === 'function') {
          try {
            window.GarageProNative.openExternalUrl(targetUrl);
            U.showToast('იწყება ახალი ვერსიის ჩამოტვირთვა...');
            return;
          } catch (e) {}
        }
        U.openModal(`
          <div class="modal-head">
            <h3 class="modal-title">${IC.download(17)} ახალი ვერსიის ჩამოტვირთვა</h3>
            <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
          </div>
          <p class="modal-sub">განახლებისას შენი ყველა მანქანა და ისტორია უცვლელად შენარჩუნდება.</p>
          <a href="${U.esc(targetUrl)}" target="_blank" rel="noopener" class="btn btn-green" style="width:100%;">
            ${IC.download(15)} <span>GaragePRO.apk ჩამოტვირთვა</span>
          </a>
        `);
        return;
      }
    }

    // For Web PWA: reload fresh version cleanly
    U.showToast('ვერსია ნახლდება...');
    setTimeout(() => location.reload(), 250);
  }

  async function check(manualClick) {
    renderVersionLabel();
    if (isPlayStoreBuild()) return;
    const isEn = !!(window.GP_I18N && window.GP_I18N.isEn());
    const cfg = getCurrentConfig();
    const IC = window.GP_ICONS;
    const btn = document.getElementById('checkUpdateBtn');
    if (btn && manualClick) {
      btn.innerHTML = isEn ? 'Checking...' : 'მოწმდება...';
      btn.disabled = true;
    }

    const urls = [];
    if (cfg.versionUrl) {
      urls.push(cfg.versionUrl + (cfg.versionUrl.includes('?') ? '&' : '?') + 't=' + Date.now());
    }
    urls.push('./data/version.json?t=' + Date.now());

    let remote = null;
    for (const u of urls) {
      try {
        const res = await fetch(u, { cache: 'no-store' });
        if (res.ok) {
          const j = await res.json();
          if (j && typeof j.versionCode === 'number') {
            remote = j;
            break;
          }
        }
      } catch (e) {}
    }

    if (btn && manualClick) {
      btn.innerHTML = IC.refresh(14) + (isEn ? ' Check for Updates' : ' განახლების შემოწმება');
      btn.disabled = false;
    }

    if (!remote) {
      if (manualClick) window.GP_UTILS.showToast(isEn ? 'Offline mode — update check unavailable' : 'ოფლაინ რეჟიმი — შემოწმება ვერ მოხერხდა');
      return;
    }

    latestInfo = remote;
    if (remote.versionCode > Number(cfg.appVersionCode || 0)) {
      dismissedCode = null;
      showBanner(remote);
      if (manualClick) window.GP_UTILS.showToast(isEn ? ('New version available: v' + remote.version) : ('დაემატა ახალი ვერსია v' + remote.version));
    } else {
      renderWhatsNew(remote);
      if (manualClick) {
        window.GP_UTILS.showToast(isEn ? ('You have the latest version (v' + cfg.appVersionName + ')') : ('დაყენებულია უახლესი ვერსია (v' + cfg.appVersionName + ')'));
      }
    }
  }

  return {
    check,
    dismiss,
    startUpdate,
    startUpdateFromNotification,
    checkPendingNotificationUpdate,
    isPlayStoreBuild,
    onDownloadProgress,
    onInstallPermissionNeeded,
    onDownloadDone,
    onDownloadError,
    renderVersionLabel,
    renderNotifStatus,
    requestNotifPerm,
    renderWhatsNew,
    dismissWhatsNew
  };
})();
