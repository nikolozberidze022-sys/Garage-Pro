/* ==========================================================================
   Garage PRO — Runtime Config (Daily Fuel Prices & In-App Update Checker)
   Both Web PWA (iPhone/Browser) and Android APK fetch live prices directly
   from main/data/prices.json with instant offline fallback!
   ========================================================================== */

window.GP_PRICES_CONFIG = {
  "remoteUrl": "https://raw.githubusercontent.com/nikolozberidze022-sys/Garage-Pro/main/data/prices.json",
  "versionUrl": "https://raw.githubusercontent.com/nikolozberidze022-sys/Garage-Pro/main/data/version.json",
  "appVersionCode": 125,
  "appVersionName": "1.0.25",
  "appReleaseNotes": "ახალი v1 Studio დიზაინი (3+1 ნავიგაცია), უახლოესი ავტოგასამართი სადგურები (7 ქსელი), A → B უბნები, 0–22.5 კმ/სთ საცობის ფიზიკა, 5-ნაბიჯიანი გზამკვლევი და ოფლაინ შეხსენებები.",
  "appReleaseNotesEn": "New v1 Studio redesign (3+1 navigation), offline Nearest Fuel Stations across 7 brands, A → B neighborhood routes, 0–22.5 km/h tiered traffic physics, 5-step Spotlight guide, and local reminders.",
  "apkUrl": "https://github.com/nikolozberidze022-sys/Garage-Pro/releases/download/latest/GaragePRO.apk",
  "isNativeApk": false,
  "isPlayStore": false
};
