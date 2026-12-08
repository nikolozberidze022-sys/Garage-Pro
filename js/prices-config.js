/* ==========================================================================
   Garage PRO — Runtime Config (Daily Fuel Prices & In-App Update Checker)
   Both Web PWA (iPhone/Browser) and Android APK fetch live prices directly
   from main/data/prices.json with instant offline fallback!
   ========================================================================== */

window.GP_PRICES_CONFIG = {
  "remoteUrl": "https://raw.githubusercontent.com/nikolozberidze022-sys/Garage-Pro/main/data/prices.json",
  "versionUrl": "https://raw.githubusercontent.com/nikolozberidze022-sys/Garage-Pro/main/data/version.json",
  "appVersionCode": 124,
  "appVersionName": "1.0.24",
  "appReleaseNotes": "გასწორდა ნოთიფიქეიშენზე ცივი სტარტი, დაიხვეწა პარამეტრების მენიუ, დაემატა კონფიდენციალურობის პოლიტიკა, ბრენდირებული QR ბმული და Android 16 / Play Store თავსებადობა.",
  "appReleaseNotesEn": "Fixed cold-start update notification taps, organized Settings menu, added Privacy Policy, branded QR links, and Android 16 / Play Store readiness.",
  "apkUrl": "https://github.com/nikolozberidze022-sys/Garage-Pro/releases/download/latest/GaragePRO.apk",
  "isNativeApk": false,
  "isPlayStore": false
};
