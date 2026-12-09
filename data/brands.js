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
  return [
    { id: makeId('dl'), name: 'ტექინსპექტირება', date: '', note: 'წლიური ტექნიკური ინსპექტირება' },
    { id: makeId('dl'), name: 'ავტოდაზღვევა', date: '', note: 'პოლისის ვადა ან ყოველთვიური შენატანი' }
  ];
};

/* -------------------- LAYER 4: ENGINE-TAILORED REPLACEABLE PARTS CATALOG -------------------- */
/* Zones map 1-to-1 to Car Service HUD Blueprint: rear (სავალი), brakes (მუხრუჭი), hood (ძრავი), cabin (ფილტრი/კოლოფი) */
window.GP_DATA.PARTS_CATALOG = [
  // === 1. სავალი ნაწილი და საბურავები (rear) ===
  { id: 'tires_set',     zone: 'rear',   engines: ['all'], name: 'საბურავების შეცვლა (კომპლექტი)', km: 40000, note: 'პროტექტორის სიღრმე და სეზონური კომპლექტი' },
  { id: 'tires_rot',     zone: 'rear',   engines: ['all'], name: 'საბურავების როტაცია / ბალანსი', km: 10000, note: 'თანაბარი ცვეთა და ვიბრაციის თავიდან აცილება' },
  { id: 'alignment',     zone: 'rear',   engines: ['all'], name: 'თვლების გათანაბრება (რაზვალი)', km: 20000, note: 'ორმოებში ჩარტყმის ან სავალის რემონტის შემდეგ' },
  { id: 'shocks_f',      zone: 'rear',   engines: ['all'], name: 'წინა ამორტიზატორები', km: 80000, note: 'სტაბილურობა და სამუხრუჭე მანძილის კონტროლი' },
  { id: 'shocks_r',      zone: 'rear',   engines: ['all'], name: 'უკანა ამორტიზატორები', km: 80000, note: 'უკანა ღერძის სირბილე და მდგრადობა' },
  { id: 'sway_links',    zone: 'rear',   engines: ['all'], name: 'სტაბილიზატორის სტოიკები (ლინკები)', km: 40000, note: 'ქალაქის გზებზე ყველაზე ხშირად ცვეთადი დეტალი' },
  { id: 'sway_bush',     zone: 'rear',   engines: ['all'], name: 'სტაბილიზატორის რეზინები (ვტულკები)', km: 45000, note: 'კაკუნის და ჭრაჭუნის აღმოფხვრა უსწორმასწორო გზაზე' },
  { id: 'ball_joints',   zone: 'rear',   engines: ['all'], name: 'შარავოი (ბურთულა საყრდენი)', km: 60000, note: 'უსაფრთხოების კრიტიკული კვანძი წინა სავალში' },
  { id: 'control_arms',  zone: 'rear',   engines: ['all'], name: 'საილენტბლოკები / ბერკეტები (რიჩაგები)', km: 70000, note: 'სავალი ნაწილის სიზუსტე და რბილი სვლა' },
  { id: 'tie_rods',      zone: 'rear',   engines: ['all'], name: 'რულავოი ნაკანეჩნიკი / ტიაგა', km: 60000, note: 'საჭის ზუსტი რეაქცია და ლუფტის არარსებობა' },
  { id: 'wheel_bear',    zone: 'rear',   engines: ['all'], name: 'სტუპიცის პადშიპნიკი (საკისარი)', km: 90000, note: 'თუ მოძრაობაში ზუზუნი ისმის — დაუყოვნებლივ შეამოწმე' },
  { id: 'cv_joint',      zone: 'rear',   engines: ['all'], name: 'ყუმბარა / შრუსის პილნიკი', km: 60000, note: 'გახეული პილნიკი სწრაფად აზიანებს ყუმბარას' },
  { id: 'diff_oil',      zone: 'rear',   engines: ['all'], name: 'ხიდის / დიფერენციალის ზეთი (AWD/RWD)', km: 60000, note: 'სრულამძრავიანი და უკანა წამყვანი მანქანებისთვის' },
  { id: 'springs_top',   zone: 'rear',   engines: ['all'], name: 'ზამბარები და საყრდენი პადშიპნიკები', km: 100000, note: 'საჭის მოხვევისას ტკაცუნისა და კლირენსის კონტროლი' },

  // === 2. მუხრუჭის სისტემა (brakes) ===
  { id: 'pads_f',        zone: 'brakes', engines: ['all'], name: 'წინა სამუხრუჭე ხუნდები (კალოდკები)', km: 35000, kmByEngine: { ev: 60000, hybrid: 50000, phev: 50000 }, note: 'მთავარი დატვირთვა — აკონტროლე სისქე' },
  { id: 'pads_r',        zone: 'brakes', engines: ['all'], name: 'უკანა სამუხრუჭე ხუნდები', km: 55000, kmByEngine: { ev: 80000, hybrid: 70000, phev: 70000 }, note: 'უკანა ღერძის და ელექტრო რუჩნიკის ხუნდები' },
  { id: 'rotors_f',      zone: 'brakes', engines: ['all'], name: 'წინა სამუხრუჭე დისკები (აპორნები)', km: 70000, kmByEngine: { ev: 100000 }, note: 'დამუხრუჭებისას საჭის ცახცახი დისკის დეფორმაციის ნიშანია' },
  { id: 'rotors_r',      zone: 'brakes', engines: ['all'], name: 'უკანა სამუხრუჭე დისკები', km: 90000, kmByEngine: { ev: 120000 }, note: 'დისკების სისქის და კიდის ცვეთის კონტროლი' },
  { id: 'brake_fluid',   zone: 'brakes', engines: ['all'], name: 'სამუხრუჭე სითხე (DOT4)', km: 40000, note: 'ყოველ 2 წელიწადში ტენიანობის დაგროვების გამო' },
  { id: 'calipers',      zone: 'brakes', engines: ['all'], name: 'სუპორტების გაწმენდა და შეზეთვა', km: 30000, note: 'განსაკუთრებით მნიშვნელოვანია ჰიბრიდსა და EV-ზე' },
  { id: 'handbrake',     zone: 'brakes', engines: ['all'], name: 'ხელის მუხრუჭის რეგულირება / ხუნდები', km: 60000, note: 'აღმართზე საიმედო ფიქსაციისთვის' },

  // === 3. ძრავი, აალება, გაგრილება და ბატარეა (hood) ===
  { id: 'eng_oil',       zone: 'hood',   engines: ['petrol_na', 'petrol_turbo', 'diesel', 'hybrid', 'phev', 'lpg'], name: 'ძრავის ზეთი და ზეთის ფილტრი', km: 8000, kmByEngine: { petrol_turbo: 6500, lpg: 7000 }, note: 'სრული სინთეტიკა მწარმოებლის დაშვებით' },
  { id: 'spark_plugs',   zone: 'hood',   engines: ['petrol_na', 'petrol_turbo', 'hybrid', 'phev', 'lpg'], name: 'სვეჩები (Iridium / Platinum)', km: 50000, kmByEngine: { petrol_turbo: 40000, lpg: 25000, hybrid: 60000 }, note: 'სტაბილური აალება და ოპტიმალური წვა' },
  { id: 'ign_coils',     zone: 'hood',   engines: ['petrol_na', 'petrol_turbo', 'hybrid', 'phev', 'lpg'], name: 'აალების ბაბინები (კოჭები)', km: 100000, note: 'ძრავის პერებოისა და misfire-ის თავიდან ასაცილებლად' },
  { id: 'timing_belt',   zone: 'hood',   engines: ['petrol_na', 'petrol_turbo', 'diesel', 'hybrid', 'phev', 'lpg'], name: 'ძრავის ღვედი / ცეპი (ГРМ)', km: 100000, kmByEngine: { petrol_turbo: 90000, diesel: 90000 }, note: 'კრიტიკული კვანძი — დროული შემოწმება / შეცვლა' },
  { id: 'serp_belt',     zone: 'hood',   engines: ['petrol_na', 'petrol_turbo', 'diesel', 'hybrid', 'phev', 'lpg'], name: 'გენერატორის ღვედი და როლიკები', km: 60000, note: 'დინამოს, კონდიციონერის და პომპის ამძრავი ღვედი' },
  { id: 'coolant',       zone: 'hood',   engines: ['petrol_na', 'petrol_turbo', 'diesel', 'hybrid', 'phev', 'lpg'], name: 'ანტიფრიზი (გაგრილების სითხე)', km: 60000, note: 'მხოლოდ მწარმოებლის დაშვების ფერისა და სპეციფიკაციის' },
  { id: 'water_pump',    zone: 'hood',   engines: ['petrol_na', 'petrol_turbo', 'diesel', 'hybrid', 'phev', 'lpg'], name: 'წყლის პომპა და თერმოსტატი', km: 90000, note: 'ძრავის გადახურებისგან დასაცავად' },
  { id: 'throttle',      zone: 'hood',   engines: ['petrol_na', 'petrol_turbo', 'hybrid', 'phev', 'lpg'], name: 'დროსელის და ფარსუნკების წმენდა', km: 40000, note: 'სუფთა უქმ სვლა და სწრაფი რეაგირება გაზზე' },
  { id: 'fuel_pump',     zone: 'hood',   engines: ['petrol_na', 'petrol_turbo', 'hybrid', 'phev', 'lpg'], name: 'საწვავის ფილტრი / ავზის ბადე', km: 60000, note: 'საწვავის სტაბილური წნევისა და ნასოსის რესურსისთვის' },
  { id: 'eng_mounts',    zone: 'hood',   engines: ['petrol_na', 'petrol_turbo', 'diesel', 'hybrid', 'phev', 'lpg'], name: 'ძრავის და კოლოფის პადუშკები', km: 100000, note: 'სალონში ვიბრაციის და დარტყმების მოსახსნელად' },
  { id: 'battery_12v',   zone: 'hood',   engines: ['all'], name: '12V აკუმულატორი', km: 60000, kmByEngine: { ev: 50000, hybrid: 60000 }, note: 'ძაბვის კონტროლი ყოველ 3–4 წელიწადში' },

  // Turbo-specific
  { id: 'turbo_check',   zone: 'hood',   engines: ['petrol_turbo', 'diesel'], name: 'ტურბინის პატრუბკები და ინტერქულერი', km: 40000, note: 'ჰერმეტულობის და ზეთის კვალის შემოწმება' },
  { id: 'pcv_valve',     zone: 'hood',   engines: ['petrol_turbo', 'petrol_na'], name: 'PCV / კარტერის ვენტილაციის კლაპანი', km: 60000, note: 'ზეთის ზედმეტი ხარჯისა და წნევის პრევენცია' },

  // Diesel-specific
  { id: 'diesel_filter', zone: 'hood',   engines: ['diesel'], name: 'საწვავის ფილტრი (დიზელი)', km: 20000, note: 'მაღალი წნევის ნასოსის და ფარსუნკების დასაცავად' },
  { id: 'glow_plugs',    zone: 'hood',   engines: ['diesel'], name: 'ვარვარის სანთლები (სვეჩი ნაკალა)', km: 80000, note: 'ზამთარში დიზელის მარტივად დაქოქვისთვის' },
  { id: 'dpf_egr',       zone: 'hood',   engines: ['diesel'], name: 'DPF (საჟევოი) და EGR წმენდა', km: 50000, note: 'ქალაქის რეჟიმში ნამწვის გაჭედვის თავიდან აცილება' },
  { id: 'diesel_inj',    zone: 'hood',   engines: ['diesel'], name: 'დიზელის ფარსუნკები და შაიბები', km: 80000, note: 'წვის ეკონომიურობა და შავი კვამლის არარსებობა' },
  { id: 'adblue_sys',    zone: 'hood',   engines: ['diesel'], name: 'AdBlue ფარსუნკა და სისტემის შემოწმება', km: 40000, note: 'კრისტალიზაციის თავიდან აცილება SCR სისტემაში' },

  // Hybrid / PHEV-specific
  { id: 'inv_coolant',   zone: 'hood',   engines: ['hybrid', 'phev'], name: 'ინვერტორის გაგრილების სითხე', km: 80000, note: 'ჰიბრიდული ინვერტორის ცალკე გაგრილების კონტური' },
  { id: 'hv_fan_flt',    zone: 'cabin',  engines: ['hybrid', 'phev'], name: 'ჰიბრიდის ბატარეის ვენტილატორის ფილტრი', km: 20000, note: 'ბატარეის გაგრილება რომ არ დაიბლოკოს მტვრით' },
  { id: 'hv_diag',       zone: 'hood',   engines: ['hybrid', 'phev'], name: 'ჰიბრიდის ბატარეის უჯრედების დიაგნოსტიკა', km: 60000, note: 'უჯრედების ბალანსისა და ტემპერატურის კონტროლი' },
  { id: 'hyb_egr',       zone: 'hood',   engines: ['hybrid', 'phev'], name: 'EGR კლაპნის და კოლექტორის წმენდა', km: 80000, note: 'ჰიბრიდებზე (Prius/Camry/Fusion) ძრავის რესურსისთვის' },

  // LPG-specific
  { id: 'lpg_filters',   zone: 'cabin',  engines: ['lpg'], name: 'გაზის ფილტრები (თხევადი / აირადი)', km: 10000, note: 'გაზის ინჟექტორების და რედუქტორის დასაცავად' },
  { id: 'lpg_reducer',   zone: 'hood',   engines: ['lpg'], name: 'LPG რედუქტორის მემბრანა / რემკომპლექტი', km: 50000, note: 'გაზის სტაბილური წნევისა და უსაფრთხოებისთვის' },
  { id: 'lpg_inj',       zone: 'hood',   engines: ['lpg'], name: 'LPG ინჟექტორების კალიბრაცია / წმენდა', km: 35000, note: 'გაზზე რბილი მუშაობა და დაბალი წვა' },

  // EV-specific
  { id: 'ev_reducer',    zone: 'hood',   engines: ['ev'], name: 'რედუქტორის ზეთი (EV)', km: 80000, note: 'ელექტროძრავის გადაცემათა კვანძის სითხე' },
  { id: 'ev_coolant',    zone: 'hood',   engines: ['ev'], name: 'ბატარეის გაგრილების სითხე (EV)', km: 100000, note: 'მაღალი ძაბვის ბატარეის თერმორეგულაცია' },
  { id: 'ev_soh',        zone: 'hood',   engines: ['ev'], name: 'მაღალი ძაბვის ბატარეის SOH დიაგნოსტიკა', km: 40000, note: 'ბატარეის რესურსისა და უჯრედების ბალანსის შემოწმება' },
  { id: 'ev_chargeport', zone: 'hood',   engines: ['ev'], name: 'დამტენი პორტის და კონტაქტების შემოწმება', km: 30000, note: 'სწრაფი დატენვის კონტაქტების და საკეტის პროფილაქტიკა' },

  // === 4. ფილტრები, კოლოფი და სალონი (cabin) ===
  { id: 'cabin_filter',  zone: 'cabin',  engines: ['all'], name: 'სალონის ფილტრი (ნახშირის / HEPA)', km: 15000, note: 'თბილისის მტვერზე წელიწადში 1–2-ჯერ' },
  { id: 'air_filter',    zone: 'cabin',  engines: ['petrol_na', 'petrol_turbo', 'diesel', 'hybrid', 'phev', 'lpg'], name: 'ჰაერის ფილტრი (ძრავის)', km: 15000, note: 'ძრავის სუნთქვა და საწვავის ეკონომია' },
  { id: 'trans_oil',     zone: 'cabin',  engines: ['petrol_na', 'petrol_turbo', 'diesel', 'hybrid', 'phev', 'lpg'], name: 'კარობკის ზეთი და ფილტრი (ATF / CVT / DSG)', km: 55000, note: 'რბილი გადართვა და კოლოფის ხანგრძლივი რესურსი' },
  { id: 'clutch_kit',    zone: 'cabin',  engines: ['petrol_na', 'petrol_turbo', 'diesel', 'lpg'], name: 'გადაბმულობა / სცეპლენია (კომპლექტი)', km: 100000, note: 'მექანიკური და რობოტი კოლოფებისთვის' },
  { id: 'ac_service',    zone: 'cabin',  engines: ['all'], name: 'კონდიციონერის ფრეონი და ანტიბაქტ. წმენდა', km: 40000, note: 'სუფთა ჰაერი და კომპრესორის დაცვა' },
  { id: 'wipers',        zone: 'cabin',  engines: ['all'], name: 'საქარე მინის საწმენდები (დვორნიკები)', km: 15000, note: 'წვიმასა და ღამით სუფთა ხილვადობისთვის' },
  { id: 'ps_fluid',      zone: 'cabin',  engines: ['petrol_na', 'petrol_turbo', 'diesel', 'lpg'], name: 'ჰიდრავლიკის (საჭის) სითხე', km: 60000, note: 'ჰიდროგამაძლიერებლიანი საჭის სისტემისთვის' },
  { id: 'headlights',    zone: 'cabin',  engines: ['all'], name: 'ფარების ნათურები / შუშის პოლირება', km: 60000, note: 'ღამის მოძრაობის უსაფრთხოება' }
];

