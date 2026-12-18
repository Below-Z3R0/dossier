# Bugs y refactors — (dossier)

## Hallazgos abiertos

Estado tras la ronda de fixes del review de integridad en contexto cero sobre el refactor de
arquitectura. Los H-A1, H-M1, H-M3 y H-B1..H-B7 quedaron resueltos (ver `## Resueltos`). Queda
**H-M2** como MEDIO conocido, aceptado y documentado.

Conteo: **CRÍTICO 0 · ALTO 0 · MEDIO 1 (aceptado) · BAJO 0**.

### H-M2 — Carrera entre proxy y página: soft-404 con status 200 (MEDIO aceptado)

- **Dónde:** `src/app/(dossier)/d/[slug]/page.tsx` (`has()` + `notFound()`), `src/proxy.ts` y
  `d/[slug]/loading.tsx`.
- **Qué pasa:** si `data/<slug>.json` existe cuando corre el proxy pero se borra antes de que la
  página lea, `notFound()` se ejecuta con el stream de `loading.tsx` ya abierto: la UI muestra el
  **404 con HTTP 200** (soft-404).
- **Por qué se acepta:** la ventana dura milisegundos entre dos chequeos locales del mismo archivo;
  evitarla exigiría quitar `loading.tsx` (contra el estándar de skeletons) o `dynamicParams = false`
  (exigiría rebuild por cada documento). La limitación queda documentada en `README.md` raíz
  (bullet de carga y movimiento) y en `src/app/(dossier)/README.md` (errores de render y decisión
  «404 real con `loading.tsx` vía `proxy.ts`»).
- **Estado:** abierto MEDIO aceptado; el flujo no se anuncia como 404 real sin ese matiz.

---

## Resueltos de la ronda de fixes

### H-A1 — `decodeURIComponent` sin guardia: URI malformado daba 500 (ALTO)

- **Causa:** `decodeURIComponent(match[1])` sin `try/catch` lanzaba `URIError` con un `%` malformado
  y el proxy no lo capturaba.
- **Comportamiento anterior:** `GET /d/%E0%A4%A` caía en 500 `Internal Server Error`.
- **Comportamiento nuevo:** el decode va en `try/catch` y, si falla, el proxy reescribe a
  `/__no-encontrado` (un slug que no decodifica es inválido); el runtime responde 404.
- **Fix:** `src/proxy.ts` (`notFoundRewrite` reutilizado en la guardia).
- **Test que lo cubre:** `__tests__/proxy.edge.test.ts` · «URI malformado en /d/%E0%A4%A no lanza»
  (verde); runtime `/d/%E0%A4%A` → 404.

### H-M1 — Symlink `.json`: alcanzable por URL pero invisible en `/`, `check` y `exists` (MEDIO)

- **Causa:** `listSlugs()` usaba `Dirent.isFile()` (excluye symlinks) mientras `exists()` usaba
  `statSync().isFile()` (sigue el symlink): `data/enlace.json -> dossier-demo.json` no aparecía en
  `/` ni en `check`, pero `/d/enlace` respondía 200.
- **Comportamiento anterior:** índice y validación lo omitían; la página lo servía.
- **Comportamiento nuevo:** política única de **rechazar symlinks**: `exists()` usa
  `lstatSync(filePath).isFile()` y `readRaw()` verifica con `lstat` que sea archivo regular antes de
  `readFile` (si no, `not_found`); `listSlugs()` sigue con `Dirent.isFile()` (ya los excluye).
- **Fix:** `src/infrastructure/fs/FileDocumentRepository.ts` (`isRegularFile` con `lstatSync`).
- **Test que lo cubre:** `__tests__/documents.edge.test.ts` · describe «symlinks rechazados por
  politica unica» (`listSlugs` no lo lista, `exists("enlace")` false, `readRaw("enlace")`
  `not_found`; se omite con aviso si el SO no permite `symlinkSync`); runtime con
  `data/enlace.json` real: `/` no lo lista y `/d/enlace` → 404.

