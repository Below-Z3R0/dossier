# Dossier

Un visor de documentos hecho con React y Next.js sobre archivos JSON: el dato es el archivo, la
presentación es fija y reutilizable. Cambiar el dato es cambiar el JSON, y la página se actualiza al
recargar.

![Índice de Dossier en tema oscuro](docs/screenshot.png)

> **Estado:** `dossier.v2` completo. La app corre con Bun, lista los documentos de `data/` en `/`,
> renderiza cada uno en `/d/<slug>` y valida contra `dossier.v1` o `dossier.v2` con Zod.
> `bun run check` valida todos los `data/*.json` y sale con código 1 si alguno falla. Un documento v2
> puede declarar **seis vistas** (fichas, tablero, tabla, esquema, mapa mental y grafo), relaciones
> entre fichas y **anexos HTML** servidos en `/e/<src>.html`. Tema con 4 paletas, selector en la barra
> superior, skeletons de carga y Motion (`LazyMotion`) listo para animar.
> `bun run lint`, `bun run typecheck`, `bun run test`, `bun run build` y `bun run check` salen en 0.

## Propósito

Dossier convierte archivos JSON en documentos legibles sin escribir HTML a mano: los datos viven en
`data/<slug>.json`, la presentación es fija y reutilizable (encabezado, filtros declarativos,
búsqueda, fichas y vistas) y todo lo que se muestra sale del contrato `dossier.v1`/`dossier.v2`. Es el
mismo gesto que cambiarle el contenido a un portfolio: se cambia el dato y la página se actualiza,
sin build por documento y sin base de datos.

## Objetivos

- **Escribir el JSON y verlo.** `bun run check` valida, `bun run dev` levanta y `/d/<slug>` lo
  muestra; editar el archivo y recargar alcanza.
- **Un solo contrato.** `dossier.v1` y `dossier.v2` con Zod en el borde; un JSON inválido muestra sus
  issues, no rompe la app.
- **Varias lentes sobre los mismos datos.** Un documento v2 declara sus vistas y el lector elige: las
  seis vistas son componentes puros sobre los mismos ítems.
- **Varios dossiers a la vez.** Un `.json` por documento en `data/`; `/` los lista todos.
- **Cero backend.** Sin Supabase, auth, base de datos ni servicios externos; el repo se puede
  desplegar con `next build` si hiciera falta.
- **Un solo sistema de diseño.** Tokens de Tailwind v4 con 4 paletas, sin librerías de UI.
- **Documentado de punta a punta.** Cada sistema tiene su carpeta en `docs/` con su índice.

## Features

| Sistema | Qué resuelve |
|---|---|
| **Next.js 16 App Router** | Server Components por defecto, `dynamic = "force-dynamic"` para leer en cada request, `loading.tsx` + `error.tsx` |
| **React 19 + TypeScript estricto** | Un solo islote cliente (`DossierBrowser`) con `useMemo`; props tipadas, sin `any` |
| **Bun + Biome** | `bun install`, `bun run dev`, `bun test`; lint y formato con un binario |
| **Tailwind v4 + theming v2** | 4 paletas (`.light`, `.dark`, `.rosepine-dark`, `.rosepine-light`) con 45 tokens, selector «Paleta» y anti-FOUC que aporta `next-themes` |
| **Zod `dossier.v1` / `dossier.v2`** | Valida raíz, `meta`, `facets`, `search`, `items` y `footer`; v2 suma `views`, `relations`, `extensions` e `items[].extension` con reglas cruzadas y límites |
| **Vistas declaradas** | `views[]` con seis modos: `cards`, `board`, `table`, `outline`, `mindmap` y `graph`; el conmutador (`ViewSwitcher`) deja cambiar de lente sin salir del documento |
| **Relaciones entre fichas** | `relations[]` con aristas etiquetadas, sin ciclos ni pares repetidos; alimentan el esquema, el mapa mental y el grafo |
| **Anexos HTML** | `extensions[]` y `items[].extension`: un HTML autocontenido por documento, servido en `/e/<src>.html` con `CSP: sandbox` y `frame-ancestors 'self'` |
| **Filtros declarativos** | `facets[]` (`segmented` o `select`) con AND entre facetas, `options: []` derivadas y contador |
| **Búsqueda** | Insensible a acentos y mayúsculas, por términos AND, en los campos del spec |
| **Índice multidocumento** | `/` lista los `data/*.json` con título, subtítulo, fichas y fecha; los inválidos muestran su error |
| **CLI `bun run check`** | Valida todos los `data/*.json` y sale con código 1 mostrando archivo, campo y mensaje |
| **Errores guiados** | Panel con issues de Zod, 404 real para slug inexistente/inválido (`src/proxy.ts`), mensajes genéricos para errores de lectura |
| **Skeletons + Motion** | `HomePageSkeleton` y `DocumentSkeleton`; `LazyMotion` (`domAnimation`, `strict`) listo para animar |
| **Arquitectura modular** | Dominio en `src/app/(dossier)/`, puerto/adapter fs en `src/infrastructure/`, UI compartida en `src/components/` |
| **Docs completas** | `docs/` por sistema + README, tests y bugs de cada módulo |

