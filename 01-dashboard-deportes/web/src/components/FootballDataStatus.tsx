import type { FootballForecastStatus } from "@/lib/model-evidence";
import { MATCH_TIME_ZONE } from "@/lib/matches";

const date = (value: string | null) => value
  ? new Date(value).toLocaleString("es-ES", { timeZone: MATCH_TIME_ZONE, dateStyle: "short", timeStyle: "short" })
  : "Sin fecha registrada";

export function FootballDataStatus({ status }: { status: FootballForecastStatus }) {
  return <section aria-labelledby="forecast-status-title" className="mb-6 rounded-panel border border-border bg-card p-5">
    <h2 id="forecast-status-title" className="display text-xl">Datos y seguimiento de predicciones</h2>
    <p className="mt-2 text-sm text-muted">Calendario y resultados consultados: <strong className="text-fg">{date(status.checkedAt)}</strong> · Madrid.</p>
    <p className="mt-1 text-xs text-muted">Último detalle de partido importado: {date(status.detailUpdatedAt)}. Actualizar resultados no actualiza automáticamente las estadísticas detalladas ni reentrena el modelo.</p>
    <dl className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
      {[
        ["Pronósticos registrados", status.total],
        ["Con resultado evaluable", status.resolved],
        ["En espera de resultado", status.awaitingResult],
        ["Con fecha futura", status.scheduled],
      ].map(([label, count]) => <div key={label} className="rounded-control border border-border bg-surface-2 p-3">
        <dt className="text-sm text-muted">{label}</dt><dd className="display mt-1 text-3xl">{count}</dd>
      </div>)}
    </dl>
    {status.awaitingResult > 0 && <p className="mt-3 border-l-4 border-accent pl-3 text-sm">Hay {status.awaitingResult} encuentros cuya hora de inicio importada ya ha pasado y aún no tienen resultado final evaluable. Pueden estar en juego, aplazados o pendientes de actualización del proveedor.</p>}
    {status.unavailable > 0 && <p className="mt-3 text-sm text-muted">{status.unavailable} pronósticos excluidos por cancelación, sustitución o cambios de identidad o fecha que impiden evaluarlos con seguridad.</p>}
    <p className="mt-3 text-xs text-muted">El historial conserva la primera predicción prepartido. Solo se evalúan resultados finales completos, con los mismos equipos y un inicio posterior a la emisión.</p>
  </section>;
}
