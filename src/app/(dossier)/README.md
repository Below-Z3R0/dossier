# (dossier)

## Qué es y por qué existe

Dominio de Dossier: las dos rutas de la app (`/` y `/d/[slug]`), la validación `dossier.v1`, el
service que lee y verifica los documentos, los componentes que dibujan el índice y el documento, y
sus tests. Existe para que el dato viva en `data/<slug>.json` y toda la presentación y las reglas
queden del lado del servidor sin tocar disco en los componentes. `docs/schema.md` es el contrato y
`data/` la única entrada de datos.

## Qué NO hace

- No habla con el sistema de archivos: pide el crudo al puerto `ports/document-repository.ts`; el
  adapter vive en `src/infrastructure/fs/FileDocumentRepository.ts` y el wiring en `composition.ts`.
- No importa Next en `components/`: `Card`, `FilterBar`, `DossierBrowser`, `DossierDocument` y
  `DocumentError` reciben props tipadas desde `types.ts`; el `<a href="/">` es HTML plano.
- No renderiza HTML ni Markdown del JSON: todo string sale como texto de React.
- No tiene layouts alternativos (`table`, `timeline`), export de HTML, persistencia de filtros ni
  tema propio: el tema es de `src/app/layout.tsx` y `src/components/`.
- No escribe archivos, no hace red ni usa base de datos o estado global.

## Features

### Validación `dossier.v1` (`schemas.ts`)

- **Entrada:** `unknown` (resultado de `JSON.parse`) en `documentSchema.safeParse`.
- **Salida:** `DocumentData` inferido en `types.ts` o issues de Zod (`path` + `message`).
- **Errores:** fecha calendario real (`YYYY-MM-DD`), `id` de ficha y faceta `/^[A-Za-z0-9_-]+$/`,
  ids y claves de faceta reservadas (`__proto__`, `constructor`, `prototype`) rechazadas, `"all"`
  prohibido como `option.value` y como valor de `item.facets`, `options: []` solo en `select` y
  obligatorio no vacío en `segmented`, `all_label` solo en `segmented`, `default` validado contra
  las opciones cuando existen (en `select` con `options: []` se acepta cualquiera), textos
  obligatorios con `trim().min(1)`, `href` http/https con host normalizado.

### `documentsService.readDocument(slug)`

- **Entrada:** slug (`string`); el service se construye con un `DocumentRepository`.
- **Salida:** `{ ok: true, document }` o `{ ok: false, error, message?, issues? }` con
  `error: "invalid_slug" | "not_found" | "invalid_json" | "invalid_document" | "read_error"`.
- **Errores:** `invalid_slug` si no cumple `/^[a-z0-9-]+$/` (se chequea antes de tocar el puerto),
  `not_found` si el adapter informa `ENOENT`/`EISDIR`/`ENOTDIR`, `read_error` con mensaje genérico
  (`No se pudo leer data/<slug>.json`) y `console.error("[documents] ...", detail)` en el server
  para cualquier otro fallo, `invalid_json` con mensaje genérico (`El archivo no es JSON válido`) y
  log `[documents]`, `invalid_document` con `issues` (`path` + `message`) y mensaje
  `El documento no cumple dossier.v1 (N errores)`.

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

- **Entrada:** sin argumentos; recorre `listDocuments()`.
- **Salida:** `CheckReport` con `total`, `valid`, `documents` (`{ file, title, items }` de cada
  válido) y `failures` (`{ file, error, message?, issues? }` con `file` como `<slug>.json`).
- **Errores:** no lanza por documentos inválidos: cada falla queda en `failures` y no corta el
  resto. Un directorio inexistente o vacío da `total: 0`, `valid: 0`, `failures: []`.

### Render de documento e índice

- **Entrada:** `DossierDocument` recibe `{ document: DocumentData, backHref?: string }`; `Card`
  recibe `{ item: DocumentItem }`; `DocumentError` recibe `{ slug, error, message?, issues? }`;
  `(dossier)/page.tsx` lista `listDocuments()`.
