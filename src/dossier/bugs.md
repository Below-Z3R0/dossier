# Bugs y refactors — dossier

## Hallazgos abiertos

Ninguno. Los H1–H3, M1–M3 y B1–B8 del review de `f7e6170` quedaron resueltos.

---

## Resueltos

### H1 — `listDocuments` oculta los `.json` con slug inválido

- **Causa:** `listDocuments` filtraba con `SLUG_PATTERN`, descartando archivos reales como
  `data/ronda_6.json` sin ninguna señal en `/`.
- **Comportamiento anterior:** el archivo no aparecía en el índice y `/d/ronda_6` daba 404.
- **Comportamiento nuevo:** `listDocuments` devuelve una entrada por cada `.json` válido como
  archivo; si el nombre no cumple `/^[a-z0-9-]+$/`, la entrada es
  `{ slug, ok: false, error: "invalid_slug", message: "El nombre no cumple /^[a-z0-9-]+$/ (usar minúsculas, números y guiones)" }`.
  `readDocument` sigue rechazando slugs inválidos.
- **Fix:** `src/lib/documents.ts` (`listDocuments` sin el filtro de patrón, rama `invalid_slug`).
- **Test que lo cubre:** `documents.edge.test.ts` · `listDocuments` incluye slugs inválidos.

### H2 — `schema.ts` rechazaba un `default` válido con opciones derivadas

- **Causa:** el chequeo de `default` contra `optionValues` corría también cuando
  `facet.options` era `[]` (select derivado).
- **Comportamiento anterior:** `{kind:"select", options:[], default:"alto"}` fallaba con «Default
  inexistente».
- **Comportamiento nuevo:** el chequeo corre solo si `facet.options.length > 0`; con `options: []`
  se acepta cualquier `default`.
- **Fix:** `src/dossier/schema.ts` (`superRefine` de `documentSchema`).
- **Test que lo cubre:** `schema.edge.test.ts` · acepta default derivado cuando select tiene
  options vacías.

### H3 — `"all"` como opción o valor de faceta chocaba con el centinela

- **Causa:** `"all"` está reservado por `filterItems` como «sin filtrar», pero el schema aceptaba
  `option.value = "all"` y `item.facets[id] = "all"`.
- **Comportamiento anterior:** seleccionar la opción «all» devolvía todos los items y los datos con
  ese valor quedaban inalcanzables.
- **Comportamiento nuevo:** `facetOptionSchema` rechaza `value === "all"` y `superRefine` rechaza
  `item.facets[id] === "all"`. `search.ts` no cambia: sigue tratando `"all"` como centinela.
- **Fix:** `src/dossier/schema.ts`.
- **Test que lo cubre:** `schema.edge.test.ts` · rechaza option con value `all` y valor de faceta
  `all`; `search.edge.test.ts` · valor real `all` queda como documentación del centinela.

### M1 — Claves `__proto__`/`constructor`/`prototype` en facetas

- **Causa:** `z.record` descartaba la clave `__proto__` antes de `superRefine`, y `facet.id` no
  tenía lista negra; el estado de filtros se inicializaba con asignación sobre `{}`.
- **Comportamiento anterior:** un item con `{"__proto__":"D"}` validaba sin issue; una faceta
  `id: "__proto__"` pasaba el schema y rompía `aria-pressed`/`select`.
- **Comportamiento nuevo:** `facetIdSchema` y el `itemFacetsSchema` (custom + pipe a `z.record`)
  rechazan `__proto__`, `constructor` y `prototype`; `browser.tsx` inicializa con
  `Object.fromEntries` y `filters.tsx` usa `Object.hasOwn(selected, facet.id)`.
- **Fix:** `src/dossier/schema.ts`, `src/dossier/browser.tsx`, `src/dossier/filters.tsx`.
- **Test que lo cubre:** `schema.edge.test.ts` · `__proto__` no declarada + ids y claves reservadas.

### M2 — README desactualizado sobre validación e islote cliente

- **Causa:** la doc decía que el módulo no valida el JSON y que `browser.tsx` era el único archivo
  con `"use client"`.
- **Comportamiento anterior:** `README.md` y `src/dossier/README.md` contradecían a `schema.ts` y
  `filters.tsx`.
- **Comportamiento nuevo:** la doc aclara que `schema.ts` valida todo el documento (invocado desde
  `readDocument`), que `browser.tsx` es el único islote con estado y `filters.tsx` solo declara
  `"use client"` para los controles; se actualizaron tabla de archivos (`wc -l`), símbolos, temas,
  errores (`read_error`) y la ausencia de `useTheme`; `tests.md` y este archivo reflejan el estado
  final.
- **Fix:** `README.md`, `src/dossier/README.md`, `src/dossier/tests.md`, `src/dossier/bugs.md`.
- **Test que lo cubre:** revisión de doc contra código (documentación, sin test automatizado).

### M3 — Un directorio `data/<slug>.json` rompía `/d/<slug>`

- **Causa:** `readDocument` solo capturaba `ENOENT`; `EISDIR`/`ENOTDIR` y otros errores de
  `readFile` se re-lanzaban.
- **Comportamiento anterior:** `readDocument("profundo")` con el directorio `profundo.json/`
  rechazaba la promesa y la página caía en `error.tsx`.
