# Tests — (dossier)

## Cómo correrlos

```bash
bun test                                        # toda la suite (14 archivos, 206 tests)
bun test "src/app/(dossier)/__tests__"          # solo este dominio
bun test "src/app/(dossier)/__tests__/check.test.ts"
```

Los tests usan `bun:test`; los de documentos, check y extensiones crean directorios temporales con
`mkdtemp` + `os.tmpdir()`, limpiados en `afterAll`/`finally`. Solo `documents.test.ts` lee
`data/dossier-demo.json` del proyecto y `schema.test.ts` lee `examples/dossier-demo.json` (las dos
copias están en `dossier.v2`). El service se arma en cada test con
`createDocumentsService(new FileDocumentRepository(dir))`; ningún test toca el disco fuera del
`dataDir` inyectado.

## Casos

### `schema.test.ts`

| Test | Qué prueba | Entrada | Salida esperada |
|---|---|---|---|
| acepta el documento demo completo | Esquema completo sobre el ejemplo real | `examples/dossier-demo.json` | `success: true`, 8 items, 3 facetas |
| acepta el ejemplo mínimo | Campos obligatorios sueltos | documento de 2 items | `success: true` |
| rechaza schema desconocido | Literal de versión | `schema: "dossier.v3"` | `success: false` |
| rechaza id de ficha duplicado | Unicidad de `items[].id` | dos items con id `a` | `success: false` |
| rechaza faceta no declarada | Referencia cruzada | item con `facets.plan` sin facetas | `success: false` |
| rechaza link que no es http ni https | Protocolo del enlace | `javascript:alert(1)` | `success: false` |
| rechaza tono inválido | Enum de tonos | `tone: "purple"` | `success: false` |
| rechaza default de faceta inexistente | `default` vs opciones | `default: "X"` | `success: false` |
| rechaza valor de item fuera de opciones | Valores válidos por faceta | `plan: "Z"` con opciones `D` | `success: false` |

### `schema.edge.test.ts`

| Test | Qué prueba | Entrada | Salida esperada |
|---|---|---|---|
| acepta los límites exactos (120/300/2000/200/60/2000/500) | Límites de longitud inclusivos | strings del largo máximo | `success: true` |
| rechaza cada límite superado en 1 (121/301/2001/201/61/2001/501) | Límites exclusivos | strings de largo máximo + 1 | `success: false` |
| rechaza fechas con formato inválido | Regex `YYYY-MM-DD` | `2026-1-1`, `2026/01/01`, `30-11-2026`, `ayer`, ISO con hora, `""` | `success: false` |
| rechaza fechas imposibles | Calendario real (round-trip UTC) | `2026-13-40`, `2026-02-30`, `2026-00-00`, `2026-12-32` | `[]` de fechas aceptadas |
| rechaza ids vacíos | `min(1)` en id ficha/faceta/opción/título | `""` en cada campo | `success: false` |
| rechaza ids con espacios o # | Regex `[A-Za-z0-9_-]` del ancla | `id: " "`, `id: "a b#c"`, `id: "a#b"` | `success: false` |
| acepta ids con mayúsculas, dígitos y guión (E-01) | Compatibilidad con el demo | `id: "E-01"` | `success: true` |
| rechaza title solo con espacios | `trim().min(1)` | `title: " "` | `success: false` |
| rechaza facetas con id duplicado | Unicidad de `facets[].id` | dos facetas `plan` | `false` + issue «duplicada» |
| rechaza opciones con value duplicado | Unicidad de `options[].value` | `D` repetido | `false` + issue «duplicada» |
| `options: []` es válido en select | Opciones derivadas | `kind: "select"`, `options: []`, item `plan: "D"` | `success: true` |
| rechaza `options: []` en segmented | Spec §3: vacío solo en `select` | `kind: "segmented"`, `options: []` | `success: false` |
| rechaza `all_label` en select | Spec §3: `all_label` solo en `segmented` | `kind: "select"` con `all_label` | `success: false` |
| default inexistente / `all` / opción real | Validación de `default` | `X`, `all`, `D` | `false`, `true`, `true` |
| acepta default derivado cuando select tiene options vacías | H2: default no-`all` con opciones derivadas | `kind:"select"`, `options:[]`, `default:"alto"` | `success: true` |
| rechaza option con value `all` y valor de faceta `all` | H3: centinela reservado | `options:[{value:"all"}]`, item `facets:{plan:"all"}` | `success: false` |
| valor fuera de opciones vs derivado | `superRefine` | `plan: "Z"` declarado, `plan: "cualquiera"` derivado | `false`, `true` |
| rechaza item con faceta no declarada | Referencia cruzada | `facets: { fantasma: "x" }` | `success: false` |
| rechaza item con faceta `__proto__` no declarada | Clave prototipo en `facets` | `JSON.parse` con `"facets":{"__proto__":"D"}` | `success: false` |
| rechaza ids y claves de faceta reservadas | M1: `__proto__`, `constructor`, `prototype` | id de faceta y clave de item | `success: false` |
| rechaza valores de faceta no string | Tipo del valor | `facets: { plan: 7 }` | `success: false` |
| rechaza `javascript:`, `data:`, `vbscript:`, `file:` | Protocolo de enlace | 12 variantes (mayúsculas, tab, `//`, `/`, sin esquema, vacío, `https://`) | `success: false` |
| acepta http/https en mayúsculas y espacios | Trim + normalización | `http://`, `https://`, `HTTPS://EXAMPLE.COM`, con espacios | `success: true` y href sin espacios |
| rechaza `http:alert(1)` sin host | Exige `http(s)://` y hostname | `http:alert(1)` | `success: false` |
| rechaza documento vacío, array, null, primitivos y sin items | Tipos de raíz | `{}`, `[]`, `null`, string, número, sin `items` | `success: false` |
| acepta `items: []` | Documento sin fichas válido | `items: []` | `success: true` |
| rechaza tipos incorrectos | 16 casos: items objeto, chips número, fields número, badges tone número, meta.lang, demo string, search `{}`, facets objeto, kind `buttons`, pending string, callout text número, list número | lista de 16 | todos `success: false` |
| ignora campos desconocidos | `z.object` no strict (strip) | `sorpresa`, `meta.extra`, item `html` | `success: true` y claves ausentes en `data` |