### H-M3 — El puerto `exists()`/`readRaw()` confiaba en el slug (MEDIO)

- **Causa:** el adapter hacía `path.join(this.dataDir, `${slug}.json`)` sin validar el slug: el
  contrato no lo documentaba y `exists("../fuera")` devolvía true si existía un `.json` fuera del
  `dataDir`; `exists("")` buscaba `data/.json`. La UI estaba a salvo solo por `isValidSlug` en el
  service.
- **Comportamiento anterior:** defensa en profundidad ausente en el adapter.
- **Comportamiento nuevo:** `exists()` y `readRaw()` validan el slug con `isValidSlug` de
  `@/utilities/slug` y devuelven `false` / `{ ok: false, error: "not_found" }` si no es válido
  (misma regla, importada de `src/utilities/slug.ts`, sin duplicarla).
- **Fix:** `src/infrastructure/fs/FileDocumentRepository.ts`.
- **Test que lo cubre:** `__tests__/documents.edge.test.ts` · `exists("")` y `exists("../fuera")`
  false, `readRaw("../fuera")` `not_found`, `exists` solo acepta slugs válidos con archivo real;
  `__tests__/exists.test.ts` · slugs hostiles y traversal en el puerto.

### H-B1 — Rewrite a `/__no-encontrado`, una ruta que no existía (BAJO)

- **Causa:** el 404 dependía de que Next respondiera 404 para un path mágico sin dueño.
- **Comportamiento anterior:** si alguien creaba `src/app/__no-encontrado/page.tsx` como componente
  vacío, todo `/d/<slug>` inexistente pasaba a 200.
- **Comportamiento nuevo:** existe `src/app/__no-encontrado/page.tsx`, que llama a `notFound()`; el
  path del rewrite queda reservado, el 404 es explícito y está nombrado en
  `src/app/(dossier)/README.md` y en el árbol del README raíz.
- **Fix:** `src/app/__no-encontrado/page.tsx` + documentación.
- **Test que lo cubre:** `__tests__/proxy.edge.test.ts` · rewrite a `/__no-encontrado`; runtime
  `/d/no-existe` → 404 con la ruta reservada.

### H-B2 — README raíz ubicaba `proxy.ts` dentro de `src/app/` (BAJO)

- **Causa:** el árbol listaba `proxy.ts` en el bloque de `src/app/`.
- **Comportamiento anterior:** el mapa apuntaba a una ruta inexistente (`src/app/proxy.ts`).
- **Comportamiento nuevo:** `proxy.ts` aparece al nivel de `src/`, junto a `utilities/` e
  `infrastructure/`; `src/app/` solo lista lo que vive ahí.
- **Fix:** `README.md` (árbol de Arquitectura).
- **Test que lo cubre:** revisión de doc contra `src/proxy.ts` real.

### H-B3 — README raíz listaba `not_found` como error posible de `bun run check` (BAJO)

- **Causa:** el README incluía `not_found` en la lista de errores del CLI.
- **Comportamiento anterior:** documentaba un caso que el CLI no produce (`checkData` parte de
  `listDocuments` → `listSlugs`, solo archivos presentes).
- **Comportamiento nuevo:** la lista queda en `invalid_slug`, `invalid_json`, `invalid_document` y
  `read_error`, con la aclaración de que `not_found` solo podría darse por una carrera entre
  `readdir` y `readFile`.
- **Fix:** `README.md` (sección de validación).
- **Test que lo cubre:** `__tests__/check.test.ts` (no hay caso `not_found`) y revisión de doc.

### H-B4 — README del dominio omitía `exists` en el contrato del puerto (BAJO)

