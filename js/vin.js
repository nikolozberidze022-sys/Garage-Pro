/* ==========================================================================
   Garage PRO — VIN Code Decoder (100% Free NHTSA Online + ISO-3779 Offline)
   Zero API keys required. Auto-fills Brand, Model, Year, Engine, Volume & Box.
   ========================================================================== */

window.GP_VIN = (function () {
  const WMI_BRANDS = {
    // Volkswagen / Audi / Skoda / Porsche
    WVW: 'Volkswagen', WV1: 'Volkswagen', WV2: 'Volkswagen', '3VW': 'Volkswagen', '1VW': 'Volkswagen', '9BW': 'Volkswagen',
    WAU: 'Audi', WA1: 'Audi', TRU: 'Audi',
    TMB: 'Skoda',
    WP0: 'Porsche', WP1: 'Porsche',
    // Alfa Romeo / Fiat
    ZAR: 'Alfa Romeo', ZAS: 'Alfa Romeo',
    ZFA: 'Fiat', '3C3': 'Fiat', ZFB: 'Fiat',
    // BMW / MINI
    WBA: 'BMW', WBS: 'BMW', WBX: 'BMW', WBY: 'BMW', '4US': 'BMW', '5UX': 'BMW', '5YM': 'BMW', '3MW': 'BMW',
    WMW: 'MINI',
    // Mercedes-Benz
    WDB: 'Mercedes-Benz', WDD: 'Mercedes-Benz', WDC: 'Mercedes-Benz', W1K: 'Mercedes-Benz', W1N: 'Mercedes-Benz', W1V: 'Mercedes-Benz', '4JG': 'Mercedes-Benz', '55S': 'Mercedes-Benz', WD3: 'Mercedes-Benz',
    // Toyota / Lexus
    JTD: 'Toyota', JT2: 'Toyota', JTE: 'Toyota', JTM: 'Toyota', JTN: 'Toyota', '4T1': 'Toyota', '4T3': 'Toyota', '5TD': 'Toyota', '5YF': 'Toyota', '2T1': 'Toyota', '2T3': 'Toyota', SB1: 'Toyota', NMT: 'Toyota',
    JTH: 'Lexus', JTJ: 'Lexus', '2T2': 'Lexus', '58A': 'Lexus',
    // Ford
    '1FA': 'Ford', '1FM': 'Ford', '1FT': 'Ford', '2FM': 'Ford', '3FA': 'Ford', WF0: 'Ford', NM0: 'Ford', '1ZV': 'Ford',
    // Honda
    JHM: 'Honda', '1HG': 'Honda', '2HG': 'Honda', '2HK': 'Honda', '5FN': 'Honda', '5J6': 'Honda', '3HG': 'Honda', SHH: 'Honda', SHS: 'Honda', '19X': 'Honda',
    // Hyundai / Kia
    KMH: 'Hyundai', KM8: 'Hyundai', '5NP': 'Hyundai', '5NM': 'Hyundai', TMA: 'Hyundai', NLH: 'Hyundai',
    KNA: 'Kia', KND: 'Kia', KNE: 'Kia', '5XX': 'Kia', '5XY': 'Kia', '3KP': 'Kia', U5Y: 'Kia',
    // Nissan / Infiniti
    JN1: 'Nissan', JN8: 'Nissan', '1N4': 'Nissan', '1N6': 'Nissan', '3N1': 'Nissan', '5N1': 'Nissan', SJN: 'Nissan',
    JNK: 'Infiniti',
    // Subaru
    JF1: 'Subaru', JF2: 'Subaru', '4S3': 'Subaru', '4S4': 'Subaru',
    // Mazda
    JM1: 'Mazda', JM3: 'Mazda', JMZ: 'Mazda', '3MZ': 'Mazda',
    // Mitsubishi
    JA3: 'Mitsubishi', JA4: 'Mitsubishi', JMB: 'Mitsubishi', '4A3': 'Mitsubishi', '4A4': 'Mitsubishi',
    // Opel / Chevrolet / Dodge / Jeep
    W0L: 'Opel', W0V: 'Opel',
    '1G1': 'Chevrolet', '2G1': 'Chevrolet', '3G1': 'Chevrolet', '1GN': 'Chevrolet', KL1: 'Chevrolet', KL7: 'Chevrolet',
    '1C3': 'Dodge', '2C3': 'Dodge', '2B3': 'Dodge', '3C4': 'Dodge', '1C4': 'Jeep', '1J4': 'Jeep', '1J8': 'Jeep', ZAC: 'Jeep',
    // Land Rover / Volvo / Suzuki / Tesla / Renault / Peugeot
    SAL: 'Land Rover',
    YV1: 'Volvo', YV4: 'Volvo', LVY: 'Volvo',
    JS2: 'Suzuki', JS3: 'Suzuki', TSM: 'Suzuki',
    '5YJ': 'Tesla', '7SA': 'Tesla', LRW: 'Tesla', XP7: 'Tesla',
    VF1: 'Renault', UU1: 'Renault',
    VF3: 'Peugeot'
  };

  const YEAR_CODES_2010 = {
    A: 2010, B: 2011, C: 2012, D: 2013, E: 2014, F: 2015, G: 2016, H: 2017,
    J: 2018, K: 2019, L: 2020, M: 2021, N: 2022, P: 2023, R: 2024, S: 2025,
    T: 2026, V: 2027, W: 2028, X: 2029, Y: 2030,
    '1': 2001, '2': 2002, '3': 2003, '4': 2004, '5': 2005, '6': 2006, '7': 2007, '8': 2008, '9': 2009
  };

  const MAKE_ALIASES = {
    'VOLKSWAGEN': 'Volkswagen',
    'VW': 'Volkswagen',
    'MERCEDES-BENZ': 'Mercedes-Benz',
    'MERCEDES BENZ': 'Mercedes-Benz',
    'MERCEDES': 'Mercedes-Benz',
    'BMW': 'BMW',
    'MINI': 'MINI',
    'TOYOTA': 'Toyota',
    'LEXUS': 'Lexus',
    'FORD': 'Ford',
    'HONDA': 'Honda',
    'HYUNDAI': 'Hyundai',
    'KIA': 'Kia',
    'AUDI': 'Audi',
    'NISSAN': 'Nissan',
    'SUBARU': 'Subaru',
    'MAZDA': 'Mazda',
    'MITSUBISHI': 'Mitsubishi',
    'OPEL': 'Opel',
    'CHEVROLET': 'Chevrolet',
    'ALFA ROMEO': 'Alfa Romeo',
    'PORSCHE': 'Porsche',
    'JEEP': 'Jeep',
    'LAND ROVER': 'Land Rover',
    'VOLVO': 'Volvo',
    'SKODA': 'Skoda',
    'SUZUKI': 'Suzuki',
    'TESLA': 'Tesla',
    'DODGE': 'Dodge',
    'INFINITI': 'Infiniti',
    'RENAULT': 'Renault',
    'PEUGEOT': 'Peugeot',
    'FIAT': 'Fiat'
  };

  function cleanVin(raw) {
    return String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 17);
  }

  function validateVin(vin) {
    if (!vin || vin.length !== 17) {
      return { ok: false, reason: 'VIN კოდი უნდა შედგებოდეს ზუსტად 17 სიმბოლოსგან (ახლა: ' + (vin ? vin.length : 0) + ')' };
    }
    if (/[IOQ]/.test(vin)) {
      return { ok: false, reason: 'VIN კოდში ასოები I, O და Q არ გამოიყენება (შეამოწმე 0 და 1)' };
    }
    return { ok: true };
  }

  function normalizeBrand(rawMake) {
    const up = String(rawMake || '').trim().toUpperCase();
    if (!up) return '';
    if (MAKE_ALIASES[up]) return MAKE_ALIASES[up];
    const catalogBrands = Object.keys(window.GP_DATA.BRAND_CATALOG);
    const exact = catalogBrands.find(b => b.toUpperCase() === up);
    if (exact) return exact;
    return rawMake.trim().split(/\s+/).map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
  }

  function normalizeModel(brand, rawModel) {
    const m = String(rawModel || '').trim();
    if (!m) return '';
    const models = window.GP_DATA.BRAND_CATALOG[brand] || [];
    const low = m.toLowerCase();

    // Direct or substring match in catalog
    const direct = models.find(x => x.toLowerCase() === low || x.toLowerCase().includes(low) || low.includes(x.toLowerCase()));
    if (direct) return direct;

    // Smart series mapping for BMW & Mercedes
    if (brand === 'BMW') {
      if (/^3\d\d/i.test(m)) return '3 Series';
      if (/^5\d\d/i.test(m)) return '5 Series';
      if (/^1\d\d/i.test(m)) return '1 Series';
      if (/^4\d\d/i.test(m)) return '4 Series';
      if (/^7\d\d/i.test(m)) return '7 Series';
    }
    if (brand === 'Mercedes-Benz') {
      if (/^c[\s-]?\d/i.test(m)) return 'C-Class';
      if (/^e[\s-]?\d/i.test(m)) return 'E-Class';
      if (/^s[\s-]?\d/i.test(m)) return 'S-Class';
      if (/^ml|^gle/i.test(m)) return 'ML / GLE';
      if (/^a[\s-]?\d/i.test(m)) return 'A-Class';
    }
    if (brand === 'Kia' && /^k5|^optima/i.test(m)) return 'Optima / K5';
    if (brand === 'Subaru' && /xv|crosstrek/i.test(m)) return 'Crosstrek / XV';
    return m;
  }

  function decodeOffline(vin) {
    const wmi3 = vin.slice(0, 3);
    const brand = WMI_BRANDS[wmi3] || '';
    const yrChar = vin.charAt(9);
    let year = YEAR_CODES_2010[yrChar] || null;
    const maxYear = new Date().getFullYear() + 1;
    // Prefer modern 2010-2026 range (many European VINs use numeric pos7 on 2015-2025 cars);
    // only shift back 30 years if the decoded year would be in the future.
    if (year && year > maxYear) {
      year -= 30;
    }
    const isUsOrigin = /^[12345]/.test(vin);
    return {
      vin,
      brand,
      model: '',
      year: year || 2020,
      engineType: '',
      engineVol: '',
      transmission: '',
      unit: isUsOrigin ? 'mi' : 'km',
      source: 'ოფლაინ VIN დეკოდერი'
    };
  }

  function inferEngineType(v, brand, model) {
    const f1 = String(v.FuelTypePrimary || '').toLowerCase();
    const f2 = String(v.FuelTypeSecondary || '').toLowerCase();
    const elec = String(v.ElectrificationLevel || '').toLowerCase();
    const turbo = String(v.Turbo || '').toLowerCase();
    const extra = (String(v.OtherEngineInfo || '') + ' ' + String(v.EngineModel || '') + ' ' + String(v.Trim || '') + ' ' + String(v.Series || '') + ' ' + String(v.Model || '')).toLowerCase();

    if ((f1.includes('electric') && !f2.includes('gasoline') && !f2.includes('diesel')) || elec.includes('bev') || elec.includes('battery electric')) {
      return 'ev';
    }
    if (elec.includes('phev') || elec.includes('plug-in') || extra.includes('plug-in') || extra.includes('phev')) {
      return 'phev';
    }
    if (elec.includes('hev') || elec.includes('hybrid') || f2.includes('electric') || extra.includes('hybrid') || extra.includes('mhev')) {
      return 'hybrid';
    }
    if (f1.includes('diesel')) {
      return 'diesel';
    }
    if (f1.includes('liquefied') || f1.includes('natural gas') || f1.includes('lpg') || f1.includes('cng')) {
      return 'lpg';
    }
    if (turbo === 'yes' || /turbo|tsi|tfsi|ecoboost|t-gdi|tce|biturbo|twin-turbo|supercharg/i.test(extra)) {
      return 'petrol_turbo';
    }
    // Fallback to known preset if brand+model is typically turbo (e.g. VW Jetta 1.4)
    const preset = window.GP_DATA.MODEL_PRESETS[brand + '|' + model];
    if (preset && preset.engineType === 'petrol_turbo' && parseFloat(v.DisplacementL || '0') <= 2.0) {
      return 'petrol_turbo';
    }
    return 'petrol_na';
  }

  function inferTransmission(v, engineType) {
    if (engineType === 'ev') return 'რედუქტორი (EV)';
    const tr = String(v.TransmissionStyle || '').toLowerCase();
    if (tr.includes('cvt') || tr.includes('continuously')) return 'CVT / ვარიატორი';
    if (tr.includes('dual') || tr.includes('dct') || tr.includes('dsg') || tr.includes('automated manual')) return 'DSG / რობოტი';
    if (tr.includes('manual')) return 'მექანიკა';
    return 'ავტომატი';
  }

  async function decodeVin(rawVin) {
    const vin = cleanVin(rawVin);
    const check = validateVin(vin);
    if (!check.ok) {
      return { ok: false, error: check.reason };
    }

    const offline = decodeOffline(vin);

    // Try free official NHTSA vPIC API (no API key, CORS-friendly)
    try {
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), 7000) : null;
      const url = 'https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValuesExtended/' + encodeURIComponent(vin) + '?format=json';
      const res = await fetch(url, controller ? { signal: controller.signal } : {});
      if (timer) clearTimeout(timer);

      if (res.ok) {
        const json = await res.json();
        const v = json && json.Results && json.Results[0];
        if (v && (v.Make || v.Model)) {
          const brand = normalizeBrand(v.Make) || offline.brand;
          const model = normalizeModel(brand, v.Model);
          const year = parseInt(v.ModelYear, 10) || offline.year;
          const engineType = inferEngineType(v, brand, model);
          const transmission = inferTransmission(v, engineType);

          let engineVol = '';
          if (engineType === 'ev') {
            engineVol = v.BatteryKWh ? (Math.round(parseFloat(v.BatteryKWh)) + ' kWh') : '75 kWh';
          } else if (v.DisplacementL) {
            const dl = parseFloat(v.DisplacementL);
            if (!isNaN(dl) && dl > 0) {
              engineVol = dl.toFixed(1) + (engineType === 'petrol_turbo' ? 'T' : '');
            }
          }

          return {
            ok: true,
            online: true,
            data: {
              vin,
              brand,
              model,
              year,
              engineType,
              engineVol: engineVol || (window.GP_DATA.getPresetFor(brand, model).engineVol || '2.0'),
              transmission,
              unit: offline.unit,
              bodyClass: String(v.BodyClass || '').trim(),
              driveType: String(v.DriveType || '').trim(),
              source: 'NHTSA ონლაინ ბაზა'
            }
          };
        }
      }
    } catch (e) {
      // Offline or timeout — gracefully fall back to offline ISO-3779 WMI/Year decode
    }

    if (offline.brand) {
      const preset = window.GP_DATA.getPresetFor(offline.brand, '');
      offline.engineType = preset.engineType;
      offline.engineVol = preset.engineVol;
      offline.transmission = preset.transmission;
      return { ok: true, online: false, data: offline };
    }

    return {
      ok: false,
      error: 'ოფლაინზე ეს VIN ვერ ამოიცნო — ჩართე ინტერნეტი ან აირჩიე მარკა ხელით'
    };
  }

  function copyVin(vin) {
    if (!vin) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(vin).then(
        () => window.GP_UTILS.showToast('VIN დაკოპირდა'),
        () => fallbackCopy(vin)
      );
    } else {
      fallbackCopy(vin);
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
      window.GP_UTILS.showToast('VIN დაკოპირდა');
    } catch (e) {
      window.GP_UTILS.showToast(txt);
    }
  }

  return {
    cleanVin,
    validateVin,
    decodeVin,
    copyVin
  };
})();