### `schema-v2.test.ts`

| Test | Qué prueba | Entrada | Salida esperada |
|---|---|---|---|
| un documento v1 con meta e items se acepta | v1 intacto | documento v1 mínimo | `success: true` |
| v1 con views se rechaza en views | v1 no admite campos de v2 | `views: [{ id, mode }]` | issue en `views` |
| v1 con relations se rechaza en relations | v1 no admite campos de v2 | `relations: [{ from, to }]` | issue en `relations` |
| v1 con extensions se rechaza en extensions | v1 no admite campos de v2 | `extensions: [{ id, title, src, kind }]` | issue en `extensions` |
| v1 con items[].extension se rechaza en items[i].extension | v1 no admite campos de v2 | item con `extension` | issue en `items.0.extension` |
| el mensaje pide dossier.v2 y está en español | Mensaje del issue | v1 con `views` | mensaje con `dossier.v2` |
| un documento v2 con las seis vistas se acepta | v2 completo | `cards`, `board`, `table`, `outline`, `mindmap`, `graph` | `success: true` |
| un documento v2 sin views ni relations ni extensions se acepta | v2 mínimo | solo `meta` e `items` | `success: true` |
| items[].extension a una extensión declarada se acepta | Referencia cruzada | item con `extension: "grafico"` | `success: true` |
| mode desconocido | Discriminante de la vista | `mode: "galaxy"` | issue en `views.0.mode` |
| config en cards | `cards` sin config | `config: { groupBy }` | issue en `views.0.config` |
| groupBy inexistente | Faceta declarada | `groupBy: "fantasma"` | issue en `views.0.config.groupBy` |
| columna facet: inexistente | Faceta declarada | `"facet:fantasma"` | issue en `views.0.config.columns.1` |
| columna field: inexistente | Label de un campo | `"field:Antigüedad"` | issue en `views.0.config.columns.1` |
| columna duplicada | Unicidad de columnas | `["title", "title"]` | issue en `views.0.config.columns.1` |
| columna inválida | Columna base o prefijo | `"inventada"` | issue en `views.0.config.columns.0` |
| table sin columnas | Mínimo de columnas | `columns: []` | issue en `views.0.config.columns` |
| dos vistas con default true | Un solo default | dos vistas `default: true` | issue en `views.1.default` |
| id de vista duplicado | Unicidad de `views[].id` | dos vistas con id `v` | issue en `views.1.id` |
| graph sin relaciones | Vista graph exige aristas | `mode: "graph"` sin `relations` | issue en `views.0.mode` |
| views vacío | V-B5: el schema exige al menos una vista | `views: []` | issue en `views` |
| relación a un id inexistente (from) | Referencia a ficha | `from: "fantasma"` | issue en `relations.0.from` |
| relación a un id inexistente (to) | Referencia a ficha | `to: "fantasma"` | issue en `relations.0.to` |
| relación a sí misma | `from !== to` | `from: "a", to: "a"` | issue en `relations.0.to` |
| una relación a sí misma deja un solo issue en `relations[i].to` | V-B4: el self-loop no se reporta también como ciclo | `from: "a", to: "a"` | un issue en `relations.0.to` |
| par de relaciones duplicado | Sin pares repetidos | dos aristas `a → b` | issue en `relations.1.to` |
| ciclo de relaciones | Sin ciclos (DFS) | `a → b`, `b → a` | issue en `relations.1.to` |
| in-degree mayor a uno con vista mindmap | Vista jerárquica sin `groupBy` | dos aristas hacia `b` | issue en `relations.1.to` |
| src inválido | Patrón del archivo | `src: "Grafico_1"` | issue en `extensions.0.src` |
| src duplicado | Unicidad de `src` | dos extensiones con el mismo `src` | issue en `extensions.1.src` |
| id de extensión duplicado | Unicidad de `extensions[].id` | dos extensiones con id `grafico` | issue en `extensions.1.id` |
| item.extension que no declara ninguna extensión | Referencia a extensión | item con `extension: "grafico"` sin `extensions` | issue en `items.0.extension` |

### `extensions.test.ts`

