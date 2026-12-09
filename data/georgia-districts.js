/* ==========================================================================
   Garage PRO — 100% Offline Georgia Districts & Cities Resolver (A -> B Routes)
   Zero external APIs • Zero raw GPS coordinates transmitted off-device
   Resolves clean neighborhood/city names (never cluttered street addresses)
   ========================================================================== */

window.GP_DISTRICTS = (function () {
  // [lat, lng, maxRadiusKm, kaName, enName]
  // Ordered with finer Tbilisi neighborhoods first, followed by outer zones & Georgia cities
  const PLACES = [
    // Tbilisi — North & West
    [41.7925, 44.7490, 3.2, 'დიდი დიღომი', 'Didi Dighomi'],
    [41.7685, 44.7735, 2.2, 'დიღმის მასივი', 'Dighomi Massif'],
    [41.7875, 44.7830, 2.4, 'დიღომი', 'Dighomi'],
    [41.7515, 44.7745, 2.0, 'ვაშლიჯვარი', 'Vashlijvari'],
    [41.7375, 44.7250, 2.6, 'ლისი', 'Lisi'],
    [41.7270, 44.7440, 2.2, 'ნუცუბიძის პლატო', 'Nutsubidze Plateau'],
    [41.7215, 44.7630, 2.1, 'საბურთალო', 'Saburtalo'],
    [41.7325, 44.7760, 1.8, 'დელისი', 'Delisi'],
    [41.7095, 44.7565, 2.1, 'ვაკე', 'Vake'],
    [41.7025, 44.7255, 2.3, 'ბაგები', 'Bagebi'],
    [41.6905, 44.7160, 2.6, 'წყნეთი', 'Tskneti'],
    [41.7110, 44.7815, 1.4, 'ვერა', 'Vera'],

    // Tbilisi — Center & Old Town
    [41.6990, 44.7930, 1.5, 'მთაწმინდა', 'Mtatsminda'],
    [41.6915, 44.7985, 1.4, 'სოლოლაკი', 'Sololaki'],
    [41.6900, 44.8085, 1.3, 'ძველი თბილისი', 'Old Tbilisi'],
    [41.7120, 44.7975, 1.6, 'ჩუღურეთი', 'Chugureti'],
    [41.7085, 44.7955, 1.4, 'მარჯანიშვილი', 'Marjanishvili'],
    [41.7205, 44.8045, 1.8, 'კუკია', 'Kukia'],
    [41.7415, 44.7830, 1.9, 'დიდუბე', 'Didube'],
    [41.7365, 44.8050, 2.1, 'ნაძალადევი', 'Nadzaladevi'],
    [41.7545, 44.8035, 2.0, 'სანზონა', 'Sanzona'],
    [41.7660, 44.8225, 2.2, 'თემქა', 'Temqa'],
    [41.7735, 44.7975, 2.2, 'მუხიანი', 'Mukhiani'],
    [41.7970, 44.8155, 3.0, 'გლდანი', 'Gldani'],
    [41.8165, 44.7945, 2.6, 'ავჭალა', 'Avchala'],
    [41.8365, 44.7770, 2.5, 'ზაჰესი', 'Zahesi'],

    // Tbilisi — East & South
    [41.6935, 44.8190, 1.6, 'ავლაბარი', 'Avlabari'],
    [41.6855, 44.8350, 1.9, 'ისანი', 'Isani'],
    [41.6780, 44.8210, 1.9, 'ორთაჭალა', 'Ortachala'],
    [41.6740, 44.7950, 2.2, 'კრწანისი', 'Krtsanisi'],
    [41.6865, 44.8555, 2.0, 'სამგორი', 'Samgori'],
    [41.6995, 44.8685, 2.2, 'ვაზისუბანი', 'Vazisubani'],
    [41.6915, 44.8835, 2.6, 'ვარკეთილი', 'Varketili'],
    [41.6705, 44.8685, 2.2, 'მოსკოვის გამზირი', 'Moskovis Ave'],
    [41.6620, 44.8920, 2.8, 'აფრიკა', 'Afrika'],
    [41.6465, 44.8725, 3.0, 'ფონიჭალა', 'Ponichala'],
    [41.6745, 44.9535, 3.2, 'თბილისის აეროპორტი', 'Tbilisi Airport'],
    [41.6980, 44.9720, 3.6, 'ლილო', 'Lilo'],
    [41.7275, 44.8435, 2.6, 'თბილისის ზღვა', 'Tbilisi Sea'],
    [41.6515, 44.7695, 3.0, 'ოქროყანა', 'Okrokana'],
    [41.6530, 44.7310, 3.2, 'კოჯორი', 'Kojori'],
    [41.6635, 44.7495, 2.8, 'წავკისი', 'Tsavkisi'],

    // Major Georgian Cities, Towns & Resorts
    [41.8425, 44.7185, 7.5, 'მცხეთა', 'Mtskheta'],
    [41.8695, 44.7735, 5.5, 'საგურამო', 'Saguramo'],
    [41.5495, 45.0015, 8.5, 'რუსთავი', 'Rustavi'],
    [41.4600, 45.1060, 8.0, 'გარდაბანი', 'Gardabani'],
    [41.4770, 44.8085, 9.0, 'მარნეული', 'Marneuli'],
    [41.4480, 44.5385, 9.0, 'ბოლნისი', 'Bolnisi'],
    [41.9842, 44.1158, 10.0, 'გორი', 'Gori'],
    [41.9255, 44.4255, 8.5, 'კასპი', 'Kaspi'],
    [41.9940, 43.5990, 8.5, 'ხაშური', 'Khashuri'],
    [41.8390, 43.3895, 8.5, 'ბორჯომი', 'Borjomi'],
    [41.7495, 43.5325, 7.0, 'ბაკურიანი', 'Bakuriani'],
    [41.6390, 42.9825, 9.0, 'ახალციხე', 'Akhaltsikhe'],
    [42.4780, 44.4760, 8.0, 'გუდაური', 'Gudauri'],
    [42.6590, 44.6435, 9.0, 'სტეფანწმინდა', 'Stepantsminda'],
    [42.1645, 44.7025, 8.0, 'დუშეთი', 'Dusheti'],
    [41.9198, 45.4731, 10.0, 'თელავი', 'Telavi'],
    [41.6175, 45.9225, 9.0, 'სიღნაღი', 'Sighnaghi'],
    [41.7450, 45.7980, 9.0, 'გურჯაანი', 'Gurjaani'],
    [41.8255, 46.2760, 9.0, 'ლაგოდეხი', 'Lagodekhi'],
    [41.9540, 45.8170, 9.0, 'ყვარელი', 'Kvareli'],
    [41.7335, 45.3290, 8.0, 'საგარეჯო', 'Sagarejo'],
    [42.2679, 42.6946, 11.0, 'ქუთაისი', 'Kutaisi'],
    [42.1770, 42.4825, 7.0, 'ქუთაისის აეროპორტი', 'Kutaisi Airport'],
    [42.1110, 43.0390, 8.5, 'ზესტაფონი', 'Zestafoni'],
    [42.1620, 42.3375, 8.5, 'სამტრედია', 'Samtredia'],
    [42.2750, 42.0675, 8.5, 'სენაკი', 'Senaki'],
    [42.5088, 41.8709, 10.0, 'ზუგდიდი', 'Zugdidi'],
    [42.1462, 41.6719, 9.0, 'ფოთი', 'Poti'],
    [41.9255, 42.0065, 9.0, 'ოზურგეთი', 'Ozurgeti'],
    [41.8225, 41.7755, 8.5, 'ქობულეთი', 'Kobuleti'],
    [41.9945, 41.7780, 6.5, 'ურეკი', 'Ureki'],
    [41.6460, 41.6365, 4.5, 'ბათუმი', 'Batumi'],
    [41.6105, 41.5995, 4.0, 'ბათუმის აეროპორტი', 'Batumi Airport'],
    [41.5720, 41.5735, 4.5, 'გონიო', 'Gonio'],
    [41.5235, 41.5470, 4.0, 'სარფი', 'Sarpi'],
    [41.6980, 41.7110, 5.0, 'მწვანე კონცხი', 'Mtsvane Kontskhi'],
    [43.0450, 42.7280, 10.0, 'მესტია', 'Mestia'],
    [42.5190, 43.1490, 10.0, 'ამბროლაური', 'Ambrolauri'],
    // Broad Tbilisi fallback if inside metro bounds
    [41.7151, 44.8271, 14.0, 'თბილისი', 'Tbilisi']
  ];

  function haversineKm(lat1, lng1, lat2, lng2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
      + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180)
      * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function resolvePlace(lat, lng) {
    const la = Number(lat);
    const ln = Number(lng);
    if (!isFinite(la) || !isFinite(ln) || (la === 0 && ln === 0)) return null;
    // Fast bounding box for Georgia (41.0..43.6 N, 40.0..46.8 E)
    if (la < 40.9 || la > 43.7 || ln < 39.9 || ln > 46.9) return null;

    let best = null;
    let bestScore = Infinity;
    for (let i = 0; i < PLACES.length; i++) {
      const [pLat, pLng, maxR, ka, en] = PLACES[i];
      const d = haversineKm(la, ln, pLat, pLng);
      if (d <= maxR) {
        // Prefer finer neighborhood match over broad metro fallback
        const score = d + (maxR > 10 ? 2.5 : 0);
        if (score < bestScore) {
          bestScore = score;
          best = { ka, en };
        }
      }
    }
    return best;
  }

  function resolveRoute(startLat, startLng, endLat, endLng) {
    const a = resolvePlace(startLat, startLng);
    const b = resolvePlace(endLat, endLng);
    if (!a && !b) return null;
    const fromKa = a ? a.ka : (b ? b.ka : '');
    const toKa = b ? b.ka : fromKa;
    const fromEn = a ? a.en : (b ? b.en : '');
    const toEn = b ? b.en : fromEn;
    return { fromKa, toKa, fromEn, toEn };
  }

  function formatRoute(tr, isEn) {
    if (!tr || (!tr.fromDistrict && !tr.toDistrict)) return '';
    const a = isEn ? (tr.fromDistrictEn || tr.fromDistrict || '') : (tr.fromDistrict || '');
    const b = isEn ? (tr.toDistrictEn || tr.toDistrict || '') : (tr.toDistrict || '');
    if (!a && !b) return '';
    if (!b || a === b) return a + (isEn ? ' (Local)' : ' (შიდა)');
    return a + ' → ' + b;
  }

  return {
    resolvePlace,
    resolveRoute,
    formatRoute,
    haversineKm
  };
})();
