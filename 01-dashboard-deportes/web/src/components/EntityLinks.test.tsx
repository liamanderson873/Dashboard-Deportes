// @vitest-environment jsdom
import {afterEach,expect,it,vi} from "vitest";
import {cleanup,render,screen} from "@testing-library/react";
import {Comparison} from "./PlayerProfile";
import {LineupPitch} from "./LineupPitch";
import {aggregatePlayers,type PlayerData} from "@/lib/player-analytics";
import {EMPTY_PERSONAL} from "@/lib/personal-state";
import {LeagueHeader} from "./LeagueHeader";
import {COMPETITIONS} from "@/lib/competitions";
import {SquadList} from "./SquadList";
vi.mock('next/navigation',()=>({usePathname:()=>location.pathname,useSearchParams:()=>new URLSearchParams(location.search)}));
// jsdom has no matchMedia; buttons with motion ask for it.
vi.stubGlobal('matchMedia',()=>({matches:true,addEventListener(){},removeEventListener(){}}));
afterEach(cleanup);
const data:PlayerData={ready:true,imported:null,teams:[],matches:[],appearances:[],players:[{id:45,name:"Jugador conocido",position:"G",birth:null,nationality:null,teamIds:[]},{id:46,name:"Otro jugador",position:"G",birth:null,nationality:null,teamIds:[]}]};
it("opens both players from a football comparison",()=>{
 const rows=aggregatePlayers(data.players,data.appearances);
 render(<Comparison one={rows[0]} two={rows[1]} per90={false} cohort={rows} minimum={0} base="/pd/2026"/>);
 expect(screen.getByRole('link',{name:'Jugador conocido'}).getAttribute('href')).toBe('/pd/2026/jugador/45');
 expect(screen.getByRole('link',{name:'Otro jugador'}).getAttribute('href')).toBe('/pd/2026/jugador/46');
});
it("keeps lineup selection separate from the selected player's profile link",()=>{
 render(<LineupPitch data={data} state={{...EMPTY_PERSONAL,eleven:[45,...EMPTY_PERSONAL.eleven.slice(1)]}} update={()=>{}} base="/pd/2026"/>);
 expect(screen.getByRole('button',{name:/Jugador conocido/})).toBeTruthy();
 expect(screen.getByRole('link',{name:'Ver ficha de Jugador conocido'}).getAttribute('href')).toBe('/pd/2026/jugador/45');
});
it("offers a filtered ranking return in the shared header used by team profiles",()=>{
 const target='/pd/2026/estadisticas?view=teams&metric=xg';
 window.history.pushState(null,'',`/pd/2026/equipo/81?from=${encodeURIComponent(target)}`);
 render(<LeagueHeader context={{competition:COMPETITIONS[0],season:2026,seasons:[2026],seasonsByCompetition:{PD:[2026]}}} section={null} title="Equipo" subtitle="Perfil de equipo" />);
 expect(screen.getByRole('link',{name:'Volver al ranking filtrado'}).getAttribute('href')).toBe(target);
});
it("offers search for a legacy squad name instead of guessing a BSD profile id",()=>{
 render(<SquadList base="/pd/2026" on={new Date('2026-11-01')} players={[{id:45,name:'Jugador conocido',position:'Goalkeeper',nationality:null,dateOfBirth:null}]} />);
 expect(screen.getByRole('link',{name:/Jugador conocido/}).getAttribute('href')).toBe('/pd/2026/jugadores?q=Jugador%20conocido&min=0');
});