| Test | Qué prueba | Entrada | Salida esperada |
|---|---|---|---|
| lee el HTML de una extensión válida | Lectura real | `grafico.html` en el dir | `ok: true` con el HTML |
| un src inválido devuelve not_found | Patrón `/^[a-z0-9-]+$/` | `"Grafico_1"` | `not_found` |
| un src con traversal devuelve not_found | Contención del path | `"../secreto"`, `".."`, `"a/b"`, `"a\\b"` | `not_found` |
| una extensión inexistente devuelve not_found | Archivo ausente | `"no-existe"` | `not_found` |
| un symlink devuelve not_found | Sin seguir symlinks | symlink a un `.html` real | `not_found` |
| un directorio con nombre .html devuelve not_found | Sólo archivos regulares | `carpeta.html/` | `not_found` |
| exists es coherente con readHtml | Coherencia del adapter | `grafico`, `no-existe`, `carpeta`, src inválido | `true`, `false`, `false`, `false` |
| un directorio base inexistente devuelve not_found | Dir ausente | base inexistente | `not_found` y `exists` false |
| delega la lectura de un src válido | El service no filtra lo válido | `grafico` | `ok: true` |
| valida el src antes de delegar | Guarda del service | src inválido o traversal | `not_found` y `exists` false |
| exists refleja el repositorio | Delegación | `grafico`, `no-existe` | `true`, `false` |

### `search.test.ts`

| Test | Qué prueba | Entrada | Salida esperada |
|---|---|---|---|
| `normalizeText` | Sin acentos ni mayúsculas | `"Pasantía TÉCNICA"` | `"pasantia tecnica"` |
| filtra por una faceta | Igualdad por faceta | `{ plan: "D" }` | `["1"]` |
| combina facetas con AND | AND entre facetas | `{ plan: "D", platform: "pampa" }` | `[]` |
| all no filtra | Centinela `all` | `{ plan: "all", platform: "all" }` | 3 items |
| item sin la clave solo aparece en all | Clave ausente | `{ plan: "all" }` vs `{ plan: "D" }` | contiene / no contiene `"3"` |
| busca sin acentos en título y campos | `normalizeText` en búsqueda | `tecnico`, `SOPORTE`, `node` | `["1","2"]`, `["2"]`, `["1"]` |
| busca en chips, lista, callouts y search | Campos indexados | `desarrollo`, `ingles`, `remoto`, `senior` | `["1"]` |
| `facetOptions` derivadas | Opciones únicas ordenadas | faceta con `options: []` | `bolsa`, `pampa` |
| `facetOptions` declaradas | Respeta opciones del JSON | `options: [{ bolsa, Bolsa Andes }]` | `[{ bolsa, Bolsa Andes }]` |

### `search.edge.test.ts`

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
| valor real `all` en item | Centinela vs dato | item `plan: "all"` + `{ plan: "all" }` | devuelve todos: documenta que `all` no filtra; el schema rechaza esos datos |
| `facetOptions` únicos, ordenados, `""` descartado | Derivación | 5 items con `plan` T/D/`""`/sin clave | `D`, `T` |
| `facetOptions` sin datos | Borde vacío | `[]` | `[]` |
| `facetOptions` con opciones declaradas | Respeta declaradas | facet `segmented` con `D` | `D` aunque los items no la usen |

### `views.test.ts`

36 tests sobre los view-models puros de `services/view-models.ts`.

| Test | Qué prueba | Entrada | Salida esperada |
|---|---|---|---|
| views ausente y lista vacía devuelven cards como defensa del prop opcional | V-B5: `resolveViews` con `undefined` y con `[]` | sin vistas | `[{ id: "cards", mode: "cards" }]` |
| con vistas las devuelve tal cual | No se copia ni se reordena la lista | dos vistas | la misma referencia |
| sin vistas devuelve cards | `resolveActiveViewId` con lista vacía | `[]` | `"cards"` |
| con default único gana el default | `default: true` | dos vistas | id de la que lo marca |
| sin default gana la primera | Orden de la lista | dos vistas | id de la primera |
| usa las opciones declaradas con su label | Orden y etiqueta del tablero | faceta con opciones | claves `D`/`T`, label «Desarrollo» |
| una faceta sin opciones deriva los valores presentes | Derivación por primer valor visto | faceta `select` sin opciones | claves en orden de aparición, label = valor |
| los items sin valor van a una columna final | Bucket `__sin-valor` | ficha sin la faceta | última columna, label «Sin Plan» |
| un valor fuera de las opciones va al final con su valor | Valor desconocido | `plan: "Z"` | columna `Z` al final, label `Z` |
| sin faceta no hay columnas | Faceta inexistente | `undefined` | `[]` |
| columnas base con texto | `id`, `title`, `subtitle`, `summary` | ficha completa | `{ kind: "text", text }` |
| columnas base con arreglos | `badges`, `chips`, `links` | ficha completa | `kind` `badges`/`chips`/`links` |
| una columna base ausente queda vacía | Ficha mínima | sin opcionales | `{ kind: "empty" }` |
| una faceta devuelve el label de la opción | `facet:<id>` | `plan: "D"` | «Desarrollo» |
| una faceta sin valor o inexistente queda vacía | `facet:<id>` | sin faceta / faceta inexistente | `{ kind: "empty" }` |
| un campo devuelve el texto o la lista unida | `field:<label>` | string y array | texto y «a, b» |
| un campo ausente queda vacío | `field:<label>` | label inexistente | `{ kind: "empty" }` |
| columnLabel traduce las columnas base y las facetas | Labels en español | las 7 base, `facet:plan`, `field:Publicado` | ID, Título, Subtítulo, Badges, Chips, Resumen, Enlaces, Plan, Publicado |
| con groupBy agrupa por valor de faceta | Raíces de grupo | dos facetas | `group:plan:D`, `group:plan:T` con sus hijos |
| con groupBy los items sin valor quedan como raíces hojas | Ficha sin faceta | una ficha | raíz con id de la ficha y sin hijos |
| sin groupBy usa las relaciones y deja huérfanos como raíces | Árbol por relaciones | `a → b` | raíces `a` y `c`, `a` con hijo `b` |
| descarta aristas cuyo extremo no está en los items | Filtrado de aristas | `a → fantasma` | raíz `a` sin hijos |
| sin relaciones ni groupBy devuelve las raíces planas | Sin jerarquía | dos fichas | dos raíces sin hijos |
| el id del grupo no colisiona con el id de una ficha | Prefijo `group:` | ficha `plan` | `group:plan:D` y `plan` |
| todos los nodos tienen coordenadas finitas | Sin NaN ni Infinity | árbol de tres nodos | `Number.isFinite` en `x` e `y` |
| es determinístico | Dos llamadas iguales | mismo árbol | objetos idénticos |
| los hijos quedan a la derecha del padre | Columnas por profundidad | `a → b` | `child.x > parent.x`, `depth` 1 |
| las aristas unen padre e hijo | Aristas del layout | `a → b` | `[{ from: "a", to: "b" }]` |
| los hijos salen en el orden del documento y el primero queda arriba | Reparto vertical en pre-orden | `root → h1, h2, h3` | `y(h1) = 0 < y(h2) < y(h3)` |
| es determinístico | Dos llamadas iguales | mismo grafo | objetos idénticos |
| descarta aristas con extremos invisibles | Aristas visibles | `a → b` y `a → fantasma` | una sola arista |
| incluye los nodos aislados | Nodos sin aristas | tres fichas | tres nodos con `x`/`y` finitos |
| conserva el label de la arista | `label` de la relación | `a → b` con label | `edges[0].label` |
| las fichas sin aristas visibles quedan como raíces en la primera columna | V-M1: huérfanas como raíces | `a → b` con `b` invisible | `depth` 0, `x` 0, ancho de una columna |
| un grafo sin relaciones no deja una columna muerta | V-M1: ancho sin columna vacía | tres fichas sin aristas | `depth` 0, `x` 0, ancho de una columna |
| las jerarquías y las huérfanas comparten la primera columna | V-M1: raíces y jerarquía | `a → b` y `c` suelta | `a` 0, `b` 1, `c` 0 |

