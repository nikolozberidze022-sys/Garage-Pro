/* ==========================================================================
   Garage PRO — 3-Layer Smart Vehicle Profiles & Top 30 Georgian Brands Catalog
   Layer 1: Engine / Drivetrain Templates (7 types)
   Layer 2: Top 30 Brands in Georgia × 10 Models = 300 Models + Brand Defaults
   Layer 3: Detailed Presets for Top Popular Models in Georgia (incl. Tonale & Jetta)
   ========================================================================== */

window.GP_DATA = window.GP_DATA || {};

window.GP_DATA.MI_TO_KM = 1.609344;
window.GP_DATA.MPG_FACTOR = 235.215;

window.GP_DATA.TRANSMISSIONS = [
  'ავტომატი',
  'მექანიკა',
  'CVT / ვარიატორი',
  'DSG / რობოტი',
  'რედუქტორი (EV)'
];

window.GP_DATA.VOLUME_CHIPS = ['1.2', '1.4', '1.5', '1.6', '1.8', '2.0', '2.4', '2.5', '3.0', '3.5+'];
window.GP_DATA.EV_BATTERY_CHIPS = ['40 kWh', '60 kWh', '75 kWh', '82 kWh', '100 kWh'];

/* -------------------- LAYER 1: ENGINE / DRIVETRAIN TEMPLATES -------------------- */
window.GP_DATA.ENGINE_TYPES = {
  petrol_na: {
    id: 'petrol_na',
    label: 'ბენზინი (ატმოსფ.)',
    short: 'ბენზინი',
    icon: 'fuel',
    normKm: [7.5, 10.8],
    highwayKm: [5.5, 7.2],
    unitLabel: 'ლ/100კმ',
    defaultGrade: 'reg',
    isEv: false,
    oilKm: 8500,
    sparkKm: 60000
  },
  petrol_turbo: {
    id: 'petrol_turbo',
    label: 'ბენზინი (ტურბო)',
    short: 'ტურბო',
    icon: 'wind',
    normKm: [8.0, 11.2],
    highwayKm: [5.5, 7.2],
    unitLabel: 'ლ/100კმ',
    defaultGrade: 'prem',
    isEv: false,
    oilKm: 6500,
    sparkKm: 45000
  },
  hybrid: {
    id: 'hybrid',
    label: 'ჰიბრიდი / MHEV',
    short: 'ჰიბრიდი',
    icon: 'leaf',
    normKm: [4.3, 6.5],
    highwayKm: [4.0, 5.8],
    unitLabel: 'ლ/100კმ',
    defaultGrade: 'prem',
    isEv: false,
    oilKm: 8500,
    sparkKm: 70000
  },
  phev: {
    id: 'phev',
    label: 'Plug-in ჰიბრიდი',
    short: 'PHEV',
    icon: 'plug',
    normKm: [2.2, 5.8],
    highwayKm: [4.2, 6.2],
    unitLabel: 'ლ/100კმ',
    defaultGrade: 'prem',
    isEv: false,
    oilKm: 9000,
    sparkKm: 70000
  },
  diesel: {
    id: 'diesel',
    label: 'დიზელი',
    short: 'დიზელი',
    icon: 'droplet',
    normKm: [5.8, 8.8],
    highwayKm: [4.5, 6.2],
    unitLabel: 'ლ/100კმ',
    defaultGrade: 'diesel',
    isEv: false,
    oilKm: 8000,
    sparkKm: 0
  },
  ev: {
    id: 'ev',
    label: 'ელექტრო (EV)',
    short: 'ელექტრო',
    icon: 'bolt',
    normKm: [14.0, 19.5],
    highwayKm: [15.5, 21.0],
    unitLabel: 'კვტ·სთ/100კმ',
    defaultGrade: 'ev',
    isEv: true,
    oilKm: 0,
    sparkKm: 0
  },
  lpg: {
    id: 'lpg',
    label: 'ბენზინი + გაზი',
    short: 'გაზი/LPG',
    icon: 'flame',
    normKm: [9.5, 13.5],
    highwayKm: [7.5, 10.0],
    unitLabel: 'ლ/100კმ',
    defaultGrade: 'lpg',
    isEv: false,
    oilKm: 7500,
    sparkKm: 35000
  }
};

