/* ==========================================================================
   Garage PRO — Complete Bilingual Engine (Georgian KA / English EN)
   Instant 1-tap switching • Lossless KA restore • Zero layout shift • Offline
   ========================================================================== */

window.GP_I18N = (function () {
  const KA_RE = /[\u10A0-\u10FF]/;
  let currentLang = 'ka';
  let observer = null;
  let isApplying = false;

  const origTextMap = new WeakMap();
  const origAttrMap = new WeakMap();

  /* ==================== EXACT PHRASE DICTIONARY (KA -> EN) ==================== */
  const EXACT = {
    // App Identity & Navigation (v1 Studio Formal KA -> EN)
    'Garage PRO — ავტომობილის მართვის პანელი': 'Garage PRO — Vehicle Studio Console',
    'Garage PRO — ჭკვიანი ავტო-გარაჟი': 'Garage PRO — Vehicle Studio Console',
    'ავტომობილის მთავარი პანელი': 'Vehicle Main Console',
    'ავტომობილების მართვა': 'Manage Vehicles',
    'ავტომობილი': 'Vehicle',
    'საწვავი': 'Fuel',
    'მგზავრობა': 'Trips',
    'ხელსაწყო': 'Tools',
    'ხელსაწყოები': 'Tools',
    'რადარი': 'Radar',
    'ფასები': 'Prices',
    'ჩასხმები': 'Refuels',
    'სწრაფი ინსტრუმენტები': 'Quick Tools',
    'მთავარი ნავიგაცია': 'Main Navigation',
    'ფოტო / კუზაო': 'Photo / Body',
    'თვის ხარჯი': 'Monthly Spend',
    'საშუალო წვა': 'Avg Consumption',
    'ავტომობილის მდგომარეობა': 'Vehicle Condition',
    'EV მდგომარეობა': 'EV Condition',
    'სერვის-რუკა ›': 'Service Map ›',
    'რადარის ხმა': 'Radar Audio',
    'აქტიური': 'Active',
    'გამორთული': 'Muted',
    'ზეთი': 'Oil',
    'ძრავი': 'Drive',
    'სავალი': 'Chassis',
    'მუხრუჭი': 'Brakes',
    'ვადები': 'Deadlines',
    'რადარის ჩართვა': 'Start Radar',
    'რადარის გაჩერება': 'Stop Radar',
    'დემო': 'Demo',
    'დემოს გაჩერება': 'Stop Demo',
    'კამერა 60': 'Camera 60',
    'სექციური 110': 'Section 110',
    'რადარი ›': 'Radar ›',
    'ავტომობილის დამატება': 'Add Vehicle',
    'ავტოგასამართი სადგური': 'Fuel Station',
    'გადახდილი თანხა (₾)': 'Amount Paid (GEL)',
    'ლიტრაჟი (ლ) • ავტო': 'Liters (L) • Auto',
    'ავტო-გამოთვლა': 'Auto-calculated',
    'სრული ავზი (რეალური საწვავის ხარჯის გამოსათვლელად)': 'Full tank (for real consumption tracking)',
    'სრული ავზი': 'Full Tank',
    'ჩასხმის შენახვა': 'Save Refuel',
    'საწვავის ჩასხმის აღრიცხვა': 'Log Refuel',
    'საწვავის ხარჯის ტრენდი': 'Fuel Consumption Trend',
    'ბოლო 5 თვის ხარჯები (საწვავი და სერვისი)': 'Last 5 Months Expenses (Fuel & Service)',
    'მგზავრობების ისტორია': 'Trip History',
    'ავტო-ჩართვა': 'Auto-Start',
    'ტექინსპექტირება': 'Tech Inspection',
    'საწვავის ფილტრი / ავზის ბადე': 'Fuel Filter / Tank Strainer',
    'ხელმისაწვდომია ახალი ვერსია': 'New Version Available',
    'განაახლეთ აპლიკაცია — თქვენი მონაცემები უცვლელად შეინახება': 'Update the app — your data remains safely preserved',
    'დააყენეთ Garage PRO ეკრანზე': 'Install Garage PRO on Home Screen',
    'მუშაობს 100% ოფლაინ რეჟიმში': 'Works 100% offline',
    'ჭკვიანი ავტო-გარაჟი': 'Smart Auto Garage',
    'გარაჟი': 'Garage',
    'წვა': 'Fuel',
    'პარამეტრები': 'Settings',
    'მანქანების გადართვა': 'Switch vehicles',
    'დიზაინი და შრიფტის ზომა': 'Appearance & Font Size',
    'დიზაინი და შრიფტი': 'Appearance & Font',
    'ახალი მანქანის დამატება': 'Add new vehicle',
    'მანქანის დამატება': 'Add Vehicle',
    'მანქანის წაშლა': 'Delete Vehicle',
    'მოგესალმები Garage PRO-ში': 'Welcome to Garage PRO',
    'დაამატე პირველი მანქანა': 'Add Your First Vehicle',
    'გარაჟი ცარიელია — დაამატე პირველი მანქანა': 'Garage is empty — add your first vehicle',
    'დაამატე შენი ავტომობილი — აპი ავტომატურად მოერგება შენს მარკას, ძრავის ტიპს, სერვისებს, ინსპექტირებას, საწვავის ფასებსა და OBD დიაგნოსტიკას.': 'Add your vehicle — the app automatically adapts to your brand, engine type, service intervals, inspection, fuel prices, and OBD diagnostics.',

    // Update & Install Banners
    'დაემატა ახალი ვერსია': 'New Version Available',
    'განაახლე აპლიკაცია — მონაცემები უცვლელად დარჩება': 'Update the app — all your data stays safely preserved',
    'განაახლე აპლიკაცია — შენი მონაცემები უცვლელად დარჩება': 'Update the app — all your cars and history stay safe',
    'განახლება': 'Update',
    'დახურვა': 'Close',
    'დააყენე Garage PRO ეკრანზე': 'Install Garage PRO on Home Screen',
    'იმუშავებს 100% ოფლაინ როგორც აპლიკაცია': 'Works 100% offline like a native app',
    'დაყენება': 'Install',
    'განახლდა': 'Updated',
    'განახლდა ✓': 'Updated ✓',
    'სერვისის ჟურნალი': 'Service Log',
    'აპლიკაცია': 'Application',
    'აპლიკაცია და კონფიდენციალურობა': 'App & Privacy',
    'კონფიდენციალურობის პოლიტიკა': 'Privacy Policy',
    'ყველა ავტომობილის მარკის სახელი, ლოგო და სავაჭრო ნიშანი ეკუთვნის მათ შესაბამის მფლობელებს და გამოიყენება მხოლოდ იდენტიფიკაციისა და საინფორმაციო მიზნებისთვის.': 'All vehicle brand names, logos, and trademarks belong to their respective owners and are used solely for identification and informational purposes.',
    'თანხმობა': 'Accept',
    'უარი': 'Decline',
    'პარამეტრების გახსნა': 'Open App Settings',
    'აპლიკაციის განახლება': 'App Updates',
    'განახლების შემოწმება': 'Check for Updates',
    'მოწმდება...': 'Checking...',
    'ვერსია ნახლდება...': 'Updating version...',
    'ოფლაინ რეჟიმი — შემოწმება ვერ მოხერხდა': 'Offline mode — could not check for updates',
    'იტვირთება ახალი ვერსია — შენი მონაცემები უცვლელად დარჩება...': 'Downloading new version — your data stays safe...',
    'ჩამოტვირთვა დასრულდა — იხსნება ინსტალერი...': 'Download complete — opening installer...',
    'ჩართე „Allow from this source“ Garage PRO-სთვის და დაბრუნდი უკან — განახლება ავტომატურად გაგრძელდება.': 'Enable "Allow from this source" for Garage PRO and return — update will resume automatically.',
    'ჩართე ინსტალაციის ნებართვა და დაბრუნდი აპში': 'Enable install permission and return to the app',
    'ჩამოტვირთვა ვერ მოხერხდა': 'Download failed',
    'ხელახლა ცდა': 'Try Again',
    'ბრაუზერით ჩამოტვირთვა': 'Download via Browser',
    'იწყება ახალი ვერსიის ჩამოტვირთვა...': 'Starting update download...',
    'ახალი ვერსიის ჩამოტვირთვა': 'Download New Version',
    'განახლებისას შენი ყველა მანქანა და ისტორია უცვლელად შენარჩუნდება.': 'All your vehicles and history will be preserved during update.',
    'GaragePRO.apk ჩამოტვირთვა': 'Download GaragePRO.apk',
    'შეტყობინება': 'Notification',
    'ფონური შეტყობინებები': 'Background Update Alerts',
    'ახალი ვერსიის შეტყობინება აპის გაუხსნელად': 'Get notified of updates without opening the app',

    // Tab 1: Hero Odometer, Deadlines, Consumption
    'კმ': 'km',
    'მილი': 'mi',
    'შეცვლა': 'Edit',
    'ძრავის ზეთამდე': 'Until Engine Oil',
    'ახალი გარბენი': 'New odometer',
    'შენახვა': 'Save',
    'დაზღვევა': 'Insurance',
    'დაზღვევის თარიღის ნახვა/რედაქტირება': 'View/edit insurance date',
    'ინსპექტირება': 'Inspection',
    'ინსპექტირების თარიღის ნახვა/რედაქტირება': 'View/edit inspection date',
    'საშ. წვა': 'Avg Fuel',
    'საშუალო / ნორმა წვის რედაქტირება': 'Edit average / baseline consumption',
    'შენი მანქანის საბაზისო წვა (ლ/100კმ)': 'Your car baseline consumption (L/100km)',
    'ავტო': 'Auto',
    'ავტომატურზე დაბრუნება': 'Reset to automatic',
    'შენახვისას ავტომატურად აისახება პირველ გვერდზე, თრიპის ანალიზსა და ბენზინის კალკულატორში.': 'Updates automatically across dashboard, trip analytics, and fuel calculator.',
    'ვადების რედაქტირება და დამატება': 'Edit & add calendar deadlines',
    'კალენდარული ვადები': 'Calendar Deadlines',
    '+ ახალი ვადა': '+ New Deadline',
    'ავტოდაზღვევა': 'Car Insurance',
    'წლიური ტექნიკური ინსპექტირება': 'Annual Tech Inspection',
    'პოლისის ვადა ან ყოველთვიური შენატანი': 'Policy renewal or monthly payment',
    'ვადები ჯერ არ არის — დაამატე ინსპექტირება ან დაზღვევა': 'No deadlines yet — add inspection or insurance',
    'ვადა დაემატა': 'Deadline added',
    'ვადა განახლდა': 'Deadline updated',
    'ვადა წაიშალა': 'Deadline deleted',
    'გარბენი განახლდა': 'Odometer updated',
    'დაბრუნდა ავტომატური წვა': 'Reset to automatic consumption',
    'ჩაწერე სწორი გარბენი': 'Enter a valid odometer value',
    'ჩაწერე სწორი ინტერვალი': 'Enter a valid interval',
    'ჩაწერე სწორი წვა (მაგ: 9.5)': 'Enter a valid consumption (e.g. 9.5)',
    'შეავსე დასახელება და თარიღი': 'Enter title and date',
    'შეავსე დასახელება და ინტერვალი': 'Enter title and interval',
    'დღეს!': 'Today!',
    'ვადაგასული': 'Overdue',

    // Tab 1: Service HUD Map & Parts Picker
    'სერვის-რუკა': 'Service Blueprint',
    'მანქანის სერვის-რუკა': 'Car Service Blueprint',
    'დააკლიკე წერტილებს სტატუსის სანახავად': 'Tap hotspots to inspect status',
    '+ სერვისის დამატება': '+ Add Service',
    'დაამატე სერვის-ტრეკერები რუკაზე სანახავად': 'Add service trackers to view on blueprint',
    'ძრავი': 'Engine',
    'ძრავი / გაგრილება': 'Engine & Cooling',
    'ბატარეა / ძრავი': 'Battery & Drive',
    'მუხრუჭი': 'Brakes',
    'სავალი / საბურავი': 'Chassis & Tires',
    'სავალი': 'Chassis',
    'ფილტრი / კოლოფი': 'Filters & Gearbox',
    'ფილტრი': 'Filters',
    'ნორმა წვა': 'Norm Fuel',
    'დარჩენილია': 'Remaining',
    'ოდომეტრი:': 'Odometer:',
    'განახლება:': 'Updated:',
    'ჩართულია': 'Enabled',
    'ტურბოზე მოკლე ინტერვალი აუცილებელია': 'Short interval essential for turbo engines',
    'სრული სინთეტიკა მწარმოებლის დაშვებით': 'Full synthetic with OEM approval',
    'თბილისის მტვერზე წელიწადში 1–2-ჯერ': '1–2 times per year in dusty city driving',
    'თბილისის მტვერზე წელიწადში ერთხელ': 'Once per year in dusty city driving',
    'ქალაქის მტვერზე რეკომენდებული ინტერვალი': 'Recommended interval for city dust',
    'სტაბილური აალება და ოპტიმალური წვა': 'Stable ignition & optimal fuel economy',
    'აალების სტაბილურობა და ოპტიმალური წვა': 'Stable ignition & optimal fuel economy',
    'კრიტიკული კვანძი — დროული შემოწმება': 'Critical component — inspect on time',
    'კრიტიკული კვანძი — დროული შემოწმება / შეცვლა': 'Critical component — timely inspection/replacement',
    'მხოლოდ მწარმოებლის დაშვების სითხე': 'Use OEM-approved fluid only',
    'მხოლოდ მწარმოებლის დაშვების ფერისა და სპეციფიკაციის': 'Use exact OEM-approved color & spec',
    'რბილი გადართვა და კოლოფის რესურსი': 'Smooth shifting & gearbox longevity',
    'რბილი გადართვა და კოლოფის ხანგრძლივი რესურსი': 'Smooth shifting & long gearbox life',
    'წინა/უკანა ხუნდების და დისკების კონტროლი': 'Inspect front & rear pads and rotors',
    'ყოველ 2 წელიწადში ტენიანობის დაგროვების გამო': 'Every 2 years due to moisture absorption',
    'ძაბვის კონტროლი ყოველ 3–4 წელიწადში': 'Voltage check every 3–4 years',
    '2 წელში ერთხელ შემოწმება / შეცვლა': 'Inspect / replace every 2 years',
    'ქალაქში მოძრაობისას აუცილებელია': 'Essential for urban driving',
    'მთავარი დატვირთვა — აკონტროლე სისქე': 'Main load — monitor pad thickness',
    'თანაბარი ცვეთა და ვიბრაციის თავიდან აცილება': 'Even tread wear & vibration prevention',
    'ძრავის სუნთქვა და საწვავის ეკონომია': 'Engine airflow & fuel economy',
    'ძრავის გადახურებისგან დასაცავად': 'Protects engine from overheating',
    'ბატარეის გაგრილება რომ არ დაიბლოკოს': 'Prevents hybrid battery cooling blockage',
    'ბატარეის გაგრილება რომ არ დაიბლოკოს მტვრით': 'Keeps battery cooling duct dust-free',
    'რეგენერაციის გამო სუპორტებს გაწმენდა სჭირდება': 'Regen braking requires caliper cleaning',
    'ელექტრომობილის წონის გამო თანაბარი ცვეთისთვის': 'Even tire wear for EV vehicle weight',
    'მაღალი ძაბვის ბატარეის თერმორეგულაცია': 'High-voltage battery thermal management',
    'გაზის ინჟექტორების და რედუქტორის დასაცავად': 'Protects LPG injectors & reducer',
    'ტურბოსა და ფარსუნკების დასაცავად': 'Protects turbocharger & injectors',
    'მაღალი წნევის ნასოსის და ფარსუნკების დასაცავად': 'Protects high-pressure pump & injectors',
    'ზამთარში დიზელის მარტივად დაქოქვისთვის': 'Reliable winter diesel cold starts',
    'ჰიბრიდებზე (Prius/Camry/Fusion) ძრავის რესურსისთვის': 'Protects hybrid engine longevity',
    'უჯრედების ბალანსისა და ტემპერატურის კონტროლი': 'Cell balance & thermal monitoring',
    'სწრაფი დატენვის კონტაქტების და საკეტის პროფილაქტიკა': 'Fast-charge port & lock maintenance',
    'წვიმასა და ღამით სუფთა ხილვადობისთვის': 'Clear visibility in rain & night driving',
    'ღამის მოძრაობის უსაფრთხოება': 'Night driving safety',
    'სუფთა ჰაერი და კომპრესორის დაცვა': 'Clean cabin air & compressor protection',
    'სუფთა უქმ სვლა და სწრაფი რეაგირება გაზზე': 'Smooth idle & crisp throttle response',
    'საწვავის სტაბილური წნევისა და ნასოსის რესურსისთვის': 'Stable fuel pressure & pump longevity',
    'ქალაქის რეჟიმში ნამწვის გაჭედვის თავიდან აცილება': 'Prevents soot buildup in city driving',
    'კრისტალიზაციის თავიდან აცილება SCR სისტემაში': 'Prevents crystallization in SCR system',
    'ზეთის ზედმეტი ხარჯისა და წნევის პრევენცია': 'Prevents excess oil consumption & pressure',
    'ჰერმეტულობის და ზეთის კვალის შემოწმება': 'Check boost sealing & oil traces',
    'ძრავის პერებოისა და misfire-ის თავიდან ასაცილებლად': 'Prevents rough running & misfires',
    'დინამოს, კონდიციონერის და პომპის ამძრავი ღვედი': 'Drives alternator, A/C, and water pump',
    'სრულამძრავიანი და უკანა წამყვანი მანქანებისთვის': 'For AWD & RWD drivetrains',
    'მექანიკური და რობოტი კოლოფებისთვის': 'For manual & automated gearboxes',
    'სალონში ვიბრაციის და დარტყმების მოსახსნელად': 'Eliminates cabin vibration & clunks',
    'დამუხრუჭებისას საჭის ცახცახი დისკის დეფორმაციის ნიშანია': 'Steering vibration while braking indicates warped rotors',
    'დისკების სისქის და კიდის ცვეთის კონტროლი': 'Monitor rotor thickness & lip wear',
    'უკანა ღერძის და ელექტრო რუჩნიკის ხუნდები': 'Rear axle & electronic parking brake pads',
    'განსაკუთრებით მნიშვნელოვანია ჰიბრიდსა და EV-ზე': 'Especially important on Hybrids & EVs',
    'აღმართზე საიმედო ფიქსაციისთვის': 'Reliable holding on steep hills',
    'პროტექტორის სიღრმე და სეზონური კომპლექტი': 'Tread depth & seasonal tire set',
    'ორმოებში ჩარტყმის ან სავალის რემონტის შემდეგ': 'After hitting potholes or suspension repair',
    'სტაბილურობა და სამუხრუჭე მანძილის კონტროლი': 'Stability & shorter braking distance',
    'უკანა ღერძის სირბილე და მდგრადობა': 'Rear axle comfort & stability',
    'ქალაქის გზებზე ყველაზე ხშირად ცვეთადი დეტალი': 'Most frequently worn part on city roads',
    'კაკუნის და ჭრაჭუნის აღმოფხვრა უსწორმასწორო გზაზე': 'Eliminates knocking & squeaks on bumps',
    'უსაფრთხოების კრიტიკული კვანძი წინა სავალში': 'Safety-critical front suspension joint',
    'საჭის ზუსტი რეაქცია და ლუფტის არარსებობა': 'Precise steering with zero play',
    'სავალი ნაწილის სიზუსტე და რბილი სვლა': 'Suspension precision & smooth ride',
    'თუ მოძრაობაში ზუზუნი ისმის — დაუყოვნებლივ შეამოწმე': 'If humming while driving — inspect immediately',
    'გახეული პილნიკი სწრაფად აზიანებს ყუმბარას': 'Torn boot quickly damages CV joint',
    'საჭის მოხვევისას ტკაცუნისა და კლირენსის კონტროლი': 'Check for steering clicks & ride height',
    'გაზის ინჟექტორების რესურსისთვის': 'Extends LPG injector lifespan',
    'გაზის სტაბილური წნევისა და უსაფრთხოებისთვის': 'Stable LPG pressure & safety',
    'გაზზე რბილი მუშაობა და დაბალი წვა': 'Smooth LPG operation & lower burn',
    'წვის ეკონომიურობა და შავი კვამლის არარსებობა': 'Fuel economy & smoke-free exhaust',
    'ელექტროძრავის გადაცემათა კვანძის სითხე': 'EV drive unit reduction gear oil',
    'ბატარეის რესურსისა და უჯრედების ბალანსის შემოწმება': 'Battery health & cell balance check',
    'ქარხნული ინსპექტირება': 'Factory inspection',
    'პირადი სერვისი': 'Custom service',
    'პირადი შეხსენება': 'Personal reminder',
    'ნორმაშია': 'Good',
    'მალე სერვისი': 'Due Soon',
    'მალე შესაცვლელი': 'Due Soon',
    'დასაგეგმი': 'Unscheduled',
    'ათვლა დასაწყებია': 'Not started yet',
    'შევცვალე': 'Mark Done',
    'დაფიქსირება': 'Log Done',
    'რედაქტირება': 'Edit',
    'ყველა': 'All',
    'დამატება': 'Add',
    'დაემატა': 'Added',
    'დაემატა სერვის-რუკაში': 'Added to Service Blueprint',
    'ტრეკერი დაემატა': 'Service tracker added',
    'ტრეკერი განახლდა': 'Service tracker updated',
    'სერვისი ჩაიწერა': 'Service logged',
    'ბოლო ცვლა არ არის მითითებული': 'Last change not recorded',
    'ვერ იპოვე სიაში? ჩაწერე ხელით': 'Not in the list? Enter manually',
    'დეტალი ვერ მოიძებნა — გამოიყენე ქვედა „ჩაწერე ხელით“': 'Part not found — use manual entry below',
    'დეტალის დასახელება': 'Part / Service name',
    'მოძებნე (მაგ: საბურავი, სვეჩები, ამორტიზატორი)...': 'Search (e.g. tires, spark plugs, shocks)...',
    'ცარიელი = დასაგეგმი': 'Empty = unscheduled',

    // 54 Engine-Tailored Parts Catalog Names & Common Descriptions
    'ძრავის ზეთი და ფილტრი': 'Engine Oil & Filter',
    'ძრავის ზეთი და ზეთის ფილტრი': 'Engine Oil & Oil Filter',
    'ძრავის ზეთი': 'Engine Oil',
    'ჰაერის ფილტრი (ძრავის)': 'Engine Air Filter',
    'ჰაერის და სალონის ფილტრი': 'Air & Cabin Filters',
    'სალონის ფილტრი (ნახშირის / HEPA)': 'Cabin Filter (Carbon / HEPA)',
    'სალონის ფილტრი (HEPA)': 'Cabin Filter (HEPA)',
    'სვეჩები (Iridium / Platinum)': 'Spark Plugs (Iridium / Platinum)',
    'სვეჩები (Iridium)': 'Spark Plugs (Iridium)',
    'აალების ბაბინები (კოჭები)': 'Ignition Coils',
    'ძრავის ღვედი / ცეპი (ГРМ)': 'Timing Belt / Chain',
    'ძრავის ღვედი / ცეპი': 'Timing Belt / Chain',
    'გენერატორის ღვედი და როლიკები': 'Serpentine Belt & Pulleys',
    'ანტიფრიზი (გაგრილების სითხე)': 'Engine Coolant (Antifreeze)',
    'ანტიფრიზი': 'Coolant',
    'წყლის პომპა და თერმოსტატი': 'Water Pump & Thermostat',
    'საწვავის ფილტრი / ბაკის ბადე': 'Fuel Filter / Tank Strainer',
    'საწვავის ფილტრი (დიზელი)': 'Diesel Fuel Filter',
    'დროსელის და ფარსუნკების წმენდა': 'Throttle Body & Injector Cleaning',
    'PCV / კარტერის ვენტილაციის კლაპანი': 'PCV Valve',
    'ტურბინის პატრუბკები და ინტერქულერი': 'Turbo Hoses & Intercooler Check',
    'DPF (საჟევოი) და EGR წმენდა': 'DPF & EGR Cleaning',
    'DPF / EGR სისტემის შემოწმება': 'DPF / EGR Inspection',
    'EGR კლაპნის და კოლექტორის წმენდა': 'EGR Valve & Intake Cleaning',
    'ვარვარის სანთლები (სვეჩი ნაკალა)': 'Glow Plugs',
    'დიზელის ფარსუნკები და შაიბები': 'Diesel Injectors & Seals',
    'AdBlue ფარსუნკა და სისტემის შემოწმება': 'AdBlue Injector & SCR Check',
    'ჰიბრიდის ბატარეის ვენტილატორის ფილტრი': 'Hybrid Battery Cooling Fan Filter',
    'ჰიბრიდის ბატარეის ფილტრის წმენდა': 'Hybrid Battery Filter Cleaning',
    'ინვერტორის გაგრილების სითხე': 'Inverter Coolant',
    'ჰიბრიდის ბატარეის უჯრედების დიაგნოსტიკა': 'Hybrid Battery Cell Diagnostics',
    'ბატარეის გაგრილების სითხე (EV)': 'EV Battery Coolant',
    'ბატარეის გაგრილების სითხე': 'Battery Coolant',
    'ელექტროძრავის გადაცემათა ზეთი': 'EV Reduction Gearbox Oil',
    'რედუქტორის ზეთი (EV)': 'EV Gearbox Oil',
    'რედუქტორის ზეთი': 'Gearbox Oil',
    'მაღალი ძაბვის ბატარეის SOH დიაგნოსტიკა': 'HV Battery SOH Diagnostics',
    'დამტენი პორტის და კონტაქტების შემოწმება': 'Charging Port & Contacts Check',
    'გაზის ფილტრები (თხევადი / აირადი)': 'LPG Filters (Liquid / Vapor)',
    'LPG რედუქტორის მემბრანა / რემკომპლექტი': 'LPG Reducer Diaphragm / Rebuild',
    'LPG ინჟექტორების კალიბრაცია / წმენდა': 'LPG Injector Calibration / Cleaning',
    'კარობკის ზეთი და ფილტრი (ATF / CVT / DSG)': 'Transmission Fluid & Filter (ATF/CVT/DSG)',
    'კარობკის ზეთი (ATF / CVT / DCT)': 'Transmission Fluid (ATF/CVT/DCT)',
    'ხიდის / დიფერენციალის ზეთი (AWD/RWD)': 'Differential / Transfer Case Oil',
    'გადაბმულობა / სცეპლენია (კომპლექტი)': 'Clutch Kit',
    'ძრავის და კოლოფის პადუშკები': 'Engine & Gearbox Mounts',
    'წინა სამუხრუჭე ხუნდები (კალოდკები)': 'Front Brake Pads',
    'უკანა სამუხრუჭე ხუნდები': 'Rear Brake Pads',
    'სამუხრუჭე ხუნდები (კალოდკები)': 'Brake Pads',
    'სამუხრუჭე ხუნდები და სუპორტები': 'Brake Pads & Calipers',
    'წინა სამუხრუჭე დისკები (აპორნები)': 'Front Brake Rotors',
    'უკანა სამუხრუჭე დისკები': 'Rear Brake Rotors',
    'სამუხრუჭე სითხე (DOT4)': 'Brake Fluid (DOT4)',
    'სუპორტების გაწმენდა და შეზეთვა': 'Brake Caliper Service & Lube',
    'ხელის მუხრუჭის რეგულირება / ხუნდები': 'Parking Brake Service / Shoes',
    'საბურავების როტაცია / ბალანსი': 'Tire Rotation & Balancing',
    'საბურავების შეცვლა (კომპლექტი)': 'Tire Set Replacement',
    'თვლების გათანაბრება (რაზვალი)': 'Wheel Alignment',
    'წინა ამორტიზატორები': 'Front Shock Absorbers / Struts',
    'უკანა ამორტიზატორები': 'Rear Shock Absorbers',
    'სტაბილიზატორის სტოიკები (ლინკები)': 'Sway Bar End Links',
    'სტაბილიზატორის რეზინები (ვტულკები)': 'Sway Bar Bushings',
    'შარავოი (ბურთულა საყრდენი)': 'Ball Joints',
    'რულავოი ნაკანეჩნიკი / ტიაგა': 'Tie Rod Ends / Inner Tie Rods',
    'საილენტბლოკები / ბერკეტები (რიჩაგები)': 'Control Arms & Bushings',
    'სტუპიცის პადშიპნიკი (საკისარი)': 'Wheel Hub Bearing',
    'ყუმბარა / შრუსის პილნიკი': 'CV Joint / CV Boot',
    'ზამბარები და საყრდენი პადშიპნიკები': 'Coil Springs & Strut Mounts',
    '12V აკუმულატორი': '12V Battery',
    'კონდიციონერის ფრეონი და ანტიბაქტ. წმენდა': 'A/C Refrigerant & Antibacterial Clean',
    'საქარე მინის საწმენდები (დვორნიკები)': 'Windshield Wiper Blades',
    'ფარების ნათურები / შუშის პოლირება': 'Headlight Bulbs / Lens Polish',

    // Tab 1: GPS Auto-Mileage & Calibration
    'GPS ავტო-გარბენი': 'GPS Auto-Mileage',
    'მზადაა • Bluetooth / ხელით': 'Ready • Bluetooth / Manual',
    'მზადაა': 'Ready',
    'ავტო-სტარტი': 'Auto-Start',
    'დაწყება': 'Start',
    'დასრულება': 'Finish',
    'გაუქმება': 'Cancel',
    'პაუზა': 'Paused',
    'ბოლო თრიპები': 'Recent Trips',
    'თრიპების ისტორია ცარიელია': 'No recorded trips yet',
    'თრიპი გაუქმდა': 'Trip cancelled',
    'GPS თრიპი დაიწყო': 'GPS trip started',
    'ფონური GPS თრიპი დაიწყო': 'Background GPS trip started',
    'მანძილი ძალიან მცირე იყო — არ დაემატა': 'Distance too short — not saved',
    'ბრაუზერს GPS მხარდაჭერა არ აქვს': 'Browser does not support GPS',
    'ჯერ დაამატე მანქანა': 'Add a vehicle first',
    'GPS შეცდომა': 'GPS Error',
    'GPS სიგნალი იძებნება...': 'Searching for GPS signal...',
    'GPS სიგნალი დროებით მიუწვდომელია': 'GPS signal temporarily unavailable',
    'ლოკაციის წვდომა აკრძალულია — ჩართე ტელეფონის პარამეტრებში': 'Location access denied — enable it in phone settings',
    'ავტო-GPS ჩაირთო': 'Auto-GPS enabled',
    'ავტო-GPS გამოირთო': 'Auto-GPS disabled',
    'ავტო-გარბენი': 'Auto-Mileage',
    'ავტო-გარბენის პარამეტრები': 'Auto-Mileage Settings',
    'მანქანასთან დაკავშირებისას აპი ფონურად დაიწყებს ათვლას და დასრულებისას ოდომეტრს ავტომატურად განაახლებს.': 'Starts recording in the background when connected to your car and automatically updates odometer on arrival.',
    'სტატუსი: მზადაა • ამოიცნობს კაბელიან და უსადენო (SmartBox) Android Auto-ს და Bluetooth-ს': 'Status: Ready • Detects wired & wireless (SmartBox) Android Auto and Bluetooth',
    'ფონური ავტო-გარბენი': 'Background Auto-Mileage',
    'ფონური ავტო-გარბენი (Bluetooth / Auto)': 'Background Auto-Mileage (Bluetooth / Auto)',
    'აქტიურია • აპის გაუხსნელად იწერს': 'Active • Records without opening the app',
    'ჩართულია • აპის გაუხსნელად იწერს': 'Enabled • Records without opening the app',
    'გამორთულია • მხოლოდ ხელით': 'Off • Manual start only',
    'კაბელიანი და უსადენო (SmartBox) Android Auto ტრიგერი': 'Wired & wireless (SmartBox) Android Auto trigger',
    'მანქანის Bluetooth-ის არჩევა': 'Select Car Bluetooth',
    'მანქანის Bluetooth': 'Car Bluetooth',
    'არჩევა': 'Select',
    'მიბმულია': 'Bound',
    'Bluetooth-ის ჩახსნა': 'Unbind Bluetooth',
    'Bluetooth ჩაიხსნა': 'Bluetooth unbound',
    'დაწყვილებული Bluetooth მოწყობილობები ვერ მოიძებნა — ჯერ დაუკავშირე ტელეფონი მანქანას პარამეტრებიდან.': 'No paired Bluetooth devices found — pair your phone with the car in system settings first.',
    'დაადასტურე Bluetooth ნებართვა და სცადე ხელახლა': 'Allow Bluetooth permission and try again',
    'Bluetooth ავტო-მიბმა მუშაობს Android APK აპლიკაციაში': 'Bluetooth auto-binding works in the Android APK app',
    'ფონური საიმედოობა': 'Background Reliability',
    'ფონური საიმედოობა (Android)': 'Background Reliability (Android)',
    'ფონური ლოკაცია': 'Background Location',
    '„Allow all the time“ — ეკრანჩამქრალზე ათვლა': '"Allow all the time" — tracks with screen off',
    'ბატარეის შეზღუდვა': 'Battery Restriction',
    'ბატარეის შეზღუდვა (Doze)': 'Battery Restriction (Doze)',
    'Android-მა რომ არ გააჩეროს სერვისი': 'Prevents Android from pausing background GPS',
    'შეუზღუდავი': 'Unrestricted',
    'მოხსნა': 'Disable',
    'ჩართვა': 'Enable',
    'დაშვება': 'Allow',
    'Bluetooth / შეტყობინებები': 'Bluetooth / Notifications',
    'საჭიროა ავტო-სტარტის დასტურისთვის': 'Needed for reliable auto-start alerts',
    'შეამოწმე AUTO': 'Check AUTO',
    'AA კაბელი': 'AA Wired',
    'AA უსადენო': 'AA Wireless',
    'ავტო • Android Auto / BT': 'Auto • Android Auto / BT',
    'iPhone CarPlay ავტომატიზაცია': 'iPhone CarPlay Automation',
    'Apple-ის ბრაუზერში ფონური GPS შეზღუდულია, თუმცა Shortcuts-ით CarPlay-ზე შეერთებისას აპი ავტომატურად გაიხსნება და დაიწყებს ათვლას:': 'Safari restricts background GPS, but iOS Shortcuts can auto-open the app and start tracking when CarPlay connects:',
    'დაწყების ბმულის კოპირება': 'Copy Start URL',
    'დასრულების ბმულის კოპირება': 'Copy Stop URL',
    'ეკონომიური': 'Eco',
    'დაბალანსებული': 'Balanced',
    'დინამიკური': 'Dynamic',
    'ინტენსიური': 'Spirited',
    'დაიხარჯა': 'Used',
    'ღირებულება': 'Est. Cost',
    'საშ. სიჩქარე': 'Avg Speed',
    'ათვლა დაიწყება დაძვრისას': 'Starts when moving',
    'შეკეცვა': 'Show less',
    'შეადარე დეშბორდის წვას': 'Compare with car dashboard',
    'დეშბორდით დაკალიბრება': 'Calibrate with Dashboard',
    'დეშბორდის მაჩვენებელი': 'Dashboard Reading',
    'შეიყვანე რა წვა აჩვენა მანქანის დეშბორდმა ამ თრიპზე — Garage PRO ავტომატურად მოერგება შენს მანქანას.': 'Enter what your car dashboard reported for this trip — Garage PRO automatically adapts to your vehicle.',
    'Garage PRO-ს შეფასება:': 'Garage PRO Estimate:',
    'განულება (1.00)': 'Reset (1.00)',
    'კალიბრაცია განულდა (1.00)': 'Calibration reset (1.00)',
    'შეიყვანე სწორი რიცხვი': 'Enter a valid number',
    'შეიყვანე რეალური წვა (2.5–35 ლ/100)': 'Enter realistic consumption (2.5–35 L/100)',
    'შეიყვანე რეალური წვა (8–45 კვტ/100)': 'Enter realistic consumption (8–45 kWh/100)',

    // Tab 1: VIN & Cheat Sheet + QR Card
    'VIN და შპარგალკა': 'VIN & Spec Sheet',
    'ზეთი, ანტიფრიზი, საბურავების წნევა და VIN': 'Oil, coolant, tire pressure & VIN',
    'შპარგალკის რედაქტირება': 'Edit Spec Sheet',
    'შპარგალკა განახლდა': 'Spec sheet updated',
    'VIN კოდი': 'VIN Code',
    'VIN დაკოპირდა': 'VIN copied',
    'კოპირება': 'Copy',
    'კოპირება ვერ მოხერხდა': 'Copy failed',
    'ძრავის ზეთი / დაშვება': 'Engine Oil / Spec',
    'საბურავები / წნევა': 'Tires / Pressure',
    'საბურავები და წნევა': 'Tires & Pressure',
    'კოლოფი / ნორმა': 'Gearbox / Norm',
    'საქარე მინის QR ბარათი': 'Windshield Privacy QR Card',
    'ნომერი დაფარულია • სამუდამო ბარათი': 'Number hidden • Permanent card',
    'სამუდამო': 'Lifetime',
    'ტელეფონის ნომერი არც ბარათზე და არც მინი-გვერდზე არ გამოჩნდება — დასკანერებისას მძღოლთან პირდაპირ ირეკება ან იხსნება WhatsApp.': 'Your phone number is never visible on the card or mini-page — scanning opens direct Call or WhatsApp.',
    'შენი ნომერი': 'Your Phone',
    'მანქანის ნომერი': 'License Plate',
    'მუქი (პრემიუმ)': 'Dark (Premium)',
    'თეთრი (საბეჭდი)': 'White (Printable)',
    'ჩაწერე ტელეფონის ნომერი და დააჭირე ქვედა ღილაკს დასაბეჭდი სურათის სანახავად.': 'Enter your phone number and tap below to preview your printable QR card.',
    'დასაბეჭდი სურათის ნახვა': 'Preview Printable Card',
    'შენახვა / გაზიარება': 'Save / Share',
    'მინი-გვერდი': 'Mini-Page',
    'მინი-გვერდის ნახვა': 'Open Mini-Page',
    'დასაბეჭდი QR ბარათი': 'Printable QR Card',
    'ბარათის შენახვა / გაზიარება (PNG)': 'Save / Share Card (PNG)',
    'ბმულის კოპირება': 'Copy Link',
    'ჯერ შეიყვანე ტელეფონის ნომერი': 'Enter phone number first',
    'ჯერ შეიყვანეთ ტელეფონის ნომერი': 'Enter phone number first',
    'QR ბარათი შენახულია (PNG)': 'QR card saved (PNG)',
    'QR ბარათი მზადაა გასაზიარებლად': 'QR card ready to share',
    'მინი-გვერდის სამუდამო ბმული დაკოპირდა': 'Permanent mini-page link copied',
    'იცოდეთ, სად ჩაასხათ ყველაზე იაფად': 'Know Where to Refuel for Less',
    'კალენდარული ვადები (ტექინსპექტირება და დაზღვევა)': 'Calendar Deadlines (Inspection & Insurance)',
    'ვადების კონტროლი, 1-კლიკით +1 წლით განახლება და pti.ge': 'Manage due dates, 1-tap +1 year renewal & pti.ge check',
    'გავიარე (+1 წელი)': 'Completed (+1 Year)',
    'ტექინსპექტირების ვადის შემოწმება (pti.ge) ↗': 'Verify inspection date on pti.ge ↗',
    'ცოცხალი ხმოვანი გაფრთხილებები მუშაობს მაშინ, როდესაც აპლიკაცია გახსნილია ეკრანზე (Cockpit რეჟიმი).': 'Live audio camera alerts work while the app remains open on screen in Cockpit mode.',
    'კონდიციონერი (A/C)': 'Climate A/C',
    'კონდიციონერის (A/C) დატვირთვა (+0.55 ლ/სთ)': 'Climate A/C Load (+0.55 L/h)',
    'კონდიციონერის (A/C) დატვირთვა ჩართულია (+0.55 ლ/სთ)': 'A/C climate load enabled (+0.55 L/h)',
    'კონდიციონერის (A/C) დატვირთვა გამორთულია': 'A/C climate load disabled',
    'ავტო-სწავლება სრული ავზით': 'Full-tank Auto-Learning',
    'ავტო-სწავლება': 'Auto-Learned',
    'ბორტკომპიუტერის კალიბრაცია:': 'Onboard calibration:',
    'ქალაქი': 'Urban',
    'ტრასა': 'Highway',

    // Tab 2: Fuel Stations, EV Charging Tariffs, Nearest Finder, Modes, Converter, Fill-Ups
    'ტოპ 7 ბენზინის სადგური': 'Top 7 Fuel Stations',
    'EV დამტენები — თანხით მანძილი': 'EV Chargers — Range by Budget',
    'სახლის დამუხტვა (301+ კვტ·სთ)': 'Home Charging (301+ kWh)',
    'Electrify Georgia (AC/DC)': 'Electrify Georgia (AC/DC)',
    'საჯარო AC დამუხტვის სადგური': 'Public AC Charging Station',
    'Da-Tene (სწრაფი DC)': 'Da-Tene (Fast DC)',
    'E-Space (AC/DC)': 'E-Space (AC/DC)',
    'EV Power (სწრაფი DC)': 'EV Power (Fast DC)',
    'EcoCars (სწრაფი DC)': 'EcoCars (Fast DC)',
    'mart EV (სწრაფი DC)': 'mart EV (Fast DC)',
    'უახლოესი დამუხტვის სადგური': 'Nearest Charging Station',
    'უახლოესი დამუხტვის სადგურები': 'Nearest Charging Stations',
    'საჯარო დამუხტვის სადგურები': 'Public Charging Stations',
    'დამუხტვის სადგური': 'Charging Station',
    'ტარიფის შეცვლა': 'Edit Tariff',
    'საბაზისო ტარიფი': 'Default tariff',
    'ტარიფი 1 კვტ·სთ-ზე (₾)': 'Tariff per kWh (GEL)',
    'საყოფაცხოვრებო ელექტროენერგიის საფეხურები': 'Georgia Household Electricity Tiers',
    'სტანდარტულზე დაბრუნება': 'Reset to Default',
    'დამუხტვის ტარიფი განახლდა': 'Charging tariff updated',
    'დაბრუნდა საბაზისო ტარიფი': 'Default charging tariff restored',
    'მიუთითეთ სწორი ტარიფი (0.05–5.00 ₾)': 'Enter a valid tariff (0.05–5.00 ₾)',
    'ხელით მითითებული': 'Custom',
    'ამ ქსელის დამუხტვის სადგური მახლობლად არ მოიძებნა — ნაჩვენებია ყველა უახლოესი საჯარო დამუხტვის სადგური.': 'No charging station for this network was found nearby — showing all nearest public charging stations.',
    'დამუხტვის ტარიფები საინფორმაციო ხასიათისაა და შესაძლოა განსხვავდებოდეს ოპერატორის აპლიკაციაში მითითებული ფასისგან.': 'Charging tariffs are informational and may differ from the price shown in the operator’s app.',
    'სადგურების რუკის მონაცემები: © OpenStreetMap contributors': 'Station locations: © OpenStreetMap contributors',
    'ყველას ნახვა Google Maps-ზე': 'View all on Google Maps',
    'ნავიგაცია': 'Navigate',
    'ლოკაციაზე წვდომა': 'Location Access Required',
    'ლოკაციის დაშვება': 'Allow Location Access',
    'GPS-ის ჩართვა': 'Turn on GPS',
    'მიმდინარე ლოკაციის განსაზღვრა...': 'Determining your current location...',
    'მოწყობილობაზე ლოკაცია (GPS) გამორთულია. ჩართეთ GPS უახლოესი დამუხტვის სადგურების საპოვნელად ან გახსენით Google Maps პირდაპირ.': 'Device Location (GPS) is turned off. Turn on Location to calculate distances to nearby charging stations, or view them directly on Google Maps.',
    'ლოკაციაზე წვდომა არ არის დაშვებული. დაუშვით ლოკაცია მოწყობილობის პარამეტრებში ან გახსენით Google Maps პირდაპირ.': 'Location permission was not granted. Allow Location access in device settings to find nearby charging stations, or open Google Maps directly.',
    'მიმდინარე GPS კოორდინატების განსაზღვრა ვერ მოხერხდა. შეამოწმეთ, ჩართულია თუ არა ლოკაცია, ან იხილეთ სადგურები Google Maps-ზე.': 'Could not determine your current GPS position right now. Make sure Location is enabled or view charging stations directly on Google Maps.',
    '0–14.5 კმ/სთ საცობი': '0–14.5 km/h urban traffic',
    'საცობი 0–14.5 კმ/სთ': 'Traffic 0–14.5 km/h',
    'ნელი (8–14.5)': 'Slow (8–14.5)',
    'მძიმე (0–8)': 'Heavy (0–8)',
    'თანხით მანძილის შედარება': 'Compare range by budget',
    'ჩემი ბარათები': 'My Cards',
    'სტანდარტული': 'Standard',
    'თვითმომსახურება': 'Self-Service',
    'თანხა (₾)': 'Budget (₾)',
    'შენი წვა (ლ/100კმ)': 'Your Consumption (L/100km)',
    'შენახვა მანქანის პროფილში': 'Save to vehicle profile',
    'სწრაფი ბიუჯეტი': 'Quick Budget',
    'დააჭირე ნებისმიერ ბენზინის სადგურს პირადი ბარათის ფასდაკლების ან ფასის შესაცვლელად': 'Tap any station to customize your loyalty card discount or local price',
    'პრემიუმი 95': 'Premium 95',
    'რეგულარი 92': 'Regular 92',
    'სუპერი 98': 'Super 98',
    'ევრო დიზელი': 'Euro Diesel',
    'გაზი (LPG)': 'Gas (LPG)',
    'ოფიციალური ლაივ ტარიფები (სტანდარტული + თვითმომსახურება)': 'Live official tariffs (Standard + Self-Service)',
    'ოფლაინ რეჟიმი — ნაჩვენებია ბოლო შენახული ფასები': 'Offline mode — showing last saved prices',
    '7 ბენზინის სადგურის ფასები განახლდა': 'Updated 7 fuel station prices',
    'ბარათის ფასდაკლებები შენახულია': 'Card discounts saved',
    'ბარათის ფასდაკლებები განულდა': 'Card discounts reset',
    'სადგურის ტარიფი განახლდა': 'Station tariff updated',
    'დაბრუნდა ოფიციალური ფასი': 'Restored official price',
    'ხელით შეცვლილი': 'Custom price',
    'ამ სადგურზე თვითმომსახურების ცალკე ტარიფი არ ფიქსირდება': 'No separate self-service tariff listed for this station',
    'ჩაწერე შენი ბარათის ფასდაკლება თითოეულ ბენზინის სადგურზე (მაგ: Gulf 0.25, Rompetrol 0.08) — აპი დაიმახსოვრებს და ყოველდღიურ ფასს ავტომატურად გამოაკლებს.': 'Enter your loyalty card discount per station (e.g. Gulf 0.25, Rompetrol 0.08) — automatically deducted from daily prices.',
    'წვის კონვერტერი (MPG ↔ ლ/100კმ)': 'Fuel Converter (MPG ↔ L/100km)',
    'აშშ დაფის კონვერტაცია': 'US Dashboard Conversion',
    'US MPG (დაშბორდზე)': 'US MPG (Dashboard)',
    'ლიტრი / 100 კმ': 'Liters / 100 km',
    'ჩაწერე MPG ან ლ/100კმ': 'Enter MPG or L/100km',
    'საწვავის ჩასხმის ჩანიშვნა': 'Log Fuel Fill-Up',
    'დატენვის ჩანიშვნა': 'Log EV Charge',
    'ამ თვეში: 0.00 ₾': 'This month: 0.00 ₾',
    'ოდომეტრი': 'Odometer',
    'ლიტრაჟი (ლ)': 'Liters (L)',
    'ენერგია (კვტ·სთ)': 'Energy (kWh)',
    'გადახდილი (₾)': 'Paid (₾)',
    'ბენზინის სადგური': 'Fuel Station',
    'E-Space / დამტენი': 'E-Space / Charger',
    'სხვა': 'Other',
    'ბოლომდე გავავსე (რეალური წვის დასათვლელად)': 'Full tank (for real consumption calculation)',
    'ჩანიშვნის დამატება': 'Add Record',
    'ჩასხმების ისტორია': 'Fill-Up History',
    'ყველა ჩანაწერი': 'All records',
    'ჩანაწერები ჯერ არ არის — ჩაწერე 2 სრული ჩასხმა რეალური წვის დასათვლელად': 'No records yet — log 2 full fill-ups to calculate real consumption',
    'ჩაწერე რაოდენობა და თანხა': 'Enter quantity and cost',
    'ჩანაწერი შენახულია': 'Record saved',
    'წაიშალა': 'Deleted',
    'განულება': 'Reset',
    'ქალაქის ნორმა': 'City Norm',
    'შერეული / ეკონომიური წვა': 'Mixed / Economical',
    'მომატებული წვა — შეამოწმე სვეჩები, ფილტრები ან საბურავის წნევა': 'Elevated consumption — check spark plugs, filters, or tire pressure',

    // Tab 3: OBD & Dashboard Lights & Battery & Driver Guide
    'OBD & ნათურები': 'OBD & Lights',
    'OBD-II ცნობარი (': 'OBD-II Reference (',
    'მძღოლის გიდი': 'Driver Guide',
    'დაფის ნათურები (ჩეკები)': 'Dashboard Warning Lights',
    'დააჭირე განმარტებისთვის': 'Tap any icon to explain',
    'დააჭირე დასაკეცად': 'Tap to collapse',
    'დაკეცვა': 'Hide',
    'კოდის ძებნა და ქართული განმარტება': 'Search DTC codes & troubleshooting',
    'ჩაწერე კოდი (მაგ: P0420, P0300) ან EVAP, ტურბო, ჰიბრიდი...': 'Search code (e.g. P0420, P0300) or EVAP, turbo, hybrid...',
    'აალება': 'Ignition',
    'ტურბო': 'Turbo',
    'ჰიბრიდი': 'Hybrid',
    'კოლოფი': 'Gearbox',
    'დიზელი': 'Diesel',
    'მარკები': 'Brands',
    'ეს კოდი ცნობარში ვერ მოიძებნა — ჩაინიშნე ქვემოთ „ჩემი OBD ჩანიშვნებში“': 'Code not found in catalog — save it below in "My OBD Notes"',
    '12V აკუმულატორის ტესტერი': '12V Battery Tester',
    'ძაბვისა და დინამოს შემოწმება': 'Check voltage & alternator',
    'ძაბვა (V)': 'Voltage (V)',
    'მდგომარეობა': 'Engine State',
    'ჩამქრალი ძრავი': 'Engine Off',
    'დაქოქილი (დინამო)': 'Engine Running (Alternator)',
    'ჩაწერე ძაბვა ვოლტებში': 'Enter voltage in Volts',
    'ჩემი OBD ჩანიშვნები': 'My OBD Notes',
    'პირადი კოდების ჟურნალი': 'Personal trouble code log',
    'კოდი (მაგ: P0456)': 'Code (e.g. P0456)',
    'სიმპტომი / შენიშვნა': 'Symptom / Note',
    'აქტიური OBD ჩანიშვნები არ არის — სუფთაა': 'No active OBD notes — all clear',
    'ჩაწერე კოდი ან სიმპტომი': 'Enter a code or symptom',
    'ჩაინიშნა': 'Saved',
    'სიმპტომი': 'Symptom',
    'გასწორებულია': 'Resolved',
    'აქტიური': 'Active',
    'ოფლაინ მძღოლის გიდი': 'Offline Driver Guide',
    'ნაბიჯ-ნაბიჯ ილუსტრირებული ინსტრუქციები + გადამოწმებული YouTube ვიდეო-ბმულები (EN).': 'Step-by-step illustrated guides + verified YouTube tutorials (EN).',
    'ვიდეო ინსტრუქცია': 'Watch Video Guide',

    // Dashboard Warning Icons (all 16 icons)
    'Check Engine (ძრავის ჩეკი — ყვითელი)': 'Check Engine Light (Amber)',
    'შეამოწმე OBD-ით': 'Scan with OBD-II',
    'ძრავის მართვის ბლოკმა (ECU) დააფიქსირა გამონაბოლქვის, სენსორის ან საწვავის სისტემის შეცდომა. თუ არ ციმციმებს და ძრავი თანაბრად მუშაობს, სერვისამდე მისვლა შეიძლება.': 'The ECU detected an emissions, sensor, or fuel fault. If solid (not flashing) and engine runs smoothly, you can safely drive to a service center.',
    'ციმციმა ჩეკი': 'Flashing CEL',
    'ციმციმა Check Engine (კრიტიკული Misfire!)': 'Flashing Check Engine (Severe Misfire!)',
    'დაუყოვნებლივ გააჩერე!': 'Pull over immediately!',
    'ცილინდრში აალება მძიმედ ვარდება (P0300–P0308) და დაუწვავი საწვავი კატალიზატორს აზიანებს. სიარული არ შეიძლება — შეამოწმე სვეჩი ან ბაბინა!': 'Severe cylinder misfire (P0300–P0308) sending raw fuel into the catalytic converter. Stop driving — inspect spark plugs & ignition coils!',
    'ზეთის წნევა': 'Oil Pressure',
    'ძრავის ზეთის წნევა / დაბალი დონე': 'Engine Oil Pressure / Low Level',
    'წითელზე — გამორთე ძრავი!': 'Red light — shut off engine!',
    'წითელი ჩაიდანი = ზეთის წნევა დავარდა, წამითაც არ იარო! ყვითელი ჩაიდანი = ზეთის დონეა დაბალი, შეამოწმე შუპი და ჩაამატე სწორი დაშვების ზეთი.': 'Red icon = oil pressure lost, stop engine immediately! Amber icon = low oil level, check dipstick and top up with approved oil.',
    'გაგრილების სისტემა / გადახურება': 'Cooling System / Overheating',
    'წითელზე — გააჩერე!': 'Red light — pull over!',
    'თუ წითლად აინთო ან ციმციმებს: ძრავი ხურდება ან ანტიფრიზი აკლია. ცხელ ძრავზე ბაჩოკი არ გახსნა! დაელოდე მინიმუმ 30 წუთი გაგრილებას.': 'Engine is overheating or coolant is low. Never open the reservoir hot! Pull over, shut off engine, and wait at least 30 minutes.',
    'EPC — ელექტრონული გაზის/ძრავის კონტროლი (VW/Audi/Skoda)': 'EPC — Electronic Power Control (VW/Audi/Skoda)',
    'შეამოწმე — ძალა დაიკლებს': 'Inspect — limp mode possible',
    'VAG ჯგუფის სპეციფიკური ლოგოა. ანთებს ტურბოს წნევის ვარდნაზე (P0299), დროსელზე, ბაბინაზე, სამუხრუჭე პედლის სენსორზე ან საწვავის წნევაზე.': 'VAG-specific engine management light. Triggered by turbo underboost (P0299), throttle body, coil pack, brake switch, or fuel pressure.',
    'სპირალი': 'Glow Plug',
    'Glow Plug — დიზელის სანთლები / ძრავის ხარვეზი': 'Glow Plug — Diesel Pre-Heat / Fault',
    'დიზელის სისტემა': 'Diesel System',
    'დაქოქვამდე მოკლე ანთება ნორმაა (გახურება). თუ მოძრაობისას აინთო ან ციმციმებს — საწვავის სისტემის, EGR-ის ან სანთლების შეცდომაა.': 'Brief light before starting is normal pre-heating. If illuminated or flashing while driving, check fuel injection, EGR, or glow plugs.',
    'DPF ფილტრი': 'DPF Filter',
    'DPF — დიზელის საჟევოი ფილტრი გადავსებულია': 'DPF — Diesel Particulate Filter Full',
    'საჭიროა რეგენერაცია': 'Regeneration needed',
    'ქალაქში მოკლე მანძილებზე სიარულისას ფილტრი ივსება. გადი ტრასაზე 20–25 წუთი სტაბილური სიჩქარით (~2,200+ ბრ/წთ) რეგენერაციისთვის.': 'Short city trips clog the DPF. Drive on a highway for 20–25 minutes at steady speed (~2,200+ RPM) to trigger regeneration.',
    'ჰიბრიდული სისტემის გაფრთხილება': 'Hybrid System Warning',
    'შეამოწმე ბატარეა / ინვერტორი': 'Check battery / inverter',
    'ჰიბრიდული ბატარეის, ინვერტორის ან 12V დამხმარე აკუმულატორის გაფრთხილება. ხშირად გადახურებული ბატარეის ფილტრი ან სუსტი 12V აკუ იწვევს.': 'Hybrid battery, inverter, or 12V auxiliary battery warning. Frequently caused by a clogged battery fan filter or weak 12V battery.',
    'EV სიმძლავრის შეზღუდვა (Turtle Mode)': 'EV Power Limited (Turtle Mode)',
    'შეზღუდული სიჩქარე': 'Reduced power',
    'ბატარეა ძალიან დაცლილია, გადახურებულია ან ძალიან ცივია. ელექტრომობილი ზღუდავს აჩქარებას ბატარეის დასაცავად — მიდი უახლოეს დამტენთან.': 'Battery is critically low, overheated, or too cold. Power is limited to protect cells — head to the nearest charger.',
    'HV ბატარეა': 'HV Battery',
    'მაღალი ძაბვის (HV) ბატარეის გაფრთხილება': 'High-Voltage (HV) Battery Warning',
    'სერვისის შემოწმება': 'Service check needed',
    'მაღალი ძაბვის ბატარეის ან გაგრილების კონტურის ხარვეზი. თავი შეიკავე სწრაფი DC დატენვისგან და შეამოწმებინე EV დიაგნოსტიკაზე.': 'High-voltage battery or thermal loop fault. Avoid DC fast charging and schedule an EV diagnostic scan.',
    'ბაკი / EVAP': 'Fuel Cap / EVAP',
    'ბაკის თავსახური / EVAP გაჟონვა': 'Loose Fuel Cap / EVAP Leak',
    'გადაუჭირე ბაკის ხუფი': 'Tighten fuel cap',
    'ხშირად ანთებს ბაკის თავსახურის ცუდად დახურვის ან EVAP კლაპნის გაჟონვისას (P0442/P0455). გადაუჭირე ხუფი დაწკაპუნებამდე.': 'Usually caused by a loose fuel cap or EVAP purge valve leak (P0442/P0455). Tighten cap until it clicks.',
    '12V აკუ': '12V Battery',
    '12V აკუმულატორი / გენერატორი (დინამო)': '12V Battery / Alternator Fault',
    'არ იტენება!': 'Not charging!',
    'მოძრაობისას თუ აინთო, 12V აკუმულატორი აღარ იტენება (დინამო, რემენი ან DC-DC გარდამქმნელი). გამორთე ზედმეტი მომხმარებლები და მიდი ელექტრიკოსთან.': 'If lit while driving, the 12V battery is not charging (alternator, belt, or DC-DC converter). Turn off non-essential electronics and visit a shop.',
    'საბურავი': 'TPMS Tire',
    'TPMS — საბურავის წნევა დაეცა': 'TPMS — Low Tire Pressure',
    'შეამოწმე წნევა': 'Check tire pressure',
    'ერთ-ერთ საბურავში წნევა დავარდა ან სენსორი დაზიანდა. დაბერე მძღოლის კარზე მითითებულ ნორმაზე (ჩვეულებრივ 2.2–2.5 bar) და გაანულე TPMS.': 'Pressure dropped in one or more tires. Inflate to door-jamb spec (usually 2.2–2.5 bar / 32–36 PSI) and reset TPMS.',
    'ABS — მუხრუჭების ბლოკირების საწინააღმდეგო სისტემა': 'ABS — Anti-Lock Braking System',
    'მუხრუჭი მუშაობს, ABS — არა': 'Brakes work, ABS disabled',
    'ჩვეულებრივი მუხრუჭები მუშაობს, მაგრამ სველ/მოყინულ გზაზე ბორბლები შეიძლება დაიბლოკოს. ხშირად მიზეზი ბორბლის ABS სენსორია.': 'Standard brakes still work, but wheels may lock on wet/icy roads. Often caused by a faulty wheel speed sensor.',
    'სამუხრუჭე სისტემა / სითხის დონე': 'Brake System / Low Fluid',
    'შეამოწმე დაუყოვნებლივ!': 'Inspect immediately!',
    'თუ ხელის მუხრუჭი დაწეულია და მაინც წითლად ანთია — სამუხრუჭე სითხე აკლია ან სისტემაში გაჟონვაა. ძალიან ფრთხილად იარე ან გააჩერე.': 'If parking brake is fully released and red light stays on — brake fluid is low or leaking. Drive cautiously or stop immediately.',
    'Airbag / SRS — უსაფრთხოების ბალიშები': 'Airbag / SRS System Fault',
    'შეამოწმე დიაგნოსტიკაზე': 'Scan at service',
    'ავარიის შემთხვევაში ბალიშები შეიძლება არ გაიხსნას. ხშირად მიზეზი სავარძლის ქვეშ მოშვებული შტეკერი ან საჭის შლეიფია.': 'Airbags may not deploy in a collision. Frequently caused by a loose under-seat connector or clock spring.',

    // Driver Guide Titles & Badges
    'ზეთის შემოწმება (შუპით)': 'How to Check Engine Oil (Dipstick)',
    '4 ნაბიჯი • 2 წუთი • ძრავის სიცოცხლე': '4 steps • 2 min • Engine longevity',
    'ანტიფრიზის უსაფრთხო შემოწმება': 'Safe Coolant Level Check',
    'უსაფრთხოების წესი • არ გახსნა ცხელზე!': 'Safety rule • Never open when hot!',
    'უსაფრთხოება': 'Safety',
    'მხოლოდ ცივზე': 'Cold Only',
    'საბურავების წნევა და სეზონი': 'Tire Pressure & Seasonal Switch',
    'წვის ეკონომია 5–8% • უსაფრთხოება': 'Save 5–8% fuel • Safety',
    'სეზონური': 'Seasonal',
    'აკუმულატორის დაქოქვა კაბელებით': 'Jump-Starting a Dead Battery',
    'ზუსტი 4-ნაბიჯიანი თანმიმდევრობა': 'Exact 4-step safe sequence',
    'სასწრაფო': 'Emergency',
    'ძრავის გადახურება — რა ვქნათ?': 'Engine Overheating — What to Do',
    'სასწრაფო მოქმედების ჩეკლისტი': 'Emergency action checklist',
    'საბურავის დაშვება / სათადარიგო ბორბალი': 'Flat Tire & Spare Wheel Change',
    'უსაფრთხო შეცვლა გზაზე': 'Safe roadside tire change',
    'გზაზე': 'Roadside',
    'როგორ წავიკითხოთ ზეთის მარკირება (5W-30 / 0W-20)': 'Understanding Oil Grades (5W-30 / 0W-20)',
    'სიბლანტე და მწარმოებლის დაშვებები': 'Viscosity & OEM approvals',
    'ცოდნა': 'Guide',
    'ზამთრისა და ზაფხულის მზადების ჩეკლისტი': 'Winter & Summer Prep Checklist',
    'წელიწადში 2-ჯერ • 10 წუთში': 'Twice a year • 10 minutes',

    // Tab 4: PDF, Maintenance Log, Display, Language
    'სერვის-ამონაწერი (PDF)': 'Service History Report (PDF)',
    'გაყიდვისას ან სერვისში წარსადგენად': 'For resale buyers or service centers',
    'გაყიდვისთვის': 'For Resale',
    '1 კლიკით მოამზადე სუფთა დოკუმენტი მთელი სერვის-ისტორიით, VIN კოდითა და გარბენით (გაზიარება/ბეჭდვა/შენახვა).': 'Generate a clean 1-tap document with complete service history, VIN, and mileage (share / print / save).',
    'ამონაწერის ნახვა და გაზიარება': 'Preview & Share Report',
    'სერვისის / რემონტის ჩაწერა': 'Log Service / Repair',
    'სულ: 0.00 ₾': 'Total: 0.00 ₾',
    'სამუშაო / ნაწილი': 'Work / Part',
    'მაგ: ზეთის შეცვლა': 'e.g. Oil Change',
    'ხარჯი (₾)': 'Cost (₾)',
    'ადგილი / ხელოსანი': 'Shop / Mechanic',
    'მაგ: თეგეტა / DIY': 'e.g. Service Center / DIY',
    'გარბენი': 'Mileage',
    'დამატებითი შენიშვნა (არასავალდებულო)': 'Additional note (optional)',
    'სერვისების ისტორია': 'Maintenance History',
    'ყველა ჩატარებული სამუშაო': 'All completed services',
    'სერვისების ისტორია ცარიელია': 'Maintenance history is empty',
    'სერვისის ჩანაწერები ჯერ არ არის': 'No maintenance records yet',
    'ჩაწერე რა გაკეთდა': 'Enter what work was done',
    'ისტორიაში ჩაიწერა': 'Saved to history',
    'ფერთა პალიტრა': 'Color Theme',
    'შრიფტის ზომა': 'Font Size',
    'ენა / Language': 'Language / ენა',
    'რეჟიმი': 'Appearance Mode',
    'თეთრი / მუქი რეჟიმი': 'Light / Dark Mode',
    'მუქი რეჟიმი': 'Dark Mode',
    'თეთრი რეჟიმი': 'Light Mode',
    'სტანდარტული (100%)': 'Standard (100%)',
    'კომფორტული (110%)': 'Comfortable (110%)',
    'დიდი (130%)': 'Large (130%)',
    'მაქსიმუმი (145%)': 'Maximum (145%)',
    'ნიმუში:': 'Preview:',
    'სერვისი': 'Service',
    'წაშლა': 'Delete',
    'დიახ, წაშლა': 'Yes, Delete',
    'ამონაწერი გაზიარდა': 'Report shared',
    'ამონაწერი ჩამოიტვირთა': 'Report downloaded',
    'ამონაწერის ტექსტი დაკოპირდა': 'Report text copied',
    'ავტომობილის სერვის-ისტორიის ამონაწერი': 'Vehicle Service History Report',
    'ტექნიკური მონაცემები': 'Technical Specifications',
    'მიმდინარე სერვის-ინტერვალები': 'Current Service Intervals',
    'ავტომობილი': 'Vehicle',
    'თარიღი': 'Date',
    'სამუშაო': 'Work',
    'გარბენი / ადგილი': 'Mileage / Place',
    'ხარჯი': 'Cost',

    // Wizard & Engine Types
    'ნაბიჯი 1 / 3 • აირჩიე მარკა და მოდელი (ტოპ 30)': 'Step 1 / 3 • Select Brand & Model (Top 30)',
    'ნაბიჯი 3 / 3 • აპი მორგებულია შენს მანქანაზე': 'Step 3 / 3 • App tailored to your car',
    'VIN კოდით ავტომატური შევსება (არასავალდებულო)': 'Auto-fill via VIN (optional)',
    'VIN კოდით ავტო-შევსება (17 ნიშანი)': 'Auto-fill with VIN (17 chars)',
    '17-ნიშნა VIN (მაგ: 3VW267AJ5GM...)': '17-char VIN (e.g. 3VW267AJ5GM...)',
    'ჩაწერე 17-ნიშნა VIN...': 'Enter 17-character VIN...',
    'შევსება': 'Decode',
    'მოძებნე მარკა (მაგ: Alfa, BMW, Mercedes, Toyota)...': 'Search brand (e.g. Alfa, BMW, Mercedes, Toyota)...',
    'სხვა მარკა (არასავალდ.)': 'Other brand (optional)',
    'სხვა მოდელი (ხელით)': 'Other model (manual)',
    'მარკა / მოდელი': 'Brand / Model',
    'მოდელი': 'Model',
    'წელი': 'Year',
    'ძრავი / მოცულობა': 'Engine / Volume',
    'ძრავის მოცულობა': 'Engine Volume',
    'ბატარეის მოცულობა (kWh)': 'Battery Capacity (kWh)',
    'გარბენის ერთეული': 'Odometer Unit',
    'კილომეტრი (კმ)': 'Kilometers (km)',
    'მილი (mi)': 'Miles (mi)',
    'შემდეგი →': 'Next →',
    '← უკან': '← Back',
    'უკან': 'Back',
    'ავტო-მორგება →': 'Auto-Configure →',
    'სერვის-ინტერვალებიც განახლდეს ამ ძრავის ტიპზე': 'Also update service intervals for this engine type',
    'ბენზინი (ატმოსფ.)': 'Petrol (NA)',
    'ბენზინი (ტურბო)': 'Petrol (Turbo)',
    'ბენზინი': 'Petrol',
    'ჰიბრიდი / MHEV': 'Hybrid / MHEV',
    'Plug-in ჰიბრიდი': 'Plug-in Hybrid',
    'ელექტრო (EV)': 'Electric (EV)',
    'ელექტრო': 'Electric',
    'ბენზინი + გაზი': 'Petrol + LPG',
    'გაზი/LPG': 'LPG',
    'ავტომატი': 'Automatic',
    'მექანიკა': 'Manual',
    'CVT / ვარიატორი': 'CVT',
    'DSG / რობოტი': 'DSG / Dual-Clutch',
    'რედუქტორი (EV)': 'Single-Speed (EV)',
    'მანქანის მონაცემები VIN-ით შეივსო': 'Vehicle details filled from VIN',
    'ოფლაინ VIN დეკოდერი': 'Offline VIN Decoder',
    'NHTSA ონლაინ ბაზა': 'NHTSA Online Database',
    'ძველი Jetta-ს მონაცემები უსაფრთხოდ გადავიდა': 'Legacy Jetta data migrated safely',
    'შენიშვნა': 'Note',
    'შენიშვნა (არასავალდებულო)': 'Note (optional)',
    'დასახელება': 'Title',
    'ერთეული': 'Unit',
    'ერთეული:': 'Unit:',
    'ყურადღება': 'Attention',
    'გაგრძელება': 'Resume',
    'გასუფთავება': 'Clear',
    'იტვირთება...': 'Loading...',
    'მაგ: 9.5': 'e.g. 9.5',
    'მაგ: 35': 'e.g. 35',
    'მაგ: 140': 'e.g. 140',
    'მაგ: 26.5 MPG': 'e.g. 26.5 MPG',
    'მაგ: 9.2 ლ/100': 'e.g. 9.2 L/100',
    'მაგ: 16.5 კვტ/100': 'e.g. 16.5 kWh/100',
    'მაგ: 0.15 ან 0.25 (ცარიელი = 0)': 'e.g. 0.15 or 0.25 (empty = 0)',
    'მაგ: ავტოდაზღვევა / ინსპექტირება': 'e.g. Insurance / Inspection',
    'მაგ: ყოველთვიური შენატანი': 'e.g. Monthly payment',
    'მაგ: 1.4T, 2.5, 3.0D': 'e.g. 1.4T, 2.5, 3.0D',
    'მაგ: 75 kWh': 'e.g. 75 kWh',

    // Missing Parts Catalog, Badges & Vehicle Passport Specs/Tips
    'ჰიდრავლიკის (საჭის) სითხე': 'Power Steering Fluid',
    'ჰიდროგამაძლიერებლიანი საჭის სისტემისთვის': 'For hydraulic power steering systems',
    'ეკონომია': 'Economy',
    'ძრავის ზეთი არ აქვს (EV)': 'No engine oil (EV)',
    '5W-30 / 0W-20 (მწარმოებლის დაშვებით)': '5W-30 / 0W-20 (per OEM approval)',
    'მწარმოებლის სპეციფიკაციის ანტიფრიზი': 'OEM-spec coolant / antifreeze',
    '2.3 bar (33 PSI) — ნახე კარის სტიკერზე': '2.3 bar (33 PSI) — check door-jamb placard',
    'გამოიყენე მწარმოებლის დაშვების ზეთი და დროულად გაიარე ინსპექტირება და სერვისები.': 'Use OEM-approved oil and complete scheduled inspections & services on time.',
    'G12+ / G12++ / G13 (ვარდისფერი)': 'G12+ / G12++ / G13 (Pink)',
    'G12+ / G13 (ვარდისფერი)': 'G12+ / G13 (Pink)',
    'Toyota Super Long Life (ვარდისფერი)': 'Toyota Super Long Life (Pink)',
    'BMW G48 (ლურჯი) / HT-12 (მწვანე)': 'BMW G48 (Blue) / HT-12 (Green)',
    'Honda Type 2 (ლურჯი)': 'Honda Type 2 (Blue)',
    '0W-20 / 5W-30 (API SP, მაღალი თერმოსტაბილურობა)': '0W-20 / 5W-30 (API SP, high thermal stability)',
    'Subaru Super Coolant (ლურჯი)': 'Subaru Super Coolant (Blue)',
    'Hyundai/Kia Long Life (მწვანე/ვარდისფერი)': 'Hyundai/Kia Long Life (Green/Pink)',
    'Nissan L248 / L255 (ლურჯი/მწვანე)': 'Nissan L248 / L255 (Blue/Green)',
    'Paraflu UP (წითელი/ვარდისფერი)': 'Paraflu UP (Red/Pink)',
    'Paraflu UP (OAT წითელი)': 'Paraflu UP (OAT Red)',
    'Mazda FL22 (მწვანე)': 'Mazda FL22 (Green)',
    'Super Long Life (ლურჯი/მწვანე)': 'Super Long Life (Blue/Green)',
    'ქარხნული EV გაგრილება (G48)': 'Factory EV Coolant (G48)',

    // Brand & Popular Model Preset Tips (Vehicle Passport)
    'VAG ტურბო ძრავებზე ზეთის მოკლე ინტერვალი (6–7 ათასი კმ / 4,000 მილი) და სწორი VW დაშვება აუცილებელია.': 'On VAG turbo engines, keep oil intervals short (6,000–7,000 km / 4,000 mi) with the exact VW approval.',
    'TFSI ძრავებზე აკონტროლე ზეთის დონე და PCV კლაპანი; S-Tronic კოლოფში ზეთი ყოველ 60,000 კმ-ზე.': 'On TFSI engines monitor oil level and PCV valve; service S-Tronic fluid every 60,000 km.',
    'TSI/DSG სისტემებს უყვარს ხარისხიანი საწვავი და დროული ზეთის შეცვლა.': 'TSI/DSG powertrains perform best with premium fuel and punctual oil service.',
    'მხოლოდ Porsche A40/C30 დაშვების სრული სინთეტიკა და ორიგინალი ფილტრები.': 'Use strictly Porsche A40/C30 approved full-synthetic oil and OEM filters.',
    'ჰიბრიდებზე რეგულარულად გაწმინდე ბატარეის ვენტილატორის ფილტრი უკანა სავარძელთან.': 'On hybrids, clean the HV battery cooling fan filter near the rear seat regularly.',
    'ჰიბრიდულ მოდელებზე (CT/ES/RX/NX) შეამოწმე ინვერტორის ანტიფრიზი და ბატარეის გაგრილება.': 'On hybrid models (CT/ES/RX/NX), inspect inverter coolant and HV battery cooling.',
    'გაგრილების სისტემა (პომპა, თერმოსტატი, ბაჩოკი) და ზეთის ტემპერატურა მუდმივ კონტროლზე იქონიე.': 'Monitor the cooling system (water pump, thermostat, expansion tank) and oil temperature closely.',
    'ტურბო ძრავებზე შეამოწმე ზეთის დონე ყოველ 2,000 კმ-ზე.': 'On turbo engines, check engine oil level every 2,000 km.',
    '7G/9G-Tronic კოლოფში ზეთის შეცვლა ყოველ 60,000 კმ-ზე მნიშვნელოვნად ახანგრძლივებს რესურსს.': 'Servicing 7G/9G-Tronic transmission fluid every 60,000 km significantly extends gearbox life.',
    'EcoBoost ტურბოზე გამოიყენე LSPI-სგან დაცული API SP ზეთი; Fusion Hybrid-ზე eCVT ზეთი — ყოველ 70k კმ.': 'Use API SP (LSPI-protective) oil on EcoBoost turbos; change eCVT fluid every 70,000 km on Fusion Hybrid.',
    'CVT კოლოფში ჩაასხი მხოლოდ ორიგინალი Honda HCF-2 / HMMF სითხე ყოველ 40,000 კმ-ზე.': 'Use strictly genuine Honda HCF-2 / HMMF fluid in CVT transmissions every 40,000 km.',
    'Boxer ძრავზე ხშირად შეამოწმე ზეთის დონე შუპით; CVT Lineartronic-ის ზეთი 50–60k კმ-ზე.': 'Check Boxer oil level via dipstick regularly; service Lineartronic CVT fluid every 50,000–60,000 km.',
    'GDI ძრავებს სჭირდება ხარისხიანი 95+ ბენზინი და ზეთის დროული ცვლა (7,500 კმ).': 'GDI engines require quality 95+ RON fuel and punctual oil changes (every 7,500 km).',
    'GDI და ტურბო ძრავებზე ყურადღება მიაქციე ზეთის დონეს და ხარისხიან ფილტრებს.': 'On GDI and turbo engines, monitor oil level closely and use OEM-grade filters.',
    'Jatco CVT კოლოფში ზეთი (NS-2 / NS-3) აუცილებლად შეცვალე ყოველ 40,000 კმ-ზე.': 'Change Jatco CVT fluid (NS-2 / NS-3) strictly every 40,000 km.',
    'Alfa Romeo მგრძნობიარეა აკუმულატორის ძაბვაზე — სუსტმა აკუმ შეიძლება ცრუ შეცდომები აანთოს; MultiAir/MHEV-ზე მხოლოდ სწორი სიბლანტის ზეთი!': 'Alfa Romeo electronics are sensitive to 12V battery health; use strictly OEM-viscosity oil on MultiAir/MHEV.',
    'SkyActiv ძრავებს უყვარს 95+ საწვავი და ორიგინალი სიბლანტის ზეთი.': 'SkyActiv engines perform best on 95+ RON fuel and factory-viscosity oil.',
    'Outlander/ASX CVT კოლოფში სითხის დროული შეცვლა (45,000 კმ) აუცილებელია.': 'Punctual CVT fluid changes (every 45,000 km) are essential on Outlander/ASX.',
    'ყოველდღიურად დატენე 80%-მდე (LFP ბატარეაზე კვირაში 1-ჯერ 100%) და წელიწადში ერთხელ გაწმინდე სამუხრუჭე სუპორტები.': 'Charge to 80% daily (100% weekly on LFP packs) and lubricate brake calipers annually.',
    'MultiAir ძრავებზე გამოიყენე მხოლოდ მწარმოებლის დაშვების ზეთი.': 'Use strictly OEM-approved oil viscosity on MultiAir engines.',
    'EA211 1.4T: ზეთი ყოველ 4,000 მილში (VW 502/504), ანტიფრიზი მხოლოდ G12+/G12++, ცხელზე არ გახსნა!': 'EA211 1.4T: change oil every 4,000 mi (VW 502/504), use G12+/G12++ coolant only, never open hot!',
    'EA888 ძრავზე აკონტროლე ზეთის დონე და წყლის პომპა.': 'On EA888 engines, monitor oil level and inspect the water pump/thermostat housing.',
    'Tonale 1.5T MHEV / PHEV: გამოიყენე მხოლოდ 0W-20 დაშვების ზეთი, 7-სიჩქარიან TCT კოლოფში ზეთი 60,000 კმ-ზე და აკონტროლე 12V აკუს ძაბვა.': 'Tonale 1.5T MHEV/PHEV: use strictly approved 0W-20 oil, service 7-speed TCT fluid at 60,000 km, and monitor 12V battery.',
    'Giulia 2.0T MultiAir: ზეთი ყოველ 7,000 კმ-ზე, ZF8 კოლოფში ზეთი 60–70k კმ-ზე და სუსტი აკუ დროულად შეცვალე.': 'Giulia 2.0T MultiAir: oil every 7,000 km, ZF8 gearbox fluid at 60,000–70,000 km, and keep 12V battery strong.',
    'Q4 სრულამძრავიან სისტემაში ზეთი შეამოწმე 60,000 კმ-ზე.': 'Inspect Q4 AWD transfer case & differential fluid every 60,000 km.',
    'Prius: ყოველ 20,000 კმ-ზე გაწმინდე ჰიბრიდის ბატარეის ვენტილატორის ფილტრი და EGR სისტემა (150k+ კმ-ზე).': 'Prius: clean the HV battery fan filter every 20,000 km and service the EGR cooler past 150,000 km.',
    '2.5 ძრავი ძალიან გამძლეა — ზეთი 8,000 კმ-ზე (5,000 მილზე), კოლოფის ზეთი 60,000 კმ-ზე.': 'Durable 2.5L engine — change oil every 8,000 km (5,000 mi) and ATF every 60,000 km.',
    'AWD მოდელებზე არ დაგავიწყდეს უკანა ხიდის/დიფერენციალის ზეთი.': 'On AWD models, remember to service the rear differential fluid.',
    'Ford Fusion: Hybrid-ზე eCVT ზეთი (Mercon LV) ყოველ 45k მილზე; ბენზინის EVAP კლაპანი (P1450) ხშირია — ჩასხმისას პისტოლეტის ამოგდების მერე ზედმეტს ნუ ჩაამატებ!': 'Ford Fusion: Mercon LV eCVT fluid every 45,000 mi; avoid topping off fuel after nozzle click to prevent EVAP P1450.',
    'EcoBoost-ზე ყურადღებით აკონტროლე ანტიფრიზის დონე და ტურბოს ზეთის ინტერვალი (4,000 mi).': 'On EcoBoost, monitor coolant level closely and keep turbo oil intervals at 4,000 mi.',
    'Honda Fit: CVT კოლოფში მხოლოდ ორიგინალი HCF-2 / HMMF ყოველ 35–40k კმ-ზე.': 'Honda Fit: use strictly genuine HCF-2 / HMMF CVT fluid every 35,000–40,000 km.',
    '1.5T-ზე ზამთარში მოკლე მანძილებზე აკონტროლე ზეთის დონე (საწვავის გაზავება) და შეცვალე 4,000 მილზე.': 'On 1.5T short winter trips, monitor oil level (fuel dilution) and change every 4,000 mi.',
    'N20/B48 ძრავებზე ზეთი 6,500 კმ-ზე (4,000 მილი), ZF8 კოლოფში ზეთი + კარტერი 60,000 კმ-ზე.': 'On N20/B48 engines change oil every 6,500 km (4,000 mi); service ZF8 fluid & pan every 60,000 km.',
    'გაგრილების სისტემის შლანგები და პომპა შეამოწმე ყოველ 50,000 კმ-ზე.': 'Inspect cooling hoses and electric water pump every 50,000 km.',
    'xDrive რაზდატკისა და ხიდების ზეთი შეცვალე ყოველ 60,000 კმ-ზე.': 'Service xDrive transfer case and differential fluids every 60,000 km.',
    'M274 ძრავზე მხოლოდ MB 229.5 დაშვების ზეთი და 95+ საწვავი.': 'On M274 engines use strictly MB 229.5 approved oil and 95+ RON fuel.',
    '7G/9G კოლოფში სერვისი ყოველ 60,000 კმ-ზე.': 'Service 7G/9G automatic transmission fluid & filter every 60,000 km.',
    'Boxer FB25: ზეთის დონე შეამოწმე თვეში ერთხელ, CVT + დიფერენციალები 50k კმ-ზე.': 'Boxer FB25: check oil level monthly; service CVT & differentials every 50,000 km.',
    'AWD სისტემაზე ოთხივე საბურავი ერთნაირი ზომისა და ცვეთის უნდა იყოს.': 'Keep all four tires identical in size and tread wear to protect the AWD system.',
    'კატალიზატორის მდგომარეობა შეამოწმე 100,000 კმ-ის შემდეგ.': 'Inspect catalytic converter health past 100,000 km.',
    '2.4 GDI ძრავზე ზეთი შეცვალე მკაცრად ყოველ 6,500–7,000 კმ-ზე (4,000 mi) და აკონტროლე დონე.': 'On 2.4 GDI engines, change oil strictly every 6,500–7,000 km (4,000 mi) and check level often.',
    'CVT კოლოფის სითხე (NS-3) და ფილტრი შეცვალე ყოველ 40,000 კმ-ზე (25,000 mi)!': 'Replace CVT fluid (NS-3) and filters every 40,000 km (25,000 mi)!',
    'სწრაფი CHAdeMO დატენვა ზედიზედ ზაფხულში აცხელებს ბატარეას — სახლის AC დატენვა ბატარეას ინახავს.': 'Repeated summer CHAdeMO fast-charging heats the pack — home AC charging preserves SOH.',
    'ყოველდღიური ლიმიტი 80%, საბურავების როტაცია 10,000 კმ-ზე, HEPA სალონის ფილტრი წელიწადში ერთხელ.': '80% daily charge limit, rotate tires every 10,000 km, replace cabin HEPA filter annually.'
  };

  /* ==================== DYNAMIC PATTERN RULES (KA -> EN) ==================== */
  const PATTERNS = [
    [/^ვერსია v(.+)$/, 'Version v$1'],
    [/^დაემატა ახალი ვერსია \(v([^)]+)\)$/, 'New Version Available (v$1)'],
    [/^დაემატა ახალი ვერსია v(.+)$/, 'New version v$1 available'],
    [/^უახლესი ვერსია გაქვს \(v([^)]+)\)$/, 'You have the latest version (v$1)'],
    [/^ამ თვეში:\s*(.+)$/, 'This month: $1'],
    [/^სულ:\s*(.+)$/, 'Total: $1'],
    [/^სულ სერვისებზე:\s*(.+)$/, 'Total spent on service: $1'],
    [/^აღრიცხული საწვავი:\s*(.+)$/, 'Logged fuel: $1'],
    [/^1\s*თრიპი$/, '1 trip'],
    [/^(\d+)\s*თრიპი$/, '$1 trips'],
    [/^(\d+)\s*სერვისი$/, '$1 Services'],
    [/^(\d+)\s*ჩანაწერი$/, '$1 logs'],
    [/^(\d+)\s*დღე$/, '$1 days'],
    [/^1\s*დღე$/, '1 day'],
    [/^ყველა \((\d+)\)$/, 'All ($1)'],
    [/^ბარათები \((\d+)\)$/, 'Cards ($1)'],
    [/^ვადების რედაქტირება \((\d+)\)$/, 'Edit deadlines ($1)'],
    [/^OBD-II ცნობარი \((\d+)\)$/, 'OBD-II Reference ($1)'],
    [/^დაკავშირებულია:\s*(.+)$/, 'Connected: $1'],
    [/^მიბმული:\s*(.+)$/, 'Bound: $1'],
    [/^მიება:\s*(.+)$/, 'Bound: $1'],
    [/^დაკალიბრდა • კოეფიციენტი ×(.+)$/, 'Calibrated • Factor ×$1'],
    [/^შრიფტი:\s*(.+)$/, 'Font: $1'],
    [/^წვა შენახულია:\s*(.+)$/, 'Consumption saved: $1'],
    [/^ავტო-გარბენი:\s*\+(.+)\s*კმ დაემატა$/, 'Auto-Trip: +$1 km added'],
    [/^ოდომეტრი:\s*(.+)$/, 'Odometer: $1'],
    [/^ოდო გახდება:\s*(.+)$/, 'New odo: $1'],
    [/^ოდო:\s*(.+)$/, 'Odo: $1'],
    [/^შეჩერებულია:\s*(.+)$/, 'Paused: $1'],
    [/^დეშბორდი:\s*(.+)$/, 'Dashboard: $1'],
    [/^კალიბრაცია:\s*(.+)$/, 'Calibration: $1'],
    [/^მიმდინარე კალიბრაცია:\s*(.+)$/, 'Current calibration: $1'],
    [/^ბოლო მოვლენა:\s*(.+)$/, 'Last event: $1'],
    [/^შენი მანქანის საბაზისო წვა \((.+)\)$/, 'Baseline consumption ($1)'],
    [/^შენი წვა \((.+)\)$/, 'Your consumption ($1)'],
    [/^საცობი 0–14\.5 კმ\/სთ \((.+)\)$/, 'Traffic 0–14.5 km/h ($1)'],
    [/^საცობი 0–7 კმ\/სთ \((.+)\)$/, 'Traffic 0–7 km/h ($1)'],
    [/^მძიმე 0–8:\s*(\d+)\s*წთ\s*•\s*ნელი 8–14\.5:\s*(\d+)\s*წთ$/, 'Heavy 0–8: $1m • Slow 8–14.5: $2m'],
    [/^ნელი \(8–14\.5\)\s*(.+)$/, 'Slow (8–14.5) $1'],
    [/^მძიმე \(0–8\)\s*(.+)$/, 'Heavy (0–8) $1'],
    [/^საცობი (\d+)%$/, 'Traffic $1%'],
    [/^დარჩა (.+)$/, '$1 left'],
    [/^დარჩენილია (.+)$/, '$1 remaining'],
    [/^ვადაგასული \+(.+)$/, 'Overdue +$1'],
    [/^ვადაგასული \((.+)\)$/, 'Overdue ($1)'],
    [/^გადაცილება:\s*(.+)$/, 'Overdue: $1'],
    [/^ინტერვალი:\s*(.+)$/, 'Interval: $1'],
    [/^ბარათი −(.+)$/, 'Card −$1'],
    [/^თვითმომს\. −(.+)$/, 'Self-serv. −$1'],
    [/^თვითმომსახურება:\s*(.+)$/, 'Self-service: $1'],
    [/^განახლება:\s*(.+)$/, 'Updated: $1'],
    [/^ტრასა:\s*(.+)$/, 'Highway: $1'],
    [/^ტრასის იდეალური წვა \((.+)\)$/, 'Optimal highway fuel ($1)'],
    [/^ქალაქის ნორმა (.+)-სთვის \((.+)\)$/, 'City norm for $1 ($2)'],
    [/^ნორმა (.+)$/, 'Norm $1'],
    [/^ძრავი:\s*(.+)$/, 'Engine: $1'],
    [/^თარიღი:\s*(.+)$/, 'Date: $1'],
    [/^სერია:\s*(.+)$/, 'Series: $1'],
    [/^გარბენი:\s*(.+)$/, 'Mileage: $1'],
    [/^რჩევა:\s*(.+)$/, 'Tip: $1'],
    [/^შპარგალკა:\s*(.+)$/, 'Specs: $1'],
    [/^ავტო • (.+)$/, 'Auto • $1'],
    [/^იდეალურია \(([^)]+)\) — სრულად დატენილი აკუმულატორი$/, 'Optimal ($1) — Fully charged battery'],
    [/^ოდნავ დამჯდარია \(([^)]+)\) — დატენვა სასურველია$/, 'Slightly low ($1) — Charging recommended'],
    [/^სუსტია \(([^)]+)\) — შეამოწმებინე დატვირთვაზე$/, 'Weak ($1) — Load test recommended'],
    [/^დინამო იდეალურად ტენის \(([^)]+)\)$/, 'Alternator charging optimally ($1)'],
    [/^დაბალი დატენვა \(([^)]+)\) — დინამო ან ღვედი შესამოწმებელია$/, 'Low charging ($1) — Check alternator or belt'],
    [/^ზედმეტი ძაბვა \(([^)]+)\) — რელე-რეგულატორი არეულია$/, 'Overcharging ($1) — Faulty voltage regulator']
  ];

  /* Inline token replacements for composite strings (units, badges, telemetry footers) */
  const INLINE_REPL = [
    ['კვტ·სთ/100კმ', 'kWh/100km'],
    ['კვტ/100კმ', 'kWh/100km'],
    ['კვტ/100', 'kWh/100'],
    ['კვტ·სთ', 'kWh'],
    ['ლ/100კმ', 'L/100km'],
    ['ლ/100', 'L/100'],
    ['₾/კვტ', '₾/kWh'],
    ['₾/კმ', '₾/km'],
    ['₾/ლ', '₾/L'],
    ['კმ/სთ', 'km/h'],
    ['კმ მეტი', 'km more'],
    ['კმ დაემატა', 'km added'],
    ['ავტო-სტარტი', 'Auto-Start'],
    ['ავტო-გარბენი', 'Auto-Mileage'],
    ['ნორმა წვა', 'Norm Fuel'],
    ['საშ. წვა', 'Avg Fuel'],
    ['• ცივი სტარტი', '• Cold start'],
    ['ცივი სტარტი', 'Cold start'],
    ['• ფონური', '• Background'],
    ['• პაუზა', '• Paused'],
    ['• ოდო:', '• Odo:'],
    ['• მკვ. აჩქ/მუხრ:', '• Hard accel/brake:'],
    ['მაქს:', 'Max:'],
    ['• საცობი', '• Traffic'],
    ['% საცობი', '% traffic'],
    ['• ნორმა ', '• Norm '],
    ['• კოლოფი:', '• Gearbox:'],
    ['• გარბენი:', '• Mileage:'],
    ['• მონაცემები უცვლელად დარჩება', '• Your data stays safe'],
    ['• დააჭირე განახლებისთვის', '• Tap to update'],
    ['საცობი ', 'Traffic '],
    ['თრიპიდან', 'trips'],
    ['თრიპი', 'trips'],
    ['ჩანაწერი • საშ:', 'logs • Avg:'],
    ['ჩანაწერი', 'logs'],
    ['დღეში', 'days'],
    ['დღე', 'days'],
    ['წთ', 'min'],
    ['კვტ', 'kWh'],
    ['მილი', 'mi'],
    ['კმ', 'km'],
    [' ლ ', ' L '],
    ['(ლ)', '(L)'],
    [' ლ)', ' L)'],
    ['მ ↘ -', 'm ↘ -'],
    ['მ$', 'm'],
    ['ეკონომიური', 'Eco'],
    ['დაბალანსებული', 'Balanced'],
    ['დინამიკური', 'Dynamic'],
    ['ინტენსიური', 'Spirited'],
    ['ბენზინი (ტურბო)', 'Petrol (Turbo)'],
    ['ბენზინი (ატმოსფ.)', 'Petrol (NA)'],
    ['ბენზინი + გაზი', 'Petrol + LPG'],
    ['ჰიბრიდი / MHEV', 'Hybrid / MHEV'],
    ['Plug-in ჰიბრიდი', 'Plug-in Hybrid'],
    ['ელექტრო (EV)', 'Electric (EV)'],
    ['ბენზინი', 'Petrol'],
    ['ტურბო', 'Turbo'],
    ['დიზელი', 'Diesel'],
    ['ჰიბრიდი', 'Hybrid'],
    ['ელექტრო', 'EV'],
    ['გაზი/LPG', 'LPG'],
    ['ავტომატი', 'Automatic'],
    ['მექანიკა', 'Manual'],
    ['ვარიატორი', 'CVT'],
    ['რობოტი', 'DCT'],
    ['რედუქტორი', 'Single-Speed'],
    ['ძრავის ზეთი', 'Engine Oil'],
    ['ანტიფრიზი (გაგრილები', 'Coolant (Antifreez'],
    ['ანტიფრიზი', 'Coolant'],
    ['საბურავები', 'Tires'],
    ['სერვისები', 'Services'],
    ['სერვისი', 'Services'],
    ['ფილტრი', 'Filters'],
    ['სავალი', 'Chassis'],
    ['სხვა', 'Other'],
    ['დარჩენილია', 'Remaining'],
    ['დარჩა ', 'Left: '],
    ['ვადაგასული', 'Overdue'],
    ['საუკეთესო:', 'Best:'],
    ['ოფიციალური', 'Official'],
    ['ნიმუში:', 'Preview:'],
    ['საბაზისო', 'Baseline'],
    ['დეშბორდი:', 'Dashboard:'],
    ['კალიბრაცია:', 'Calibration:'],
    ['ოდომეტრი:', 'Odometer:'],
    ['განახლება:', 'Updated:'],
    ['დაემატა', 'added'],
    ['მზადაა', 'Ready'],
    ['ნორმაშია', 'Good'],
    ['დღეს!', 'Today!'],
    ['არჩევა', 'Select'],
    ['შეცვლა', 'Edit'],
    ['შენახვა', 'Save'],
    ['წაშლა', 'Delete'],
    ['გაუქმება', 'Cancel'],
    ['აქტიური', 'Active'],
    ['ჩართულია', 'Enabled'],
    ['გამორთული', 'Off']
  ];

  function translateText(raw) {
    if (currentLang !== 'en' || !raw || !KA_RE.test(raw)) return raw;
    const trimmed = raw.trim();
    if (!trimmed) return raw;

    const lead = raw.slice(0, raw.indexOf(trimmed));
    const trail = raw.slice(raw.indexOf(trimmed) + trimmed.length);

    if (EXACT[trimmed]) {
      return lead + EXACT[trimmed] + trail;
    }

    for (let i = 0; i < PATTERNS.length; i++) {
      const [re, rep] = PATTERNS[i];
      if (re.test(trimmed)) {
        let out = trimmed.replace(re, rep);
        out = applyInlineRepl(out);
        return lead + out + trail;
      }
    }

    const fallback = applyInlineRepl(trimmed);
    return lead + fallback + trail;
  }

  function applyInlineRepl(str) {
    if (!KA_RE.test(str)) return str;
    let s = str;
    // Also check exact match for sub-segments separated by " • " or " — "
    if (s.includes(' • ')) {
      s = s.split(' • ').map(part => {
        const pt = part.trim();
        if (EXACT[pt]) return EXACT[pt];
        for (let i = 0; i < PATTERNS.length; i++) {
          if (PATTERNS[i][0].test(pt)) return pt.replace(PATTERNS[i][0], PATTERNS[i][1]);
        }
        return part;
      }).join(' • ');
    }
    if (!KA_RE.test(s)) return s;

    for (let i = 0; i < INLINE_REPL.length; i++) {
      const [k, v] = INLINE_REPL[i];
      if (k === 'მ$') {
        s = s.replace(/(\d)მ(?=\b|$|\s)/g, '$1m');
      } else if (s.includes(k)) {
        s = s.split(k).join(v);
      }
    }
    // Trailing single Georgian "ლ" after number (liters), e.g., "4.5 ლ" -> "4.5 L"
    s = s.replace(/(\d)\s*ლ(?=$|[\s,•)/])/g, '$1 L');
    // Trailing "±12მ" accuracy meters
    s = s.replace(/(±\d+)მ/g, '$1m');
    // "+180მ" elevation gain/loss
    s = s.replace(/([+-]\d+)მ/g, '$1m');
    return s;
  }

  function processElement(root) {
    if (!root) return;
    const attrs = ['placeholder', 'title', 'aria-label'];

    const walkAttrs = (el) => {
      if (el.nodeType !== 1) return;
      for (let i = 0; i < attrs.length; i++) {
        const a = attrs[i];
        const val = el.getAttribute(a);
        if (!val) continue;
        if (currentLang === 'en') {
          if (KA_RE.test(val)) {
            let store = origAttrMap.get(el);
            if (!store) { store = {}; origAttrMap.set(el, store); }
            if (store[a] === undefined) store[a] = val;
            const tr = translateText(val);
            if (tr !== val) el.setAttribute(a, tr);
          }
        } else {
          const store = origAttrMap.get(el);
          if (store && store[a] !== undefined && val !== store[a]) {
            el.setAttribute(a, store[a]);
          }
        }
      }
    };

    if (root.nodeType === 1) {
      walkAttrs(root);
      const els = root.querySelectorAll('[placeholder],[title],[aria-label]');
      for (let i = 0; i < els.length; i++) walkAttrs(els[i]);
    }

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    let node;
    while ((node = walker.nextNode())) {
      const parentTag = node.parentNode && node.parentNode.nodeName;
      if (parentTag === 'SCRIPT' || parentTag === 'STYLE') continue;
      const val = node.nodeValue;
      if (!val || !val.trim()) continue;

      if (currentLang === 'en') {
        if (KA_RE.test(val)) {
          if (!origTextMap.has(node)) origTextMap.set(node, val);
          const tr = translateText(val);
          if (tr !== val) node.nodeValue = tr;
        }
      } else {
        if (origTextMap.has(node)) {
          const orig = origTextMap.get(node);
          if (val !== orig) node.nodeValue = orig;
        }
      }
    }
  }

  function applyToDom(root) {
    if (isApplying) return;
    isApplying = true;
    try {
      document.documentElement.lang = currentLang;
      document.title = currentLang === 'en' ? 'Garage PRO — Vehicle Studio Console' : 'Garage PRO — ავტომობილის მართვის პანელი';
      processElement(root || document.body);
      updateLangControls();
    } finally {
      isApplying = false;
    }
  }

  function updateLangControls() {
    const topBtn = document.getElementById('langTopBtn');
    if (topBtn) {
      topBtn.textContent = currentLang === 'en' ? 'EN' : 'KA';
      topBtn.title = currentLang === 'en' ? 'Switch to Georgian (KA)' : 'Switch to English (EN)';
    }
    const kaBtn = document.getElementById('langSegKa');
    const enBtn = document.getElementById('langSegEn');
    if (kaBtn) kaBtn.classList.toggle('active', currentLang === 'ka');
    if (enBtn) enBtn.classList.toggle('active', currentLang === 'en');

    const mKa = document.getElementById('modalLangKa');
    const mEn = document.getElementById('modalLangEn');
    if (mKa) mKa.classList.toggle('active', currentLang === 'ka');
    if (mEn) mEn.classList.toggle('active', currentLang === 'en');
  }

  function startObserver() {
    if (observer || typeof MutationObserver === 'undefined' || !document.body) return;
    observer = new MutationObserver((mutations) => {
      if (isApplying || currentLang !== 'en') return;
      isApplying = true;
      try {
        for (let i = 0; i < mutations.length; i++) {
          const m = mutations[i];
          if (m.type === 'characterData' && m.target && KA_RE.test(m.target.nodeValue || '')) {
            const tr = translateText(m.target.nodeValue);
            if (tr !== m.target.nodeValue) m.target.nodeValue = tr;
          } else if (m.addedNodes && m.addedNodes.length) {
            for (let j = 0; j < m.addedNodes.length; j++) {
              const n = m.addedNodes[j];
              if (n.nodeType === 1) processElement(n);
              else if (n.nodeType === 3 && KA_RE.test(n.nodeValue || '')) {
                const tr = translateText(n.nodeValue);
                if (tr !== n.nodeValue) n.nodeValue = tr;
              }
            }
          }
        }
      } finally {
        isApplying = false;
      }
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  function getLang() {
    return currentLang;
  }

  function isEn() {
    return currentLang === 'en';
  }

  function t(kaText, enText) {
    if (currentLang === 'en') {
      return enText !== undefined ? enText : translateText(kaText);
    }
    return kaText;
  }

  function syncNativeLang(lang) {
    try {
      if (window.GarageProNative && typeof window.GarageProNative.setAppLanguage === 'function') {
        window.GarageProNative.setAppLanguage(lang);
      }
    } catch (e) {}
  }

  function setLang(lang, silent) {
    const next = lang === 'en' ? 'en' : 'ka';
    currentLang = next;
    if (window.GP_APP && window.GP_APP.state) {
      window.GP_APP.state.lang = next;
      window.GP_APP.persist();
    }
    syncNativeLang(next);
    startObserver();
    applyToDom(document.body);
    if (window.GP_APP && typeof window.GP_APP.renderAll === 'function') {
      window.GP_APP.renderAll();
      if (next === 'en') applyToDom(document.body);
    }
    if (window.GP_UPDATER && typeof window.GP_UPDATER.renderVersionLabel === 'function') {
      window.GP_UPDATER.renderVersionLabel();
    }
    updateLangControls();
    if (!silent && window.GP_UTILS) {
      window.GP_UTILS.showToast(next === 'en' ? 'Language: English (EN)' : 'ენა: ქართული (KA)');
    }
  }

  function toggleLang() {
    setLang(currentLang === 'en' ? 'ka' : 'en', false);
  }

  function init(savedLang) {
    currentLang = savedLang === 'en' ? 'en' : 'ka';
    syncNativeLang(currentLang);
    startObserver();
    if (currentLang === 'en') {
      applyToDom(document.body);
    } else {
      updateLangControls();
    }
  }

  return {
    init,
    getLang,
    isEn,
    t,
    translateText,
    setLang,
    toggleLang,
    applyToDom,
    updateLangControls
  };
})();