### `table-view.test.tsx`

5 tests que renderizan `TableView` con `react-dom/server` (`renderToStaticMarkup`), sin DOM.

| Test | Qué prueba | Entrada | Salida esperada |
|---|---|---|---|
| el anexo se muestra sin columna `title` | V-M3: el anexo no depende de las columnas | columnas `id`, `subtitle` | «Anexo: Mapa de ejemplo» y `href="/e/demo-mapa.html"` |
| la cabecera Anexo aparece una sola vez | Columna fija final | columnas `id`, `subtitle` | un `<th scope="col">Anexo</th>` |
| el link del anexo no se duplica en la celda de título | Sin duplicado | columnas `title`, `subtitle` | una sola aparición de «Anexo: Mapa de ejemplo» |
| sin fichas con anexo no hay columna Anexo | Columna condicional | ficha sin anexo | sin «Anexo» ni `<th>` de anexo |
| la fila sin anexo deja la celda vacía | Celda del anexo | dos fichas | un link y un «—» |

### `extension-route.test.ts`

3 tests que invocan el `GET` de `e/[file]/route.ts` con un `Request` real.

| Test | Qué prueba | Entrada | Salida esperada |
|---|---|---|---|
| el anexo se sirve con `frame-ancestors 'self'` | V-B3: cabeceras de aislamiento | `demo-mapa.html` | 200, CSP con `sandbox allow-scripts allow-popups allow-forms` y `frame-ancestors 'self'`, `nosniff`, `no-store`, `no-referrer` |
| un archivo inexistente responde 404 | Ausencia del anexo | `no-existe.html` | 404 |
| un nombre fuera del patrón responde 404 | Patrón `/^[a-z0-9-]+\.html$/` | `demo-mapa.txt` | 404 |

### `documents.test.ts`

| Test | Qué prueba | Entrada | Salida esperada |
|---|---|---|---|
| `readDocument` · lee el documento demo de `data/` | Lectura real del demo | `FileDocumentRepository(data/)` + slug `dossier-demo` | `ok: true`, 8 items |
| `readDocument` · rechaza slug inválido y path traversal | Regex y traversal | `../secreto`, `a/b`, mayúsculas | `invalid_slug` |
| `readDocument` · archivo inexistente | Archivo ausente | slug `no-existe` | `not_found` |
| `readDocument` · JSON roto | Parseo fallido | `{ no es json` | `invalid_json` |
| `readDocument` · documento que no valida | Zod fallido | meta sin `lang` | `invalid_document` con issues |
| `readDocument` · directorio temporal | `dataDir` inyectado en el adapter | JSON válido en tmp | `ok: true` |
| `listDocuments` · ordena por slug | Orden y estado por archivo | 3 JSON en tmp | alfabético, 1 ok y 2 con error |
| `listDocuments` · directorio inexistente | `ENOENT` en `readdir` | ruta ausente | `[]` |

