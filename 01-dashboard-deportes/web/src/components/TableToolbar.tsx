"use client";
export function TableToolbar({ query, onQuery, searchLabel, order, onOrder, options, count, total }: {
  query: string; onQuery: (value: string) => void; searchLabel: string;
  order: string; onOrder: (value: string) => void; options: { value: string; label: string }[];
  count: number; total: number;
}) {
  return <div className="table-toolbar">
    <label className="table-search"><span>{searchLabel}</span><input type="search" value={query} onChange={e => onQuery(e.target.value)} placeholder="Escribe un nombre…" /></label>
    <label><span>Ordenar {searchLabel.includes("goleador") ? "goleadores" : "equipos"}</span><select value={order} onChange={e => onOrder(e.target.value)}>{options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
    <div className="table-toolbar-status"><span role="status">{count} de {total}</span><button type="button" onClick={() => { onQuery(""); onOrder(options[0].value); }} disabled={!query && order === options[0].value}>Restablecer tabla</button></div>
  </div>;
}
export function foldTableName(text: string) { return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); }