/* -------------------- LAYER 2: TOP 30 BRANDS IN GEORGIA × 10 MODELS -------------------- */
window.GP_DATA.BRAND_CATALOG = {
  'Toyota': ['Prius', 'Camry', 'Corolla', 'RAV4', 'C-HR', 'Aqua', 'Highlander', 'Land Cruiser Prado', 'Yaris', 'Sienna'],
  'Mercedes-Benz': ['C-Class', 'E-Class', 'S-Class', 'ML / GLE', 'GLA', 'GLC', 'A-Class', 'B-Class', 'CLA', 'Vito / Sprinter'],
  'BMW': ['3 Series', '5 Series', 'X5', 'X3', 'X1', '1 Series', '4 Series', '7 Series', 'X6', 'i3'],
  'Volkswagen': ['Jetta', 'Passat', 'Golf', 'Tiguan', 'Touareg', 'Polo', 'CC / Arteon', 'Beetle', 'Atlas', 'ID.4'],
  'Ford': ['Fusion', 'Escape', 'Focus', 'Fiesta', 'Mustang', 'Edge', 'Explorer', 'Transit', 'EcoSport', 'Mondeo'],
  'Honda': ['Fit', 'CR-V', 'Civic', 'Accord', 'Insight', 'HR-V', 'Odyssey', 'Pilot', 'Freed', 'Stepwgn'],
  'Hyundai': ['Elantra', 'Sonata', 'Tucson', 'Santa Fe', 'Accent', 'Kona', 'Ioniq', 'Veloster', 'Palisade', 'i30'],
  'Kia': ['Optima / K5', 'Forte / Cerato', 'Sportage', 'Sorento', 'Soul', 'Rio', 'Niro', 'Seltos', 'Stinger', 'Carnival'],
  'Lexus': ['CT 200h', 'RX', 'ES', 'IS', 'NX', 'GX', 'HS 250h', 'GS', 'UX', 'LX'],
  'Audi': ['A4', 'A6', 'Q5', 'Q7', 'A3', 'A5', 'Q3', 'A7', 'A8', 'e-tron'],
  'Nissan': ['Rogue / X-Trail', 'Tiida', 'Note', 'Juke', 'Altima', 'Sentra', 'Leaf', 'Pathfinder', 'March / Micra', 'Murano'],
  'Subaru': ['Forester', 'Crosstrek / XV', 'Impreza', 'Outback', 'Legacy', 'WRX', 'Ascent', 'Levorg', 'BRZ', 'Tribeca'],
  'Mazda': ['Mazda 3', 'Mazda 6', 'CX-5', 'CX-3', 'CX-30', 'CX-9', 'Demio / Mazda 2', 'MX-5', 'CX-7', 'MPV'],
  'Mitsubishi': ['Outlander', 'Lancer', 'Pajero / Montero', 'ASX / Outlander Sport', 'Colt', 'Mirage', 'Eclipse Cross', 'L200', 'Airtrek', 'Delica'],
  'Opel': ['Astra', 'Corsa', 'Zafira', 'Vectra', 'Insignia', 'Mokka', 'Combo', 'Meriva', 'Crossland', 'Antara'],
  'Chevrolet': ['Cruze', 'Volt', 'Malibu', 'Equinox', 'Trax', 'Spark', 'Camaro', 'Captiva', 'Aveo', 'Tahoe'],
  'Alfa Romeo': ['Tonale', 'Giulia', 'Stelvio', 'Giulietta', '159', 'MiTo', '147', 'Brera', 'GT', 'Spider'],
  'Porsche': ['Cayenne', 'Macan', 'Panamera', '911', 'Taycan', 'Boxster', 'Cayman', '718', 'Cayenne Coupe', 'Carrera'],
  'Jeep': ['Grand Cherokee', 'Wrangler', 'Compass', 'Cherokee', 'Renegade', 'Patriot', 'Gladiator', 'Liberty', 'Commander', 'Wagoneer'],
  'Land Rover': ['Range Rover', 'Range Rover Sport', 'Evoque', 'Discovery', 'Discovery Sport', 'Velar', 'Freelander', 'Defender', 'LR3', 'LR4'],
  'Volvo': ['XC60', 'XC90', 'S60', 'XC40', 'V60', 'S90', 'S40', 'V40', 'S80', 'C30'],
  'Skoda': ['Octavia', 'Superb', 'Fabia', 'Kodiaq', 'Karoq', 'Rapid', 'Yeti', 'Kamiq', 'Scala', 'Enyaq'],
  'Suzuki': ['Swift', 'SX4', 'Grand Vitara', 'Vitara', 'Jimny', 'Ignis', 'Alto', 'Baleno', 'Wagon R', 'Hustler'],
  'MINI': ['Cooper', 'Countryman', 'Clubman', 'Cooper S', 'Paceman', 'Convertible', 'Coupe', 'Roadster', 'Cooper SE', 'JCW'],
  'Tesla': ['Model 3', 'Model Y', 'Model S', 'Model X', 'Cybertruck', 'Model 3 Highland', 'Model Y Juniper', 'Model S Plaid', 'Model X Plaid', 'Roadster'],
  'Dodge': ['Charger', 'Challenger', 'Journey', 'Durango', 'Dart', 'Caliber', 'Caravan', 'RAM 1500', 'Avenger', 'Nitro'],
  'Infiniti': ['Q50', 'FX35 / QX70', 'G35 / G37', 'QX60', 'Q60', 'QX50', 'QX80', 'EX35', 'M35 / Q70', 'QX30'],
  'Renault': ['Megane', 'Clio', 'Captur', 'Duster', 'Scenic', 'Kangoo', 'Kadjar', 'Fluence', 'Koleos', 'Zoe'],
  'Peugeot': ['308', '208', '3008', '2008', '206', '207', '407', '508', '5008', 'Partner'],
  'Fiat': ['500', '500X', '500L', 'Punto', 'Panda', 'Tipo', 'Doblo', 'Bravo', '124 Spider', '500e']
};

