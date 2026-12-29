# (dossier)

## Qué es y por qué existe

Dominio de Dossier: las rutas de la app (`/`, `/d/[slug]` y `/e/[file]`), la validación
`dossier.v1`/`dossier.v2`, el service que lee y verifica los documentos, el servicio de anexos HTML,
los componentes que dibujan el índice y el documento, y sus tests. Existe para que el dato viva en
`data/<slug>.json` y toda la presentación y las reglas queden del lado del servidor sin tocar disco
en los componentes. `docs/schema.md` es el contrato y `data/` la única entrada de datos.

## Qué NO hace

- No habla con el sistema de archivos: pide el crudo al puerto `ports/document-repository.ts`; el
  adapter vive en `src/infrastructure/fs/FileDocumentRepository.ts` y el wiring en `composition.ts`.
- No importa Next en `components/`: `Card`, `FilterBar`, `DossierBrowser`, `DossierDocument` y
  `DocumentError` reciben props tipadas desde `types.ts`; el `<a href="/">` es HTML plano.
- No renderiza HTML ni Markdown del JSON: todo string sale como texto de React.
- No tiene vistas de cronología ni de matriz 2×2, export de HTML, persistencia de filtros ni
  tema propio: el tema es de `src/app/layout.tsx` y `src/components/`. Las seis vistas declaradas
  en `dossier.v2` (`cards`, `board`, `table`, `outline`, `mindmap`, `graph`) sí se renderizan.
- No escribe archivos, no hace red ni usa base de datos o estado global.

## Features

### Validación `dossier.v1` y `dossier.v2` (`schemas.ts`)

- **Entrada:** `unknown` (resultado de `JSON.parse`) en `documentSchema.safeParse`.
- **Errores:** fecha calendario real (`YYYY-MM-DD`), `id` de ficha y faceta `/^[A-Za-z0-9_-]+$/`,
  ids y claves de faceta reservadas (`__proto__`, `constructor`, `prototype`) rechazadas, `"all"`
  prohibido como `option.value` y como valor de `item.facets`, `options: []` solo en `select` y
  obligatorio no vacío en `segmented`, `all_label` solo en `segmented`, `default` validado contra
  las opciones cuando existen (en `select` con `options: []` se acepta cualquiera), textos
  obligatorios con `trim().min(1)`, `href` http/https con host normalizado.
- **Salida:** `DocumentData` inferido en `types.ts` o issues de Zod (`path` + `message`).
- **v2:** suma `views` (seis modos: `cards`, `board`, `table`, `outline`, `mindmap`, `graph`),
  `relations` (aristas entre `items[].id`, sin ciclos ni pares repetidos), `extensions` (anexos HTML
  con `src` único) y `items[].extension` (referencia a un `extensions[].id` declarado). Las
  referencias cruzadas (faceta del `groupBy`, columnas `facet:`/`field:`, `id` de ficha de una
  relación, `default` único, in-degree de las vistas jerárquicas) se validan en `superRefine` con
  el `path` exacto del campo: `views[i].config.groupBy`, `views[i].config.columns[j]`,
  `relations[i].from`, `items[i].extension`, etc.
- **v1 no admite los campos de v2:** un documento `dossier.v1` con `views`, `relations`,
  `extensions` o `items[].extension` se rechaza en ese campo con un mensaje que pide `dossier.v2`;
  no se ignoran en silencio. Un `schema` distinto de `dossier.v1`/`dossier.v2` se rechaza en
  `schema`.

### `documentsService.readDocument(slug)`

- **Entrada:** slug (`string`); el service se construye con un `DocumentRepository`.
- **Salida:** `{ ok: true, document }` o `{ ok: false, error, message?, issues? }` con
  `error: "invalid_slug" | "not_found" | "invalid_json" | "invalid_document" | "read_error"`.
- **Errores:** `invalid_slug` si no cumple `/^[a-z0-9-]+$/` (se chequea antes de tocar el puerto),
  `not_found` si el adapter informa `ENOENT`/`EISDIR`/`ENOTDIR`, `read_error` con mensaje genérico
  (`No se pudo leer data/<slug>.json`) y `console.error("[documents] ...", detail)` en el server
  para cualquier otro fallo, `invalid_json` con mensaje genérico (`El archivo no es JSON válido`) y
  log `[documents]`, `invalid_document` con `issues` (`path` + `message`) y mensaje
  `El documento no cumple dossier.v1/dossier.v2 (N errores)`.

### `documentsService.has(slug)`

