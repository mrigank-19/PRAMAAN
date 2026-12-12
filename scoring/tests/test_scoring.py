import json
from pathlib import Path

from fastapi.testclient import TestClient

from main import app

OUT = Path(__file__).parent.parent.parent / "data-gen" / "output"
client = TestClient(app)


def load(name):
    return json.loads((OUT / f"{name}.json").read_text())


def payload_for(sme):
    sid = sme["id"]
    mine = lambda rows: [r for r in rows if r.get("sme_id") == sid]
    return {
        "sme": sme,
        "bank_transactions": mine(load("bank_transactions")),
        "gst_filings": mine(load("gst_filings")),
        "invoices": mine(load("invoices")),
        "shipping_records": mine(load("shipping_records")),
        "utility_bills": mine(load("utility_bills")),
        "data_sources": mine(load("data_sources")),
        "entity_flows": load("entity_flows"),
    }


def by_name(name):
    return next(s for s in load("smes") if s["business_name"] == name)


def test_genuine_sme_scores_high_and_clean():
    p = payload_for(by_name("Sunrise Textiles"))
    r = client.post("/score", json=p).json()
    assert not r["excluded"] and 85 < r["net_score"] < 95
    assert not client.post("/fraud", json=p).json()["flagged"]


def test_ring_through_shell_entities_is_excluded():
    p = payload_for(by_name("Apex Traders"))
    f = client.post("/fraud", json=p).json()
    assert f["flagged"] and len(f["cycles"]) == 1
    assert [h["to_entity"] for h in f["cycles"][0]["hops"]] == ["Shell Trading Co", "Delta Exports", "The business"]
    r = client.post("/score", json=p).json()
    assert r["excluded"] and r["net_score"] == -1


def test_detector_does_not_use_ground_truth_label():
    p = payload_for(by_name("Apex Traders"))
    for t in p["bank_transactions"]:
        t["is_circular_flag"] = False
    assert client.post("/fraud", json=p).json()["flagged"]


def test_two_way_trade_with_supplier_is_not_flagged():
    p = payload_for(by_name("Sunrise Textiles"))
    assert any(t["counterparty"] == "Kothari Yarns" for t in p["bank_transactions"])
    assert not client.post("/fraud", json=p).json()["flagged"]


def test_thin_file_scores_without_flag():
    p = payload_for(by_name("New Venture Co"))
    r = client.post("/score", json=p).json()
    assert not r["excluded"] and 70 < r["net_score"] < 95


def test_no_score_reaches_100():
    from main import calibrate, CEILING
    assert calibrate(50) == 50 and calibrate(70) == 70
    scores = [calibrate(x) for x in (71, 80, 100, 120, 500, 10_000)]
    assert scores == sorted(scores) and len(set(scores)) >= 4
    assert all(s < CEILING for s in scores) and round(calibrate(10_000), 1) < 95
