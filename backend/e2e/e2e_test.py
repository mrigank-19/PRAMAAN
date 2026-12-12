"""End-to-end API check against a running backend + scoring service + Postgres.

    python e2e/e2e_test.py [http://localhost:8080]

Uses only the standard library. Creates a fresh signup each run, so it can be
re-run against a database that already has data.
"""
import json
import sys
import time
import urllib.error
import urllib.request

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8080"
failures = []


def call(method, path, body=None, token=None):
    req = urllib.request.Request(BASE + path, method=method, data=json.dumps(body).encode() if body is not None else None)
    req.add_header("Content-Type", "application/json")
    if token:
        req.add_header("Authorization", "Bearer " + token)
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            raw = r.read()
            return r.status, json.loads(raw) if raw else None
    except urllib.error.HTTPError as e:
        raw = e.read()
        try:
            return e.code, json.loads(raw)
        except Exception:
            return e.code, raw.decode()


def check(name, cond, detail=""):
    print(("PASS  " if cond else "FAIL  ") + name + ("" if cond else f"   -> {detail}"))
    if not cond:
        failures.append(name)


def login(email, password):
    s, b = call("POST", "/api/auth/login", {"email": email, "password": password})
    assert s == 200, (email, s, b)
    return b["token"], b["user"]


# --- auth & access control ---
check("health", call("GET", "/api/health")[0] == 200)
check("no token -> 401", call("GET", "/api/business")[0] == 401)
check("bad password -> 401", call("POST", "/api/auth/login", {"email": "sunrise@demo.in", "password": "nope"})[0] == 401)
sun, _ = login("sunrise@demo.in", "demo1234")
apex, _ = login("apex@demo.in", "demo1234")
nv, _ = login("newventure@demo.in", "demo1234")
admin, admin_user = login("admin@credbridge.demo", "admin123")
check("admin role", admin_user["role"] == "ADMIN")
check("SME token cannot reach admin API", call("GET", "/api/admin/overview", token=sun)[0] == 403)
check("admin token cannot reach SME API", call("GET", "/api/business", token=admin)[0] == 403)
check("garbage token -> 401", call("GET", "/api/business", token="abc.def.ghi")[0] == 401)

# --- seeded personas: verification + scoring ---
s, v = call("GET", "/api/verification", token=sun)
check("Sunrise verification clean", s == 200 and v["summary"]["flagged"] == 0 and v["summary"]["verified"] >= 20, v)
s, v = call("GET", "/api/verification", token=apex)
details = " | ".join(r["detail"] for r in v["results"] if r["status"] == "flagged")
check("Apex flags fake invoice, duplicate, GST, utility", s == 200 and v["summary"]["flagged"] >= 8, v["summary"])
check("Apex circular ring found by graph", "Circular money flow detected" in details and "Delta Exports" in details, details)
s, v = call("GET", "/api/verification", token=nv)
check("New Venture clean", s == 200 and v["summary"]["flagged"] == 0, v["summary"])

s, sc = call("GET", "/api/score", token=sun)
check("Sunrise score high but below 100", s == 200 and not sc["excluded"] and 85 < sc["net_score"] < 95, sc)
check("owner sees no score breakdown", set(sc) == {"excluded", "net_score", "band"}, sorted(sc))
s, sc = call("GET", "/api/score", token=apex)
check("Apex excluded, no number, no fraud detail", s == 200 and sc["excluded"] and sc["net_score"] is None and "circular" not in sc["message"].lower(), sc)
s, sc = call("GET", "/api/score", token=nv)
check("New Venture (bank only) is NOT scored: too little data", s == 200 and not sc["excluded"] and sc["net_score"] is None and sc["band"] is None and "so far" in sc["message"], sc)
s, offers = call("GET", "/api/offers", token=apex)
check("excluded business gets no offers", s == 200 and offers == [], offers)
s, offers = call("GET", "/api/offers", token=sun)
check("Sunrise gets up to 3 offers", s == 200 and 1 <= len(offers) <= 3, offers)
s, p = call("POST", "/api/passport", token=apex)
check("Apex cannot get a passport", s == 409, (s, p))

# --- fresh signup: full onboarding and connector flow ---
email = f"e2e{int(time.time())}@test.in"
s, b = call("POST", "/api/auth/signup", {"fullName": "E2E Owner", "email": email, "mobile": "9999999999", "password": "secret123"})
check("signup", s == 200 and b["user"]["smeId"], b)
tok = b["token"]
check("duplicate email -> 409", call("POST", "/api/auth/signup", {"fullName": "x", "email": email.upper(), "mobile": "1", "password": "secret123"})[0] == 409)
s, biz = call("GET", "/api/business", token=tok)
check("new business starts empty", s == 200 and biz["details"] is None and not biz["onboardingComplete"] and biz["progress"]["completed"] == 1, biz)

check("invalid industry rejected", call("PUT", "/api/business/details", {"businessName": "E2E Mills", "industry": "mining", "gstin": "27ABCDE1234F1Z5", "address": "Pune", "yearsInOperation": 3}, tok)[0] == 400)
s, biz = call("PUT", "/api/business/details", {"businessName": "E2E Mills", "industry": "textiles", "gstin": "27abcde1234f1z5", "address": "Pune", "yearsInOperation": 3}, tok)
check("details saved", s == 200 and biz["details"]["gstin"] == "27ABCDE1234F1Z5", biz)
check("bad PAN rejected", call("POST", "/api/business/identity", {"ownerPan": "123", "aadhaar": "123412341234"}, tok)[0] == 400)
check("short aadhaar rejected", call("POST", "/api/business/identity", {"ownerPan": "ABCDE1234F", "aadhaar": "1234"}, tok)[0] == 400)
s, biz = call("POST", "/api/business/identity", {"ownerPan": "abcde1234f", "aadhaar": "1234 1234 5678"}, tok)
check("identity masked", s == 200 and biz["identity"]["ownerAadhaarMasked"] == "XXXX-XXXX-5678", biz)
check("progress 3/8 after identity", biz["progress"]["completed"] == 3, biz["progress"])