- **Entrada:** slug (`string`); el service consulta `isValidSlug` y `repository.exists(slug)`.
- **Salida:** `true` si el slug cumple `/^[a-z0-9-]+$/` y `data/<slug>.json` es un archivo regular
  (`statSync` + `isFile()`); `false` en cualquier otro caso.
- **Errores:** no lanza; directorio inexistente, directorio con nombre `.json` o slug inválido dan
  `false`. Es síncrono para que `src/proxy.ts` pueda decidir el 404 antes de que `loading.tsx`
  empiece a streamear, y la página repite `notFound()` como red de seguridad.

### `documentsService.listDocuments()`

- **Entrada:** sin argumentos; el orden lo fija `listSlugs()` del adapter (por `localeCompare`).
- **Salida:** `ListedDocument[]` con una entrada por cada `.json` regular del directorio; los
  nombres que no cumplen el patrón salen como `{ ok: false, error: "invalid_slug", message }` en vez
  de desaparecer, y las entradas que fallan propagan `message` e `issues`.
- **Errores:** un directorio inexistente devuelve `[]` (lo resuelve el adapter); cualquier otro
  error de `readdir` se re-lanza.

### `documentsService.checkData()`

- **Entrada:** sin argumentos; recorre `listDocuments()`. El service puede recibir
  `options.extensionExists(src)`: si está, para cada documento `dossier.v2` con `extensions`
  comprueba que el HTML exista.
- **Salida:** `CheckReport` con `total`, `valid`, `documents` (`{ file, title, items }` de cada
  válido) y `failures` (`{ file, error, message?, issues? }` con `file` como `<slug>.json`). Hay a
  lo sumo una failure por documento, así que `total === valid + failures.length`.
- **Errores:** no lanza por documentos inválidos: cada falla queda en `failures` y no corta el
  resto. Un directorio inexistente o vacío da `total: 0`, `valid: 0`, `failures: []`. Los anexos
  faltantes de un documento generan una sola failure `missing_extension` con mensaje
  `Falta extensions/<src>.html` (o `Faltan N anexos: ...`) y un issue `extensions.<id>.src` por
  anexo faltante; ese documento no se cuenta en `valid` ni va a `documents`.
  `readDocument` no consulta el disco de extensiones: sólo valida con Zod.

### `extensionsService` y la ruta `/e/[file]`

- **Entrada:** `extensionsService.read(src)` con `src` de `/^[a-z0-9-]+$/`; el service valida el
  `src` antes de delegar en el puerto.
- **Salida:** `{ ok: true, html }` o `{ ok: false, error: "not_found" }` o
  `{ ok: false, error: "read_error", detail }`. La ruta `e/[file]/route.ts` acepta sólo
  `/^[a-z0-9-]+\.html$/`, devuelve 404 si no matchea o no existe, 500 (con log `[extensions]`) si
  hay error de lectura y 200 con `Content-Type: text/html; charset=utf-8`,
  `Content-Security-Policy: sandbox allow-scripts allow-popups allow-forms; frame-ancestors 'self'`,
  `X-Content-Type-Options: nosniff`, `Cache-Control: no-store` y `Referrer-Policy: no-referrer`.
- **Errores:** el adapter resuelve el path y verifica contención dentro de `extensions/`, sólo
  acepta archivos regulares (sin symlinks) y mapea `ENOENT`/`EISDIR`/`ENOTDIR` a `not_found`.

### Render de documento e índice

- **Entrada:** `DossierDocument` recibe `{ document: DocumentData, backHref?: string }`; `Card`
  recibe `{ item: DocumentItem }`; `DocumentError` recibe `{ slug, error, message?, issues? }`;
  `(dossier)/page.tsx` lista `listDocuments()`.
- **Salida:** JSX con header, `DossierBrowser` y footer opcional; el índice lista título, subtítulo,
  fichas y fecha por documento; el panel de error muestra mensaje e issues con link de vuelta.
- **Errores:** los componentes no fallan; el documento ya viene validado. Un slug inválido o
  inexistente da 404 real: `src/proxy.ts` (matcher `/d/:path*`) consulta `documentsService.has(slug)`
  antes de renderizar y reescribe a `/__no-encontrado`, la ruta reservada de
  `src/app/__no-encontrado/page.tsx` que llama a `notFound()`; si el archivo desaparece entre el
  chequeo del proxy y la lectura de la página (carrera mínima), la UI muestra el 404 con **HTTP
  200** porque `loading.tsx` ya abrió el stream (soft-404 documentado, H-M2 en `bugs.md`). El resto
  de los errores delega en `DocumentError`.

