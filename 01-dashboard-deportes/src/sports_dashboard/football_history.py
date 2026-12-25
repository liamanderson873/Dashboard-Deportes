"""Resumable free BSD football history, with coverage and explicit provider identities.

Fixture discovery is separate from expensive match detail. Missing historical
events are never inferred from results, and empty detail is recorded for audit.
"""
from __future__ import annotations

import argparse
import json
import os
from concurrent.futures import ThreadPoolExecutor, as_completed
from contextlib import nullcontext
from datetime import UTC, datetime
from pathlib import Path

from dotenv import dotenv_values
from sqlalchemy import Connection, text
from sqlalchemy.exc import SQLAlchemyError

from sports_dashboard.bsd import (
    BSD_OFFSET,
    LEAGUES,
    ROOT,
    BsdAccessError,
    BsdClient,
    BsdError,
    BsdUnavailableError,
    import_details,
    mark_replaced,
    reviewed_clubs,
    valid_id,
)
from sports_dashboard.db import get_engine, init_schema

STATUS = {"finished": "FINISHED", "upcoming": "SCHEDULED", "live": "IN_PLAY",
          "postponed": "POSTPONED", "cancelled": "CANCELLED", "replaced": "REPLACED",
          "unresolved": "UNRESOLVED"}
STATUS_ALIASES = {"notstarted": "upcoming", "canceled": "cancelled", "inprogress": "live"}


def discover_seasons(client, league_id):
    """All advertised seasons, newest first; no artificial history cutoff."""
    # This resource returns all seasons and rejects generic pagination params.
    data = client.get(f"leagues/{valid_id(league_id)}/seasons/")
    rows = data.get("results", data.get("seasons"))
    if not isinstance(rows, list) or any(not isinstance(s, dict) for s in rows):
        raise BsdError("Listado de temporadas no válido.")
    seen = set()
    for row in rows:
        valid_id(row.get("id"))
        year = row.get("year")
        if isinstance(year, bool) or not isinstance(year, int) or not 1800 <= year <= 2100 or year in seen:
            raise BsdError("Temporadas con año o identidad ambiguos.")
        seen.add(year)
    return sorted(rows, key=lambda s: s["year"], reverse=True)


def store_fixtures(engine, code, league_id, season, events):
    """Atomic validated season listing; does not call current-only squad endpoints."""
    seen = set()
    for e in events:
        if e.get("league_id") != league_id or e.get("season_id") != season["id"] or e.get("id") in seen:
            raise ValueError("Listado con identidad de temporada/partido incompatible.")
        seen.add(valid_id(e.get("id")))
        valid_id(e.get("home_team_id"))
        valid_id(e.get("away_team_id"))
        if STATUS_ALIASES.get(e.get("status"), e.get("status")) not in STATUS:
            raise BsdError("Estado de partido desconocido.")
        datetime.fromisoformat(e["event_date"].replace("Z", "+00:00"))
    events = mark_replaced(events)
    with engine.begin() as conn:
        conn.execute(text("""INSERT INTO competitions(code,name,area) VALUES(:code,:name,:area)
            ON CONFLICT(code) DO NOTHING"""), {"code": code, "name": LEAGUES[code][1], "area": LEAGUES[code][0]})
        conn.execute(text("""INSERT INTO bsd_seasons(competition,season,league_id,provider_season_id,name,imported_at)
            VALUES(:code,:year,:league,:sid,:name,now()) ON CONFLICT(competition,season)
            DO UPDATE SET league_id=EXCLUDED.league_id,provider_season_id=EXCLUDED.provider_season_id,
            name=EXCLUDED.name,imported_at=now()"""), {"code": code, "year": season["year"], "league": league_id,
            "sid": season["id"], "name": season.get("name", str(season["year"]))})
        teams = {e[f"{side}_team_id"]: e[f"{side}_team"] for e in events for side in ("home", "away")}
        if teams:
            conn.execute(text("INSERT INTO bsd_teams(id,name) VALUES(:id,:name) ON CONFLICT(id) DO NOTHING"),
                         [{"id": tid, "name": name} for tid, name in teams.items()])
        if events:
            conn.execute(text("""INSERT INTO bsd_matches(id,competition,season,home_team_id,away_team_id,
                utc_date,status,home_goals,away_goals,matchday,stage)
                VALUES(:id,:code,:year,:home_team_id,:away_team_id,:event_date,:stored_status,
                :hg,:ag,:round_number,:stage) ON CONFLICT(id) DO UPDATE SET
                utc_date=EXCLUDED.utc_date,status=EXCLUDED.status,home_team_id=EXCLUDED.home_team_id,
                away_team_id=EXCLUDED.away_team_id,home_goals=EXCLUDED.home_goals,
                away_goals=EXCLUDED.away_goals,matchday=EXCLUDED.matchday,stage=EXCLUDED.stage"""),
                [{**e, "code": code, "year": season["year"], "stage": e.get("stage"),
                  "stored_status": "replaced" if e.get("replaced_by") else STATUS_ALIASES.get(e["status"], e["status"]),
                  "hg": None if e.get("replaced_by") else e.get("home_score"),
                  "ag": None if e.get("replaced_by") else e.get("away_score"),
                  "round_number": e.get("round_number")} for e in events])
        conn.execute(text("""INSERT INTO football_history_runs(competition,season,fixtures_complete)
            VALUES(:code,:year,TRUE) ON CONFLICT(competition,season) DO UPDATE SET
            fixtures_complete=TRUE,fetched_at=now()"""), {"code": code, "year": season["year"]})


