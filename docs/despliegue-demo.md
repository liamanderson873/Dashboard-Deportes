# Despliegue de Marcador

La demo usa una [copia privada en Vercel](../01-dashboard-deportes/docs/demo-sin-neon.md). La guía histórica de Neon que sigue se conserva como alternativa y requiere adaptar la protección de producción.

# Publicar una demo reproducible de Marcador

La aplicación completa necesita un servidor Next.js y PostgreSQL. La demo está publicada en **[marcador-xi.vercel.app](https://marcador-xi.vercel.app)** con **Vercel Hobby + Neon Free**, una copia precargada y región Frankfurt. No necesita las claves deportivas al navegar. El acceso sin cuenta, la base de solo lectura y los servicios públicos se verificaron el 14 de noviembre de 2026.

- [Vercel Hobby: uso personal y límites](https://vercel.com/docs/plans/hobby).
- [Neon en Vercel Marketplace](https://vercel.com/integrations/neon).
- [Conexiones agrupadas de Neon](https://neon.com/docs/connect/connection-pooling).

Comprueba los planes disponibles al crear las cuentas y selecciona los gratuitos. No hace falta contratar un dominio. El uso real debe caber en sus cuotas; esta guía no activa servicios ni facturación.

## 1. Copia privada, preparada desde los datos existentes

Necesitas las herramientas PostgreSQL `pg_dump`, `pg_restore` y `psql` en PATH, además del entorno Python del proyecto. Desde `01-dashboard-deportes`, con `DATABASE_URL` en `.env` apuntando al origen:

```powershell
.venv/Scripts/python.exe scripts/demo_database.py export data/demo/marcador-demo.dump
```

Genera un archivo comprimido y un manifiesto con fecha, SHA-256 y recuentos por tabla. El dump y el manifiesto deben permanecer privados y fuera de Git. Solo exporta el esquema `public` de esta base deportiva; no exporta variables de entorno, cuentas de PostgreSQL ni claves API. La transacción de lectura fija una instantánea coherente para el dump y sus recuentos.

La copia conserva datos, predicciones publicadas e historial. La caché de descarga y los binarios de entrenamiento no son necesarios para servirla. Para volver a entrenar sí debes seguir la guía NBA y recuperar las fuentes verificadas.

## 2. Crear y cargar una base vacía en Neon

Crea una cuenta y un proyecto gratuito en Neon. Elige una región cercana al futuro servidor web. Guarda la conexión **directa** con TLS en el `.env` privado del proyecto como `DEMO_DATABASE_URL`; no la pegues en el chat, en un comando ni en Git.

```dotenv
# Ejemplo ilustrativo; utiliza el valor privado del panel, sin perder sslmode=require.
DEMO_DATABASE_URL=postgresql://USUARIO:CONTRASENA@HOST/BASE?sslmode=require
```

Restaura únicamente un dump creado por ti y de confianza:

```powershell
.venv/Scripts/python.exe scripts/demo_database.py restore data/demo/marcador-demo.dump
```

El script rechaza la misma base de origen, cualquier destino con tablas en `public` y archivos cuyo SHA-256 no coincide con el manifiesto. Ejecuta la restauración en una sola transacción y verifica los recuentos. No utiliza `DROP`, `--clean` ni sobrescribe una base existente. Si el destino ya contiene datos, crea otra base o rama vacía para la nueva versión.

Se ha ensayado el ciclo completo en una base local independiente PostgreSQL 16 y después en Neon PostgreSQL 17: **24 tablas verificadas**, incluidos los modelos y el historial. El script omite únicamente el ajuste de sesión `transaction_timeout=0` que emite pg_dump 17 y no reconoce PostgreSQL 16. La conexión pública utiliza un rol separado con SELECT y sin INSERT, UPDATE ni DELETE en las tablas.

## 3. Cuenta de lectura para la web

Desde el editor SQL del proveedor, crea un rol separado de la cuenta de importación:

```sql
CREATE ROLE marcador_web LOGIN;
GRANT USAGE ON SCHEMA public TO marcador_web;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO marcador_web;
```

Asigna su contraseña mediante el gestor de roles o `\password marcador_web` en psql, sin guardarla en un archivo SQL. Usa la conexión **pooled** con ese rol para la web y conserva TLS. Las rutas web solo leen la base; la simulación calcula en memoria. Las importaciones y restauraciones requieren la cuenta propietaria, separada de la web. Después de futuras tablas nuevas, concede también su lectura al rol.

## 4. Publicar en Vercel

1. Crea una cuenta Hobby y autoriza el acceso al repositorio `liamanderson873/Dashboard-Deportes`.
2. Importa el repositorio y selecciona **Root Directory: `01-dashboard-deportes/web`** y framework **Next.js**.
3. Usa Node.js **24**, instalación `npm ci` y compilación `npm run build`.
4. Configura únicamente `DATABASE_URL` como variable privada del servidor, con la conexión pooled de lectura. Nunca uses el prefijo `NEXT_PUBLIC_`.
5. Publica la rama `main`. No añadas FOOTBALL_API_KEY ni BZZOIRO_API_KEY a Vercel: la demo no las consume.

El entrenamiento permanece fuera de la petición web, en CPU local. No se ejecutan ingestas al arrancar ni se necesitan credenciales de las APIs para una demo precargada. Un fallo del proveedor no borra esta copia de datos; un fallo del alojamiento PostgreSQL sí impedirá consultarla y mostrará el estado de error.

## 5. Comprobación de la URL publicada

- `GET /api/health` debe devolver `200 {"status":"ok"}`: comprueba conectividad y presencia de tablas esenciales, no certifica actualidad ni exactitud de los datos. Un fallo devuelve 503 sin detalles de conexión.
- Abre fútbol, NBA, una ficha, el mapa de jugadores y el simulador. Comprueba que las fechas de importación siguen visibles y que no hay claves en respuestas ni en el navegador.
- Confirma que se carga el historial, que la simulación termina y que un escenario no modifica la base. Verifica `/acerca`, un enlace inexistente y móvil.
- Añade la URL real al README solo después de esa comprobación. Usa una ventana privada para confirmar que el visitante no necesita cuenta.

## Recuperación

Para un fallo de interfaz, vuelve al despliegue anterior desde Vercel. Para un cambio de datos, restaura el dump privado anterior en otra base vacía, verifica sus recuentos y cambia `DATABASE_URL` al nuevo destino; conserva la anterior hasta terminar la comprobación. La web no ejecuta importaciones. La sincronización local descrita abajo publica cada deporte y temporada en una transacción, sin cambiar el esquema ni los permisos.

## Estado actual

**Demo publicada y comprobada:** https://marcador-xi.vercel.app. El proyecto `marcador` está en Vercel Hobby; Neon está en Free, PostgreSQL 17 y Frankfurt. Las funciones usan `fra1`, Node 24 y la conexión pooled de lectura guardada como secreto de producción. La restauración utilizó la conexión directa de administración; esa conexión no se ha enviado a Vercel.

El manifiesto de subida se revisó antes de desplegar: excluye archivos `.env`, estado `.vercel`, pruebas, cachés y dumps. El simulador tiene un límite de ejecución de 60 segundos. En la prueba pública, los dos escenarios devolvieron 200 y ejecutaron 2.000 simulaciones; los tiempos observados fueron 3,88 y 2,34 segundos, sin garantía de latencia futura. El historial devolvió 1.017 pronósticos distintos.

El repositorio está conectado al proyecto `marcador`, con `main` como rama de producción y los despliegues automáticos activados. Vercel compila desde `01-dashboard-deportes/web`, con Next.js y Node.js 24. Cada push a `main` inicia una publicación; comprueba que termina en READY y que `/api/health` responde 200. La CI de GitHub valida pruebas, lint, tipos y compilación por separado.

`web/vercel.json` conserva framework, región y comandos de instalación/compilación. Los actualizadores locales publican en Neon al terminar correctamente. Las conexiones de origen y demo permanecen separadas; la web conserva su rol de solo lectura.

### Activar el despliegue automático desde GitHub

Es un paso de la cuenta de Vercel; no requiere cambios en el código. Tras activarlo, cada push a `main` publica la demo y cada pull request recibe una URL de vista previa.

1. En el panel de Vercel, abre el proyecto `marcador` → **Settings** → **Git** → **Connect Git Repository** y elige `liamanderson873/Dashboard-Deportes`.
2. En **Settings** → **Build and Deployment**, comprueba **Root Directory: `01-dashboard-deportes/web`** y Node.js 24.
3. Comprueba en **Settings** → **Environment Variables** que `DATABASE_URL` (conexión pooled de lectura) existe en **Production**. Para que las vistas previas funcionen, añádela también en **Preview** con el mismo rol de lectura.
4. Haz un push pequeño a `main` y confirma que el despliegue termina y que `/api/health` devuelve 200.

La CI de GitHub sigue siendo la que valida pruebas, lint, tipos y build; Vercel solo compila y publica.

## Protección del simulador

`POST /api/nba/[season]/simulate` es público y cada escenario nuevo ocupa unos segundos de CPU. Para que un uso repetido no agote la cuota gratuita:

- Los últimos 32 escenarios calculados se reutilizan: repetir uno no vuelve a simular.
- Cada visitante puede calcular hasta **8 escenarios nuevos por minuto**; el siguiente recibe 429 con `Retry-After` y un mensaje en español.
- Solo se ejecuta una simulación a la vez por instancia.

Los contadores viven en la memoria de cada instancia de Vercel: frenan el abuso casual pero no son un límite global. Para un límite global haría falta un almacén compartido (por ejemplo Redis), innecesario para esta demo.

## Sincronización de datos desde los actualizadores locales

Desde el 28 de noviembre de 2026, `actualizar-futbol.cmd` y `actualizar-nba.cmd` sincronizan con Neon tras completar sus importaciones y, en NBA, el entrenamiento. Antes de gastar cuota verifican la conexión, el esquema y los permisos de publicación. Si una importación falla o Bzzoiro devuelve un resultado parcial, no se publica esa ejecución. La conexión privada de administración se toma de `DEMO_DATABASE_URL` en `01-dashboard-deportes/.env`; nunca se envía a Vercel ni GitHub.

`scripts/sync_demo.py` copia solo las tablas deportivas conocidas y la temporada solicitada. Primero prepara y comprueba la copia, después sustituye los datos de esa temporada en una transacción. Conserva las demás temporadas, el otro deporte y las predicciones históricas ya registradas. Las tablas de identidad se actualizan por su clave. Un error cancela la transacción; dos publicaciones no pueden ejecutarse simultáneamente. Se rechazan esquemas distintos y fuentes con importaciones/modelos más antiguos que los de Neon, por liga/tipo de modelo. No hace migraciones de esquema ni cambia los permisos del rol web.

Para ensayar o reintentar **solo la sincronización**, sin repetir descargas ni entrenamientos, desde `01-dashboard-deportes`:

```powershell
.venv/Scripts/python.exe scripts/sync_demo.py --sport football --season 2026 --dry-run
.venv/Scripts/python.exe scripts/sync_demo.py --sport football --season 2026
.venv/Scripts/python.exe scripts/sync_demo.py --sport nba --season 2026
```

`--dry-run` transfiere a tablas temporales y comprueba recuentos, pero no publica. `--check` comprueba esquema, permisos y conexión antes de descargar. Para trabajar únicamente en local, los actualizadores admiten `-SinSincronizarDemo`. La sincronización requiere internet y utiliza almacenamiento y transferencia de Neon; no requiere nuevas llamadas a las API deportivas. No vuelve a desplegar Vercel: al recargar, las rutas dinámicas consultan los datos publicados. Un cambio de código sigue publicándose mediante push a `main`.
