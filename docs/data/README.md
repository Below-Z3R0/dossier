---
type: guide
status: active
created: 2026-12-18
tags: [data, json, schema, zod, fs]
---

# Datos

Cómo entran los datos a Dossier. Hay un solo modo: archivos JSON locales en `data/` (no hay base de
datos ni red). El contrato está en [`../schema.md`](../schema.md); las vistas, en
[`../views/README.md`](../views/README.md); los anexos HTML, en
[`../extensions/README.md`](../extensions/README.md).

## Fuente

```text
data/
  dossier-demo.json     -> un archivo por dossier (puede haber N)
  ronda-7.json          -> slug = nombre del archivo, /^[a-z0-9-]+$/
examples/
  dossier-demo.json     -> ejemplo de referencia (copia exacta de data/dossier-demo.json)
extensions/
  demo-mapa.html        -> anexos HTML que referencian los documentos v2
```

- Agregar un dossier es copiar un `.json` a `data/`; `/` los lista a todos sin orden manual.
- Los datos reales no se versionan en el repo público: el ejemplo es ficticio y lleva
  `meta.demo: true`. Cada instalación guarda sus documentos en su propio `data/`.
- Si falta `facets` o `search`, el documento es válido y simplemente no muestra barra de filtros ni
  búsqueda. `meta` e `items` son obligatorios (`items` puede ser `[]`).
- `extensions/` es opcional: sólo lo necesitan los documentos `dossier.v2` que declaran anexos.

## El demo

`data/dossier-demo.json` y `examples/dossier-demo.json` son copias exactas y son un documento
`dossier.v2` completo: `meta` (con `demo: true`), tres facetas (`plan`, `platform`, `fit`),
búsqueda, **seis vistas** (fichas, tablero por `plan`, tabla de siete columnas, esquema por `plan`,
mapa mental por `fit` y grafo con aristas etiquetadas), **cinco relaciones** entre las ocho fichas
`E-01`…`E-08`, **un anexo** (`demo-mapa`, `kind: "embed"`) y el pie.

El anexo vive en `extensions/demo-mapa.html` y es ficticio: el repo es público.

## Flujo archivo → pantalla

```text
data/<slug>.json
  -> src/proxy.ts (matcher /d/:path*; has(slug) o rewrite a /__no-encontrado -> 404)
  -> src/app/(dossier)/d/[slug]/page.tsx (force-dynamic, revalidate 0)
      -> composition.ts (documentsService con FileDocumentRepository sobre data/)
          -> ports/document-repository.ts (listSlugs, readRaw, exists)
          -> src/infrastructure/fs/FileDocumentRepository.ts (node:fs, archivo regular, sin symlinks)
          -> JSON.parse + documentSchema.safeParse (Zod dossier.v1/dossier.v2)
      -> ok: DossierDocument -> DossierBrowser (client, useMemo) -> FilterBar + Card
      -> fallo: DocumentError con issues (HTTP 200) o notFound() (404)
  -> src/app/(dossier)/page.tsx (índice: listDocuments())
  -> src/app/(dossier)/e/[file]/route.ts (HTML de un anexo, con cabeceras de aislamiento)
  -> scripts/check.ts (CLI `bun run check`: checkData())

extensions/<src>.html
  -> src/app/(dossier)/e/[file]/route.ts (valida /^[a-z0-9-]+\.html$/)
      -> composition.ts (extensionsService con FileExtensionRepository sobre extensions/)
          -> ports/extension-repository.ts (readHtml, exists)
          -> src/infrastructure/fs/FileExtensionRepository.ts (slug, contención en el dir, sin symlinks)
```

Detalle del módulo, símbolos y contratos: [`../../src/app/(dossier)/README.md`](<../../src/app/(dossier)/README.md>).

## Validación y errores

`schemas.ts` valida con Zod antes de renderizar. Resultados de `readDocument(slug)`:

