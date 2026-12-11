"""Lender-matching checks. Needs backend + scoring running on a freshly seeded DB."""
import json, os, sys, urllib.request, urllib.error

BASE = os.environ.get("API", "http://localhost:8080")
fails = 0

def call(method, path, body=None, token=None):
    req = urllib.request.Request(BASE + path, method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Content-Type": "application/json", **({"Authorization": "Bearer " + token} if token else {})})
    try:
        with urllib.request.urlopen(req) as r:
            return r.status, json.loads(r.read() or b"null")
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b"null")

def check(name, ok, extra=""):
    global fails
    print(("PASS " if ok else "FAIL ") + name + ("" if ok else " " + str(extra)))
    fails += 0 if ok else 1

def login(email, pw):
    return call("POST", "/api/auth/login", {"email": email, "password": pw})[1]["token"]

def connect_all(t):
    for s in ("bank", "gst", "invoices", "shipping", "utility"):
        call("POST", f"/api/data-sources/{s}/connect", token=t)

sun, nv, apex = (login(f"{u}@demo.in", "demo1234") for u in ("sunrise", "newventure", "apex"))
for t in (sun, nv, apex):
    connect_all(t)

_, top = call("GET", "/api/offers", token=sun)
_, alls = call("GET", "/api/offers/all", token=sun)
check("Sunrise has 3 ranked offers", len(top) == 3, len(top))
check("offers ranked best first", [o["matchPercent"] for o in top] == sorted((o["matchPercent"] for o in top), reverse=True))
check("every offer eligible and has 6 reasons", all(o["eligible"] and len(o["reasons"]) == 6 and all(r["met"] for r in o["reasons"]) for o in top))
check("all-lenders view lists all 6", len(alls) == 6)
check("ineligible lenders cap below 70", all(o["matchPercent"] < 70 for o in alls if not o["eligible"]))
check("eligible lenders at 70+", all(o["matchPercent"] >= 70 for o in alls if o["eligible"]))
horizon = next(o for o in alls if o["lender"]["name"] == "Horizon Credit NBFC")
check("textiles firm fails Horizon on industry only",
      not horizon["eligible"] and [r["criterion"] for r in horizon["reasons"] if not r["met"]] == ["Industry"], horizon["reasons"])

_, nvTop = call("GET", "/api/offers", token=nv)
_, nvAll = call("GET", "/api/offers/all", token=nv)
check("New Venture matches only the lender that takes young low-revenue firms", [o["lender"]["name"] for o in nvTop] == ["Horizon Credit NBFC"], nvTop)
anchor = next(o for o in nvAll if o["lender"]["name"] == "Anchor Commercial Bank")
failed = {r["criterion"] for r in anchor["reasons"] if not r["met"]}
check("New Venture fails Anchor on industry, years, revenue", {"Industry", "Time in business", "Monthly revenue"} <= failed, failed)
check("reason text is human readable", all(len(r["text"]) > 10 for o in nvAll for r in o["reasons"]))

check("excluded business gets no matches", call("GET", "/api/offers", token=apex)[1] == [] and call("GET", "/api/offers/all", token=apex)[1] == [])
check("offers need login", call("GET", "/api/offers/all")[0] in (401, 403))

# Loan rate now follows the lender's own pricing, and minimum ticket is enforced.
call("POST", "/api/passport", token=sun)
lender = top[0]["lender"]["id"]
s, r = call("POST", "/api/loans", {"lenderId": lender, "amount": 1000, "tenorMonths": 12}, token=sun)
check("below lender's minimum ticket rejected", s == 400, (s, r))
s, r = call("POST", "/api/loans", {"lenderId": lender, "amount": 500000, "tenorMonths": 12}, token=sun)
check("application accepted", s in (200, 201), (s, r))
check("loan rate equals offered rate", s in (200, 201) and abs(r["interestRate"] - top[0]["interestRate"]) < 0.01, (r.get("interestRate"), top[0]["interestRate"]))

_, an = call("GET", "/api/admin/analytics", token=login("admin@credbridge.demo", "admin123"))
check("admin lender table shows criteria", all("Score" in l["criteria"] for l in an["lenders"]), an["lenders"][:1])

print("\nALL PASSED" if fails == 0 else f"\n{fails} FAILED")
sys.exit(1 if fails else 0)
