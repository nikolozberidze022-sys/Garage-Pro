/* ==========================================================================
   Garage PRO — Runtime Config (Daily Fuel Prices & In-App Update Checker)
   Both Web PWA (iPhone/Browser) and Android APK fetch live prices directly
   from main/data/prices.json with instant offline fallback!
   ========================================================================== */

window.GP_PRICES_CONFIG = {
  "remoteUrl": "https://raw.githubusercontent.com/nikolozberidze022-sys/Garage-Pro/main/data/prices.json",
  "versionUrl": "https://raw.githubusercontent.com/nikolozberidze022-sys/Garage-Pro/main/data/version.json",
  "appVersionCode": 130,
  "appVersionName": "1.0.30",
  "appReleaseNotes": "სრულად განახლებული 1 Hz Bluetooth GPS, ბარომეტრისა და VSP ფიზიკის საწვავის ხარჯის ძრავი (5 სიჩქარის ზონა, DFCO, სეზონური გაციება, A/C რეჟიმი და სრული ავზის ავტო-სწავლება), E60 სექციური რადარის მრავალწერტილოვანი ტრაექტორია, ორმხრივი სექციური სიჩქარის გამოთვლა და 1-კლიკით (+1 წელი) კალენდარული ვადების განახლება.",
  "appReleaseNotesEn": "Upgraded 1 Hz Bluetooth GPS, hardware barometer, and VSP fuel physics engine (5 speed zones, DFCO, seasonal engine cooldown, A/C load toggle, and full-tank Auto-Learning), curved E60 polyline radar corridors with reverse-direction true section average speed, and 1-tap (+1 year) deadline renewal.",
  "apkUrl": "https://github.com/nikolozberidze022-sys/Garage-Pro/releases/download/latest/GaragePRO.apk",
  "isNativeApk": false,
  "isPlayStore": false
};
