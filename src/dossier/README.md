# dossier

## Qué es y por qué existe

Módulo de presentación y validación de Dossier: valida el JSON crudo contra `dossier.v1` con
`schema.ts` y dibuja el documento —encabezado, barra de filtros, búsqueda y fichas— como
componentes puros. Existe para separar los datos (JSON en `data/`) de la presentación fija; el
acceso a disco vive en `src/lib/documents.ts`.

## Qué NO hace

- No lee archivos ni escribe en disco: eso vive en `src/lib/documents.ts` y en las páginas de
  `src/app/`. El módulo **sí** valida todo el documento con `documentSchema.safeParse`.
- No importa nada de Next (`next/link`, `next/navigation`, etc.): recibe props planos.
- No tiene layouts alternativos (`table`, `timeline`), export de HTML ni persistencia de filtros.
- No interpreta HTML ni Markdown: todo string se renderiza como texto.

## Features

### Validación `dossier.v1`

- **Entrada:** `unknown` (resultado de `JSON.parse`) en `documentSchema.safeParse`.
- **Salida:** `DocumentData` o issues de Zod (`path` + `message`).
- **Reglas:** fecha calendario real (`YYYY-MM-DD`), `id` de ficha y faceta `/^[A-Za-z0-9_-]+$/`,
  ids y claves de faceta reservadas (`__proto__`, `constructor`, `prototype`) rechazadas, `"all"`
  prohibido como `option.value` y como valor de `item.facets`, `options: []` solo en `select` y
  obligatorio no vacío en `segmented`, `all_label` solo en `segmented`, `default` validado contra
  las opciones cuando existen (en `select` con `options: []` se acepta cualquiera), textos
  obligatorios con `trim().min(1)`, `href` http/https con host normalizado.

### Render de documento

- **Entrada:** `document: DocumentData` (salida de `documentSchema` en `dossier/schema.ts`) y
  `backHref?: string` opcional; si viene, dibuja «← Volver a dossiers» como ancla HTML al inicio
  del header (sin imports de Next).
- **Salida:** JSX con header, `DossierBrowser` y footer opcional.
- **Errores:** ninguno; el documento ya viene validado.

### Filtrado y búsqueda

- **Entrada:** `facets`, `search` e `items` validados; el estado del islote arranca con el `default`
  de cada faceta (inicializado con `Object.fromEntries`) y query vacía.
- **Salida:** lista de fichas visibles en AND entre facetas, `"all"` sin filtrar, búsqueda sin
  acentos en title/subtitle/summary/chips/fields/list/callouts/search.
- **Errores:** ninguno; un documento sin fichas muestra «Este documento no tiene fichas.» y un
  filtro sin coincidencias muestra «Ninguna ficha coincide con los filtros.».

### Opciones derivadas para `select`

- **Entrada:** faceta con `options: []` e items.
- **Salida:** opciones únicas ordenadas con `label = value`.
- **Errores:** ninguno.

## Cómo lo consume otro módulo

```tsx
import { DossierDocument } from "@/dossier/document";
import type { DocumentData } from "@/dossier/schema";

export function Pagina({ document }: { document: DocumentData }) {
  return <DossierDocument document={document} backHref="/" />;
}
```

- `DossierDocument` y `Card` son Server Components puros (sin `"use client"`). `DossierBrowser` es
  el único islote con estado; `filters.tsx` también declara `"use client"` para los controles
  nativos, sin estado propio. `backHref` es opcional: sin él no hay link de vuelta, y el valor lo
  decide quien monta el componente (`/d/[slug]` pasa `"/"`).
- `documentSchema.safeParse(unknown)` valida y devuelve `DocumentData` o los issues de Zod. La
  invocación en producción está en `readDocument` (`src/lib/documents.ts`), que devuelve uniones
  discriminadas con `error: "invalid_slug" | "not_found" | "invalid_json" | "invalid_document" |
  "read_error"`; `listDocuments` devuelve una entrada por cada `.json`, incluidas las de nombre
  inválido con `error: "invalid_slug"`.