def mirror_bsd_to_core(engine, code, year):
    """Mirror BSD fixtures into existing web tables without mixing provider IDs.

    Explicit team maps win, then reviewed pairs. Existing fixtures of the same day or
    league round are reused. Unknown teams and matches receive a deterministic
    namespace; names are never fuzzy matched. An open connection keeps its transaction.
    """
    with nullcontext(engine) if isinstance(engine, Connection) else engine.begin() as c:
        teams = c.execute(text("""SELECT DISTINCT t.id,t.name,t.profile FROM bsd_teams t WHERE t.id IN
            (SELECT home_team_id FROM bsd_matches WHERE competition=:code AND season=:year
             UNION SELECT away_team_id FROM bsd_matches WHERE competition=:code AND season=:year)"""),
                          {"code": code, "year": year}).mappings().all()
        mapping = dict(c.execute(text("SELECT provider_team_id,local_team_id FROM bsd_team_map")).all())
        reviewed = reviewed_clubs()
        available = set(c.execute(text("SELECT id FROM teams WHERE id=ANY(:ids)"),
                                  {"ids": list(reviewed.values())}).scalars()) - set(mapping.values())
        for t in teams:
            if t["id"] in mapping:
                continue
            local = reviewed.get(t["id"])
            if local not in available:
                local = BSD_OFFSET + t["id"]
            if local >= 2_147_483_647:
                raise BsdError("Identificador excede el espacio reservado BSD.")
            words = t["name"].split()
            tla = ("".join(w[0] for w in words) if len(words) >= 3 else t["name"].replace(" ", "")[:3]).upper()[:3]
            c.execute(text("INSERT INTO teams(id,name,crest,tla) VALUES(:id,:name,:crest,:tla) ON CONFLICT(id) DO NOTHING"),
                      {"id": local, "name": t["name"], "crest": f"https://sports.bzzoiro.com/img/team/{t['id']}/", "tla": tla})
            c.execute(text("INSERT INTO bsd_team_map(local_team_id,provider_team_id) VALUES(:local,:provider) ON CONFLICT DO NOTHING"),
                      {"local": local, "provider": t["id"]})
            mapping[t["id"]] = local
        c.execute(text("""UPDATE teams t SET crest=COALESCE(t.crest,'https://sports.bzzoiro.com/img/team/'||mp.provider_team_id||'/'),
            tla=COALESCE(t.tla,upper(left(replace(t.name,' ',''),3)))
            FROM bsd_team_map mp WHERE mp.local_team_id=t.id AND t.id>=:offset
            AND (t.crest IS NULL OR t.tla IS NULL)"""), {"offset": BSD_OFFSET})
        # Choose each fixture's match once and keep it, even when it is rescheduled.
        # Providers disagree on provisional dates, so a league round also identifies a
        # match; knockout legs do not share that numbering. Only football-data matches
        # are candidates, and each goes to one fixture: a replay before its original.
        c.execute(text("""WITH pending AS (
              SELECT b.id,b.competition,b.season,b.utc_date,b.matchday,b.stage,h.local_team_id AS home,
                a.local_team_id AS away,b.status IN ('postponed','cancelled','replaced') AS off
              FROM bsd_matches b JOIN bsd_team_map h ON h.provider_team_id=b.home_team_id
              JOIN bsd_team_map a ON a.provider_team_id=b.away_team_id
              WHERE b.competition=:code AND b.season=:year AND NOT EXISTS(SELECT 1 FROM matches linked
                WHERE linked.id=b.core_match_id AND linked.competition=b.competition AND linked.season=b.season)),
            candidates AS (
              SELECT p.id,e.id AS core,e.utc_date::date<>p.utc_date::date AS moved,
                row_number() OVER(PARTITION BY e.id ORDER BY p.off,e.utc_date::date<>p.utc_date::date,p.id DESC) AS turn
              FROM pending p JOIN matches e ON e.competition=p.competition AND e.season=p.season
                AND e.home_team_id=p.home AND e.away_team_id=p.away AND e.id<:offset
                AND (e.stage IS NULL OR e.stage IS NOT DISTINCT FROM p.stage)
                AND (e.utc_date::date=p.utc_date::date OR (e.matchday=p.matchday
                  AND (p.stage IS NULL OR p.stage IN ('regular-season','league-phase'))))
              WHERE NOT EXISTS(SELECT 1 FROM matches own WHERE own.id=(:offset+p.id)::int)
                AND NOT EXISTS(SELECT 1 FROM bsd_matches taken WHERE taken.core_match_id=e.id)),
            chosen AS (SELECT DISTINCT ON(id) id,core FROM candidates WHERE turn=1 ORDER BY id,moved,core)
            UPDATE bsd_matches m SET core_match_id=COALESCE(chosen.core,(:offset+m.id)::int)
            FROM pending LEFT JOIN chosen USING(id) WHERE m.id=pending.id"""),
            {"code": code, "year": year, "offset": BSD_OFFSET})
        # Set-based upsert keeps century-long imports practical.
        # BSD has no status for results decided off the pitch, so football-data's stand.
        result = c.execute(text("""INSERT INTO matches(id,competition,season,home_team_id,away_team_id,
            utc_date,status,home_goals,away_goals,matchday,stage)
            SELECT m.core_match_id,m.competition,m.season,h.local_team_id,a.local_team_id,
            m.utc_date,CASE m.status WHEN 'finished' THEN 'FINISHED' WHEN 'upcoming' THEN 'SCHEDULED'
              WHEN 'live' THEN 'IN_PLAY' WHEN 'replaced' THEN 'REPLACED' WHEN 'cancelled' THEN 'CANCELLED'
              WHEN 'postponed' THEN 'POSTPONED' ELSE 'UNRESOLVED' END,
            m.home_goals,m.away_goals,m.matchday,m.stage
            FROM bsd_matches m JOIN bsd_team_map h ON h.provider_team_id=m.home_team_id
            JOIN bsd_team_map a ON a.provider_team_id=m.away_team_id
            WHERE m.competition=:code AND m.season=:year
              AND (m.status<>'replaced' OR EXISTS(SELECT 1 FROM matches known WHERE known.id=m.core_match_id))
            ON CONFLICT(id) DO UPDATE SET utc_date=EXCLUDED.utc_date,
            status=CASE WHEN matches.status='AWARDED' THEN matches.status ELSE EXCLUDED.status END,
            home_goals=CASE WHEN matches.status='AWARDED' THEN matches.home_goals ELSE EXCLUDED.home_goals END,
            away_goals=CASE WHEN matches.status='AWARDED' THEN matches.away_goals ELSE EXCLUDED.away_goals END,
            home_team_id=EXCLUDED.home_team_id,away_team_id=EXCLUDED.away_team_id,
            matchday=EXCLUDED.matchday,stage=EXCLUDED.stage"""), {"code": code, "year": year})
    return result.rowcount



