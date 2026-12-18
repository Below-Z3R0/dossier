# Dossier

Un visor de documentos hecho con React y Next.js sobre archivos JSON: el agente escribe un JSON,
la app lo muestra. Cambiar el dato es cambiar el archivo, y la página se actualiza al recargar.

> **Estado:** fase 1 y fase 2 completas. La app corre con Bun, lista los documentos de `data/` en
> `/`, renderiza cada uno en `/d/<slug>` y valida contra `dossier.v1` con Zod. `bun run check`
> valida todos los `data/*.json` y sale con código 1 si alguno falla. `bun run lint`,
> `bun run typecheck`, `bun run test`, `bun run build` y `bun run check` salen en 0.

## Cómo funciona

```
data/<slug>.json  →  app Next.js (lee el archivo en el servidor en cada request)  →  /d/<slug>
```

1. El agente escribe o actualiza `data/<slug>.json` (validado contra `dossier.v1`).
2. `bun install` y después `bun run dev` (o `bun run build && bun run start`) sirve la app en
   `localhost:3000`.
3. `/` lista los documentos: título, subtítulo, cantidad de fichas y fecha. Los `.json` que no
   validan aparecen con su error; los nombres que no cumplen `/^[a-z0-9-]+$/` también se listan con
   el error `invalid_slug` en vez de desaparecer.
4. `/d/<slug>` muestra encabezado, filtros, búsqueda y fichas. Si se cambia el JSON, al recargar
   ya está lo nuevo: **no hay paso de build por documento**. Un slug inválido o inexistente da 404;
   un JSON que existe pero no valida, o un archivo ilegible (`read_error`), muestra un panel con el
   error y sus issues de Zod.

Es el mismo gesto que cambiarle el contenido a un portfolio: los datos viven en archivos, la
presentación es fija y reutilizable.

## El esquema

`dossier.v1` tiene cuatro piezas: encabezado (`meta`), filtros (`facets`), búsqueda (`search`) y
fichas (`items`).

```json
{
  "schema": "dossier.v1",
  "meta": {
    "title": "Tres opciones",
    "lang": "es",
    "generated_at": "2026-11-30"
  },
  "facets": [
    {
      "id": "fit",
      "label": "Encaje",
      "kind": "select",
      "default": "all",
      "options": [{ "value": "alto", "label": "Alto" }]
    }
  ],
  "search": { "enabled": true, "placeholder": "Buscar…" },
  "items": [
    {
      "id": "a",
      "title": "Opción A",
      "subtitle": "Remoto · 3 meses",
      "badges": [{ "text": "alto", "tone": "good" }],
      "chips": ["D — Desarrollo"],
      "facets": { "fit": "alto" },
      "summary": "Por qué encaja.",
      "fields": [{ "label": "Publicado", "value": "2026-11-27" }],
      "list": { "label": "Requisitos", "items": ["TypeScript", "React"] },
      "callouts": [{ "tone": "warn", "text": "Falta el presupuesto." }],
      "links": [{ "href": "https://example.com", "label": "Ver ficha" }]
    }
  ]
}
```

La especificación completa —reglas de filtrado, tonos, límites y versionado— está en
[`docs/schema.md`](docs/schema.md). El ejemplo con todas las secciones:
[`examples/dossier-demo.json`](examples/dossier-demo.json), copiado a `data/dossier-demo.json`.

## Arquitectura

```
data/                     documentos fuente (un JSON por documento)
examples/                 ejemplo de referencia
src/app/                  Next.js 16 (App Router)
  layout.tsx              tema (4 paletas + system), anti-FOUC, metadata
  page.tsx                índice: lista los documentos de data/
  d/[slug]/page.tsx       lee data/<slug>.json en cada request, valida y renderiza
  not-found.tsx           404 con link al índice
  error.tsx               límite de error de cliente
  globals.css             tokens de Tailwind v4 y las 4 paletas
src/dossier/              componentes puros, validación y lógica (sin imports de Next)
  schema.ts               validación Zod de dossier.v1
  search.ts               normalización, filtrado por facetas y búsqueda
  tones.ts                clases de tono neutral/good/warn/bad
  document.tsx            encabezado, browser y pie
  browser.tsx             islote con estado: filtros, useMemo y estados vacíos
  filters.tsx             controles nativos (botones aria-pressed, select, input search)
  card.tsx                ficha completa
src/lib/
  documents.ts            readDocument/listDocuments con fs y slugs seguros
  check.ts                checkDataDir: recorre data/ y devuelve válidos y fallas
scripts/
  check.ts                CLI de bun run check (una línea por archivo + resumen)
src/components/hooks/     themeProvider (next-themes)
```

