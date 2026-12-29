# Documentación — Dossier

Dossier es un visor de documentos JSON: el autor escribe `data/<slug>.json`, la app lo lee en el
servidor en cada request, lo valida contra `dossier.v1` o `dossier.v2` y lo renderiza en
`/d/<slug>`. El dato es el archivo; cambiar el JSON y recargar actualiza la página.

![Índice de Dossier en tema oscuro](screenshot.png)

## Cómo está organizada

```text
docs/
  README.md          <- este archivo: índice general
  schema.md          <- contrato dossier.v1 y dossier.v2 (campos, límites, filtros, vistas, versionado)
  theming/           <- las 4 paletas, tokens, anti-FOUC y cómo agregar una paleta
  motion/            <- LazyMotion + m: qué está montado y cómo agregar animaciones
  components/        <- UI compartida: atoms, hooks, animations, skeletons, barrels
  data/              <- cómo entran los datos: data/*.json, flujo, validación y check
  views/             <- las seis vistas declaradas, las relaciones y el conmutador
  extensions/        <- los anexos HTML: contrato, ruta /e/[src].html y aislamiento
  decisions/         <- decisiones técnicas con contexto y alternativas descartadas
  graphify/          <- output del grafo de código (generado, se commitea solo graph.html)
  screenshot.png     <- captura del índice
```

Los módulos con código tienen además su documentación al lado del código:
`src/app/(dossier)/README.md`, `tests.md` y `bugs.md` (dominio: rutas, services, puertos,
componentes, tests y bugs) y `src/components/README.md`, `tests.md` y `bugs.md` (sistema de diseño
compartido).

## Los módulos

| Módulo | Qué documenta |
|---|---|
| [`schema.md`](schema.md) | El contrato `dossier.v1` y `dossier.v2`: raíz, `meta`, `facets`, `search`, `items`, `footer`, `views`, `relations`, `extensions` y versionado |
| [`theming/`](theming/README.md) | Las 4 paletas, los 45 tokens, `ThemeProvider` dentro de body, anti-FOUC de `next-themes` y receta [`paleta-nueva.md`](theming/paleta-nueva.md) |
| [`motion/`](motion/README.md) | `LazyMotion` con `domAnimation`, reglas de `m` y cómo sumar primitivas |
| [`components/`](components/README.md) | Atomic design aplicado a la UI compartida, hooks, skeletons, barrels y client/server |
| [`data/`](data/README.md) | `data/*.json`, flujo archivo → puerto → service → componentes, validación y `bun run check` |
| [`views/`](views/README.md) | Las seis vistas declaradas (`cards`, `board`, `table`, `outline`, `mindmap`, `graph`), las relaciones entre fichas y cómo se renderizan |
| [`extensions/`](extensions/README.md) | Los anexos HTML: contrato `extensions[]`, ruta `/e/[src>.html`, cabeceras de aislamiento y `missing_extension` |
| [`decisions/`](decisions/README.md) | Por qué Bun, JSON local, sin Supabase/auth, controles nativos, proxy de 404, arquitectura modular, `dossier.v2` y los anexos sandbox |
| [`graphify/`](graphify/README.md) | Cómo generar y consultar el grafo de dependencias |

## Dónde empezar

| Si querés… | Leé |
|---|---|
| Levantar el proyecto | [`../README.md`](../README.md) |
| Escribir o editar un dossier | [`data/README.md`](data/README.md) y [`schema.md`](schema.md) |
| Agregar un campo o sección al JSON | [`schema.md`](schema.md) y [`../src/app/(dossier)/README.md`](<../src/app/(dossier)/README.md>) |
| Entender las vistas declaradas | [`views/README.md`](views/README.md) y [`schema.md`](schema.md) |
| Entender los anexos HTML | [`extensions/README.md`](extensions/README.md) |
| Cambiar o agregar un tema | [`theming/README.md`](theming/README.md) y [`theming/paleta-nueva.md`](theming/paleta-nueva.md) |
| Agregar una animación | [`motion/README.md`](motion/README.md) |
| Agregar UI compartida | [`components/README.md`](components/README.md) |
| Entender por qué se decidió algo | [`decisions/README.md`](decisions/README.md) |
| Ver tests y bugs | [`../src/app/(dossier)/tests.md`](<../src/app/(dossier)/tests.md>) y [`../src/app/(dossier)/bugs.md`](<../src/app/(dossier)/bugs.md>) |

## Convenciones

- Archivos en `kebab-case`, sin numeración ni fechas en el nombre.
- Cada carpeta arranca con un `README.md` que indexa su contenido.
- La documentación describe el estado actual del código, no la historia.
- Los documentos nuevos llevan frontmatter (`type`, `status`, `created`, `tags`).

## Agregar un módulo

1. Crear la carpeta `docs/<modulo>/`.
2. Crear `docs/<modulo>/README.md` con el índice y el contexto.
3. Sumarlo a las tablas y al árbol de este README.

## Dónde NO va la documentación

- El propósito, las features y el quick start: `README.md` de la raíz.
- El contrato de datos: `docs/schema.md` (es la fuente canónica que valida el código).
- La documentación de un módulo de código: junto al módulo (`README.md`, `tests.md`, `bugs.md`).
