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

QUERY = (
    '[out:json][timeout:45];'
    '('
    'node["amenity"="fuel"](41.0,40.0,43.6,46.8);'
    'way["amenity"="fuel"](41.0,40.0,43.6,46.8);'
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
    ("connect", re.compile(r"connect|კონექტ", re.I)),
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
    data = urllib.parse.urlencode({"data": QUERY}).encode("utf-8")
    for url in OVERPASS_URLS:
        try:
            req = urllib.request.Request(
                url,
                data=data,
                headers={"User-Agent": "GaragePRO-StationsSync/1.0 (+https://garagepro.pages.dev)"},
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
        raw = json.load(open(OUT_PATH, "r", encoding="utf-8"))
        return raw.get("stations", []) if isinstance(raw, dict) else []
    except Exception:
        return []


def main():
    existing = load_existing()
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

        # Deduplicate node+way pairs within 75m of the same brand
        if any(b == brand and haversine_m(lat, lng, la, ln) < 75 for b, la, ln in seen_coords):
            continue
        seen_coords.append((brand, lat, lng))

        street = tags.get("addr:street:ka") or tags.get("addr:street") or ""
        house = tags.get("addr:housenumber") or ""
        addr = (f"{street} {house}").strip()
        city = tags.get("addr:city:ka") or tags.get("addr:city") or tags.get("addr:suburb") or ""
        name = tags.get("name:ka") or tags.get("name") or BRAND_DISPLAY[brand]

        is_self = (
            str(tags.get("self_service", "")).lower() in ("yes", "only", "true")
            or str(tags.get("automated", "")).lower() in ("yes", "true")
            or bool(re.search(r"self|თვითმომს", str(name), re.I))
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

    parsed.sort(key=lambda x: (x["brand"], x.get("city", ""), x["lat"]))
    out = {
        "updatedAt": time.strftime("%Y-%m-%d"),
        "source": "OpenStreetMap Overpass + Garage PRO Curated Self-Service",
        "count": len(parsed),
        "stations": parsed,
    }
    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
        f.write("\n")

    counts = {}
    for p in parsed:
        counts[p["brand"]] = counts.get(p["brand"], 0) + 1
    print("Updated data/stations.json:", len(parsed), "stations", counts)
    return 0


if __name__ == "__main__":
    sys.exit(main())