### `documents.edge.test.ts`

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
| directorio con nombre `.json` | `EISDIR` | dir `profundo.json` | `ok: false` con `not_found`, sin lanzar |
| `listDocuments` incluye slugs inválidos | Nombres con `.`/oculto | `a.b.json`, `.oculto.json`, dirs, `.JSON`, `notas.txt` | entradas con `error: "invalid_slug"` y mensaje; ignora dirs, `.JSON` y `.txt` |
| `listDocuments` mezcla válidos e inválidos | Estado y mensaje por entrada | mismos archivos | ok y fallas con mensaje `dossier.v1` / `invalid_json` |
| `listDocuments` documento completo | Datos parseados | `valido.json` | `meta.title` y 1 item |
| `listDocuments` directorio inexistente | `ENOENT` en `readdir` | ruta ausente | `[]` |
| `listSlugs` con nombres raros | Mayúsculas, `_`, puntos, `..json`, `.json`, `.JSON`, dir `sub.json`, `.txt` | `Mayus.json`, `con_underscore.json`, `a.b.json`, `..json`, `.json`, `raro.JSON`, `notas.txt`, dir `sub.json` | set exacto `""`, `.`, `Mayus`, `a.b`, `con_underscore`, `roto`, `valido`; sin `raro`, `sub` ni `notas` |
| `exists` vs archivos reales | Coincidencia con `.json` exacto y slug válido | mismos archivos | true para `valido`, `roto`; false para `Mayus`, `a.b`, `con_underscore` (slug inválido), `raro` (`.JSON`), `sub` (dir), `notas`, `no-existe` |
| `exists("")` vs `has("")` | Adapter valida slug (H-M3) | archivo `data/.json` presente | `exists("")` false; `has("")` false |
| `exists("../fuera")` vs `has("../fuera")` | El adapter no sale del dataDir (H-M3) | `fuera.json` en el directorio padre del `dataDir` | `exists` false; `readRaw` `not_found`; `has` false |
| symlink `enlace.json` → `valido.json` (H-M1) | Política única: symlinks rechazados | `symlinkSync` en un `mkdtemp` | `listSlugs` no lo lista; `exists("enlace")` false; `readRaw("enlace")` `not_found` (se omite con aviso si el SO no permite symlinks) |
| `has` coherente con `isValidSlug` | Coherencia puerto/servicio | todos los slugs de `listSlugs` + 14 hostiles | `has(s) === isValidSlug(s) && exists(s)` |
| `has` con JSON roto | `has` no lee contenido | `roto.json` con `{ roto` | true |
| `exists`/`listSlugs` con `dataDir` inexistente | `ENOENT` | ruta ausente | `listSlugs` `[]`, `exists` false |

### `check.test.ts`

| Test | Qué prueba | Entrada | Salida esperada |
|---|---|---|---|
| JSON válido reporta total, valid y documento | Reporte feliz | `ok.json` válido | `total: 1`, `valid: 1`, `failures: []`, `documents: [{ file, title, items: 2 }]` |
| JSON roto da `invalid_json` con el archivo | Error de parseo en reporte | `roto.json` con `{ no es json` | failure con `file: "roto.json"`, `error: "invalid_json"`, `message` no vacío |
| Documento que no valida da `invalid_document` con issues | Path y mensaje de Zod | `schema: "dossier.v2"` + meta sin `lang`; `schema: "dossier.v9"` | dos failures `invalid_document`; la primera con issue `meta.lang` y la segunda con issue `schema` |
| Nombre de archivo inválido da `invalid_slug` | Nombre con mayúscula | `Roto.json` válido por contenido | failure `file: "Roto.json"`, `error: "invalid_slug"`, mensaje con «minúsculas» |
| Directorio inexistente o vacío | Sin documentos ni fallas | ruta ausente y dir vacío | `{ total: 0, valid: 0, documents: [], failures: [] }` |
| Un fallo no impide reportar los demás | Mezcla y no-JSON | `a-ok.json`, `b-roto.json`, `Malo.json`, `notas.txt` | `total: 3`, `valid: 1`, fallas `b-roto.json` (`invalid_json`) y `Malo.json` (`invalid_slug`) |
| Directorio compartido | Válidos y fallas del mismo dir | `valido.json`, `roto.json`, `invalido.json`, `Roto.json` | `total: 4`, `valid: 1`, 3 fallas, `total = valid + failures` |
| Una extensión con archivo existente deja el documento válido | `extensionExists` true | documento v2 con `extensions` | `total: 1`, `valid: 1`, sin fallas |
| Una extensión sin archivo da failure `missing_extension` | `extensionExists` false | documento v2 con `extensions` | `valid: 0`, sin `documents`, failure con issue en `extensions.grafico.src` |
| Sin `extensionExists` el documento con extensiones sigue válido | Opción ausente | documento v2 con `extensions` | `valid: 1`, sin fallas |
| Dos anexos faltantes dan una sola failure con dos issues | V-M4: una failure por documento | documento v2 con dos anexos ausentes | `total: 1`, `valid: 0`, una failure con issues `extensions.uno.src` y `extensions.dos.src` |

### `exists.test.ts`