- **Salida:** JSX con header, `DossierBrowser` y footer opcional; el índice lista título, subtítulo,
  fichas y fecha por documento; el panel de error muestra mensaje e issues con link de vuelta.
- **Errores:** los componentes no fallan; el documento ya viene validado. Un slug inválido o
  inexistente da 404 real: `src/proxy.ts` (matcher `/d/:path*`) consulta `documentsService.has(slug)`
  antes de renderizar y reescribe a `/__no-encontrado`, la ruta reservada de
  `src/app/__no-encontrado/page.tsx` que llama a `notFound()`; si el archivo desaparece entre proxy y
  lectura, `d/[slug]/page.tsx` llama a `notFound()` y responde con el piso de 404 (status 200
  streameado porque `loading.tsx` ya abrió el shell). El resto de los errores delega en
  `DocumentError`.

### Filtrado y búsqueda

- **Entrada:** `facets`, `search` e `items` validados; el estado del islote arranca con el `default`
  de cada faceta (`Object.fromEntries`) y query vacía.
- **Salida:** lista de fichas visibles en AND entre facetas, `"all"` sin filtrar, búsqueda sin
  acentos en title/subtitle/summary/chips/fields/list/callouts/search; `facetOptions` deriva
  opciones únicas ordenadas cuando `options` está vacío.
- **Errores:** ninguno; un documento sin fichas muestra «Este documento no tiene fichas.» y un
  filtro sin coincidencias muestra «Ninguna ficha coincide con los filtros.».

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
  `createDocumentsService(new FileDocumentRepository(path.join(process.cwd(), "data")))` y
  re-exporta `createDocumentsService` para tests o para un adapter distinto. Cambiar de origen es
  cambiar el adapter y `composition.ts`, no el dominio.
- `page.tsx` y `d/[slug]/page.tsx` son Server Components que llaman al service y pasan props;
  `scripts/check.ts` usa `documentsService.checkData()` e imprime el reporte (exit 1 con fallas);
  `src/proxy.ts` consulta `documentsService.has(slug)` para el 404 previo al streaming.
- `createDocumentsService(repository)` devuelve `{ has, readDocument, listDocuments, checkData }`;
  los tests inyectan `new FileDocumentRepository(dir)` con un `mkdtemp` y no dependen del `data/`
  real salvo el caso del demo.
- El puerto (`ports/document-repository.ts`) expone `listSlugs()` (slugs de los `.json` regulares),
  `readRaw(slug)` con `RawReadResult` (`ok` con `raw`, `not_found` o `read_error` con `detail`) y
  `exists(slug): boolean` síncrono (archivo regular vía `lstat`, sin seguir symlinks). El adapter
  `src/infrastructure/fs/FileDocumentRepository.ts` (sobre `node:fs` / `node:fs/promises`) valida el
  slug con `isValidSlug` en `exists` y `readRaw`, y solo importa el puerto y `@/utilities/slug`.
- Helpers compartidos fuera del dominio: `src/utilities/slug.ts` (`SLUG_PATTERN`, `isValidSlug`) y
  `src/utilities/text.ts` (`normalizeText`), sin dependencias del dominio. La UI compartida
  (`ThemeSwitcher`) se importa desde el barrel `src/components/components.ts`.

## Archivos

