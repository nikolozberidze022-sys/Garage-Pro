/* ==========================================================================
   Garage PRO — Automatic In-App Update Notification Checker
   Silently checks data/version.json when online; 100% silent & safe offline!
   ========================================================================== */

window.GP_UPDATER = (function () {
  let latestInfo = null;
  let dismissedCode = null;

  function getCurrentConfig() {
    return Object.assign(
      {
        versionUrl: '',
        appVersionCode: 103,
        appVersionName: '1.0.3',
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

    const U = window.GP_UTILS;
    const titleEl = document.getElementById('updateBannerTitle');
    const subEl = document.getElementById('updateBannerSub');
    if (titleEl) {
      titleEl.textContent = '🚀 დაემატა ახალი ვერსია (v' + (remote.version || '') + ')';
    }
    if (subEl) {
      subEl.textContent = remote.notes
        ? (remote.notes + ' • მონაცემები შენარჩუნდება')
        : 'განაახლე აპლიკაცია — შენი მონაცემები უცვლელად დარჩება';
    }
    ban.classList.add('show');
  }

  function dismiss() {
    const ban = document.getElementById('updateBanner');
    if (ban) ban.classList.remove('show');
    if (latestInfo) dismissedCode = latestInfo.versionCode;
  }

  function startUpdate() {
    const cfg = getCurrentConfig();
    if (cfg.isNativeApk || (latestInfo && latestInfo.apkUrl && (location.protocol === 'capacitor:' || location.hostname === 'localhost'))) {
      const targetUrl = (latestInfo && latestInfo.apkUrl) || cfg.apkUrl;
      if (targetUrl) {
        window.open(targetUrl, '_blank', 'noopener');
        window.GP_UTILS.showToast('იწყება ახალი ვერსიის ჩამოტვირთვა...');
        return;
      }
    }
    // For Web PWA: clear SW cache & reload fresh version
    window.GP_UTILS.showToast('ვერსია ნახლდება...');
    setTimeout(() => location.reload(), 250);
  }

  async function check(manualClick) {
    renderVersionLabel();
    const cfg = getCurrentConfig();
    const btn = document.getElementById('checkUpdateBtn');
    if (btn && manualClick) {
      btn.textContent = '⏳ მოწმდება...';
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
      btn.textContent = '🔄 განახლების შემოწმება';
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
      if (manualClick) window.GP_UTILS.showToast('დაემატა ახალი ვერსია v' + remote.version + ' 🚀');
    } else if (manualClick) {
      window.GP_UTILS.showToast('უახლესი ვერსია გაქვს (v' + cfg.appVersionName + ') ✓');
    }
  }

  return {
    check,
    dismiss,
    startUpdate,
    renderVersionLabel
  };
})();