### Filtrado y búsqueda

- **Entrada:** `facets`, `search` e `items` validados; el estado del islote arranca con
  `initialFacetSelection(facets, items)` — por faceta, el `default` declarado **sólo si algún
  ítem lleva ese valor** (leído con `facetValue`), y `"all"` en caso contrario — y query vacía.
- **Salida:** lista de fichas visibles en AND entre facetas, `"all"` sin filtrar, búsqueda sin
  acentos en title/subtitle/summary/chips/fields/list/callouts/search; `facetOptions` deriva
  opciones únicas ordenadas cuando `options` está vacío.
- **Errores:** ninguno; un documento sin fichas muestra «Este documento no tiene fichas.» y un
  filtro sin coincidencias muestra «Ninguna ficha coincide con los filtros.». Un `default` que
  ningún ítem lleva no es un error: la app arranca en «Todos» y el documento se ve completo.

### Vistas declaradas (`views[]`) y anexos (`extensions[]`)

- **Entrada:** `views`, `relations` y `extensions` de un documento `dossier.v2` (ya validados) y
  las fichas visibles según el filtro y la búsqueda activos.
- **Salida:** `resolveViews` devuelve `[{ id: "cards", mode: "cards" }]` si el documento no declara
  vistas (el schema rechaza `views: []`, así que la lista vacía sólo llega como defensa del prop
  opcional) y `resolveActiveViewId` elige la vista con `default: true`, si no la primera, si no
  `cards`. `DossierBrowser` (cliente) mantiene la vista activa, dibuja el `ViewSwitcher` (un
  `<button aria-pressed>` por vista, sólo si hay más de una) y renderiza la vista activa con los
  items ya filtrados; cada modo es un componente puro de `components/views/`.
- **Modos:** `cards` (la ficha completa), `board` (columnas por faceta con contador y columna
  `Sin <faceta>`), `table` (`<table>` con `<caption>` y `<th scope="col">`), `outline` (lista
  anidada), `mindmap` (layout de árbol propio, SVG de conectores y lista equivalente) y `graph`
  (capas por BFS, aristas etiquetadas y lista equivalente). El árbol reparte las filas en el
  orden del documento (el primer hijo queda arriba) y el grafo deja como raíces de la primera
  columna las fichas sin aristas visibles, sin columna muerta. Las vistas jerárquicas con
  `groupBy` crean **un grupo por cada valor con fichas visibles**: una opción declarada sin
  fichas no genera grupo (ni nodo «0 fichas» ni caja vacía en el mapa mental); las fichas sin
  valor de esa faceta quedan como raíces sueltas.
- **Anexos:** cada `extensions[]` se muestra al pie del documento con título, epígrafe y link a
  `/e/<src>.html`; los de `kind: "embed"` van en un `<details>` con un `<iframe
  sandbox="allow-scripts allow-popups allow-forms">`. Una ficha con `items[].extension` muestra el
  link del anexo en las seis vistas; en la tabla va en una columna fija final «Anexo», que sólo
  aparece si alguna ficha visible tiene anexo.
- **Errores:** ninguno; un documento sin `views` se muestra en cards como antes, un `groupBy` que
  no exista deja la vista de tablero con un aviso, y las aristas cuyo extremo no está entre las
  fichas visibles se descartan.

## Cómo lo consume otro módulo

```ts
import { documentsService } from "@/app/(dossier)/composition";
import type { DocumentData, DocumentErrorProps } from "@/app/(dossier)/types";

const result = await documentsService.readDocument("dossier-demo");
if (!result.ok && result.error === "invalid_document") {
  console.log(result.issues);
}
const listed = await documentsService.listDocuments();
const report = await documentsService.checkData();
```

- `documentsService` es la única instancia productiva: `composition.ts` arma
  `createDocumentsService(new FileDocumentRepository(path.join(process.cwd(), "data")), { extensionExists: (src) => extensionsService.exists(src) })`
  y re-exporta `createDocumentsService` para tests o para un adapter distinto. Cambiar de origen es
  cambiar el adapter y `composition.ts`, no el dominio.
- `extensionsService` se arma en el mismo `composition.ts` sobre
  `new FileExtensionRepository(path.join(process.cwd(), "extensions"))`.
- `page.tsx` y `d/[slug]/page.tsx` son Server Components que llaman al service y pasan props;
  `scripts/check.ts` usa `documentsService.checkData()` e imprime el reporte (exit 1 con fallas);
  `src/proxy.ts` consulta `documentsService.has(slug)` para el 404 previo al streaming.