- `filterItems(items, selectedFacets, query)`, `normalizeText(value)` y `facetOptions(facet, items)`
  se pueden usar desde tests o desde `src/lib/`.
- Sin estado global ni acceso a disco dentro de `src/dossier/`.

## Archivos

| Archivo | Líneas | Qué hace | Expone | Depende de |
|---|---|---|---|---|
| `schema.ts` | 273 | Valida `dossier.v1` con Zod y aplica reglas cruzadas | `documentSchema`, esquemas (`metaSchema`, `facetSchema`, `searchSchema`, `itemSchema`, …) y tipos | `zod` |
| `search.ts` | 53 | Normaliza texto, filtra por facetas/búsqueda y deriva opciones | `normalizeText`, `filterItems`, `facetOptions` | `schema` |
| `tones.ts` | 15 | Mapa de clases por tono para badges y callouts | `badgeToneClass`, `calloutToneClass` | `schema` |
| `card.tsx` | 130 | Dibuja una ficha completa con badges, chips, campos, lista, avisos y links | `Card` | `schema`, `tones` |
| `filters.tsx` | 121 | Barra de filtros y búsqueda con controles nativos (`use client`) | `FilterBar` | `schema` |
| `browser.tsx` | 64 | Islote con estado de filtros, `useMemo` y estados vacíos | `DossierBrowser` | `card`, `filters`, `schema`, `search` |
| `document.tsx` | 63 | Encabezado (con `backHref` opcional), browser y pie del documento | `DossierDocument` | `browser`, `schema` |
| `schema.test.ts` | 102 | Casos válidos e inválidos del schema | tests | `schema` |
| `schema.edge.test.ts` | 568 | Límites, fechas, ids, facetas, claves reservadas, enlaces y tipos | tests | `schema` |
| `search.test.ts` | 120 | Filtrado AND/all/acentos, búsqueda y opciones derivadas | tests | `search` |
| `search.edge.test.ts` | 180 | Normalización Unicode, query hostil, facetas hostiles y `facetOptions` | tests | `search` |

Fuera del módulo pero de este flujo: `src/lib/documents.ts` (140 líneas) expone `readDocument`,
`listDocuments` y `SLUG_PATTERN`; `src/lib/check.ts` (50 líneas) expone `checkDataDir`. Ese módulo
tiene su propia doc en `src/lib/README.md`, con tests y bugs.

## Decisiones

### Un solo islote con estado

- **Por qué:** el estado de filtros y búsqueda es el único estado interactivo; `document.tsx` y
  `card.tsx` quedan en Server Components y `filters.tsx` solo declara `"use client"` por los
  handlers de los controles nativos.
- **Alternativa descartada:** marcar `card.tsx` y `document.tsx` como clientes.
- **Costo:** `DossierBrowser` serializa `facets`, `search` e `items` por el borde RSC.

### Validación centralizada y estricta en `schema.ts`

- **Por qué:** el documento sale de un archivo que escribe el autor; todo lo que la UI asume (ids
  de ancla, fechas mostradas, claves de faceta, enlaces) se garantiza una sola vez antes de
  renderizar.
- **Alternativa descartada:** validar en `readDocument` y confiar en que el resto chequea defensivo.
- **Costo:** más reglas en `superRefine`; cualquier campo nuevo del spec se agrega ahí y en sus
  tests.

### Controles nativos en vez de shadcn/Radix

- **Por qué:** el proyecto usa un solo sistema de tokens; un `<button aria-pressed>`, un `<select>`
  y un `<input type="search">` cubren el caso sin dependencias ni CSS extra.
- **Alternativa descartada:** instalar shadcn con Base UI, `cva` y Radix.
- **Costo:** estilos escritos a mano con tokens; no hay primitivos reutilizables fuera del módulo.

### Claves con índice en listas del JSON

- **Por qué:** el spec permite strings repetidos en chips, campos, listas y avisos, y no hay ids por
  elemento; la regla `noArrayIndexKey` de Biome queda apagada para este repo.
- **Alternativa descartada:** derivar claves sólo del texto (colisionarían en duplicados).
- **Costo:** las listas se asumen estáticas durante la vida del documento.
