/* ==========================================================================
   Garage PRO — Runtime Config (Daily Fuel Prices & In-App Update Checker)
   Both Web PWA (iPhone/Browser) and Android APK fetch live prices directly
   from main/data/prices.json with instant offline fallback!
   ========================================================================== */

window.GP_PRICES_CONFIG = {
  "remoteUrl": "https://raw.githubusercontent.com/nikolozberidze022-sys/Garage-Pro/main/data/prices.json",
  "versionUrl": "https://raw.githubusercontent.com/nikolozberidze022-sys/Garage-Pro/main/data/version.json",
  "appVersionCode": 123,
  "appVersionName": "1.0.23",
  "appReleaseNotes": "დაიხვეწა განახლების შეტყობინებები, დაემატა სიახლეების ბანერი მთავარ გვერდზე, 300-მოდელიანი ინდივიდუალური GPS წვის ფიზიკა და 15-წუთიანი ფონური შემოწმება.",
  "appReleaseNotesEn": "Refined update notifications, added a dismissible What's New card on the home screen, 300-model individual GPS fuel physics, and 15-minute background checks.",
  "apkUrl": "https://github.com/nikolozberidze022-sys/Garage-Pro/releases/download/latest/GaragePRO.apk",
  "isNativeApk": false
};
