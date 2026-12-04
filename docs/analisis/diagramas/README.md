# Diagramas PlantUML de Marcador

[Análisis y diseño](../README.md)

Las fuentes `.puml` son la versión editable de los diagramas. Los documentos muestran los SVG generados para que las imágenes se puedan leer directamente en GitHub. Todos comparten el [estilo local](./_estilo.iuml); no usan includes ni servicios de renderizado externos.

## Catálogo

| Diagrama | Fuente PlantUML | Imagen SVG |
|---|---|---|
| Flujo general del README | [flujo-general.puml](flujo-general.puml) | [Ver imagen](flujo-general.svg) |
| Dominio deportivo | [dominio-deportivo.puml](dominio-deportivo.puml) | [Ver imagen](dominio-deportivo.svg) |
| Dominio analítico | [dominio-analitico.puml](dominio-analitico.puml) | [Ver imagen](dominio-analitico.svg) |
| Espacio personal | [dominio-personal.puml](dominio-personal.puml) | [Ver imagen](dominio-personal.svg) |
| Contexto del sistema | [contexto-sistema.puml](contexto-sistema.puml) | [Ver imagen](contexto-sistema.svg) |
| Contenedores y responsabilidades | [contenedores.puml](contenedores.puml) | [Ver imagen](contenedores.svg) |
| Secuencia de consulta del xG | [secuencia-xg.puml](secuencia-xg.puml) | [Ver imagen](secuencia-xg.svg) |
| Doce casos de uso y sus actores | [casos-de-uso.puml](casos-de-uso.puml) | [Ver imagen](casos-de-uso.svg) |
| Estados del mapa de tiros | [estados-mapa-tiros.puml](estados-mapa-tiros.puml) | [Ver imagen](estados-mapa-tiros.svg) |
| Navegación entre pantallas | [navegacion.puml](navegacion.puml) | [Ver imagen](navegacion.svg) |

## Actualizar las imágenes

Renderizado comprobado con **PlantUML 1.2026.10 y Java 21**. El motor Smetana integrado se configura en el estilo compartido; no requiere una instalación independiente de Graphviz. Véanse la [documentación de Smetana](https://plantuml.com/smetana02) y la [interfaz de línea de comandos](https://plantuml.com/command-line).

Tras editar una fuente, regenera los SVG con el [script de renderizado](renderizar.py):

```powershell
python docs/analisis/diagramas/renderizar.py --jar "C:/herramientas/plantuml.jar"
```

El argumento es la ruta de una copia local de PlantUML obtenida de sus [publicaciones oficiales](https://github.com/plantuml/plantuml/releases). El script ejecuta Java, valida la sintaxis antes del renderizado y detiene el proceso ante un error. No descarga herramientas. Publica tanto los `.puml` modificados como sus SVG correspondientes para conservar la documentación sincronizada.

Las cuatro maquetas de pantallas se mantienen en [Prototipado](../prototipado.md); son artefactos de interfaz distintos de los diagramas UML.
