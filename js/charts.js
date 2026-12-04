/* ==========================================================================
   Garage PRO — Offline SVG Analytics Charts (Fuel Consumption & Monthly Spend)
   Zero external libraries — 100% offline vector graphics
   ========================================================================== */

window.GP_CHARTS = (function () {
  function computeRealConsumption(car) {
    const logs = Array.isArray(car.fuelLogs) ? car.fuelLogs : [];
    const sortedAsc = [...logs].sort((a, b) => a.odo - b.odo);
    const rates = {};
    const points = [];
    let sum = 0;
    let cnt = 0;

    // Accumulate partial fill-ups between full tanks accurately!
    let lastFullIdx = -1;
    for (let i = 0; i < sortedAsc.length; i++) {
      const curr = sortedAsc[i];
      if (!curr.full) continue;
      if (lastFullIdx >= 0) {
        const prevFull = sortedAsc[lastFullIdx];
        const diffRaw = curr.odo - prevFull.odo;
        const diffKm = car.unit === 'mi' ? (diffRaw * window.GP_DATA.MI_TO_KM) : diffRaw;
        if (diffKm >= 20) {
          let totalQty = 0;
          for (let j = lastFullIdx + 1; j <= i; j++) {
            totalQty += Number(sortedAsc[j].liters || 0);
          }
          if (totalQty > 0) {
            const per100 = (totalQty / diffKm) * 100;
            if (per100 > 0.5 && per100 < 60) {
              const mpg = window.GP_DATA.MPG_FACTOR / per100;
              rates[curr.id] = { per100, mpg };
              points.push({ date: curr.date, val: Number(per100.toFixed(1)), station: curr.station });
              sum += per100;
              cnt += 1;
            }
          }
        }
      }
      lastFullIdx = i;
    }
    return {
      rates,
      points: points.slice(-8),
      avg: cnt > 0 ? (sum / cnt) : null
    };
  }

  function renderConsumptionSvg(points, unitLabel) {
    if (!points || points.length === 0) {
      return '<div class="empty-msg" style="padding:14px 6px;">ჩაწერე მინიმუმ 2 სრული ჩასხმა რეალური წვის გასაზომად (' + window.GP_UTILS.esc(unitLabel) + ')</div>';
    }
    if (points.length === 1) {
      const p = points[0];
      return `
        <svg viewBox="0 0 340 94" style="width:100%;height:auto;display:block;">
          <line x1="28" y1="68" x2="324" y2="68" stroke="#243354"/>
          <line x1="28" y1="38" x2="324" y2="38" stroke="#1e2d4d" stroke-dasharray="4 4"/>
          <circle cx="176" cy="38" r="6" fill="#0a0f1c" stroke="#38bdf8" stroke-width="3"/>
          <text x="176" y="22" text-anchor="middle" fill="#e0f2fe" font-size="12" font-weight="800">${p.val} ${window.GP_UTILS.esc(unitLabel)}</text>
          <text x="176" y="84" text-anchor="middle" fill="#94a3b8" font-size="10">${window.GP_UTILS.esc(p.date)} • დაამატე კიდევ 1 სრული ჩასხმა ტრენდის ხაზისთვის</text>
        </svg>
      `;
    }
    const W = 340, H = 132, padL = 28, padR = 16, padT = 20, padB = 24;
    const vals = points.map(p => p.val);
    const minV = Math.max(0, Math.min(...vals) * 0.85);
    const maxV = Math.max(...vals) * 1.12;
    const span = Math.max(0.2, maxV - minV);

    const coords = points.map((p, idx) => {
      const x = padL + (idx / Math.max(1, points.length - 1)) * (W - padL - padR);
      const y = padT + (1 - (p.val - minV) / span) * (H - padT - padB);
      return { x, y, val: p.val, lbl: p.date.slice(5) };
    });

    const poly = coords.map(c => c.x.toFixed(1) + ',' + c.y.toFixed(1)).join(' ');
    const area = padL + ',' + (H - padB) + ' ' + poly + ' ' + (W - padR) + ',' + (H - padB);

    return `
      <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block;">
        <defs>
          <linearGradient id="gpConsGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.34"/>
            <stop offset="100%" stop-color="#38bdf8" stop-opacity="0.02"/>
          </linearGradient>
        </defs>
        <line x1="${padL}" y1="${padT}" x2="${W - padR}" y2="${padT}" stroke="#1e2d4d" stroke-dasharray="3 3"/>
        <line x1="${padL}" y1="${((padT + H - padB) / 2).toFixed(1)}" x2="${W - padR}" y2="${((padT + H - padB) / 2).toFixed(1)}" stroke="#1e2d4d" stroke-dasharray="3 3"/>
        <line x1="${padL}" y1="${H - padB}" x2="${W - padR}" y2="${H - padB}" stroke="#243354"/>
        <polygon points="${area}" fill="url(#gpConsGrad)"/>
        <polyline points="${poly}" fill="none" stroke="#38bdf8" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
        ${coords.map(c => `
          <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="4" fill="#0a0f1c" stroke="#38bdf8" stroke-width="2.3"/>
          <text x="${c.x.toFixed(1)}" y="${(c.y - 8).toFixed(1)}" text-anchor="middle" fill="#e0f2fe" font-size="10" font-weight="800">${c.val}</text>
          <text x="${c.x.toFixed(1)}" y="${H - 6}" text-anchor="middle" fill="#94a3b8" font-size="9.5">${window.GP_UTILS.esc(c.lbl)}</text>
        `).join('')}
      </svg>
    `;
  }

  function renderMonthlyExpensesHtml(car) {
    const monthsMap = {};
    const now = new Date();
    for (let i = 4; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
      monthsMap[key] = { key, fuel: 0, maint: 0 };
    }

    (car.fuelLogs || []).forEach(f => {
      const k = String(f.date || '').slice(0, 7);
      if (monthsMap[k]) monthsMap[k].fuel += Number(f.gel || 0);
    });
    (car.maintLogs || []).forEach(m => {
      const k = String(m.date || '').slice(0, 7);
      if (monthsMap[k]) monthsMap[k].maint += Number(m.cost || 0);
    });

    const items = Object.values(monthsMap);
    const maxTot = Math.max(...items.map(x => x.fuel + x.maint), 1);
    const hasAny = items.some(x => (x.fuel + x.maint) > 0);

    if (!hasAny) {
      return '<div class="empty-msg" style="padding:10px 6px;">ჩაწერე ჩასხმები ან სერვისები ბოლო 5 თვის ხარჯების გრაფიკისთვის</div>';
    }

    const monthNames = ['იან', 'თებ', 'მარ', 'აპრ', 'მაი', 'ივნ', 'ივლ', 'აგვ', 'სექ', 'ოქტ', 'ნოე', 'დეკ'];
    return `
      <div style="display:flex;gap:8px;align-items:flex-end;padding:8px 4px 2px;">
        ${items.map(it => {
          const tot = it.fuel + it.maint;
          const fPct = Math.round((it.fuel / maxTot) * 100);
          const mPct = Math.round((it.maint / maxTot) * 100);
          const mIdx = Math.max(0, Math.min(11, parseInt(it.key.slice(5, 7), 10) - 1));
          return `
            <div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;">
              <span style="font-size:11px;font-weight:800;color:${tot > 0 ? '#e2e8f0' : '#64748b'};">${tot > 0 ? Math.round(tot) + '₾' : '0'}</span>
              <div style="width:100%;height:68px;display:flex;flex-direction:column;justify-content:flex-end;gap:2px;">
                ${mPct > 0 ? `<div style="width:100%;height:${Math.max(6, mPct)}%;background:#f59e0b;border-radius:5px 5px 2px 2px;" title="სერვისი: ${Math.round(it.maint)}₾"></div>` : ''}
                ${fPct > 0 ? `<div style="width:100%;height:${Math.max(6, fPct)}%;background:#38bdf8;border-radius:5px 5px 2px 2px;" title="საწვავი: ${Math.round(it.fuel)}₾"></div>` : ''}
              </div>
              <span style="font-size:11.5px;color:#94a3b8;font-weight:700;">${monthNames[mIdx]}</span>
            </div>
          `;
        }).join('')}
      </div>
      <div style="display:flex;justify-content:center;gap:14px;margin-top:8px;font-size:11.5px;color:#94a3b8;">
        <span><span style="display:inline-block;width:9px;height:9px;border-radius:3px;background:#38bdf8;margin-right:4px;"></span>საწვავი</span>
        <span><span style="display:inline-block;width:9px;height:9px;border-radius:3px;background:#f59e0b;margin-right:4px;"></span>სერვისი / რემონტი</span>
      </div>
    `;
  }

  return {
    computeRealConsumption,
    renderConsumptionSvg,
    renderMonthlyExpensesHtml
  };
})();