- **Causa:** la prosa decía que el puerto expone solo `listSlugs()` y `readRaw(slug)`.
- **Comportamiento anterior:** contradecía a `ports/document-repository.ts` y a la tabla de archivos.
- **Comportamiento nuevo:** la prosa describe `listSlugs()`, `readRaw(slug)` con `RawReadResult` y
  `exists(slug): boolean` síncrono (archivo regular vía `lstat`, sin seguir symlinks), y que el
  adapter valida el slug con `isValidSlug` en `exists`/`readRaw`.
- **Fix:** `src/app/(dossier)/README.md` (sección Cómo lo consume otro módulo).
- **Test que lo cubre:** revisión de doc contra `ports/document-repository.ts`.

### H-B5 — Referencias residuales a los módulos anteriores en el README del dominio (BAJO)

- **Causa:** tres líneas de «alternativa descartada» nombraban los módulos previos al refactor como
  si fueran rutas vigentes.
- **Comportamiento anterior:** la doc mostraba paths inexistentes.
- **Comportamiento nuevo:** se reescribieron como «el service anterior al refactor (eliminado)» y
  «los dos módulos anteriores (eliminados en el refactor)», sin dejar rutas falsas vigentes.
- **Fix:** `src/app/(dossier)/README.md` (tres líneas de Decisiones).
- **Test que lo cubre:** `grep` de las rutas de los módulos anteriores en `README.md`, `docs/` y `src/` sin resultados.

### H-B6 — Tabla `## Archivos` del dominio con filas de tests y docs (BAJO)

- **Causa:** la tabla listaba `__tests__/*.test.ts`, `README.md`, `tests.md` y `bugs.md`.
- **Comportamiento anterior:** incumplía la regla de tabla solo con archivos de producción y
  envejecía con cada test nuevo.
- **Comportamiento nuevo:** `## Archivos` lista solo los 14 archivos de producción del dominio con
  `wc -l` real, y los tests viven en `tests.md` (9 archivos). `src/components/README.md` también
  queda solo con producción (sin fila de `README.md`), con `wc -l` verificados.
- **Fix:** `src/app/(dossier)/README.md`, `src/components/README.md`.
- **Test que lo cubre:** recuento automático de filas contra `wc -l` (0 mismatch).

### H-B7 — `useTheme` devolvía `"rosepine-dark"` antes de montar (BAJO)

- **Causa:** el fallback del hook era `"rosepine-dark"` cuando `mounted` era false.
- **Comportamiento anterior:** el contrato afirmaba una paleta aunque el tema real fuera `system`
  (claro/oscuro); `ThemeSwitcher` se salvaba por usar `mounted`.
- **Comportamiento nuevo:** `useTheme()` devuelve `theme: Theme | null`, con `null` hasta que
  `mounted` es true (no afirma paleta); `ThemeSwitcher` sigue usando `mounted` para el estado
  activo y no cambia su render.
- **Fix:** `src/components/hooks/useTheme.tsx` y `src/components/README.md` (contrato del hook).
- **Test que lo cubre:** typecheck/lint/build y runtime del selector («Cambiar paleta» en `/`).

---

## Resueltos del refactor base


### H1 — `listDocuments` oculta los `.json` con slug inválido

- **Causa:** `listDocuments` filtraba con `SLUG_PATTERN`, descartando archivos reales como
  `data/ronda_6.json` sin ninguna señal en `/`.
- **Comportamiento anterior:** el archivo no aparecía en el índice y `/d/ronda_6` daba 404.
- **Comportamiento nuevo:** `listDocuments` devuelve una entrada por cada `.json` que es archivo;
  si el nombre no cumple `/^[a-z0-9-]+$/`, la entrada es
  `{ slug, ok: false, error: "invalid_slug", message: "El nombre no cumple /^[a-z0-9-]+$/ (usar minúsculas, números y guiones)" }`.
  `readDocument` sigue rechazando slugs inválidos.
- **Fix:** `src/app/(dossier)/services/documents-service.ts` (`listDocuments` sin filtro de patrón,
  rama `invalid_slug`).
