# Model evidence and showcase Implementation Plan

> Ejecución secuencial en este chat, según el alcance aprobado por el usuario.

**Goal:** Hacer comprensibles y comprobables los modelos y presentar el proyecto para CV.
**Architecture:** Informes agregados de prueba temporal, registro append-only PostgreSQL y gráficos React; ampliar /acerca y grabar la interfaz real.
**Tech Stack:** Python/scikit-learn, PostgreSQL, Next.js/React/TypeScript, Playwright.
**Spec:** ../specs/2026-12-04-model-evidence-showcase.md

## Restricciones y revisión

No evaluar el modelo reajustado sobre su entrenamiento. No fabricar pronósticos previos. Comparar xG en muestra emparejada, sin asumir independencia del proveedor. Datos ausentes no son cero. El historial no se borra al sincronizar. Mantener navegación y accesibilidad por teclado.

- [x] Evaluación: módulos Python agregan resultados de test, curvas y grupos; tests de muestra emparejada y exclusión. Informes publicados sin reentrenar modelos de producción.
- [x] Historial: tabla football_prediction_history, captura prepartido inmutable y consulta de resultados; integración de actualización/sincronización y tests de corte, idempotencia y archivo.
- [x] Interfaz: evaluación/calibración compartida, comparación xG filtrable e historial en laboratorio; pruebas de filtros, nulos, muestras y ejes.
- [x] QA: recorrer ambos deportes en tres tamaños, interacciones y enlaces; corregir fallos y guardar informe con evidencia.
- [x] Presentación: ampliar /acerca, página de caso de estudio en docs y vídeo breve real tras ensayo; actualizar README y validar enlaces y reproducción.

Validación de cierre: 185 pruebas Python, 412 pruebas web, lint/tipos y compilación; 66 vistas y 59 enlaces revisados. La publicación se comprueba contra el commit y los estados de GitHub/Vercel al cerrar el trabajo.