s, ds = call("POST", "/api/data-sources/bank/connect", token=tok)
check("connect bank", s == 200 and any(d["sourceType"] == "bank" and d["status"] == "connected" for d in ds), ds)
call("POST", "/api/data-sources/bank/connect", token=tok)  # idempotent
s, biz = call("POST", "/api/business/consent", token=tok)
check("onboarding complete after bank + consent", biz["onboardingComplete"] is True, biz)
check("unknown source rejected", call("POST", "/api/data-sources/crypto/connect", token=tok)[0] == 400)

s, v = call("GET", "/api/verification", token=tok)
check("bank only: no flags, nothing to cross-check yet", s == 200 and v["summary"]["flagged"] == 0, v)
s, p = call("POST", "/api/passport", token=tok)
check("passport blocked until 8/8", s == 409, (s, p))

for src in ["gst", "invoices", "shipping", "utility"]:
    s, _ = call("POST", f"/api/data-sources/{src}/connect", token=tok)
    check(f"connect {src}", s == 200)
s, biz = call("GET", "/api/business", token=tok)
check("progress 8/8", biz["progress"]["completed"] == 8 and biz["progress"]["isComplete"], biz["progress"])

s, v = call("GET", "/api/verification", token=tok)
check("synthetic data cross-checks cleanly", s == 200 and v["summary"]["flagged"] == 0 and v["summary"]["verified"] > 10 and v["summary"]["unconfirmed"] == 0, v["summary"])
s, sc = call("GET", "/api/score", token=tok)
check("new SME scored", s == 200 and not sc["excluded"] and sc["net_score"] > 50, sc)

s, pp = call("GET", "/api/passport", token=tok)
check("no passport yet", s == 200 and pp["passport"] is None, pp)
s, p = call("POST", "/api/passport", token=tok)
check("passport generated", s == 200 and len(p["passportHash"]) == 64, p)

s, sh = call("GET", "/api/sharing", token=tok)
lender = sh[0]["id"]
check("6 lenders listed, none shared", s == 200 and len(sh) == 6 and not any(l["shared"] for l in sh), sh)
s, sh = call("POST", f"/api/sharing/{lender}", token=tok)
check("share with lender", s == 200 and sum(1 for l in sh if l["shared"]) == 1, sh)
s, sh = call("POST", f"/api/sharing/{lender}", token=tok)
check("share is idempotent", s == 200 and sum(1 for l in sh if l["shared"]) == 1, sh)
s, sh = call("DELETE", f"/api/sharing/{lender}", token=tok)
check("revoke", s == 200 and not any(l["shared"] for l in sh), sh)
check("sharing with unknown lender -> 404", call("POST", "/api/sharing/00000000-0000-0000-0000-000000000000", token=tok)[0] == 404)

# --- account ---
s, me = call("PUT", "/api/me", {"fullName": "Renamed", "email": email, "mobile": "8888888888"}, tok)
check("profile update", s == 200 and me["fullName"] == "Renamed", me)
check("wrong current password -> 400", call("POST", "/api/me/password", {"currentPassword": "bad", "newPassword": "newsecret1"}, tok)[0] == 400)
check("password change", call("POST", "/api/me/password", {"currentPassword": "secret123", "newPassword": "newsecret1"}, tok)[0] == 200)
check("old password rejected", call("POST", "/api/auth/login", {"email": email, "password": "secret123"})[0] == 401)
check("new password works", call("POST", "/api/auth/login", {"email": email, "password": "newsecret1"})[0] == 200)

# --- data isolation: owners only ever see their own business ---
s, a = call("GET", "/api/business", token=sun)
s2, b2 = call("GET", "/api/business", token=tok)
check("each owner sees own business", a["details"]["businessName"] == "Sunrise Textiles" and b2["details"]["businessName"] == "E2E Mills")

# --- admin ---
s, o = call("GET", "/api/admin/overview", token=admin)
check("admin overview", s == 200 and o["totalSmes"] >= 4 and o["excludedForFraud"] >= 1 and o["registeredLenders"] == 6, o)
s, rows = call("GET", "/api/admin/smes", token=admin)
check("admin SME list", s == 200 and len(rows) >= 4 and all("progress" in r for r in rows))
apex_id = next(r["id"] for r in rows if r["businessName"] == "Apex Traders")
s, d = call("GET", f"/api/admin/smes/{apex_id}", token=admin)
check("admin SME detail with score + records", s == 200 and d["score"]["excluded"] and d["flagged"] >= 8 and len(d["dataSources"]) == 6, d.get("scoreError"))
s, vs = call("GET", "/api/admin/verification", token=admin)
check("admin verification grouped by business", s == 200 and len(vs) >= 4 and all("results" in x for x in vs))
sun_id = next(r["id"] for r in rows if r["businessName"] == "Sunrise Textiles")
s, d = call("GET", f"/api/admin/smes/{sun_id}", token=admin)
check("admin still sees the full breakdown", s == 200 and d["score"]["reasons"] and "macro_adjustment" in d["score"] and "base_score" in d["score"], sorted(d.get("score", {})))
check("admin detail 404", call("GET", "/api/admin/smes/00000000-0000-0000-0000-000000000000", token=admin)[0] == 404)

print()
print("ALL PASSED" if not failures else f"{len(failures)} FAILED: {failures}")
sys.exit(1 if failures else 0)
