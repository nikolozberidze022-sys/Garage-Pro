/* ==========================================================================
   Garage PRO — Universal Vehicle-Adapted Dashboard Icons & OBD-II Database
   (Stage 1A foundation with vehicle-type filtering; ready for Stage 1B 120+ expansion)
   ========================================================================== */

window.GP_DATA = window.GP_DATA || {};

window.GP_DATA.WARN_ICONS = {
  cel: {
    short: 'Check Engine',
    title: 'Check Engine (ძრავის ჩეკი — ყვითელი)',
    urgency: 'warn',
    urgencyText: 'შეამოწმე OBD-ით',
    scope: 'ice',
    desc: 'ძრავის მართვის ბლოკმა (ECU) დააფიქსირა გამონაბოლქვის, სენსორის ან საწვავის სისტემის შეცდომა. თუ არ ციმციმებს და ძრავი თანაბრად მუშაობს, სერვისამდე მისვლა შეიძლება.',
    svg: `<svg viewBox="0 0 48 36" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M16 7H29M22.5 7V11M11 14H15L18 11H31L34 14H38V17H42V25H38V28H33L29 31H17L14 27H11V14ZM6 15V26M6 20.5H11" stroke="#f59e0b" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`
  },
  cel_flash: {
    short: 'ციმციმა ჩეკი',
    title: 'ციმციმა Check Engine (კრიტიკული Misfire!)',
    urgency: 'red',
    urgencyText: 'დაუყოვნებლივ გააჩერე!',
    scope: 'ice',
    desc: 'ცილინდრში აალება მძიმედ ვარდება (P0300–P0308) და დაუწვავი საწვავი კატალიზატორს აზიანებს. სიარული არ შეიძლება — შეამოწმე სვეჩი ან ბაბინა!',
    svg: `<svg class="blink-icon" viewBox="0 0 48 36" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M16 7H29M22.5 7V11M11 14H15L18 11H31L34 14H38V17H42V25H38V28H33L29 31H17L14 27H11V14ZM6 15V26M6 20.5H11" stroke="#ef4444" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"/><path d="M24 15L21 21H25L22.5 27" stroke="#facc15" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`
  },
  oil: {
    short: 'ზეთის წნევა',
    title: 'ძრავის ზეთის წნევა / დაბალი დონე',
    urgency: 'red',
    urgencyText: 'წითელზე — გამორთე ძრავი!',
    scope: 'ice',
    desc: 'წითელი ჩაიდანი = ზეთის წნევა დავარდა, წამითაც არ იარო! ყვითელი ჩაიდანი = ზეთის დონეა დაბალი, შეამოწმე შუპი და ჩაამატე სწორი დაშვების ზეთი.',
    svg: `<svg viewBox="0 0 48 36" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M8 18L13 15V24L8 21V18ZM13 17H28L34 13L40 16L32 25H13V17ZM19 17V13M16 13H22" stroke="#ef4444" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/><path d="M40.5 21C40.5 21 43 24.2 43 26C43 27.4 41.9 28.5 40.5 28.5C39.1 28.5 38 27.4 38 26C38 24.2 40.5 21 40.5 21Z" fill="#ef4444"/></svg>`
  },
  coolant: {
    short: 'ანტიფრიზი',
    title: 'გაგრილების სისტემა / გადახურება',
    urgency: 'red',
    urgencyText: 'წითელზე — გააჩერე!',
    scope: 'ice',
    desc: 'თუ წითლად აინთო ან ციმციმებს: ძრავი ხურდება ან ანტიფრიზი აკლია. ცხელ ძრავზე ბაჩოკი არ გახსნა! დაელოდე გაგრილებას.',
    svg: `<svg viewBox="0 0 48 36" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M24 5V22M24 10H29M24 14H29M24 18H29" stroke="#ef4444" stroke-width="2.5" stroke-linecap="round"/><circle cx="24" cy="24" r="3.6" fill="#ef4444"/><path d="M8 29C11 26.5 14 31.5 17 29C20 26.5 23 31.5 26 29C29 26.5 32 31.5 35 29C37 27.5 39 28.5 40 29" stroke="#ef4444" stroke-width="2.3" stroke-linecap="round"/></svg>`
  },
  epc: {
    short: 'EPC (VAG)',
    title: 'EPC — ელექტრონული გაზის/ძრავის კონტროლი (VW/Audi/Skoda)',
    urgency: 'warn',
    urgencyText: 'შეამოწმე — ძალა დაიკლებს',
    scope: 'vag',
    desc: 'VAG ჯგუფის სპეციფიკური ლოგოა. ანთებს ტურბოს წნევის ვარდნაზე (P0299), დროსელზე, ბაბინაზე, სამუხრუჭე პედლის სენსორზე ან საწვავის წნევაზე.',
    svg: `<svg viewBox="0 0 56 32" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="2" y="3" width="52" height="26" rx="6" stroke="#f59e0b" stroke-width="2.3"/><text x="28" y="21.5" text-anchor="middle" fill="#f59e0b" font-family="Arial, sans-serif" font-weight="900" font-size="16" letter-spacing="1">EPC</text></svg>`
  },
  glow: {
    short: 'სპირალი',
    title: 'Glow Plug — დიზელის სანთლები / ძრავის ხარვეზი',
    urgency: 'warn',
    urgencyText: 'დიზელის სისტემა',
    scope: 'diesel',
    desc: 'დაქოქვამდე მოკლე ანთება ნორმაა (გახურება). თუ მოძრაობისას აინთო ან ციმციმებს — საწვავის სისტემის, EGR-ის ან სანთლების შეცდომაა.',
    svg: `<svg viewBox="0 0 48 36" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M8 22H15C18 22 19 14 16 14C13 14 14 22 20 22C24 22 26 14 23 14C20 14 21 22 27 22C31 22 33 14 30 14C27 14 28 22 34 22H40" stroke="#f59e0b" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`
  },
  dpf: {
    short: 'DPF ფილტრი',
    title: 'DPF — დიზელის საჟევოი ფილტრი გადავსებულია',
    urgency: 'warn',
    urgencyText: 'საჭიროა რეგენერაცია',
    scope: 'diesel',
    desc: 'ქალაქში მოკლე მანძილებზე სიარულისას ფილტრი ივსება. გადი ტრასაზე 20–25 წუთი სტაბილური სიჩქარით (~2,200+ ბრ/წთ) რეგენერაციისთვის.',
    svg: `<svg viewBox="0 0 48 36" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="11" y="10" width="24" height="16" rx="4" stroke="#f59e0b" stroke-width="2.4"/><path d="M5 18H11M35 18H43" stroke="#f59e0b" stroke-width="2.4" stroke-linecap="round"/><circle cx="18" cy="16" r="1.5" fill="#f59e0b"/><circle cx="23" cy="20" r="1.5" fill="#f59e0b"/><circle cx="28" cy="16" r="1.5" fill="#f59e0b"/><circle cx="28" cy="21" r="1.5" fill="#f59e0b"/></svg>`
  },
  hybrid_warn: {
    short: 'Hybrid Sys',
    title: 'ჰიბრიდული სისტემის გაფრთხილება',
    urgency: 'warn',
    urgencyText: 'შეამოწმე ბატარეა / ინვერტორი',
    scope: 'hybrid',
    desc: 'ჰიბრიდული ბატარეის, ინვერტორის ან 12V დამხმარე აკუმულატორის გაფრთხილება. ხშირად გადახურებული ბატარეის ფილტრი ან სუსტი 12V აკუ იწვევს.',
    svg: `<svg viewBox="0 0 48 36" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M24 5L42 30H6L24 5Z" stroke="#f59e0b" stroke-width="2.4" stroke-linejoin="round"/><path d="M25 14L20.5 21H24.5L22.5 26.5L28 19H24L25 14Z" fill="#f59e0b"/></svg>`
  },
  ev_turtle: {
    short: 'Turtle Mode',
    title: 'EV სიმძლავრის შეზღუდვა (Turtle Mode)',
    urgency: 'warn',
    urgencyText: 'შეზღუდული სიჩქარე',
    scope: 'ev',
    desc: 'ბატარეა ძალიან დაცლილია, გადახურებულია ან ძალიან ცივია. ელექტრომობილი ზღუდავს აჩქარებას ბატარეის დასაცავად — მიდი უახლოეს დამტენთან.',
    svg: `<svg viewBox="0 0 48 36" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 23C12 15 17 11 24 11C31 11 36 15 36 23H12Z" stroke="#f59e0b" stroke-width="2.4"/><path d="M36 20H41C42.5 20 43 21.5 42 23H36M14 23V27M32 23V27" stroke="#f59e0b" stroke-width="2.4" stroke-linecap="round"/></svg>`
  },
  ev_batt: {
    short: 'HV ბატარეა',
    title: 'მაღალი ძაბვის (HV) ბატარეის გაფრთხილება',
    urgency: 'red',
    urgencyText: 'სერვისის შემოწმება',
    scope: 'ev',
    desc: 'მაღალი ძაბვის ბატარეის ან გაგრილების კონტურის ხარვეზი. თავი შეიკავე სწრაფი DC დატენვისგან და შეამოწმებინე EV დიაგნოსტიკაზე.',
    svg: `<svg viewBox="0 0 48 36" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="7" y="10" width="32" height="18" rx="3" stroke="#ef4444" stroke-width="2.4"/><path d="M39 15H42V23H39" stroke="#ef4444" stroke-width="2.4"/><path d="M24 13L19.5 19.5H23.5L21.5 25L27 18.5H23L24 13Z" fill="#ef4444"/></svg>`
  },
  gascap: {
    short: 'ბაკი / EVAP',
    title: 'ბაკის თავსახური / EVAP გაჟონვა',
    urgency: 'ok',
    urgencyText: 'გადაუჭირე ბაკის ხუფი',
    scope: 'ice',
    desc: 'ხშირად ანთებს ბაკის თავსახურის ცუდად დახურვის ან EVAP კლაპნის გაჟონვისას (P0442/P0455). გადაუჭირე ხუფი დაწკაპუნებამდე.',
    svg: `<svg viewBox="0 0 48 36" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M10 28V10C10 8.3 11.3 7 13 7H25C26.7 7 28 8.3 28 10V28M7 28H31" stroke="#f59e0b" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><rect x="14" y="11" width="10" height="7" rx="1.5" stroke="#f59e0b" stroke-width="2"/><path d="M28 13H32C34 13 35 14.5 35 16.5V23C35 25 36.5 26 38 26C39.5 26 40.5 24.5 40.5 23V14L36.5 9.5" stroke="#f59e0b" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="38" cy="7" r="2.2" fill="#ef4444"/></svg>`
  },
  battery: {
    short: '12V აკუ',
    title: '12V აკუმულატორი / გენერატორი (დინამო)',
    urgency: 'red',
    urgencyText: 'არ იტენება!',
    scope: 'all',
    desc: 'მოძრაობისას თუ აინთო, 12V აკუმულატორი აღარ იტენება (დინამო, რემენი ან DC-DC გარდამქმნელი). გამორთე ზედმეტი მომხმარებლები და მიდი ელექტრიკოსთან.',
    svg: `<svg viewBox="0 0 48 36" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="7" y="11" width="34" height="20" rx="2.5" stroke="#ef4444" stroke-width="2.5"/><path d="M13 11V7H18V11M30 11V7H35V11" stroke="#ef4444" stroke-width="2.4" stroke-linejoin="round"/><path d="M12.5 21H18.5M30 21H36M33 18V24" stroke="#ef4444" stroke-width="2.4" stroke-linecap="round"/></svg>`
  },
  tpms: {
    short: 'საბურავი',
    title: 'TPMS — საბურავის წნევა დაეცა',
    urgency: 'ok',
    urgencyText: 'შეამოწმე წნევა',
    scope: 'all',
    desc: 'ერთ-ერთ საბურავში წნევა დავარდა ან სენსორი დაზიანდა. დაბერე მძღოლის კარზე მითითებულ ნორმაზე (ჩვეულებრივ 2.2–2.5 bar) და გაანულე TPMS.',
    svg: `<svg viewBox="0 0 48 36" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M13 10C9.5 14 9.5 22 14 27H34C38.5 22 38.5 14 35 10" stroke="#f59e0b" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M17 27V30M21.5 27V30M26.5 27V30M31 27V30" stroke="#f59e0b" stroke-width="2.4" stroke-linecap="round"/><path d="M24 11V19" stroke="#f59e0b" stroke-width="2.8" stroke-linecap="round"/><circle cx="24" cy="23" r="1.7" fill="#f59e0b"/></svg>`
  },
  abs: {
    short: 'ABS',
    title: 'ABS — მუხრუჭების ბლოკირების საწინააღმდეგო სისტემა',
    urgency: 'warn',
    urgencyText: 'მუხრუჭი მუშაობს, ABS — არა',
    scope: 'all',
    desc: 'ჩვეულებრივი მუხრუჭები მუშაობს, მაგრამ სველ/მოყინულ გზაზე ბორბლები შეიძლება დაიბლოკოს. ხშირად მიზეზი ბორბლის ABS სენსორია.',
    svg: `<svg viewBox="0 0 48 36" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="24" cy="18" r="11" stroke="#f59e0b" stroke-width="2.2"/><path d="M9 10C6.5 14 6.5 22 9 26M39 10C41.5 14 41.5 22 39 26" stroke="#f59e0b" stroke-width="2.3" stroke-linecap="round"/><text x="24" y="21.5" text-anchor="middle" fill="#f59e0b" font-family="Arial, sans-serif" font-weight="900" font-size="9.5">ABS</text></svg>`
  },
  brake: {
    short: 'მუხრუჭი',
    title: 'სამუხრუჭე სისტემა / სითხის დონე',
    urgency: 'red',
    urgencyText: 'შეამოწმე დაუყოვნებლივ!',
    scope: 'all',
    desc: 'თუ ხელის მუხრუჭი დაწეულია და მაინც წითლად ანთია — სამუხრუჭე სითხე აკლია ან სისტემაში გაჟონვაა. ძალიან ფრთხილად იარე ან გააჩერე.',
    svg: `<svg viewBox="0 0 48 36" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="24" cy="18" r="10.5" stroke="#ef4444" stroke-width="2.4"/><path d="M9 10C6.5 14 6.5 22 9 26M39 10C41.5 14 41.5 22 39 26" stroke="#ef4444" stroke-width="2.4" stroke-linecap="round"/><path d="M24 12V19.5" stroke="#ef4444" stroke-width="2.8" stroke-linecap="round"/><circle cx="24" cy="23.5" r="1.6" fill="#ef4444"/></svg>`
  },
  airbag: {
    short: 'Airbag',
    title: 'Airbag / SRS — უსაფრთხოების ბალიშები',
    urgency: 'warn',
    urgencyText: 'შეამოწმე დიაგნოსტიკაზე',
    scope: 'all',
    desc: 'ავარიის შემთხვევაში ბალიშები შეიძლება არ გაიხსნას. ხშირად მიზეზი სავარძლის ქვეშ მოშვებული შტეკერი ან საჭის შლეიფია.',
    svg: `<svg viewBox="0 0 48 36" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="29" cy="11" r="3" stroke="#ef4444" stroke-width="2.2"/><path d="M28 15L23 23H33M23 23L19 29" stroke="#ef4444" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="17" cy="16" r="5" stroke="#ef4444" stroke-width="2.2"/></svg>`
  }
};

