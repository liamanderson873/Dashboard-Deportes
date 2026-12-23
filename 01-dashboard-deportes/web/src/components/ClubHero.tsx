"use client";

import Image from "next/image";
import { useState, type CSSProperties, type ReactNode } from "react";
import { clubPhotoOptions, type ClubPhotoMode } from "@/lib/club-photos";
import { FootballTeamLogo } from "./TeamCrest";

export type ClubHeroIdentity = { id: number; name: string; playerId?: number };

/** One photo at a time: an editorial composition, with no automatic carousel. */
export function ClubHero({ club, season, title, subtitle, seasonControl }: {
  club: ClubHeroIdentity;
  season: number;
  title: string;
  subtitle: string;
  seasonControl: ReactNode;
}) {
  const [mode, setMode] = useState<ClubPhotoMode>("season");
  const [selectedId, setSelectedId] = useState(club.playerId === 1575 && club.id === 5335 ? "racing-pablo-2026" : "");
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const options = clubPhotoOptions(club.id, season, mode);
  const hasEditorialPhotos = clubPhotoOptions(club.id, season, "season").length > 0 || clubPhotoOptions(club.id, season, "iconic").length > 0;
  const photo = options.find((item) => item.id === selectedId) ?? options[0];
  const available = !!photo && failedSrc !== photo.src;
  const changeMode = (next: ClubPhotoMode) => {
    setMode(next);
    setSelectedId("");
  };
  const photoStyle = photo ? {
    "--photo-position": photo.position,
    "--photo-mobile-position": photo.mobilePosition ?? photo.position,
  } as CSSProperties : undefined;

  const tools = (
      <div className="club-editorial-tools">
        <div className="club-photo-preference">
          {hasEditorialPhotos && <div className="club-photo-switch" role="group" aria-label="Fotografía de fondo">
            <button type="button" aria-pressed={mode === "season"} onClick={() => changeMode("season")}>Esta temporada</button>
            <button type="button" aria-pressed={mode === "iconic"} onClick={() => changeMode("iconic")}>Momento icónico</button>
          </div>}
          {options.length > 1 && (
            <label className="club-photo-choice">Fotografía
              <select value={photo.id} onChange={(event) => setSelectedId(event.target.value)}>
                {options.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
              </select>
            </label>
          )}
        </div>
        <div className="club-season-control">{seasonControl}</div>
        <div className="club-photo-caption" aria-live="polite" aria-atomic="true">
          {available ? <>
            <p><strong>{photo.title}</strong><span>{photo.date}. {photo.author}.</span></p>
            <div className="club-photo-links">
              <a href={photo.source} target="_blank" rel="noopener noreferrer">Fuente de la foto ↗</a>
              <a href={photo.src} target="_blank" rel="noopener noreferrer">Ver foto completa ↗</a>
              {photo.license && <a href={photo.license} target="_blank" rel="noopener noreferrer">Licencia</a>}
            </div>
          </> : <p>{photo ? "No se ha podido cargar esta fotografía." : mode === "season"
            ? `Todavía no hay una fotografía seleccionada para la temporada ${season}-${String(season + 1).slice(-2)}.`
            : "Todavía no hay una fotografía icónica seleccionada para este club."}</p>}
        </div>
      </div>
  );
  return (
    <header id="contenido" className="club-editorial scroll-mt-28" aria-label={`Ficha de ${title}`}>
      <div className={`club-editorial-stage${available ? " has-photo" : ""}`} style={photoStyle} data-framing={available ? photo.framing : undefined}>
        {available && (
          <div className="club-editorial-photo" aria-hidden="true">
            <Image key={photo.id} src={photo.src} alt="" fill
              sizes="(max-width: 639px) 100vw, (max-width: 1279px) 80vw, 900px"
              preload quality={90} onError={() => setFailedSrc(photo.src)} />
          </div>
        )}
        <div className="club-editorial-copy">
          <FootballTeamLogo id={club.id} name={club.name} size={72} />
          <div className="min-w-0">
            <span className="club-editorial-kicker">{title === club.name ? "Ficha de equipo" : club.name}</span>
            <h1 className="display club-title-plate"><span>{title}</span></h1>
            <p className="club-subtitle-plate">{subtitle}</p>
            {available && <span className="club-photo-badge">{mode === "iconic" ? "Momento icónico" : `Temporada ${season}-${String(season + 1).slice(-2)}`}</span>}
          </div>
        </div>
      </div>
      {club.playerId ? <details><summary>Temporada {season}–{String(season+1).slice(-2)} · Foto y créditos</summary>{tools}</details> : tools}
    </header>
  );
}
