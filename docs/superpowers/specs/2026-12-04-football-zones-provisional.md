# Zonas y simulación provisional de LaLiga

El usuario solicita mostrar puestos europeos/descenso y ascenso/playoff en las tablas, y autoriza simular la jornada aunque la fecha del partido pendiente no esté confirmada.

Decisión: no cambiar el calendario real. Mantener la simulación estricta bloqueada ante el encuentro marcado cancelado sin sustituto, y ofrecer por defecto un escenario provisional visible, etiquetado y ocultable que completa el emparejamiento conocido. Reutilizar modelo y tasas; descanso desconocido imputado, sin nueva fecha confirmada. Conservar origen y métricas de entrenamiento.

Zonas: una fuente compartida para clasificación real y proyectada; bandas BSD de2026–27 comprobadas en la API el4diciembre. No inventar plazas Conference dependientes de copa en Premier ni aplicar EPS del año anterior al siguiente. Distinción de previaCL y promociónpermanencia; ocho colores legibles y etiquetas/leyenda para evitar depender únicamente del color. Archivo sin reglas verificadas queda neutro.

Comprobación real: LaLiga20equipos,38partidos finales cadauno; BDpartidos intacta; alternar escenario devuelve estadoestricto. Actual/proyección PD cl4/el1/uecl1/rel3; Segunda2ascenso/4playoff/4descenso. Francia3CLdirecta+1previa. Navegador móvil390px, tabla740px dentro decontenedor316px sin desbordamiento de página. Build/lint y399pruebas web correctos; pruebas del escenario y conservación del balance.
