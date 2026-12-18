# Tests — dossier

## Cómo correrlos

```bash
bun test
```

## Casos base

| Test | Qué prueba | Entrada | Salida esperada |
|---|---|---|---|
| `schema.test.ts` · acepta el documento demo completo | Esquema completo sobre el ejemplo real | `examples/dossier-demo.json` | `success: true`, 8 items, 3 facetas |
| `schema.test.ts` · acepta el ejemplo mínimo | Campos obligatorios sueltos | documento de 2 items | `success: true` |
| `schema.test.ts` · rechaza schema desconocido | Literal de versión | `schema: "dossier.v2"` | `success: false` |
| `schema.test.ts` · rechaza id de ficha duplicado | Unicidad de `items[].id` | dos items con id `a` | `success: false` |
| `schema.test.ts` · rechaza faceta no declarada | Referencia cruzada | item con `facets.plan` sin facetas | `success: false` |
| `schema.test.ts` · rechaza link que no es http ni https | Protocolo del enlace | `javascript:alert(1)` | `success: false` |
| `schema.test.ts` · rechaza tono inválido | Enum de tonos | `tone: "purple"` | `success: false` |
| `schema.test.ts` · rechaza default de faceta inexistente | `default` vs opciones | `default: "X"` | `success: false` |
| `schema.test.ts` · rechaza valor de item fuera de opciones | Valores válidos por faceta | `plan: "Z"` con opciones `D` | `success: false` |
| `search.test.ts` · `normalizeText` | Sin acentos ni mayúsculas | `"Pasantía TÉCNICA"` | `"pasantia tecnica"` |
| `search.test.ts` · filtros | Igualdad por faceta, AND, `all`, item sin clave | items de prueba | subconjuntos esperados |
| `search.test.ts` · búsqueda | Sin acentos en title/fields/chips/list/callouts/search | términos varios | ids esperados |
| `search.test.ts` · `facetOptions` | Opciones derivadas ordenadas y declaradas | faceta con `options: []` | opciones derivadas |
| `documents.test.ts` · lee el demo | `readDocument` sobre `data/` | slug `dossier-demo` | `ok: true`, 8 items |
| `documents.test.ts` · slug inválido | Regex `/^[a-z0-9-]+$/` y path traversal | `../secreto`, `a/b`, mayúsculas | `invalid_slug` |
| `documents.test.ts` · inexistente | Archivo ausente | slug `no-existe` | `not_found` |
| `documents.test.ts` · JSON roto | Parseo fallido | `{ no es json` | `invalid_json` |
| `documents.test.ts` · documento inválido | Zod fallido con issues | meta sin `lang` | `invalid_document` con issues |
| `documents.test.ts` · directorio temporal | Directorio inyectado | JSON válido en tmp | `ok: true` |
| `documents.test.ts` · `listDocuments` | Orden y estado de cada archivo | 3 JSON en tmp | orden alfabético, 1 ok y 2 con error |
| `documents.test.ts` · directorio inexistente | `ENOENT` en `readdir` | ruta ausente | `[]` |

## Casos de borde (fase tester, commit f7e6170)

### `src/dossier/schema.edge.test.ts`