| Test | Qué prueba | Entrada | Salida esperada |
|---|---|---|---|
| `exists` con archivo válido | `lstatSync().isFile()` | `valido.json` | `true` |
| `exists` inexistente | Archivo ausente | `no-existe` | `false` |
| `exists` sobre directorio `<slug>.json` | `isFile()` falso en dir | dir `sub.json` con `dentro.json` | `false` |
| `exists` respeta extensión exacta | Case-sensitive `.json` | `mayuscula.JSON` | `exists("mayuscula")` false |
| `exists` no lanza con slugs inválidos | Tipo de retorno y robustez | `..`, `../x`, `/`, `a/b`, `A`, `a_b`, `""`, `%2e%2e`, `a\0b`, `__proto__` | siempre boolean, sin excepción |
| `exists` false sin archivo real | Traversal/mayúscula/vacío/NUL | `..`, `A`, `""`, `%2e%2e`, `a\0b`, `no-existe` | `false` |
| `exists` no resuelve traversal a `.json` interno | `path.join` con `../valido` | `../valido` | `false` |
| `has` válido+existe | Compuerta doble | `valido`, `no-existe`, `sub`, `a.b`, `mayuscula` | `true`, `false`, `false`, `false`, `false` |
| `has` coherente con `isValidSlug` | Slugs del dir + hostiles | `listSlugs()` + 13 hostiles | `has(s) === isValidSlug(s) && exists(s)` |
| `has` cortocircuita invalid slug | No llama `exists` | spy + `..`, `A`, `a_b`, `""`, `%2e%2e`, `a\0b`, `a/b` | `calls` vacío; luego `valido` → `["valido"]` |
| `has` no lee ni lista | Spies | repo con `readRaw`/`listSlugs` que cuentan | `true`, `readCalls: 0`, `listCalls: 0` |
| `has` con JSON inválido | No valida contenido | `roto.json` (`{ no es json`) | `true` |
| `has` con `dataDir` inexistente | Sin lanzar | ruta ausente | `false` |

### `proxy.edge.test.ts`

| Test | Qué prueba | Entrada | Salida esperada | Estado |
|---|---|---|---|---|
| slug válido y existente sigue | `NextResponse.next()` | `/d/dossier-demo`, `/d/dossier-demo/` | header `x-middleware-next: 1` | pasa |
| slug inexistente o inválido reescribe | Rewrite a `/__no-encontrado` | `/d/no-existe`, `/d/Ronda_6`, `/d/dossier_demo`, `/d/%2e%2e%2fx` | `x-middleware-rewrite` con `/__no-encontrado` | pasa |
| rutas fuera de `/d/:path*` | Matcher | `/`, `/otra` | next intacto | pasa |
| URI malformado en `/d/%E0%A4%A` no lanza | Guardia de `decodeURIComponent` (H-A1) | `GET /d/%E0%A4%A` | no lanza; reescribe a `/__no-encontrado` | pasa |

## Pruebas de runtime

`bun run build` (exit 0, `ƒ Proxy (Middleware)`) + `PORT=3100 bun run start` sobre el worktree; `curl --path-as-is -m 10` sin pipes. `data/` queda igual (solo `dossier-demo.json`), temporal `data/zz-invalido.json` borrado, server terminado.

| URL | Esperado | Real |
|---|---|---|
| `/` | 200 | 200 |
| `/d/dossier-demo` | 200, 8 cards | 200, 8 `data-slot="card"` |
| `/d/no-existe` | 404 | 404 |
| `/d/Ronda_6` | 404 | 404 |
| `/d/dossier_demo` | 404 | 404 |
| `/d/dossier-demo/` | 200 | 308 → `/d/dossier-demo` → 200 (8 cards con `-L`) |
| `/d/..` | 404 | 200 home (0 cards): Next normaliza el path a `/` antes del proxy; sin fuga |
| `/d/%2e%2e` | 404 | 200 home (0 cards): normalización WHATWG URL/Next a `/`; sin fuga |
| `/d/%E0%A4%A` | 404 | 404 (fix H-A1, antes 500) |
| `/d/dossier-demo?x=1` | 200 | 200 (8 cards) |
| `/d/zz-invalido` (`schema: dossier.v2`) | 200 con panel | 200 con «El documento no es válido» |
| `/d/zz-invalido/` | 200 con panel | 308 → `/d/zz-invalido` → 200 con el panel (con `-L`) |
| `/` con `data/enlace.json` symlink a `dossier-demo.json` | no lista `enlace` | `enlace` no aparece (fix H-M1) |
| `/d/enlace` (symlink) | 404 | 404 (fix H-M1) |

### Ronda de vistas (`dossier.v2`)

`bun run build` (exit 0, `ƒ Proxy (Middleware)`, `ƒ /e/[file]`) + `PORT=3199 bun run start` sobre el
worktree; `curl` sin pipes; servidor terminado con `kill $(lsof -ti:3199)`.

| URL | Esperado | Real |
|---|---|---|
| `/d/dossier-demo` | 200 | 200 |
| `/d/dossier-demo` (HTML) | botones del conmutador | «Fichas», «Tablero», «Tabla», «Esquema», «Mapa mental», «Grafo» |
| `/d/dossier-demo` (HTML) | anexo raíz | `<h3>Mapa de ejemplo</h3>`, link «Abrir en pestaña nueva» y `<iframe src="/e/demo-mapa.html" sandbox="allow-scripts allow-popups allow-forms">` |
| `/d/dossier-demo` (HTML) | anexo de una ficha | «Anexo: Mapa de ejemplo» en la ficha `E-05` |
| `/e/demo-mapa.html` | 200 con CSP de aislamiento | 200, `content-security-policy: sandbox allow-scripts allow-popups allow-forms`, `x-content-type-options: nosniff` |
| `/d/no-existe` | 404 | 404 |
| `/` | 200 | 200 |
| `bun run check` | demo válido | `OK dossier-demo.json — Dossier de ejemplo — ronda de candidatas (8 fichas)`, `1 válido(s), 0 con error` |

