/* ==========================================================================
   Garage PRO — Automatic In-App Update Notification Checker (v1.0.4)
   Android APK WebView-safe external link opener + Zero system emojis
   ========================================================================== */

window.GP_UPDATER = (function () {
  let latestInfo = null;
  let dismissedCode = null;

  function getCurrentConfig() {
    return Object.assign(
      {
        versionUrl: '',
        appVersionCode: 104,
        appVersionName: '1.0.4',
        apkUrl: 'https://github.com/nikolozberidze022-sys/Garage-Pro/releases/download/latest/GaragePRO.apk',
        isNativeApk: false
      },
      window.GP_PRICES_CONFIG || {}
    );
  }

  function renderVersionLabel() {
    const el = document.getElementById('appVersionLabel');
    if (!el) return;
    const cfg = getCurrentConfig();
    el.textContent = 'ვერსია v' + cfg.appVersionName;
  }

  function showBanner(remote) {
    const ban = document.getElementById('updateBanner');
    if (!ban || !remote) return;
    if (dismissedCode === remote.versionCode) return;

    const titleEl = document.getElementById('updateBannerTitle');
    const subEl = document.getElementById('updateBannerSub');
    if (titleEl) {
      titleEl.textContent = 'დაემატა ახალი ვერსია (v' + (remote.version || '') + ')';
    }
    if (subEl) {
      subEl.textContent = remote.notes
        ? (remote.notes + ' • მონაცემები უცვლელად დარჩება')
        : 'განაახლე აპლიკაცია — შენი მონაცემები უცვლელად დარჩება';
    }
    ban.classList.add('show');
  }

  function dismiss() {
    const ban = document.getElementById('updateBanner');
    if (ban) ban.classList.remove('show');
    if (latestInfo) dismissedCode = latestInfo.versionCode;
  }

  function openDownloadProgressModal(version) {
    const U = window.GP_UTILS;
    const IC = window.GP_ICONS;
    U.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.download(17)} განახლება ${version ? ('v' + U.esc(version)) : ''}</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>
      <p class="modal-sub" id="updDlStatus">იტვირთება ახალი ვერსია — შენი მონაცემები უცვლელად დარჩება...</p>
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

  function startUpdateFromNotification(url, ver) {
    latestInfo = Object.assign({}, latestInfo || {}, { apkUrl: url, version: ver });
    startUpdate();
  }

  /* Native In-App APK Auto-Downloader + Installer (zero browser / zero GitHub URL!) */
  function startUpdate() {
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
    const cfg = getCurrentConfig();
    const IC = window.GP_ICONS;
    const btn = document.getElementById('checkUpdateBtn');
    if (btn && manualClick) {
      btn.innerHTML = 'მოწმდება...';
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
      btn.innerHTML = IC.refresh(14) + ' განახლების შემოწმება';
      btn.disabled = false;
    }

    if (!remote) {
      if (manualClick) window.GP_UTILS.showToast('ოფლაინ რეჟიმი — შემოწმება ვერ მოხერხდა');
      return;
    }

    latestInfo = remote;
    if (remote.versionCode > Number(cfg.appVersionCode || 0)) {
      dismissedCode = null;
      showBanner(remote);
      if (manualClick) window.GP_UTILS.showToast('დაემატა ახალი ვერსია v' + remote.version);
    } else if (manualClick) {
      window.GP_UTILS.showToast('უახლესი ვერსია გაქვს (v' + cfg.appVersionName + ')');
    }
  }

  return {
    check,
    dismiss,
    startUpdate,
    startUpdateFromNotification,
    onDownloadProgress,
    onInstallPermissionNeeded,
    onDownloadDone,
    onDownloadError,
    renderVersionLabel
  };
})();