/* Brand-level technical profiles (Group tags, oil specs, coolant, typical tips) */
window.GP_DATA.BRAND_PROFILES = {
  'Volkswagen': { group: 'vag', oil: '5W-30 / 5W-40 (VW 502.00 / 504.00)', coolant: 'G12+ / G12++ / G13 (ვარდისფერი)', tip: 'VAG ტურბო ძრავებზე ზეთის მოკლე ინტერვალი (6–7 ათასი კმ / 4,000 მილი) და სწორი VW დაშვება აუცილებელია.' },
  'Audi': { group: 'vag', oil: '5W-30 / 5W-40 (VW 504.00 / 502.00)', coolant: 'G12+ / G13 (ვარდისფერი)', tip: 'TFSI ძრავებზე აკონტროლე ზეთის დონე და PCV კლაპანი; S-Tronic კოლოფში ზეთი ყოველ 60,000 კმ-ზე.' },
  'Skoda': { group: 'vag', oil: '5W-30 / 5W-40 (VW 502.00 / 504.00)', coolant: 'G12+ / G13 (ვარდისფერი)', tip: 'TSI/DSG სისტემებს უყვარს ხარისხიანი საწვავი და დროული ზეთის შეცვლა.' },
  'Porsche': { group: 'vag', oil: '0W-40 / 5W-40 (Porsche A40 / C30)', coolant: 'G12++ / G13', tip: 'მხოლოდ Porsche A40/C30 დაშვების სრული სინთეტიკა და ორიგინალი ფილტრები.' },
  'Toyota': { group: 'toyota', oil: '0W-20 / 5W-30 (API SP / ILSAC GF-6)', coolant: 'Toyota Super Long Life (ვარდისფერი)', tip: 'ჰიბრიდებზე რეგულარულად გაწმინდე ბატარეის ვენტილატორის ფილტრი უკანა სავარძელთან.' },
  'Lexus': { group: 'toyota', oil: '0W-20 / 5W-30 (API SP / ILSAC GF-6)', coolant: 'Toyota Super Long Life (ვარდისფერი)', tip: 'ჰიბრიდულ მოდელებზე (CT/ES/RX/NX) შეამოწმე ინვერტორის ანტიფრიზი და ბატარეის გაგრილება.' },
  'BMW': { group: 'bmw', oil: '5W-30 / 5W-40 (BMW LL-01 / LL-04)', coolant: 'BMW G48 (ლურჯი) / HT-12 (მწვანე)', tip: 'გაგრილების სისტემა (პომპა, თერმოსტატი, ბაჩოკი) და ზეთის ტემპერატურა მუდმივ კონტროლზე იქონიე.' },
  'MINI': { group: 'bmw', oil: '5W-30 / 0W-30 (BMW LL-01 / LL-04)', coolant: 'BMW G48 / HT-12', tip: 'ტურბო ძრავებზე შეამოწმე ზეთის დონე ყოველ 2,000 კმ-ზე.' },
  'Mercedes-Benz': { group: 'mercedes', oil: '5W-30 / 5W-40 (MB 229.5 / 229.52)', coolant: 'MB 325.0 / 325.6', tip: '7G/9G-Tronic კოლოფში ზეთის შეცვლა ყოველ 60,000 კმ-ზე მნიშვნელოვნად ახანგრძლივებს რესურსს.' },
  'Ford': { group: 'ford', oil: '5W-20 / 0W-20 / 5W-30 (Ford WSS-M2C947/948)', coolant: 'Motorcraft Yellow / Orange', tip: 'EcoBoost ტურბოზე გამოიყენე LSPI-სგან დაცული API SP ზეთი; Fusion Hybrid-ზე eCVT ზეთი — ყოველ 70k კმ.' },
  'Honda': { group: 'honda', oil: '0W-20 / 5W-30 (API SP / ILSAC GF-6)', coolant: 'Honda Type 2 (ლურჯი)', tip: 'CVT კოლოფში ჩაასხი მხოლოდ ორიგინალი Honda HCF-2 / HMMF სითხე ყოველ 40,000 კმ-ზე.' },
  'Subaru': { group: 'subaru', oil: '0W-20 / 5W-30 (API SP, მაღალი თერმოსტაბილურობა)', coolant: 'Subaru Super Coolant (ლურჯი)', tip: 'Boxer ძრავზე ხშირად შეამოწმე ზეთის დონე შუპით; CVT Lineartronic-ის ზეთი 50–60k კმ-ზე.' },
  'Hyundai': { group: 'hyundai', oil: '5W-30 / 0W-20 (API SP / ACEA A5)', coolant: 'Hyundai/Kia Long Life (მწვანე/ვარდისფერი)', tip: 'GDI ძრავებს სჭირდება ხარისხიანი 95+ ბენზინი და ზეთის დროული ცვლა (7,500 კმ).' },
  'Kia': { group: 'hyundai', oil: '5W-30 / 0W-20 (API SP / ACEA A5)', coolant: 'Hyundai/Kia Long Life', tip: 'GDI და ტურბო ძრავებზე ყურადღება მიაქციე ზეთის დონეს და ხარისხიან ფილტრებს.' },
  'Nissan': { group: 'nissan', oil: '0W-20 / 5W-30 (API SP)', coolant: 'Nissan L248 / L255 (ლურჯი/მწვანე)', tip: 'Jatco CVT კოლოფში ზეთი (NS-2 / NS-3) აუცილებლად შეცვალე ყოველ 40,000 კმ-ზე.' },
  'Alfa Romeo': { group: 'alfa', oil: '0W-20 / 0W-30 / 5W-40 (Fiat 9.55535-DM1/GS1)', coolant: 'Paraflu UP (წითელი/ვარდისფერი)', tip: 'Alfa Romeo მგრძნობიარეა აკუმულატორის ძაბვაზე — სუსტმა აკუმ შეიძლება ცრუ შეცდომები აანთოს; MultiAir/MHEV-ზე მხოლოდ სწორი სიბლანტის ზეთი!' },
  'Mazda': { group: 'mazda', oil: '0W-20 / 5W-30 (API SP)', coolant: 'Mazda FL22 (მწვანე)', tip: 'SkyActiv ძრავებს უყვარს 95+ საწვავი და ორიგინალი სიბლანტის ზეთი.' },
  'Mitsubishi': { group: 'mitsubishi', oil: '0W-20 / 5W-30 (API SP)', coolant: 'Super Long Life (ლურჯი/მწვანე)', tip: 'Outlander/ASX CVT კოლოფში სითხის დროული შეცვლა (45,000 კმ) აუცილებელია.' },
  'Tesla': { group: 'ev', oil: 'ძრავის ზეთი არ აქვს (EV)', coolant: 'ქარხნული EV გაგრილება (G48)', tip: 'ყოველდღიურად დატენე 80%-მდე (LFP ბატარეაზე კვირაში 1-ჯერ 100%) და წელიწადში ერთხელ გაწმინდე სამუხრუჭე სუპორტები.' },
  'Fiat': { group: 'alfa', oil: '0W-30 / 5W-40 (Fiat 9.55535)', coolant: 'Paraflu UP', tip: 'MultiAir ძრავებზე გამოიყენე მხოლოდ მწარმოებლის დაშვების ზეთი.' }
};

