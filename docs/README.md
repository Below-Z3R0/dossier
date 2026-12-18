# Documentación — Dossier

Dossier es un visor de documentos JSON: el agente (o el autor) escribe `data/<slug>.json`, la app
lo lee en el servidor en cada request, lo valida contra `dossier.v1` y lo renderiza en `/d/<slug>`.
El dato es el archivo; cambiar el JSON y recargar actualiza la página.

![Índice de Dossier en tema oscuro](screenshot.png)

## Cómo está organizada

```text
docs/
  README.md          <- este archivo: índice general
  schema.md          <- contrato dossier.v1 (campos, límites, filtros, versionado)
  theming/           <- las 4 paletas, tokens, anti-FOUC y cómo agregar una paleta
  motion/            <- LazyMotion + m: qué está montado y cómo agregar animaciones
  components/        <- UI compartida: atoms, hooks, animations, skeletons, barrel
  data/              <- cómo entran los datos: data/*.json, flujo, validación y check
  decisions/         <- decisiones técnicas con contexto y alternativas descartadas
  graphify/          <- output del grafo de código (generado, no se trackea)
  screenshot.png     <- captura del índice
```

Los módulos con código tienen además su documentación al lado del código:
`src/app/(dossier)/README.md` (dominio: rutas, service, puerto, componentes, tests y bugs) y
`src/components/README.md` (sistema de diseño compartido).

## Los módulos

| Módulo | Qué documenta |
|---|---|
| [`schema.md`](schema.md) | El contrato `dossier.v1`: raíz, `meta`, `facets`, `search`, `items`, `footer` y versionado |
| [`theming/`](theming/README.md) | Las 4 paletas, los 45 tokens, `ThemeProvider`, anti-FOUC y receta [`paleta-nueva.md`](theming/paleta-nueva.md) |
| [`motion/`](motion/README.md) | `LazyMotion` con `domAnimation`, reglas de `m` y cómo sumar primitivas |
| [`components/`](components/README.md) | Atomic design aplicado a la UI compartida, hooks, skeletons, barrel y client/server |
| [`data/`](data/README.md) | `data/*.json`, flujo archivo → puerto → service → componentes, validación y `bun run check` |
| [`decisions/`](decisions/README.md) | Por qué Bun, JSON local, sin Supabase/auth, controles nativos, proxy de 404 y arquitectura modular |
| [`graphify/`](graphify/README.md) | Cómo generar y consultar el grafo de dependencias |

## Dónde empezar

| Si querés… | Leé |
|---|---|
| Levantar el proyecto | [`../README.md`](../README.md) |
| Escribir o editar un dossier | [`data/README.md`](data/README.md) y [`schema.md`](schema.md) |
| Agregar un campo o sección al JSON | [`schema.md`](schema.md) y [`../src/app/(dossier)/README.md`](<../src/app/(dossier)/README.md>) |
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