- **Test que lo cubre:** `__tests__/documents.edge.test.ts` · `listDocuments` incluye slugs inválidos.

### H2 — `schemas.ts` rechazaba un `default` válido con opciones derivadas

- **Causa:** el chequeo de `default` contra `optionValues` corría también cuando `facet.options` era
  `[]` (select derivado).
- **Comportamiento anterior:** `{kind:"select", options:[], default:"alto"}` fallaba con «Default
  inexistente».
- **Comportamiento nuevo:** el chequeo corre solo si `facet.options.length > 0`; con `options: []`
  se acepta cualquier `default`.
- **Fix:** `src/app/(dossier)/schemas.ts` (`superRefine` de `documentSchema`).
- **Test que lo cubre:** `__tests__/schema.edge.test.ts` · acepta default derivado cuando select
  tiene options vacías.

### H3 — `"all"` como opción o valor de faceta chocaba con el centinela

- **Causa:** `"all"` está reservado por `filterItems` como «sin filtrar», pero el schema aceptaba
  `option.value = "all"` e `item.facets[id] = "all"`.
- **Comportamiento anterior:** seleccionar la opción «all» devolvía todos los items y los datos con
  ese valor quedaban inalcanzables.
- **Comportamiento nuevo:** `facetOptionSchema` rechaza `value === "all"` y `superRefine` rechaza
  `item.facets[id] === "all"`; `document-filters.ts` no cambia y sigue tratando `"all"` como centinela.
- **Fix:** `src/app/(dossier)/schemas.ts`.
- **Test que lo cubre:** `__tests__/schema.edge.test.ts` · rechaza option con value `all` y valor de
  faceta `all`; `__tests__/search.edge.test.ts` · valor real `all` queda como documentación del
  centinela.

### M1 — Claves `__proto__`/`constructor`/`prototype` en facetas

- **Causa:** `z.record` descartaba la clave `__proto__` antes de `superRefine`, y `facet.id` no
  tenía lista negra; el estado de filtros se inicializaba con asignación sobre `{}`.
- **Comportamiento anterior:** un item con `{"__proto__":"D"}` validaba sin issue; una faceta
  `id: "__proto__"` pasaba el schema y rompía `aria-pressed`/`select`.
- **Comportamiento nuevo:** `facetIdSchema` y el `itemFacetsSchema` (custom + pipe a `z.record`)
  rechazan `__proto__`, `constructor` y `prototype`; `DossierBrowser.tsx` inicializa con
  `Object.fromEntries` y `FilterBar.tsx` usa `Object.hasOwn(selected, facet.id)`.
- **Fix:** `src/app/(dossier)/schemas.ts`, `components/DossierBrowser.tsx`,
  `components/FilterBar.tsx`.
- **Test que lo cubre:** `__tests__/schema.edge.test.ts` · `__proto__` no declarada + ids y claves
  reservadas.

### M2 — README desactualizado sobre validación e islote cliente

- **Causa:** la doc decía que el módulo no valida el JSON y que `browser.tsx` era el único archivo
  con `"use client"`.
- **Comportamiento anterior:** `README.md` y el README de módulo contradecían al schema y a los
  filtros.
- **Comportamiento nuevo:** la doc aclara que `schemas.ts` valida todo el documento (invocado desde
  `documents-service.ts`), que `DossierBrowser.tsx` es el único islote con estado y `FilterBar.tsx`
  solo declara `"use client"` para los controles; se actualizaron tabla de archivos (`wc -l`),
  símbolos, temas, errores (`read_error`) y la ausencia de imports de Next en los componentes.
- **Fix:** `src/app/(dossier)/README.md`, `tests.md`, `bugs.md`, `README.md` raíz.
- **Test que lo cubre:** revisión de doc contra código (documentación, sin test automatizado).

