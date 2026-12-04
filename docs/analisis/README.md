# Análisis y diseño de Marcador

[Volver al proyecto](../../README.md)

Documentación del sistema existente, revisada sobre el código local el **4 de diciembre de 2026**. Incluye fútbol y NBA. Las funciones recientes pueden estar disponibles en local antes de publicarse en la demo; una maqueta tampoco demuestra que una función esté desplegada.

Los diez diagramas, incluido el esquema del README principal, usan **PlantUML**, con [fuentes editables y renders SVG](diagramas/README.md). Cada imagen de los documentos enlaza su archivo `.puml`; el SVG permite leerla en GitHub sin instalar herramientas.

## 1. Modelo del dominio

[Consultar entidades, relaciones y reglas](modelo-del-dominio.md). Representa conceptos del negocio, con su correspondencia con los datos actuales; no propone migraciones ni una base común nueva para los dos deportes.

## 2. Diagramas de contexto

[Consultar contexto y arquitectura](diagramas-de-contexto.md). Incluye el sistema visto desde fuera, sus componentes internos y el recorrido del xG propio desde el entrenamiento hasta la consulta de un tiro.

## 3. Casos de uso y prototipado

| Documento | Contenido |
|---|---|
| [Casos de uso](casos-de-uso.md) | Actores, objetivos, precondiciones, flujo principal, alternativas, postcondiciones y criterios de aceptación. |
| [Prototipado](prototipado.md) | Maquetas de clasificación, estadísticas, tiros y laboratorio; navegación entre pantallas y estados de interacción. |

Los identificadores `CU-01` a `CU-12` conectan los requisitos con las pantallas, las maquetas y el código. Los criterios de aceptación describen qué comprobar; no afirman que se haya realizado una validación con usuarios.

## Alcance y fuentes de verdad

El código y los esquemas determinan el comportamiento actual. Esta sección explica ese comportamiento y enlaza las fuentes que lo implementan.

| Materia | Fuente existente |
|---|---|
| Datos de fútbol y NBA | [Esquema de fútbol](../../01-dashboard-deportes/sql/schema.sql) · [Esquema NBA](../../01-dashboard-deportes/sql/nba.sql) |
| Estadísticas y cobertura | [Estadísticas de fútbol](../../01-dashboard-deportes/web/src/lib/statistics.ts) · [Archivo histórico](../../01-dashboard-deportes/docs/football/datos-historicos.md) |
| Modelos y evaluación | [Fútbol](../../01-dashboard-deportes/docs/football-models.md) · [NBA](../nba/metodologia.md) · [Simulación NBA](../nba/laboratorio.md) |
| Interfaz y fotografías | [Sistema visual](../diseno/sistema-visual.md) · [Fotografías](../../01-dashboard-deportes/docs/fotografia-clubes.md) |

No se incluyen cuentas de usuario, pagos, chat ni un servicio de resultados en directo, porque no forman parte del alcance actual. El mantenedor opera la ingesta y el entrenamiento fuera de la navegación pública.
