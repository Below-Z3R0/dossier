---
type: guide
status: active
created: 2026-12-18
tags: [data, json, schema, zod, fs]
---

# Datos

Cómo entran los datos a Dossier. Hay un solo modo: archivos JSON locales en `data/` (no hay base de
datos ni red). El contrato está en [`../schema.md`](../schema.md).

## Fuente

```text
data/
  dossier-demo.json     -> un archivo por dossier (puede haber N)
  ronda-7.json          -> slug = nombre del archivo, /^[a-z0-9-]+$/
examples/
  dossier-demo.json     -> ejemplo de referencia (copia exacta de data/dossier-demo.json)
```

- Agregar un dossier es copiar un `.json` a `data/`; `/` los lista a todos sin orden manual.
- Los datos reales no se versionan en el repo público: el ejemplo es ficticio y lleva
  `meta.demo: true`. Cada perfil guarda sus documentos en su propia copia de la app.
- Si falta `facets` o `search`, el documento es válido y simplemente no muestra barra de filtros ni
  búsqueda. `meta` e `items` son obligatorios (`items` puede ser `[]`).

## Flujo archivo → pantalla

```text
data/<slug>.json
  -> src/proxy.ts (matcher /d/:path*; has(slug) o rewrite a /__no-encontrado -> 404)
  -> src/app/(dossier)/d/[slug]/page.tsx (force-dynamic, revalidate 0)
      -> composition.ts (documentsService con FileDocumentRepository sobre data/)
          -> ports/document-repository.ts (listSlugs, readRaw, exists)
          -> src/infrastructure/fs/FileDocumentRepository.ts (node:fs, archivo regular, sin symlinks)
          -> JSON.parse + documentSchema.safeParse (Zod dossier.v1)
      -> ok: DossierDocument -> DossierBrowser (client, useMemo) -> FilterBar + Card
      -> fallo: DocumentError con issues (HTTP 200) o notFound() (404)
  -> src/app/(dossier)/page.tsx (índice: listDocuments())
  -> scripts/check.ts (CLI `bun run check`: checkData())
```

Detalle del módulo, símbolos y contratos: [`../../src/app/(dossier)/README.md`](<../../src/app/(dossier)/README.md>).

## Validación y errores

`schemas.ts` valida con Zod antes de renderizar. Resultados de `readDocument(slug)`:

| Error | Cuándo | Qué ve el usuario |
|---|---|---|
| `invalid_slug` | el slug no cumple `/^[a-z0-9-]+$/` | 404 (el proxy ya lo filtra) |
| `not_found` | no existe, es directorio o symlink | 404 |
| `invalid_json` | el archivo no parsea; el detalle va al log `[documents]` | panel con mensaje genérico e issues |
| `invalid_document` | no cumple `dossier.v1` | panel con el mensaje y los issues (`campo: mensaje`) |
| `read_error` | otro error de lectura; el detalle va al log `[documents]` | panel con mensaje genérico |

Reglas destacadas del contrato: fecha real `YYYY-MM-DD`, `id` de ficha/faceta
`/^[A-Za-z0-9_-]+$/`, claves `__proto__`/`constructor`/`prototype` prohibidas, `"all"` reservado
(solo `default`/selección), `options: []` solo en `select`, `all_label` solo en `segmented`, links
`http`/`https` con host. El detalle completo está en [`../schema.md`](../schema.md).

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

## Filtrado y búsqueda

- Faceta = igualdad exacta `item.facets[id] === valor`; `"all"` no filtra; item sin la clave solo
  aparece en `all`; varias facetas se combinan con AND.
- Búsqueda insensible a mayúsculas y acentos, por términos AND, en `title`, `subtitle`, `summary`,
  `chips`, `fields[].value`, `list.items`, `callouts[].text` y `item.search`.
- `options: []` en un `select` deriva las opciones de los valores presentes en los items
  (`facetOptions`).

## Relación con el template

El template Next.js trae dos modos de datos (JSON local y Supabase). Dossier usa solo el modo
archivo: no hay Supabase, auth ni base de datos (ver
[`../decisions/no-supabase-auth.md`](../decisions/no-supabase-auth.md) y
[`../decisions/json-files-source.md`](../decisions/json-files-source.md)).