/* -------------------- LAYER 3: POPULAR MODEL PRESETS IN GEORGIA -------------------- */
window.GP_DATA.MODEL_PRESETS = {
  'Volkswagen|Jetta': { engineType: 'petrol_turbo', engineVol: '1.4T', transmission: 'ავტომატი', unit: 'mi', oilSpec: '~4.0 ლ • VW 502.00 / 504.00 (5W-30 / 5W-40)', coolant: 'G12+ / Valvoline AFC 12+', tires: '205/55 R16 • ~2.3 bar (33 PSI)', tip: 'EA211 1.4T: ზეთი ყოველ 4,000 მილში (VW 502/504), ანტიფრიზი მხოლოდ G12+/G12++, ცხელზე არ გახსნა!' },
  'Volkswagen|Passat': { engineType: 'petrol_turbo', engineVol: '1.8T', transmission: 'ავტომატი', unit: 'mi', oilSpec: '~5.2 ლ • VW 502.00 / 504.00', coolant: 'G12+ / G13', tires: '215/55 R17 • 2.3 bar (33 PSI)', tip: 'EA888 ძრავზე აკონტროლე ზეთის დონე და წყლის პომპა.' },
  'Alfa Romeo|Tonale': { engineType: 'hybrid', engineVol: '1.5T', transmission: 'DSG / რობოტი', unit: 'km', oilSpec: '~4.3 ლ • 0W-20 (Fiat 9.55535-DM1)', coolant: 'Paraflu UP (OAT წითელი)', tires: '235/45 R19 • 2.4 bar (35 PSI)', tip: 'Tonale 1.5T MHEV / PHEV: გამოიყენე მხოლოდ 0W-20 დაშვების ზეთი, 7-სიჩქარიან TCT კოლოფში ზეთი 60,000 კმ-ზე და აკონტროლე 12V აკუს ძაბვა.' },
  'Alfa Romeo|Giulia': { engineType: 'petrol_turbo', engineVol: '2.0T', transmission: 'ავტომატი', unit: 'km', oilSpec: '~5.2 ლ • 0W-30 (Fiat 9.55535-GS1)', coolant: 'Paraflu UP', tires: '225/45 R18 • 2.3–2.5 bar', tip: 'Giulia 2.0T MultiAir: ზეთი ყოველ 7,000 კმ-ზე, ZF8 კოლოფში ზეთი 60–70k კმ-ზე და სუსტი აკუ დროულად შეცვალე.' },
  'Alfa Romeo|Stelvio': { engineType: 'petrol_turbo', engineVol: '2.0T', transmission: 'ავტომატი', unit: 'km', oilSpec: '~5.2 ლ • 0W-30 (Fiat 9.55535-GS1)', coolant: 'Paraflu UP', tires: '235/55 R19 • 2.4 bar', tip: 'Q4 სრულამძრავიან სისტემაში ზეთი შეამოწმე 60,000 კმ-ზე.' },
  'Toyota|Prius': { engineType: 'hybrid', engineVol: '1.8', transmission: 'CVT / ვარიატორი', unit: 'mi', oilSpec: '~4.2 ლ • 0W-20 (API SP)', coolant: 'Toyota Super Long Life Pink', tires: '195/65 R15 • 2.3 bar (33 PSI)', tip: 'Prius: ყოველ 20,000 კმ-ზე გაწმინდე ჰიბრიდის ბატარეის ვენტილატორის ფილტრი და EGR სისტემა (150k+ კმ-ზე).' },
  'Toyota|Camry': { engineType: 'petrol_na', engineVol: '2.5', transmission: 'ავტომატი', unit: 'mi', oilSpec: '~4.4 ლ • 0W-20 / 0W-16', coolant: 'Toyota SLLC Pink', tires: '215/55 R17 • 2.3 bar (33 PSI)', tip: '2.5 ძრავი ძალიან გამძლეა — ზეთი 8,000 კმ-ზე (5,000 მილზე), კოლოფის ზეთი 60,000 კმ-ზე.' },
  'Toyota|RAV4': { engineType: 'hybrid', engineVol: '2.5', transmission: 'CVT / ვარიატორი', unit: 'mi', oilSpec: '~4.5 ლ • 0W-16 / 0W-20', coolant: 'Toyota SLLC Pink', tires: '225/65 R17 • 2.3 bar (33 PSI)', tip: 'AWD მოდელებზე არ დაგავიწყდეს უკანა ხიდის/დიფერენციალის ზეთი.' },
  'Ford|Fusion': { engineType: 'hybrid', engineVol: '2.0', transmission: 'CVT / ვარიატორი', unit: 'mi', oilSpec: '~4.3 ლ • 0W-20 (WSS-M2C947-B1)', coolant: 'Motorcraft Yellow/Orange', tires: '225/50 R17 • 2.4 bar (35 PSI)', tip: 'Ford Fusion: Hybrid-ზე eCVT ზეთი (Mercon LV) ყოველ 45k მილზე; ბენზინის EVAP კლაპანი (P1450) ხშირია — ჩასხმისას პისტოლეტის ამოგდების მერე ზედმეტს ნუ ჩაამატებ!' },
  'Ford|Escape': { engineType: 'petrol_turbo', engineVol: '1.5T', transmission: 'ავტომატი', unit: 'mi', oilSpec: '~4.1 ლ • 5W-20 (API SP)', coolant: 'Motorcraft Yellow', tires: '235/55 R17 • 2.4 bar (35 PSI)', tip: 'EcoBoost-ზე ყურადღებით აკონტროლე ანტიფრიზის დონე და ტურბოს ზეთის ინტერვალი (4,000 mi).' },
  'Honda|Fit': { engineType: 'petrol_na', engineVol: '1.5', transmission: 'CVT / ვარიატორი', unit: 'km', oilSpec: '~3.6 ლ • 0W-20 (API SP)', coolant: 'Honda Type 2 Blue', tires: '185/60 R15 • 2.2 bar', tip: 'Honda Fit: CVT კოლოფში მხოლოდ ორიგინალი HCF-2 / HMMF ყოველ 35–40k კმ-ზე.' },
  'Honda|CR-V': { engineType: 'petrol_turbo', engineVol: '1.5T', transmission: 'CVT / ვარიატორი', unit: 'mi', oilSpec: '~3.5 ლ • 0W-20 (API SP)', coolant: 'Honda Type 2 Blue', tires: '235/60 R18 • 2.3 bar', tip: '1.5T-ზე ზამთარში მოკლე მანძილებზე აკონტროლე ზეთის დონე (საწვავის გაზავება) და შეცვალე 4,000 მილზე.' },
  'BMW|3 Series': { engineType: 'petrol_turbo', engineVol: '2.0T', transmission: 'ავტომატი', unit: 'mi', oilSpec: '~5.0 ლ • 5W-30 / 0W-30 (BMW LL-01)', coolant: 'BMW G48 / HT-12', tires: '225/45 R18 • 2.4 bar', tip: 'N20/B48 ძრავებზე ზეთი 6,500 კმ-ზე (4,000 მილი), ZF8 კოლოფში ზეთი + კარტერი 60,000 კმ-ზე.' },
  'BMW|5 Series': { engineType: 'petrol_turbo', engineVol: '2.0T', transmission: 'ავტომატი', unit: 'mi', oilSpec: '~5.2 ლ • 5W-30 (BMW LL-01)', coolant: 'BMW G48 / HT-12', tires: '245/45 R18 • 2.4 bar', tip: 'გაგრილების სისტემის შლანგები და პომპა შეამოწმე ყოველ 50,000 კმ-ზე.' },
  'BMW|X5': { engineType: 'petrol_turbo', engineVol: '3.0T', transmission: 'ავტომატი', unit: 'mi', oilSpec: '~6.5 ლ • 5W-30 / 5W-40 (BMW LL-01)', coolant: 'BMW G48 / HT-12', tires: '255/55 R18 • 2.5 bar', tip: 'xDrive რაზდატკისა და ხიდების ზეთი შეცვალე ყოველ 60,000 კმ-ზე.' },
  'Mercedes-Benz|C-Class': { engineType: 'petrol_turbo', engineVol: '2.0T', transmission: 'ავტომატი', unit: 'mi', oilSpec: '~6.0 ლ • 5W-30 / 5W-40 (MB 229.5)', coolant: 'MB 325.0 / 325.6', tires: '225/50 R17 • 2.4 bar', tip: 'M274 ძრავზე მხოლოდ MB 229.5 დაშვების ზეთი და 95+ საწვავი.' },
  'Mercedes-Benz|E-Class': { engineType: 'petrol_turbo', engineVol: '2.0T', transmission: 'ავტომატი', unit: 'mi', oilSpec: '~6.5 ლ • 5W-40 (MB 229.5)', coolant: 'MB 325.0 / 325.6', tires: '245/45 R18 • 2.4 bar', tip: '7G/9G კოლოფში სერვისი ყოველ 60,000 კმ-ზე.' },
  'Subaru|Forester': { engineType: 'petrol_na', engineVol: '2.5', transmission: 'CVT / ვარიატორი', unit: 'mi', oilSpec: '~4.8 ლ • 0W-20 / 5W-30', coolant: 'Subaru Super Coolant Blue', tires: '225/60 R17 • 2.3 bar', tip: 'Boxer FB25: ზეთის დონე შეამოწმე თვეში ერთხელ, CVT + დიფერენციალები 50k კმ-ზე.' },
  'Subaru|Crosstrek / XV': { engineType: 'petrol_na', engineVol: '2.0', transmission: 'CVT / ვარიატორი', unit: 'mi', oilSpec: '~4.4 ლ • 0W-20 / 5W-30', coolant: 'Subaru Super Coolant Blue', tires: '225/55 R17 • 2.3 bar', tip: 'AWD სისტემაზე ოთხივე საბურავი ერთნაირი ზომისა და ცვეთის უნდა იყოს.' },
  'Hyundai|Elantra': { engineType: 'petrol_na', engineVol: '2.0', transmission: 'ავტომატი', unit: 'mi', oilSpec: '~4.0 ლ • 5W-20 / 5W-30 (API SP)', coolant: 'Hyundai Long Life', tires: '205/55 R16 • 2.3 bar', tip: 'კატალიზატორის მდგომარეობა შეამოწმე 100,000 კმ-ის შემდეგ.' },
  'Kia|Optima / K5': { engineType: 'petrol_na', engineVol: '2.4', transmission: 'ავტომატი', unit: 'mi', oilSpec: '~4.8 ლ • 5W-30 (API SP)', coolant: 'Kia Long Life', tires: '215/55 R17 • 2.3 bar', tip: '2.4 GDI ძრავზე ზეთი შეცვალე მკაცრად ყოველ 6,500–7,000 კმ-ზე (4,000 mi) და აკონტროლე დონე.' },
  'Nissan|Rogue / X-Trail': { engineType: 'petrol_na', engineVol: '2.5', transmission: 'CVT / ვარიატორი', unit: 'mi', oilSpec: '~4.6 ლ • 0W-20 (API SP)', coolant: 'Nissan Blue L248', tires: '225/65 R17 • 2.3 bar', tip: 'CVT კოლოფის სითხე (NS-3) და ფილტრი შეცვალე ყოველ 40,000 კმ-ზე (25,000 mi)!' },
  'Nissan|Leaf': { engineType: 'ev', engineVol: '40 kWh', transmission: 'რედუქტორი (EV)', unit: 'km', oilSpec: 'ძრავის ზეთი არ აქვს (EV)', coolant: 'EV Inverter Coolant', tires: '205/55 R16 • 2.5 bar', tip: 'სწრაფი CHAdeMO დატენვა ზედიზედ ზაფხულში აცხელებს ბატარეას — სახლის AC დატენვა ბატარეას ინახავს.' },
  'Tesla|Model 3': { engineType: 'ev', engineVol: '75 kWh', transmission: 'რედუქტორი (EV)', unit: 'km', oilSpec: 'ძრავის ზეთი არ აქვს (EV)', coolant: 'Tesla Battery Coolant', tires: '235/45 R18 • 2.9 bar (42 PSI)', tip: 'ყოველდღიური ლიმიტი 80%, საბურავების როტაცია 10,000 კმ-ზე, HEPA სალონის ფილტრი წელიწადში ერთხელ.' }
};

