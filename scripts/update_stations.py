#!/usr/bin/env python3
"""
Garage PRO — Monthly Georgia Fuel & EV Charging Stations Sync (OpenStreetMap Overpass API)
1) Normalizes 7 supported Georgian fuel brands into compact data/stations.json:
     wissol, socar, gulf, rompetrol, lukoil, portal, connect
2) Normalizes Georgian EV charging stations (amenity=charging_station) into data/ev-stations.json:
     mart_ev, espace, ev_power, ecocars, datene, electrify, other
Reuses is_inside_georgia, UTF-8 mojibake repair_text, and Cyrillic border filtering.
Safely preserves curated entries and exits 0 if Overpass is rate-limited.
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
EV_OUT_PATH = os.path.join(ROOT, "data", "ev-stations.json")
CAM_OUT_PATH = os.path.join(ROOT, "data", "cameras.json")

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

EV_QUERY_AREA = (
    '[out:json][timeout:45];'
    'area["ISO3166-1"="GE"]["admin_level"="2"]->.ge;'
    '('
    'node["amenity"="charging_station"](area.ge);'
    'way["amenity"="charging_station"](area.ge);'
    ');'
    'out center tags;'
)

EV_QUERY_BBOX = (
    '[out:json][timeout:45];'
    '('
    'node["amenity"="charging_station"](41.04,40.00,43.45,46.75);'
    'way["amenity"="charging_station"](41.04,40.00,43.45,46.75);'
    ');'
    'out center tags;'
)

CAM_QUERY_AREA = (
    '[out:json][timeout:45];'
    'area["ISO3166-1"="GE"]["admin_level"="2"]->.ge;'
    '('
    'node["highway"="speed_camera"](area.ge);'
    'node["enforcement"="maxspeed"](area.ge);'
    ');'
    'out tags;'
)

CAM_QUERY_BBOX = (
    '[out:json][timeout:45];'
    '('
    'node["highway"="speed_camera"](41.04,40.00,43.45,46.75);'
    'node["enforcement"="maxspeed"](41.04,40.00,43.45,46.75);'
    ');'
    'out tags;'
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

EV_NETWORK_RULES = [
    ("mart_ev", re.compile(r"mart[\s\-_]*ev|\bmart\b.*charg|მარტ[\s\-]*ev", re.I)),
    ("espace", re.compile(r"e[\s\-_]*space|ი[\s\-]*სპეის|ისფეის", re.I)),
    ("ev_power", re.compile(r"ev[\s\-_]*power|ივი[\s\-]*ფაუერ", re.I)),
    ("ecocars", re.compile(r"eco[\s\-_]*cars|ეკო[\s\-]*ქარს|ეკოქარს", re.I)),
    ("datene", re.compile(r"da[\s\-_]*tene|და[\s\-]*ტენე|დატენე", re.I)),
    ("electrify", re.compile(r"electrify|ელექტრიფაი", re.I)),
]

EV_NETWORK_DISPLAY = {
    "mart_ev": "mart EV",
    "espace": "E-Space",
    "ev_power": "EV Power",
    "ecocars": "EcoCars",
    "datene": "Da-Tene",
    "electrify": "Electrify Georgia",
    "other": "დამუხტვის სადგური",
}

VALID_EV_NETWORKS = set(EV_NETWORK_DISPLAY.keys())

CYRILLIC_RE = re.compile(r"[\u0400-\u04FF]")
FOREIGN_SCRIPT_RE = re.compile(r"[\u0130\u0131\u015E\u015F\u011E\u011F\u0259\u018F\u0530-\u058F]")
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
    if not (41.05 <= lat <= 43.55 and 40.00 <= lng <= 46.72):
        return False
    # Exclude northern Caucasus (Russia: Sochi/Adler, Nalchik, Baksan, Nazran, Vladikavkaz)
    if lng < 40.15 and lat > 43.38:
        return False
    if 42.0 <= lng <= 43.9 and lat > 43.16:
        return False
    if 43.9 < lng <= 45.3 and lat > 42.84:
        return False
    if lng > 45.3 and lat > 42.55:
        return False
    # Exclude southern & eastern borders (Turkey: Hopa/Kemalpasa/Artvin/Posof/Ardahan, Armenia, Azerbaijan: Qazakh/Zaqatala)
    if lng < 41.55 and lat < 41.521:
        return False
    if 41.55 <= lng < 43.45 and lat < 41.15:
        return False
    if 43.45 <= lng <= 45.02 and lat < 41.18:
        return False
    if lng > 45.02 and lat < 41.36:
        return False
    if lng > 46.40 and lat < 41.80:
        return False
    # Reject entries whose name/city/address are purely Cyrillic or contain Turkish/Azeri/Armenian script
    blob = f"{name} {city} {addr}"
    if CYRILLIC_RE.search(blob) and not re.search(r"[\u10A0-\u10FF]", blob):
        return False
    if FOREIGN_SCRIPT_RE.search(blob):
        return False
    return True


def clean_station_name(brand, raw_name):
    nm = repair_text(raw_name)
    if not nm or CYRILLIC_RE.search(nm):
        return BRAND_KA_CANONICAL.get(brand, BRAND_DISPLAY.get(brand, brand))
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


def match_ev_network(tags):
    blob = " ".join(
        str(tags.get(k, ""))
        for k in ("network", "operator", "brand", "brand:ka", "brand:en", "name", "name:ka", "name:en")
    )
    for key, pat in EV_NETWORK_RULES:
        if pat.search(blob):
            return key
    return "other"


def parse_power_kw(tags):
    candidates = []
    for k, v in tags.items():
        lk = str(k).lower()
        if lk in ("maxpower", "power", "capacity:power") or lk.endswith(":output"):
            for m in re.finditer(r"(\d+(?:\.\d+)?)\s*(kw|კვტ|w)?", str(v), re.I):
                try:
                    num = float(m.group(1))
                    unit = (m.group(2) or "kw").lower()
                    if unit == "w" and num >= 1000:
                        num = num / 1000.0
                    if 2.0 <= num <= 500.0:
                        candidates.append(num)
                except Exception:
                    pass
    if not candidates:
        return None
    best = max(candidates)
    return int(round(best)) if abs(best - round(best)) < 0.05 else round(best, 1)


def parse_ev_connectors_and_type(tags, power_kw):
    connectors = []
    has_ac = False
    has_dc = False

    def add_conn(label):
        if label not in connectors:
            connectors.append(label)

    for k, v in tags.items():
        lk = str(k).lower()
        lv = str(v).lower().strip()
        if not lk.startswith("socket:") or lk.endswith(":output") or lk.endswith(":current") or lk.endswith(":voltage"):
            continue
        if lv in ("0", "no", "false"):
            continue
        if "type2_combo" in lk or "ccs" in lk:
            add_conn("CCS2")
            has_dc = True
        elif "chademo" in lk:
            add_conn("CHAdeMO")
            has_dc = True
        elif "gb_t" in lk or "gbt" in lk:
            add_conn("GB/T")
            if "dc" in lk or (power_kw is not None and power_kw >= 30):
                has_dc = True
            elif "ac" in lk:
                has_ac = True
            else:
                has_dc = True
        elif "tesla" in lk or "nacs" in lk:
            add_conn("Tesla")
            has_dc = True
        elif "type2" in lk:
            add_conn("Type 2")
            has_ac = True
        elif "type1" in lk or "j1772" in lk:
            add_conn("Type 1")
            has_ac = True
        elif "schuko" in lk:
            add_conn("Schuko")
            has_ac = True

    blob = " ".join(str(tags.get(k, "")) for k in ("name", "description", "charging_station:output", "current")).lower()
    if re.search(r"\bdc\b|fast|rapid|supercharg|სწრაფი", blob):
        has_dc = True
    if re.search(r"\bac\b", blob):
        has_ac = True
    if power_kw is not None:
        if power_kw >= 40:
            has_dc = True
        elif power_kw <= 22 and not has_dc:
            has_ac = True

    if has_ac and has_dc:
        ctype = "both"
    elif has_dc:
        ctype = "dc"
    else:
        ctype = "ac"

    return connectors, ctype


def clean_ev_name(network, raw_name):
    nm = repair_text(raw_name)
    if not nm or CYRILLIC_RE.search(nm):
        return EV_NETWORK_DISPLAY.get(network, "დამუხტვის სადგური")
    return nm[:64]


def fetch_overpass(queries, min_elems, label):
    for query in queries:
        data = urllib.parse.urlencode({"data": query}).encode("utf-8")
        for url in OVERPASS_URLS:
            try:
                req = urllib.request.Request(
                    url,
                    data=data,
                    headers={"User-Agent": "GaragePRO-StationsSync/1.2 (+https://garagepro.pages.dev)"},
                    method="POST",
                )
                with urllib.request.urlopen(req, timeout=50) as resp:
                    if resp.status == 200:
                        payload = json.loads(resp.read().decode("utf-8"))
                        elems = payload.get("elements", [])
                        if len(elems) >= min_elems:
                            print(f"Fetched {len(elems)} OSM {label} elements from {url}")
                            return elems
            except Exception as exc:
                print(f"Overpass mirror failed for {label} ({url}): {exc}", file=sys.stderr)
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


def load_existing_ev():
    if not os.path.exists(EV_OUT_PATH):
        return []
    try:
        with open(EV_OUT_PATH, "r", encoding="utf-8") as f:
            raw = json.load(f)
        items = raw.get("stations", []) if isinstance(raw, dict) else []
        cleaned = []
        for s in items:
            if not isinstance(s, dict):
                continue
            net = str(s.get("network") or "other")
            if net not in VALID_EV_NETWORKS:
                net = "other"
            lat = round(float(s.get("lat", 0)), 5)
            lng = round(float(s.get("lng", 0)), 5)
            name = clean_ev_name(net, s.get("name", ""))
            addr = repair_text(s.get("address", ""))
            city = repair_text(s.get("city", ""))
            if not is_inside_georgia(lat, lng, name, city, addr):
                continue
            ctype = str(s.get("chargerType") or "ac").lower()
            if ctype not in ("ac", "dc", "both"):
                ctype = "ac"
            pkw = s.get("powerKw")
            if pkw is not None:
                try:
                    pkw = float(pkw)
                    pkw = int(round(pkw)) if abs(pkw - round(pkw)) < 0.05 else round(pkw, 1)
                except Exception:
                    pkw = None
            raw_conns = s.get("connectors")
            conns = [repair_text(c) for c in raw_conns if repair_text(c)] if isinstance(raw_conns, list) else []
            cleaned.append({
                "id": str(s.get("id") or f"cur_ev_{net}_{lat}_{lng}"),
                "network": net,
                "name": name[:64],
                "address": addr[:80],
                "city": city[:40],
                "lat": lat,
                "lng": lng,
                "chargerType": ctype,
                "powerKw": pkw,
                "connectors": conns,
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


def write_ev_stations(parsed):
    parsed.sort(key=lambda x: (x["network"], x.get("city", ""), x["lat"]))
    out = {
        "updatedAt": time.strftime("%Y-%m-%d"),
        "source": "OpenStreetMap Overpass (© OpenStreetMap contributors)",
        "count": len(parsed),
        "stations": parsed,
    }
    serialized = json.dumps(out, ensure_ascii=False, separators=(",", ":"))
    if MOJIBAKE_RE.search(serialized):
        raise ValueError("Refusing to write ev-stations.json: mojibake pattern detected!")
    os.makedirs(os.path.dirname(EV_OUT_PATH), exist_ok=True)
    with open(EV_OUT_PATH, "w", encoding="utf-8", newline="\n") as f:
        f.write(serialized + "\n")

    counts = {}
    for p in parsed:
        counts[p["network"]] = counts.get(p["network"], 0) + 1
    print("Updated data/ev-stations.json:", len(parsed), "EV stations", counts)


def sync_fuel_stations(repair_only=False):
    existing = load_existing()
    if repair_only:
        if len(existing) < 20:
            print("Not enough local fuel stations to repair.", file=sys.stderr)
            return 1
        write_stations(existing)
        return 0

    elems = fetch_overpass((QUERY_AREA, QUERY_BBOX), 40, "fuel")
    if not elems:
        print("Overpass unavailable or rate-limited for fuel; keeping existing data/stations.json intact.")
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

        if any(b == brand and haversine_m(lat, lng, la, ln) < 75 for b, la, ln in seen_coords):
            continue
        seen_coords.append((brand, lat, lng))

        name = clean_station_name(brand, raw_name)
        is_self = (
            str(tags.get("self_service", "")).lower() in ("yes", "only", "true")
            or str(tags.get("automated", "")).lower() in ("yes", "true")
            or bool(re.search(r"self|თვითმომს", str(raw_name), re.I))
        )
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

    for cs in curated_all:
        b = cs.get("brand")
        if b not in BRAND_DISPLAY:
            continue
        if not any(p["brand"] == b and haversine_m(p["lat"], p["lng"], cs["lat"], cs["lng"]) <= 350 for p in parsed):
            parsed.append(cs)

    if len(parsed) < 20:
        print(f"Too few normalized fuel stations ({len(parsed)}); keeping existing data/stations.json.")
        return 0

    write_stations(parsed)
    return 0


def sync_ev_stations(repair_only=False):
    existing = load_existing_ev()
    if repair_only:
        if len(existing) < 5:
            print("Not enough local EV stations to repair.", file=sys.stderr)
            return 1
        write_ev_stations(existing)
        return 0

    elems = fetch_overpass((EV_QUERY_AREA, EV_QUERY_BBOX), 5, "EV charging")
    if not elems:
        print("Overpass unavailable or rate-limited for EV; keeping existing data/ev-stations.json intact.")
        return 0

    curated_all = list(existing)
    parsed = []
    seen_coords = []

    for el in elems:
        tags = el.get("tags") or {}
        lat = el.get("lat") if "lat" in el else (el.get("center") or {}).get("lat")
        lng = el.get("lon") if "lon" in el else (el.get("center") or {}).get("lon")
        if lat is None or lng is None:
            continue
        lat = round(float(lat), 5)
        lng = round(float(lng), 5)

        network = match_ev_network(tags)
        street = repair_text(tags.get("addr:street:ka") or tags.get("addr:street") or "")
        house = repair_text(tags.get("addr:housenumber") or "")
        addr = (f"{street} {house}").strip() if street else ""
        city = repair_text(tags.get("addr:city:ka") or tags.get("addr:city") or tags.get("addr:suburb") or "")
        raw_name = tags.get("name:ka") or tags.get("name") or tags.get("operator") or EV_NETWORK_DISPLAY[network]

        if not is_inside_georgia(lat, lng, raw_name, city, addr):
            continue

        if any(n == network and haversine_m(lat, lng, la, ln) < 65 for n, la, ln in seen_coords):
            continue
        seen_coords.append((network, lat, lng))

        power_kw = parse_power_kw(tags)
        connectors, ctype = parse_ev_connectors_and_type(tags, power_kw)
        name = clean_ev_name(network, raw_name)

        # Enrich OSM entries with curated metadata if matched within 180m
        for cs in curated_all:
            if haversine_m(lat, lng, cs["lat"], cs["lng"]) <= 180 and (cs["network"] == network or network == "other"):
                if network == "other" and cs["network"] != "other":
                    network = cs["network"]
                if not addr and cs.get("address"):
                    addr = cs["address"]
                if not city and cs.get("city"):
                    city = cs["city"]
                if power_kw is None and cs.get("powerKw") is not None:
                    power_kw = cs["powerKw"]
                if not connectors and cs.get("connectors"):
                    connectors = list(cs["connectors"])
                break

        parsed.append({
            "id": f"osm_ev_{el.get('type','n')[0]}{el.get('id')}",
            "network": network,
            "name": name[:64],
            "address": addr[:80],
            "city": city[:40],
            "lat": lat,
            "lng": lng,
            "chargerType": ctype,
            "powerKw": power_kw,
            "connectors": connectors,
        })

    # Preserve curated Georgian EV hubs not present within 250m
    for cs in curated_all:
        if not any(
            haversine_m(p["lat"], p["lng"], cs["lat"], cs["lng"]) <= 250
            and (p["network"] == cs["network"] or cs["network"] == "other")
            for p in parsed
        ):
            parsed.append(cs)

    if len(parsed) < 10:
        print(f"Too few normalized EV stations ({len(parsed)}); keeping existing data/ev-stations.json.")
        return 0

    write_ev_stations(parsed)
    return 0


def load_existing_cameras():
    if not os.path.exists(CAM_OUT_PATH):
        return []
    try:
        with open(CAM_OUT_PATH, "r", encoding="utf-8") as f:
            raw = json.load(f)
        items = raw.get("cameras", []) if isinstance(raw, dict) else []
        cleaned = []
        for c in items:
            if not isinstance(c, dict):
                continue
            lat = round(float(c.get("lat", 0)), 5)
            lng = round(float(c.get("lng", 0)), 5)
            road_ka = repair_text(c.get("roadKa", ""))
            road_en = repair_text(c.get("roadEn", ""))
            city = repair_text(c.get("city", ""))
            if not is_inside_georgia(lat, lng, road_ka, city, road_en):
                continue
            ctype = "section" if str(c.get("type", "")).lower() == "section" else "fixed"
            try:
                limit = int(round(float(c.get("limit", 60))))
            except Exception:
                limit = 60
            limit = max(30, min(130, limit))
            rec = {
                "id": str(c.get("id") or f"cam_{lat}_{lng}"),
                "type": ctype,
                "limit": limit,
                "lat": lat,
                "lng": lng,
                "roadKa": (road_ka or road_en or "სიჩქარის კამერა")[:72],
                "roadEn": (road_en or road_ka or "Speed Camera")[:72],
                "city": city[:40],
            }
            if ctype == "section" and c.get("endLat") is not None and c.get("endLng") is not None:
                rec["endLat"] = round(float(c["endLat"]), 5)
                rec["endLng"] = round(float(c["endLng"]), 5)
                if c.get("lengthKm") is not None:
                    rec["lengthKm"] = round(float(c["lengthKm"]), 1)
                raw_pts = c.get("pts")
                if isinstance(raw_pts, list) and len(raw_pts) >= 2:
                    clean_pts = []
                    for pt in raw_pts:
                        if isinstance(pt, (list, tuple)) and len(pt) >= 2:
                            plat = round(float(pt[0]), 5)
                            plng = round(float(pt[1]), 5)
                            if is_inside_georgia(plat, plng):
                                clean_pts.append([plat, plng])
                    if len(clean_pts) >= 2:
                        rec["pts"] = clean_pts
            cleaned.append(rec)
        return cleaned
    except Exception:
        return []


def write_cameras(parsed):
    parsed.sort(key=lambda x: (0 if x.get("type") == "section" else 1, x.get("city", ""), x["lat"]))
    out = {
        "updatedAt": time.strftime("%Y-%m-%d"),
        "source": "OpenStreetMap Overpass + Georgia Safety Corridors (© OpenStreetMap contributors)",
        "count": len(parsed),
        "cameras": parsed,
    }
    serialized = json.dumps(out, ensure_ascii=False, separators=(",", ":"))
    if MOJIBAKE_RE.search(serialized):
        raise ValueError("Refusing to write cameras.json: mojibake pattern detected!")
    os.makedirs(os.path.dirname(CAM_OUT_PATH), exist_ok=True)
    with open(CAM_OUT_PATH, "w", encoding="utf-8", newline="\n") as f:
        f.write(serialized + "\n")
    print("Updated data/cameras.json:", len(parsed), "cameras")


def sync_cameras(repair_only=False):
    existing = load_existing_cameras()
    if repair_only:
        if len(existing) < 5:
            print("Not enough local cameras to repair.", file=sys.stderr)
            return 1
        write_cameras(existing)
        return 0

    elems = fetch_overpass((CAM_QUERY_AREA, CAM_QUERY_BBOX), 3, "speed cameras")
    if not elems:
        print("Overpass unavailable or rate-limited for cameras; keeping existing data/cameras.json intact.")
        return 0

    curated_sections = [c for c in existing if c.get("type") == "section"]
    curated_fixed = [c for c in existing if c.get("type") != "section"]
    parsed = list(curated_sections)
    seen = [(c["lat"], c["lng"]) for c in parsed]

    for el in elems:
        tags = el.get("tags") or {}
        lat = el.get("lat")
        lng = el.get("lon")
        if lat is None or lng is None:
            continue
        lat = round(float(lat), 5)
        lng = round(float(lng), 5)
        raw_name = repair_text(tags.get("name:ka") or tags.get("name") or tags.get("ref") or "")
        city = repair_text(tags.get("addr:city:ka") or tags.get("addr:city") or "")
        if not is_inside_georgia(lat, lng, raw_name, city, ""):
            continue
        if any(haversine_m(lat, lng, la, ln) < 120 for la, ln in seen):
            continue
        seen.append((lat, lng))
        raw_spd = str(tags.get("maxspeed") or tags.get("speed") or "")
        m_spd = re.search(r"(\d{2,3})", raw_spd)
        limit = int(m_spd.group(1)) if m_spd else 60
        limit = max(30, min(110, limit))
        road_ka = raw_name if raw_name and not CYRILLIC_RE.search(raw_name) else "სიჩქარის კამერა"
        road_en = repair_text(tags.get("name:en") or "") or (road_ka if not re.search(r"[\u10A0-\u10FF]", road_ka) else "Speed Camera")
        parsed.append({
            "id": f"osm_cam_{el.get('id')}",
            "type": "fixed",
            "limit": limit,
            "lat": lat,
            "lng": lng,
            "roadKa": road_ka[:72],
            "roadEn": road_en[:72],
            "city": city[:40],
        })

    for cf in curated_fixed:
        if not any(p.get("type") == "fixed" and haversine_m(p["lat"], p["lng"], cf["lat"], cf["lng"]) <= 220 for p in parsed):
            parsed.append(cf)

    if len(parsed) < 15:
        print(f"Too few normalized cameras ({len(parsed)}); keeping existing data/cameras.json.")
        return 0

    write_cameras(parsed)
    return 0


def main():
    repair_only = "--repair-local" in sys.argv
    rc_fuel = sync_fuel_stations(repair_only=repair_only)
    rc_ev = sync_ev_stations(repair_only=repair_only)
    rc_cam = sync_cameras(repair_only=repair_only)
    return 0 if (rc_fuel == 0 and rc_ev == 0 and rc_cam == 0) else 1


if __name__ == "__main__":
    sys.exit(main())
