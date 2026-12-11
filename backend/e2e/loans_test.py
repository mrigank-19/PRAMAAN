"""Loan book, loan desk and analytics checks. Needs the backend + scoring service running on a freshly seeded DB."""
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

nv, sun, apex, admin = (login("newventure@demo.in", "demo1234"), login("sunrise@demo.in", "demo1234"),
                        login("apex@demo.in", "demo1234"), login("admin@credbridge.demo", "admin123"))
for t in (nv, sun):
    for s in ("bank", "gst", "invoices", "shipping", "utility"):
        call("POST", f"/api/data-sources/{s}/connect", token=t)

_, lenders = call("GET", "/api/sharing", token=nv)
horizon = next(l for l in lenders if l["name"] == "Horizon Credit NBFC")   # services, max 8,00,000
_, offers = call("GET", "/api/offers", token=nv)
check("offers exist for New Venture", len(offers) > 0, offers)

import time
fresh = call("POST", "/api/auth/signup", {"fullName": "No Passport", "email": f"np{int(time.time())}@test.in",
                                            "mobile": "9999999999", "password": "secret123"})[1]["token"]
st, e = call("POST", "/api/loans", {"lenderId": horizon["id"], "amount": 300000, "tenorMonths": 12}, fresh)
check("cannot apply before a passport", st == 409, (st, e))
call("POST", "/api/passport", token=nv)

check("apply without amount -> 400", call("POST", "/api/loans", {"lenderId": horizon["id"]}, nv)[0] == 400)
check("zero amount -> 400", call("POST", "/api/loans", {"lenderId": horizon["id"], "amount": 0}, nv)[0] == 400)
check("over lender maximum -> 400", call("POST", "/api/loans", {"lenderId": horizon["id"], "amount": 9_000_000}, nv)[0] == 400)
check("bad term -> 400", call("POST", "/api/loans", {"lenderId": horizon["id"], "amount": 300000, "tenorMonths": 2}, nv)[0] == 400)
check("unknown lender -> 404", call("POST", "/api/loans", {"lenderId": "00000000-0000-0000-0000-000000000000", "amount": 100000}, nv)[0] == 404)
check("Apex (excluded, no passport) cannot apply", call("POST", "/api/loans", {"lenderId": horizon["id"], "amount": 100000}, apex)[0] == 409)
check("no token -> 401", call("POST", "/api/loans", {"lenderId": horizon["id"], "amount": 100000})[0] == 401)

_, before = call("GET", "/api/admin/analytics", token=admin)
st, loan = call("POST", "/api/loans", {"lenderId": horizon["id"], "amount": 300000, "tenorMonths": 12}, nv)
check("apply succeeds", st == 200 and loan["status"] == "applied" and loan["amountRequested"] == 300000, (st, loan))
check("rate and score recorded", loan["interestRate"] and loan["scoreAtApplication"], loan)
check("duplicate open application -> 409", call("POST", "/api/loans", {"lenderId": horizon["id"], "amount": 100000}, nv)[0] == 409)
check("owner sees the application", any(l["id"] == loan["id"] for l in call("GET", "/api/loans", token=nv)[1]))
check("other business does not see it", not any(l["id"] == loan["id"] for l in call("GET", "/api/loans", token=sun)[1]))

check("SME token cannot use the loan desk", call("GET", "/api/admin/loans", token=nv)[0] == 403)
st, page = call("GET", "/api/admin/loans?status=applied", token=admin)
check("desk lists it as waiting", st == 200 and any(r["id"] == loan["id"] for r in page["rows"]), page.get("total"))
check("admin cannot approve (lenders decide, not us)", call("POST", f"/api/admin/loans/{loan['id']}/decision", {"approve": True}, admin)[0] in (404, 405))
check("admin cannot pay out", call("POST", f"/api/admin/loans/{loan['id']}/disburse", token=admin)[0] in (404, 405))
_, shared = call("GET", "/api/sharing", token=nv)
check("applying shared the passport with that lender", next(x for x in shared if x["id"] == horizon["id"])["shared"] is True)
# The bank's own system would report its decision; simulate that straight in the database.
import subprocess
DB = os.environ.get("TEST_DB", "postgresql://credbridge:credbridge@localhost:5433/credbridge")
subprocess.run(["psql", DB, "-c", f"UPDATE loans SET status='disbursed', amount_disbursed=amount_requested, disbursed_at=now() WHERE id='{loan['id']}'"], check=True, capture_output=True)
check("owner sees paid out", next(l for l in call("GET", "/api/loans", token=nv)[1] if l["id"] == loan["id"])["status"] == "disbursed")

_, after = call("GET", "/api/admin/analytics", token=admin)
check("24h disbursed rose by the loan", round(after["kpis"]["disbursed24hAmount"] - before["kpis"]["disbursed24hAmount"]) == 300000,
      (before["kpis"]["disbursed24hAmount"], after["kpis"]["disbursed24hAmount"]))
check("real loan counted", after["loanBook"]["real"] == before["loanBook"]["real"] + 1)
inds = {r["industry"]: r["defaultRatePct"] for r in after["byIndustry"]}
check("five industries reported", len(inds) == 5, inds)
check("trading riskiest, textiles safest", max(inds, key=inds.get) == "trading" and min(inds, key=inds.get) == "textiles", inds)
bands = [r["defaultRatePct"] for r in after["byScoreBand"]]
check("default rate falls as score rises", bands[0] > bands[-1], bands)
check("30 days of trend", len(after["disbursementTrend"]) == 30)
check("funnel is ordered", after["funnel"]["applied"] >= after["funnel"]["approved"] >= after["funnel"]["disbursed"] >= after["funnel"]["repaid"])
check("lenders listed", len(after["lenders"]) == 6)

st, sysr = call("GET", "/api/admin/system", token=admin)
check("system health", st == 200 and sysr["database"]["ok"] and sysr["scoring"]["ok"], sysr)
check("SME cannot read analytics", call("GET", "/api/admin/analytics", token=nv)[0] == 403)

print("\nALL PASSED" if fails == 0 else f"\n{fails} FAILED")
sys.exit(1 if fails else 0)
