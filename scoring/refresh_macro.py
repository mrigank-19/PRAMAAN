"""Refresh the industry up/down-cycle flags from real World Bank data for India.

Run it on your own machine (needs internet):   python refresh_macro.py
It overwrites `trend` and `note` in data/industry_macro.json. `capex_cycle` and `policy_boost` stay hand-set
(there is no clean public series for them). Offline test: python refresh_macro.py --from-file sample.json
The original file is saved once as data/industry_macro.original.json so you can always go back.
"""
import argparse, json, shutil, sys, urllib.request
from pathlib import Path

DATA = Path(__file__).parent / "data" / "industry_macro.json"
BACKUP = DATA.with_name("industry_macro.original.json")
# Indicator that best describes each industry's operating climate (annual % growth).
SERIES = {"gdp": "NY.GDP.MKTP.KD.ZG", "manufacturing": "NV.IND.MANF.KD.ZG", "services": "NV.SRV.TOTL.KD.ZG"}
INDUSTRY_SERIES = {"textiles": "manufacturing", "manufacturing": "manufacturing", "services": "services",
                   "trading": "gdp", "retail": "gdp"}
UP, DOWN = 6.0, 3.0  # growth above UP = up cycle, below DOWN = down cycle, otherwise stable


def fetch_latest(code: str) -> tuple[int, float]:
    url = f"https://api.worldbank.org/v2/country/IND/indicator/{code}?format=json&per_page=15"
    with urllib.request.urlopen(url, timeout=30) as r:
        return latest(json.load(r))


def latest(payload) -> tuple[int, float]:
    """World Bank JSON is [meta, rows]; rows are newest first and recent years can be null."""
    for row in payload[1] or []:
        if row.get("value") is not None:
            return int(row["date"]), float(row["value"])
    raise ValueError("no data points returned")


def trend_for(growth: float) -> str:
    return "up_cycle" if growth >= UP else "down_cycle" if growth < DOWN else "stable"


def apply(rows: list[dict], values: dict[str, tuple[int, float]]) -> list[dict]:
    for row in rows:
        key = INDUSTRY_SERIES.get(row["industry"])
        if key is None or key not in values:
            continue
        year, growth = values[key]
        row["trend"] = trend_for(growth)
        label = {"gdp": "India GDP", "manufacturing": "India manufacturing output", "services": "India services output"}[key]
        row["note"] = f"{label} grew {growth:.1f}% in {year} (World Bank)"
        row["source"] = "World Bank"
    return rows


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--from-file", help="JSON {gdp: payload, manufacturing: payload, services: payload} instead of the internet")
    args = ap.parse_args()
    if args.from_file:
        raw = json.loads(Path(args.from_file).read_text())
        values = {k: latest(v) for k, v in raw.items()}
    else:
        values = {k: fetch_latest(code) for k, code in SERIES.items()}
    if not BACKUP.exists():
        shutil.copy(DATA, BACKUP)
    rows = apply(json.loads(DATA.read_text()), values)
    DATA.write_text(json.dumps(rows, indent=2) + "\n")
    for k, (y, v) in values.items():
        print(f"{k}: {v:.1f}% ({y})")
    print("Updated", DATA, "- restart the scoring service to use it.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