def coverage(engine):
    with engine.connect() as c:
        return [dict(r) for r in c.execute(text("""SELECT m.competition,m.season,count(*)::int AS fixtures,
            count(*) FILTER(WHERE m.status='finished')::int AS finished,
            count(*) FILTER(WHERE m.status='finished' AND (m.stage IN ('regular-season','league-phase') OR m.stage IS NULL))::int AS regular_finished,
            count(*) FILTER(WHERE m.status='finished' AND m.stage IS NOT NULL AND m.stage NOT IN ('regular-season','league-phase'))::int AS other_finished,
            count(*) FILTER(WHERE jsonb_typeof(m.stats->'stats')='object' AND m.stats->'stats'<>'{}'::jsonb)::int AS with_stats,
            COALESCE(sum(CASE WHEN jsonb_typeof(m.stats->'shotmap')='array'
                THEN jsonb_array_length(m.stats->'shotmap') ELSE 0 END),0)::int AS shots,
            count(*) FILTER(WHERE EXISTS(SELECT 1 FROM bsd_player_matches p WHERE p.match_id=m.id AND p.minutes>0))::int AS with_players
            FROM bsd_matches m GROUP BY m.competition,m.season ORDER BY m.competition,m.season DESC""")).mappings()]


def write_manifest(path, engine, discovered, client, status):
    data = {"provider": "BSD", "generated_at": datetime.now(UTC).isoformat(), "status": status,
            "requests": client.used, "discovered": discovered, "coverage": coverage(engine),
            "license": "https://sports.bzzoiro.com/docs/api-license/"}
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    temporary.replace(path)