window.GP_DATA.getPartsCatalogForEngine = function (engineType, unit) {
  const et = window.GP_DATA.ENGINE_TYPES[engineType] ? engineType : 'petrol_na';
  const k = unit === 'mi' ? (1 / window.GP_DATA.MI_TO_KM) : 1;
  const rnd = (km) => Math.max(500, Math.round((km * k) / 500) * 500);
  return window.GP_DATA.PARTS_CATALOG
    .filter(p => p.engines.includes('all') || p.engines.includes(et))
    .map(p => {
      const baseKm = (p.kmByEngine && p.kmByEngine[et]) ? p.kmByEngine[et] : p.km;
      return {
        id: p.id,
        zone: p.zone,
        name: p.name,
        interval: rnd(baseKm),
        note: p.note
      };
    });
};

/* -------------------- LAYER 5: PER-MODEL INDIVIDUAL FUEL & MASS PHYSICS PROFILES -------------------- */
/* Format: [refCombinedL100_or_kWh, refEngineType, refEngineL, massClass, aeroClass]
   Covers all 300 catalog models individually for accurate per-car GPS fuel estimation */
window.GP_DATA.MASS_FACTORS = {
  micro: 0.78, compact: 0.88, sedan: 1.00, crossover: 1.12, suv: 1.26, heavy_suv: 1.42, sport: 1.02, van: 1.28
};
window.GP_DATA.AERO_FACTORS = {
  sleek: 0.90, sedan: 0.98, hatch: 1.02, crossover: 1.09, boxy: 1.20
};