| Error | Cuándo | Qué ve el usuario |
|---|---|---|
| `invalid_slug` | el slug no cumple `/^[a-z0-9-]+$/` | 404 (el proxy ya lo filtra) |
| `not_found` | no existe, es directorio o symlink | 404 |
| `invalid_json` | el archivo no parsea; el detalle va al log `[documents]` | panel con mensaje genérico e issues |
| `invalid_document` | no cumple `dossier.v1` ni `dossier.v2` | panel con el mensaje y los issues (`campo: mensaje`) |
| `read_error` | otro error de lectura; el detalle va al log `[documents]` | panel con mensaje genérico |

Reglas destacadas del contrato: fecha real `YYYY-MM-DD`, `id` de ficha/faceta
`/^[A-Za-z0-9_-]+$/`, claves `__proto__`/`constructor`/`prototype` prohibidas, `"all"` reservado
(solo `default`/selección), `options: []` solo en `select`, `all_label` solo en `segmented`, links
`http`/`https` con host.

Reglas de `dossier.v2`: `views` con los seis modos (`cards`, `board`, `table`, `outline`, `mindmap`,
`graph`), `relations` entre ids de ficha sin ciclos y sin pares repetidos, `extensions` con `src`
único y `items[].extension` apuntando a un `id` declarado. Un documento `dossier.v1` con cualquiera
de esos campos se rechaza en el campo exacto. El detalle completo está en
[`../schema.md`](../schema.md), y el recorrido de las vistas y de los anexos, en
[`../views/README.md`](../views/README.md) y [`../extensions/README.md`](../extensions/README.md).

## v1 y v2 conviven

El validador acepta los dos contratos y cada documento dice cuál es:

- **`dossier.v1`** — encabezado, facetas, búsqueda y fichas. Se muestra en fichas y no admite
  `views`, `relations`, `extensions` ni `items[].extension`: si aparece cualquiera de esos campos,
  el documento se rechaza en ese campo exacto con un mensaje que pide `dossier.v2`.
- **`dossier.v2`** — todo lo de v1 con el mismo significado, más las vistas declaradas, las
  relaciones y los anexos. Un documento v2 sin `views` se muestra en fichas, igual que un v1.

Ningún campo de v1 cambió de significado al pasar a v2: el mismo JSON v1 que validaba antes sigue
validando y se sigue viendo igual.

## `bun run check`

Valida todos los `data/*.json` con la misma lógica que la app (`documentsService.checkData()`):

```bash
bun run check
# OK dossier-demo.json — Dossier de ejemplo — ronda de candidatas (8 fichas)
# 1 válido(s), 0 con error
```

- `ERROR <archivo> — <error>: <mensaje>` con una línea `  - <campo>: <mensaje>` por issue.
- Exit 1 si hay fallas; exit 0 si todo valida o si `data/` no tiene documentos.
- Un fallo no corta el listado de los demás archivos.
- Un nombre de archivo inválido (mayúsculas, `_`, espacios) aparece como `invalid_slug` en vez de
  desaparecer.
- `missing_extension`: el documento declara un anexo cuyo archivo no está en `extensions/`. El
  documento no se cuenta como válido, y hay **una sola failure por documento**: si faltan varios
  anexos, la failure lleva un issue por anexo, cada uno apuntando a `extensions.<id>.src`.

## Filtrado y búsqueda

- Faceta = igualdad exacta `item.facets[id] === valor`; `"all"` no filtra; item sin la clave solo
  aparece en `all`; varias facetas se combinan con AND.
- Búsqueda insensible a mayúsculas y acentos, por términos AND, en `title`, `subtitle`, `summary`,
  `chips`, `fields[].value`, `list.items`, `callouts[].text` y `item.search`.
- `options: []` en un `select` deriva las opciones de los valores presentes en los items
  (`facetOptions`).
- El `default` de una faceta es la **selección inicial** y sólo se aplica si algún item lleva ese
  valor: si ningún item lo lleva, la app arranca en «Todos» y el documento se ve completo. No es un
  error de validación.

## Relación con el template

El template Next.js trae dos modos de datos (JSON local y Supabase). Dossier usa solo el modo
archivo: no hay Supabase, auth ni base de datos (ver
[`../decisions/no-supabase-auth.md`](../decisions/no-supabase-auth.md) y
[`../decisions/json-files-source.md`](../decisions/json-files-source.md)).
