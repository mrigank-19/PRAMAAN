# Scoring service

FastAPI service with a LightGBM credit-score model, SHAP explanations, a macro adjustment
layer and a networkx money-flow graph for circular-transaction detection.

It is stateless. The Spring Boot backend reads an SME's records from Postgres and sends them:

- `POST /score` — base score + macro adjustment = net score, with ranked reasons.
  A business with a circular money flow is excluded: `net_score = -1`, `excluded = true`.
- `POST /fraud` — the detected cycles, hops and the bank transaction ids involved.
- `GET /health`

Run: `python -m pip install -r requirements.txt && python train.py && python -m uvicorn main:app --port 8000`

The model is trained on synthetic rows (`train.py`, fixed seed) because three demo businesses are far too few to train on.
Tests: `python -m pytest -q tests`.

## Circular-transaction detection (`graph_fraud.py`)

Builds a directed graph from the SME's bank statement plus counterparty-to-counterparty flows,
enumerates cycles through the SME with `networkx.simple_cycles`, and keeps those that behave like
a round trip: closes within 30 days, and 85–105% of the money comes back, for at least ₹1 lakh.
It never reads the synthetic data's `is_circular_flag` label (a test proves this).
