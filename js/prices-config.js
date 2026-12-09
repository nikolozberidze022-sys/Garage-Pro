/* ==========================================================================
   Garage PRO — Runtime Config (Daily Fuel Prices & In-App Update Checker)
   Both Web PWA (iPhone/Browser) and Android APK fetch live prices directly
   from main/data/prices.json with instant offline fallback!
   ========================================================================== */

window.GP_PRICES_CONFIG = {
  "remoteUrl": "https://raw.githubusercontent.com/nikolozberidze022-sys/Garage-Pro/main/data/prices.json",
  "versionUrl": "https://raw.githubusercontent.com/nikolozberidze022-sys/Garage-Pro/main/data/version.json",
  "appVersionCode": 126,
  "appVersionName": "1.0.26",
  "appReleaseNotes": "უახლოესი სადგურების მისამართების სუფთა ქართული კოდირება და უბნების ჩვენება, ლოკაციის ნებართვის ოფიციალური მოთხოვნა, 8 ძარის სილუეტი + საკუთარი ავტომობილის ფოტოს ატვირთვა და Play Store-ის იურიდიული თავსებადობა.",
  "appReleaseNotesEn": "Clean Georgian UTF-8 fuel station addresses with district names, explicit foreground Location permission prompt for Nearest Stations, 8 architectural vehicle silhouettes + local car photo upload, and Play Store IP/ODbL compliance.",
  "apkUrl": "https://github.com/nikolozberidze022-sys/Garage-Pro/releases/download/latest/GaragePRO.apk",
  "isNativeApk": false,
  "isPlayStore": false
};