| Test | Qué prueba | Entrada | Salida esperada |
|---|---|---|---|
| acepta los límites exactos (120/300/2000/200/60/2000/500) | Límites de longitud inclusivos | strings del largo máximo | `success: true` |
| rechaza cada límite superado en 1 (121/301/2001/201/61/2001/501) | Límites exclusivos | strings de largo máximo + 1 | `success: false` |
| rechaza fechas con formato inválido | Regex `YYYY-MM-DD` | `2026-1-1`, `2026/01/01`, `30-11-2026`, `ayer`, ISO con hora, `""` | `success: false` |
| rechaza fechas imposibles | Calendario real | `2026-13-40`, `2026-02-30`, `2026-00-00`, `2026-12-32` | `[]` de fechas aceptadas |
| rechaza ids vacíos | `min(1)` en id ficha/faceta/opción/título | `""` en cada campo | `success: false` |
| id con espacios o # se acepta | Ancla `#item-<id>` | `id: " "`, `id: "a b#c"` | `success: true` (limitación) |
| title solo con espacios se acepta | `min(1)` sin trim | `title: " "` | `success: true` (limitación) |
| rechaza facetas con id duplicado | Unicidad de `facets[].id` | dos facetas `plan` | `false` + issue «duplicada» |
| rechaza opciones con value duplicado | Unicidad de `options[].value` | `D` repetido | `false` + issue «duplicada» |
| `options: []` es válido en select | Opciones derivadas | `kind: "select"`, `options: []`, item `plan: "D"` | `success: true` |
| rechaza `options: []` en segmented | Spec §3: vacío solo en `select` | `kind: "segmented"`, `options: []` | `success: false` |
| rechaza `all_label` en select | Spec §3: `all_label` solo en `segmented` | `kind: "select"` con `all_label` | `success: false` |
| default inexistente / `all` / opción real | Validación de `default` | `X`, `all`, `D` | `false`, `true`, `true` |
| acepta option con value `all` | Centinela «sin filtro» vs dato | `options: [{value:"all"}]` | `success: true` (limitación) |
| valor fuera de opciones vs derivado | `superRefine` | `plan: "Z"` declarado, `plan: "cualquiera"` derivado | `false`, `true` |
| rechaza item con faceta no declarada | Referencia cruzada | `facets: { fantasma: "x" }` | `success: false` |
| rechaza item con faceta `__proto__` no declarada | Clave prototipo en `facets` | `JSON.parse` con `"facets":{"__proto__":"D"}` | `success: false` |
| rechaza valores de faceta no string | Tipo del valor | `facets: { plan: 7 }` | `success: false` |
| rechaza `javascript:`, `data:`, `vbscript:`, `file:` | Protocolo de enlace | 11 variantes (mayúsculas, tab, `//`, `/`, sin esquema, vacío) | `success: false` |
| acepta http/https en mayúsculas y espacios | `new URL` normaliza | `http://`, `https://`, `HTTPS://EXAMPLE.COM`, con espacios | `success: true` |
| acepta `http:alert(1)` sin host | `http:` sin `//` | `http:alert(1)` | `success: true` (limitación) |
| rechaza documento vacío, array, null, primitivos y sin items | Tipos de raíz | `{}`, `[]`, `null`, string, número, sin `items` | `success: false` |
| acepta `items: []` | Documento sin fichas válido | `items: []` | `success: true` |
| rechaza tipos incorrectos | 16 casos: items objeto, chips número, fields número, badges tone número, meta.lang, demo string, search `{}`, facets objeto, kind `buttons`, pending string, callout text número, list número | lista de 16 | todos `success: false` |
| ignora campos desconocidos | `z.object` no strict (strip) | `sorpresa`, `meta.extra`, item `html` | `success: true` y claves ausentes en `data` |

### `src/dossier/search.edge.test.ts`

| Test | Qué prueba | Entrada | Salida esperada |
|---|---|---|---|
| `normalizeText` tildes/ñ/NFD | Normalización Unicode | `ÑANDÚ`, `ÁÉÍÓÚÜ`, `cafe\u0301`, `Piñón`, `""` | `nandu`, `aeiouu`, `cafe`, `pinon`, `""` |
| `normalizeText` signos y espacios | No recorta ni altera signos | `"  A_B%  "` | `"  a_b%  "` |
| query vacía o solo espacios | Sin términos | `""`, `"   "`, `"\t\n  "` | los 3 items |
| tildes/mayúsculas/espacios múltiples | Términos normalizados | `"  ÑANDÚ    PINON  "`, `"SOPORTE     técnico"` | `["1"]`, `["2"]` |
| comodines `%` y `_` literales | No hay wildcards | `%`, `_`, `s_porte`, `1_0`, `s%orte` | solo matches literales; resto `[]` |
| caracteres de regex literales | `includes`, no `RegExp` | `.*`, `(algo.*raro)`, `^soporte$` | `["1"]`, `["1"]`, `[]` |
| AND de términos en campos indexados | title/fields/list/callouts/search | `react ingles`, `react presencial`, `react freelance`, `senior`, `remoto confirmado` | ids esperados |
| item mínimo sin opcionales | No lanza sin chunks opcionales | `{ id, title }` | match y no-match esperados |
| no muta el array de entrada | Pureza | `filterItems` | array intacto |
| faceta desconocida en `selectedFacets` | `!==` con `undefined` | `{ fantasma: "x" }` | `[]` |
| faceta desconocida con valor `all` | `all` se saltea antes | `{ fantasma: "all" }` | 3 items |
| valor con otra caja o vacío | Igualdad estricta | `plan: "d"`, `plan: ""` | `[]` |
| valor real `all` en item | Centinela vs dato | item `plan: "all"` + `{ plan: "all" }` | solo el item `all` |
| `facetOptions` únicos, ordenados, `""` descartado | Derivación | 5 items con `plan` T/D/""/sin clave | `D`, `T` |
| `facetOptions` sin datos | Borde vacío | `[]` | `[]` |
| `facetOptions` con opciones declaradas | Respeta declaradas | facet `segmented` con `D` | `D` aunque los items no la usen |

