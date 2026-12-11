# CredBridge scoring service

A standalone Python service for the credit score — the project's
differentiator, so it stays separate from the Spring Boot backend rather
than being folded into it.

## What it does

1. **Business-level factors** (10 features computed from the SME's own
   verified records): inflow stability, revenue trend, customer
   concentration, tax (GST) compliance, share of sources verified, flagged
   records, utility-use consistency, duplicate-invoice flag, circular-
   transaction flag, years in operation.
2. A **LightGBM model**, trained on a large synthetic training set (not the
   3 demo personas — there's nowhere near enough of those to train on) with
   a hand-designed scoring formula as ground truth, predicts a **base
   score**.
3. **SHAP** explains which factors drove that specific prediction, in plain
   language — the top 5 contributors, signed and worded for a non-technical
   reader.
4. A **macro adjustment** (industry up/down-cycle, capex cycle, policy
   boost — from `data-gen/output/industry_macro.json`) is added on top,
   shown separately, for a **net score**.

Every score is shown as `base + macro = net`, never just one number.

## Running it

```bash
pip install -r requirements.txt
python train.py                      # one-time: trains the model
uvicorn main:app --reload --port 8000
```

Then:
- `GET /score/{sme_id}` — one SME's score, factors and macro breakdown
- `GET /score` — all 3 demo personas at once
- `GET /docs` — interactive API docs

SME ids come from `data-gen/output/smes.json`.

## On the "real ML" here

The model is genuinely trained, and SHAP's explanations are genuinely
computed from it — this isn't a lookup table dressed up as ML. What's
synthetic is the *training data*: since there's no real repayment history
yet, the ground-truth labels come from a formula encoding the same scoring
logic the project report describes (stable cash flow, verified sources, no
fraud flags → higher score), with noise added so the model has to learn the
shape rather than memorize a formula. Once CredBridge has real SME outcomes,
retraining on those is a one-line change to `train.py` — the feature
engineering, the API, and the SHAP explanations don't change.

## Sanity-checked output (current synthetic data)

| SME | Base | Macro | Net | Why |
| --- | --- | --- | --- | --- |
| Sunrise Textiles | ~90 | +10 | ~100 | Clean records, textiles in an up-cycle |
| Apex Traders | ~56 | -4 | ~52 | Circular payment (-13), duplicate invoice (-6), utility mismatch, under-reported GST |
| New Venture Co | ~81 | +7 | ~88 | Clean but thin-file (fewer sources connected, new business) |