### M3 — Un directorio `data/<slug>.json` rompía `/d/<slug>`

- **Causa:** `readDocument` solo capturaba `ENOENT`; `EISDIR`/`ENOTDIR` y otros errores de `readFile`
  se re-lanzaban.
- **Comportamiento anterior:** `readDocument("profundo")` con el directorio `profundo.json/`
  rechazaba la promesa y la página caía en `error.tsx`.
- **Comportamiento nuevo:** el adapter `FileDocumentRepository` devuelve
  `{ ok: false, error: "not_found" }` para `ENOENT`, `EISDIR` y `ENOTDIR`, y
  `{ ok: false, error: "read_error", detail }` para cualquier otro fallo; el service traduce
  `not_found` a su mensaje, loguea `[documents] ... detail` en el server y devuelve `read_error` con
  mensaje genérico que el panel de error muestra sin 500.
- **Fix:** `src/infrastructure/fs/FileDocumentRepository.ts`,
  `src/app/(dossier)/services/documents-service.ts`.
- **Test que lo cubre:** `__tests__/documents.edge.test.ts` · directorio con nombre `.json` da
  `not_found`.

### B1 — Fechas imposibles aceptadas

- **Causa:** `isoDateSchema` solo validaba el regex `^\d{4}-\d{2}-\d{2}$`.
- **Comportamiento anterior:** `2026-13-40`, `2026-02-30`, `2026-00-00` y `2026-12-32` validaban.
- **Comportamiento nuevo:** además del regex, round-trip UTC
  (`new Date(value + "T00:00:00Z").toISOString().slice(0, 10) === value`).
- **Fix:** `src/app/(dossier)/schemas.ts` (`isoDateSchema`).
- **Test que lo cubre:** `__tests__/schema.edge.test.ts` · rechaza fechas imposibles.

### B2 — `options: []` en segmented y `all_label` en select

- **Causa:** el schema no ataba `options` vacías ni `all_label` al `kind` de la faceta.
- **Comportamiento anterior:** ambos casos validaban contra el spec §3.
- **Comportamiento nuevo:** `facetSchema.superRefine` rechaza `segmented` con `options: []` y `select`
  con `all_label`.
- **Fix:** `src/app/(dossier)/schemas.ts` (`facetSchema`).
- **Test que lo cubre:** `__tests__/schema.edge.test.ts` · rechaza `options: []` en segmented y
  rechaza `all_label` en select.

### B3 — `min(1)` sin trim en textos obligatorios

- **Causa:** `z.string().min(1)` contaba espacios como contenido.
- **Comportamiento anterior:** `meta.title: " "` e `item.title: " "` validaban y renderizaban vacío.
- **Comportamiento nuevo:** los textos obligatorios usan `.trim().min(1)` (títulos, labels, ids,
  `default`, `all_label`, texts de badges/callouts, label de link).
- **Fix:** `src/app/(dossier)/schemas.ts`.
- **Test que lo cubre:** `__tests__/schema.edge.test.ts` · rechaza title solo con espacios.

### B4 — `item.id` con espacios o `#`

- **Causa:** `item.id` y `facet.id` solo exigían `min(1)`.
- **Comportamiento anterior:** `id: "a b#c"` validaba y generaba un ancla `#item-a b#c` rota.
- **Comportamiento nuevo:** ambos ids exigen `/^[A-Za-z0-9_-]+$/` (el demo usa `E-01`…`E-08` y sigue
  validando).
- **Fix:** `src/app/(dossier)/schemas.ts` (`ID_PATTERN` en `facetIdSchema` e `itemSchema.id`).
- **Test que lo cubre:** `__tests__/schema.edge.test.ts` · rechaza ids con espacios o # + acepta
  `E-01`.

### B5 — `href` con `http:alert(1)` y espacios

