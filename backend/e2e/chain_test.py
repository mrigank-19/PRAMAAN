"""Blockchain checks. Needs the backend running with BLOCKCHAIN_* set against a local chain
(npx hardhat node + npm run deploy:local) and DATABASE_URL pointing at the same database (psql tamper test)."""
import json, os, subprocess, sys, time, urllib.request, urllib.error

BASE = os.environ.get("API", "http://localhost:8080")
PSQL = os.environ.get("PSQL_URL", "postgresql://credbridge:credbridge@localhost:5433/credbridge")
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
    print(("PASS " if ok else "FAIL ") + name + (" " + str(extra) if not ok else ""))
    fails += 0 if ok else 1

def sql(q):
    return subprocess.run(["psql", PSQL, "-tAc", q], capture_output=True, text=True).stdout.strip()

_, login = call("POST", "/api/auth/login", {"email": "newventure@demo.in", "password": "demo1234"})
tok = login["token"]
_, prog = call("GET", "/api/progress", token=tok)
if not prog.get("isComplete"):
    for src in ("bank", "gst", "invoices", "shipping", "utility"):
        call("POST", f"/api/data-sources/{src}/connect", token=tok)
    _, prog = call("GET", "/api/progress", token=tok)
check("account is 8/8", prog.get("isComplete") is True, prog)

st, p = call("POST", "/api/passport", token=tok)
check("passport issued", st == 200 and p.get("id"), (st, p))
pid = p["id"]
check("starts pending (anchoring in background)", p["chainStatus"] in ("pending", "anchored"), p["chainStatus"])

for _ in range(30):
    _, cur = call("GET", "/api/passport", token=tok)
    if cur["passport"]["chainStatus"] != "pending":
        break
    time.sleep(1)
cur = cur["passport"]
check("anchored on chain", cur["chainStatus"] == "anchored" and cur["chainTx"], cur)

st, v = call("GET", f"/api/verify/{pid}")  # no token: public
check("public verify without login", st == 200, st)
check("status VERIFIED_ON_CHAIN", v["status"] == "VERIFIED_ON_CHAIN", v)
check("record intact + chain matches", v["recordIntact"] and v["chain"]["matchesChain"] is True, v)
check("on-chain fingerprint equals stored", v["chain"].get("onChainFingerprint") == v["fingerprint"], v)
check("no private data in public response", "sme_id" not in json.dumps(v) and "email" not in json.dumps(v).lower())

st, _ = call("GET", "/api/verify/not-a-uuid")
check("bad id -> 400", st == 400, st)
st, v2 = call("GET", "/api/verify/00000000-0000-0000-0000-000000000000")
check("unknown id -> NOT_FOUND", st == 200 and v2["status"] == "NOT_FOUND", v2)

# Tamper with the stored score: the record must no longer match its fingerprint
old = sql(f"select net_score from passports where id='{pid}'")
sql(f"update passports set net_score = 99.99 where id='{pid}'")
_, v3 = call("GET", f"/api/verify/{pid}")
check("edited score -> TAMPERED", v3["status"] == "TAMPERED" and v3["recordIntact"] is False, v3)
sql(f"update passports set net_score = {old} where id='{pid}'")
_, v4 = call("GET", f"/api/verify/{pid}")
check("restored -> verified again", v4["status"] == "VERIFIED_ON_CHAIN", v4)

# Even if someone rewrites the stored hash to match edited data, the chain still disagrees
sql(f"update passports set net_score = 99.99 where id='{pid}'")
import hashlib
row = sql(f"select '{pid}'||'|'||sme_id||'|'||net_score||'|'||verification_level||'|'||floor(extract(epoch from issued_at)*1000)::bigint from passports where id='{pid}'")
newhash = hashlib.sha256(("credbridge-passport-v1|" + row).encode()).hexdigest()
sql(f"update passports set passport_hash='{newhash}' where id='{pid}'")
_, v5 = call("GET", f"/api/verify/{pid}")
check("db edited + hash rewritten -> chain catches it", v5["status"] == "TAMPERED" and v5["recordIntact"] is True and v5["chain"]["matchesChain"] is False, v5)

print("\nALL PASSED" if fails == 0 else f"\n{fails} FAILED")
sys.exit(1 if fails else 0)