## Quick start

```bash
bun install
bun run check      # valida data/*.json (exit 1 si algo falla)
bun run dev        # Next en http://localhost:3000
```

Abrí `http://localhost:3000/` para el índice o `http://localhost:3000/d/dossier-demo` para el
ejemplo. Escribí tu propio `data/<slug>.json` (ver [Cómo escribir un documento](#cómo-escribir-un-documento)),
corré `bun run check` y recargá: no hay que reiniciar ni recompilar. Para probar con el build de
producción: `bun run build && bun run start`. La documentación técnica está en
[`docs/README.md`](docs/README.md).

## Cómo funciona

```
data/<slug>.json  →  app Next.js (lee el archivo en el servidor en cada request)  →  /d/<slug>
extensions/<src>.html  →  route handler /e/<src>.html (con cabeceras de aislamiento)
```

1. Se escribe o actualiza `data/<slug>.json` (validado contra `dossier.v1` o `dossier.v2`).
2. `bun install` y después `bun run dev` (o `bun run build && bun run start`) sirve la app en
   `localhost:3000`.
3. `/` lista los documentos: título, subtítulo, cantidad de fichas y fecha, en tarjetas ordenadas
   por slug. Los `.json` que no validan aparecen con su error; los nombres que no cumplen
   `/^[a-z0-9-]+$/` también se listan con el error `invalid_slug` en vez de desaparecer.
4. `/d/<slug>` muestra encabezado, filtros, búsqueda y fichas, con el link «← Volver a dossiers»
   arriba a la izquierda. Si el JSON declara `views`, arriba aparece el conmutador de vistas: cada
   botón cambia la lente (fichas, tablero, tabla, esquema, mapa mental, grafo) sobre los mismos ítems
   filtrados. Si se cambia el JSON, al recargar ya está lo nuevo: **no hay paso de build por
   documento**. Un slug inválido o inexistente da 404; un JSON que existe pero no valida, o un
   archivo ilegible (`read_error`), muestra un panel con el error, sus issues de Zod y el link de
   vuelta.
5. `/e/<src>.html` sirve un anexo HTML declarado en `extensions[]`: no es una página de la app, es un
   documento sandbox que se abre en pestaña nueva o dentro de un `<iframe>` con
   `sandbox="allow-scripts allow-popups allow-forms"`.

**`data/` admite varios dossiers: un `.json` por dossier.** No hay índice central ni orden manual:
cada archivo `data/<slug>.json` es un documento independiente y el slug es el nombre del archivo
(minúsculas, números y guiones). `/` lista todos los que haya; agregar uno es copiar un JSON a
`data/` y recargar.

Es el mismo gesto que cambiarle el contenido a un portfolio: los datos viven en archivos, la
presentación es fija y reutilizable.

## Cómo escribir un documento

1. Escribí el JSON en `data/<slug>.json`, con `schema: "dossier.v1"` (o `"dossier.v2"`) y `meta`
   (`title`, `lang` y `generated_at` son obligatorios). El slug tiene que cumplir
   `/^[a-z0-9-]+$/`.
2. Corré `bun run check` hasta ver `OK <slug>.json — <título> (N fichas)`. Si algo falla, el
   comando imprime el archivo, el campo (`path`) y el mensaje de cada issue y sale con código 1.
3. Levantá la app con `bun run dev`.
4. Abrí `http://localhost:3000/d/<slug>`. Para ver la lista de todos los dossiers, abrí `/`.

JSON mínimo válido (`data/tres-opciones.json`):

```json
{
  "schema": "dossier.v1",
  "meta": {
    "title": "Tres opciones",
    "lang": "es",
    "generated_at": "2026-11-30"
  },
  "items": [{ "id": "a", "title": "Opción A" }]
}
```

JSON mínimo v2 con una vista, una relación y un anexo:

```json
{
  "schema": "dossier.v2",
  "meta": {
    "title": "Tres opciones",
    "lang": "es",
    "generated_at": "2026-11-30"
  },
  "facets": [
    {
      "id": "plan",
      "label": "Plan",
      "kind": "segmented",
      "default": "all",
      "options": [{ "value": "D", "label": "Desarrollo" }]
    }
  ],
  "views": [
    { "id": "fichas", "mode": "cards", "default": true },
    { "id": "tablero", "mode": "board", "config": { "groupBy": "plan" } },
    { "id": "tabla", "mode": "table", "config": { "columns": ["title", "facet:plan"] } }
  ],
  "relations": [{ "from": "a", "to": "b", "label": "sigue a" }],
  "extensions": [
    { "id": "mapa", "title": "Mapa", "src": "tres-opciones-mapa", "kind": "embed" }
  ],
  "items": [
    { "id": "a", "title": "Opción A", "facets": { "plan": "D" } },
    { "id": "b", "title": "Opción B", "facets": { "plan": "D" }, "extension": "mapa" }
  ]
}
```

El anexo vive en `extensions/tres-opciones-mapa.html`: un HTML autocontenido (sin recursos
externos) que la app sirve en `/e/tres-opciones-mapa.html`.

El contrato completo está en [`docs/schema.md`](docs/schema.md); el ejemplo con todas las secciones,
en [`examples/dossier-demo.json`](examples/dossier-demo.json). El índice de toda la documentación
está en [`docs/README.md`](docs/README.md).

## Validación: `bun run check`

```bash
bun run check
```

Recorre todos los `data/*.json` con la misma lógica que la app (`listDocuments` → Zod
`dossier.v1`/`dossier.v2`), sin duplicar reglas:

- Una línea `OK <archivo> — <título> (N fichas)` por documento válido.
- `ERROR <archivo> — <error>: <mensaje>` por archivo con problema, con una línea
  `  - <campo>: <mensaje>` por cada issue (el campo vacío se muestra como `(raíz)`).
- Resumen final `N válido(s), M con error`.
- Código de salida **1** si hay al menos una falla y **0** si todo valida o si `data/` no tiene
  documentos («No hay documentos en data/»). Un fallo no corta el listado de los demás.

Los errores posibles por archivo son los mismos de `readDocument`: `invalid_slug`, `invalid_json`,
`invalid_document` (con sus issues) y `read_error`. `not_found` no aparece en la práctica: solo
podría darse por una carrera entre `readdir` y `readFile` (el archivo desaparece en el medio).

Un documento v2 puede además fallar con `missing_extension`: declara un anexo cuyo archivo no está
en `extensions/`. El documento no se cuenta como válido y el issue apunta a `extensions.<id>.src`
(con una sola failure por documento, aunque falten varios anexos).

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

`dossier.v2` amplía v1 sin cambiarle el significado a nada: suma `views[]` (las seis vistas
declaradas), `relations[]` (aristas entre fichas) y `extensions[]` (anexos HTML, referenciados
también desde `items[].extension`). Un documento `dossier.v1` que traiga cualquiera de esos campos
se rechaza en el campo exacto, con un mensaje que pide `dossier.v2`.

La especificación completa —reglas de filtrado, tonos, límites, modos de vista y versionado— está en
[`docs/schema.md`](docs/schema.md). El ejemplo con todas las secciones:
[`examples/dossier-demo.json`](examples/dossier-demo.json), copiado a `data/dossier-demo.json`.

## Temas

Cuatro paletas con los tokens de `src/app/globals.css`: **Light**, **Dark**, **Rosepine-Dark**
y **Rosepine-Light**. El tema inicial es `rosepine-dark` con `enableSystem={false}`;
`next-themes` inyecta su propio `<script>` anti-FOUC antes del primer pintado (lee
`localStorage.theme` y aplica la clase al `<html>`) y la elección se guarda en `localStorage`. El
`ThemeProvider` se monta dentro de `<body>`: no hay `<head>` con script propio ni `prefers-color-scheme`.

El selector está en la barra superior de todas las páginas (`/` y `/d/<slug>`), a la derecha: un
botón «Cambiar paleta» (`aria-label`, `aria-expanded`) que despliega las 4 opciones con
`aria-pressed` en la activa y se cierra al elegir. Vive en `src/components/` (el hook
`useTheme.tsx` y el átomo `ThemeSwitcher.tsx`); `src/app/(dossier)/` no importa `next-themes` ni
Next en sus componentes presentacionales. Todos los estilos salen de tokens (`bg-card`,
`border-border`, `text-foreground`, `hover:bg-hover`, `bg-pressed`, `bg-popover`).

La UI compartida tiene dos barrels según el rol: `src/components/client-components.ts` (lo que
arrastra `"use client"` o `motion`) y `src/components/scheletons.ts` (los skeletons). No existe un
barrel único: el que mezclaba cliente y servidor se borró.

## Arquitectura

```
data/                     documentos fuente (un JSON por documento)
examples/                 ejemplo de referencia
extensions/               anexos HTML (un archivo por src declarado)
scripts/
  check.ts                CLI de bun run check (una línea por archivo + resumen)
src/app/                  Next.js 16 (App Router)
  layout.tsx              ThemeProvider dentro de body (anti-FOUC de next-themes), LazyMotion
  loading.tsx             HomePageSkeleton mientras carga la home
  __no-encontrado/page.tsx  ruta reservada que llama a notFound() (destino del rewrite del proxy)
  not-found.tsx           404 con link al índice
  error.tsx               límite de error de cliente (mensaje genérico, log con tag [error])
  globals.css             tokens de Tailwind v4 y las 4 paletas
  (dossier)/              dominio Dossier: rutas /, /d/[slug] y /e/[file]
    page.tsx              índice: lista los documentos de data/ en tarjetas
    d/[slug]/page.tsx     lee data/<slug>.json en cada request, valida y renderiza
    d/[slug]/loading.tsx  DocumentSkeleton mientras carga el documento
    e/[file]/route.ts     sirve extensions/<src>.html con cabeceras de aislamiento
    composition.ts        arma los services con los adapters de infraestructura
    schemas.ts            validación Zod de dossier.v1 y dossier.v2
    types.ts              tipos inferidos, view-models y contratos de props
    ports/document-repository.ts       puerto de lectura de documentos
    ports/extension-repository.ts      puerto de lectura de anexos HTML
    services/documents-service.ts      readDocument, listDocuments, checkData
    services/document-filters.ts       filtrado por facetas y búsqueda
    services/facet-value.ts            lectura del valor propio de una faceta
    services/view-models.ts            view-models puros de las seis vistas
    services/extensions-service.ts     validación y lectura del anexo
    components/
      Card.tsx            ficha completa
      FilterBar.tsx       controles nativos (botones aria-pressed, select, input search)
      DossierBrowser.tsx  islote con estado: filtros, vista activa, useMemo y estados vacíos
      DossierDocument.tsx encabezado (con backHref opcional), browser, anexos y pie
      DocumentError.tsx   panel de documento inválido con issues
      ViewSwitcher.tsx    conmutador de vistas (un button aria-pressed por vista)
      badge-tones.ts      clases de los tonos de badge y aviso
      views/
        CardsView.tsx     vista de fichas
        BoardView.tsx     tablero por faceta
        TableView.tsx     tabla con caption y th scope
        OutlineView.tsx   lista jerárquica
        MindMapView.tsx   mapa mental (SVG + lista equivalente)
        GraphView.tsx     grafo por capas (SVG + lista equivalente)
        ExtensionLink.tsx link a un anexo HTML
    __tests__/            26 archivos de test
    README.md             doc del módulo (contrato, archivos, decisiones)
    tests.md / bugs.md    casos de test y registro de bugs
src/components/
  client-components.ts    barrel de la UI cliente (ThemeSwitcher, LazyMotion, domAnimation)
  scheletons.ts           barrel de los skeletons
  types.ts                contrato de props de la UI compartida
  atoms/ThemeSwitcher.tsx botón + menú de paletas con tokens
  hooks/themeProvider.tsx envuelve next-themes y fija enableSystem={false}, defaultTheme="rosepine-dark" y las 4 paletas
  hooks/useTheme.tsx      hook tipado: Theme, ThemeData (labels), useTheme()
  hooks/theming.v2.ts     documentación ejecutable de tokens y utilities
  animations/Animations.tsx  re-exporta domAnimation y LazyMotion de motion/react
  skeletons/              SkeletonPulse, HomePageSkeleton, DocumentSkeleton y skeletonindex
  README.md               doc del módulo (theming, motion, skeletons, decisiones)
src/utilities/            helpers puros (slug, normalizeText)
src/infrastructure/fs/    FileDocumentRepository y FileExtensionRepository: adapters de los puertos
src/proxy.ts              rewrite a 404 antes del render si /d/<slug> no existe
docs/
  README.md               índice de la documentación
  schema.md               contrato dossier.v1 y dossier.v2
  data/README.md          cómo entran los datos, el flujo y el check
  views/README.md         las seis vistas declaradas y las relaciones
  extensions/README.md    los anexos HTML y su modelo de aislamiento
  components/README.md    la UI compartida y sus dos barrels
  theming/                las 4 paletas, los tokens y la receta de una paleta nueva
  motion/                 LazyMotion + m
  decisions/              decisiones técnicas con contexto y alternativas descartadas
  graphify/               el grafo de dependencias del código
  screenshot.png          captura del índice
```

- **Componentes sin lógica de negocio.** Reciben el documento validado y lo dibujan; filtrar es una
  igualdad `item.facets[id] === valor` combinada con búsqueda de texto, en AND entre facetas.
- **El servidor lee el archivo, no una base.** `d/[slug]/page.tsx` lee `data/<slug>.json` con `fs`
  en cada request (`dynamic = 'force-dynamic'`, `revalidate = 0`): no hace falta recompilar ni
  reiniciar para ver un JSON nuevo. En desarrollo además hay recarga en caliente.
- **Validación en el borde.** `schemas.ts` valida con Zod antes de renderizar; un JSON inválido
  muestra el error con sus issues, no una pantalla rota. El slug se valida contra
  `/^[a-z0-9-]+$/` antes de tocar el sistema de archivos. `listDocuments` devuelve una entrada por
  cada `.json` (los nombres inválidos con `invalid_slug`), y `readDocument` distingue
  `invalid_slug`, `not_found` (incluye `EISDIR`/`ENOTDIR`), `invalid_json`, `invalid_document` y
  `read_error`; `read_error` e `invalid_json` loguean el detalle con `[documents]` en el server y
  muestran un mensaje genérico.
- **Validación previa desde la terminal.** `documentsService.checkData()`
  (`src/app/(dossier)/services/documents-service.ts`) usa `listDocuments` y devuelve
  `{ total, valid, documents, failures }`; `scripts/check.ts` es la capa delgada que imprime y
  decide el código de salida. `checkData` no imprime ni llama a `process.exit`.
- **Reglas del schema que protegen la UI.** Fecha calendario real, `id` de ficha/faceta
  `/^[A-Za-z0-9_-]+$/`, `options: []` solo en `select`, `all_label` solo en `segmented`, `"all"`
  reservado como centinela (no vale como opción ni como valor de item), claves `__proto__`,
  `constructor` y `prototype` rechazadas, y `href` http/https con host normalizado.
- **Las vistas son datos, no ramas del código.** `views[]` declara el modo y su configuración
  referencial (`groupBy` a una faceta, `columns` a campos del documento); el renderer tiene seis
  componentes puros y un conmutador. `services/view-models.ts` deriva columnas, celdas, jerarquía y
  layout sin estado.
- **Los anexos no son la app.** El HTML se sirve en `/e/<src>.html` con
  `Content-Security-Policy: sandbox allow-scripts allow-popups allow-forms; frame-ancestors 'self'`,
  `X-Content-Type-Options: nosniff`, `Cache-Control: no-store` y `Referrer-Policy: no-referrer`: el
  anexo corre en origen opaco y no alcanza cookies ni storage de la app. El `src` es una referencia
  (`/^[a-z0-9-]+$/`), no un path: el adapter resuelve el archivo y verifica contención dentro de
  `extensions/`, sin seguir symlinks.
- **Los datos no llevan HTML.** Todo string se renderiza como texto de React; sin
  `dangerouslySetInnerHTML` en los componentes de datos ni `innerHTML`.
- **Vuelta al índice siempre.** `DossierDocument` acepta `backHref` opcional y dibuja «← Volver a
  dossiers» como ancla HTML (sin Next en `src/app/(dossier)/components/`); `/d/[slug]` lo pasa como
  `/` y el panel de error usa el mismo ancla.
- **Carga y movimiento.** `loading.tsx` en la raíz y en `d/[slug]` muestran skeletons sin `<main>`
  duplicado; el layout envuelve barra y páginas en `LazyMotion features={domAnimation} strict` para
  animar más adelante con `m`. Como `loading.tsx` abre el stream con status 200, `src/proxy.ts`
  resuelve el 404 de `/d/<slug]` antes del render con `documentsService.has(slug)`. Si el archivo
  desaparece entre ese chequeo y la lectura de la página (carrera mínima), la UI muestra el 404 con
  HTTP 200 (soft-404 conocido, aceptado y documentado).

## Stack

React 19 · Next.js 16 (App Router + Turbopack) · TypeScript · Tailwind v4 · Zod · next-themes ·
motion (v14) · Bun · Biome. Sin base de datos, sin autenticación ni servicios externos. Tema con 4
paletas (`light`, `dark`, `rosepine-dark`, `rosepine-light`) y `system` por defecto.

## Comandos

```bash
bun install
bun run dev          # Next en http://localhost:3000
bun run build        # build de producción
bun run start        # sirve el build en http://localhost:3000
bun run lint         # Biome check
bun run typecheck    # tsc --noEmit
bun run test         # bun test (400 tests en 26 archivos)
bun run check        # valida data/*.json contra dossier.v1/dossier.v2 (exit 1 si algo falla)
```

## Por qué no un HTML exportado

Un archivo autocontenido obliga a un paso de build por documento y a mantener un segundo pipeline
solo para eso. Acá el documento **ya** es el dato: se cambia el JSON, se recarga y listo. El mismo
repo sigue siendo desplegable con `next build` si hiciera falta, pero no es el camino de uso.

El anexo HTML de `extensions/` no contradice esto: es un link a un documento externo embebido (una
visualización puntual), no el dossier exportado. El dossier sigue siendo el JSON más la app.

## Roadmap

| Fase | Qué entrega |
|---|---|
| 0 · contrato | `docs/schema.md` + `examples/dossier-demo.json` — **hecho** |
| 1 · renderer | dominio `(dossier)`, `/d/[slug]` leyendo `data/`, validación con Zod — **hecho** |
| 2 · índice y carga | tarjetas en `/` (título, subtítulo, fichas, fecha, orden por slug), selector de 4 paletas, link «Volver a dossiers», `bun run check`, skeletons y Motion — **hecho** |
| 3 · vistas y anexos | `dossier.v2` con seis vistas declaradas, relaciones entre fichas, anexos HTML en `/e/<src>.html` y `missing_extension` en el check — **hecho** |
| 4 · layouts nuevos | `timeline` y matriz 2×2 como modos adicionales del mismo contrato declarativo — pendiente |

## Otros proyectos

Más trabajo en [el portfolio](https://github.com/Below-Z3R0).

## Licencia

MIT — ver [`LICENSE`](LICENSE). Copyright (c) 2026 Below-Z3R0.
