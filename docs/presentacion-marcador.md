# Marcador · Caso de estudio para portfolio y CV

[Demo](https://marcador-xi.vercel.app) · [Caso de estudio web](https://marcador-xi.vercel.app/acerca) · [Repositorio](https://github.com/liamanderson873/Dashboard-Deportes)

## Descripción breve para el CV

**Marcador — análisis de fútbol y NBA.** Aplicación web con Next.js, React, TypeScript y PostgreSQL para explorar estadísticas, comparar jugadores y analizar tiros. Pipeline de datos en Python y modelos con scikit-learn: regresiones Poisson, Ridge y logística, gradient boosting y simulación Monte Carlo. Incluye evaluación temporal, comparación de xG y registro de pronósticos prepartido. Desplegada en Vercel y Neon, con pruebas automatizadas y documentación PlantUML.

Las tecnologías de esta descripción corresponden al proyecto; no sustituyen una valoración personal del nivel de dominio de cada herramienta.

## Qué problema resuelve

Las fuentes deportivas tienen identificadores distintos, cobertura desigual y temporadas con solo resultados frente a otras con detalle de tiros. Marcador reúne esas capas y deja visible qué datos están disponibles. Desde una liga se puede abrir un equipo, un jugador, un partido o un modelo sin perder el contexto de la edición.

## Decisiones que merece la pena explicar

| Decisión | Motivo y efecto |
|---|---|
| Importar datos antes de servirlos | La navegación no consume cuotas de las API deportivas ni depende de su latencia en cada visita. |
| Mantener identificadores y correspondencias | Evita unir jugadores, clubes o partidos por un nombre parecido. |
| Separar entrenamiento, validación y prueba por fechas | Reduce la fuga de resultados futuros y permite comparar contra referencias sencillas. |
| Guardar emisiones prepartido sin sobrescribirlas | Un pronóstico no puede mejorar retrospectivamente porque se haya reentrenado el modelo. |
| Separar xG propio y proveedor | Permite estudiar discrepancias sin presentar un valor ajeno como una predicción propia. |

El backend de la web está en Next.js y consulta PostgreSQL; Python se utiliza para preparar datos, entrenar, evaluar y publicar resultados. Los parámetros logísticos exportados permiten calcular xG de fútbol en la web sin iniciar un servidor Python por tiro.

## Resultados que se pueden defender

La evaluación de fútbol registrada el 4 de diciembre de 2026 contiene un MAE de **0,917 goles por equipo** en 2.210 partidos de prueba y un Brier de **0,08167** en 8.924 tiros para el xG propio. En esa misma muestra emparejada, el proveedor obtiene menor Brier que el modelo propio: se presenta como un resultado del experimento, sin ocultarlo. Se desconoce el entrenamiento del proveedor y, por tanto, no se afirma que su evaluación sea independiente.

El laboratorio muestra curvas de calibración, tamaño de muestra, error frente a referencias y resultados agrupados. Las barras descriptivas de Wilson reflejan incertidumbre de la frecuencia observada; no representan toda la incertidumbre del modelo y no corrigen la dependencia entre tiros del mismo partido.

El historial prospectivo de fútbol comienza con emisiones registradas realmente antes del inicio. Si todavía no hay encuentros resueltos e importados, la interfaz lo dice y no presenta métricas de ejemplo. La clasificación simulada y las probabilidades no son resultados garantizados.

Las cifras de NBA y sus muestras están en el [README](../README.md#modelos-y-simulaciones) y en la [metodología](nba/metodologia.md). Los informes completos de fútbol se encuentran en [su documentación](../01-dashboard-deportes/docs/football-models.md).

## Vídeo y recorrido para una entrevista

El [vídeo descargable](../01-dashboard-deportes/web/public/demo/marcador-recorrido.webm) muestra la interfaz real. Lleva [subtítulos descriptivos](../01-dashboard-deportes/web/public/demo/marcador-recorrido.vtt), sin audio. También puede reproducirse en [el caso de estudio](https://marcador-xi.vercel.app/acerca#video).

1. Abrir la clasificación y explicar la navegación por liga y temporada.
2. Mostrar un ranking filtrado y la diferencia entre total y por 90 minutos.
3. Seleccionar un tiro y alternar proveedor/modelo propio.
4. Abrir la calibración, la comparación emparejada y el historial prepartido.
5. Mostrar el mapa de jugadores NBA y terminar con arquitectura y límites.

## Preguntas para preparar

- ¿Por qué una regresión logística para xG y qué variables faltan? Explicar distancia, ángulo y contexto; la ausencia de tracking limita el modelo.
- ¿Por qué descargar todas las temporadas no implica entrenar con todas? La utilidad de ventanas históricas se decide en validación, no en la prueba final.
- ¿Qué significa Brier frente a AUC? Error de probabilidades frente a capacidad de ordenación; ninguna es un porcentaje de aciertos universal.
- ¿Por qué la simulación no es otro modelo entrenado? Repite escenarios usando las distribuciones y probabilidades de los modelos.
- ¿Cómo se evita evaluar con información del futuro? Variables previas, particiones temporales y un registro de emisiones anterior al partido.

## Evidencia y límites de la revisión

[Dominio y contexto](analisis/README.md) · [Casos de uso](analisis/casos-de-uso.md) · [Modelos de fútbol](../01-dashboard-deportes/docs/football-models.md) · [Flujo de despliegue](despliegue-demo.md).

La revisión automática de interfaz complementa las pruebas; no certifica por sí sola conformidad completa de accesibilidad ni usabilidad con participantes. La cobertura de datos, el calendario y las aproximaciones de cada simulador siguen formando parte de los límites del producto.
