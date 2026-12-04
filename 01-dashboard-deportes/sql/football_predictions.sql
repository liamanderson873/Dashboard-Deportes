CREATE TABLE IF NOT EXISTS football_prediction_history (
 comp TEXT NOT NULL, season INTEGER NOT NULL, match_id BIGINT NOT NULL,
 model_version TEXT NOT NULL, issued_at TIMESTAMPTZ NOT NULL,
 data_cutoff TIMESTAMPTZ NOT NULL, kickoff TIMESTAMPTZ NOT NULL,
 home_team_id BIGINT NOT NULL, away_team_id BIGINT NOT NULL,
 home TEXT NOT NULL, away TEXT NOT NULL,
 home_rate DOUBLE PRECISION NOT NULL CHECK(home_rate > 0 AND home_rate <= 15),
 away_rate DOUBLE PRECISION NOT NULL CHECK(away_rate > 0 AND away_rate <= 15),
 p_home DOUBLE PRECISION NOT NULL CHECK(p_home BETWEEN 0 AND 1),
 p_draw DOUBLE PRECISION NOT NULL CHECK(p_draw BETWEEN 0 AND 1),
 p_away DOUBLE PRECISION NOT NULL CHECK(p_away BETWEEN 0 AND 1),
 CHECK(data_cutoff <= issued_at AND issued_at < kickoff),
 CHECK(abs(p_home + p_draw + p_away - 1) < 0.00001),
 PRIMARY KEY(comp,season,match_id,model_version)
);
CREATE INDEX IF NOT EXISTS football_prediction_history_season ON football_prediction_history(comp,season,kickoff);
