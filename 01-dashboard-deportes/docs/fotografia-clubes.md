# Fotografía e identidad de los clubes

El catálogo está en `web/src/lib/club-photos.ts`, las imágenes en `web/public/photos/clubs/` y la composición en `web/src/components/ClubHero.tsx`. Las fotografías son contenido editorial seleccionado; no se descargan imágenes de buscadores cuando alguien abre la ficha.

## Criterios de selección

- Fotos reales de partido, celebración o un momento histórico reconocible. Evitar presentaciones, escudos aislados y fotos genéricas.
- Original nítido, sin ampliación artificial. Objetivo de al menos 1920 píxeles de ancho para fotografías actuales horizontales; comprobar además foco y compresión. Una foto vertical histórica requiere un encuadre específico y una resolución suficiente en el recorte utilizado.
- Temporada actual: la fuente debe confirmar el encuentro y su fecha. El año de publicación por sí solo no demuestra la temporada retratada.
- Momento icónico: jugador emblemático, título o acción memorable. La fecha pertenece a la foto; no se reetiqueta como temporada actual.
- Anotar fuente, autor, dimensiones y posición de encuadre para escritorio y móvil. Mantener el original sin alteraciones de personas; la integración utiliza máscaras y luz mediante CSS.
- Registrar la licencia o autorización de publicación por separado. Una URL pública o un crédito no acredita permiso de reutilización.

## Catálogo inicial

| Club | Foto actual | Foto icónica |
|---|---|---|
| Racing | Pablo García ante el Levante, 27/11/2026, 2560×1440. Alternativa: celebración del equipo ante la Real Sociedad, RTVE, 1600×901. | Munitis y Žigić como jugadores del Racing; archivo publicado en 2009, 1200×1632. No se asigna a una temporada concreta sin confirmación. |
| Barça | Raphinha y Lamine Yamal celebrando en Riazor, 29/11/2026, 7597×5065. | Messi ante el Arsenal, 08/03/2011, 3008×2000. |
| Real Madrid | Celebración ante el PSV, noviembre de 2026, 1920×1080. | La Décima, 24/05/2014, 1920×1080. |
| Betis | Celebración en Bratislava, 24/11/2026, 1920×1080. | Joaquín con la Copa del Rey, 23/04/2022, 1920×1080. |

El resto de clubes tiene identidad cromática y admite imágenes mediante el mismo catálogo, pero no dispone todavía de una selección fotográfica revisada. No sustituir automáticamente una foto ausente por una de otro club o de otra temporada.

## Fuentes y derechos registrados

- Racing actual: [galería oficial del Levante–Racing](https://www.realracingclub.es/noticias/remontada-tres-victorias-seguidas-y-20-puntos-1-3). Crédito del club; permiso de reutilización pública no verificado.
- Racing en equipo: [RTVE, TeleCantabria](https://www.rtve.es/play/videos/telecantabria/racing-real-sociedad-liga/17326745/). Permiso de reutilización pública no verificado.
- Racing histórico: [EL PAÍS, Las reivindicaciones de Zigic](https://elpais.com/diario/2009/02/07/deportes/1233961208_850215.html). Permiso de reutilización pública no verificado.
- Barça actual: [FC Barcelona, Deportivo–Barça](https://www.fcbarcelona.com/en/football/first-team/news/4616231/deportivo-1-5-fc-barcelona-five-goals-and-five-points-clear). Permiso de reutilización pública no verificado.
- Messi: [m.caimary, Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Messi_ball.jpg), [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/). El crédito y enlace a licencia se muestran junto a la foto. Se adapta el encuadre y se superpone iluminación mediante CSS.
- Madrid actual: [Real Madrid, Diez victorias consecutivas](https://www.realmadrid.com/es-ES/noticias/futbol/primer-equipo/actualidad/diez-victorias-consecutivas-25-11-2026). Permiso de reutilización pública no verificado.
- Madrid histórico: [Real Madrid, La Décima cumple doce años](https://www.realmadrid.com/es-ES/noticias/club/actualidad/la-decima-cumple-doce-anos-24-05-2026). El artículo es de 2026; la fotografía retrata 2014. Permiso de reutilización pública no verificado.
- Betis actual: [crónica oficial de Bratislava](https://www.realbetisbalompie.es/noticias/noticias/el-real-betis-vence-en-bratislava-0-2-32888). Permiso de reutilización pública no verificado.
- Joaquín: [GOAL, fotografía de Getty Images](https://www.goal.com/jp/ニュース/betis-joaquin-liga-20220424/blt15ad2ec582f1b1c1). No se ha acreditado licencia de reutilización pública.

El catálogo conserva la procedencia y el estado de licencia de cada fotografía. Solo la imagen de Messi tiene una licencia de reutilización registrada en esta selección; las demás mantienen el estado de permiso no verificado indicado arriba. Los créditos identifican la fuente y no representan una autorización de esa fuente.
