#!/usr/bin/env python3
"""
Garage PRO — Monthly Georgia Fuel Stations Sync (OpenStreetMap Overpass API)
Normalizes 7 supported Georgian fuel brands into compact data/stations.json:
  wissol, socar, gulf, rompetrol, lukoil, portal, connect
Safely preserves curated self-service entries and exits 0 if Overpass is rate-limited.
"""

import json
import math
import os
import re
import sys
import time
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_PATH = os.path.join(ROOT, "data", "stations.json")

OVERPASS_URLS = [
    "https://overpass.openstreetmap.fr/api/interpreter",
    "https://overpass-api.de/api/interpreter",
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
]

QUERY_AREA = (
    '[out:json][timeout:45];'
    'area["ISO3166-1"="GE"]["admin_level"="2"]->.ge;'
    '('
    'node["amenity"="fuel"](area.ge);'
    'way["amenity"="fuel"](area.ge);'
    ');'
    'out center tags;'
)

QUERY_BBOX = (
    '[out:json][timeout:45];'
    '('
    'node["amenity"="fuel"](41.04,40.00,43.45,46.75);'
    'way["amenity"="fuel"](41.04,40.00,43.45,46.75);'
    ');'
    'out center tags;'
)

BRAND_RULES = [
    ("wissol", re.compile(r"wissol|ვისოლ", re.I)),
    ("socar", re.compile(r"socar|სოკარ", re.I)),
    ("gulf", re.compile(r"\bgulf\b|გალფ", re.I)),
    ("rompetrol", re.compile(r"rompetrol|რომპეტროლ", re.I)),
    ("lukoil", re.compile(r"lukoil|ლუკოილ", re.I)),
    ("portal", re.compile(r"portal|პორტალ", re.I)),
    ("connect", re.compile(r"connect|კონექტ|ქონექთ", re.I)),
]

BRAND_DISPLAY = {
    "wissol": "Wissol",
    "socar": "Socar",
    "gulf": "Gulf",
    "rompetrol": "Rompetrol",
    "lukoil": "Lukoil",
    "portal": "Portal",
    "connect": "Connect",
}

BRAND_KA_CANONICAL = {
    "wissol": "ვისოლი",
    "socar": "სოკარი",
    "gulf": "გალფი",
    "rompetrol": "რომპეტროლი",
    "lukoil": "ლუკოილი",
    "portal": "პორტალი",
    "connect": "ქონექთი",
}

CYRILLIC_RE = re.compile(r"[\u0400-\u04FF]")
MOJIBAKE_RE = re.compile(r"áƒ|Ð[\x80-\xBF]|Ñ[\x80-\xBF]|Ã[\x80-\xBF]")


def repair_text(val):
    if not val:
        return ""
    s = str(val).strip()
    if MOJIBAKE_RE.search(s):
        for enc in ("cp1252", "latin-1"):
            try:
                fixed = s.encode(enc).decode("utf-8")
                if not MOJIBAKE_RE.search(fixed):
                    s = fixed.strip()
                    break
            except Exception:
                pass
    return re.sub(r"\s+", " ", s).strip()


def is_inside_georgia(lat, lng, name="", city="", addr=""):
    # Coarse Georgia envelope
    if not (41.04 <= lat <= 43.55 and 40.00 <= lng <= 46.75):
        return False
    # Exclude northern Caucasus (Russia: Sochi/Adler, Nalchik, Baksan, Nazran, Vladikavkaz)
    # Along the Greater Caucasus ridge, northern border runs roughly:
    # west of lng 42.0 up to ~43.40 (excluding Adler/Sochi at lng < 40.05 & lat > 43.39),
    # lng 42.0..43.8 max lat ~43.18, lng 43.8..45.2 max lat ~42.82, lng > 45.2 max lat ~42.55
    if lng < 40.15 and lat > 43.38:
        return False
    if 42.0 <= lng <= 43.9 and lat > 43.16:
        return False
    if 43.9 < lng <= 45.3 and lat > 42.84:
        return False
    if lng > 45.3 and lat > 42.55:
        return False
    # Reject entries whose name/city/address are purely Cyrillic (e.g., Russian Lukoil stations across border)
    blob = f"{name} {city} {addr}"
    if CYRILLIC_RE.search(blob) and not re.search(r"[\u10A0-\u10FF]", blob):
        return False
    return True