- `createDocumentsService(repository, options?)` devuelve `{ has, readDocument, listDocuments, checkData }`;
  los tests inyectan `new FileDocumentRepository(dir)` con un `mkdtemp` y no dependen del `data/`
  real salvo el caso del demo.
- El puerto (`ports/document-repository.ts`) expone `listSlugs()` (slugs de los `.json` regulares),
  `readRaw(slug)` con `RawReadResult` (`ok` con `raw`, `not_found` o `read_error` con `detail`) y
  `exists(slug): boolean` síncrono (archivo regular vía `lstat`, sin seguir symlinks). El adapter
  `src/infrastructure/fs/FileDocumentRepository.ts` (sobre `node:fs` / `node:fs/promises`) valida el
  slug con `isValidSlug` en `exists` y `readRaw`, y solo importa el puerto y `@/utilities/slug`.
- El puerto de anexos (`ports/extension-repository.ts`) expone `readHtml(src)` con
  `ExtensionReadResult` (`ok` con `html`, `not_found` o `read_error` con `detail`) y
  `exists(src): boolean` síncrono. El adapter `src/infrastructure/fs/FileExtensionRepository.ts`
  valida el `src` con `/^[a-z0-9-]+$/`, resuelve el path y verifica contención dentro del
  directorio base, y sólo acepta archivos regulares vía `lstat` (sin symlinks).
- Helpers compartidos fuera del dominio: `src/utilities/slug.ts` (`SLUG_PATTERN`, `isValidSlug`) y
  `src/utilities/text.ts` (`normalizeText`), sin dependencias del dominio. La UI compartida
  (`ThemeSwitcher`) se importa desde el barrel `src/components/client-components.ts`.

## Archivos