window.GP_DATA.MODEL_FUEL_DB = {
  // Toyota
  'Toyota|Prius': [4.7, 'hybrid', 1.8, 'compact', 'sleek'],
  'Toyota|Aqua': [4.2, 'hybrid', 1.5, 'micro', 'hatch'],
  'Toyota|Corolla': [7.2, 'petrol_na', 1.8, 'compact', 'sedan'],
  'Toyota|Camry': [8.8, 'petrol_na', 2.5, 'sedan', 'sedan'],
  'Toyota|RAV4': [8.6, 'petrol_na', 2.5, 'crossover', 'crossover'],
  'Toyota|C-HR': [7.4, 'petrol_na', 2.0, 'compact', 'crossover'],
  'Toyota|Highlander': [11.4, 'petrol_na', 3.5, 'suv', 'crossover'],
  'Toyota|Land Cruiser Prado': [13.8, 'petrol_na', 4.0, 'heavy_suv', 'boxy'],
  'Toyota|Yaris': [6.1, 'petrol_na', 1.5, 'micro', 'hatch'],
  'Toyota|Sienna': [11.2, 'petrol_na', 3.5, 'van', 'crossover'],
  // Mercedes-Benz
  'Mercedes-Benz|C-Class': [8.6, 'petrol_turbo', 2.0, 'sedan', 'sleek'],
  'Mercedes-Benz|E-Class': [9.6, 'petrol_turbo', 2.0, 'sedan', 'sleek'],
  'Mercedes-Benz|S-Class': [12.4, 'petrol_turbo', 3.0, 'suv', 'sleek'],
  'Mercedes-Benz|ML / GLE': [12.8, 'petrol_turbo', 3.0, 'heavy_suv', 'crossover'],
  'Mercedes-Benz|GLA': [7.8, 'petrol_turbo', 2.0, 'compact', 'crossover'],
  'Mercedes-Benz|GLC': [9.8, 'petrol_turbo', 2.0, 'crossover', 'crossover'],
  'Mercedes-Benz|A-Class': [7.2, 'petrol_turbo', 1.6, 'compact', 'hatch'],
  'Mercedes-Benz|B-Class': [7.5, 'petrol_turbo', 1.6, 'compact', 'hatch'],
  'Mercedes-Benz|CLA': [7.4, 'petrol_turbo', 2.0, 'compact', 'sleek'],
  'Mercedes-Benz|Vito / Sprinter': [10.4, 'diesel', 2.2, 'van', 'boxy'],
  // BMW
  'BMW|3 Series': [8.7, 'petrol_turbo', 2.0, 'sedan', 'sleek'],
  'BMW|5 Series': [9.7, 'petrol_turbo', 2.0, 'sedan', 'sleek'],
  'BMW|X5': [12.6, 'petrol_turbo', 3.0, 'heavy_suv', 'crossover'],
  'BMW|X3': [10.2, 'petrol_turbo', 2.0, 'crossover', 'crossover'],
  'BMW|X1': [8.3, 'petrol_turbo', 2.0, 'compact', 'crossover'],
  'BMW|1 Series': [7.4, 'petrol_turbo', 1.5, 'compact', 'hatch'],
  'BMW|4 Series': [8.9, 'petrol_turbo', 2.0, 'sport', 'sleek'],
  'BMW|7 Series': [12.2, 'petrol_turbo', 3.0, 'suv', 'sleek'],
  'BMW|X6': [13.0, 'petrol_turbo', 3.0, 'heavy_suv', 'crossover'],
  'BMW|i3': [14.2, 'ev', 1.0, 'micro', 'hatch'],
  // Volkswagen
  'Volkswagen|Jetta': [7.4, 'petrol_turbo', 1.4, 'compact', 'sedan'],
  'Volkswagen|Passat': [8.6, 'petrol_turbo', 1.8, 'sedan', 'sedan'],
  'Volkswagen|Golf': [7.1, 'petrol_turbo', 1.4, 'compact', 'hatch'],
  'Volkswagen|Tiguan': [9.6, 'petrol_turbo', 2.0, 'crossover', 'crossover'],
  'Volkswagen|Touareg': [12.9, 'petrol_turbo', 3.0, 'heavy_suv', 'crossover'],
  'Volkswagen|Polo': [6.3, 'petrol_na', 1.4, 'micro', 'hatch'],
  'Volkswagen|CC / Arteon': [8.9, 'petrol_turbo', 2.0, 'sedan', 'sleek'],
  'Volkswagen|Beetle': [7.9, 'petrol_turbo', 1.8, 'compact', 'hatch'],
  'Volkswagen|Atlas': [12.4, 'petrol_na', 3.6, 'heavy_suv', 'boxy'],
  'Volkswagen|ID.4': [18.0, 'ev', 1.0, 'crossover', 'crossover'],
  // Ford
  'Ford|Fusion': [8.6, 'petrol_na', 2.0, 'sedan', 'sedan'],
  'Ford|Escape': [8.9, 'petrol_turbo', 1.5, 'crossover', 'crossover'],
  'Ford|Focus': [7.4, 'petrol_na', 2.0, 'compact', 'hatch'],
  'Ford|Fiesta': [6.4, 'petrol_na', 1.6, 'micro', 'hatch'],
  'Ford|Mustang': [12.6, 'petrol_turbo', 2.3, 'sport', 'sleek'],
  'Ford|Edge': [10.8, 'petrol_turbo', 2.0, 'suv', 'crossover'],
  'Ford|Explorer': [12.4, 'petrol_turbo', 2.3, 'heavy_suv', 'boxy'],
  'Ford|Transit': [10.6, 'diesel', 2.2, 'van', 'boxy'],
  'Ford|EcoSport': [7.9, 'petrol_na', 1.5, 'compact', 'crossover'],
  'Ford|Mondeo': [8.7, 'petrol_turbo', 2.0, 'sedan', 'sedan'],
  // Honda
  'Honda|Fit': [6.2, 'petrol_na', 1.5, 'micro', 'hatch'],
  'Honda|CR-V': [8.7, 'petrol_turbo', 1.5, 'crossover', 'crossover'],
  'Honda|Civic': [7.1, 'petrol_na', 2.0, 'compact', 'sleek'],
  'Honda|Accord': [8.4, 'petrol_turbo', 1.5, 'sedan', 'sleek'],
  'Honda|Insight': [4.8, 'hybrid', 1.5, 'compact', 'sleek'],
  'Honda|HR-V': [7.6, 'petrol_na', 1.8, 'compact', 'crossover'],
  'Honda|Odyssey': [11.6, 'petrol_na', 3.5, 'van', 'crossover'],
  'Honda|Pilot': [12.1, 'petrol_na', 3.5, 'heavy_suv', 'boxy'],
  'Honda|Freed': [6.8, 'petrol_na', 1.5, 'compact', 'boxy'],
  'Honda|Stepwgn': [8.4, 'petrol_turbo', 1.5, 'van', 'boxy'],
  // Hyundai
  'Hyundai|Elantra': [7.4, 'petrol_na', 2.0, 'compact', 'sleek'],
  'Hyundai|Sonata': [8.6, 'petrol_na', 2.4, 'sedan', 'sleek'],
  'Hyundai|Tucson': [9.4, 'petrol_na', 2.0, 'crossover', 'crossover'],
  'Hyundai|Santa Fe': [10.8, 'petrol_na', 2.4, 'suv', 'crossover'],
  'Hyundai|Accent': [6.7, 'petrol_na', 1.6, 'micro', 'sedan'],
  'Hyundai|Kona': [7.8, 'petrol_na', 2.0, 'compact', 'crossover'],
  'Hyundai|Ioniq': [4.6, 'hybrid', 1.6, 'compact', 'sleek'],
  'Hyundai|Veloster': [8.1, 'petrol_turbo', 1.6, 'compact', 'sport'],
  'Hyundai|Palisade': [12.6, 'petrol_na', 3.8, 'heavy_suv', 'boxy'],
  'Hyundai|i30': [7.1, 'petrol_na', 1.6, 'compact', 'hatch'],
  // Kia
  'Kia|Optima / K5': [8.7, 'petrol_na', 2.4, 'sedan', 'sleek'],
  'Kia|Forte / Cerato': [7.4, 'petrol_na', 2.0, 'compact', 'sedan'],
  'Kia|Sportage': [9.5, 'petrol_na', 2.0, 'crossover', 'crossover'],
  'Kia|Sorento': [10.9, 'petrol_na', 2.4, 'suv', 'crossover'],
  'Kia|Soul': [8.0, 'petrol_na', 2.0, 'compact', 'boxy'],
  'Kia|Rio': [6.7, 'petrol_na', 1.6, 'micro', 'hatch'],
  'Kia|Niro': [5.0, 'hybrid', 1.6, 'compact', 'crossover'],
  'Kia|Seltos': [8.1, 'petrol_na', 2.0, 'compact', 'crossover'],
  'Kia|Stinger': [11.4, 'petrol_turbo', 2.5, 'sport', 'sleek'],
  'Kia|Carnival': [11.8, 'petrol_na', 3.5, 'van', 'boxy'],
  // Lexus
  'Lexus|CT 200h': [5.1, 'hybrid', 1.8, 'compact', 'hatch'],
  'Lexus|RX': [11.6, 'petrol_na', 3.5, 'suv', 'crossover'],
  'Lexus|ES': [9.2, 'petrol_na', 3.5, 'sedan', 'sleek'],
  'Lexus|IS': [9.4, 'petrol_na', 2.5, 'sedan', 'sleek'],
  'Lexus|NX': [9.6, 'petrol_turbo', 2.0, 'crossover', 'crossover'],
  'Lexus|GX': [15.2, 'petrol_na', 4.6, 'heavy_suv', 'boxy'],
  'Lexus|HS 250h': [6.2, 'hybrid', 2.4, 'sedan', 'sedan'],
  'Lexus|GS': [10.6, 'petrol_na', 3.5, 'sedan', 'sleek'],
  'Lexus|UX': [6.2, 'hybrid', 2.0, 'compact', 'crossover'],
  'Lexus|LX': [16.8, 'petrol_na', 5.7, 'heavy_suv', 'boxy'],
  // Audi
  'Audi|A4': [8.5, 'petrol_turbo', 2.0, 'sedan', 'sleek'],
  'Audi|A6': [9.8, 'petrol_turbo', 2.0, 'sedan', 'sleek'],
  'Audi|Q5': [10.2, 'petrol_turbo', 2.0, 'crossover', 'crossover'],
  'Audi|Q7': [13.0, 'petrol_turbo', 3.0, 'heavy_suv', 'crossover'],
  'Audi|A3': [7.3, 'petrol_turbo', 1.8, 'compact', 'sedan'],
  'Audi|A5': [8.7, 'petrol_turbo', 2.0, 'sport', 'sleek'],
  'Audi|Q3': [8.8, 'petrol_turbo', 2.0, 'compact', 'crossover'],
  'Audi|A7': [10.6, 'petrol_turbo', 3.0, 'sedan', 'sleek'],
  'Audi|A8': [12.4, 'petrol_turbo', 3.0, 'suv', 'sleek'],
  'Audi|e-tron': [23.2, 'ev', 1.0, 'heavy_suv', 'crossover'],
  // Nissan
  'Nissan|Rogue / X-Trail': [9.0, 'petrol_na', 2.5, 'crossover', 'crossover'],
  'Nissan|Tiida': [7.1, 'petrol_na', 1.5, 'compact', 'hatch'],
  'Nissan|Note': [5.9, 'petrol_na', 1.2, 'micro', 'hatch'],
  'Nissan|Juke': [8.1, 'petrol_turbo', 1.6, 'compact', 'crossover'],
  'Nissan|Altima': [8.3, 'petrol_na', 2.5, 'sedan', 'sleek'],
  'Nissan|Sentra': [7.2, 'petrol_na', 1.8, 'compact', 'sedan'],
  'Nissan|Leaf': [16.2, 'ev', 1.0, 'compact', 'hatch'],
  'Nissan|Pathfinder': [12.0, 'petrol_na', 3.5, 'heavy_suv', 'boxy'],
  'Nissan|March / Micra': [5.8, 'petrol_na', 1.2, 'micro', 'hatch'],
  'Nissan|Murano': [11.2, 'petrol_na', 3.5, 'suv', 'crossover'],
  // Subaru
  'Subaru|Forester': [9.5, 'petrol_na', 2.5, 'crossover', 'boxy'],
  'Subaru|Crosstrek / XV': [8.4, 'petrol_na', 2.0, 'compact', 'crossover'],
  'Subaru|Impreza': [8.1, 'petrol_na', 2.0, 'compact', 'hatch'],
  'Subaru|Outback': [9.4, 'petrol_na', 2.5, 'crossover', 'crossover'],
  'Subaru|Legacy': [8.8, 'petrol_na', 2.5, 'sedan', 'sedan'],
  'Subaru|WRX': [11.4, 'petrol_turbo', 2.0, 'sport', 'sedan'],
  'Subaru|Ascent': [12.2, 'petrol_turbo', 2.4, 'heavy_suv', 'boxy'],
  'Subaru|Levorg': [9.2, 'petrol_turbo', 1.6, 'sedan', 'sedan'],
  'Subaru|BRZ': [9.2, 'petrol_na', 2.0, 'sport', 'sleek'],
  'Subaru|Tribeca': [13.4, 'petrol_na', 3.6, 'suv', 'crossover'],
  // Mazda
  'Mazda|Mazda 3': [7.3, 'petrol_na', 2.0, 'compact', 'sleek'],
  'Mazda|Mazda 6': [8.4, 'petrol_na', 2.5, 'sedan', 'sleek'],
  'Mazda|CX-5': [9.0, 'petrol_na', 2.5, 'crossover', 'crossover'],
  'Mazda|CX-3': [7.4, 'petrol_na', 2.0, 'compact', 'crossover'],
  'Mazda|CX-30': [7.9, 'petrol_na', 2.0, 'compact', 'crossover'],
  'Mazda|CX-9': [11.6, 'petrol_turbo', 2.5, 'heavy_suv', 'crossover'],
  'Mazda|Demio / Mazda 2': [6.0, 'petrol_na', 1.5, 'micro', 'hatch'],
  'Mazda|MX-5': [7.4, 'petrol_na', 2.0, 'micro', 'sleek'],
  'Mazda|CX-7': [11.8, 'petrol_turbo', 2.3, 'suv', 'crossover'],
  'Mazda|MPV': [11.0, 'petrol_na', 2.3, 'van', 'crossover'],
  // Mitsubishi
  'Mitsubishi|Outlander': [9.6, 'petrol_na', 2.4, 'crossover', 'crossover'],
  'Mitsubishi|Lancer': [8.2, 'petrol_na', 2.0, 'compact', 'sedan'],
  'Mitsubishi|Pajero / Montero': [14.2, 'petrol_na', 3.5, 'heavy_suv', 'boxy'],
  'Mitsubishi|ASX / Outlander Sport': [8.4, 'petrol_na', 2.0, 'compact', 'crossover'],
  'Mitsubishi|Colt': [6.3, 'petrol_na', 1.3, 'micro', 'hatch'],
  'Mitsubishi|Mirage': [5.5, 'petrol_na', 1.2, 'micro', 'hatch'],
  'Mitsubishi|Eclipse Cross': [8.8, 'petrol_turbo', 1.5, 'crossover', 'crossover'],
  'Mitsubishi|L200': [10.2, 'diesel', 2.4, 'heavy_suv', 'boxy'],
  'Mitsubishi|Airtrek': [10.8, 'petrol_na', 2.4, 'crossover', 'crossover'],
  'Mitsubishi|Delica': [11.6, 'petrol_na', 2.4, 'van', 'boxy'],
  // Opel
  'Opel|Astra': [7.4, 'petrol_na', 1.6, 'compact', 'hatch'],
  'Opel|Corsa': [6.4, 'petrol_na', 1.4, 'micro', 'hatch'],
  'Opel|Zafira': [8.8, 'petrol_na', 1.8, 'van', 'crossover'],
  'Opel|Vectra': [8.6, 'petrol_na', 1.8, 'sedan', 'sedan'],
  'Opel|Insignia': [9.0, 'petrol_turbo', 2.0, 'sedan', 'sleek'],
  'Opel|Mokka': [8.1, 'petrol_turbo', 1.4, 'compact', 'crossover'],
  'Opel|Combo': [7.4, 'diesel', 1.6, 'van', 'boxy'],
  'Opel|Meriva': [7.4, 'petrol_na', 1.4, 'compact', 'hatch'],
  'Opel|Crossland': [7.0, 'petrol_turbo', 1.2, 'compact', 'crossover'],
  'Opel|Antara': [10.8, 'petrol_na', 2.4, 'suv', 'crossover'],
  // Chevrolet
  'Chevrolet|Cruze': [7.8, 'petrol_turbo', 1.4, 'compact', 'sedan'],
  'Chevrolet|Volt': [4.8, 'phev', 1.5, 'compact', 'sleek'],
  'Chevrolet|Malibu': [8.5, 'petrol_turbo', 1.5, 'sedan', 'sleek'],
  'Chevrolet|Equinox': [9.3, 'petrol_turbo', 1.5, 'crossover', 'crossover'],
  'Chevrolet|Trax': [8.3, 'petrol_turbo', 1.4, 'compact', 'crossover'],
  'Chevrolet|Spark': [6.1, 'petrol_na', 1.4, 'micro', 'hatch'],
  'Chevrolet|Camaro': [12.4, 'petrol_na', 3.6, 'sport', 'sleek'],
  'Chevrolet|Captiva': [10.8, 'petrol_na', 2.4, 'suv', 'crossover'],
  'Chevrolet|Aveo': [7.1, 'petrol_na', 1.4, 'micro', 'hatch'],
  'Chevrolet|Tahoe': [15.8, 'petrol_na', 5.3, 'heavy_suv', 'boxy'],
  // Alfa Romeo
  'Alfa Romeo|Tonale': [6.4, 'hybrid', 1.5, 'crossover', 'crossover'],
  'Alfa Romeo|Giulia': [9.1, 'petrol_turbo', 2.0, 'sedan', 'sleek'],
  'Alfa Romeo|Stelvio': [10.4, 'petrol_turbo', 2.0, 'crossover', 'crossover'],
  'Alfa Romeo|Giulietta': [7.6, 'petrol_turbo', 1.4, 'compact', 'hatch'],
  'Alfa Romeo|159': [9.5, 'petrol_na', 2.2, 'sedan', 'sleek'],
  'Alfa Romeo|MiTo': [6.8, 'petrol_turbo', 1.4, 'micro', 'hatch'],
  'Alfa Romeo|147': [8.4, 'petrol_na', 1.6, 'compact', 'hatch'],
  'Alfa Romeo|Brera': [10.4, 'petrol_na', 2.2, 'sport', 'sleek'],
  'Alfa Romeo|GT': [9.4, 'petrol_na', 2.0, 'sport', 'sleek'],
  'Alfa Romeo|Spider': [10.0, 'petrol_na', 2.2, 'sport', 'sleek'],
  // Porsche
  'Porsche|Cayenne': [13.5, 'petrol_turbo', 3.0, 'heavy_suv', 'crossover'],
  'Porsche|Macan': [11.2, 'petrol_turbo', 2.0, 'crossover', 'crossover'],
  'Porsche|Panamera': [11.8, 'petrol_turbo', 2.9, 'suv', 'sleek'],
  'Porsche|911': [11.8, 'petrol_turbo', 3.0, 'sport', 'sleek'],
  'Porsche|Taycan': [22.4, 'ev', 1.0, 'suv', 'sleek'],
  'Porsche|Boxster': [10.2, 'petrol_turbo', 2.0, 'sport', 'sleek'],
  'Porsche|Cayman': [10.2, 'petrol_turbo', 2.0, 'sport', 'sleek'],
  'Porsche|718': [10.2, 'petrol_turbo', 2.0, 'sport', 'sleek'],
  'Porsche|Cayenne Coupe': [13.5, 'petrol_turbo', 3.0, 'heavy_suv', 'crossover'],
  'Porsche|Carrera': [11.8, 'petrol_turbo', 3.0, 'sport', 'sleek'],
  // Jeep
  'Jeep|Grand Cherokee': [13.2, 'petrol_na', 3.6, 'heavy_suv', 'boxy'],
  'Jeep|Wrangler': [13.6, 'petrol_na', 3.6, 'heavy_suv', 'boxy'],
  'Jeep|Compass': [9.4, 'petrol_na', 2.4, 'crossover', 'crossover'],
  'Jeep|Cherokee': [10.4, 'petrol_na', 2.4, 'crossover', 'crossover'],
  'Jeep|Renegade': [9.2, 'petrol_na', 2.4, 'compact', 'boxy'],
  'Jeep|Patriot': [9.8, 'petrol_na', 2.4, 'compact', 'boxy'],
  'Jeep|Gladiator': [14.0, 'petrol_na', 3.6, 'heavy_suv', 'boxy'],
  'Jeep|Liberty': [12.4, 'petrol_na', 3.7, 'suv', 'boxy'],
  'Jeep|Commander': [14.2, 'petrol_na', 3.7, 'heavy_suv', 'boxy'],
  'Jeep|Wagoneer': [15.4, 'petrol_turbo', 3.0, 'heavy_suv', 'boxy'],
  // Land Rover
  'Land Rover|Range Rover': [14.2, 'petrol_turbo', 3.0, 'heavy_suv', 'boxy'],
  'Land Rover|Range Rover Sport': [13.8, 'petrol_turbo', 3.0, 'heavy_suv', 'crossover'],
  'Land Rover|Evoque': [10.2, 'petrol_turbo', 2.0, 'crossover', 'crossover'],
  'Land Rover|Discovery': [13.2, 'petrol_turbo', 3.0, 'heavy_suv', 'boxy'],
  'Land Rover|Discovery Sport': [10.4, 'petrol_turbo', 2.0, 'crossover', 'crossover'],
  'Land Rover|Velar': [11.2, 'petrol_turbo', 2.0, 'suv', 'sleek'],
  'Land Rover|Freelander': [9.4, 'diesel', 2.2, 'crossover', 'boxy'],
  'Land Rover|Defender': [13.6, 'petrol_turbo', 3.0, 'heavy_suv', 'boxy'],
  'Land Rover|LR3': [14.6, 'petrol_na', 4.4, 'heavy_suv', 'boxy'],
  'Land Rover|LR4': [15.0, 'petrol_na', 5.0, 'heavy_suv', 'boxy'],
  // Volvo
  'Volvo|XC60': [10.2, 'petrol_turbo', 2.0, 'crossover', 'crossover'],
  'Volvo|XC90': [11.8, 'petrol_turbo', 2.0, 'heavy_suv', 'crossover'],
  'Volvo|S60': [8.8, 'petrol_turbo', 2.0, 'sedan', 'sleek'],
  'Volvo|XC40': [8.9, 'petrol_turbo', 2.0, 'compact', 'crossover'],
  'Volvo|V60': [8.9, 'petrol_turbo', 2.0, 'sedan', 'sedan'],
  'Volvo|S90': [9.5, 'petrol_turbo', 2.0, 'sedan', 'sleek'],
  'Volvo|S40': [8.4, 'petrol_na', 2.0, 'compact', 'sedan'],
  'Volvo|V40': [7.6, 'petrol_turbo', 1.6, 'compact', 'hatch'],
  'Volvo|S80': [10.4, 'petrol_na', 2.5, 'sedan', 'sedan'],
  'Volvo|C30': [8.0, 'petrol_na', 2.0, 'compact', 'hatch'],
  // Skoda
  'Skoda|Octavia': [7.1, 'petrol_turbo', 1.4, 'compact', 'sedan'],
  'Skoda|Superb': [8.4, 'petrol_turbo', 2.0, 'sedan', 'sleek'],
  'Skoda|Fabia': [6.2, 'petrol_na', 1.2, 'micro', 'hatch'],
  'Skoda|Kodiaq': [9.6, 'petrol_turbo', 2.0, 'suv', 'crossover'],
  'Skoda|Karoq': [8.0, 'petrol_turbo', 1.5, 'compact', 'crossover'],
  'Skoda|Rapid': [6.8, 'petrol_turbo', 1.4, 'compact', 'sedan'],
  'Skoda|Yeti': [8.3, 'petrol_turbo', 1.4, 'compact', 'boxy'],
  'Skoda|Kamiq': [6.9, 'petrol_turbo', 1.0, 'compact', 'crossover'],
  'Skoda|Scala': [6.8, 'petrol_turbo', 1.0, 'compact', 'hatch'],
  'Skoda|Enyaq': [17.8, 'ev', 1.0, 'crossover', 'crossover'],
  // Suzuki
  'Suzuki|Swift': [5.9, 'petrol_na', 1.2, 'micro', 'hatch'],
  'Suzuki|SX4': [7.4, 'petrol_na', 1.6, 'compact', 'crossover'],
  'Suzuki|Grand Vitara': [10.6, 'petrol_na', 2.4, 'crossover', 'boxy'],
  'Suzuki|Vitara': [7.2, 'petrol_na', 1.6, 'compact', 'crossover'],
  'Suzuki|Jimny': [8.4, 'petrol_na', 1.5, 'micro', 'boxy'],
  'Suzuki|Ignis': [5.6, 'petrol_na', 1.2, 'micro', 'hatch'],
  'Suzuki|Alto': [5.0, 'petrol_na', 1.0, 'micro', 'hatch'],
  'Suzuki|Baleno': [5.8, 'petrol_na', 1.2, 'micro', 'hatch'],
  'Suzuki|Wagon R': [5.4, 'petrol_na', 1.0, 'micro', 'boxy'],
  'Suzuki|Hustler': [5.2, 'petrol_na', 0.7, 'micro', 'boxy'],
  // MINI
  'MINI|Cooper': [7.1, 'petrol_turbo', 1.5, 'micro', 'hatch'],
  'MINI|Countryman': [8.4, 'petrol_turbo', 2.0, 'compact', 'crossover'],
  'MINI|Clubman': [7.8, 'petrol_turbo', 2.0, 'compact', 'hatch'],
  'MINI|Cooper S': [8.2, 'petrol_turbo', 2.0, 'micro', 'hatch'],
  'MINI|Paceman': [8.3, 'petrol_turbo', 1.6, 'compact', 'crossover'],
  'MINI|Convertible': [7.4, 'petrol_turbo', 1.5, 'micro', 'hatch'],
  'MINI|Coupe': [7.6, 'petrol_turbo', 1.6, 'micro', 'sleek'],
  'MINI|Roadster': [7.6, 'petrol_turbo', 1.6, 'micro', 'sleek'],
  'MINI|Cooper SE': [15.4, 'ev', 1.0, 'micro', 'hatch'],
  'MINI|JCW': [9.2, 'petrol_turbo', 2.0, 'micro', 'hatch'],
  // Tesla
  'Tesla|Model 3': [14.8, 'ev', 1.0, 'sedan', 'sleek'],
  'Tesla|Model Y': [16.5, 'ev', 1.0, 'crossover', 'sleek'],
  'Tesla|Model S': [18.2, 'ev', 1.0, 'suv', 'sleek'],
  'Tesla|Model X': [20.8, 'ev', 1.0, 'heavy_suv', 'crossover'],
  'Tesla|Cybertruck': [26.5, 'ev', 1.0, 'heavy_suv', 'boxy'],
  'Tesla|Model 3 Highland': [14.0, 'ev', 1.0, 'sedan', 'sleek'],
  'Tesla|Model Y Juniper': [15.8, 'ev', 1.0, 'crossover', 'sleek'],
  'Tesla|Model S Plaid': [19.4, 'ev', 1.0, 'suv', 'sleek'],
  'Tesla|Model X Plaid': [21.6, 'ev', 1.0, 'heavy_suv', 'crossover'],
  'Tesla|Roadster': [17.5, 'ev', 1.0, 'sport', 'sleek'],
  // Dodge
  'Dodge|Charger': [12.4, 'petrol_na', 3.6, 'suv', 'sedan'],
  'Dodge|Challenger': [12.6, 'petrol_na', 3.6, 'suv', 'sedan'],
  'Dodge|Journey': [11.4, 'petrol_na', 2.4, 'suv', 'crossover'],
  'Dodge|Durango': [13.8, 'petrol_na', 3.6, 'heavy_suv', 'boxy'],
  'Dodge|Dart': [8.2, 'petrol_na', 2.0, 'compact', 'sedan'],
  'Dodge|Caliber': [8.9, 'petrol_na', 2.0, 'compact', 'hatch'],
  'Dodge|Caravan': [12.2, 'petrol_na', 3.6, 'van', 'boxy'],
  'Dodge|RAM 1500': [15.2, 'petrol_na', 5.7, 'heavy_suv', 'boxy'],
  'Dodge|Avenger': [9.6, 'petrol_na', 2.4, 'sedan', 'sedan'],
  'Dodge|Nitro': [13.0, 'petrol_na', 3.7, 'suv', 'boxy'],
  // Infiniti
  'Infiniti|Q50': [10.4, 'petrol_turbo', 3.0, 'sedan', 'sleek'],
  'Infiniti|FX35 / QX70': [13.4, 'petrol_na', 3.5, 'suv', 'crossover'],
  'Infiniti|G35 / G37': [12.2, 'petrol_na', 3.7, 'sport', 'sleek'],
  'Infiniti|QX60': [11.8, 'petrol_na', 3.5, 'heavy_suv', 'crossover'],
  'Infiniti|Q60': [10.6, 'petrol_turbo', 3.0, 'sport', 'sleek'],
  'Infiniti|QX50': [9.8, 'petrol_turbo', 2.0, 'crossover', 'crossover'],
  'Infiniti|QX80': [16.8, 'petrol_na', 5.6, 'heavy_suv', 'boxy'],
  'Infiniti|EX35': [12.4, 'petrol_na', 3.5, 'crossover', 'crossover'],
  'Infiniti|M35 / Q70': [12.0, 'petrol_na', 3.7, 'sedan', 'sleek'],
  'Infiniti|QX30': [8.4, 'petrol_turbo', 2.0, 'compact', 'crossover'],
  // Renault
  'Renault|Megane': [7.0, 'petrol_turbo', 1.3, 'compact', 'hatch'],
  'Renault|Clio': [6.1, 'petrol_na', 1.2, 'micro', 'hatch'],
  'Renault|Captur': [6.9, 'petrol_turbo', 1.3, 'compact', 'crossover'],
  'Renault|Duster': [8.4, 'petrol_na', 1.6, 'crossover', 'boxy'],
  'Renault|Scenic': [7.6, 'petrol_turbo', 1.3, 'compact', 'crossover'],
  'Renault|Kangoo': [7.2, 'diesel', 1.5, 'van', 'boxy'],
  'Renault|Kadjar': [7.8, 'petrol_turbo', 1.3, 'crossover', 'crossover'],
  'Renault|Fluence': [7.6, 'petrol_na', 1.6, 'compact', 'sedan'],
  'Renault|Koleos': [9.4, 'petrol_na', 2.5, 'crossover', 'crossover'],
  'Renault|Zoe': [15.2, 'ev', 1.0, 'micro', 'hatch'],
  // Peugeot
  'Peugeot|308': [6.8, 'petrol_turbo', 1.2, 'compact', 'hatch'],
  'Peugeot|208': [5.9, 'petrol_na', 1.2, 'micro', 'hatch'],
  'Peugeot|3008': [7.6, 'petrol_turbo', 1.6, 'crossover', 'crossover'],
  'Peugeot|2008': [6.7, 'petrol_turbo', 1.2, 'compact', 'crossover'],
  'Peugeot|206': [6.9, 'petrol_na', 1.4, 'micro', 'hatch'],
  'Peugeot|207': [7.1, 'petrol_na', 1.4, 'micro', 'hatch'],
  'Peugeot|407': [8.8, 'petrol_na', 2.0, 'sedan', 'sleek'],
  'Peugeot|508': [8.0, 'petrol_turbo', 1.6, 'sedan', 'sleek'],
  'Peugeot|5008': [8.3, 'petrol_turbo', 1.6, 'suv', 'crossover'],
  'Peugeot|Partner': [7.0, 'diesel', 1.6, 'van', 'boxy'],
  // Fiat
  'Fiat|500': [6.0, 'petrol_na', 1.2, 'micro', 'hatch'],
  'Fiat|500X': [7.8, 'petrol_turbo', 1.4, 'compact', 'crossover'],
  'Fiat|500L': [7.6, 'petrol_turbo', 1.4, 'compact', 'boxy'],
  'Fiat|Punto': [6.5, 'petrol_na', 1.4, 'micro', 'hatch'],
  'Fiat|Panda': [5.8, 'petrol_na', 1.2, 'micro', 'boxy'],
  'Fiat|Tipo': [7.0, 'petrol_na', 1.4, 'compact', 'sedan'],
  'Fiat|Doblo': [7.2, 'diesel', 1.6, 'van', 'boxy'],
  'Fiat|Bravo': [7.5, 'petrol_turbo', 1.4, 'compact', 'hatch'],
  'Fiat|124 Spider': [7.8, 'petrol_turbo', 1.4, 'micro', 'sleek'],
  'Fiat|500e': [14.5, 'ev', 1.0, 'micro', 'hatch']
};