window.GP_DATA.getDashIconsForVehicle = function (car) {
  if (!car) return Object.keys(window.GP_DATA.WARN_ICONS);
  const bp = window.GP_DATA.BRAND_PROFILES[car.brand] || {};
  const isVag = bp.group === 'vag';
  const isEv = car.engineType === 'ev';
  const isDiesel = car.engineType === 'diesel';
  const isHybrid = car.engineType === 'hybrid' || car.engineType === 'phev';

  return Object.keys(window.GP_DATA.WARN_ICONS).filter((key) => {
    const sc = window.GP_DATA.WARN_ICONS[key].scope;
    if (sc === 'all') return true;
    if (sc === 'ice') return !isEv;
    if (sc === 'vag') return isVag && !isEv;
    if (sc === 'diesel') return isDiesel;
    if (sc === 'hybrid') return isHybrid;
    if (sc === 'ev') return isEv;
    return true;
  });
};

/* Core Universal OBD-II Database (30 universal + brand-relevant codes in 1A, expandable to 120+ in 1B) */
window.GP_DATA.OBD_DB = [
  { code: 'P0300', cat: 'აალება', title: 'შემთხვევითი აალების გამოტოვება (Random Misfire)', urgency: 'red', urgencyText: 'თუ ციმციმებს — გააჩერე!', icons: ['cel_flash'], lightsText: 'ანთებს <strong>ციმციმა Check Engine</strong>, ძრავი თრთის', causes: ['გაცვეთილი სვეჩები ან ბაბინები', 'ჰაერის შეწოვა (ვაკუუმის გაჟონვა)', 'დაბალი ხარისხის საწვავი ან სუსტი საწვავის წნევა'], diy: 'შეამოწმე ხომ არ გაქვს კონკრეტული ცილინდრის კოდიც (P0301–P0306) და ნახე სვეჩების მდგომარეობა.' },
  { code: 'P0301 – P0306', cat: 'აალება', title: 'აალების გამოტოვება კონკრეტულ ცილინდრში (1–6)', urgency: 'red', urgencyText: 'მალე შეამოწმე', icons: ['cel_flash'], lightsText: 'ანთებს <strong>Check Engine</strong> (ზოგჯერ ციმციმით)', causes: ['დაზიანებული ბაბინა (Ignition Coil)', 'გაცვეთილი სვეჩი', 'დაბინძურებული ინჟექტორი'], diy: 'გადაუცვალე პრობლემური ცილინდრის ბაბინა მეზობელ ცილინდრთან — თუ კოდიც გადავიდა, ზუსტად ბაბინაა.' },
  { code: 'P0420', cat: 'კატალიზატორი', title: 'კატალიზატორის დაბალი ეფექტურობა (Bank 1)', urgency: 'ok', urgencyText: 'მგზავრობა შეიძლება', icons: ['cel'], lightsText: 'ანთებს <strong>Check Engine</strong> (სვლა არ იცვლება)', causes: ['უკანა O2 სენსორის (Lambda) დაზიანება', 'გამოსაბოლქვის გაჟონვა კატალიზატორამდე', 'კატალიზატორის რესურსის ამოწურვა ან ცუდი ბენზინი'], diy: 'შეამოწმე გლუშიტელის შეერთებები და სცადე ხარისხიანი 95/98 საწვავი.' },
  { code: 'P0442 / P0456', cat: 'EVAP', title: 'EVAP — საწვავის ბაკის მცირე გაჟონვა', urgency: 'ok', urgencyText: 'მგზავრობა შეიძლება', icons: ['cel', 'gascap'], lightsText: 'ანთებს <strong>Check Engine</strong> და ზოგჯერ ბაკის ლოგო', causes: ['ბაკის თავსახური ცუდადაა დახურული ან რეზინა გაცვეთილია', 'EVAP Purge Valve კლაპანი აპარებს', 'ბაკის ვენტილაციის მილზე მიკრობზარი'], diy: 'გადაუჭირე ბაკის ხუფი დაწკაპუნებამდე და შეამოწმე მისი რეზინა.' },
  { code: 'P0455', cat: 'EVAP', title: 'EVAP — დიდი გაჟონვა (Large Leak)', urgency: 'warn', urgencyText: 'მალე შეამოწმე', icons: ['cel', 'gascap'], lightsText: 'ანთებს <strong>Check Engine + ბაკის ლოგო</strong>', causes: ['ბაკის ხუფი ღიაა ან არ იჭერს წნევას', 'EVAP კლაპანი (N80 / Purge Valve) ღია გაჭედა', 'EVAP შლანგი ამოვარდნილია'], diy: 'თუ ჩასხმის მერე დაქოქვა ჭირს, დიდი ალბათობით EVAP Purge კლაპანია.' },
  { code: 'P0441 / P0496', cat: 'EVAP', title: 'EVAP — არასწორი ვენტილაციის ნაკადი', urgency: 'warn', urgencyText: 'მალე შეამოწმე', icons: ['cel'], lightsText: 'ანთებს <strong>Check Engine</strong>', causes: ['გაჭედილი EVAP Purge კლაპანი', 'დაზიანებული ნახშირის აბსორბერი', 'ბაკის წნევის სენსორი'], diy: 'ბევრ მანქანაზე (VW, Ford, Hyundai) Purge კლაპანი ძრავის ზემოთ იაფად და მარტივად იცვლება.' },
  { code: 'P1450', cat: 'EVAP', title: 'ბაკში ვაკუუმის არასწორი განმუხტვა (ხშირია Ford-ზე)', urgency: 'warn', urgencyText: 'მალე შეამოწმე', icons: ['cel', 'gascap'], lightsText: 'ანთებს <strong>Check Engine</strong> (ხშირად ჩასხმის მერე)', causes: ['EVAP Purge Valve გაჭედა ღია მდგომარეობაში (Ford Fusion/Focus/Escape)', 'გაჭედილი სავენტილაციო მილი', 'EasyFuel უხუფო ყელის დაბინძურება'], diy: 'ჩასხმისას პისტოლეტის პირველი გათიშვის მერე ბაკს ძალით ნუ გადაავსებ!' },
  { code: 'P0171 / P2187', cat: 'ნაზავი', title: 'ღარიბი ნაზავი — ზედმეტი ჰაერი (System Too Lean)', urgency: 'warn', urgencyText: 'მალე შეამოწმე', icons: ['cel'], lightsText: 'ანთებს <strong>Check Engine</strong>', causes: ['ვაკუუმის / ჰაერის გაჟონვა შემშვებ მილში ან PCV-ში', 'დაბინძურებული MAF / MAP სენსორი', 'დაბალი საწვავის წნევა'], diy: 'შეამოწმე ჰაერის ფილტრის შემდგომი რეზინის შლანგები ბზარებზე და ზეთის თავსახურის სიმჭიდროვე.' },
  { code: 'P0172', cat: 'ნაზავი', title: 'მდიდარი ნაზავი — ზედმეტი საწვავი (System Too Rich)', urgency: 'warn', urgencyText: 'მალე შეამოწმე', icons: ['cel'], lightsText: 'ანთებს <strong>Check Engine</strong>, იმატებს წვა', causes: ['წვეთოვანი ინჟექტორი ან მაღალი წნევის ტუმბო (HPFP)', 'O2 სენსორის არასწორი ჩვენება', 'ძალიან დაბინძურებული ჰაერის ფილტრი'], diy: 'შეამოწმე ზეთის შუპი — ბენზინის სუნი ხომ არ აქვს, და ნახე ჰაერის ფილტრი.' },
  { code: 'P0299', cat: 'ტურბო', title: 'ტურბოს დაბალი წნევა (Turbo Underboost)', urgency: 'warn', urgencyText: 'ძალა დაკლებულია', icons: ['cel', 'epc'], lightsText: 'ანთებს <strong>Check Engine</strong> (VAG-ზე <strong>EPC</strong>-ც)', causes: ['ტურბოს ან ინტერქულერის მილის გაჟონვა / მოშვებული ხამუთი', 'Diverter / Bypass კლაპნის დაზიანება', 'ტურბოს აქტუატორის (Wastegate) გაჭედვა'], diy: 'დაათვალიერე ინტერქულერის მილები ზეთის კვალზე და მოუსმინე სტვენას გაზის მიცემისას.' },
  { code: 'P0087', cat: 'საწვავი', title: 'საწვავის რეილის დაბალი წნევა', urgency: 'red', urgencyText: 'სასწრაფოდ შეამოწმე', icons: ['cel', 'epc'], lightsText: 'ანთებს <strong>Check Engine</strong>, ძალის მკვეთრი ვარდნა', causes: ['გაჭედილი საწვავის ფილტრი ან ბაკის ტუმბო', 'მაღალი წნევის ტუმბო (HPFP)', 'წნევის სენსორის ხარვეზი'], diy: 'გაზზე არ აწვალო — მიდი დიაგნოსტიკაზე საწვავის წნევის გასაზომად.' },
  { code: 'P0128', cat: 'გაგრილება', title: 'თერმოსტატი — ძრავი ვერ აღწევს სამუშაო ტემპერატურას', urgency: 'ok', urgencyText: 'წვა მოიმატებს', icons: ['cel', 'coolant'], lightsText: 'ანთებს <strong>Check Engine</strong> (ტრასაზე წყალი ცივდება)', causes: ['თერმოსტატი ღია მდგომარეობაშია გაჭედილი', 'ანტიფრიზის ტემპერატურის სენსორი (ECT)', 'ანტიფრიზის დაბალი დონე'], diy: 'ცივ ძრავზე შეამოწმე ანტიფრიზის დონე ბაჩოკში.' },
  { code: 'P0101', cat: 'ჰაერი', title: 'MAF სენსორი (ჰაერის ნაკადის მზომველი)', urgency: 'warn', urgencyText: 'შეამოწმე ფილტრი/სენსორი', icons: ['cel'], lightsText: 'ანთებს <strong>Check Engine</strong>, არასტაბილური გაწევა', causes: ['დაბინძურებული MAF სენსორი', 'ჰაერის შეწოვა ფილტრის შემდეგ', 'გაჭედილი ჰაერის ფილტრი'], diy: 'შეამოწმე ჰაერის ფილტრი და სენსორის შტეკერი; საჭიროებისას იწმინდება სპეციალური MAF სპრეით.' },
  { code: 'P0130 – P0167', cat: 'სენსორები', title: 'ჟანგბადის სენსორი (O2 / Lambda) ან მისი გამათბობელი', urgency: 'ok', urgencyText: 'წვა შეიძლება გაიზარდოს', icons: ['cel'], lightsText: 'ანთებს <strong>Check Engine</strong>', causes: ['დაზიანებული Lambda სენსორი', 'გაწყვეტილი სადენი ან შტეკერი', 'დამწვარი დამცველი'], diy: 'OBD სკანერით შეამოწმე ზუსტად რომელი Bank / Sensor წერია შეცვლამდე.' },
  { code: 'P0401', cat: 'EGR', title: 'EGR — გამონაბოლქვის რეცირკულაციის სუსტი ნაკადი', urgency: 'warn', urgencyText: 'გაწმენდა სჭირდება', icons: ['cel'], lightsText: 'ანთებს <strong>Check Engine</strong> (ხშირია დიზელზე და Prius-ზე)', causes: ['ჭვარტლით გაჭედილი EGR კლაპანი ან ქულერი', 'EGR სენსორის ხარვეზი'], diy: 'ბევრ შემთხვევაში ძვირი შეცვლის ნაცვლად EGR კლაპნისა და არხების გაწმენდა შველის.' },
  { code: 'P0507 / P2279', cat: 'ჰაერი', title: 'მაღალი ხალასტოი აბაროტი / ჰაერის შეწოვა', urgency: 'warn', urgencyText: 'მალე შეამოწმე', icons: ['cel'], lightsText: 'ანთებს <strong>Check Engine</strong>, აბაროტი თამაშობს', causes: ['შემშვებ სისტემაში ჰაერის გაჟონვა', 'დაბინძურებული დროსელი', 'PCV კლაპნის მემბრანა'], diy: 'მოუსმინე შიშინს დაქოქილ ძრავზე და შეამოწმე ზეთის თავსახური და შუპი.' },
  { code: 'P0011 – P0016', cat: 'ძრავი', title: 'გაზგანაწილების ფაზების / VANOS / VVT შეცდომა', urgency: 'red', urgencyText: 'სასწრაფოდ შეამოწმე', icons: ['cel', 'oil'], lightsText: 'ანთებს <strong>Check Engine</strong>, ძალის კლება', causes: ['დაბალი ან ძალიან ძველი ძრავის ზეთი', 'გაჭედილი VVT/VANOS სოლენოიდი', 'გაჭიმული ძრავის ცეპი'], diy: 'პირველ რიგში შეამოწმე ზეთის დონე და ბოლო შეცვლის თარიღი!' },
  { code: 'P0700 / P0730', cat: 'კოლოფი', title: 'გადაცემათა კოლოფის მართვის შეცდომა', urgency: 'red', urgencyText: 'ფრთხილად სერვისამდე', icons: ['cel'], lightsText: 'ანთებს <strong>Check Engine</strong>, დარტყმები გადართვისას', causes: ['კოლოფის ზეთის დაბალი დონე ან დაბინძურება', 'სოლენოიდის ან TCM მოდულის შეცდომა'], diy: 'ნუ გადატვირთავ კოლოფს — წაიკითხე კოლოფის კონკრეტული კოდი სკანერით.' },
  { code: 'P2002 / P2463', cat: 'დიზელი', title: 'DPF — დიზელის საჟევოი ფილტრის ეფექტურობა / გადავსება', urgency: 'warn', urgencyText: 'რეგენერაცია საჭიროა', icons: ['cel', 'dpf'], lightsText: 'ანთებს <strong>DPF + Check Engine</strong>', causes: ['ქალაქში მოკლე მგზავრობებით ფილტრის გაჭედვა', 'დიფერენციალური წნევის სენსორი'], diy: 'სანამ წითელში არ გადასულა, ტრასაზე 20 წუთიანი სვლა ხშირად ასუფთავებს ფილტრს.' },
  { code: 'P0A80', cat: 'ჰიბრიდი', title: 'ჰიბრიდის მაღალი ძაბვის ბატარეის ბლოკის სისუსტე', urgency: 'warn', urgencyText: 'შეამოწმე სექციები', icons: ['hybrid_warn', 'cel'], lightsText: 'ანთებს <strong>Check Hybrid System</strong> (Prius/Camry/Lexus)', causes: ['რამდენიმე სექციის (ბანკის) დასუსტება', 'გადახურებული ბატარეა გაჭედილი ფილტრის გამო', 'ჟანგიანი სპილენძის კონტაქტები'], diy: 'შეამოწმე ბატარეის ვენტილატორი და OBD-ით ნახე თითოეული ბლოკის ძაბვა — ხშირად 1–2 სექციის შეცვლა საკმარისია.' },
  { code: 'U0100 / U0101', cat: 'ელექტრონიკა', title: 'CAN-Bus კავშირის დაკარგვა ბლოკთან', urgency: 'warn', urgencyText: 'შეამოწმე 12V აკუ!', icons: ['battery', 'cel'], lightsText: 'შეიძლება ერთდროულად აინთოს რამდენიმე ნათურა', causes: ['სუსტი 12V აკუმულატორი (ძალიან ხშირია Alfa Romeo / BMW / Mercedes-ზე!)', 'ცუდი მასა (Ground) ან ნესტიანი შტეკერი'], diy: 'პირველ რიგში შეამოწმე 12V აკუმულატორის ძაბვა ქვემოთ კალკულატორით.' },
  { code: 'C0035 – C0050', cat: 'ABS/ESP', title: 'ბორბლის სიჩქარის (ABS) სენსორის ხარვეზი', urgency: 'warn', urgencyText: 'ABS / ESP გათიშულია', icons: ['abs'], lightsText: 'ანთებს <strong>ABS</strong> (და ხშირად ESP/მოცურება)', causes: ['დაზიანებული ან დაბინძურებული ABS სენსორი', 'გაწყვეტილი სადენი საბურავთან', 'დაზიანებული მაგნიტური რგოლი სტუპიცაზე'], diy: 'სენსორის გაწმენდა ან შეცვლა სწრაფი და შედარებით იაფია.' }
];
