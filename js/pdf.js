/* ==========================================================================
   Garage PRO — Printable / Shareable Service History PDF Report
   Android APK WebView-safe (Native Share + Web Share + Copy Text + Print)
   Full Formal KA / EN Bilingual Support
   ========================================================================== */

window.GP_PDF = (function () {
  function isEn() {
    return !!(window.GP_I18N && window.GP_I18N.isEn());
  }

  function trVal(txt) {
    if (!txt) return '';
    if (isEn() && window.GP_I18N && typeof window.GP_I18N.translateText === 'function') {
      return window.GP_I18N.translateText(String(txt));
    }
    return String(txt);
  }

  function buildReportInnerHtml(car) {
    const U = window.GP_UTILS;
    const en = isEn();
    const eng = window.GP_DATA.ENGINE_TYPES[car.engineType] || window.GP_DATA.ENGINE_TYPES.petrol_na;
    const uShort = U.unitShort(car.unit);
    const logs = car.maintLogs || [];
    const totalMaint = logs.reduce((acc, m) => acc + Number(m.cost || 0), 0);
    const totalFuel = (car.fuelLogs || []).reduce((acc, f) => acc + Number(f.gel || 0), 0);

    const rowsHtml = logs.length === 0
      ? `<tr><td colspan="4" style="text-align:center;color:#64748b;padding:12px;">${en ? 'No maintenance records logged yet' : 'სერვისის ჩანაწერები ჯერ არ არის'}</td></tr>`
      : logs.map(m => `
          <tr>
            <td style="white-space:nowrap;">${U.esc(m.date)}</td>
            <td><strong>${U.esc(trVal(m.title))}</strong>${m.note ? '<br><span style="color:#64748b;font-size:11.5px;">' + U.esc(trVal(m.note)) + '</span>' : ''}</td>
            <td style="white-space:nowrap;">${U.fmtInt(m.odo)} ${uShort}<br><span style="color:#64748b;font-size:11.5px;">${U.esc(trVal(m.place))}</span></td>
            <td style="text-align:right;font-weight:700;white-space:nowrap;">${U.fmtGel(m.cost)}</td>
          </tr>
        `).join('');

    const trackersHtml = (car.trackers || []).map(t => {
      const lastTxt = t.lastOdo === null
        ? (en ? 'Not recorded' : 'დასაგეგმი')
        : (U.fmtInt(t.lastOdo) + ' ' + uShort);
      return en
        ? `<li><strong>${U.esc(trVal(t.name))}</strong> — Last service: ${lastTxt} (Interval: ${U.fmtInt(t.interval)} ${uShort})</li>`
        : `<li><strong>${U.esc(t.name)}</strong> — ბოლო შეცვლა: ${lastTxt} (ინტერვალი: ${U.fmtInt(t.interval)} ${uShort})</li>`;
    }).join('');

    const engShortTxt = trVal(eng.short);
    const transTxt = trVal(car.transmission);
    const oilSpecTxt = car.specs && car.specs.oilSpec ? trVal(car.specs.oilSpec) : '';
    const tiresTxt = car.specs && car.specs.tires ? trVal(car.specs.tires) : '—';

    return `
      <div class="pdf-paper">
        <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #0f2e24;padding-bottom:10px;margin-bottom:12px;">
          <div>
            <div style="font-size:18px;font-weight:900;color:#0f2e24;letter-spacing:-0.3px;">GARAGE PRO</div>
            <div style="font-size:12px;color:#475569;">${en ? 'Vehicle Service History Report' : 'ავტომობილის სერვის-ისტორიის ამონაწერი'}</div>
          </div>
          <div style="text-align:right;font-size:12px;color:#475569;">
            ${en ? 'Date:' : 'თარიღი:'} <strong>${U.todayIso()}</strong>
          </div>
        </div>

        <div style="background:#f1f5f9;border-radius:10px;padding:10px 12px;margin-bottom:12px;">
          <div style="font-size:16px;font-weight:900;color:#0f172a;">${U.esc(car.brand)} ${U.esc(car.model)} (${car.year})</div>
          <div style="font-size:12.5px;color:#334155;margin-top:3px;">
            ${en ? 'Engine:' : 'ძრავი:'} <strong>${U.esc(car.engineVol || '')} ${U.esc(engShortTxt)}</strong> • ${en ? 'Gearbox:' : 'კოლოფი:'} <strong>${U.esc(transTxt)}</strong> • ${en ? 'Odometer:' : 'გარბენი:'} <strong>${U.fmtInt(car.odometer)} ${uShort}</strong>
          </div>
          ${car.vin ? `<div style="font-size:12px;color:#0f172a;margin-top:3px;font-family:monospace;">VIN: <strong>${U.esc(car.vin)}</strong></div>` : ''}
          ${oilSpecTxt ? `<div style="font-size:12px;color:#475569;margin-top:3px;">${en ? 'Oil:' : 'ზეთი:'} ${U.esc(oilSpecTxt)} • ${en ? 'Tires:' : 'საბურავები:'} ${U.esc(tiresTxt)}</div>` : ''}
        </div>

        <div style="font-weight:800;font-size:13px;color:#0f172a;margin-bottom:4px;">${en ? ('Completed Services & Repairs (' + logs.length + ')') : ('ჩატარებული სერვისები და რემონტები (' + logs.length + ')')}</div>
        <table>
          <thead>
            <tr>
              <th>${en ? 'Date' : 'თარიღი'}</th>
              <th>${en ? 'Service / Work' : 'სამუშაო'}</th>
              <th>${en ? 'Odometer / Shop' : 'გარბენი / ადგილი'}</th>
              <th style="text-align:right;">${en ? 'Cost' : 'ხარჯი'}</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>

        <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;padding:8px 10px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;margin-top:8px;font-weight:800;">
          <span>${en ? 'Total on services:' : 'სულ სერვისებზე:'} <strong style="color:#0f2e24;">${U.fmtGel(totalMaint)}</strong></span>
          <span>${en ? 'Logged fuel / energy:' : 'აღრიცხული საწვავი:'} <strong style="color:#0f172a;">${U.fmtGel(totalFuel)}</strong></span>
        </div>

        ${trackersHtml ? `
          <div style="margin-top:12px;">
            <div style="font-weight:800;font-size:13px;color:#0f172a;margin-bottom:4px;">${en ? 'Current Service Intervals' : 'მიმდინარე სერვის-ინტერვალები'}</div>
            <ul style="margin:0;padding-left:18px;font-size:12px;color:#334155;line-height:1.5;">${trackersHtml}</ul>
          </div>
        ` : ''}

        <div style="margin-top:14px;padding-top:8px;border-top:1px dashed #cbd5e1;font-size:11px;color:#64748b;text-align:center;">
          ${en
            ? 'Generated by Garage PRO • Data is based on the vehicle owner\'s service log'
            : 'გენერირებულია Garage PRO აპლიკაციით • მონაცემები ეფუძნება მფლობელის მიერ შეყვანილ ჟურნალს'}
        </div>
      </div>
    `;
  }

  function buildPlainTextReport(car) {
    const U = window.GP_UTILS;
    const en = isEn();
    const eng = window.GP_DATA.ENGINE_TYPES[car.engineType] || window.GP_DATA.ENGINE_TYPES.petrol_na;
    const uShort = U.unitShort(car.unit);
    const logs = car.maintLogs || [];
    const totalMaint = logs.reduce((acc, m) => acc + Number(m.cost || 0), 0);
    const lines = [
      'GARAGE PRO — ' + (en ? 'Vehicle Service History Report (' : 'სერვის-ისტორიის ამონაწერი (') + U.todayIso() + ')',
      car.brand + ' ' + car.model + ' (' + car.year + ') • ' + (car.engineVol || '') + ' ' + trVal(eng.short),
      (en ? 'Odometer: ' : 'გარბენი: ') + U.fmtInt(car.odometer) + ' ' + uShort + (car.vin ? (' • VIN: ' + car.vin) : ''),
      '----------------------------------------'
    ];
    if (logs.length === 0) {
      lines.push(en ? 'No maintenance records logged yet.' : 'ჩანაწერები ჯერ არ არის.');
    } else {
      logs.forEach(m => {
        lines.push('• ' + m.date + ' | ' + trVal(m.title) + ' | ' + U.fmtInt(m.odo) + ' ' + uShort + ' | ' + trVal(m.place) + ' | ' + U.fmtGel(m.cost));
      });
    }
    lines.push('----------------------------------------');
    lines.push((en ? 'Total on services: ' : 'სულ სერვისებზე: ') + U.fmtGel(totalMaint));
    return lines.join('\n');
  }

  function openPreview() {
    const car = window.GP_APP.getActiveVehicle();
    if (!car) return;
    const en = isEn();
    const IC = window.GP_ICONS;
    const reportHtml = buildReportInnerHtml(car);
    window.GP_UTILS.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.file(17)} ${en ? 'Service History Report' : 'სერვის-ისტორიის ამონაწერი'}</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>
      <div style="margin-bottom:10px;">${reportHtml}</div>
      <div class="modal-actions" style="flex-wrap:wrap;">
        <button type="button" class="btn btn-cyan" onclick="window.GP_PDF.shareOrDownload()">${IC.share(14)} ${en ? 'Share / Export File' : 'გაზიარება / ფაილი'}</button>
        <button type="button" class="btn btn-ghost" onclick="window.GP_PDF.printReport()">${IC.printer(14)} ${en ? 'Print / PDF' : 'ბეჭდვა / PDF'}</button>
      </div>
      <button type="button" class="btn btn-ghost btn-sm" style="width:100%;margin-top:7px;" onclick="window.GP_PDF.copyTextReport()">${IC.copy(13)} ${en ? 'Copy Plain Text (WhatsApp / Messenger)' : 'ტექსტის კოპირება (WhatsApp / Messenger)'}</button>
    `);
  }

  function printReport() {
    const car = window.GP_APP.getActiveVehicle();
    if (!car) return;
    const root = document.getElementById('printRoot');
    if (root) root.innerHTML = buildReportInnerHtml(car);
    window.GP_UTILS.closeModal();
    setTimeout(() => {
      try {
        window.print();
      } catch (e) {
        shareOrDownload();
      }
    }, 120);
  }

  async function shareOrDownload() {
    const car = window.GP_APP.getActiveVehicle();
    if (!car) return;
    const U = window.GP_UTILS;
    const en = isEn();
    const docTitle = U.esc(car.brand) + ' ' + U.esc(car.model) + ' — ' + (en ? 'Service History' : 'სერვისის ისტორია');
    const fullDoc = `<!DOCTYPE html><html lang="${en ? 'en' : 'ka'}"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>${docTitle}</title><style>body{font-family:-apple-system,Segoe UI,Roboto,"Noto Sans Georgian",sans-serif;max-width:780px;margin:20px auto;padding:12px;background:#f8fafc;} .pdf-paper{background:#fff;padding:24px;border-radius:12px;border:1px solid #cbd5e1;} table{width:100%;border-collapse:collapse;margin:12px 0;} th,td{padding:8px 6px;border-bottom:1px solid #e2e8f0;text-align:left;}</style></head><body>${buildReportInnerHtml(car)}</body></html>`;
    const safeName = (car.brand + '_' + car.model).replace(/[^a-zA-Z0-9_-]/g, '_');
    const filename = 'GaragePRO_' + safeName + '_' + U.todayIso() + '.html';

    // 1) Android Native Bridge File Share
    if (window.GarageProNative && typeof window.GarageProNative.shareTextFile === 'function') {
      try {
        window.GarageProNative.shareTextFile(filename, fullDoc, 'text/html');
        U.showToast(en ? 'Share sheet opened' : 'გაზიარების ფანჯარა გაიხსნა');
        return;
      } catch (e) {}
    }

    // 2) Web Share API (File or Text)
    try {
      if (navigator.share) {
        const shareTitle = car.brand + ' ' + car.model + ' — ' + (en ? 'Service Report' : 'სერვის-ამონაწერი');
        const file = new File([fullDoc], filename, { type: 'text/html' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ title: shareTitle, files: [file] });
          U.showToast(en ? 'Report shared' : 'ამონაწერი გაზიარდა');
          return;
        }
        await navigator.share({ title: shareTitle, text: buildPlainTextReport(car) });
        U.showToast(en ? 'Report shared' : 'ამონაწერი გაზიარდა');
        return;
      }
    } catch (e) {
      if (e && e.name === 'AbortError') return;
    }

    // 3) Standard Browser Download
    try {
      const blob = new Blob([fullDoc], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      U.showToast(en ? 'Report downloaded' : 'ამონაწერი ჩამოიტვირთა');
    } catch (e) {
      copyTextReport();
    }
  }

  function copyTextReport() {
    const car = window.GP_APP.getActiveVehicle();
    if (!car) return;
    const txt = buildPlainTextReport(car);
    const msg = isEn() ? 'Report text copied' : 'ამონაწერის ტექსტი დაკოპირდა';
    window.GP_UTILS.copyText(txt, msg);
  }

  return {
    openPreview,
    printReport,
    shareOrDownload,
    downloadHtmlReport: shareOrDownload,
    copyTextReport
  };
})();
