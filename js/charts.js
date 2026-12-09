/* ==========================================================================
   Garage PRO — Borderless Editorial Offline SVG Charts (Theme-Aware KA/EN)
   Uses CSS variables (--accent, --green) so charts adapt cleanly to all 4 Studio themes
   ========================================================================== */

window.GP_CHARTS = (function () {
  function isEn() {
    return !!(window.GP_I18N && window.GP_I18N.isEn());
  }

  function computeRealConsumption(car) {
    const logs = Array.isArray(car.fuelLogs) ? car.fuelLogs : [];
    const sortedAsc = [...logs].sort((a, b) => a.odo - b.odo);
    const rates = {};
    const points = [];
    let sum = 0;
    let cnt = 0;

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
    const en = isEn();
    if (!points || points.length === 0) {
      return '<div class="empty-msg" style="padding:12px 6px;">' + (en
        ? ('Log at least 2 full-tank refuels to plot real consumption (' + window.GP_UTILS.esc(unitLabel) + ')')
        : ('რეალური საწვავის ხარჯის გრაფიკისთვის ჩაინიშნეთ მინიმუმ 2 სრული ავზის ჩასხმა (' + window.GP_UTILS.esc(unitLabel) + ')')) + '</div>';
    }
    if (points.length === 1) {
      const p = points[0];
      return `
        <svg viewBox="0 0 340 90" style="width:100%;height:auto;display:block;">
          <line x1="20" y1="62" x2="320" y2="62" stroke="var(--hairline)"/>
          <circle cx="170" cy="36" r="5" fill="var(--accent)"/>
          <circle cx="170" cy="36" r="11" fill="var(--accent-tint)"/>
          <text x="170" y="18" text-anchor="middle" fill="var(--text)" font-size="12" font-weight="700">${p.val} ${window.GP_UTILS.esc(unitLabel)}</text>
          <text x="170" y="80" text-anchor="middle" fill="var(--muted)" font-size="10">${window.GP_UTILS.esc(p.date)} • ${en ? 'Add 1 more full refuel for trend' : 'დაამატეთ კიდევ 1 სრული ჩასხმა ტრენდისთვის'}</text>
        </svg>
      `;
    }
    const W = 340, H = 128, padL = 22, padR = 16, padT = 22, padB = 22;
    const vals = points.map(p => p.val);
    const minV = Math.max(0, Math.min(...vals) * 0.86);
    const maxV = Math.max(...vals) * 1.1;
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
            <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.24"/>
            <stop offset="100%" stop-color="var(--accent)" stop-opacity="0"/>
          </linearGradient>
        </defs>
        <line x1="${padL}" y1="${H - padB}" x2="${W - padR}" y2="${H - padB}" stroke="var(--hairline)"/>
        <polygon points="${area}" fill="url(#gpConsGrad)"/>
        <polyline points="${poly}" fill="none" stroke="var(--accent)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
        ${coords.map(c => `
          <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="3.5" fill="var(--accent)"/>
          <text x="${c.x.toFixed(1)}" y="${(c.y - 9).toFixed(1)}" text-anchor="middle" fill="var(--text)" font-size="10" font-weight="700">${c.val}</text>
          <text x="${c.x.toFixed(1)}" y="${H - 5}" text-anchor="middle" fill="var(--muted)" font-size="9.5">${window.GP_UTILS.esc(c.lbl)}</text>
        `).join('')}
      </svg>
    `;
  }

  function renderMonthlyExpensesHtml(car) {
    const en = isEn();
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
      return '<div class="empty-msg" style="padding:10px 6px;">' + (en
        ? 'Log refuels or services to see your 5-month expense history'
        : 'ბოლო 5 თვის ხარჯების სანახავად ჩაინიშნეთ ჩასხმები ან სერვისები') + '</div>';
    }

    const monthNames = en
      ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
      : ['იან', 'თებ', 'მარ', 'აპრ', 'მაი', 'ივნ', 'ივლ', 'აგვ', 'სექ', 'ოქტ', 'ნოე', 'დეკ'];

    return `
      <div style="display:flex;gap:10px;align-items:flex-end;padding:8px 4px 2px;">
        ${items.map(it => {
          const tot = it.fuel + it.maint;
          const fPct = Math.round((it.fuel / maxTot) * 100);
          const mPct = Math.round((it.maint / maxTot) * 100);
          const mIdx = Math.max(0, Math.min(11, parseInt(it.key.slice(5, 7), 10) - 1));
          return `
            <div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:5px;">
              <span style="font-size:11px;font-weight:700;color:${tot > 0 ? 'var(--text)' : 'var(--muted)'};font-variant-numeric:tabular-nums;">${tot > 0 ? Math.round(tot) + '₾' : '—'}</span>
              <div style="width:100%;max-width:34px;height:66px;display:flex;flex-direction:column;justify-content:flex-end;gap:2px;">
                ${mPct > 0 ? `<div style="width:100%;height:${Math.max(6, mPct)}%;background:var(--accent);border-radius:4px;" title="${en ? 'Service' : 'სერვისი'}: ${Math.round(it.maint)}₾"></div>` : ''}
                ${fPct > 0 ? `<div style="width:100%;height:${Math.max(6, fPct)}%;background:var(--green);border-radius:4px;" title="${en ? 'Fuel' : 'საწვავი'}: ${Math.round(it.fuel)}₾"></div>` : ''}
              </div>
              <span style="font-size:11px;color:var(--muted);font-weight:600;">${monthNames[mIdx]}</span>
            </div>
          `;
        }).join('')}
      </div>
      <div style="display:flex;justify-content:center;gap:16px;margin-top:9px;font-size:11.5px;color:var(--muted);">
        <span><span style="display:inline-block;width:8px;height:8px;border-radius:2px;background:var(--green);margin-right:5px;"></span>${en ? 'Fuel' : 'საწვავი'}</span>
        <span><span style="display:inline-block;width:8px;height:8px;border-radius:2px;background:var(--accent);margin-right:5px;"></span>${en ? 'Service' : 'სერვისი'}</span>
      </div>
    `;
  }

  return {
    computeRealConsumption,
    renderConsumptionSvg,
    renderMonthlyExpensesHtml
  };
})();
