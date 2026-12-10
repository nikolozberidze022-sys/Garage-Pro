/* ==========================================================================
   Garage PRO — Runtime Config (Daily Fuel Prices & In-App Update Checker)
   Both Web PWA (iPhone/Browser) and Android APK fetch live prices directly
   from main/data/prices.json with instant offline fallback!
   ========================================================================== */

window.GP_PRICES_CONFIG = {
  "remoteUrl": "https://raw.githubusercontent.com/nikolozberidze022-sys/Garage-Pro/main/data/prices.json",
  "versionUrl": "https://raw.githubusercontent.com/nikolozberidze022-sys/Garage-Pro/main/data/version.json",
  "appVersionCode": 127,
  "appVersionName": "1.0.27",
  "appReleaseNotes": "საცობის ზღვარი დაზუსტდა 14.5 კმ/სთ-ზე და გადაკალიბრდა საქალაქო წვის ფიზიკა (~1 ლ/100კმ გადამეტების გარეშე), განახლდა საქართველოს EV დამუხტვის 2026 წლის 8 ტარიფი რედაქტორით და დაემატა უახლოესი EV სადგურების ოფლაინ ძებნა.",
  "appReleaseNotesEn": "Traffic threshold refined to 14.5 km/h with recalibrated urban fuel physics, 8 realistic 2026 Georgia EV charging tariffs with custom tariff editor & household tiers, and offline Nearest EV Charging Station finder.",
  "apkUrl": "https://github.com/nikolozberidze022-sys/Garage-Pro/releases/download/latest/GaragePRO.apk",
  "isNativeApk": false,
  "isPlayStore": false
};