window.GP_DATA.getVehicleFuelProfile = function (car) {
  const et = (car && window.GP_DATA.ENGINE_TYPES[car.engineType]) ? car.engineType : 'petrol_na';
  const eng = window.GP_DATA.ENGINE_TYPES[et];
  const fallbackBase = Number(((eng.normKm[0] + eng.normKm[1]) / 2).toFixed(1));
  if (!car) {
    return { baseCons: fallbackBase, massFactor: 1.0, aeroFactor: 1.0, matchedModel: false };
  }

  const db = window.GP_DATA.MODEL_FUEL_DB || {};
  const b = String(car.brand || '').trim();
  const m = String(car.model || '').trim();
  let entry = db[b + '|' + m] || null;

  // Case-insensitive & partial model fallback if custom typed
  if (!entry && m && m.length >= 2) {
    const ml = m.toLowerCase();
    const bl = b.toLowerCase();
    const keys = Object.keys(db);
    for (let i = 0; i < keys.length; i++) {
      const [kb, km] = keys[i].split('|');
      if (kb.toLowerCase() === bl && (km.toLowerCase() === ml || km.toLowerCase().includes(ml) || ml.includes(km.toLowerCase()))) {
        entry = db[keys[i]];
        break;
      }
    }
  }

  // Parse car's actual engine liters (for non-EV)
  let carL = 2.0;
  const volMatch = String(car.engineVol || '').match(/(\d+(?:\.\d+)?)/);
  if (volMatch) {
    const parsedL = parseFloat(volMatch[1]);
    if (!isNaN(parsedL) && parsedL >= 0.6 && parsedL <= 7.0) carL = parsedL;
  }

  const massMap = window.GP_DATA.MASS_FACTORS;
  const aeroMap = window.GP_DATA.AERO_FACTORS;

  if (!entry) {
    // Intelligent fallback for custom models using engine type + displacement + transmission
    let base = fallbackBase;
    if (!eng.isEv) {
      const refL = et === 'diesel' ? 2.2 : (et === 'hybrid' || et === 'phev' ? 1.8 : 2.0);
      const dispScale = Math.min(1.48, Math.max(0.72, 1 + ((carL - refL) / refL) * 0.42));
      base *= dispScale;
    }
    const tr = String(car.transmission || '');
    if (!eng.isEv) {
      if (tr.includes('მექანიკ') || /manual/i.test(tr)) base *= 0.96;
      else if (tr.includes('DSG') || tr.includes('რობოტ') || /dct|dual/i.test(tr)) base *= 0.97;
      else if (tr.includes('CVT') || tr.includes('ვარიატორ')) base *= 0.98;
    }
    const estMass = !eng.isEv ? Math.min(1.38, Math.max(0.84, 0.78 + carL * 0.11)) : 1.05;
    const minC = eng.isEv ? 12.0 : (et === 'phev' ? 2.8 : (et === 'hybrid' ? 3.8 : 4.6));
    const maxC = eng.isEv ? 30.0 : 22.0;
    return {
      baseCons: Number(Math.min(maxC, Math.max(minC, base)).toFixed(1)),
      massFactor: Number(estMass.toFixed(2)),
      aeroFactor: 1.0,
      matchedModel: false
    };
  }

  const [refBase, refType, refL, massCls, aeroCls] = entry;
  const massFactor = massMap[massCls] || 1.0;
  const aeroFactor = aeroMap[aeroCls] || 1.0;

  let base = refBase;

  if (eng.isEv) {
    if (refType !== 'ev') {
      base = 14.2 * massFactor * Math.sqrt(aeroFactor);
    }
    return {
      baseCons: Number(Math.min(30.0, Math.max(12.5, base)).toFixed(1)),
      massFactor,
      aeroFactor,
      matchedModel: true
    };
  }

  // Convert model's reference consumption if user configured a different engineType on the same model
  const typeRel = { petrol_na: 1.00, petrol_turbo: 0.97, diesel: 0.78, hybrid: 0.65, phev: 0.50, lpg: 1.18 };
  if (refType === 'ev') {
    base = 8.4 * massFactor * (typeRel[et] || 1.0);
  } else if (refType !== et) {
    base = refBase * ((typeRel[et] || 1.0) / (typeRel[refType] || 1.0));
  }

  // Scale for exact user engine displacement vs model reference displacement
  if (refL > 0.5 && volMatch) {
    const ratioDiff = (carL - refL) / refL;
    const dispScale = Math.min(1.42, Math.max(0.76, 1 + ratioDiff * 0.42));
    base *= dispScale;
  }

  // Scale slightly for transmission efficiency
  const tr = String(car.transmission || '');
  if (tr.includes('მექანიკ') || /manual/i.test(tr)) base *= 0.96;
  else if (tr.includes('DSG') || tr.includes('რობოტ') || /dct|dual/i.test(tr)) base *= 0.97;
  else if (tr.includes('CVT') || tr.includes('ვარიატორ')) base *= 0.98;

  const minC = et === 'phev' ? 2.5 : (et === 'hybrid' ? 3.8 : 4.5);
  return {
    baseCons: Number(Math.min(22.0, Math.max(minC, base)).toFixed(1)),
    massFactor,
    aeroFactor,
    matchedModel: true
  };
};

