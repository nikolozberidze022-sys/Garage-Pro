/* ==========================================================================
   Garage PRO — Play Store IP-Safe Studio Geometric Monogram Badges
   Zero trademarked automaker logos/emblems • Crisp architectural SVG badges
   Isolated in a single modular file for clean rendering across all 4 themes.
   ========================================================================== */

window.GP_LOGOS = (function () {
  const MONOGRAMS = {
    'Toyota':        { code: 'TOY', shape: 'hex' },
    'Mercedes-Benz': { code: 'MB',  shape: 'circle' },
    'BMW':           { code: 'BMW', shape: 'circle' },
    'Volkswagen':    { code: 'VW',  shape: 'circle' },
    'Ford':          { code: 'FRD', shape: 'shield' },
    'Honda':         { code: 'HND', shape: 'hex' },
    'Hyundai':       { code: 'HYU', shape: 'hex' },
    'Kia':           { code: 'KIA', shape: 'hex' },
    'Lexus':         { code: 'LEX', shape: 'shield' },
    'Audi':          { code: 'AUD', shape: 'circle' },
    'Nissan':        { code: 'NIS', shape: 'hex' },
    'Subaru':        { code: 'SUB', shape: 'hex' },
    'Mazda':         { code: 'MZD', shape: 'hex' },
    'Mitsubishi':    { code: 'MIT', shape: 'hex' },
    'Opel':          { code: 'OPL', shape: 'circle' },
    'Chevrolet':     { code: 'CHV', shape: 'shield' },
    'Alfa Romeo':    { code: 'AR',  shape: 'shield' },
    'Porsche':       { code: 'POR', shape: 'shield' },
    'Jeep':          { code: 'JP',  shape: 'shield' },
    'Land Rover':    { code: 'LR',  shape: 'shield' },
    'Volvo':         { code: 'VLV', shape: 'circle' },
    'Skoda':         { code: 'SKD', shape: 'circle' },
    'Suzuki':        { code: 'SZK', shape: 'hex' },
    'MINI':          { code: 'MNI', shape: 'circle' },
    'Tesla':         { code: 'TSL', shape: 'hex' },
    'Dodge':         { code: 'DDG', shape: 'shield' },
    'Infiniti':      { code: 'INF', shape: 'shield' },
    'Renault':       { code: 'RNL', shape: 'circle' },
    'Peugeot':       { code: 'PGT', shape: 'shield' },
    'Fiat':          { code: 'FIA', shape: 'circle' }
  };

  function renderMonogram(code, shape, size) {
    const sz = size || 22;
    const safeCode = String(code || 'GP').replace(/[^A-Z0-9]/g, '').slice(0, 3) || 'GP';
    const fontSize = safeCode.length >= 3 ? '8.4' : '10.2';
    const letterSpacing = safeCode.length >= 3 ? '0.2' : '0.5';

    let frame = '';
    if (shape === 'shield') {
      frame =
        '<path d="M16 2.6L27 6.2V16.4C27 22.8 22.1 27.3 16 29.5C9.9 27.3 5 22.8 5 16.4V6.2L16 2.6Z" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round"/>' +
        '<path d="M16 5.2L24.5 8V16.1C24.5 21.1 20.8 24.7 16 26.6C11.2 24.7 7.5 21.1 7.5 16.1V8L16 5.2Z" fill="none" stroke="currentColor" stroke-opacity="0.28" stroke-width="0.9"/>';
    } else if (shape === 'hex') {
      frame =
        '<polygon points="16,2.5 27.5,9.2 27.5,22.8 16,29.5 4.5,22.8 4.5,9.2" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round"/>' +
        '<polygon points="16,5.2 25.1,10.5 25.1,21.5 16,26.8 6.9,21.5 6.9,10.5" fill="none" stroke="currentColor" stroke-opacity="0.28" stroke-width="0.9"/>';
    } else {
      frame =
        '<circle cx="16" cy="16" r="13.2" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.65"/>' +
        '<circle cx="16" cy="16" r="10.4" fill="none" stroke="currentColor" stroke-opacity="0.28" stroke-width="0.9"/>';
    }

    return (
      `<svg class="gp-brand-svg" width="${sz}" height="${sz}" viewBox="0 0 32 32" fill="none" aria-hidden="true">` +
        frame +
        `<text x="16" y="19.2" text-anchor="middle" fill="currentColor" stroke="none" font-size="${fontSize}" font-weight="800" letter-spacing="${letterSpacing}" font-family="-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif">${safeCode}</text>` +
      `</svg>`
    );
  }

  function getBrandLogo(brand, size) {
    const sz = size || 22;
    if (brand && MONOGRAMS[brand]) {
      const m = MONOGRAMS[brand];
      return renderMonogram(m.code, m.shape, sz);
    }
    const clean = String(brand || 'GP').trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    const initials = parts.length >= 2
      ? (parts[0][0] + parts[1][0]).toUpperCase()
      : clean.slice(0, 2).toUpperCase();
    return renderMonogram(initials, 'circle', sz);
  }

  return {
    getBrandLogo,
    hasLogo: (b) => !!(b && MONOGRAMS[b])
  };
})();