window.GP_DATA.getPresetFor = function (brand, model) {
  const key = brand + '|' + model;
  if (window.GP_DATA.MODEL_PRESETS[key]) return window.GP_DATA.MODEL_PRESETS[key];
  const bp = window.GP_DATA.BRAND_PROFILES[brand] || {};
  const isEvBrand = brand === 'Tesla' || model === 'Leaf' || model === 'ID.4' || model === 'i3' || model === 'e-tron' || model === 'Taycan' || model === 'Zoe' || model === '500e' || model === 'Enyaq';
  const isHybModel = /Prius|Aqua|Insight|CT 200h|HS 250h|Ioniq|Niro|Volt/i.test(model);
  return {
    engineType: isEvBrand ? 'ev' : (isHybModel ? 'hybrid' : 'petrol_na'),
    engineVol: isEvBrand ? '60 kWh' : '2.0',
    transmission: isEvBrand ? 'რედუქტორი (EV)' : 'ავტომატი',
    unit: 'km',
    oilSpec: isEvBrand ? 'ძრავის ზეთი არ აქვს (EV)' : (bp.oil || '5W-30 / 0W-20 (მწარმოებლის დაშვებით)'),
    coolant: bp.coolant || 'მწარმოებლის სპეციფიკაციის ანტიფრიზი',
    tires: '2.3 bar (33 PSI) — ნახე კარის სტიკერზე',
    tip: bp.tip || 'გამოიყენე მწარმოებლის დაშვების ზეთი და დროულად გაიარე ინსპექტირება და სერვისები.'
  };
};

