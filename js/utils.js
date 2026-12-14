/* ==========================================================================
   Garage PRO — Core Utilities (Safe HTML escaping, unique IDs, formatters)
   ========================================================================== */

window.GP_UTILS = (function () {
  let seq = 0;

  function makeId(prefix) {
    seq += 1;
    return (prefix || 'id') + '_' + Date.now().toString(36) + '_' + seq.toString(36) + '_' + Math.random().toString(36).slice(2, 5);
  }

  function esc(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function todayIso() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function daysUntil(isoDate) {
    if (!isoDate) return null;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const parts = String(isoDate).split('-');
    if (parts.length !== 3) return null;
    const target = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    if (isNaN(target.getTime())) return null;
    return Math.round((target - today) / 86400000);
  }

  function fmtInt(n) {
    return Math.round(Number(n || 0)).toLocaleString('en-US');
  }

  function fmtGel(n) {
    return Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ₾';
  }

  function unitLong(u) {
    const isEn = window.GP_I18N && window.GP_I18N.isEn();
    if (isEn) return u === 'mi' ? 'mi' : 'km';
    return u === 'mi' ? 'მილი' : 'კმ';
  }

  function unitShort(u) {
    const isEn = window.GP_I18N && window.GP_I18N.isEn();
    if (isEn) return u === 'mi' ? 'mi' : 'km';
    return u === 'mi' ? 'mi' : 'კმ';
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    let txt = msg || 'განახლდა ✓';
    if (window.GP_I18N && window.GP_I18N.isEn()) {
      txt = window.GP_I18N.translateText(txt);
    }
    el.textContent = txt;
    el.classList.add('show');
    clearTimeout(window._gpToastTimer);
    window._gpToastTimer = setTimeout(() => el.classList.remove('show'), 1900);
  }

  function openModal(html) {
    const body = document.getElementById('modalContent');
    const bg = document.getElementById('modalBackdrop');
    if (!body || !bg) return;
    body.innerHTML = html;
    if (window.GP_I18N && window.GP_I18N.isEn()) {
      window.GP_I18N.applyToDom(body);
    }
    bg.classList.add('open');
  }

  function closeModal() {
    const bg = document.getElementById('modalBackdrop');
    if (bg) bg.classList.remove('open');
  }

  function copyText(txt, toastMsg) {
    const val = String(txt == null ? '' : txt);
    const done = () => showToast(toastMsg || 'დაკოპირდა ✓');
    const fallback = () => {
      try {
        const ta = document.createElement('textarea');
        ta.value = val;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        done();
      } catch (e) {
        showToast('კოპირება ვერ მოხერხდა');
      }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(val).then(done, fallback);
    } else {
      fallback();
    }
  }

  return {
    makeId,
    esc,
    todayIso,
    daysUntil,
    fmtInt,
    fmtGel,
    unitLong,
    unitShort,
    showToast,
    openModal,
    closeModal,
    copyText
  };
})();
