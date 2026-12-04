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
    return u === 'mi' ? 'მილი' : 'კმ';
  }

  function unitShort(u) {
    return u === 'mi' ? 'mi' : 'კმ';
  }

  function showToast(msg) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg || 'განახლდა ✓';
    el.classList.add('show');
    clearTimeout(window._gpToastTimer);
    window._gpToastTimer = setTimeout(() => el.classList.remove('show'), 1900);
  }

  function openModal(html) {
    const body = document.getElementById('modalContent');
    const bg = document.getElementById('modalBackdrop');
    if (!body || !bg) return;
    body.innerHTML = html;
    bg.classList.add('open');
  }

  function closeModal() {
    const bg = document.getElementById('modalBackdrop');
    if (bg) bg.classList.remove('open');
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
    closeModal
  };
})();