def clean_station_name(brand, raw_name):
    nm = repair_text(raw_name)
    if not nm or CYRILLIC_RE.search(nm):
        return BRAND_KA_CANONICAL.get(brand, BRAND_DISPLAY.get(brand, brand))
    # Normalize minor truncated brand variants like "ვისოლ", "გალფ+", "Wissol" -> clean Georgian brand name
    compact = re.sub(r"[\s+\-_.]+", "", nm).lower()
    if compact in ("ვისოლ", "ვისოლი", "wissol"):
        return "ვისოლი"
    if compact in ("სოკარ", "სოკარი", "socar"):
        return "სოკარი"
    if compact in ("გალფ", "გალფი", "gulf"):
        return "გალფი"
    if compact in ("რომპეტროლ", "რომპეტროლი", "rompetrol"):
        return "რომპეტროლი"
    if compact in ("ლუკოილ", "ლუკოილი", "lukoil"):
        return "ლუკოილი"
    if compact in ("პორტალ", "პორტალი", "portal"):
        return "პორტალი"
    if compact in ("ქონექთ", "ქონექთი", "კონექტ", "კონექტი", "connect"):
        return "ქონექთი"
    return nm[:64]


def haversine_m(lat1, lng1, lat2, lng2):
    r = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def match_brand(tags):
    blob = " ".join(
        str(tags.get(k, ""))
        for k in ("brand", "brand:ka", "brand:en", "name", "name:ka", "name:en", "operator")
    )
    for key, pat in BRAND_RULES:
        if pat.search(blob):
            return key
    return None


def fetch_overpass():
    for query in (QUERY_AREA, QUERY_BBOX):
        data = urllib.parse.urlencode({"data": query}).encode("utf-8")
        for url in OVERPASS_URLS:
            try:
                req = urllib.request.Request(
                    url,
                    data=data,
                    headers={"User-Agent": "GaragePRO-StationsSync/1.1 (+https://garagepro.pages.dev)"},
                    method="POST",
                )
                with urllib.request.urlopen(req, timeout=50) as resp:
                    if resp.status == 200:
                        payload = json.loads(resp.read().decode("utf-8"))
                        elems = payload.get("elements", [])
                        if len(elems) >= 40:
                            print(f"Fetched {len(elems)} OSM fuel elements from {url}")
                            return elems
            except Exception as exc:
                print(f"Overpass mirror failed ({url}): {exc}", file=sys.stderr)
    return None


def load_existing():
    if not os.path.exists(OUT_PATH):
        return []
    try:
        with open(OUT_PATH, "r", encoding="utf-8") as f:
            raw = json.load(f)
        items = raw.get("stations", []) if isinstance(raw, dict) else []
        cleaned = []
        for s in items:
            if not isinstance(s, dict):
                continue
            b = s.get("brand")
            if b not in BRAND_DISPLAY:
                continue
            lat = round(float(s.get("lat", 0)), 5)
            lng = round(float(s.get("lng", 0)), 5)
            name = clean_station_name(b, s.get("name", ""))
            addr = repair_text(s.get("address", ""))
            city = repair_text(s.get("city", ""))
            if not is_inside_georgia(lat, lng, name, city, addr):
                continue
            cleaned.append({
                "id": str(s.get("id") or f"cur_{b}_{lat}_{lng}"),
                "brand": b,
                "name": name[:64],
                "address": addr[:80],
                "city": city[:40],
                "lat": lat,
                "lng": lng,
                "self": bool(s.get("self")),
            })
        return cleaned
    except Exception:
        return []


