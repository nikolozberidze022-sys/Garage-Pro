/* ==========================================================================
   Garage PRO — Printable / Shareable Service History PDF Report (v1.0.4)
   Android APK WebView-safe (Native Share + Web Share + Copy Text + Print)
   ========================================================================== */

window.GP_PDF = (function () {
  function buildReportInnerHtml(car) {
    const U = window.GP_UTILS;
    const eng = window.GP_DATA.ENGINE_TYPES[car.engineType] || window.GP_DATA.ENGINE_TYPES.petrol_na;
    const uShort = U.unitShort(car.unit);
    const logs = car.maintLogs || [];
    const totalMaint = logs.reduce((acc, m) => acc + Number(m.cost || 0), 0);
    const totalFuel = (car.fuelLogs || []).reduce((acc, f) => acc + Number(f.gel || 0), 0);

    const rowsHtml = logs.length === 0
      ? '<tr><td colspan="4" style="text-align:center;color:#64748b;padding:12px;">სერვისის ჩანაწერები ჯერ არ არის</td></tr>'
      : logs.map(m => `
          <tr>
            <td style="white-space:nowrap;">${U.esc(m.date)}</td>
            <td><strong>${U.esc(m.title)}</strong>${m.note ? '<br><span style="color:#64748b;font-size:11.5px;">' + U.esc(m.note) + '</span>' : ''}</td>
            <td style="white-space:nowrap;">${U.fmtInt(m.odo)} ${uShort}<br><span style="color:#64748b;font-size:11.5px;">${U.esc(m.place)}</span></td>
            <td style="text-align:right;font-weight:700;white-space:nowrap;">${U.fmtGel(m.cost)}</td>
          </tr>
        `).join('');

    const trackersHtml = (car.trackers || []).map(t => {
      const lastTxt = t.lastOdo === null ? 'დასაგეგმი' : (U.fmtInt(t.lastOdo) + ' ' + uShort);
      return `<li><strong>${U.esc(t.name)}</strong> — ბოლო შეცვლა: ${lastTxt} (ინტერვალი: ${U.fmtInt(t.interval)} ${uShort})</li>`;
    }).join('');

    return `
      <div class="pdf-paper">
        <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #0f2e24;padding-bottom:10px;margin-bottom:12px;">
          <div>
            <div style="font-size:18px;font-weight:900;color:#0f2e24;letter-spacing:-0.3px;">GARAGE PRO</div>
            <div style="font-size:12px;color:#475569;">ავტომობილის სერვის-ისტორიის ამონაწერი</div>
          </div>
          <div style="text-align:right;font-size:12px;color:#475569;">
            თარიღი: <strong>${U.todayIso()}</strong>
          </div>
        </div>

        <div style="background:#f1f5f9;border-radius:10px;padding:10px 12px;margin-bottom:12px;">
          <div style="font-size:16px;font-weight:900;color:#0f172a;">${U.esc(car.brand)} ${U.esc(car.model)} (${car.year})</div>
          <div style="font-size:12.5px;color:#334155;margin-top:3px;">
            ძრავი: <strong>${U.esc(car.engineVol || '')} ${U.esc(eng.short)}</strong> • კოლოფი: <strong>${U.esc(car.transmission)}</strong> • გარბენი: <strong>${U.fmtInt(car.odometer)} ${uShort}</strong>
          </div>
          ${car.vin ? `<div style="font-size:12px;color:#0f172a;margin-top:3px;font-family:monospace;">VIN: <strong>${U.esc(car.vin)}</strong></div>` : ''}
          ${car.specs && car.specs.oilSpec ? `<div style="font-size:12px;color:#475569;margin-top:3px;">ზეთი: ${U.esc(car.specs.oilSpec)} • საბურავები: ${U.esc(car.specs.tires || '—')}</div>` : ''}
        </div>

        <div style="font-weight:800;font-size:13px;color:#0f172a;margin-bottom:4px;">ჩატარებული სერვისები და რემონტები (${logs.length})</div>
        <table>
          <thead>
            <tr>
              <th>თარიღი</th>
              <th>სამუშაო</th>
              <th>გარბენი / ადგილი</th>
              <th style="text-align:right;">ხარჯი</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>

        <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;padding:8px 10px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;margin-top:8px;font-weight:800;">
          <span>სულ სერვისებზე: <strong style="color:#0f2e24;">${U.fmtGel(totalMaint)}</strong></span>
          <span>აღრიცხული საწვავი: <strong style="color:#0f172a;">${U.fmtGel(totalFuel)}</strong></span>
        </div>

        ${trackersHtml ? `
          <div style="margin-top:12px;">
            <div style="font-weight:800;font-size:13px;color:#0f172a;margin-bottom:4px;">მიმდინარე სერვის-ინტერვალები</div>
            <ul style="margin:0;padding-left:18px;font-size:12px;color:#334155;line-height:1.5;">${trackersHtml}</ul>
          </div>
        ` : ''}

        <div style="margin-top:14px;padding-top:8px;border-top:1px dashed #cbd5e1;font-size:11px;color:#64748b;text-align:center;">
          გენერირებულია Garage PRO აპლიკაციით • მონაცემები ეფუძნება მფლობელის მიერ შეყვანილ ჟურნალს
        </div>
      </div>
    `;
  }

  function buildPlainTextReport(car) {
    const U = window.GP_UTILS;
    const eng = window.GP_DATA.ENGINE_TYPES[car.engineType] || window.GP_DATA.ENGINE_TYPES.petrol_na;
    const uShort = U.unitShort(car.unit);
    const logs = car.maintLogs || [];
    const totalMaint = logs.reduce((acc, m) => acc + Number(m.cost || 0), 0);
    const lines = [
      'GARAGE PRO — სერვის-ისტორიის ამონაწერი (' + U.todayIso() + ')',
      car.brand + ' ' + car.model + ' (' + car.year + ') • ' + (car.engineVol || '') + ' ' + eng.short,
      'გარბენი: ' + U.fmtInt(car.odometer) + ' ' + uShort + (car.vin ? (' • VIN: ' + car.vin) : ''),
      '----------------------------------------'
    ];
    if (logs.length === 0) {
      lines.push('ჩანაწერები ჯერ არ არის.');
    } else {
      logs.forEach(m => {
        lines.push('• ' + m.date + ' | ' + m.title + ' | ' + U.fmtInt(m.odo) + ' ' + uShort + ' | ' + m.place + ' | ' + U.fmtGel(m.cost));
      });
    }
    lines.push('----------------------------------------');
    lines.push('სულ სერვისებზე: ' + U.fmtGel(totalMaint));
    return lines.join('\n');
  }

  function openPreview() {
    const car = window.GP_APP.getActiveVehicle();
    if (!car) return;
    const IC = window.GP_ICONS;
    const reportHtml = buildReportInnerHtml(car);
    window.GP_UTILS.openModal(`
      <div class="modal-head">
        <h3 class="modal-title">${IC.file(17)} სერვის-ისტორიის ამონაწერი</h3>
        <button type="button" class="btn btn-ghost btn-sm" onclick="window.GP_UTILS.closeModal()">${IC.x(15)}</button>
      </div>
      <div style="margin-bottom:10px;">${reportHtml}</div>
      <div class="modal-actions" style="flex-wrap:wrap;">
        <button type="button" class="btn btn-cyan" onclick="window.GP_PDF.shareOrDownload()">${IC.share(14)} გაზიარება / ფაილი</button>
        <button type="button" class="btn btn-ghost" onclick="window.GP_PDF.printReport()">${IC.printer(14)} ბეჭდვა / PDF</button>
      </div>
      <button type="button" class="btn btn-ghost btn-sm" style="width:100%;margin-top:7px;" onclick="window.GP_PDF.copyTextReport()">${IC.copy(13)} ტექსტის კოპირება (WhatsApp / Messenger)</button>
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
    const fullDoc = `<!DOCTYPE html><html lang="ka"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>${U.esc(car.brand)} ${U.esc(car.model)} — სერვისის ისტორია</title><style>body{font-family:-apple-system,Segoe UI,Roboto,"Noto Sans Georgian",sans-serif;max-width:780px;margin:20px auto;padding:12px;background:#f8fafc;} .pdf-paper{background:#fff;padding:24px;border-radius:12px;border:1px solid #cbd5e1;} table{width:100%;border-collapse:collapse;margin:12px 0;} th,td{padding:8px 6px;border-bottom:1px solid #e2e8f0;text-align:left;}</style></head><body>${buildReportInnerHtml(car)}</body></html>`;
    const safeName = (car.brand + '_' + car.model).replace(/[^a-zA-Z0-9_-]/g, '_');
    const filename = 'GaragePRO_' + safeName + '_' + U.todayIso() + '.html';

    // 1) Android Native Bridge File Share (works 100% inside Capacitor APK!)
    if (window.GarageProNative && typeof window.GarageProNative.shareTextFile === 'function') {
      try {
        window.GarageProNative.shareTextFile(filename, fullDoc, 'text/html');
        U.showToast('გაზიარების ფანჯარა გაიხსნა');
        return;
      } catch (e) {}
    }

    // 2) Web Share API (File or Text)
    try {
      if (navigator.share) {
        const file = new File([fullDoc], filename, { type: 'text/html' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ title: car.brand + ' ' + car.model + ' — სერვის-ამონაწერი', files: [file] });
          U.showToast('ამონაწერი გაზიარდა');
          return;
        }
        await navigator.share({ title: car.brand + ' ' + car.model + ' — სერვის-ამონაწერი', text: buildPlainTextReport(car) });
        U.showToast('ამონაწერი გაზიარდა');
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
      U.showToast('ამონაწერი ჩამოიტვირთა');
    } catch (e) {
      copyTextReport();
    }
  }

  function copyTextReport() {
    const car = window.GP_APP.getActiveVehicle();
    if (!car) return;
    const txt = buildPlainTextReport(car);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(
        () => window.GP_UTILS.showToast('ამონაწერის ტექსტი დაკოპირდა'),
        () => fallbackCopy(txt)
      );
    } else {
      fallbackCopy(txt);
    }
  }

  function fallbackCopy(txt) {
    try {
      const ta = document.createElement('textarea');
      ta.value = txt;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      window.GP_UTILS.showToast('ამონაწერის ტექსტი დაკოპირდა');
    } catch (e) {
      window.GP_UTILS.showToast('კოპირება ვერ მოხერხდა');
    }
  }

  return {
    openPreview,
    printReport,
    shareOrDownload,
    downloadHtmlReport: shareOrDownload,
    copyTextReport
  };
})();