- **Comportamiento nuevo:** `ENOENT`, `EISDIR` y `ENOTDIR` devuelven `{ ok: false, error:
  "not_found" }`; cualquier otro error devuelve `{ ok: false, error: "read_error", message }` y
  `page.tsx` lo muestra en el panel de error sin 500.
- **Fix:** `src/lib/documents.ts` (unión de errores y `catch` de `readFile`).
- **Test que lo cubre:** `documents.edge.test.ts` · directorio con nombre `.json` da `not_found`.

### B1 — Fechas imposibles aceptadas

- **Causa:** `isoDateSchema` solo validaba el regex `^\d{4}-\d{2}-\d{2}$`.
- **Comportamiento anterior:** `2026-13-40`, `2026-02-30`, `2026-00-00` y `2026-12-32` validaban.
- **Comportamiento nuevo:** además del regex, round-trip UTC
  (`new Date(value + "T00:00:00Z").toISOString().slice(0, 10) === value`).
- **Fix:** `src/dossier/schema.ts` (`isoDateSchema`).
- **Test que lo cubre:** `schema.edge.test.ts` · rechaza fechas imposibles.

### B2 — `options: []` en segmented y `all_label` en select

- **Causa:** el schema no ataba `options` vacías ni `all_label` al `kind` de la faceta.
- **Comportamiento anterior:** ambos casos validaban contra el spec §3.
- **Comportamiento nuevo:** `facetSchema.superRefine` rechaza `segmented` con `options: []` y
  `select` con `all_label`.
- **Fix:** `src/dossier/schema.ts` (`facetSchema`).
- **Test que lo cubre:** `schema.edge.test.ts` · rechaza `options: []` en segmented y rechaza
  `all_label` en select.

### B3 — `min(1)` sin trim en textos obligatorios

- **Causa:** `z.string().min(1)` contaba espacios como contenido.
- **Comportamiento anterior:** `meta.title: " "` e `item.title: " "` validaban y renderizaban vacío.
- **Comportamiento nuevo:** los textos obligatorios usan `.trim().min(1)` (títulos, labels, ids,
  `default`, `all_label`, texts de badges/callouts, label de link).
- **Fix:** `src/dossier/schema.ts`.
- **Test que lo cubre:** `schema.edge.test.ts` · rechaza title solo con espacios.

### B4 — `item.id` con espacios o `#`

- **Causa:** `item.id` y `facet.id` solo exigían `min(1)`.
- **Comportamiento anterior:** `id: "a b#c"` validaba y generaba un ancla `#item-a b#c` rota.
- **Comportamiento nuevo:** ambos ids exigen `/^[A-Za-z0-9_-]+$/` (el demo usa `E-01`…`E-08` y
  sigue validando).
- **Fix:** `src/dossier/schema.ts` (`ID_PATTERN` en `facetIdSchema` e `itemSchema.id`).
- **Test que lo cubre:** `schema.edge.test.ts` · rechaza ids con espacios o # + acepta `E-01`.

### B5 — `href` con `http:alert(1)` y espacios

- **Causa:** `new URL` acepta `http:alert(1)` como `http://alert(1)/` y no se hacía trim.
- **Comportamiento anterior:** pasaba sin host válido y con espacios alrededor.
- **Comportamiento nuevo:** `hrefSchema` hace `.trim()`, exige `^https?://` y `hostname !== ""`, y
  normaliza con `new URL(value).toString()`.
- **Fix:** `src/dossier/schema.ts` (`hrefSchema`).
- **Test que lo cubre:** `schema.edge.test.ts` · rechaza `http:alert(1)` sin host y acepta
  mayúsculas/espacios normalizados.

### B6 — Estado vacío indistinguía documento sin fichas de filtro sin resultados

- **Causa:** `browser.tsx` mostraba siempre «Ninguna ficha coincide con los filtros.».
- **Comportamiento anterior:** un documento con `items: []` mostraba ese mensaje.
- **Comportamiento nuevo:** si `items.length === 0` muestra «Este documento no tiene fichas.»; si
  hay items y el filtro no da nada, el mensaje anterior.
- **Fix:** `src/dossier/browser.tsx`.
- **Test que lo cubre:** verificado por typecheck/lint/build y runtime de `/d/dossier-demo`.

### B7 — ThemeProvider pisaba props y `useTheme` era código muerto

- **Causa:** `themeProvider.tsx` repetía valores fijos después de `{...props}` y `forcedTheme`;
  `useTheme.tsx` no se importaba en ningún archivo.
- **Comportamiento anterior:** los props de `layout.tsx` se ignoraban y `useTheme`/`ThemeData`
  quedaban sin uso con etiquetas mal tipadas.
- **Comportamiento nuevo:** `ThemeProvider` respeta `enableSystem`, `defaultTheme` y `themes` con
  defaults (`true`, `"system"`, las 4 paletas) y sin `forcedTheme`; se eliminó
  `src/components/hooks/useTheme.tsx` y el README raíz ya no lo menciona.
- **Fix:** `src/components/hooks/themeProvider.tsx`, borrado de `useTheme.tsx`, `README.md`.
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
  sin imports de Next en `src/dossier/` (solo `"use client"` en `browser.tsx` y `filters.tsx`).
- `data/dossier-demo.json` sigue validando (8 fichas `E-01`…`E-08`, facetas `plan`, `platform`
  y `fit`).
- Sin push ni merge; worktree en la rama `mod/fase-1`.
