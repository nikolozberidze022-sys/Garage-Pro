#!/usr/bin/env python3
"""
Garage PRO — Multi-Source Official Georgian Fuel Prices & Self-Service Updater
Zero External Dependencies (Python 3 stdlib only).

Sources (layered for maximum accuracy):
  1. PricesHub.ge structured table (all 7 networks: data-std + data-self tariffs)
  2. Direct Official First-Party Overrides:
     - Socar Official (sgp.ge)
     - Lukoil Official (lukoil.ge)
     - Wissol Official API (api.wissol.ge)
     - Rompetrol Official (rompetrol.ge — both standard & self-service!)
     - Portal Official (portal.com.ge)
"""

import json
import os
import re
import urllib.request
from datetime import datetime, timedelta, timezone

PRICES_PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "prices.json")

UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36"
)


def fetch_text(url: str, timeout: int = 15) -> str:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": UA,
            "Accept": "text/html,application/json,application/xhtml+xml,*/*;q=0.8",
            "Accept-Language": "ka,en-US;q=0.9,en;q=0.8",
        },
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read().decode("utf-8", errors="ignore")


def html_to_lines(html: str) -> list[str]:
    clean = re.sub(r"<script[\s\S]*?</script>", " ", html, flags=re.I)
    clean = re.sub(r"<style[\s\S]*?</style>", " ", clean, flags=re.I)
    clean = re.sub(r"<[^>]+>", "\n", clean)
    return [ln.strip() for ln in clean.splitlines() if ln.strip()]


def detect_grade(name: str) -> str | None:
    low = name.lower()
    # Strictly ignore CNG (ბუნებრივი აირი) so it never overwrites LPG (თხევადი გაზი)
    if "ბუნებრივი" in name or "cng" in low:
        return None
    if "lpg" in low or "თხევადი გაზი" in name or "თხევადი აირი" in name:
        return "lpg"
    if "100" in low and "super" in low:
        return None
    if "a1 სუპერ" in low:
        return None
    if "სუპერ" in name or "super" in low:
        return "sup"
    if "პრემიუმ" in name or "premium" in low:
        return "prem"
    if "რეგულარ" in name or "regular" in low:
        return "reg"
    if "დიზელ" in name or "diesel" in low:
        return "diesel"
    return None


def put_grade(dest: dict[str, float], grade: str, val: float) -> None:
    if not (1.0 <= val <= 9.5):
        return
    val = round(val, 2)
    if grade == "diesel" and "diesel" in dest:
        dest["diesel"] = min(dest["diesel"], val)
    elif grade not in dest:
        dest[grade] = val


def parse_priceshub(html: str) -> tuple[dict[str, dict[str, float]], dict[str, dict[str, float]]]:
    std_map: dict[str, dict[str, float]] = {}
    self_map: dict[str, dict[str, float]] = {}

    ka_to_id = {
        "სოკარი": "socar",
        "გალფი": "gulf",
        "ვისოლი": "wissol",
        "რომპეტროლი": "rompetrol",
        "პორტალი": "portal",
        "ქონექთი": "connect",
        "ლუკოილი": "lukoil",
    }

    hdr_re = re.compile(
        r"<h3[^>]*>\s*(სოკარი|გალფი|ვისოლი|რომპეტროლი|პორტალი|ქონექთი|ლუკოილი|ნეოგაზი)\s*</h3>",
        re.I,
    )
    matches = list(hdr_re.finditer(html))
    row_re = re.compile(
        r"<tr[^>]*>\s*<td[^>]*>([^<]+)</td>\s*<td[^>]*>[^<]*</td>\s*<td[^>]*fuel-price-cell[^>]*>",
        re.I,
    )

    for idx, m in enumerate(matches):
        ka_name = m.group(1).strip()
        st_id = ka_to_id.get(ka_name)
        if not st_id:
            continue
        start = m.end()
        end = matches[idx + 1].start() if idx + 1 < len(matches) else min(len(html), start + 8000)
        chunk = html[start:end]

        st_std: dict[str, float] = {}
        st_self: dict[str, float] = {}

        for rm in row_re.finditer(chunk):
            prod = rm.group(1).strip()
            tag = rm.group(0)
            grade = detect_grade(prod)
            if not grade:
                continue

            m_std = re.search(r'data-std="(\d\.\d{2})"', tag)
            m_self = re.search(r'data-self="(\d\.\d{2})"', tag)
            if m_std:
                put_grade(st_std, grade, float(m_std.group(1)))
            if m_self and grade != "lpg":
                self_v = float(m_self.group(1))
                std_v = float(m_std.group(1)) if m_std else 9.5
                if 1.0 <= self_v < std_v:
                    put_grade(st_self, grade, self_v)

        if st_std:
            std_map[st_id] = st_std
        if st_self:
            self_map[st_id] = st_self

    return std_map, self_map