def collect_history(engine, client, codes, *, all_seasons=True, years=None, details_limit=0,
                    refresh=False, manifest=Path("data/external/football-history/manifest.json")):
    leagues = list(client.pages("leagues/", {"limit": 200}))
    discovered = {}
    status = "complete"
    try:
        for code in codes:
            country, name = LEAGUES[code]
            candidates = [r for r in leagues if r.get("country") == country and r.get("name") == name and r.get("is_women") is False]
            if len(candidates) != 1:
                raise BsdError(f"No se puede identificar {code} de forma inequívoca.")
            league = candidates[0]
            seasons = discover_seasons(client, league["id"])
            discovered[code] = [{"year": s["year"], "id": s["id"]} for s in seasons]
            current = (league.get("current_season") or {}).get("year")
            for season in seasons:
                if years and season["year"] not in years:
                    continue
                if not all_seasons and not years and season["year"] != current:
                    continue
                params = {"code": code, "year": season["year"]}
                with engine.connect() as c:
                    done = c.execute(text("SELECT fixtures_complete FROM football_history_runs WHERE competition=:code AND season=:year"), params).scalar()
                if not done or refresh or season["year"] == current:
                    events = list(client.pages("events/", {"league_id": league["id"], "season_id": season["id"], "limit": 200}))
                    store_fixtures(engine, code, league["id"], season, events)
                mirrored = mirror_bsd_to_core(engine, code, season["year"])
                print(f"{code} {season['year']}: {mirrored} partidos guardados; {client.used} peticiones", flush=True)
                write_manifest(manifest, engine, discovered, client, "running")
        if details_limit:
            collect_details(engine, client, codes, years=years, limit=details_limit, refresh=refresh)
    except BsdAccessError:
        status = "quota-or-access-stopped"
        raise
    except (BsdError, ValueError, SQLAlchemyError):
        status = "partial-error"
        raise
    finally:
        write_manifest(manifest, engine, discovered, client, status)