| Archivo | Líneas | Qué hace | Expone | Depende de |
|---|---|---|---|---|
| `schemas.ts` | 710 | Valida `dossier.v1` y `dossier.v2` con Zod y aplica las reglas cruzadas | esquemas (`documentSchema`, `metaSchema`, `facetSchema`, `searchSchema`, `itemSchema`, `viewSchema`, `viewModeSchema`, `relationSchema`, `extensionSchema`, `extensionKindSchema`, `tableColumnSchema`, …) y tipos (`ViewSpec`, `ViewMode`, `TableColumn`, `RelationSpec`, `Extension`, `ExtensionKind`) | `zod` |
| `types.ts` | 259 | Tipos inferidos del contrato, view-models de las vistas y contratos de props de componentes y service | `DocumentData`, `DocumentItem`, `Facet`, `Tone`, `ViewSpec`, `ViewMode`, `TableColumn`, `RelationSpec`, `Extension`, `ExtensionKind`, `BoardColumn`, `TableCell`, `HierarchyNode`, `TreeLayout`, `GraphLayout`, `ReadDocumentResult`, `ListedDocument`, `CheckReport`, `CardProps`, `FilterBarProps`, `DossierBrowserProps`, `CardsViewProps`, `BoardViewProps`, `TableViewProps`, `HierarchyViewProps`, `GraphViewProps`, `ViewSwitcherProps`, `ExtensionLinkProps`, `DossierDocumentProps`, `DocumentErrorProps` | `zod`, `schemas` |
| `ports/document-repository.ts` | 10 | Puerto de acceso a los documentos | `DocumentRepository` (`listSlugs`, `readRaw`, `exists`), `RawReadResult` | — |
| `ports/extension-repository.ts` | 9 | Puerto de acceso a los anexos HTML | `ExtensionRepository` (`readHtml`, `exists`), `ExtensionReadResult` | — |
| `services/documents-service.ts` | 177 | Lee, valida, lista, chequea y consulta existencia con el puerto | `createDocumentsService` (`has`, `readDocument`, `listDocuments`, `checkData`), `DocumentsServiceOptions` | `schemas`, `types`, `ports/document-repository`, `utilities/slug` |
| `services/document-filters.ts` | 65 | Filtra por facetas/búsqueda, deriva opciones y arma la selección inicial | `filterItems`, `facetOptions`, `initialFacetSelection` | `types`, `utilities/text`, `services/facet-value` |
| `services/view-models.ts` | 456 | Deriva los view-models de las vistas: vista por defecto, columnas del tablero, celdas de tabla, jerarquía, layout de árbol y layout de grafo | `resolveViews`, `resolveActiveViewId`, `viewLabel`, `boardColumns`, `tableCell`, `columnLabel`, `buildHierarchy`, `layoutTree`, `buildGraph`, `VIEW_MODE_LABELS`, constantes de celda | `types`, `services/facet-value` |
| `services/facet-value.ts` | 11 | Lee el valor propio de una faceta en una ficha sin heredar del prototipo | `facetValue` | `types` |
| `services/extensions-service.ts` | 22 | Valida el `src` y delega la lectura del anexo | `createExtensionsService` (`read`, `exists`) | `ports/extension-repository` |
| `composition.ts` | 16 | Arma los services con los adapters fs sobre `data/` y `extensions/` | `documentsService`, `extensionsService`, `createDocumentsService` | `infrastructure/fs/FileDocumentRepository`, `infrastructure/fs/FileExtensionRepository`, `services/documents-service`, `services/extensions-service` |
| `components/Card.tsx` | 133 | Dibuja una ficha completa con badges, chips, campos, lista, avisos, links y el link del anexo | `Card` | `types`, `components/badge-tones`, `components/views/ExtensionLink` |
| `components/FilterBar.tsx` | 109 | Barra de filtros y búsqueda con controles nativos (`use client`) | `FilterBar` | `types` |
| `components/badge-tones.ts` | 15 | Mapa de clases de los tonos de badge y aviso, compartido por `Card` y `TableView` | `badgeToneClass`, `calloutToneClass` | `types` |
| `components/ViewSwitcher.tsx` | 35 | Conmutador de vistas: un `<button aria-pressed>` por vista (`use client`) | `ViewSwitcher` | `types`, `services/view-models` |
| `components/views/CardsView.tsx` | 18 | Vista de fichas: una `Card` por ficha visible | `CardsView` | `types`, `components/Card` |
| `components/views/BoardView.tsx` | 90 | Tablero por faceta: columnas con contador y tarjetas compactas | `BoardView` | `types`, `services/view-models`, `components/badge-tones`, `components/views/ExtensionLink` |
| `components/views/TableView.tsx` | 134 | Tabla con `<caption>`, `<th scope="col">`, celdas por tipo y columna fija de anexo | `TableView` | `types`, `services/view-models`, `components/badge-tones`, `components/views/ExtensionLink` |
| `components/views/OutlineView.tsx` | 62 | Lista jerárquica anidada desde `buildHierarchy` | `OutlineView`, `OutlineNode` | `types`, `services/view-models`, `components/views/ExtensionLink` |
| `components/views/MindMapView.tsx` | 97 | Mapa mental: layout de árbol, SVG de conectores y lista equivalente | `MindMapView` | `types`, `services/view-models`, `components/views/ExtensionLink`, `components/views/OutlineView` |
| `components/views/GraphView.tsx` | 132 | Grafo por capas con aristas etiquetadas y lista equivalente | `GraphView` | `types`, `services/view-models`, `components/views/ExtensionLink` |
| `components/views/ExtensionLink.tsx` | 14 | Link a un anexo HTML servido en `/e/<src>.html` | `ExtensionLink` | `types` |
| `components/DossierBrowser.tsx` | 181 | Islote con estado de filtros y de vista activa, `useMemo` y estados vacíos | `DossierBrowser` | `types`, `services/document-filters`, `services/view-models`, `components/FilterBar`, `components/ViewSwitcher`, `components/views/*` |
| `components/DossierDocument.tsx` | 112 | Encabezado (con `backHref` opcional), browser, anexos raíz y pie del documento | `DossierDocument` | `types`, `components/DossierBrowser` |
| `components/DocumentError.tsx` | 44 | Panel de documento inválido con issues y link de vuelta | `DocumentError` | `types` |
| `page.tsx` | 68 | Ruta `/`: lista los documentos de `data/` | `HomePage` (default) | `next/link`, `composition` |
| `d/[slug]/page.tsx` | 34 | Ruta `/d/[slug]`: chequeo `has`, lee en cada request, 404 o documento/error | `DocumentPage` (default) | `next/navigation`, `composition`, `components/*` |
| `d/[slug]/loading.tsx` | 5 | Estado de carga de `/d/[slug]` con `DocumentSkeleton` | `Loading` (default) | `components/scheletons` |
| `e/[file]/route.ts` | 45 | Ruta `/e/[file]`: sirve el HTML del anexo con cabeceras de aislamiento | `GET` | `composition` |

### Bloques de `schemas.ts`