def parse_socar_official(html: str) -> dict[str, float]:
    out: dict[str, float] = {}
    lines = html_to_lines(html)
    for i, ln in enumerate(lines[:350]):
        grade = detect_grade(ln)
        if not grade:
            continue
        for off in range(1, 5):
            if i + off < len(lines) and re.fullmatch(r"\d\.\d{2}", lines[i + off]):
                put_grade(out, grade, float(lines[i + off]))
                break
    return out


def parse_lukoil_official(html: str) -> dict[str, float]:
    out: dict[str, float] = {}
    pair_re = re.compile(r"<p[^>]*>\s*(\d\.\d{2})\s*</p>\s*<p[^>]*>\s*([^<]+?)\s*</p>", re.I)
    for m in pair_re.finditer(html):
        val = float(m.group(1))
        prod = m.group(2).strip()
        grade = detect_grade(prod)
        if grade and 1.0 <= val <= 9.5:
            put_grade(out, grade, val)
    return out


def parse_rompetrol_official(html: str) -> tuple[dict[str, float], dict[str, float]]:
    std_out: dict[str, float] = {}
    self_out: dict[str, float] = {}
    lines = html_to_lines(html)
    for i, ln in enumerate(lines):
        if i + 1 >= len(lines) or not re.fullmatch(r"\d\.\d{2}", lines[i + 1]):
            continue
        val = float(lines[i + 1])
        is_self = "თვითმომსახურებ" in ln
        grade = detect_grade(ln)
        if not grade:
            continue
        if is_self:
            put_grade(self_out, grade, val)
        else:
            put_grade(std_out, grade, val)
    return std_out, self_out


def parse_wissol_official(json_text: str) -> dict[str, float]:
    out: dict[str, float] = {}
    payload = json.loads(json_text)
    for item in payload.get("data", []):
        name = str(item.get("name", ""))
        if "გაზი" in name:
            # Wissol gas is CNG (ბუნებრივი აირი), not LPG
            continue
        grade = detect_grade(name)
        series = item.get("series") or []
        if grade and series:
            val = float(series[-1].get("value", 0))
            put_grade(out, grade, val)
    return out


def parse_wissol_page(html: str) -> tuple[dict[str, float], dict[str, float]]:
    std_out: dict[str, float] = {}
    self_out: dict[str, float] = {}
    btn_re = re.compile(
        r"<p>\s*([^<]+?)\s*</p>\s*</span>\s*"
        r"<p[^>]*class=\"prices_price\"[^>]*>\s*(\d\.\d{2})\s*₾?\s*</p>"
        r"(?:\s*<p[^>]*class=\"prices_price\s+is-self-service\"[^>]*>\s*(\d\.\d{2})\s*₾?\s*</p>)?",
        re.I,
    )
    for m in btn_re.finditer(html):
        prod = m.group(1).strip()
        if "გაზი" in prod:
            continue
        grade = detect_grade(prod)
        if not grade:
            continue
        std_v = float(m.group(2))
        put_grade(std_out, grade, std_v)
        if m.group(3) and grade != "lpg":
            self_v = float(m.group(3))
            if 1.0 <= self_v < std_v:
                put_grade(self_out, grade, self_v)
    return std_out, self_out


def parse_connect_official(html: str) -> tuple[dict[str, float], dict[str, float]]:
    std_out: dict[str, float] = {}
    self_out: dict[str, float] = {}
    card_re = re.compile(
        r'class="fpc-card-name">\s*([^<]+?)\s*</div>[\s\S]{0,450}?'
        r'class="fpc-pstd">\s*(\d\.\d{2})\s*₾?\s*</span>'
        r'(?:[\s\S]{0,260}?class="fpc-pself">\s*(\d\.\d{2})\s*₾?\s*</span>)?',
        re.I,
    )
    for m in card_re.finditer(html):
        prod = m.group(1).strip()
        grade = detect_grade(prod)
        if not grade:
            continue
        std_v = float(m.group(2))
        put_grade(std_out, grade, std_v)
        if m.group(3) and grade != "lpg":
            self_v = float(m.group(3))
            if 1.0 <= self_v < std_v:
                put_grade(self_out, grade, self_v)
    return std_out, self_out


