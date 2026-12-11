"""Consent monitoring and audit log checks. Needs backend + scoring running on a freshly seeded DB."""
import json, os, sys, time, urllib.request, urllib.error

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

admin = login("admin@credbridge.demo", "admin123")
nv = login("newventure@demo.in", "demo1234")
for s in ("bank", "gst", "invoices", "shipping", "utility"):
    call("POST", f"/api/data-sources/{s}/connect", token=nv)
call("POST", "/api/passport", token=nv)
_, lenders = call("GET", "/api/sharing", token=nv)
lender = lenders[0]

_, c0 = call("GET", "/api/admin/consents", token=admin)
call("POST", f"/api/sharing/{lender['id']}", token=nv)
_, c1 = call("GET", "/api/admin/consents", token=admin)
check("active consents rose by one", c1["summary"]["active"] == c0["summary"]["active"] + 1, (c0["summary"], c1["summary"]))
row = next((r for r in c1["rows"] if r["businessName"] == "New Venture Co" and r["lender"] == lender["name"]), None)
check("consent row shows business, lender, passport", row and row["status"] == "active" and row["passportId"], row)

_, a = call("GET", "/api/admin/audit?action=passport_shared", token=admin)
check("share is in the audit log with the owner as actor",
      any(r["actor"] == "newventure@demo.in" and r["actorType"] == "owner" and lender["name"] in r["detail"] for r in a["rows"]), a["rows"][:2])

call("DELETE", f"/api/sharing/{lender['id']}", token=nv)
_, c2 = call("GET", "/api/admin/consents?status=revoked", token=admin)
check("revoked consent listed", any(r["lender"] == lender["name"] and r["revokedAt"] for r in c2["rows"]))
_, c3 = call("GET", "/api/admin/consents?status=active", token=admin)
check("active filter excludes it", all(r["status"] == "active" for r in c3["rows"]) and c3["summary"]["active"] == c0["summary"]["active"])
n_before = call("GET", "/api/admin/audit?action=share_revoked", token=admin)[1]["total"]
call("DELETE", f"/api/sharing/{lender['id']}", token=nv)  # revoking twice must not log twice
check("revoke is in the log, and only once", call("GET", "/api/admin/audit?action=share_revoked", token=admin)[1]["total"] == n_before and n_before >= 1)

_, all_ = call("GET", "/api/admin/audit?limit=100", token=admin)
actions = set(all_["actions"])
check("log covers passports, sources, logins", {"passport_issued", "source_connected", "admin_login"} <= actions, actions)
check("newest first", [r["at"] for r in all_["rows"]] == sorted([r["at"] for r in all_["rows"]], reverse=True))
check("passport issued is recorded for the business", any(r["action"] == "passport_issued" and r["businessName"] == "New Venture Co" for r in all_["rows"]))

email = f"audit{int(time.time())}@test.in"
st, _ = call("POST", "/api/auth/signup", {"fullName": "Audit Test", "email": email, "mobile": "9999999999", "password": "secret123"})
check("signup works", st == 200, st)
_, acc = call("GET", "/api/admin/audit?action=account_created", token=admin)
check("signup is logged", any(r["actor"] == email for r in acc["rows"]))

check("filter by action", all(r["action"] == "account_created" for r in acc["rows"]))
check("paging works", len(call("GET", "/api/admin/audit?limit=2", token=admin)[1]["rows"]) == 2)
check("SME cannot read consents", call("GET", "/api/admin/consents", token=nv)[0] == 403)
check("SME cannot read the audit log", call("GET", "/api/admin/audit", token=nv)[0] == 403)
check("no token -> 401", call("GET", "/api/admin/audit")[0] == 401)

print("\nALL PASSED" if fails == 0 else f"\n{fails} FAILED")
sys.exit(1 if fails else 0)