window.GP_DATA.buildTrackersForVehicle = function (engineType, unit, odo, makeId) {
  const k = unit === 'mi' ? (1 / window.GP_DATA.MI_TO_KM) : 1;
  const rnd = (km) => Math.max(500, Math.round((km * k) / 500) * 500);
  const curOdo = Math.max(0, Math.round(Number(odo || 0)));

  if (engineType === 'ev') {
    return [
      { id: makeId('t'), name: 'სალონის ფილტრი (HEPA)', interval: rnd(20000), lastOdo: curOdo, note: 'თბილისის მტვერზე წელიწადში ერთხელ' },
      { id: makeId('t'), name: 'საბურავების როტაცია / ბალანსი', interval: rnd(10000), lastOdo: curOdo, note: 'ელექტრომობილის წონის გამო თანაბარი ცვეთისთვის' },
      { id: makeId('t'), name: 'სამუხრუჭე სითხე (DOT4)', interval: rnd(40000), lastOdo: curOdo, note: '2 წელში ერთხელ შემოწმება / შეცვლა' },
      { id: makeId('t'), name: 'სამუხრუჭე ხუნდები და სუპორტები', interval: rnd(60000), lastOdo: curOdo, note: 'რეგენერაციის გამო სუპორტებს გაწმენდა სჭირდება' },
      { id: makeId('t'), name: 'რედუქტორის ზეთი', interval: rnd(80000), lastOdo: null, note: 'ელექტროძრავის გადაცემათა ზეთი' },
      { id: makeId('t'), name: 'ბატარეის გაგრილების სითხე', interval: rnd(100000), lastOdo: null, note: 'ქარხნული ინსპექტირება' }
    ];
  }

  const eng = window.GP_DATA.ENGINE_TYPES[engineType] || window.GP_DATA.ENGINE_TYPES.petrol_na;
  const list = [
    { id: makeId('t'), name: 'ძრავის ზეთი და ფილტრი', interval: rnd(eng.oilKm || 8000), lastOdo: curOdo, note: engineType === 'petrol_turbo' ? 'ტურბოზე მოკლე ინტერვალი აუცილებელია' : 'სრული სინთეტიკა მწარმოებლის დაშვებით' },
    { id: makeId('t'), name: 'ჰაერის და სალონის ფილტრი', interval: rnd(15000), lastOdo: curOdo, note: 'ქალაქის მტვერზე რეკომენდებული ინტერვალი' }
  ];

  if (engineType !== 'diesel') {
    list.push({ id: makeId('t'), name: 'სვეჩები (Iridium)', interval: rnd(eng.sparkKm || 50000), lastOdo: null, note: 'აალების სტაბილურობა და ოპტიმალური წვა' });
  } else {
    list.push({ id: makeId('t'), name: 'საწვავის ფილტრი (დიზელი)', interval: rnd(20000), lastOdo: curOdo, note: 'ტურბოსა და ფარსუნკების დასაცავად' });
    list.push({ id: makeId('t'), name: 'DPF / EGR სისტემის შემოწმება', interval: rnd(50000), lastOdo: null, note: 'ქალაქში მოძრაობისას აუცილებელია' });
  }

  list.push({ id: makeId('t'), name: 'ანტიფრიზი (გაგრილების სითხე)', interval: rnd(60000), lastOdo: null, note: 'მხოლოდ მწარმოებლის დაშვების სითხე' });
  list.push({ id: makeId('t'), name: 'სამუხრუჭე ხუნდები (კალოდკები)', interval: rnd(35000), lastOdo: null, note: 'წინა/უკანა ხუნდების და დისკების კონტროლი' });
  list.push({ id: makeId('t'), name: 'კარობკის ზეთი (ATF / CVT / DCT)', interval: rnd(60000), lastOdo: null, note: 'რბილი გადართვა და კოლოფის რესურსი' });
  list.push({ id: makeId('t'), name: 'ძრავის ღვედი / ცეპი', interval: rnd(100000), lastOdo: null, note: 'კრიტიკული კვანძი — დროული შემოწმება' });

  if (engineType === 'hybrid' || engineType === 'phev') {
    list.push({ id: makeId('t'), name: 'ჰიბრიდის ბატარეის ფილტრის წმენდა', interval: rnd(20000), lastOdo: curOdo, note: 'ბატარეის გაგრილება რომ არ დაიბლოკოს' });
  }
  if (engineType === 'lpg') {
    list.push({ id: makeId('t'), name: 'გაზის ფილტრები (თხევადი / აირადი)', interval: rnd(10000), lastOdo: curOdo, note: 'გაზის ინჟექტორების რესურსისთვის' });
  }
  return list;
};

window.GP_DATA.buildDefaultDeadlines = function (makeId) {
  const addDays = (d) => {
    const dt = new Date();
    dt.setDate(dt.getDate() + d);
    return dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
  };
  return [
    { id: makeId('dl'), name: 'ინსპექტირება', date: addDays(180), note: 'წლიური ტექნიკური ინსპექტირება' },
    { id: makeId('dl'), name: 'ავტოდაზღვევა', date: addDays(30), note: 'პოლისის ვადა ან ყოველთვიური შენატანი' },
    { id: makeId('dl'), name: 'სეზონური საბურავები', date: addDays(60), note: 'ზამთარი / ზაფხული' }
  ];
};
