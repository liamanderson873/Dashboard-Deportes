-- Derived model outputs only; no BSD raw datasets or model weights.
CREATE TABLE IF NOT EXISTS football_model_reports (
    comp TEXT NOT NULL,
    season INTEGER NOT NULL,
    report JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (comp, season)
);