| Bloque | Qué resuelve |
|---|---|
| `isoDateSchema` | Fecha `YYYY-MM-DD` que además existe en el calendario (round-trip UTC) |
| `hrefSchema` | Enlace `http`/`https` con host, recortado y normalizado |
| `RESERVED_KEYS`, `ID_PATTERN` | Claves de prototipo prohibidas y patrón de los ids de ficha, faceta, vista y relación |
| `metaSchema`, `searchSchema` | Encabezado y búsqueda del documento |
| `facetOptionSchema`, `facetSchema` | Opciones y facetas, con `options: []` sólo en `select` y `all_label` sólo en `segmented` |
| `badgeSchema`, `fieldSchema`, `listSchema`, `calloutSchema`, `linkSchema`, `itemSchema` | Las partes de una ficha y su armado (`itemShape`) |
| `viewModeSchema`, `BASE_COLUMNS`, `tableColumnSchema` | Los seis modos de vista y las columnas válidas de la tabla |
| `viewShape` y los seis `*ViewSchema` | La forma de `views[]` como unión discriminada por `mode` |
| `relationSchema` | La forma de una arista entre fichas |
| `extensionKindSchema`, `extensionSchema` | La forma de un anexo HTML y su `kind` |
| `refineCommon` | Reglas cruzadas de v1 y v2: facetas duplicadas, `default`, ids de ficha, facetas no declaradas, valor `all` reservado |
| `findCycle` | Detección de ciclos en `relations[]` (DFS con `visited`/`onPath`) |
| `refineV2` | Reglas de v2: id y `default` de vista, `groupBy`, columnas, `graph` sin relaciones, relaciones, in-degree de las vistas jerárquicas, extensiones y `items[].extension` |
| `refineV1` | Rechaza `items[].extension` en un documento v1 |
| `documentV1Schema`, `documentV2Schema`, `documentSchema` | Los dos contratos y su unión discriminada por `schema` |

### Bloques de `view-models.ts`

| Bloque | Qué resuelve |
|---|---|
| `SIN_VALOR_KEY`, `TREE_*`, `GRAPH_*` | El centinela de la columna de faltantes y las constantes de celda del árbol y del grafo |
| `VIEW_MODE_LABELS` | La etiqueta visible de cada modo |
| `resolveViews`, `resolveActiveViewId`, `viewLabel` | Qué vistas existen, cuál está activa y cómo se etiqueta |
| `valueColumnKey` | La clave namespaced `value:<valor>` de las columnas de valor del tablero |
| `boardColumns` | Las columnas del tablero: una por valor declarado, los valores no declarados al final y la columna `Sin <faceta>` |
| `tableCell` | La celda de una columna de tabla: texto, badges, chips, enlaces, faceta o campo (o vacía) |
| `columnLabel` | El encabezado de una columna: los campos base en español, el label de la faceta y el del campo |
| `buildHierarchy` | La jerarquía: por faceta (`groupBy`, un grupo por valor con fichas visibles) o por relaciones, con las huérfanas como raíces |
| `layoutTree` | El layout del árbol: columnas por profundidad, filas en el orden del documento y aristas padre-hijo |
| `buildGraph` | El layout del grafo: capas por BFS, aristas visibles y nodos sin aristas como raíces |
| `itemNode` | El nodo de una ficha dentro de la jerarquía |

Fuera del dominio, el adapter `src/infrastructure/fs/FileDocumentRepository.ts` (79 líneas) y
`src/infrastructure/fs/FileExtensionRepository.ts` (73 líneas) implementan los dos puertos sobre
`node:fs`.

Los tests viven en `tests.md` (26 archivos) y este README se lista en `docs/README.md`.

## Decisiones

### Puerto en el dominio y adapter en infraestructura

- **Por qué:** el service no conoce `node:fs`; los tests inyectan un directorio temporal o un doble
  del puerto, y cambiar a otra fuente (API, memoria) es un adapter nuevo más una línea en
  `composition.ts`.
- **Alternativa descartada:** que `documents-service.ts` importara `node:fs/promises` como el
  service anterior al refactor (eliminado), lo que ataba los tests y la lógica al disco.
- **Costo:** un archivo más (`ports/document-repository.ts`) y un `RawReadResult` que mapea
  `ENOENT`/`EISDIR`/`ENOTDIR` a `not_found` y deja el resto como `read_error` con `detail`.

### `read_error` e `invalid_json` sin detalle crudo para el usuario

- **Por qué:** el detalle de un error de fs o de `JSON.parse` puede filtrar rutas o el contenido del
  archivo; va a `console.error("[documents] ...", detail)` en el server y el usuario ve un mensaje
  genérico. Los `issues` de Zod sí se muestran porque son la guía para corregir el JSON.
- **Alternativa descartada:** concatenar `error.message` en el mensaje de la página como hacía el
  service anterior (eliminado).