def collect_details(engine, client, codes, *, years=None, limit=500, refresh=False, workers=4):
    """Finite recent-first batch. Empty responses are recorded, not retried forever.

    A provider outage is not an answer: it is left unrecorded for the next run.
    """
    with engine.connect() as c:
        current_year = c.execute(text("SELECT max(season) FROM bsd_matches WHERE competition=ANY(:codes)"), {"codes": codes}).scalar() or datetime.now(UTC).year
        pending = c.execute(text("""WITH eligible AS (SELECT m.*,
            row_number() OVER(PARTITION BY competition,season ORDER BY utc_date DESC,id DESC) AS lane
            FROM bsd_matches m WHERE competition=ANY(:codes)
            AND status='finished' AND utc_date<=now() AND (:all_years OR season=ANY(:years))
            AND (:refresh OR NOT EXISTS(SELECT 1 FROM football_detail_attempts a WHERE a.match_id=m.id))
            AND NOT EXISTS(SELECT 1 FROM bsd_player_matches p WHERE p.match_id=m.id))
            SELECT * FROM eligible
            ORDER BY CASE WHEN season=:current_year THEN 0 ELSE ceil((:current_year-season)/2.0) END,
              lane,season DESC,competition,id DESC LIMIT :limit"""),
            {"codes": codes, "limit": limit, "all_years": not years, "years": list(years or []),
             "refresh": refresh, "current_year": current_year}).mappings().all()

    def one(row):
        outcome = "complete"
        try:
            import_details(engine, client, {"id": row["id"], "home_team_id": row["home_team_id"],
                           "away_team_id": row["away_team_id"]}, row["competition"], row["season"])
        except BsdAccessError:
            raise
        except BsdUnavailableError:
            return "failed"
        except BsdError:
            outcome = "partial-or-empty"
        with engine.begin() as c:
            c.execute(text("""INSERT INTO football_detail_attempts(match_id,outcome) VALUES(:id,:outcome)
                ON CONFLICT(match_id) DO UPDATE SET outcome=EXCLUDED.outcome,attempted_at=now()"""),
                {"id": row["id"], "outcome": outcome})
        return outcome

    completed = partial = failed = 0
    with ThreadPoolExecutor(max_workers=workers) as pool:
        futures = {pool.submit(one, row): row["id"] for row in pending}
        try:
            for f in as_completed(futures):
                outcome = f.result()
                completed += outcome == "complete"
                partial += outcome == "partial-or-empty"
                failed += outcome == "failed"
                done = completed + partial + failed
                if done % 25 == 0 or done == len(pending):
                    print(f"Detalles: {completed} completos, {partial} parciales/vacíos, {failed} sin respuesta (se reintentarán); {client.used} peticiones", flush=True)
        except Exception:
            for f in futures:
                f.cancel()
            raise
    return {"complete": completed, "partial": partial, "failed": failed, "selected": len(pending)}


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--competitions", nargs="+", choices=LEAGUES, default=list(LEAGUES))
    parser.add_argument("--all-seasons", action="store_true")
    parser.add_argument("--years", nargs="+", type=int)
    parser.add_argument("--details-limit", type=int, default=0)
    parser.add_argument("--fixtures-only", action="store_true")
    parser.add_argument("--details-only", action="store_true")
    parser.add_argument("--refresh", action="store_true")
    parser.add_argument("--budget", type=int, default=7000)
    parser.add_argument("--manifest", type=Path, default=Path("data/external/football-history/manifest.json"))
    args = parser.parse_args(argv)
    if args.details_limit < 0:
        parser.error("--details-limit debe ser >=0")
    values = {**dotenv_values(ROOT / ".env"), **os.environ}
    engine = None
    try:
        if not values.get("DATABASE_URL"):
            raise BsdError("Falta DATABASE_URL.")
        client = BsdClient(values.get("BZZOIRO_API_KEY", ""), args.budget)
        engine = get_engine(values["DATABASE_URL"])
        init_schema(engine)
        if args.details_only:
            detail_status = "details-batch-complete"
            try:
                collect_details(engine, client, args.competitions, years=args.years,
                                limit=args.details_limit, refresh=args.refresh)
            except BsdAccessError:
                detail_status = "quota-or-access-stopped"
                raise
            except (BsdError, SQLAlchemyError):
                detail_status = "partial-error"
                raise
            finally:
                write_manifest(args.manifest, engine, {}, client, detail_status)
        else:
            collect_history(engine, client, args.competitions, all_seasons=args.all_seasons,
                            years=args.years, details_limit=0 if args.fixtures_only else args.details_limit,
                            refresh=args.refresh, manifest=args.manifest)
    except (BsdError, ValueError) as exc:
        parser.exit(1, f"Histórico parcial conservado: {exc}\n")
    except SQLAlchemyError as exc:
        parser.exit(1, f"Base de datos: {type(exc).__name__}; importación parcial conservada.\n")
    finally:
        if engine is not None:
            engine.dispose()


if __name__ == "__main__":
    main()