| Archivo | Líneas | Qué hace | Expone | Depende de |
|---|---|---|---|---|
| `schemas.ts` | 260 | Valida `dossier.v1` con Zod y aplica reglas cruzadas | esquemas (`documentSchema`, `metaSchema`, `facetSchema`, `searchSchema`, `itemSchema`, …) | `zod` |
| `types.ts` | 113 | Tipos inferidos del contrato y contratos de props de componentes y service | `DocumentData`, `DocumentItem`, `Facet`, `Tone`, `ReadDocumentResult`, `ListedDocument`, `CheckReport`, `CardProps`, `FilterBarProps`, `DossierBrowserProps`, `DossierDocumentProps`, `DocumentErrorProps` | `zod`, `schemas` |
| `ports/document-repository.ts` | 10 | Puerto de acceso a los documentos | `DocumentRepository` (`listSlugs`, `readRaw`, `exists`), `RawReadResult` | — |
| `services/documents-service.ts` | 139 | Lee, valida, lista, chequea y consulta existencia con el puerto | `createDocumentsService` (`has`, `readDocument`, `listDocuments`, `checkData`) | `schemas`, `types`, `ports/document-repository`, `utilities/slug` |
| `services/document-filters.ts` | 50 | Filtra por facetas/búsqueda y deriva opciones | `filterItems`, `facetOptions` | `types`, `utilities/text` |
| `composition.ts` | 9 | Arma el service con el adapter fs sobre `data/` | `documentsService`, `createDocumentsService` | `infrastructure/fs/FileDocumentRepository`, `services/documents-service` |
| `components/Card.tsx` | 143 | Dibuja una ficha completa con badges, chips, campos, lista, avisos y links | `Card` | `types` |
| `components/FilterBar.tsx` | 109 | Barra de filtros y búsqueda con controles nativos (`use client`) | `FilterBar` | `types` |
| `components/DossierBrowser.tsx` | 58 | Islote con estado de filtros, `useMemo` y estados vacíos | `DossierBrowser` | `types`, `services/document-filters`, `components/Card`, `components/FilterBar` |
| `components/DossierDocument.tsx` | 57 | Encabezado (con `backHref` opcional), browser y pie del documento | `DossierDocument` | `types`, `components/DossierBrowser` |
| `components/DocumentError.tsx` | 44 | Panel de documento inválido con issues y link de vuelta | `DocumentError` | `types` |
| `page.tsx` | 68 | Ruta `/`: lista los documentos de `data/` | `HomePage` (default) | `next/link`, `composition` |
| `d/[slug]/page.tsx` | 34 | Ruta `/d/[slug]`: chequeo `has`, lee en cada request, 404 o documento/error | `DocumentPage` (default) | `next/navigation`, `composition`, `components/*` |
| `d/[slug]/loading.tsx` | 5 | Estado de carga de `/d/[slug]` con `DocumentSkeleton` | `Loading` (default) | `components/skeletons/skeletonindex` |
| `__tests__/schema.test.ts` | 102 | Casos válidos e inválidos del schema | tests | `schemas`, `examples/` |
| `__tests__/schema.edge.test.ts` | 568 | Límites, fechas, ids, facetas, claves reservadas, enlaces y tipos | tests | `schemas` |
| `__tests__/search.test.ts` | 121 | Filtrado AND/all/acentos, búsqueda y opciones derivadas | tests | `types`, `services/document-filters`, `utilities/text` |
| `__tests__/search.edge.test.ts` | 181 | Normalización Unicode, query hostil, facetas hostiles y `facetOptions` | tests | `types`, `services/document-filters`, `utilities/text` |
| `__tests__/documents.test.ts` | 109 | Casos base de lectura y listado con el adapter fs | tests | `services/documents-service`, `infrastructure/fs/FileDocumentRepository` |
| `__tests__/documents.edge.test.ts` | 247 | Slugs hostiles, JSON hostil y listado con nombres inválidos | tests | `services/documents-service`, `infrastructure/fs/FileDocumentRepository` |
| `__tests__/check.test.ts` | 212 | Válido, JSON roto, documento inválido con issues, slug inválido, directorio vacío y fallas parciales | tests | `services/documents-service`, `infrastructure/fs/FileDocumentRepository` |
| `README.md` | 230 | Este documento | — | — |
| `tests.md` | 182 | Qué prueba cada test y qué no está cubierto | — | — |
| `bugs.md` | 182 | Hallazgos y fixes resueltos (H1–H3, M1–M3, B1–B8) | — | — |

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
  flujo; al quedar todo en `src/app/(dossier)/`, un solo `README.md`, `tests.md` y `bugs.md` evitan
  documentación cruzada desactualizada.
- **Alternativa descartada:** mantener docs separados por carpeta interna.
- **Costo:** tablas más largas en `tests.md` y `bugs.md`.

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
