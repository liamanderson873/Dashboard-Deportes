"""Independent-Poisson season simulation, with explicit tie-break limitations."""

import numpy as np


def simulate_league(table, fixtures, runs=10000, competition="PD", seed=42):
    if not 1 <= runs <= 100000 or len(table) < 2:
        raise ValueError("Simulation needs 2+ teams and 1..100000 runs")
    ids = [r["team_id"] for r in table]
    if len(set(ids)) != len(ids):
        raise ValueError("Duplicate teams")
    index = {tid: i for i, tid in enumerate(ids)}
    points = np.repeat(np.array([r["points"] for r in table], dtype=float)[:, None], runs, axis=1)
    gf = np.repeat(np.array([r["gf"] for r in table], dtype=float)[:, None], runs, axis=1)
    ga = np.repeat(np.array([r["ga"] for r in table], dtype=float)[:, None], runs, axis=1)
    if not np.isfinite(np.array([points, gf, ga])).all() or np.any(points < 0) or np.any(gf < 0) or np.any(ga < 0):
        raise ValueError("Invalid initial points or goals")
    record_known = []
    records = []
    for row in table:
        fields = [row.get(key) for key in ("wins", "draws", "losses")]
        if all(value is None for value in fields):
            # Zero points alone cannot reveal an existing losing record.
            if row.get("played") == 0 and row["points"] == 0:
                fields = [0, 0, 0]
            else:
                record_known.append(False)
                records.append([0, 0, 0])
                continue
        if any(isinstance(v, bool) or not isinstance(v, (int, float)) or not np.isfinite(v)
               or v < 0 or int(v) != v for v in fields):
            raise ValueError("Initial wins/draws/losses must be complete nonnegative integer counts")
        if 3 * fields[0] + fields[1] != row["points"]:
            raise ValueError("Initial points do not match wins and draws")
        if row.get("played") is not None and row["played"] != sum(fields):
            raise ValueError("Initial played count does not match the record")
        record_known.append(True)
        records.append(fields)
    wins, draws, losses = [np.repeat(np.array(records, dtype=float)[:, i, None], runs, axis=1)
                          for i in range(3)]
    rng = np.random.default_rng(seed)
    for f in fixtures:
        h, a = index.get(f["home_team_id"]), index.get(f["away_team_id"])
        rates = np.array([f["home_rate"], f["away_rate"]], dtype=float)
        if h is None or a is None or h == a or not np.isfinite(rates).all() or np.any(rates <= 0) or np.any(rates > 15):
            raise ValueError("Invalid fixture teams or goal rates")
        hg, ag = rng.poisson(rates[:, None], size=(2, runs))
        wins[h] += hg > ag
        draws[h] += hg == ag
        losses[h] += hg < ag
        wins[a] += ag > hg
        draws[a] += ag == hg
        losses[a] += ag < hg
        points[h] += 3 * (hg > ag) + (hg == ag)
        points[a] += 3 * (ag > hg) + (hg == ag)
        gf[h] += hg
        ga[h] += ag
        gf[a] += ag
        ga[a] += hg
    # Seeded random final tie-break prevents low provider IDs being favored.
    order = np.lexsort((rng.random(points.shape), -gf, -(gf - ga), -points), axis=0)
    positions = np.argsort(order, axis=0) + 1
    teams = []
    relegated = 4 if competition == "SD" else 2 if competition in {"BL1", "FL1"} else 3
    for i, r in enumerate(table):
        row = dict(team_id=r["team_id"], name=r.get("name", str(r["team_id"])),
                   champion=float(np.mean(positions[i] == 1)), expected_points=float(points[i].mean()),
                   relegation=float(np.mean(positions[i] > len(table) - relegated)),
                   expected_position=float(positions[i].mean()))
        if record_known[i]:
            row.update(expected_wins=float(wins[i].mean()), expected_draws=float(draws[i].mean()),
                       expected_losses=float(losses[i].mean()))
        if competition in {"BL1", "FL1"}:
            row["relegation_playoff_place"] = float(np.mean(positions[i] == len(table) - 2))
        if competition == "SD":
            row.update(direct_promotion=float(np.mean(positions[i] <= 2)),
                       promotion_playoff_place=float(np.mean((positions[i] >= 3) & (positions[i] <= 6))))
        else:
            row["top4"] = float(np.mean(positions[i] <= 4))
        teams.append(row)
    return {"runs": runs, "seed": seed, "teams": teams,
            "tie_break_warning": "Desempates aproximados por DG y goles; no aplica head-to-head ni sanciones. Empates restantes aleatorios.",
            "method": "Poisson independiente con tasas fijas para el calendario restante; sin calibrador posterior ni simulación del playoff."}