### `src/lib/documents.edge.test.ts`

| Test | Qué prueba | Entrada | Salida esperada |
|---|---|---|---|
| slugs hostiles | Regex y traversal | `..`, `../x`, `..%2fx`, `%2e%2e`, `A`, `a_b`, `a/b`, `a\b`, `.json`, `a.json`, `a..b`, `""`, `" dossier-demo"`, `"dossier-demo "`, `"dossier demo"`, `__proto__`, `a\u0000b`, `a?b` | `invalid_slug` |
| slug `constructor` y `__proto__` | Prototipo y listado | `constructor.json` válido | `ok: true`, listado incluye `constructor` y no `__proto__`, sin contaminación |
| `readDocument` con dataDir inexistente | `ENOENT` de `readFile` | ruta ausente | `not_found` |
| JSON con BOM | BOM UTF-8 | `\uFEFF{...válido}` | `invalid_json` (limitación: no se limpia el BOM) |
| archivo vacío y basura | Parseo | `""`, `{ no es json` | `invalid_json` |
| `null`, array raíz y doc inválido | Zod | `null`, `[]`, meta sin `lang` | `invalid_document` con issues |
| path del issue | Mapeo `issue.path` | meta sin `lang` | incluye `meta.lang` |
| JSON con espacios/tabs iniciales | Parseo permitido | `\n\t {…}` | `ok: true` |
| directorio con nombre `.json` | `EISDIR` | dir `profundo.json` | `ok: false` (`not_found`) en vez de lanzar |
| `listDocuments` filtra y ordena | Extensiones, dirs, puntos, `_` | 9 JSON + `.JSON` + `a.b.json` + `.oculto.json` + `notas.txt` + `sub.json/` + `profundo.json/` | 9 slugs en orden, sin los ignorados |
| `listDocuments` mezcla válidos e inválidos | Estado y mensaje por entrada | mismos archivos | 3 ok, 6 con error y mensaje `dossier.v1` / `invalid_json` |
| `listDocuments` documento completo | Datos parseados | `valido.json` | `meta.title` y 1 item |
| `listDocuments` directorio inexistente | `ENOENT` en `readdir` | ruta ausente | `[]` |

## Rojos (bugs reales documentados en el test)