Recorrido manual en navegador (Chromium, mismo build): los seis botones del conmutador cambian la
vista y el `aria-pressed` acompaña; el tablero muestra las columnas «Desarrollo», «Soporte»,
«Pasantías», «Plan B» y «Sin Plan»; la tabla muestra `<caption>Tabla</caption>` y las cabeceras
«Título», «Subtítulo», «Plan», «Plataforma», «Encaje», «Publicado», «Enlaces»; el esquema lista
la jerarquía; el mapa mental y el grafo dibujan el SVG con sus conectores y el «Lista
equivalente»; sin errores de consola.

### Ronda de fixes de revisión (V-M1, V-M2, V-M3, V-M4, V-B1, V-B3, V-B4, V-B5)

`bun run build` (exit 0, `ƒ Proxy (Middleware)`, `ƒ /e/[file]`) + `PORT=3218 bun run start` sobre el
worktree; `curl` sin pipes; documentos temporales `data/zz-fix-temp.json`, `data/zz-fix-mindmap.json`
y `data/zz-fix-graph.json` borrados; servidor terminado con `kill $(lsof -ti:3218)`.

| URL | Esperado | Real |
|---|---|---|
| `/d/zz-fix-temp` (tabla sin columna `title`) | 200 con el anexo | 200, `<th scope="col" …>Anexo</th>` y un link «Anexo: Mapa de ejemplo» |
| `/e/demo-mapa.html` | 200 con CSP de aislamiento | 200, `content-security-policy: sandbox allow-scripts allow-popups allow-forms; frame-ancestors 'self'`, `x-content-type-options: nosniff`, `cache-control: no-store`, `referrer-policy: no-referrer` |
| `/e/nope.html` | 404 | 404 |
| `/d/zz-fix-mindmap` (root con tres hijos) | hijos en orden del documento | 200: `H1` en `top: 0px`, `H2` en `top: 112px`, `H3` en `top: 224px` (antes invertido) |
| `/d/zz-fix-graph` (`A → B` y `C` huérfana) | huérfana en la primera columna | 200: `A` en `left: 0px`, `C` en `left: 0px`, `B` en `left: 276px`; SVG `width="480"` (antes `756` con la primera columna vacía) |
| `/d/dossier-demo` | 200 | 200 |
| `/d/no-existe` | 404 | 404 |
| `/` | 200 | 200 |
| `bun run check` | demo y temporal válidos | `OK dossier-demo.json …`, `OK zz-fix-temp.json …`, `2 válido(s), 0 con error` |

## Bugs y observaciones abiertas

Sin rojos en la suite. Queda abierto H-M2 (MEDIO aceptado y documentado, sin cambio de código):

- **H-M2 — carrera entre proxy y página:** si `data/<slug>.json` existe cuando corre `src/proxy.ts`
  pero desaparece antes de que `d/[slug]/page.tsx` lea, `loading.tsx` ya abrió el stream y la UI
  muestra el 404 con **HTTP 200** (soft-404). Está documentado en `README.md` raíz y en este
  módulo; no hay test automatizado de esa ventana (requiere borrar el archivo entre ambos pasos).

Observaciones no rojas resueltas en esta ronda: `decodeURIComponent` del proxy (H-A1), symlinks y
validación de slug en el adapter (H-M1/M3), ruta `/__no-encontrado` reservada (H-B1).

- `/d/..` y `/d/%2e%2e` no llegan al proxy: el parser URL de `NextRequest`/Next los resuelve a `/`
  (verificado también en unit: `new NextRequest("http://localhost/d/..").nextUrl.pathname === "/"`);
  el resultado es la home 200 sin tarjetas, no un listado de archivos.
- `/d/dossier-demo/` y `/d/zz-invalido/`: Next responde 308 (quita la barra final) antes de la página;
  con `-L` termina en 200 con el contenido esperado.

## Cobertura de los fixes del review

