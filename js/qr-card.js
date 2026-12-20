/* ==========================================================================
   Garage PRO — Permanent Offline Windshield QR Card Generator (v1.0.6)
   Privacy-First: Phone number is NEVER printed on the windshield card and
   NEVER shown on the mini-page — 1-tap direct Call / WhatsApp / SMS!
   Zero external QR APIs • Zero server storage • Never expires!
   ========================================================================== */

window.GP_QR_CARD = (function () {
  const STORAGE_KEY = 'garage_pro_qr_cards_v1';
  const CARD_BASE_URL = 'https://garagepro.pages.dev/card.html';
  const FONT = '"Segoe UI", "Noto Sans Georgian", -apple-system, BlinkMacSystemFont, sans-serif';

  let currentStyle = 'dark'; // 'dark' | 'light'

  function loadMap() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  }

  function saveMap(map) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
    } catch (e) {}
  }

  function getCarKey() {
    const v = window.GP_APP && window.GP_APP.getActiveVehicle ? window.GP_APP.getActiveVehicle() : null;
    return v && v.id ? v.id : 'default';
  }

  function normalizePhone(raw) {
    let d = String(raw || '').replace(/\D/g, '');
    if (d.length === 9 && d.startsWith('5')) d = '995' + d;
    if (d.length === 10 && d.startsWith('05')) d = '995' + d.slice(1);
    return d;
  }

  function formatPlate(raw) {
    const clean = String(raw || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
    if (/^[A-Z]{2}\d{3}[A-Z]{2}$/.test(clean)) {
      return clean.slice(0, 2) + '-' + clean.slice(2, 5) + '-' + clean.slice(5);
    }
    return String(raw || '').trim().toUpperCase().slice(0, 14);
  }

  function encodePayloadBase64Url(obj) {
    const bytes = new TextEncoder().encode(JSON.stringify(obj));
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function buildCardUrl(phoneDigits, plateClean) {
    const payload = { p: phoneDigits };
    if (plateClean) payload.c = plateClean;
    return CARD_BASE_URL + '#d=' + encodePayloadBase64Url(payload);
  }

  function getInputs() {
    const phoneEl = document.getElementById('qrPhoneInput');
    const plateEl = document.getElementById('qrPlateInput');
    let rawPhone = '';
    let rawPlate = '';
    if (phoneEl || plateEl) {
      rawPhone = phoneEl ? phoneEl.value.trim() : '';
      rawPlate = plateEl ? plateEl.value.trim() : '';
    } else {
      const map = loadMap();
      const saved = map[getCarKey()] || map.default || null;
      rawPhone = saved && saved.phone ? String(saved.phone).trim() : '';
      rawPlate = saved && saved.plate ? String(saved.plate).trim() : '';
    }
    const digits = normalizePhone(rawPhone);
    const platePretty = formatPlate(rawPlate);
    const plateClean = rawPlate.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
    return { rawPhone, rawPlate, digits, platePretty, plateClean };
  }

  function persistCurrentInputs() {
    const { rawPhone, rawPlate } = getInputs();
    const map = loadMap();
    const prev = map[getCarKey()] || {};
    const phoneEl = document.getElementById('qrPhoneInput');
    const plateEl = document.getElementById('qrPlateInput');
    map[getCarKey()] = {
      phone: phoneEl ? rawPhone : (rawPhone || prev.phone || ''),
      plate: plateEl ? rawPlate : (rawPlate || prev.plate || ''),
      style: currentStyle
    };
    saveMap(map);
  }

  function roundRect(ctx, x, y, w, h, r) {
    const q = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + q, y);
    ctx.arcTo(x + w, y, x + w, y + h, q);
    ctx.arcTo(x + w, y + h, x, y + h, q);
    ctx.arcTo(x, y + h, x, y, q);
    ctx.arcTo(x, y, x + w, y, q);
    ctx.closePath();
  }

  function renderCanvas(phoneDigits, platePretty, urlTarget, style) {
    const canvas = document.getElementById('qrCardCanvas');
    if (!canvas || typeof window.qrcode !== 'function') return false;
    const ctx = canvas.getContext('2d');
    const W = 1400, H = 840;
    canvas.width = W;
    canvas.height = H;

    const isLight = style === 'light';

    // Background
    if (isLight) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, W, H);
    } else {
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, '#0f211b');
      bg.addColorStop(0.55, '#09120f');
      bg.addColorStop(1, '#060a09');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      const glow = ctx.createRadialGradient(340, 420, 30, 340, 420, 520);
      glow.addColorStop(0, 'rgba(201, 169, 110, 0.14)');
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, W, H);
    }

    // Outer frame
    roundRect(ctx, 28, 28, W - 56, H - 56, 40);
    ctx.strokeStyle = isLight ? '#182420' : 'rgba(201, 169, 110, 0.58)';
    ctx.lineWidth = isLight ? 4 : 3;
    ctx.stroke();

    roundRect(ctx, 42, 42, W - 84, H - 84, 30);
    ctx.strokeStyle = isLight ? 'rgba(24, 36, 32, 0.14)' : 'rgba(255, 255, 255, 0.07)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Brand badge top-left
    roundRect(ctx, 92, 92, 275, 58, 29);
    ctx.fillStyle = isLight ? '#0e1915' : 'rgba(201, 169, 110, 0.14)';
    ctx.fill();
    ctx.strokeStyle = isLight ? '#0e1915' : 'rgba(201, 169, 110, 0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = isLight ? '#e7cb95' : '#e7cb95';
    ctx.font = '900 25px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GARAGE PRO', 92 + 137.5, 122);

    // Georgian License Plate (if provided)
    let headlineY = 390;
    if (platePretty) {
      const px = 92, py = 198, pw = 450, ph = 104;
      ctx.save();
      if (!isLight) {
        ctx.shadowColor = 'rgba(0,0,0,0.5)';
        ctx.shadowBlur = 24;
        ctx.shadowOffsetY = 10;
      }
      roundRect(ctx, px, py, pw, ph, 16);
      ctx.fillStyle = '#f8faf9';
      ctx.fill();
      ctx.restore();

      ctx.save();
      roundRect(ctx, px, py, pw, ph, 16);
      ctx.clip();
      ctx.fillStyle = '#1a4bb8';
      ctx.fillRect(px, py, 64, ph);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(px + 14, py + 16, 36, 24);
      ctx.fillStyle = '#d81e2a';
      ctx.fillRect(px + 29, py + 16, 6, 24);
      ctx.fillRect(px + 14, py + 25, 36, 6);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 21px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText('GE', px + 32, py + 76);
      ctx.restore();

      roundRect(ctx, px, py, pw, ph, 16);
      ctx.strokeStyle = '#141917';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.fillStyle = '#0d1211';
      ctx.font = '900 56px ' + FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(platePretty, px + 64 + (pw - 64) / 2, py + ph / 2 + 2, pw - 86);
    } else {
      headlineY = 325;
    }

    // Bilingual Call-To-Action Headline (KA / EN)
    const isEnCard = !!(window.GP_I18N && window.GP_I18N.isEn());
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isLight ? '#0d1512' : '#f4f8f6';
    ctx.font = '900 48px ' + FONT;
    ctx.fillText(isEnCard ? 'If my car blocks you,' : 'თუ ხელს გიშლით,', 92, headlineY);
    ctx.fillStyle = isLight ? '#8f6b2c' : '#e7cb95';
    ctx.fillText(isEnCard ? 'Scan the QR Code' : 'დაასკანერეთ QR', 92, headlineY + 66);

    ctx.fillStyle = isLight ? '#3d4f48' : '#a9bbb3';
    ctx.font = '600 26px ' + FONT;
    ctx.fillText(isEnCard ? 'Point your camera — 1-tap contact' : 'მიუშვირეთ ტელეფონის კამერა — 1 კლიკით', 92, headlineY + 144);
    ctx.fillText(isEnCard ? 'Direct Call, WhatsApp, or SMS' : 'პირდაპირი დარეკვა, WhatsApp ან SMS', 92, headlineY + 184);

    // Privacy-First Pill (NEVER displays raw phone number on the windshield!)
    const pillY = 648;
    roundRect(ctx, 92, pillY, 470, 78, 22);
    ctx.fillStyle = isLight ? 'rgba(20, 92, 66, 0.09)' : 'rgba(57, 165, 122, 0.14)';
    ctx.fill();
    ctx.strokeStyle = isLight ? 'rgba(20, 92, 66, 0.42)' : 'rgba(92, 214, 160, 0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Small vector lock icon inside pill
    const lx = 132, ly = pillY + 39;
    ctx.strokeStyle = isLight ? '#145c42' : '#5cd6a0';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.arc(lx, ly - 6, 7, Math.PI, 0);
    ctx.stroke();
    roundRect(ctx, lx - 10, ly - 5, 20, 16, 4);
    ctx.stroke();

    ctx.fillStyle = isLight ? '#145c42' : '#5cd6a0';
    ctx.font = '800 26px ' + FONT;
    ctx.textAlign = 'left';
    ctx.fillText(isEnCard ? 'Number Hidden • 1-Tap Contact' : 'ნომერი დაფარულია • 1 კლიკით კავშირი', 158, pillY + 41, 386);

    // Right side: Crisp High-Contrast QR Box
    const qBox = 580, qx = W - 92 - qBox, qy = (H - qBox) / 2 - 20;
    ctx.save();
    if (!isLight) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 40;
      ctx.shadowOffsetY = 14;
    }
    roundRect(ctx, qx, qy, qBox, qBox, 36);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();

    if (isLight) {
      roundRect(ctx, qx, qy, qBox, qBox, 36);
      ctx.strokeStyle = '#141c19';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    const qr = window.qrcode(0, 'M');
    qr.addData(urlTarget);
    qr.make();
    const count = qr.getModuleCount();
    const pad = 42;
    const cell = (qBox - pad * 2) / count;
    ctx.fillStyle = '#09110e';
    for (let r = 0; r < count; r++) {
      for (let col = 0; col < count; col++) {
        if (qr.isDark(r, col)) {
          ctx.fillRect(
            qx + pad + col * cell,
            qy + pad + r * cell,
            Math.ceil(cell),
            Math.ceil(cell)
          );
        }
      }
    }

    ctx.fillStyle = isLight ? '#52665e' : '#8fa39b';
    ctx.font = '700 21px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(isEnCard ? 'Permanent QR Card • Garage PRO' : 'სამუდამო QR ბარათი • Garage PRO', qx + qBox / 2, qy + qBox + 42);
    return true;
  }

  function updatePreview(saveToStorage) {
    if (saveToStorage !== false) persistCurrentInputs();
    const { digits, platePretty, plateClean } = getInputs();
    const previewWrap = document.getElementById('qrPreviewWrap');
    const emptyHint = document.getElementById('qrEmptyHint');
    const subEl = document.getElementById('qrSummarySub');

    if (!digits || digits.length < 7) {
      if (previewWrap) previewWrap.style.display = 'none';
      if (emptyHint) emptyHint.style.display = 'block';
      if (subEl) subEl.textContent = 'ნომერი დაფარულია • სამუდამო ბარათი';
      return;
    }

    const url = buildCardUrl(digits, plateClean);
    const ok = renderCanvas(digits, platePretty, url, currentStyle);
    if (ok) {
      if (previewWrap) previewWrap.style.display = 'block';
      if (emptyHint) emptyHint.style.display = 'none';
      if (subEl) subEl.textContent = (platePretty ? platePretty + ' • ' : '') + 'მზაა ამოსაბეჭდად';
    }
  }

  function setStyle(style) {
    currentStyle = style === 'light' ? 'light' : 'dark';
    const bDark = document.getElementById('qrStyleDark');
    const bLight = document.getElementById('qrStyleLight');
    if (bDark) bDark.classList.toggle('active', currentStyle === 'dark');
    if (bLight) bLight.classList.toggle('active', currentStyle === 'light');
    updatePreview(true);
    refreshModalPreviewIfOpen();
  }

  function refreshModalPreviewIfOpen() {
    const img = document.getElementById('qrModalPreviewImg');
    const canvas = document.getElementById('qrCardCanvas');
    if (img && canvas) {
      img.src = canvas.toDataURL('image/png');
    }
    const mDark = document.getElementById('qrModalStyleDark');
    const mLight = document.getElementById('qrModalStyleLight');
    if (mDark) mDark.classList.toggle('active', currentStyle === 'dark');
    if (mLight) mLight.classList.toggle('active', currentStyle === 'light');
  }

  function openPrintPreview() {
    const isEn = !!(window.GP_I18N && window.GP_I18N.isEn());
    const IC = window.GP_ICONS;
    const { digits, platePretty } = getInputs();
    if (!digits || digits.length < 7) {
      window.GP_UTILS.showToast(isEn ? 'Enter phone number first' : 'ჯერ შეიყვანეთ ტელეფონის ნომერი');
      return;
    }
    updatePreview(true);
    const canvas = document.getElementById('qrCardCanvas');
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    const titleSub = platePretty
      ? ((isEn ? 'Plate: ' : 'სერია: ') + platePretty + (isEn ? ' • Number hidden' : ' • ნომერი დაფარულია'))
      : (isEn ? 'Number hidden • Permanent card' : 'ნომერი დაფარულია • სამუდამო ბარათი');

    const html = `
      <div class="modal-head">
        <div>
          <div style="font-weight:800; font-size:calc(16px * var(--fs));">${isEn ? 'Printable QR Card' : 'დასაბეჭდი QR ბარათი'}</div>
          <div style="font-size:calc(12px * var(--fs)); color:var(--muted); margin-top:2px;">${window.GP_UTILS.esc(titleSub)}</div>
        </div>
        <div class="row" style="gap:6px;">
          <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_APP.openQrCardModal()">${isEn ? '← Back' : '← უკან'}</button>
          <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()" aria-label="${isEn ? 'Close' : 'დახურვა'}">${IC ? IC.x(15) : '×'}</button>
        </div>
      </div>
      <div class="seg-bar" style="margin:10px 0;">
        <button type="button" class="seg-btn ${currentStyle === 'dark' ? 'active' : ''}" id="qrModalStyleDark" onclick="window.GP_QR_CARD.setStyle('dark')">${isEn ? 'Dark (Premium)' : 'მუქი (პრემიუმ)'}</button>
        <button type="button" class="seg-btn ${currentStyle === 'light' ? 'active' : ''}" id="qrModalStyleLight" onclick="window.GP_QR_CARD.setStyle('light')">${isEn ? 'Light (Printable)' : 'თეთრი (საბეჭდი)'}</button>
      </div>
      <img id="qrModalPreviewImg" src="${dataUrl}" alt="Garage PRO QR Card" style="width:100%; height:auto; display:block; border-radius:14px; border:1px solid var(--hairline); margin-bottom:12px;" />
      <button type="button" class="btn btn-cyan" style="width:100%; margin-bottom:8px;" onclick="window.GP_QR_CARD.shareOrSavePng()">${isEn ? 'Save / Share Card (PNG)' : 'ბარათის შენახვა / გაზიარება (PNG)'}</button>
      <div class="row" style="gap:8px;">
        <button type="button" class="btn btn-ghost btn-sm" style="flex:1;" onclick="window.GP_QR_CARD.openMiniPage()">${isEn ? 'Open Mini-Page' : 'მინი-გვერდის ნახვა'}</button>
        <button type="button" class="btn btn-ghost btn-sm" style="flex:1;" onclick="window.GP_QR_CARD.copyMiniLink()">${isEn ? 'Copy Link' : 'ბმულის კოპირება'}</button>
      </div>
    `;
    window.GP_UTILS.openModal(html);
  }

  function syncForCar() {
    const map = loadMap();
    const saved = map[getCarKey()] || map.default || null;
    const phoneEl = document.getElementById('qrPhoneInput');
    const plateEl = document.getElementById('qrPlateInput');
    if (phoneEl && saved && saved.phone !== undefined) phoneEl.value = saved.phone;
    if (plateEl && saved && saved.plate !== undefined) plateEl.value = saved.plate;
    if (saved && saved.style) {
      currentStyle = saved.style === 'light' ? 'light' : 'dark';
      const bDark = document.getElementById('qrStyleDark');
      const bLight = document.getElementById('qrStyleLight');
      if (bDark) bDark.classList.toggle('active', currentStyle === 'dark');
      if (bLight) bLight.classList.toggle('active', currentStyle === 'light');
    }
    updatePreview(false);
  }

  async function shareOrSavePng() {
    const isEn = !!(window.GP_I18N && window.GP_I18N.isEn());
    const { digits, plateClean } = getInputs();
    if (!digits || digits.length < 7) {
      window.GP_UTILS.showToast(isEn ? 'Enter phone number first' : 'ჯერ შეიყვანეთ ტელეფონის ნომერი');
      return;
    }
    updatePreview(true);
    const canvas = document.getElementById('qrCardCanvas');
    if (!canvas) return;
    const filename = 'GaragePRO_QR_' + (plateClean || 'Card') + '.png';
    const dataUrl = canvas.toDataURL('image/png');

    // 1) Native Android APK Share Sheet (saves/sends crisp PNG directly!)
    if (window.GarageProNative && typeof window.GarageProNative.shareImageBase64 === 'function') {
      const b64 = dataUrl.split(',')[1];
      window.GarageProNative.shareImageBase64(filename, b64);
      window.GP_UTILS.showToast(isEn ? 'QR card ready to share' : 'QR ბარათი მზადაა გასაზიარებლად');
      return;
    }

    // 2) Modern Mobile Web Share API (iPhone Safari / Android Chrome)
    try {
      const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
      if (blob && navigator.share && navigator.canShare) {
        const file = new File([blob], filename, { type: 'image/png' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: isEn ? 'Garage PRO — Windshield Privacy QR Card' : 'Garage PRO — საქარე მინის QR ბარათი'
          });
          return;
        }
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return;
    }

    // 3) Direct PNG Download fallback
    try {
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.GP_UTILS.showToast(isEn ? 'QR card saved (PNG)' : 'QR ბარათი შენახულია (PNG)');
    } catch (e) {
      window.GP_UTILS.showToast(isEn ? 'Could not save file' : 'შენახვა ვერ მოხერხდა');
    }
  }

  function openMiniPage() {
    const isEn = !!(window.GP_I18N && window.GP_I18N.isEn());
    const { digits, plateClean } = getInputs();
    if (!digits || digits.length < 7) {
      window.GP_UTILS.showToast(isEn ? 'Enter phone number first' : 'ჯერ შეიყვანეთ ტელეფონის ნომერი');
      return;
    }
    const url = buildCardUrl(digits, plateClean);
    if (window.GarageProNative && typeof window.GarageProNative.openExternalUrl === 'function') {
      window.GarageProNative.openExternalUrl(url);
    } else {
      window.open(url, '_blank', 'noopener');
    }
  }

  function copyMiniLink() {
    const isEn = !!(window.GP_I18N && window.GP_I18N.isEn());
    const { digits, plateClean } = getInputs();
    if (!digits || digits.length < 7) {
      window.GP_UTILS.showToast(isEn ? 'Enter phone number first' : 'ჯერ შეიყვანეთ ტელეფონის ნომერი');
      return;
    }
    const url = buildCardUrl(digits, plateClean);
    window.GP_UTILS.copyText(url, isEn ? 'Permanent mini-page link copied' : 'მინი-გვერდის სამუდამო ბმული დაკოპირდა');
  }

  return {
    syncForCar,
    updatePreview,
    setStyle,
    openPrintPreview,
    shareOrSavePng,
    openMiniPage,
    copyMiniLink
  };
})();
