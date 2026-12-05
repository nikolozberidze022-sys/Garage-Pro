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

  /* Audit Bug #2 Fix: reliable external APK opener in Android WebView */
  function startUpdate() {
    const cfg = getCurrentConfig();
    const U = window.GP_UTILS;
    const IC = window.GP_ICONS;
    const isApk = cfg.isNativeApk || (window.GarageProNative && window.GarageProNative.isAvailable && window.GarageProNative.isAvailable()) || location.protocol === 'capacitor:';

    if (isApk) {
      const targetUrl = (latestInfo && latestInfo.apkUrl) || cfg.apkUrl;
      if (targetUrl) {
        if (window.GarageProNative && typeof window.GarageProNative.openExternalUrl === 'function') {
          try {
            window.GarageProNative.openExternalUrl(targetUrl);
            U.showToast('ბრაუზერში იწყება ახალი APK-ს ჩამოტვირთვა...');
            return;
          } catch (e) {}
        }
        // Fallback clickable modal if WebView blocks automatic external open
        U.openModal(`
          <div class="modal-head">
            <h3 class="modal-title">${IC.download(17)} ახალი ვერსიის ჩამოტვირთვა</h3>
            <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
          </div>
          <p class="modal-sub">დააჭირე ღილაკს Chrome-ში ჩამოსატვირთად — განახლებისას შენი ყველა მანქანა და ისტორია უცვლელად შენარჩუნდება.</p>
          <a href="${U.esc(targetUrl)}" target="_blank" rel="noopener" class="btn btn-green" style="width:100%;margin-bottom:8px;">
            ${IC.download(15)} <span>GaragePRO.apk ჩამოტვირთვა</span>
          </a>
          <button type="button" class="btn btn-ghost btn-sm" style="width:100%;" onclick="window.GP_VIN.copyVin('${U.esc(targetUrl)}')">
            ${IC.copy(14)} <span>ბმულის კოპირება</span>
          </button>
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
    renderVersionLabel
  };
})();
