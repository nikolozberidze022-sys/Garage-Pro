/* ==========================================================================
   Garage PRO — Runtime Config (Daily Fuel Prices & In-App Update Checker)
   Both Web PWA (iPhone/Browser) and Android APK fetch live prices directly
   from main/data/prices.json with instant offline fallback!
   ========================================================================== */

window.GP_PRICES_CONFIG = {
  "remoteUrl": "https://raw.githubusercontent.com/nikolozberidze022-sys/Garage-Pro/main/data/prices.json",
  "versionUrl": "https://raw.githubusercontent.com/nikolozberidze022-sys/Garage-Pro/main/data/version.json",
  "appVersionCode": 128,
  "appVersionName": "1.0.28",
  "appReleaseNotes": "გამოსწორდა ზეთისა და ვადების ლოკალური შეხსენებები, პარკირების QR ბარათის დასაბეჭდი რეჟიმი და ბმულის კოპირება, დაემატა კმ ↔ მილის ავტომატური კონვერტაცია და MPG გადამრთველი, დაზუსტდა მულტი-მანქანის Bluetooth/GPS ლოგიკა, EV დამუხტვის 8 ქსელის აღრიცხვა და სრული ინგლისური ლოკალიზაცია.",
  "appReleaseNotesEn": "Fixed local oil & deadline reminder notifications, printable Parking QR Card preview & link copying, automatic km ↔ mi odometer/service conversion, MPG baseline toggle, multi-car Bluetooth/GPS handling, 8-network EV charging logs, and complete English localization across PDF, guides, and 199 OBD codes.",
  "apkUrl": "https://github.com/nikolozberidze022-sys/Garage-Pro/releases/download/latest/GaragePRO.apk",
  "isNativeApk": false,
  "isPlayStore": false
};
