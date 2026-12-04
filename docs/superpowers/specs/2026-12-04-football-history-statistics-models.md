# Fútbol: estadísticas, Segunda e historial para modelos

Alcance aprobado por el usuario el 4 de diciembre de 2026: ampliar estadísticas, añadir Segunda División y recopilar todas las temporadas gratuitas accesibles, con modelos de remates, goles, xG y simulación. Las fotografías de temporada corresponden exclusivamente a la actual; no atribuir imágenes actuales a plantillas históricas.

## Diseño

BSD es la fuente principal para el historial y entrenamiento autorizado por su licencia. Descargar listados históricos antes que detalles; descubrir todas las temporadas, conservar procedencia y medir cobertura sin afirmar que un listado de temporadas garantiza estadísticas. Importación reanudable con presupuesto y respeto a las cuotas. Los perfiles históricos provienen de actuaciones de esa temporada, nunca de la plantilla actual.

Segunda usa código SD. El espacio de identificadores BSD permanece separado; el adaptador a tablas web reutiliza mapeos explícitos y asigna identificadores de 1.000.000.000 + id BSD para nuevas entidades. Conservar fase y excluir playoffs de clasificación de liga regular. Mantener el estilo visual existente y ofrecer todas las temporadas importadas.

Conteos de jugadores: total, por aparición con minutos positivos y por 90 minutos con denominadores específicos de cada métrica. Porcentajes ponderados permanecen porcentajes. Categorías: ataque, pase/creación, defensa, disciplina, portería. No confundir nulos con cero. Equipos: totales y por partido, porcentajes ponderados y cobertura visible.

ML: regresión lineal/Ridge para remates frente a media histórica; Poisson para goles; logística y boosting para xG. Validación temporal, separación por partido, solo variables conocidas antes del evento. Simulación a partir del modelo validado. Recopilar más temporadas no obliga a ponderar igual datos muy antiguos. Informar cobertura, límites y resultados de pruebas; no presentar prototipo como predictor fiable ni inventar datos del defensor.

## Verificación

Pruebas de límites/identidades, reanudación, plantillas históricas, fases, denominadores y porcentajes; pruebas cronológicas que impidan fuga de información; lint/tipos/build y revisión de Segunda y una temporada antigua. No modificar modelos NBA ni publicar datos crudos de BSD.
