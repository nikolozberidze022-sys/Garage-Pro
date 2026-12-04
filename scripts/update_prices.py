#!/usr/bin/env python3
"""
Garage PRO — Daily Georgian Fuel Prices Updater (Zero External Dependencies)
Fetches current public prices for Georgia's Top 7 fuel networks and updates
data/prices.json safely, keeping prior prices as fallback for any missing value.
"""

import json
import os
import re
import urllib.request
from datetime import datetime, timedelta, timezone

PRICES_PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "prices.json")
SOURCE_URL = "https://fixup.ge/fuel-importers"

STATION_NAMES = {
    "portal": "Portal",
    "connect": "Connect",
    "rompetrol": "Rompetrol",
    "gulf": "Gulf",
    "socar": "Socar",
    "wissol": "Wissol",
    "lukoil": "Lukoil",
}


def fetch_html(url: str) -> str:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "Mozilla/5.0 (compatible; GaragePRO-PriceSync/1.0)",
            "Accept-Language": "ka,en;q=0.8",
        },
    )
    with urllib.request.urlopen(req, timeout=20) as resp:
        return resp.read().decode("utf-8", errors="ignore")


def html_to_lines(html: str) -> list[str]:
    clean = re.sub(r"<script[\s\S]*?</script>", " ", html, flags=re.I)
    clean = re.sub(r"<style[\s\S]*?</style>", " ", clean, flags=re.I)
    clean = re.sub(r"<[^>]+>", "\n", clean)
    return [line.strip() for line in clean.splitlines() if line.strip()]


def parse_fixup_lines(lines: list[str]) -> dict[str, dict[str, float]]:
    parsed: dict[str, dict[str, float]] = {}
    start_idx = 0
    for i, ln in enumerate(lines):
        if "ფასები კომპანიების მიხედვით" in ln:
            start_idx = i
            break

    section = lines[start_idx : start_idx + 400]
    current_id = None
    name_to_id = {v.lower(): k for k, v in STATION_NAMES.items()}

    i = 0
    while i < len(section):
        ln = section[i]
        low = ln.lower()

        if "ყველა პროდუქტის ფასები" in ln:
            break

        if low in name_to_id:
            current_id = name_to_id[low]
            parsed.setdefault(current_id, {})
            i += 1
            continue

        if low == "neogas":
            current_id = None
            i += 1
            continue

        if current_id:
            # Look ahead up to 2 lines for a price like 4.20
            price_val = None
            for offset in (1, 2):
                if i + offset < len(section) and re.fullmatch(r"\d\.\d{2}", section[i + offset]):
                    val = float(section[i + offset])
                    if 1.0 <= val <= 9.5:
                        price_val = val
                        break

            if price_val is not None:
                grade = None
                if "სუპერ" in ln:
                    grade = "sup"
                elif "პრემიუმ" in ln:
                    grade = "prem"
                elif "რეგულარ" in ln:
                    grade = "reg"
                elif "დიზელ" in ln:
                    grade = "diesel"
                elif "lpg" in low or "თხევადი გაზი" in ln:
                    grade = "lpg"

                if grade:
                    # Prefer the lower standard Euro Diesel if multiple diesel tiers exist
                    if grade == "diesel" and "diesel" in parsed[current_id]:
                        parsed[current_id]["diesel"] = min(parsed[current_id]["diesel"], price_val)
                    elif grade not in parsed[current_id]:
                        parsed[current_id][grade] = price_val
        i += 1

    return parsed


def main() -> None:
    with open(PRICES_PATH, "r", encoding="utf-8") as f:
        data = json.load(f)

    try:
        html = fetch_html(SOURCE_URL)
        lines = html_to_lines(html)
        fresh = parse_fixup_lines(lines)
    except Exception as exc:
        print(f"Warning: could not fetch remote prices ({exc}); keeping existing prices.json")
        return

    updated_count = 0
    for st in data.get("stations", []):
        st_id = st.get("id")
        if st_id in fresh:
            for grade, val in fresh[st_id].items():
                if 1.0 <= val <= 9.5:
                    if st["prices"].get(grade) != val:
                        st["prices"][grade] = round(val, 2)
                        updated_count += 1

    tbilisi_tz = timezone(timedelta(hours=4))
    now_str = datetime.now(tbilisi_tz).strftime("%Y-%m-%d %H:%M")

    if len(fresh) >= 4:
        data["updatedAt"] = now_str
        data["source"] = "ავტომატური ყოველდღიური განახლება"
        with open(PRICES_PATH, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
            f.write("\n")
        print(f"Prices synced successfully ({len(fresh)} stations parsed, {updated_count} values changed) at {now_str}")
    else:
        print(f"Parsed too few stations ({len(fresh)}); keeping previous data/prices.json intact.")


if __name__ == "__main__":
    main()