| Test | Bug | Entrada | Observado |
|---|---|---|---|
| `schema.edge` · rechaza fechas imposibles | `src/dossier/schema.ts:3-5` — `isoDateSchema` solo valida regex `^\d{4}-\d{2}-\d{2}$`, no que la fecha exista | `generated_at: "2026-13-40"`, `"2026-02-30"`, `"2026-00-00"`, `"2026-12-32"` | las cuatro pasan el schema (`success: true`) |
| `schema.edge` · rechaza `options: []` en segmented | `src/dossier/schema.ts:37` — `options` es `z.array(...)` para ambos `kind`; el spec §3 dice «En `select` pueden ser `[]`» | `facets: [{ id:"plan", kind:"segmented", options:[], default:"all" }]` | `success: true` |
| `schema.edge` · rechaza `all_label` en select | `src/dossier/schema.ts:39` — `all_label` opcional sin atarse a `kind: "segmented"` (spec §3: «Solo en `segmented`») | faceta `kind:"select"` con `all_label:"Todos"` | `success: true` |
| `schema.edge` · rechaza item con faceta `__proto__` no declarada | `src/dossier/schema.ts:79` — `z.record(z.string(), z.string())` descarta la clave `__proto__` antes de `superRefine`; la faceta no declarada nunca se reporta | `{"items":[{"id":"a","title":"A","facets":{"__proto__":"D"}}]}` | `success: true`, sin issue |
| `search.edge` · item con valor real `all` | `src/dossier/search.ts:34` — el centinela `selectedValue === "all"` se confunde con un valor real de item; además el schema admite `option.value = "all"` | item `facets: { plan: "all" }` + `filterItems(items, { plan: "all" }, "")` | devuelve todos los items (`["1","2"]`) en vez de `["1"]` |
| `documents.edge` · directorio con nombre `.json` | `src/lib/documents.ts:43-52` — solo se captura `ENOENT`; `readFile` sobre un directorio lanza `EISDIR` y se re-propaga (un `data/x.json/` daría 500 en `/d/x`) | `readDocument("profundo", tmp)` con dir `profundo.json/` | lanza `EISDIR` en vez de devolver `{ ok: false, error: "not_found" }` |

## Verificación de runtime (build real, `bun run start` en :3000)

| Caso | Resultado real |
|---|---|
| `GET /` | `200`; lista los documentos de `data/` |
| `GET /d/dossier-demo` | `200`; 8 nodos `data-slot="card"` |
| `GET /d/no-existe` | `404` |
| `GET /d/..` y `GET /d/%2e%2e` (`--path-as-is`) | `200` con el HTML idéntico a `/` (el router normaliza la ruta a la home; no filtra archivos ni datos de `data/`); no hay `404` |
| `GET /d/../../examples/dossier-demo` | `404` |
| `data/zz-test-invalido.json` temporal inválido (`items` objeto, sin `lang`) | `200` con panel «El documento no es válido», issues listados, sin 500 |
| `data/zz-test-xss.json` temporal con `<script>alert(1)</script>`, `<img onerror>` en title/summary/chips/fields/links | `200`; `<script>` crudo: 0 ocurrencias; `&lt;script&gt;alert(1)&lt;/script&gt;`: 2 (HTML + payload RSC escapado); `<img…>` crudo: 0 |

Temporales borrados y server detenido; `data/` quedó solo con `dossier-demo.json`.

Nota: al primer intento el documento temporal «inválido» tenía `generated_at: "2026-13-40"` y se renderizó como documento válido (misma causa del rojo de fechas imposibles).

## Qué NO está cubierto

- Renderizado de componentes React (`card.tsx`, `filters.tsx`, `browser.tsx`, `document.tsx`): no hay
  runner de DOM en fase 1; se verifica con `bun run build` y la prueba de runtime con `curl`.
- Páginas de `src/app/` (`/`, `/d/[slug]`, 404): cubiertas solo por la verificación manual de runtime
  de arriba, no por tests automatizados.
- Interacción real de filtros y búsqueda en el navegador: queda para QA exploratorio posterior.
- Errores de `fs` distintos de `ENOENT`/`EISDIR` (permisos `EACCES`, `ENOTDIR` cuando `data/` es un
  archivo, symlinks): `readDocument`/`listDocuments` los re-propagan; no se probaron.
- Límites de tamaño del documento completo (500 fichas recomendadas), longitud de `meta.source`,
  `fields[].value` vacío o array vacío, `chips` vacío: sin regla en el schema, no testeados.
- Unicode exótico en `normalizeText` (`ß`, `ø`, ligaduras) y orden de `localeCompare` en `facetOptions`
  con valores de distinta caja/acento.
- Condición de carrera de edición de archivos mientras el server lee; encoding distinto de UTF-8.
- `http:alert(1)` sin `//` y valores de faceta `"all"` se aceptan a nivel schema: documentados como
  limitación, no como rojo.
