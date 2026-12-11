#!/usr/bin/env python3
"""
Trains the CredBridge credit-scoring model.

We only have 3 demo SMEs — nowhere near enough to train on. So this
generates a larger synthetic *training* dataset (thousands of plausible
feature rows) with a hand-designed scoring formula as "ground truth" (it
encodes the same domain logic the report describes: stable cash flow,
verified data, no fraud flags -> higher score). LightGBM then learns to
approximate that formula from examples, and SHAP explains which features
drove any one prediction.

This is a legitimate, common pattern when no real labelled outcomes exist
yet: the model learns the shape of a credible scoring function, and gets
retrained on real repayment outcomes once the platform has them.

Usage:
    pip install -r requirements.txt
    python train.py
"""
import random

import joblib
import lightgbm as lgb
import numpy as np

from features import FEATURE_NAMES

random.seed(7)
np.random.seed(7)

N_SAMPLES = 4000
MODEL_PATH = "model/lgbm_model.joblib"


def sample_row() -> dict[str, float]:
    return {
        "inflow_stability": np.random.beta(5, 2),
        "revenue_trend": np.random.normal(0, 0.3),
        "customer_concentration": np.random.beta(2, 4),
        "tax_compliance_ratio": np.clip(np.random.normal(1.0, 0.3), 0, 3),
        "verified_source_ratio": np.random.beta(3, 2),
        "flagged_record_ratio": np.random.beta(1.5, 6),
        "utility_consistency_ratio": np.random.beta(5, 2),
        "duplicate_invoice_flag": float(np.random.rand() < 0.12),
        "circular_txn_flag": float(np.random.rand() < 0.08),
        "years_in_operation_norm": np.random.beta(2, 2),
    }


def ground_truth_score(row: dict[str, float]) -> float:
    score = 50.0
    score += row["inflow_stability"] * 15
    score += row["revenue_trend"] * 10
    score -= row["customer_concentration"] * 10
    score += (1 - abs(row["tax_compliance_ratio"] - 1)) * 10
    score += row["verified_source_ratio"] * 10
    score -= row["flagged_record_ratio"] * 25
    score += row["utility_consistency_ratio"] * 10
    score -= row["duplicate_invoice_flag"] * 8
    score -= row["circular_txn_flag"] * 15
    score += row["years_in_operation_norm"] * 10
    score += np.random.normal(0, 3)  # noise, so it's not a perfectly learnable formula
    return float(np.clip(score, 0, 100))


def _train_test_split(X: np.ndarray, y: np.ndarray, test_size: float = 0.2):
    n = len(X)
    idx = np.random.permutation(n)
    n_test = int(n * test_size)
    test_idx, train_idx = idx[:n_test], idx[n_test:]
    return X[train_idx], X[test_idx], y[train_idx], y[test_idx]


def main() -> None:
    rows = [sample_row() for _ in range(N_SAMPLES)]
    X = np.array([[row[name] for name in FEATURE_NAMES] for row in rows])
    y = np.array([ground_truth_score(row) for row in rows])

    X_train, X_test, y_train, y_test = _train_test_split(X, y, test_size=0.2)

    model = lgb.LGBMRegressor(
        n_estimators=200,
        max_depth=4,
        learning_rate=0.05,
        num_leaves=15,
        random_state=7,
        verbosity=-1,
    )
    model.fit(X_train, y_train)

    preds = model.predict(X_test)
    mae = float(np.mean(np.abs(y_test - preds)))
    ss_res = float(np.sum((y_test - preds) ** 2))
    ss_tot = float(np.sum((y_test - np.mean(y_test)) ** 2))
    r2 = 1 - ss_res / ss_tot
    print(f"Trained on {len(X_train)} rows, tested on {len(X_test)}.")
    print(f"  MAE: {mae:.2f} points (0-100 scale)")
    print(f"  R^2: {r2:.3f}")

    joblib.dump({"model": model, "feature_names": FEATURE_NAMES}, MODEL_PATH)
    print(f"Saved model -> {MODEL_PATH}")


if __name__ == "__main__":
    main()