- **Costo:** menos contexto en la UI; el operador lo lee en los logs del server con el tag
  `[documents]`.

### Un solo islote con estado

- **Por qué:** el estado de filtros y búsqueda es el único estado interactivo; `DossierDocument` y
  `Card` quedan en Server Components y `FilterBar` solo declara `"use client"` por los handlers de
  los controles nativos.
- **Alternativa descartada:** marcar `Card` y `DossierDocument` como clientes.
- **Costo:** `DossierBrowser` serializa `facets`, `search` e `items` por el borde RSC.

### Validación centralizada y estricta en `schemas.ts`

- **Por qué:** el documento sale de un archivo que escribe el autor; todo lo que la UI asume (ids
  de ancla, fechas mostradas, claves de faceta, enlaces) se garantiza una sola vez antes de
  renderizar.
- **Alternativa descartada:** validar en el service y confiar en que el resto chequea defensivo.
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

### Documentación del dominio mergeada

- **Por qué:** los dos módulos anteriores (eliminados en el refactor) eran dos mitades del mismo
  flujo; al quedar todo en `src/app/(dossier)/`, un solo `README.md`, `tests.md` y un solo archivo de
  hallazgos (`bugs.md`, con los registros de las rondas H-*, V-* y T-*) evitan documentación cruzada
  desactualizada.
- **Alternativa descartada:** mantener docs separados por carpeta interna.
- **Costo:** tablas más largas en `tests.md` y en el archivo de hallazgos.

### `dossier.v2` como versión aparte y no como campos opcionales en `v1`

- **Por qué:** el encargo separa el contrato: un documento `dossier.v1` que traiga `views`,
  `relations`, `extensions` o `items[].extension` se rechaza en ese campo, con un mensaje que pide
  `dossier.v2`. Con una única versión y campos opcionales, esos campos entrarían en silencio y
  un `v1` vieja se rendería distinto según el lector.
- **Alternativa descartada:** un solo `schema` con `views?`/`relations?`/`extensions?` opcionales
  (más simple de validar, pero mezcla dos contratos y hace el error invisible).
- **Costo:** dos ramas de schema en `schemas.ts` y un `discriminatedUnion` por versión; el
  `superRefine` común se factorizó para no duplicar las reglas de facetas e items.

### Las referencias de `views` se validan contra el documento, no en el shape

- **Por qué:** una columna `facet:<id>` o `field:<label>` y un `groupBy` sólo tienen sentido
  respecto del documento que los declara. El shape de Zod no puede saberlo, así que la comprobación va
  en el `superRefine` del documento, donde sí se puede reportar el `path` exacto
  (`views[i].config.columns[j]`, `views[i].config.groupBy`).
- **Alternativa descartada:** validar la referencia en el renderer, que recién entonces avisaría
  al usuario y no dejaría el JSON inválido servible.
- **Costo:** el `superRefine` de v2 es más largo que el de v1 y necesita el índice de facetas,
  los ids de ficha y los labels de campo.

### Los anexos HTML se sirven por route handler y no desde `public/`

- **Por qué:** el HTML lo escribe el autor del documento y cambia seguido; el route handler lo
  lee de `extensions/` con validación de contención del path y lo sirve con `CSP: sandbox`, así que
  no puede tocar la app. La URL pública es la misma (`/e/<src>.html`) para las dos vías.
- **Alternativa descartada:** copiar los anexos a `public/` (build por cada cambio) o servir el
  HTML embebido en el documento (rompe la regla de que el JSON no lleva HTML).
- **Costo:** una ruta extra, el puerto `extension-repository.ts` y su adapter; el sandbox sin
  `allow-same-origin` implica que los anexos con JS no guardan estado.

### Layout propio de árbol y de grafo, sin librerías

- **Por qué:** el proyecto no instala dependencias (ni React Flow, ni d3, ni dagre, ni cytoscape) y
  el dato es declarativo: un árbol por profundidad y un grafo por capas necesitan un recorrido
  BFS y unas coordenadas, no un motor de layout. `layoutTree` y `buildGraph` son funciones puras
  y deterministas (misma entrada, mismas posiciones) con las constantes de celda exportadas.
- **Alternativa descartada:** React Flow o `d3-hierarchy` (más control de interacción, pero
  agrega dependencias y 200 kB al bundle por dos modos que el documento declara por completo).
- **Costo:** el layout es propio: no hay pan/zoom, ni arrastre de nodos, ni curvas ortogonales; el
  conector del árbol es una curva bézier entre los centros de los nodos y el del grafo une el
  borde derecho del nodo origen con el borde izquierdo del destino.

