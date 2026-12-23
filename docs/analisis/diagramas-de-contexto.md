# Diagramas de contexto

[Índice de análisis](README.md) · [Dominio](modelo-del-dominio.md) · [Casos de uso](casos-de-uso.md)

## 1. Contexto del sistema

Vista de Marcador como un único sistema. Las flechas muestran relaciones y su finalidad, no cada petición HTTP.

![Contexto de Marcador](diagramas/contexto-sistema.svg)

[Editar fuente PlantUML](diagramas/contexto-sistema.puml)

El visitante no necesita una cuenta ni una clave de las API deportivas. La navegación ordinaria consulta datos ya importados. Los proveedores no reciben una petición nueva cada vez que alguien abre un perfil. Fotografías y otros recursos visuales siguen un circuito independiente de los datos deportivos.

## 2. Contenedores y responsabilidades

Aquí se abre la caja de Marcador. Vercel aloja la aplicación Next.js, que tiene interfaz y código de servidor, junto con una copia PGlite de la temporada en modo de lectura.

![Contenedores y responsabilidades](diagramas/contenedores.svg)

[Editar fuente PlantUML](diagramas/contenedores.puml)

La instalación local consulta PostgreSQL. La demo se publica desde ese entorno, con la web y los datos a la vez. Hacer un commit no publica la demo, no importa nuevos partidos ni vuelve a entrenar modelos. Los artefactos `joblib` completos permanecen locales; la exportación de xG propia contiene parámetros de la regresión logística, no los datos de entrenamiento.

La simulación de fútbol se calcula en Python y la web lee su informe. La NBA admite recalcular escenarios mediante su API Next.js. Esta diferencia impide presentar un único endpoint de simulación que no existe.

## 3. Secuencia: consultar el xG propio de un tiro

![Consulta de la probabilidad propia de un tiro](diagramas/secuencia-xg.svg)

[Editar fuente PlantUML](diagramas/secuencia-xg.puml)

El xG propio excluye los tipos no compatibles y conserva los límites de la geometría usada al entrenar. Si falta una probabilidad propia, se muestra como ausente: no se suplanta con el valor del proveedor.

## Trazabilidad técnica

| Responsabilidad | Implementación |
|---|---|
| Navegación y servidor web | [Rutas Next.js](../../01-dashboard-deportes/web/src/app) · [Consultas SQL](../../01-dashboard-deportes/web/src/lib/queries) |
| Ingesta y modelos | [Python](../../01-dashboard-deportes/src/sports_dashboard) · [Modelos fútbol](../../01-dashboard-deportes/src/sports_dashboard/football) · [Modelos NBA](../../01-dashboard-deportes/src/sports_dashboard/nba) |
| Parámetros de xG y mapa | [Exportador](../../01-dashboard-deportes/src/sports_dashboard/football/export_shots.py) · [Inferencia web](../../01-dashboard-deportes/web/src/lib/football-xg.ts) · [Mapa](../../01-dashboard-deportes/web/src/components/FootballShotMap.tsx) |
| Escenarios NBA | [API de simulación](../../01-dashboard-deportes/web/src/app/api/nba) |
| Publicación | [Sincronización de datos](../../01-dashboard-deportes/scripts/sync_demo.py) · [Despliegue](../despliegue-demo.md) · [CI](../../.github/workflows/ci.yml) |