def write_stations(parsed):
    parsed.sort(key=lambda x: (x["brand"], x.get("city", ""), x["lat"]))
    out = {
        "updatedAt": time.strftime("%Y-%m-%d"),
        "source": "OpenStreetMap Overpass (© OpenStreetMap contributors)",
        "count": len(parsed),
        "stations": parsed,
    }
    serialized = json.dumps(out, ensure_ascii=False, separators=(",", ":"))
    if MOJIBAKE_RE.search(serialized):
        raise ValueError("Refusing to write stations.json: mojibake pattern detected!")
    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, "w", encoding="utf-8", newline="\n") as f:
        f.write(serialized + "\n")

    counts = {}
    for p in parsed:
        counts[p["brand"]] = counts.get(p["brand"], 0) + 1
    print("Updated data/stations.json:", len(parsed), "stations", counts)


def main():
    repair_only = "--repair-local" in sys.argv
    existing = load_existing()
    if repair_only:
        if len(existing) < 20:
            print("Not enough local stations to repair.", file=sys.stderr)
            return 1
        write_stations(existing)
        return 0

    elems = fetch_overpass()
    if not elems:
        print("Overpass unavailable or rate-limited; keeping existing data/stations.json intact.")
        return 0

    curated_self = [s for s in existing if s.get("self") is True]
    curated_all = list(existing)

    parsed = []
    seen_coords = []
    for el in elems:
        tags = el.get("tags") or {}
        brand = match_brand(tags)
        if not brand:
            continue
        lat = el.get("lat") if "lat" in el else (el.get("center") or {}).get("lat")
        lng = el.get("lon") if "lon" in el else (el.get("center") or {}).get("lon")
        if lat is None or lng is None:
            continue
        lat = round(float(lat), 5)
        lng = round(float(lng), 5)

        street = repair_text(tags.get("addr:street:ka") or tags.get("addr:street") or "")
        house = repair_text(tags.get("addr:housenumber") or "")
        addr = (f"{street} {house}").strip() if street else ""
        city = repair_text(tags.get("addr:city:ka") or tags.get("addr:city") or tags.get("addr:suburb") or "")
        raw_name = tags.get("name:ka") or tags.get("name") or BRAND_KA_CANONICAL[brand]

        if not is_inside_georgia(lat, lng, raw_name, city, addr):
            continue

        # Deduplicate node+way pairs within 75m of the same brand
        if any(b == brand and haversine_m(lat, lng, la, ln) < 75 for b, la, ln in seen_coords):
            continue
        seen_coords.append((brand, lat, lng))

        name = clean_station_name(brand, raw_name)
        is_self = (
            str(tags.get("self_service", "")).lower() in ("yes", "only", "true")
            or str(tags.get("automated", "")).lower() in ("yes", "true")
            or bool(re.search(r"self|თვითმომს", str(raw_name), re.I))
        )
        # Preserve curated self-service flag if matched within 250m
        if not is_self:
            for cs in curated_self:
                if cs.get("brand") == brand and haversine_m(lat, lng, cs["lat"], cs["lng"]) <= 250:
                    is_self = True
                    if not addr and cs.get("address"):
                        addr = cs["address"]
                    if not city and cs.get("city"):
                        city = cs["city"]
                    break

        parsed.append({
            "id": f"osm_{el.get('type','n')[0]}{el.get('id')}",
            "brand": brand,
            "name": name[:64],
            "address": addr[:80],
            "city": city[:40],
            "lat": lat,
            "lng": lng,
            "self": bool(is_self),
        })

    # Keep any curated existing station not present within 350m (e.g., newer Portal/Connect self-service hubs)
    for cs in curated_all:
        b = cs.get("brand")
        if b not in BRAND_DISPLAY:
            continue
        if not any(p["brand"] == b and haversine_m(p["lat"], p["lng"], cs["lat"], cs["lng"]) <= 350 for p in parsed):
            parsed.append(cs)

    if len(parsed) < 20:
        print(f"Too few normalized stations ({len(parsed)}); keeping existing data/stations.json.")
        return 0

    write_stations(parsed)
    return 0


if __name__ == "__main__":
    sys.exit(main())