/* -------------------- LAYER 6: 8 ARCHITECTURAL STUDIO BODY TYPES -------------------- */
window.GP_DATA.BODY_TYPES = [
  { id: 'sedan',       ka: 'სედანი',            en: 'Sedan' },
  { id: 'crossover',   ka: 'კროსოვერი',         en: 'Crossover' },
  { id: 'suv',         ka: 'ჯიპი / SUV',        en: 'Full-Size SUV' },
  { id: 'hatchback',   ka: 'ჰეჩბექი',           en: 'Hatchback' },
  { id: 'coupe',       ka: 'კუპე / სპორტული',   en: 'Coupe / Sport' },
  { id: 'ev_fastback', ka: 'ელექტრო ფასტბექი',  en: 'EV Fastback' },
  { id: 'minivan',     ka: 'მინივენი',          en: 'Minivan / MPV' },
  { id: 'pickup',      ka: 'პიკაპი',            en: 'Pickup Truck' }
];

window.GP_DATA.detectBodyType = function (brand, model, engineType) {
  const b = String(brand || '').trim();
  const m = String(model || '').trim();
  const bm = (b + ' ' + m).toLowerCase();

  // 1. Pickups
  if (/\b(l200|gladiator|cybertruck|ram\s*1500|hilux|ranger|f-?150|tacoma|tundra|navara|amarok|silverado|sierra)\b/i.test(bm)) {
    return 'pickup';
  }
  // 2. Minivans & Commercial MPVs
  if (/\b(sienna|vito|sprinter|transit|odyssey|freed|stepwgn|carnival|mpv|delica|zafira|combo|meriva|caravan|scenic|kangoo|partner|500l|doblo|multivan|v-class|alphard|vellfire|sharan|touran)\b/i.test(bm)) {
    return 'minivan';
  }
  // 3. EV Fastbacks & Grand Tourers
  if (/\b(model\s*3|model\s*s|model\s*y|model\s*x|taycan|panamera|lucid|polestar|ioniq\s*6)\b/i.test(bm)) {
    return 'ev_fastback';
  }
  // 4. Coupes, Sports & Convertibles
  if (/\b(911|boxster|cayman|718|carrera|mustang|camaro|challenger|charger|stinger|brz|wrx|mx-?5|miata|brera|\bgt\b|spider|124\s*spider|roadster|convertible|coupe|4\s*series|a5|a7|cla|arteon|\bcc\b|q60|supra|z4|tt|slk|slc|corvette|gtr)\b/i.test(bm) && !/cayenne\s*coupe/i.test(bm)) {
    return 'coupe';
  }
  // 5. Full-Size SUVs & Off-Roaders
  if (/\b(land\s*cruiser|prado|highlander|ml\s*\/?\s*gle|\bgle\b|\bgls\b|g-class|\bx5\b|\bx6\b|\bx7\b|touareg|atlas|explorer|expedition|pilot|santa\s*fe|palisade|sorento|\bgx\b|\blx\b|\bq7\b|\bq8\b|pathfinder|armada|ascent|tribeca|cx-?9|pajero|montero|tahoe|suburban|yukon|escalade|cayenne|grand\s*cherokee|wrangler|commander|wagoneer|range\s*rover|discovery(?!\s*sport)|defender|lr3|lr4|xc90|kodiaq|jimny|durango|qx80|qx60)\b/i.test(bm)) {
    return 'suv';
  }
  // 6. Crossovers & Compact SUVs
  if (/\b(rav4|c-hr|gla|glc|glb|\bx1\b|\bx2\b|\bx3\b|\bx4\b|tiguan|t-roc|t-cross|id\.?4|escape|edge|ecosport|bronco|cr-v|hr-v|tucson|kona|sportage|niro|seltos|\brx\b|\bnx\b|\bux\b|\bq2\b|\bq3\b|\bq5\b|e-tron|rogue|x-trail|juke|qashqai|murano|forester|crosstrek|\bxv\b|outback|cx-?3|cx-?5|cx-?30|cx-?7|outlander|asx|eclipse\s*cross|airtrek|mokka|crossland|antara|equinox|trax|captiva|tonale|stelvio|macan|compass|cherokee|renegade|patriot|liberty|evoque|discovery\s*sport|velar|freelander|xc60|xc40|karoq|yeti|kamiq|enyaq|sx4|vitara|hustler|countryman|paceman|journey|nitro|fx35|qx70|qx50|ex35|qx30|captur|duster|kadjar|koleos|3008|2008|5008|500x)\b/i.test(bm)) {
    return 'crossover';
  }
  // 7. Hatchbacks & Compact City Cars / Wagons
  if (/\b(prius|aqua|yaris|a-class|b-class|1\s*series|\bi3\b|golf|polo|beetle|focus|fiesta|fit|jazz|insight|accent|ioniq|veloster|i30|i20|soul|rio|ct\s*200h|\ba3\b|\ba1\b|tiida|note|leaf|march|micra|impreza|levorg|mazda\s*3|demio|mazda\s*2|colt|mirage|astra|corsa|spark|aveo|volt|giulietta|mito|147|v60|v40|c30|fabia|scala|swift|ignis|alto|baleno|wagon\s*r|cooper|clubman|jcw|caliber|megane|clio|zoe|308|208|206|207|500e?|punto|panda|bravo)\b/i.test(bm)) {
    return 'hatchback';
  }
  // 8. Sedans (default classic 3-box: Jetta, Passat, Camry, Corolla, C/E/S, 3/5/7, A4/A6/A8, Civic, Accord, Elantra, Sonata, Giulia, Fusion, etc.)
  if (engineType === 'ev' && /tesla/i.test(b)) return 'ev_fastback';
  return 'sedan';
};
