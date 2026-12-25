# AquaSentry AI — AI Readiness & Model Evaluation Report

- **Model bundle ready:** `True`
- **Trained at:** `2026-12-24T09:20:20.017392+00:00`
- **Training sample:** `593` official CGWB monitoring wells (Jan 2026) across `26` AP districts

## Verified 5-Fold Cross-Validation Metrics
- **Depth Regressor:** `RandomForestRegressor (200 trees, max_depth=8)`
  - MAE: `2.823 m` | R²: `0.139`
- **Risk Classifier (≥8 m bgl):** `RandomForestClassifier (balanced, 200 trees, max_depth=7)`
  - Accuracy: `0.836` | Weighted F1: `0.844` | Positive-class F1: `0.26`

## Honest Scientific Limitations
- Trained on a single-season official CGWB snapshot (Jan 2026, n=593 wells) joined to district-scale predictors; NOT a multi-year borewell-level time-series forecast.
- Predicts spatial groundwater depth tendency and watch/risk screening only — always verify with local field piezometer / pump tests before drilling.
- Outputs are strictly labeled 'Model estimate'.

## Readiness Notes
- All ML outputs are strictly labeled `Model estimate`.
- Single-season snapshot cannot be presented as a multi-year borewell forecast.
- Future Phase 4/ML expansion requires multi-year time-series CGWB & IMD station archives for chronological validation.