- **Componentes sin lógica de negocio.** Reciben el documento validado y lo dibujan; filtrar es una
  igualdad `item.facets[id] === valor` combinada con búsqueda de texto, en AND entre facetas.
- **El servidor lee el archivo, no una base.** `d/[slug]/page.tsx` lee `data/<slug>.json` con `fs`
  en cada request (`dynamic = 'force-dynamic'`, `revalidate = 0`): no hace falta recompilar ni
  reiniciar para ver un JSON nuevo. En desarrollo además hay recarga en caliente.
- **Validación en el borde.** `schema.ts` valida con Zod antes de renderizar; un JSON inválido
  muestra el error con sus issues, no una pantalla rota. El slug se valida contra
  `/^[a-z0-9-]+$/` antes de tocar el sistema de archivos. `listDocuments` devuelve una entrada por
  cada `.json` (los nombres inválidos con `invalid_slug`), y `readDocument` distingue
  `invalid_slug`, `not_found` (incluye `EISDIR`/`ENOTDIR`), `invalid_json`, `invalid_document` y
  `read_error`.
- **Reglas del schema que protegen la UI.** Fecha calendario real, `id` de ficha/faceta
  `/^[A-Za-z0-9_-]+$/`, `options: []` solo en `select`, `all_label` solo en `segmented`, `"all"`
  reservado como centinela (no vale como opción ni como valor de item), claves `__proto__`,
  `constructor` y `prototype` rechazadas, y `href` http/https con host normalizado.
- **Los datos no llevan HTML.** Todo string se renderiza como texto de React; sin
  `dangerouslySetInnerHTML` ni `innerHTML`.
- **Validación previa desde la terminal.** `bun run check` recorre `data/*.json` con la misma
  lógica que la app (`listDocuments` → Zod `dossier.v1`) y no duplica reglas: imprime
  `OK <archivo> — <título> (N fichas)` por documento válido y `ERROR <archivo> — <error>:
  <mensaje>` con una línea por issue (`path`: mensaje) para los que fallan. Cierra con
  `N válido(s), M con error`. Sale con código 1 si hay al menos una falla y 0 si todo valida (o
  si `data/` no tiene documentos, con el mensaje «No hay documentos en data/»). Un fallo no corta
  el listado de los demás. `checkDataDir` no imprime ni llama a `process.exit`: el CLI es la
  capa delgada y los tests pueden usarlo directo.

## Stack

React 19 · Next.js 16 (App Router + Turbopack) · TypeScript · Tailwind v4 · Zod · next-themes ·
Bun · Biome. Sin base de datos, sin autenticación ni servicios externos. Tema con 4 paletas
(`light`, `dark`, `rosepine-dark`, `rosepine-light`) y `system` por defecto.

## Comandos

```bash
bun install
bun run dev          # Next en http://localhost:3000
bun run build        # build de producción
bun run start        # sirve el build en http://localhost:3000
bun run lint         # Biome check
bun run typecheck    # tsc --noEmit
bun run test         # bun test
bun run check        # valida data/*.json contra dossier.v1 (exit 1 si algo falla)
```

## Por qué no un HTML exportado

Un archivo autocontenido obliga a un paso de build por documento y a mantener un segundo pipeline
solo para eso. Acá el documento **ya** es el dato: se cambia el JSON, se recarga y listo. El mismo
repo sigue siendo desplegable con `next build` si hiciera falta, pero no es el camino de uso.

## Roadmap

| Fase | Qué entrega |
|---|---|
| 0 · contrato | `docs/schema.md` + `examples/dossier-demo.json` — **hecho** |
| 1 · renderer | `src/dossier/*`, `/d/[slug]` leyendo `data/`, validación con Zod — **hecho** |
| 2 · índice y carga | tarjetas en `/` (título, subtítulo, fichas, fecha, orden por slug) + `bun run check` que valida todos los JSON y sale con código 1 si alguno falla — **hecho** |
| 3 · caso real | migrar un dossier existente al esquema y comparar |
| 4 · layouts | `table` y `timeline` como campos opcionales nuevos (sin romper v1) |

## Otros proyectos

Más trabajo en [el portfolio](https://github.com/Below-Z3R0).

## Licencia

Sin licencia definida todavía.
