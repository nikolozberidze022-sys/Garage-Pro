/* ==========================================================================
   Garage PRO — Top 30 Automotive Brand Vector Emblems (Monochrome SVG)
   Isolated in a single modular file for crisp UI rendering & easy swapping.
   ========================================================================== */

window.GP_LOGOS = (function () {
  function svgBox(sz, vb, inner) {
    return `<svg class="gp-brand-svg" width="${sz}" height="${sz}" viewBox="${vb}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
  }

  const EMBLEMS = {
    'Toyota': (s) => svgBox(s, '0 0 36 28',
      '<ellipse cx="18" cy="14" rx="15" ry="10.5"/>' +
      '<ellipse cx="18" cy="14" rx="4.4" ry="9.5"/>' +
      '<ellipse cx="18" cy="9.5" rx="9" ry="3.7"/>'
    ),
    'Mercedes-Benz': (s) => svgBox(s, '0 0 32 32',
      '<circle cx="16" cy="16" r="13"/>' +
      '<path d="M16 3.5V16M16 16L5.5 22.2M16 16L26.5 22.2"/>'
    ),
    'BMW': (s) => svgBox(s, '0 0 32 32',
      '<circle cx="16" cy="16" r="13"/>' +
      '<circle cx="16" cy="16" r="8.5"/>' +
      '<line x1="16" y1="7.5" x2="16" y2="24.5"/>' +
      '<line x1="7.5" y1="16" x2="24.5" y2="16"/>' +
      '<path d="M16 7.5A8.5 8.5 0 0 1 24.5 16H16Z" fill="currentColor" fill-opacity="0.35" stroke="none"/>' +
      '<path d="M7.5 16A8.5 8.5 0 0 0 16 24.5V16Z" fill="currentColor" fill-opacity="0.35" stroke="none"/>'
    ),
    'Volkswagen': (s) => svgBox(s, '0 0 32 32',
      '<circle cx="16" cy="16" r="13"/>' +
      '<path d="M10 7.5L16 18.5L22 7.5"/>' +
      '<path d="M8.5 13.5L13 24L16 17.8L19 24L23.5 13.5"/>'
    ),
    'Ford': (s) => svgBox(s, '0 0 38 24',
      '<ellipse cx="19" cy="12" rx="16.5" ry="9"/>' +
      '<text x="19" y="15.8" text-anchor="middle" fill="currentColor" stroke="none" font-size="10.5" font-style="italic" font-weight="800" font-family="Georgia,serif">Ford</text>'
    ),
    'Honda': (s) => svgBox(s, '0 0 32 28',
      '<path d="M5 6.5C5 4.8 6.5 3.5 8.5 3.5H23.5C25.5 3.5 27 4.8 27 6.5L25 22C24.7 23.8 23.2 25 21.3 25H10.7C8.8 25 7.3 23.8 7 22L5 6.5Z"/>' +
      '<path d="M11 7.5L12.2 21M21 7.5L19.8 21M11.6 15.2H20.4" stroke-width="2.1"/>'
    ),
    'Hyundai': (s) => svgBox(s, '0 0 38 24',
      '<ellipse cx="19" cy="12" rx="16.5" ry="9"/>' +
      '<path d="M14.5 6.5L10.8 17.5M27.2 6.5L23.5 17.5M12.5 13.2C16.5 11.2 21.5 11.2 25.5 10.5" stroke-width="2"/>'
    ),
    'Kia': (s) => svgBox(s, '0 0 42 22',
      '<path d="M5 17V5M5 11.5L13.5 5M8.5 9L14.5 17M19 5V17L30 5V17M30 12.5L36.5 17" stroke-width="2.2"/>'
    ),
    'Lexus': (s) => svgBox(s, '0 0 36 26',
      '<ellipse cx="18" cy="13" rx="15.5" ry="10.5"/>' +
      '<path d="M22 5.5L12.5 17.2C11.8 18 12.4 19.2 13.5 19.2H26.5" stroke-width="2.2"/>'
    ),
    'Audi': (s) => svgBox(s, '0 0 42 20',
      '<circle cx="9.5" cy="10" r="6"/>' +
      '<circle cx="17.2" cy="10" r="6"/>' +
      '<circle cx="24.8" cy="10" r="6"/>' +
      '<circle cx="32.5" cy="10" r="6"/>'
    ),
    'Nissan': (s) => svgBox(s, '0 0 34 30',
      '<path d="M7.5 11A10.5 10.5 0 0 1 26.5 11"/>' +
      '<path d="M26.5 19A10.5 10.5 0 0 1 7.5 19"/>' +
      '<line x1="3.5" y1="15" x2="30.5" y2="15" stroke-width="1.6"/>' +
      '<text x="17" y="17.5" text-anchor="middle" fill="currentColor" stroke="none" font-size="6.8" font-weight="800" letter-spacing="0.7">NISSAN</text>'
    ),
    'Subaru': (s) => svgBox(s, '0 0 38 24',
      '<ellipse cx="19" cy="12" rx="16.5" ry="9.2"/>' +
      '<path d="M12.5 8.5L13.6 11.1L16.3 12L13.6 12.9L12.5 15.5L11.4 12.9L8.7 12L11.4 11.1Z" fill="currentColor" stroke="none"/>' +
      '<circle cx="21" cy="8.5" r="1.2" fill="currentColor" stroke="none"/>' +
      '<circle cx="25.5" cy="9.5" r="1.1" fill="currentColor" stroke="none"/>' +
      '<circle cx="20.5" cy="12.3" r="1.1" fill="currentColor" stroke="none"/>' +
      '<circle cx="24.5" cy="13.5" r="1.1" fill="currentColor" stroke="none"/>' +
      '<circle cx="28.5" cy="11.5" r="1.1" fill="currentColor" stroke="none"/>'
    ),
    'Mazda': (s) => svgBox(s, '0 0 34 28',
      '<path d="M17 4C8.5 4 4 8.5 4 14.5C4 21 9.5 24.5 17 24.5C24.5 24.5 30 21 30 14.5C30 8.5 25.5 4 17 4Z"/>' +
      '<path d="M7.5 9.5C11.5 11.5 15 14 17 18.5C19 14 22.5 11.5 26.5 9.5" stroke-width="2"/>'
    ),
    'Mitsubishi': (s) => svgBox(s, '0 0 32 28',
      '<polygon points="16,3 20.5,11 16,18 11.5,11" fill="currentColor" fill-opacity="0.22"/>' +
      '<polygon points="16,18 11.5,25 4,25 8.5,18" fill="currentColor" fill-opacity="0.22"/>' +
      '<polygon points="16,18 20.5,25 28,25 23.5,18" fill="currentColor" fill-opacity="0.22"/>'
    ),
    'Opel': (s) => svgBox(s, '0 0 36 28',
      '<circle cx="18" cy="14" r="10.5"/>' +
      '<path d="M4 15.5L19 11L16.5 14.5L32 12.5L17 17L19.5 13.5" stroke-width="1.9"/>'
    ),
    'Chevrolet': (s) => svgBox(s, '0 0 40 22',
      '<path d="M3 14.5L7.5 8H14V5H26V8H37L32.5 14.5H26V17.5H14V14.5H3Z" stroke-width="1.9"/>'
    ),
    'Alfa Romeo': (s) => svgBox(s, '0 0 32 32',
      '<circle cx="16" cy="16" r="13"/>' +
      '<line x1="16" y1="3" x2="16" y2="29"/>' +
      '<line x1="7" y1="16" x2="16" y2="16"/>' +
      '<line x1="11.5" y1="10.5" x2="11.5" y2="21.5"/>' +
      '<path d="M20.5 9.5C23.2 11.5 23.2 14.2 20.5 16.2C17.8 18.2 17.8 20.8 20.5 22.8"/>'
    ),
    'Porsche': (s) => svgBox(s, '0 0 30 34',
      '<path d="M5 5H25V17C25 23.5 20.5 28 15 30.5C9.5 28 5 23.5 5 17V5Z"/>' +
      '<line x1="15" y1="5" x2="15" y2="30"/>' +
      '<line x1="5" y1="16.5" x2="25" y2="16.5"/>' +
      '<path d="M8 9H12M8 12.5H12M18 20.5H22M18 24H21"/>'
    ),
    'Jeep': (s) => svgBox(s, '0 0 40 24',
      '<rect x="3" y="5" width="34" height="14" rx="4"/>' +
      '<circle cx="8" cy="12" r="2.2"/>' +
      '<circle cx="32" cy="12" r="2.2"/>' +
      '<path d="M13 8V16M15.5 8V16M18 8V16M20.5 8V16M23 8V16M25.5 8V16M28 8V16" stroke-width="1.5"/>'
    ),
    'Land Rover': (s) => svgBox(s, '0 0 38 24',
      '<ellipse cx="19" cy="12" rx="16.5" ry="9.2"/>' +
      '<text x="19" y="11" text-anchor="middle" fill="currentColor" stroke="none" font-size="6.4" font-weight="800" letter-spacing="0.4">LAND</text>' +
      '<text x="19" y="17.5" text-anchor="middle" fill="currentColor" stroke="none" font-size="6.4" font-weight="800" letter-spacing="0.4">ROVER</text>'
    ),
    'Volvo': (s) => svgBox(s, '0 0 34 34',
      '<circle cx="15" cy="19" r="10.5"/>' +
      '<path d="M22.5 11.5L29 5M23 5H29V11" stroke-width="2"/>' +
      '<line x1="6" y1="19" x2="24" y2="19"/>'
    ),
    'Skoda': (s) => svgBox(s, '0 0 32 32',
      '<circle cx="16" cy="16" r="13"/>' +
      '<path d="M8 18C12 13 18 11 24 13L19 16.5L23.5 18.5C18 19.5 13 19.5 8 18Z"/>' +
      '<path d="M13 12L17 7.5M16.5 12L21 8.5"/>'
    ),
    'Suzuki': (s) => svgBox(s, '0 0 30 30',
      '<path d="M21 5L9 11L21 16.5L9 25" stroke-width="2.6"/>' +
      '<path d="M12.5 9.3L22.5 14M7.5 15.5L17.5 20.5" stroke-width="1.8"/>'
    ),
    'MINI': (s) => svgBox(s, '0 0 42 22',
      '<circle cx="21" cy="11" r="6.5"/>' +
      '<path d="M3 8H14.5M5 11H14.5M7 14H15M27.5 8H39M27.5 11H37M27 14H35" stroke-width="1.7"/>'
    ),
    'Tesla': (s) => svgBox(s, '0 0 32 32',
      '<path d="M5 8C11 5.5 21 5.5 27 8" stroke-width="2"/>' +
      '<path d="M7.5 11.2C12 9.5 14.5 10 16 12.2C17.5 10 20 9.5 24.5 11.2" stroke-width="1.9"/>' +
      '<path d="M16 12.2V27.5" stroke-width="2.2"/>'
    ),
    'Dodge': (s) => svgBox(s, '0 0 32 28',
      '<path d="M7 23L16 5L20 5L11 23Z" fill="currentColor" fill-opacity="0.25"/>' +
      '<path d="M15 23L24 5L28 5L19 23Z" fill="currentColor" fill-opacity="0.25"/>'
    ),
    'Infiniti': (s) => svgBox(s, '0 0 38 24',
      '<ellipse cx="19" cy="12" rx="16.5" ry="9.2"/>' +
      '<path d="M11 20.5L19 7L27 20.5" stroke-width="2"/>'
    ),
    'Renault': (s) => svgBox(s, '0 0 30 34',
      '<polygon points="15,3 26,17 15,31 4,17"/>' +
      '<polygon points="15,9.5 20.5,17 15,24.5 9.5,17"/>'
    ),
    'Peugeot': (s) => svgBox(s, '0 0 30 34',
      '<path d="M6 5H24V18C24 24 19.5 28 15 30.5C10.5 28 6 24 6 18V5Z"/>' +
      '<path d="M12 12L17 10L20 14L17 19L12 22L13.5 16L10.5 15Z"/>'
    ),
    'Fiat': (s) => svgBox(s, '0 0 34 26',
      '<rect x="3" y="4" width="28" height="18" rx="4"/>' +
      '<text x="17" y="16.5" text-anchor="middle" fill="currentColor" stroke="none" font-size="9.5" font-weight="900" letter-spacing="1">FIAT</text>'
    )
  };

  function getBrandLogo(brand, size) {
    const sz = size || 22;
    if (brand && EMBLEMS[brand]) {
      return EMBLEMS[brand](sz);
    }
    const initials = String(brand || 'GP').trim().slice(0, 2).toUpperCase();
    return svgBox(sz, '0 0 32 32',
      '<circle cx="16" cy="16" r="13"/>' +
      `<text x="16" y="19.5" text-anchor="middle" fill="currentColor" stroke="none" font-size="10" font-weight="800">${initials.replace(/[^A-Z0-9]/g, '') || 'GP'}</text>`
    );
  }

  return {
    getBrandLogo,
    hasLogo: (b) => !!(b && EMBLEMS[b])
  };
})();