### Cada vista tiene una alternativa textual

- **Por qué:** el mind map y el grafo codifican todo en posición, y WCAG 1.1.1 (nivel A) pide
  alternativa textual para el contenido no textual. Por eso ambas vistas agregan un
  `<details>` «Lista equivalente» con la misma información en forma de lista, y el `outline` es
  la versión accesible de la jerarquía.
- **Alternativa descartada:** un `aria-label` en el `<svg>` (oculta la información en vez de
  darla) o un tooltip por nodo (no es accesible al teclado ni a los lectores de pantalla).
- **Costo:** la información existe dos veces en esas dos vistas; el SVG queda `aria-hidden` y es
  sólo la capa visual.

### El estado de la vista vive en el islote, no en las vistas

- **Por qué:** `DossierBrowser` es el único componente con estado: filtros, búsqueda y vista
  activa. Cada vista es un componente puro que recibe `items`, `facets`, `relations`,
  `extensionById` y `view`, de modo que se pueden testear y razonar por separado.
- **Alternativa descartada:** que cada vista gestione su propia visibilidad con `useState` (seis
  fuentes de verdad y seis formas de filtrar).
- **Costo:** `DossierBrowser` serializa `views`, `relations` y `extensions` por el borde RSC.

### Claves de columna del tablero namespaced y discriminadas por `kind`

- **Por qué:** la columna de faltantes usaba el centinela `__sin-valor` como clave y las columnas de
  valor usaban el valor crudo; una opción declarada con el valor literal `__sin-valor` producía dos
  columnas con la misma clave (clave React duplicada) y `buildHierarchy` tomaba la opción declarada
  por la columna de faltantes y la desarmaba en raíces sueltas. Ahora las columnas de valor llevan
  la clave `value:<valor>` y la de faltantes conserva `__sin-valor`; el discriminante `kind`
  (`value` | `missing`) y el campo `value` separan el valor crudo del centinela sin depender de
  comparar claves.
- **Alternativa descartada:** prefijar también la columna de faltantes (`missing:<valor>`) y
  comparar claves; seguiría dejando dos espacios de nombres que hay que mantener sincronizados.
- **Costo:** `BoardColumn` es una unión discriminada (`kind`) y las aserciones sobre `column.key`
  del tablero ahora comparan la clave namespaced, no el valor crudo.

### Las facetas se leen por clave propia con `Object.hasOwn`

- **Por qué:** un id de faceta puede ser `toString`, `valueOf` o cualquier otro nombre que exista en
  `Object.prototype` (el schema sólo reserva `__proto__`, `constructor` y `prototype`). La lectura
  `item.facets?.[facetId]` devolvía entonces la función heredada cuando la ficha no tenía esa clave
  propia, y esa función terminaba en el bucket del tablero, en la celda de la tabla o en la etiqueta
  del grupo. `facetValue` lee con `Object.hasOwn` y devuelve `undefined` cuando la clave no es propia.
- **Alternativa descartada:** endurecer el schema y rechazar los ids que colisionen con el
  prototipo; rompe la aceptación del contrato v1 y v2 sin necesidad, porque el dato es válido.
- **Costo:** un módulo de 11 líneas (`services/facet-value.ts`) y que toda lectura de `item.facets`
  pase por él en vez de indexar el objeto directamente.

### 404 real con `loading.tsx` vía `proxy.ts`

- **Por qué:** `loading.tsx` abre un `<Suspense>` y streama el shell con status 200 antes de que la
  página resuelva; cualquier `notFound()` posterior (incluso desde `generateMetadata`) queda como
  soft-404. `src/proxy.ts` corre antes del render y, con `documentsService.has(slug)` (síncrono:
  `isValidSlug` + `lstatSync().isFile()`), reescribe a `/__no-encontrado`, que existe como ruta
  (`src/app/__no-encontrado/page.tsx`) y llama a `notFound()`, así Next responde 404 con el
  `not-found.tsx` del proyecto.
- **Alternativa descartada:** `dynamicParams = false` + `generateStaticParams` (exigiría rebuild
  por cada `data/<slug>.json` nuevo y rompe que el dato sea el archivo) o quitar `loading.tsx`
  (contradice el estándar de skeletons).
- **Costo:** un `statSync` extra por request en `/d/*` y una red de seguridad duplicada en la página
  (`notFound()` si el archivo desaparece entre proxy y lectura); el proxy no duplica reglas, usa el
  mismo service.