- **Causa:** `new URL` acepta `http:alert(1)` como `http://alert(1)/` y no se hacía trim.
- **Comportamiento anterior:** pasaba sin host válido y con espacios alrededor.
- **Comportamiento nuevo:** `hrefSchema` hace `.trim()`, exige `^https?://` y `hostname !== ""`, y
  normaliza con `new URL(value).toString()`.
- **Fix:** `src/app/(dossier)/schemas.ts` (`hrefSchema`).
- **Test que lo cubre:** `__tests__/schema.edge.test.ts` · rechaza `http:alert(1)` sin host y acepta
  mayúsculas/espacios normalizados.

### B6 — Estado vacío indistinguía documento sin fichas de filtro sin resultados

- **Causa:** `browser.tsx` mostraba siempre «Ninguna ficha coincide con los filtros.».
- **Comportamiento anterior:** un documento con `items: []` mostraba ese mensaje.
- **Comportamiento nuevo:** si `items.length === 0` muestra «Este documento no tiene fichas.»; si hay
  items y el filtro no da nada, el mensaje anterior.
- **Fix:** `components/DossierBrowser.tsx`.
- **Test que lo cubre:** verificado por typecheck/lint/build y runtime de `/d/dossier-demo`.

### B7 — ThemeProvider pisaba props y `useTheme` era código muerto

- **Causa:** `themeProvider.tsx` repetía valores fijos después de `{...props}` y `forcedTheme`;
  `useTheme.tsx` no se importaba en ningún archivo.
- **Comportamiento anterior:** los props de `layout.tsx` se ignoraban y `useTheme`/`ThemeData`
  quedaban sin uso con etiquetas mal tipadas.
- **Comportamiento nuevo:** `ThemeProvider` respeta `enableSystem`, `defaultTheme` y `themes` con
  defaults (`true`, `"system"`, las 4 paletas) y sin `forcedTheme`; `useTheme.tsx` se restauró
  curado (`THEMES` en español) y `ThemeSwitcher.tsx` lo consume.
- **Fix:** `src/components/hooks/themeProvider.tsx`, `src/components/hooks/useTheme.tsx`.
- **Test que lo cubre:** typecheck/lint/build.

### B8 — Comentarios de prosa en `globals.css`

- **Causa:** el template traía bloques `/* … */` largos explicando convenciones.
- **Comportamiento anterior:** comentarios de 10+ líneas por paleta.
- **Comportamiento nuevo:** un encabezado corto por sección/paleta (`/* Dark */`,
  `/* Rosepine light */`, etc.) y sin comentarios inline; valores CSS intactos.
- **Fix:** `src/app/globals.css`.
- **Test que lo cubre:** `bun run lint` y diffs de solo comentarios.

---

## Nota de verificación

- Sin `dangerouslySetInnerHTML` ni `innerHTML`; sin `any`; sin `transition: all` ni `text-white`;
  sin imports de Next en `src/app/(dossier)/components/` (solo `"use client"` en `FilterBar.tsx` y
  `DossierBrowser.tsx`).
- `data/dossier-demo.json` sigue validando (8 fichas `E-01`…`E-08`, facetas `plan`, `platform` y
  `fit`).
- `read_error` e `invalid_json` devuelven mensaje genérico al usuario; el detalle crudo va a
  `console.error("[documents] ...", detail)` en el server. Los `issues` de Zod siguen visibles.
- Adapter: `lstatSync().isFile()` en `exists` y pre-check en `readRaw` (symlinks rechazados);
  `isValidSlug` en `exists`/`readRaw`; `listSlugs` con `Dirent.isFile()`.
- Proxy: `decodeURIComponent` en `try/catch` con rewrite a `/__no-encontrado`; la ruta existe en
  `src/app/__no-encontrado/page.tsx` y llama a `notFound()`.
- Suite: 9 archivos, 115 tests, 0 fail; `bun run typecheck`, `bun run lint`, `bun run build` y
  `bun run check` en 0. Sin push ni merge.