def parse_portal_official(html: str) -> dict[str, float]:
    out: dict[str, float] = {}
    lines = html_to_lines(html)
    for i, ln in enumerate(lines):
        if ln.upper() in ("SUPER", "PREMIUM", "EURO REGULAR", "EURO DIESEL", "EFFECT DIESEL"):
            if i + 1 < len(lines) and re.fullmatch(r"\d\.\d{2}", lines[i + 1]):
                grade = detect_grade(ln)
                if grade:
                    put_grade(out, grade, float(lines[i + 1]))
    return out


def apply_official_override(
    std_map: dict[str, dict[str, float]],
    st_id: str,
    official_grades: dict[str, float],
    label: str,
) -> None:
    if len(official_grades) < 3:
        return
    target = std_map.setdefault(st_id, {})
    for g, v in official_grades.items():
        if 1.0 <= v <= 9.5:
            target[g] = round(v, 2)
    print(f"  [OK] {label}: {official_grades}")


def main() -> None:
    with open(PRICES_PATH, "r", encoding="utf-8") as f:
        data = json.load(f)

    fresh_std: dict[str, dict[str, float]] = {}
    fresh_self: dict[str, dict[str, float]] = {}

    # 1) Base multi-station standard + self-service fetch from PricesHub.ge
    try:
        ph_html = fetch_text("https://priceshub.ge/")
        fresh_std, fresh_self = parse_priceshub(ph_html)
        print(f"  [OK] PricesHub base: {len(fresh_std)} std, {len(fresh_self)} self-service networks")
    except Exception as exc:
        print(f"  [WARN] PricesHub fetch failed: {exc}")

    # 2) Authoritative First-Party Station Overrides
    try:
        sc = parse_socar_official(fetch_text("https://www.sgp.ge/"))
        apply_official_override(fresh_std, "socar", sc, "Socar Official (sgp.ge)")
    except Exception as exc:
        print(f"  [WARN] Socar official failed: {exc}")

    try:
        lk = parse_lukoil_official(fetch_text("https://lukoil.ge/"))
        apply_official_override(fresh_std, "lukoil", lk, "Lukoil Official (lukoil.ge)")
    except Exception as exc:
        print(f"  [WARN] Lukoil official failed: {exc}")

    try:
        ws_std, ws_self = parse_wissol_page(fetch_text("https://wissol.ge/ka/fuel-prices", timeout=20))
        apply_official_override(fresh_std, "wissol", ws_std, "Wissol Official (wissol.ge)")
        if len(ws_self) >= 3:
            fresh_self["wissol"] = ws_self
            print(f"  [OK] Wissol Official Self-Service: {ws_self}")
    except Exception as exc:
        print(f"  [WARN] Wissol official page failed: {exc}")

    try:
        cn_std, cn_self = parse_connect_official(fetch_text("https://connect.com.ge/"))
        apply_official_override(fresh_std, "connect", cn_std, "Connect Official (connect.com.ge)")
        if len(cn_self) >= 2:
            fresh_self.setdefault("connect", {}).update(cn_self)
            print(f"  [OK] Connect Official Self-Service: {cn_self}")
    except Exception as exc:
        print(f"  [WARN] Connect official failed: {exc}")

    try:
        rp_std, rp_self = parse_rompetrol_official(fetch_text("https://www.rompetrol.ge/"))
        apply_official_override(fresh_std, "rompetrol", rp_std, "Rompetrol Official Std")
        if len(rp_self) >= 3:
            fresh_self["rompetrol"] = rp_self
            print(f"  [OK] Rompetrol Official Self-Service: {rp_self}")
    except Exception as exc:
        print(f"  [WARN] Rompetrol official failed: {exc}")

    try:
        pt = parse_portal_official(fetch_text("https://portal.com.ge/"))
        apply_official_override(fresh_std, "portal", pt, "Portal Official")
    except Exception as exc:
        print(f"  [WARN] Portal official failed: {exc}")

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
                std_ref = st["prices"].get(grade, 9.5)
                if 1.0 <= val < std_ref and existing_self.get(grade) != val:
                    existing_self[grade] = round(val, 2)
                    updated_count += 1
            st["selfPrices"] = existing_self

    tbilisi_tz = timezone(timedelta(hours=4))
    now_str = datetime.now(tbilisi_tz).strftime("%Y-%m-%d %H:%M")

    data["updatedAt"] = now_str
    data["source"] = "ოფიციალური ლაივ ტარიფები (სტანდარტული + თვითმომსახურება)"
    with open(PRICES_PATH, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")

    print(
        f"Prices synced successfully ({len(fresh_std)} std stations, {len(fresh_self)} self-service stations, "
        f"{updated_count} values updated) at {now_str}"
    )


if __name__ == "__main__":
    main()