| Fix | Test que lo cubre |
|---|---|
| H1 | `documents.edge.test.ts` · `listDocuments` incluye slugs inválidos |
| H2 | `schema.edge.test.ts` · acepta default derivado cuando select tiene options vacías |
| H3 | `schema.edge.test.ts` · rechaza option con value `all` y valor de faceta `all`; `search.edge.test.ts` · valor real `all` como documentación del centinela |
| M1 | `schema.edge.test.ts` · `__proto__` no declarada + ids/claves reservadas |
| M2 | README de `(dossier)` y README raíz corregidos (sin test) |
| M3 | `documents.edge.test.ts` · directorio con nombre `.json` devuelve `not_found` |
| B1 | `schema.edge.test.ts` · rechaza fechas imposibles |
| B2 | `schema.edge.test.ts` · rechaza `options: []` en segmented y `all_label` en select |
| B3 | `schema.edge.test.ts` · rechaza title solo con espacios |
| B4 | `schema.edge.test.ts` · rechaza ids con espacios o # + acepta `E-01` |
| B5 | `schema.edge.test.ts` · rechaza `http:alert(1)` sin host + normaliza espacios |
| B6 | `components/DossierBrowser.tsx` · mensaje según `items.length` (verificado por build y runtime) |
| B7 | `src/components/hooks/themeProvider.tsx` · defaults por props; `useTheme.tsx` curado (`THEMES` en español) (verificado por typecheck/lint/build y runtime) |
| B8 | `src/app/globals.css` · solo encabezados cortos (verificado por lint y diff de comentarios) |
| H-A1 | `proxy.edge.test.ts` · URI malformado no lanza; runtime `/d/%E0%A4%A` → 404 |
| H-M1 | `documents.edge.test.ts` · symlink no listado, `exists` false, `readRaw` `not_found`; runtime `/d/enlace` → 404 |
| H-M3 | `documents.edge.test.ts` · `exists("")`/`exists("../fuera")` false y `readRaw` `not_found`; `exists.test.ts` · slugs hostiles |
| H-B1 | `proxy.edge.test.ts` · rewrite a `/__no-encontrado`; runtime `/d/no-existe` → 404 con la ruta reservada |
| H-B2..H-B6 | revisión de doc contra código (`README.md`, `src/app/(dossier)/README.md`, `src/components/README.md`) |
| H-B7 | `useTheme` devuelve `null` antes de montar; verificado por typecheck/lint/build y runtime del selector |
| H-M2 | documentado en README raíz y del dominio; sin test automatizado |
| V-M1 | `views.test.ts` · las fichas sin aristas visibles quedan como raíces en la primera columna + `un grafo sin relaciones no deja una columna muerta`; runtime `/d/zz-fix-graph` |
| V-M2 | `views.test.ts` · los hijos salen en el orden del documento y el primero queda arriba; runtime `/d/zz-fix-mindmap` |
| V-M3 | `table-view.test.tsx` · el anexo se muestra sin columna `title`; runtime `/d/zz-fix-temp` |
| V-M4 | `check.test.ts` · dos anexos faltantes dan una sola failure con dos issues; runtime `bun run check` |
| V-B1 | seis Markdown con `tail -c 1` = `0a` (sin test) |
| V-B3 | `extension-route.test.ts` · el anexo se sirve con `frame-ancestors 'self'`; runtime `/e/demo-mapa.html` |
| V-B4 | `schema-v2.test.ts` · una relación a sí misma deja un solo issue en `relations[i].to` |
| V-B5 | `schema-v2.test.ts` · views vacío se rechaza en views + `views.test.ts` · views ausente y lista vacía devuelven cards |

## Qué NO está cubierto

- Renderizado de componentes React (`components/Card.tsx`, `FilterBar.tsx`, `DossierBrowser.tsx`,
  `DossierDocument.tsx`, `DocumentError.tsx`, `ViewSwitcher.tsx` y `components/views/*` salvo
  `TableView`): no hay runner de DOM; `TableView` sí se renderiza con `react-dom/server` en
  `table-view.test.tsx`. El resto se verifica con `bun run build`, la prueba de runtime con `curl`
  y el recorrido manual en navegador de la ronda de vistas.
- La ruta `e/[file]/route.ts`: el `GET` se invoca con un `Request` real en
  `extension-route.test.ts` (cabeceras y 404); el HTML servido por el server real queda para la
  prueba de runtime con `curl`.
- El in-degree de las vistas jerárquicas sólo se prueba con `mindmap` sin `groupBy`; la variante
  `outline` usa la misma rama de código.
- Páginas del dominio (`(dossier)/page.tsx`, `d/[slug]/page.tsx`, 404) y el proxy de punta a punta:
  cubiertos por la verificación manual de runtime con `curl` (tabla arriba), no por tests automatizados
  de HTTP; `proxy.edge.test.ts` invoca `proxy()` directo con `NextRequest`, sin servidor.
- Soft-404 de H-M2 (carrera archivo borrado entre proxy y lectura): la ventana no se puede reproducir
  de forma determinista sin instrumentar el server; queda documentada en README y `bugs.md`.
- `exists`/`readRaw` con symlinks: el test se omite con aviso si el SO no permite `symlinkSync`; en
  Linux corre y verifica `listSlugs`/`exists`/`readRaw`.
- Redirección 308 del trailing slash (`/d/<slug>/` → `/d/<slug>`) y normalización de `/d/..` y
  `/d/%2e%2e` a `/`: comportamiento de Next, verificado a mano, no fijado por test.
- Componentes de `src/components/` (`ThemeSwitcher`, `useTheme`, `themeProvider`): el SSR del botón
  se verifica con `curl`; apertura del menú, clic en cada paleta y persistencia en `localStorage`
  no tienen test automatizado.
- Interacción real de filtros y búsqueda en el navegador: queda para QA exploratorio posterior.
- `read_error` (permisos `EACCES` en `readFile`) y `listDocuments` cuando `readdir` falla con algo
  distinto de `ENOENT` (se re-lanza): las ramas existen en el service y el adapter, sin test que las
  dispare; `EISDIR` cubre el caso de error de `readFile` en el edge test.
- El `read_error` de `FileExtensionRepository` (misma rama sin test que la dispare) y el log
  `[extensions]` de la ruta `/e/[file]`.
- Salida por consola y código de salida de `scripts/check.ts`: se verifica a mano con `bun run check`.
- Límites de tamaño del documento completo (500 fichas recomendadas), longitud de `meta.source`,
  `fields[].value` vacío o array vacío, `chips` vacío: sin regla en el schema.
- Unicode exótico en `normalizeText` (`ß`, `ø`, ligaduras) y orden de `localeCompare` en `facetOptions`
  con valores de distinta caja/acento; BOM UTF-8 (se documenta la limitación, no se corrige).
- Edición concurrente de un archivo mientras el server o `bun run check` lo leen; directorios con
  miles de archivos o JSON muy grandes.
