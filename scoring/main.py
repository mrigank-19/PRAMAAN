"""
CredBridge scoring service.

A real, standalone Python service (not folded into the Java backend) because
this is the project's differentiator: an explainable credit score with a
macro-economic adjustment layer on top. Run it with:

    pip install -r requirements.txt
    python train.py      # one-time: trains the model on synthetic data
    uvicorn main:app --reload --port 8000

Then see http://localhost:8000/docs for the interactive API, or:
    GET /score/{sme_id}
    GET /score            (all 3 demo personas at once)
"""
import joblib
import numpy as np
import shap
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from features import FEATURE_LABELS, FEATURE_NAMES, FIXTURES, compute_features, get_macro

MODEL_PATH = "model/lgbm_model.joblib"

app = FastAPI(title="CredBridge Scoring Service", version="0.1.0")

# The frontend dev server runs on a different port; this is a demo build so
# CORS is left open rather than configured per-origin.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

_bundle = None
_explainer = None


def _load_model():
    global _bundle, _explainer
    if _bundle is None:
        try:
            _bundle = joblib.load(MODEL_PATH)
        except FileNotFoundError:
            raise RuntimeError(
                "No trained model found. Run `python train.py` first to create model/lgbm_model.joblib."
            )
        _explainer = shap.TreeExplainer(_bundle["model"])
    return _bundle, _explainer


class FactorReason(BaseModel):
    factor: str
    contribution: float  # points added/subtracted from the base score
    detail: str


class MacroReason(BaseModel):
    label: str
    points: float
    note: str


class ScoreResponse(BaseModel):
    sme_id: str
    business_name: str
    industry: str
    base_score: float
    macro_adjustment: float
    net_score: float
    reasons: list[FactorReason]
    macro_reasons: list[MacroReason]
    excluded: bool = False
    exclusion_reason: str | None = None


def _macro_adjustment(industry: str) -> tuple[float, list[MacroReason]]:
    macro = get_macro(industry)
    reasons: list[MacroReason] = []
    total = 0.0

    if macro["trend"] == "up_cycle":
        reasons.append(MacroReason(label="Industry up-cycle", points=4, note=macro["note"]))
        total += 4
    else:
        reasons.append(MacroReason(label="Industry down-cycle", points=-4, note=macro["note"]))
        total -= 4

    if macro.get("capex_cycle"):
        reasons.append(MacroReason(label="Active capex cycle", points=3, note=macro["note"]))
        total += 3

    if macro.get("policy_boost"):
        reasons.append(MacroReason(label="Policy / investment boost", points=3, note=macro["note"]))
        total += 3

    return total, reasons


def _factor_detail(name: str, value: float, contribution: float) -> str:
    pts = f"{abs(contribution):.1f} points"
    sign = "+" if contribution >= 0 else "-"

    if name == "duplicate_invoice_flag":
        return (f"No duplicate invoice numbers found ({sign}{pts})." if value < 0.5
                else f"A duplicate invoice number was found ({sign}{pts}).")
    if name == "circular_txn_flag":
        return (f"No circular/round-trip payments found ({sign}{pts})." if value < 0.5
                else f"A circular/round-trip payment was found ({sign}{pts}).")
    if name == "flagged_record_ratio":
        return (f"{value * 100:.0f}% of records were flagged on cross-check ({sign}{pts})." if value > 0
                else f"No records were flagged on cross-check ({sign}{pts}).")
    if name == "verified_source_ratio":
        return f"{value * 100:.0f}% of data sources are connected and verified ({sign}{pts})."
    if name == "customer_concentration":
        return f"The top customer accounts for {value * 100:.0f}% of invoiced revenue ({sign}{pts})."
    if name == "years_in_operation_norm":
        return f"{value * 10:.0f} years in operation ({sign}{pts})."

    direction = "helped" if contribution >= 0 else "hurt"
    return f"{FEATURE_LABELS[name]} ({value:.2f}) {direction} the score by {abs(contribution):.1f} points."


def score_sme(sme_id: str) -> ScoreResponse:
    sme = FIXTURES.sme(sme_id)
    if sme is None:
        raise HTTPException(status_code=404, detail=f"No SME found with id {sme_id}")

    feats = compute_features(sme_id)

    # A confirmed circular/round-trip payment is treated as suspected fraud,
    # not a bad credit risk to price in. We don't score it at all — the
    # business is flagged and excluded until the issue is resolved.
    if feats["circular_txn_flag"] >= 1.0:
        return ScoreResponse(
            sme_id=sme_id,
            business_name=sme["business_name"],
            industry=sme["industry"],
            base_score=-1,
            macro_adjustment=0,
            net_score=-1,
            reasons=[],
            macro_reasons=[],
            excluded=True,
            exclusion_reason=(
                "A circular/round-trip payment pattern was detected on this business's bank "
                "records, consistent with money laundering or fake trade activity. The "
                "business is excluded from scoring and flagged for manual review rather than "
                "assigned a credit score."
            ),
        )

    bundle, explainer = _load_model()
    model = bundle["model"]

    X = np.array([[feats[name] for name in FEATURE_NAMES]])

    base_score = float(np.clip(model.predict(X)[0], 0, 100))

    shap_values = explainer.shap_values(X)[0]
    ranked = sorted(zip(FEATURE_NAMES, shap_values), key=lambda t: abs(t[1]), reverse=True)
    reasons = [
        FactorReason(
            factor=FEATURE_LABELS[name],
            contribution=round(float(val), 2),
            detail=_factor_detail(name, feats[name], float(val)),
        )
        for name, val in ranked[:5]
    ]

    macro_points, macro_reasons = _macro_adjustment(sme["industry"])
    net_score = float(np.clip(base_score + macro_points, 0, 100))

    return ScoreResponse(
        sme_id=sme_id,
        business_name=sme["business_name"],
        industry=sme["industry"],
        base_score=round(base_score, 1),
        macro_adjustment=round(macro_points, 1),
        net_score=round(net_score, 1),
        reasons=reasons,
        macro_reasons=macro_reasons,
    )


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/score/{sme_id}", response_model=ScoreResponse)
def get_score(sme_id: str):
    return score_sme(sme_id)


@app.get("/score", response_model=list[ScoreResponse])
def get_all_scores():
    return [score_sme(sme["id"]) for sme in FIXTURES.smes]
