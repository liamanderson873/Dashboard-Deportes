"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";
import { clothFor, inkFor } from "@/lib/cloth";
import { clubPhotoOptions } from "@/lib/club-photos";
import { vars } from "@/lib/css-vars";
import { ShirtBack } from "./fichas/ClubCloth";
import { FootballTeamLogo } from "./TeamCrest";

export type ClubHeroIdentity = { id: number; name: string; player?: { id: number; number: number | null } };

const MODES = { season: "Esta temporada", iconic: "Momento icónico" } as const;

/** Top of a club or player page. The photo melts into the ground of the page; a player who is not in it gets the club's shirt. */
export function ClubHero({ club, season, title, subtitle, seasonControl }: {
  club: ClubHeroIdentity;
  season: number;
  title: string;
  subtitle: string;
  seasonControl: ReactNode;
}) {
  const { player } = club;
  const [chosen, setChosen] = useState("");
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const photos = (["season", "iconic"] as const).flatMap((mode) => clubPhotoOptions(club.id, season, mode)
    .filter((item) => !player || item.players?.includes(player.id))
    .map((item, i) => ({ ...item, label: i ? `${MODES[mode]}, ${i + 1}` : MODES[mode] })));
  const photo = photos.find((item) => item.id === chosen) ?? photos[0];
  const available = !!photo && failedSrc !== photo.src;
  // A small or upright photo would look blurred or cut across the whole page.
  const fit = !available ? undefined : photo.width >= 1400 && photo.width / photo.height >= 1.3 ? "wide" : "side";
  const [first, ...rest] = player ? title.split(" ") : [title];

  return (
    <header id="contenido" className="club-hero scroll-mt-28" aria-label={`Ficha de ${title}`} data-photo={fit} data-player={player ? "" : undefined}>
      {available ? (
        <div className="club-hero-photo" aria-hidden="true" style={vars({ "--at": photo.position, "--at-phone": photo.mobilePosition ?? photo.position })}>
          <Image key={photo.id} src={photo.src} alt="" fill sizes={fit === "wide" ? "(max-width: 639px) 180vw, 100vw" : "(max-width: 639px) 100vw, 60vw"}
            preload quality={90} onError={() => setFailedSrc(photo.src)} />
        </div>
      ) : player && <ShirtBack cloth={clothFor(club)} ink={inkFor(club)} name={title} number={player.number} />}
      <div className="club-hero-copy">
        <FootballTeamLogo id={club.id} name={club.name} size={124} />
        <div>
          <h1 className="display" style={vars({ "--n": Math.max(6, rest.length ? rest.join(" ").length : title.length) })}>
            {rest.length ? <><small>{first}</small> {rest.join(" ")}</> : title}
          </h1>
          <p>{subtitle}</p>
        </div>
      </div>
      <div className="club-hero-tools">
        {(available || !player) && <div className="club-hero-caption" aria-live="polite" aria-atomic="true">
          {available ? <>
            <p><strong>{photo.title}</strong><span>{photo.date}. {photo.author}.</span></p>
            <p>
              <a href={photo.source} target="_blank" rel="noopener noreferrer">Fuente de la foto ↗</a>
              <a href={photo.src} target="_blank" rel="noopener noreferrer">Ver foto completa ↗</a>
              {photo.license && <a href={photo.license} target="_blank" rel="noopener noreferrer">Licencia</a>}
            </p>
          </> : <p>{photo ? "No se ha podido cargar esta fotografía." : `Todavía no hay una fotografía seleccionada para la temporada ${season}-${String(season + 1).slice(-2)}.`}</p>}
        </div>}
        {photos.length > 1 && <div className="club-hero-thumbs" role="group" aria-label="Fotografía de la cabecera">
          {photos.map((item) => (
            <button key={item.id} type="button" aria-pressed={item === photo} onClick={() => setChosen(item.id)}>
              <Image src={item.src} alt="" fill sizes="190px" style={{ objectPosition: item.position }} />
              <span>{item.label}</span>
            </button>
          ))}
        </div>}
        <div className="club-hero-season">{seasonControl}</div>
      </div>
    </header>
  );
}
