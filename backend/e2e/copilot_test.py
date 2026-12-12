"""Copilot backend checks. Needs backend + scoring running on a freshly seeded DB."""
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

def login(email, pw="demo1234"):
    return call("POST", "/api/auth/login", {"email": email, "password": pw})[1]["token"]

sun, apex = login("sunrise@demo.in"), login("apex@demo.in")
for t in (sun, apex):
    for s in ("bank", "gst", "invoices", "shipping", "utility"):
        call("POST", f"/api/data-sources/{s}/connect", token=t)

check("needs login", call("GET", "/api/copilot/profile")[0] == 401)
check("admin token refused", call("GET", "/api/copilot/profile", token=login("admin@credbridge.demo", "admin123"))[0] in (401, 403))
s, p = call("GET", "/api/copilot/profile", token=sun)
check("profile has the five fields", s == 200 and set(p) == {"business name", "owner name", "email", "phone", "address"}, p)

s, inv = call("GET", "/api/copilot/invoices/10005", token=sun)
check("invoice by short number", s == 200 and inv["number"] == "INV-SUN-10005", inv)
check("invoice shows shipment and paid", inv.get("shipment") and inv.get("matchedPayment") and inv.get("outstanding") == 0, inv)
check("invoice by full number", call("GET", "/api/copilot/invoices/INV-SUN-10005", token=sun)[1].get("number") == "INV-SUN-10005")
check("unknown invoice 404", call("GET", "/api/copilot/invoices/99999", token=sun)[0] == 404)
check("odd characters rejected", call("GET", "/api/copilot/invoices/10005%27--", token=sun)[0] in (400, 404))
check("other business's invoice not visible", call("GET", "/api/copilot/invoices/INV-SUN-10005", token=apex)[0] == 404)
s, pays = call("GET", "/api/copilot/invoices/10005/payments", token=sun)
check("matching payments listed", s == 200 and any(x["amount"] == inv["amount"] for x in pays), pays)
s, ainv = call("GET", "/api/copilot/invoices/10000", token=apex)
check("Apex invoice lookup works", s == 200, ainv)

# Plain edit (no password)
s, r = call("POST", "/api/copilot/apply", {"kind": "edit", "target": "address", "value": "12 Mill Road, Surat", "before": p["address"]}, sun)
check("address change saved", s == 200 and "12 Mill Road" in r["text"], (s, r))
check("profile shows new address", call("GET", "/api/copilot/profile", token=sun)[1]["address"] == "12 Mill Road, Surat")
s, r = call("POST", "/api/copilot/apply", {"kind": "edit", "target": "address", "value": "Somewhere else", "before": "stale value"}, sun)
check("stale before -> 409", s == 409, (s, r))
check("unknown field -> 400", call("POST", "/api/copilot/apply", {"kind": "edit", "target": "gstin", "value": "x", "before": ""}, sun)[0] == 400)

# Sensitive edit
body = {"kind": "edit", "target": "phone", "value": "+91 98765 43210", "before": p["phone"]}
check("phone without password -> 403", call("POST", "/api/copilot/apply", body, sun)[0] == 403)
check("phone with wrong password -> 403", call("POST", "/api/copilot/apply", {**body, "password": "nope"}, sun)[0] == 403)
check("phone unchanged after failures", call("GET", "/api/copilot/profile", token=sun)[1]["phone"] == p["phone"])
s, r = call("POST", "/api/copilot/apply", {**body, "password": "demo1234"}, sun)
check("phone with right password saved", s == 200, (s, r))
check("bad email rejected", call("POST", "/api/copilot/apply", {"kind": "edit", "target": "email", "value": "not-an-email", "before": p["email"], "password": "demo1234"}, sun)[0] == 400)
check("taken email -> 409", call("POST", "/api/copilot/apply", {"kind": "edit", "target": "email", "value": "apex@demo.in", "before": p["email"], "password": "demo1234"}, sun)[0] == 409)

# Share
_, lenders = call("GET", "/api/sharing", token=sun)
lender = lenders[0]
share = {"kind": "share", "target": lender["id"], "value": "Shared", "before": "Private"}
check("share needs password", call("POST", "/api/copilot/apply", share, sun)[0] == 403)
check("share needs passport", call("POST", "/api/copilot/apply", {**share, "password": "demo1234"}, sun)[0] == 409)
call("POST", "/api/passport", token=sun)
s, r = call("POST", "/api/copilot/apply", {**share, "password": "demo1234"}, sun)
check("share with password", s == 200, (s, r))
check("lender now has access", next(x for x in call("GET", "/api/sharing", token=sun)[1] if x["id"] == lender["id"])["shared"])
check("sharing twice -> 409", call("POST", "/api/copilot/apply", {**share, "password": "demo1234"}, sun)[0] == 409)

# Activity and lockout
_, act = call("GET", "/api/copilot/activity", token=sun)
actions = [a["action"] for a in act]
check("activity logs the changes", "copilot_profile_change" in actions and "passport_shared" in actions and "copilot_password_failed" in actions, actions)
check("other business sees none of it", not any("copilot" in a["action"] for a in call("GET", "/api/copilot/activity", token=apex)[1]))
for _ in range(5):
    call("POST", "/api/copilot/apply", {**body, "value": "9111111111", "before": "+91 98765 43210", "password": "wrong"}, sun)
check("locked after repeated wrong passwords", call("POST", "/api/copilot/apply", {**body, "value": "9111111111", "before": "+91 98765 43210", "password": "demo1234"}, sun)[0] == 429)

print("\nALL PASSED" if fails == 0 else f"\n{fails} FAILED")
sys.exit(1 if fails else 0)
