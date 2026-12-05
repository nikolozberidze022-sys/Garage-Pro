#!/usr/bin/env python3
"""
Garage PRO — Daily Georgian Fuel Prices & Real Self-Service Tariff Updater
Zero External Dependencies.
Fetches both standard prices (all 7 networks) and real per-station self-service
tariffs (Connect, Portal, Gulf, Wissol) and updates data/prices.json safely.
"""

import json
import os
import re
import urllib.request
from datetime import datetime, timedelta, timezone

PRICES_PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "prices.json")
STD_SOURCE_URL = "https://fixup.ge/fuel-importers"
SELF_SOURCE_URL = "https://fixup.ge/fuel-prices/self-service"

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
            "User-Agent": "Mozilla/5.0 (compatible; GaragePRO-PriceSync/1.1)",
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


def detect_grade(product_name: str) -> str | None:
    low = product_name.lower()
    if "სუპერ" in product_name:
        return "sup"
    if "პრემიუმ" in product_name:
        return "prem"
    if "რეგულარ" in product_name:
        return "reg"
    if "დიზელ" in product_name:
        return "diesel"
    if "lpg" in low or "თხევადი გაზი" in product_name:
        return "lpg"
    return None


def parse_fixup_standard(lines: list[str]) -> dict[str, dict[str, float]]:
    parsed: dict[str, dict[str, float]] = {}
    start_idx = 0
    for i, ln in enumerate(lines):
        if "ფასები კომპანიების მიხედვით" in ln:
            start_idx = i
            break

    section = lines[start_idx : start_idx + 450]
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
            price_val = None
            for offset in (1, 2):
                if i + offset < len(section) and re.fullmatch(r"\d\.\d{2}", section[i + offset]):
                    val = float(section[i + offset])
                    if 1.0 <= val <= 9.5:
                        price_val = val
                        break

            if price_val is not None:
                grade = detect_grade(ln)
                if grade:
                    if grade == "diesel" and "diesel" in parsed[current_id]:
                        parsed[current_id]["diesel"] = min(parsed[current_id]["diesel"], price_val)
                    elif grade not in parsed[current_id]:
                        parsed[current_id][grade] = price_val
        i += 1

    return parsed


def parse_fixup_self_service(lines: list[str]) -> dict[str, dict[str, float]]:
    """
    Parses the full product comparison table on fixup.ge/fuel-prices/self-service:
      Company | Product | Std Price | Self-Service Price | Timestamp | Source
    """
    parsed: dict[str, dict[str, float]] = {}
    start_idx = 0
    for i, ln in enumerate(lines):
        if "თვითმომსახურება, ₾/ლ" in ln:
            start_idx = i + 1
            break

    if start_idx == 0:
        return parsed

    name_to_id = {v.lower(): k for k, v in STATION_NAMES.items()}
    section = lines[start_idx : start_idx + 500]
    i = 0
    while i < len(section) - 3:
        low = section[i].lower()
        if low in name_to_id:
            st_id = name_to_id[low]
            prod = section[i + 1]
            std_s = section[i + 2]
            self_s = section[i + 3]
            if re.fullmatch(r"\d\.\d{2}", std_s) and re.fullmatch(r"\d\.\d{2}", self_s):
                std_v = float(std_s)
                self_v = float(self_s)
                grade = detect_grade(prod)
                if grade and grade != "lpg" and 1.0 <= self_v <= std_v <= 9.5:
                    parsed.setdefault(st_id, {})
                    if grade == "diesel" and "diesel" in parsed[st_id]:
                        parsed[st_id]["diesel"] = min(parsed[st_id]["diesel"], self_v)
                    elif grade not in parsed[st_id]:
                        parsed[st_id][grade] = round(self_v, 2)
                i += 4
                continue
        i += 1

    return parsed


def main() -> None:
    with open(PRICES_PATH, "r", encoding="utf-8") as f:
        data = json.load(f)

    fresh_std: dict[str, dict[str, float]] = {}
    fresh_self: dict[str, dict[str, float]] = {}

    try:
        std_html = fetch_html(STD_SOURCE_URL)
        fresh_std = parse_fixup_standard(html_to_lines(std_html))
    except Exception as exc:
        print(f"Warning: could not fetch standard prices ({exc})")

    try:
        self_html = fetch_html(SELF_SOURCE_URL)
        fresh_self = parse_fixup_self_service(html_to_lines(self_html))
    except Exception as exc:
        print(f"Warning: could not fetch self-service prices ({exc})")

    if len(fresh_std) < 4:
        print(f"Parsed too few standard stations ({len(fresh_std)}); keeping previous data/prices.json intact.")
        return

    updated_count = 0
    for st in data.get("stations", []):
        st_id = st.get("id")
        if st_id in fresh_std:
            for grade, val in fresh_std[st_id].items():
                if 1.0 <= val <= 9.5 and st["prices"].get(grade) != val:
                    st["prices"][grade] = round(val, 2)
                    updated_count += 1

        if st_id in fresh_self and fresh_self[st_id]:
            existing_self = st.get("selfPrices") if isinstance(st.get("selfPrices"), dict) else {}
            for grade, val in fresh_self[st_id].items():
                if 1.0 <= val <= 9.5 and existing_self.get(grade) != val:
                    existing_self[grade] = round(val, 2)
                    updated_count += 1
            st["selfPrices"] = existing_self

    tbilisi_tz = timezone(timedelta(hours=4))
    now_str = datetime.now(tbilisi_tz).strftime("%Y-%m-%d %H:%M")

    data["updatedAt"] = now_str
    data["source"] = "ავტომატური ყოველდღიური განახლება (სტანდარტული + თვითმომსახურება)"
    with open(PRICES_PATH, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")

    print(
        f"Prices synced successfully ({len(fresh_std)} std stations, {len(fresh_self)} self-service stations, "
        f"{updated_count} values changed) at {now_str}"
    )


if __name__ == "__main__":
    main()
