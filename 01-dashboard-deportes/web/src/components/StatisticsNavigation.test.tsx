// @vitest-environment jsdom
import {expect,it,afterEach} from "vitest";
import {cleanup,render,screen,within} from "@testing-library/react";
import {SectionNav} from "./SectionNav";
afterEach(cleanup);
it("exposes five primary areas and keeps both personal destinations",()=>{
 render(<SectionNav slug="pd" season={2026} active="mi-once" />);
 const nav=within(screen.getByRole('navigation',{name:'Secciones'}));
 expect(nav.getAllByRole('link')).toHaveLength(5);
 expect(nav.getByRole('link',{name:'Estadísticas'}).getAttribute('href')).toBe('/pd/2026/estadisticas');
 expect(nav.getByRole('link',{name:'Mi espacio'}).getAttribute('aria-current')).toBe('location');
 const personal=within(screen.getByRole('navigation',{name:'Mi espacio'}));
 expect(personal.getByRole('link',{name:'Seguimiento'}).getAttribute('href')).toBe('/pd/2026/seguimiento');
 expect(personal.getByRole('link',{name:'Mi once'}).getAttribute('href')).toBe('/pd/2026/mi-once');
});
