# Tests — (dossier)

## Cómo correrlos

```bash
bun test                                        # toda la suite (26 archivos, 400 tests)
bun test "src/app/(dossier)/__tests__"          # solo este dominio
bun test "src/app/(dossier)/__tests__/check.test.ts"
```

Los tests usan `bun:test`; los de documentos, check y extensiones crean directorios temporales con
`mkdtemp` + `os.tmpdir()`, limpiados en `afterAll`/`finally`. Los de `read_error` usan `chmod 000`
sobre un archivo temporal y restauran los permisos antes de borrar el directorio; si el proceso
corre como root, esos casos se saltan (el SO no da `EACCES`). Solo `documents.test.ts` lee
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

### `schema-v2.edge.test.ts`

59 tests de borde del schema `dossier.v2` en contexto cero (escritos por el tester).

| Test | Qué prueba | Entrada | Salida esperada |
|---|---|---|---|
| longitudes límite de los campos nuevos (10) | Límites inclusivos y exclusivos de `views[].title` (60), `extensions[].title` (80), `extensions[].caption` (200) y `relations[].label` (60) | strings del largo máximo y del largo máximo + 1 | `success: true` en el límite; issue en `views.0.title`, `extensions.0.title`, `extensions.0.caption` o `relations.0.label` al pasarlo |
| el título de vista con espacios alrededor se recorta y sigue siendo válido | Trim de los campos nuevos | `"   Vista   "` | `success: true` con el título recortado |
| la etiqueta de relación con espacios se recorta | Trim de `relations[].label` | `"  etiqueta  "` | `success: true` con la etiqueta recortada |
| HTML, unicode y emoji (5) | El schema no filtra HTML (lo escapa el renderer) y el patrón de id no admite emoji | `<script>` en título/descripción, emoji en `items[].id` y en un valor de opción | HTML y emoji en texto: `success: true`; emoji en id: issue en `items.0.id` |
| ids reservados (6) | `RESERVED_KEYS` (`__proto__`, `constructor`, `prototype`) en id de vista, id de faceta y clave de faceta de un item | id/clave reservados | issue en `views.0.id`, `facets.0.id` o `items.0.facets.__proto__`; el prototipo global queda intacto |
| config por modo (5) | `board` y `table` exigen `config`; `outline`, `graph` (con relaciones) y `cards` no | vista sin `config` | issue en `views.0.config` para board y table; `success: true` para las otras |
| facetas select sin opciones (3) | `options: []` en `select` acepta cualquier valor y admite `groupBy` | faceta `select` derivada | `success: true`; `groupBy` con id reservado: issue en `views.0.config.groupBy` |
| columnas de tabla al borde (8) | `field:` sin etiqueta, con espacios o con etiqueta inexistente se rechazan; `field:` con espacios en la etiqueta se acepta; `facet:` con id reservado o inexistente se rechaza; columnas duplicadas | columnas hostiles de `views[].config.columns` | issue en `views.0.config.columns.0` o en el índice de la repetida |
| muchas vistas y defaults (4) | veinte vistas distintas se aceptan; tres `default: true` o tres ids repetidos se rechazan; `default: false` no cuenta como default duplicado | 20 y 3 vistas | `success: true` para las distintas; issue en `views.1.default`, `views.2.default` o `views.2.id` |
| relaciones al borde (7) | Ciclo de tres nodos se rechaza; el diamante es válido con `graph` y se rechaza con `mindmap`/`outline` sin `groupBy`, y se acepta si la vista jerárquica agrupa por faceta; `graph` con `relations: []` se rechaza; una relación invertida no es ciclo | grafos con diamante y ciclo | issue en `relations.2.to`, `relations.3.to` o `views.0.mode` según el caso |
| extensiones al borde (8) | `src` con mayúsculas, barra, punto, espacios o guion bajo se rechaza; `kind` desconocido se rechaza; `items[].extension` a una extensión no declarada se rechaza; una extensión sin `src` se rechaza | extensión hostil | issue en `extensions.0.src`, `extensions.0.kind` o `items.0.extension` |
| documentos de ejemplo (3) | Un `dossier.v1` completo de ejemplo, un `dossier.v2` mínimo con una vista `cards` y un `dossier.v2` con `items: []` se aceptan | documentos de ejemplo | `success: true` en los tres |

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

### `extensions.edge.test.ts`

20 tests de borde del repositorio de anexos y de la ruta `/e/[file]` (escritos por el tester).

| Test | Qué prueba | Entrada | Salida esperada |
|---|---|---|---|
| src inválidos en `FileExtensionRepository` (10) | El patrón `/^[a-z0-9-]+\.html$/` y la política de no seguir symlinks | src con mayúsculas, punto, guion bajo, vacío, espacios, codificado en porcentaje o barra; symlink; directorio `.html` | `exists` false y `readHtml` `not_found` en todos; `exists` coincide con `readHtml` en cada src |
| ruta `/e/[file]` (8) | El `GET` con un `Request` real sirve el anexo con las cabeceras de aislamiento exactas y responde 404 ante nombre inexistente, traversal con puntos, traversal codificado, mayúsculas, extensión distinta de `.html`, null byte y nombre vacío | `GET /e/<src>.html` | 200 con `content-security-policy: sandbox allow-scripts allow-popups allow-forms`, `x-content-type-options: nosniff`, `cache-control: no-store` y `referrer-policy: no-referrer`; 404 en los casos hostiles |
| `checkData` con anexos faltantes (2) | Un anexo faltante da una failure por documento, con o sin `extensionExists` | dos documentos, uno con anexo ausente | dos failures, una por documento; sin `extensionExists` los documentos con extensiones siguen siendo válidos |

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
| usa las opciones declaradas con su label | Orden y etiqueta del tablero | faceta con opciones | claves `value:D`/`value:T`, label «Desarrollo» |
| una faceta sin opciones deriva los valores presentes | Derivación por primer valor visto | faceta `select` sin opciones | claves `value:B`/`value:A` en orden de aparición, label = valor |
| los items sin valor van a una columna final | Bucket `__sin-valor` | ficha sin la faceta | última columna, label «Sin Plan», kind `missing` |
| un valor fuera de las opciones va al final con su valor | Valor desconocido | `plan: "Z"` | columna `value:Z` al final, label `Z` |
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

### `views.edge.test.ts`

33 tests de borde de los view-models puros (escritos por el tester).

| Test | Qué prueba | Entrada | Salida esperada |
|---|---|---|---|
| `boardColumns` al borde (7) | Sin faceta no hay columnas; con items vacíos salen las declaradas vacías; una faceta sin opciones deriva los valores por orden de aparición; un valor repetido acumula en una sola columna; un valor fuera de las opciones va al final con su label; la columna sin valor va al final con el label de la faceta; no muta el array de items | facetas e items de borde | `[]`, `value:D`/`value:T`, `value:D`/`value:T`/`__sin-valor`, una columna por valor, `value:Z`, kind `missing` con label «Sin Plan» y el array intacto |
| `tableCell` al borde (7) | Fields vacíos o con label duplicado, links/badges/chips vacíos, field con arreglo, field con string vacío, faceta no declarada con valor y `columnLabel` | fichas de borde | `{ kind: "empty" }`, el primer field duplicado, el arreglo unido con coma, el valor crudo y los labels de faceta y campo |
| `buildHierarchy` al borde (6) | `groupBy` con faceta sin opciones agrupa por valor presente; los items sin valor quedan como raíces hoja; una arista cuyo extremo no está en los items se descarta; sin relaciones queda un bosque plano; con relaciones los huérfanos quedan como raíces; una cadena profunda anida los descendientes | items y relaciones de borde | `group:plan:D`, `group:plan:T` y la ficha suelta; raíces esperadas; descendientes anidados |
| `layoutTree` al borde (5) | Un solo nodo da una columna; los ids repetidos se desambiguan con sufijo; con 30 nodos no hay coordenadas no finitas ni ids repetidos; el layout es determinista; el ancho crece con la profundidad y el alto con las hojas | bosques de 1, 2 y 30 nodos | `x`/`y` finitos, ids únicos, dos llamadas idénticas y ancho/alto según la profundidad y las hojas |
| `buildGraph` al borde (5) | Las aristas con extremos invisibles se descartan; una cadena de dos nodos va a columnas contiguas; los nodos aislados quedan en la primera columna; un ciclo no cuelga la profundidad; el label de la arista se conserva | relaciones y nodos de borde | aristas filtradas, `depth` creciente, sin NaN y `edges[0].label` intacto |
| filtro y vista juntos (3) | Al filtrar desaparece la arista cuyo extremo salió; el grafo filtrado no muestra aristas con extremos ausentes; el filtro por texto deja las fichas que coinciden | items filtrados | jerarquía sin hijos, grafo sin aristas y la ficha que coincide |

### `views-render.test.tsx`

12 tests de render SSR de las seis vistas con `react-dom/server` (escritos por el tester).

| Test | Qué prueba | Entrada | Salida esperada |
|---|---|---|---|
| `CardsView` (2) | Escapa el HTML del título y del resumen y muestra el enlace del anexo de la ficha | item con `<script>`, `<img onerror>` e `<iframe>` y `extension` | `&lt;script&gt;` y `&lt;img`, sin `<script>`/`<iframe>`/`<img`; «Anexo: Mapa de ejemplo» y `href="/e/demo-mapa.html"` |
| `BoardView` (2) | Agrupa por la faceta y escapa el texto; avisa cuando la faceta de agrupación no existe | items con faceta `plan` y `groupBy` inexistente | `aria-label="Desarrollo"` y `aria-label="Soporte"` con el HTML escapado; «no declara una faceta válida» |
| `TableView` (2) | Emite tabla con `caption`, `th scope="col"` y anexo; escapa el HTML dentro de la celda | columnas `id`, `title`, `facet:plan`, `field:Publicado` | `<table>`, `<caption>Tabla</caption>`, `<th scope="col">`, el anexo y `&lt;script&gt;` |
| `OutlineView` (1) | Lista la jerarquía y escapa el texto | item hostil con relación | `aria-label="Esquema"` y `&lt;script&gt;` |
| `MindMapView` (2) | Dibuja el SVG decorativo y la lista equivalente; no falla con items vacíos ni sin relaciones | dos items con relación | `<svg>`, `aria-hidden="true"`, `focusable="false"`, `<details>`, «Lista equivalente»; sin excepción en los bordes |
| `GraphView` (2) | Dibuja el SVG decorativo y la lista equivalente con la etiqueta de la arista; no falla con items vacíos ni sin relaciones | dos items con relación etiquetada | `<svg>`, `aria-hidden="true"`, `<details>`, «Lista equivalente», «similar»; sin excepción en los bordes |
| las seis vistas del demo v2 se renderizan sin lanzar | Todas las vistas del demo | items, facetas y relaciones del demo | ninguna lanza |

### `views.bugs.test.tsx`

13 tests de regresión de los dos bugs que encontró el tester en contexto cero (T-1 y T-2).

| Test | Qué prueba | Entrada | Salida esperada |
|---|---|---|---|
| T-1 · una opción con el valor del centinela da dos claves distintas | El centinela `__sin-valor` no puede ser también el valor de una opción | faceta `plan` con opción `{ value: "__sin-valor" }` y fichas `a` (con valor) y `b` (sin valor) | dos columnas con claves `value:__sin-valor` y `__sin-valor`, sin repetir |
| T-1 · la opción declarada conserva su etiqueta y la ficha sin valor va aparte | La opción declarada y la columna de faltantes no se confunden | las mismas facetas y fichas | label «Sin Plan declarada» con la ficha `a`; label «Sin Plan» con la ficha `b` |
| T-1 · la jerarquía agrupa la opción declarada y suelta la ficha sin valor | `buildHierarchy` decide por `kind`, no por igualdad de clave | `groupBy: "plan"` con la opción `__sin-valor` | raíces `group:plan:__sin-valor` (con la ficha `a` de hija) y `b` suelta |
| T-1 · el tablero renderiza las dos columnas sin error en consola | `BoardView` usa la clave como key React y no repite | render SSR de `BoardView` | sin `console.error`; dos `<section>` con `aria-label="Sin Plan declarada"` y `aria-label="Sin Plan"` |
| T-2 · una faceta con id heredado manda todo a la columna sin valor | Un id de faceta que existe en `Object.prototype` no se lee por prototipo | faceta `toString` y fichas sin la clave propia | una sola columna, kind `missing`, label «Sin Hereda», con las dos fichas |
| T-2 · una ficha con la faceta propia se agrupa por su valor | La clave propia manda sobre la heredada | faceta `toString` y una ficha con `facets: { toString: "X" }` | columnas kind `value` (valor `X`, con esa ficha) y `missing` (con las otras dos) |
| T-2 · la celda de una faceta heredada queda vacía sin valor propio | `tableCell` de `facet:toString` no devuelve la función heredada | ficha sin la clave propia | `{ kind: "empty" }` |
| T-2 · la celda de una faceta heredada con valor propio devuelve el valor | La clave propia sí se lee | ficha con `facets: { toString: "X" }` | `{ kind: "text", text: "X" }` |
| T-2 · la jerarquía no usa la función heredada como etiqueta | `buildHierarchy` no etiqueta con una función | `groupBy: "toString"` | raíces `a` y `b`, todas con label string y ningún id con «function» |
| T-2 · el filtro con all incluye todo y con un valor excluye las faltantes | `filterItems` compara contra el valor propio | `{ toString: "all" }`, `{ toString: "D" }` y una ficha con valor propio `D` | las dos fichas con `all`; ninguna con `D`; sólo la ficha con valor propio con `D` |
| T-2 · las opciones derivadas no toman la función heredada por valor | `facetOptions` deriva sólo de claves propias | faceta `toString` sin opciones | `[]` sin fichas con valor; `[{ value: "X", label: "X" }]` con una ficha con valor propio |
| T-2 · el prototipo de Object queda intacto | La corrección no muta `Object.prototype` | — | `Object.prototype.toString` sigue siendo la función y devuelve `[object Object]` |
| T-2 · el schema sigue aceptando un id de faceta heredado | La aceptación del schema no cambia: el bug era la lectura, no el contrato | documento v2 con faceta `toString` | `success: true` |


### `views-hierarchy.edge.test.ts`

16 tests de borde de las vistas jerárquicas: `groupBy` contra relaciones, in-degree y nodos
filtrados (escritos por el tester de cierre).

| Test | Qué prueba | Entrada | Salida esperada |
|---|---|---|---|
| in-degree según la vista declarada (7) | El schema admits in-degree 2 sólo si **toda** vista jerárquica trae `groupBy` | `outline`/`mindmap` con y sin `groupBy`, y `graph` solo | `success: true` con `groupBy`; issue en `relations.1.to` sin `groupBy`; `graph` solo acepta; una sola vista jerárquica sin `groupBy` rechaza el documento entero |
| `buildHierarchy` con `groupBy` y con relaciones (9) | La rama de agrupación ignora las relaciones; sin `groupBy` manda el árbol; las opciones sin fichas no crean grupo | items, relaciones y facetas de borde | raíces `group:plan:D`/`group:plan:T` + la ficha sin valor como raíz hoja; la cadena `a → b → c` anida; un `groupBy` inexistente cae al árbol por relaciones; los items filtrados dejan sólo el grupo con fichas («1 ficha») y sin «0 fichas»; sin fichas visibles no queda ningún grupo; las fichas sin valor siguen como raíces sueltas; el layout no deja aristas fantasma |

### `views.default-facet.edge.test.tsx`

11 tests de regresión de T-3: el `default` de una faceta sólo se aplica si algún ítem lo lleva.

| Test | Qué prueba | Entrada | Salida esperada |
|---|---|---|---|
| `initialFacetSelection` (8) | El helper puro que arma la selección inicial | facetas `segmented`, `select` con `options: []`, faceta con id heredado y un id `constructor` | default presente → ese valor; default ausente → `all`; default `all` → `all`; sin fichas → `all`; default derivado presente → ese valor; default derivado ausente → `all`; id heredado → sólo el valor propio; la selección no hereda de `Object.prototype` |
| el navegador abre el documento con todas sus fichas (3) | El SSR de `DossierBrowser` con un `default` sin ítems | documento v2 con `default: "Z"` e ítems `D`/`T`, y el caso `select` con `options: []` | el schema sigue aceptando el documento; «2 de 2 fichas» sin «Ninguna ficha coincide con los filtros.»; el desplegable derivado arranca en «Todos» y no ofrece `<option value="alto">` |

### `views.group.edge.test.tsx`

4 tests de regresión de T-4: la jerarquía con `groupBy` no deja grupos vacíos.

| Test | Qué prueba | Entrada | Salida esperada |
|---|---|---|---|
| una opción sin fichas no crea grupo | `buildHierarchy` descarta la columna vacía | faceta con opciones `D`/`T` y un ítem `T` | raíces `["group:plan:T"]` |
| el esquema no renderiza el grupo vacío | `OutlineView` con `groupBy` | un ítem `T` | sin «Desarrollo» ni «0 fichas»; con «Soporte» y «1 ficha» |
| el mapa mental no dibuja la caja del grupo vacío | `MindMapView` con `groupBy` | un ítem `T` | sin «Desarrollo» ni «0 fichas»; con «Soporte» |
| las fichas sin valor de faceta siguen como raíces sueltas | La columna `missing` de la jerarquía | un ítem sin la faceta | la ficha suelta en el esquema, sin «0 fichas» ni «Sin Plan» |

### `extensions-read-error.test.ts`

5 tests de la rama `read_error` de anexos: EACCES real con `chmod 000` en un `mkdtemp` de `/tmp`.

| Test | Qué prueba | Entrada | Salida esperada |
|---|---|---|---|
| un archivo sin permiso de lectura devuelve `read_error` con detalle | `readFile` con `EACCES` | `chmod 000` sobre `bloqueado.html` | `{ ok: false, error: "read_error", detail }` con `EACCES` en el detalle |
| `exists` sigue siendo `true` con el archivo sin permiso | `lstat` no necesita permiso de lectura | el mismo archivo | `true` |
| el service propaga `read_error` sin convertirlo en `not_found` | El service no degrada el error | `createExtensionsService(repo).read("bloqueado")` | `error: "read_error"` |
| un src inválido sigue devolviendo `not_found` | La guarda del service | `"no-existe"`, `"Grafico_1"` | `not_found` |
| la ruta `/e/[file]` responde 500 y loguea `[extensions]` | La rama 500 de la ruta, con un subproceso `bun` que importa la ruta con el `cwd` en el `mkdtemp` | anexo con `chmod 000` | 500 con cuerpo «No se pudo leer la extensión» y un único error en consola con `[extensions]` y el nombre del archivo |

### `extensions-render.test.tsx`

5 tests de render SSR de los anexos con `react-dom/server` (escritos por el tester de cierre).

| Test | Qué prueba | Entrada | Salida esperada |
|---|---|---|---|
| `kind embed` renderiza el iframe con su sandbox y el link | El anexo embebido | extensión `kind: "embed"` | `src="/e/demo-mapa.html"`, `sandbox="allow-scripts allow-popups allow-forms"`, «Ver Mapa», «Abrir en pestaña nueva», `target="_blank"` y `rel="noopener noreferrer"` |
| `kind link` renderiza el link pero ningún iframe | El anexo de sólo enlace | extensión `kind: "link"` | `href="/e/demo-mapa.html"` y «Abrir en pestaña nueva»; sin `<iframe>` ni «Ver Mapa» |
| sin extensiones no se renderiza la sección de anexos | La sección condicional | documento sin `extensions` | sin `aria-label="Anexos"` ni `<iframe>` |
| la ficha con anexo muestra el enlace del anexo | El link por ficha | ficha con `extension` | «Anexo: Mapa» |
| el texto de la extensión se escapa en el título y el epígrafe | El renderer escapa | `<script>` en el título, `<img onerror>` en el epígrafe | `&lt;script&gt;` y `&lt;img src=x onerror=alert(2)&gt;`; sin `<script>` ni `<img` |

### `filters-views.edge.test.tsx`

12 tests del flujo de filtros + vistas, con lógica pura y SSR de `DossierBrowser` (escritos por el
tester de cierre).

| Test | Qué prueba | Entrada | Salida esperada |
|---|---|---|---|
| el filtro se aplica antes de cada vista (10) | `filterItems` antes de `boardColumns`, `tableCell`, `buildHierarchy`, `layoutTree` y `buildGraph` | items, facetas y relaciones de borde | la columna declarada queda vacía sin inventar la de faltantes; la celda de una faceta ausente queda vacía; esquema, mapa mental y grafo descartan las aristas con un extremo invisible; con `all` las aristas se conservan; una búsqueda sin coincidencias deja la lista vacía |
| estado vacío en SSR (3) | Los dos mensajes del estado vacío y el conteo | `DossierBrowser` con items vacíos, con dos facetas cuyos defaults no coinciden y con el default que sí casa | «Este documento no tiene fichas.»; «Ninguna ficha coincide con los filtros.» con «0 de 4 fichas»; con el default que sí casa, «1 de 4 fichas» y una sola ficha |

### `documents-read-error.test.ts`

4 tests de la rama `read_error` de documentos (EACCES real con `chmod 000`).

| Test | Qué prueba | Entrada | Salida esperada |
|---|---|---|---|
| `readRaw` devuelve `read_error` con el detalle del SO | `readFile` con `EACCES` | `chmod 000` sobre `bloqueado.json` | `error: "read_error"` con `EACCES` en el detalle |
| `readDocument` traduce el fallo y loguea `[documents]` | El service y su log | el mismo archivo | `error: "read_error"`, mensaje con `data/bloqueado.json` y un error de consola con `[documents]` |
| `checkData` reporta el documento con error `read_error` | El reporte | el mismo archivo | `total: 1`, `valid: 0`, una failure `bloqueado.json` con `error: "read_error"` |
| `listSlugs` relanza el error cuando `readdir` falla con `EACCES` | La rama que no es `ENOENT` | directorio con `chmod 000` | lanza con `code === "EACCES"` |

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


### Ronda de cierre (tema, anexos y filtros)

`bun run build` (exit 0, `ƒ /`, `ƒ /d/[slug]`, `ƒ /e/[file]`, `ƒ Proxy (Middleware)`) +
`PORT=3242 bun run start` sobre el worktree; `curl` sin pipes; servidor terminado con
`kill $(lsof -ti:3242)`; `data/` quedó con sólo `dossier-demo.json`.

| URL | Esperado | Real |
|---|---|---|
| `/` | 200 | 200 |
| `/d/dossier-demo` | 200, 8 cards | 200, 8 `data-slot="card"` |
| `/e/demo-mapa.html` | 200 con las cinco cabeceras de aislamiento | 200, `content-security-policy: sandbox allow-scripts allow-popups allow-forms; frame-ancestors 'self'`, `x-content-type-options: nosniff`, `cache-control: no-store`, `referrer-policy: no-referrer`, `content-type: text/html; charset=utf-8` |
| `/e/demo-mapa.html` con `chmod 000` sobre el anexo | 500 con el cuerpo «No se pudo leer la extensión» | 500, `content-type: text/plain;charset=UTF-8`, cuerpo «No se pudo leer la extensión»; permisos restaurados a 644 |
| `/d/zz-default-vacio` (ficha temporal, `default` de faceta sin ítems) | 200 | 200 con «Ninguna ficha coincide con los filtros.» y «0 de 2 fichas» (bug T-3 reproducido en runtime; corregido después, ver `bugs.md`) |

### Ronda de cierre de T-3 y T-4 (fixes)

`bun run build` (exit 0) + `PORT=3261 bun run start` sobre el worktree; `curl` sin pipes; servidor
terminado con `kill`; documento temporal `data/zz-default-vacio.json` borrado (`data/` quedó con
sólo `dossier-demo.json`).

| URL | Esperado | Real |
|---|---|---|
| `/d/zz-default-vacio` (fichas, `default: "Z"` sin ítems `Z`) | 200 con todas las fichas | 200, «2 de 2 fichas», sin «Ninguna ficha coincide con los filtros.», `aria-pressed="true"` en «Todos» y en «Fichas» (T-3) |
| `/d/zz-default-vacio` (esquema por `plan`, `default: "D"`) | 200 sin grupo vacío | 200, el esquema lista sólo el grupo «Desarrollo — 1 ficha» con «Ficha A»; sin «Soporte», sin «0 fichas» (T-4) |
| `/d/zz-default-vacio` (mapa mental por `plan`, `default: "D"`) | 200 sin caja vacía | 200, `svg width="504"`, 2 nodos (grupo y ficha), 0 apariciones de «0 fichas» (T-4) |

Theming `next-themes` sobre el HTML servido (`/`, build de producción):

| Qué | Esperado | Real |
|---|---|---|
| script anti-FOUC propio en `<head>` | ninguno | ninguno: los `<script>` del `<head>` son todos externos (`src`) |
| `ANTI_FOUC_SCRIPT` en el HTML | ausente | ausente en `/` y en `/d/dossier-demo` |
| `<script>` inline de `next-themes` | dentro de `<body>` | dentro de `<body>` (después de `</head>`), con `("class","theme","rosepine-dark",null,["light","dark","rosepine-dark","rosepine-light"],null,false,true)` |
| `defaultTheme` | `rosepine-dark` | `rosepine-dark` |
| `enableSystem` | `false` | `false` |
| paletas | 4 | `["light","dark","rosepine-dark","rosepine-light"]` |
| `/` y `/d/dossier-demo` | 200 | 200 en ambos |
| botones del conmutador | los seis | «Fichas», «Tablero», «Tabla», «Esquema», «Mapa mental», «Grafo» |
| anexo raíz | `<iframe>` con sandbox | `<iframe src="/e/demo-mapa.html" sandbox="allow-scripts allow-popups allow-forms">` y «Abrir en pestaña nueva» |
| anexo de una ficha | link «Anexo: …» | «Anexo: Mapa de ejemplo» |

## Bugs y observaciones abiertas

Sin rojos en la suite. El tester en contexto cero dejó dos bugs (T-1 y T-2) documentados en
`bugs.md`, ambos corregidos con tests de regresión en `views.bugs.test.tsx`. La ronda de cierre
(`test/vistas-cierre`) encontró dos bugs más (T-3 y T-4), también corregidos y registrados en
`bugs.md` con sus tests de regresión (`views.default-facet.edge.test.tsx` y
`views.group.edge.test.tsx`). Queda abierto H-M2 (MEDIO aceptado y documentado, sin cambio de
código).

- **T-3 (ALTO) — un `default` de faceta que ningún ítem lleva dejaba el documento vacío al abrirlo:**
  corregido con `initialFacetSelection` (`services/document-filters.ts`), que sólo aplica el
  `default` si algún ítem lleva ese valor; el contrato del schema no cambia (el documento sigue
  siendo válido) y la app arranca en «Todos» cuando el default no casa. Verificado en runtime
  (`/d/zz-default-vacio` → 200 con «2 de 2 fichas»).
- **T-4 (BAJO) — la vista jerárquica dejaba grupos vacíos:** corregido en la rama `groupBy` de
  `buildHierarchy`, que descarta las columnas sin fichas; las fichas sin valor de la faceta
  siguen como raíces sueltas y el tablero conserva su columna declarada vacía. Verificado en
  runtime (esquema y mapa mental sin «0 fichas» ni caja vacía).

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
| T-1 | `views.bugs.test.tsx` · el centinela `__sin-valor` no colisiona con un valor de opción (columnas, jerarquía y render SSR sin `console.error`) |
| T-2 | `views.bugs.test.tsx` · la lectura de facetas no hereda del prototipo (`boardColumns`, `tableCell`, `buildHierarchy`, `filterItems`, `facetOptions` y el schema sigue aceptando el id) |
| T-3 | `views.default-facet.edge.test.tsx` · `initialFacetSelection` (default presente, ausente, `all`, derivado, id heredado) y el SSR de `DossierBrowser` con un `default` sin ítems |
| T-4 | `views.group.edge.test.tsx` · la jerarquía, el esquema y el mapa mental sin grupo vacío; `views-hierarchy.edge.test.ts` · «con groupBy y items filtrados no aparecen grupos vacíos» |

## Qué NO está cubierto

- Renderizado de componentes React (`components/Card.tsx`, `FilterBar.tsx`, `DossierBrowser.tsx`,
  `DossierDocument.tsx`, `DocumentError.tsx`, `ViewSwitcher.tsx`): no hay runner de DOM. Las seis
  vistas de `components/views/*` sí se renderizan con `react-dom/server` (`renderToStaticMarkup`)
  en `table-view.test.tsx`, `views-render.test.tsx`, `views.bugs.test.tsx`,
  `views.default-facet.edge.test.tsx` y `views.group.edge.test.tsx`; `DossierBrowser` se renderiza
  igual en `filters-views.edge.test.tsx` y `views.default-facet.edge.test.tsx`; lo que no hay es
  interacción (eventos, `useState`, hydration). El resto se verifica con `bun run build`, la
  prueba de runtime con `curl` y el recorrido manual en navegador de la ronda de vistas.
- La ruta `e/[file]/route.ts`: el `GET` se invoca con un `Request` real en
  `extension-route.test.ts` (cabeceras y 404); el HTML servido por el server real queda para la
  prueba de runtime con `curl`.
- El in-degree de las vistas jerárquicas está probado con `outline` y con `mindmap`, con y sin
  `groupBy` (`views-hierarchy.edge.test.ts`).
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
  y el script inline de `next-themes` se verifican con `curl` sobre el build (ver «Ronda de cierre»);
  apertura del menú, clic en cada paleta y persistencia en `localStorage` no tienen test automatizado.
- Interacción real de filtros y búsqueda en el navegador: queda para QA exploratorio posterior.
- `read_error` de documentos y de anexos: cubierto con EACCES real (`chmod 000`) en
  `documents-read-error.test.ts` y `extensions-read-error.test.ts`; `listDocuments` con `readdir`
  fallando con algo distinto de `ENOENT` se verifica con el relanzamiento de `EACCES`.
- Salida por consola y código de salida de `scripts/check.ts`: se verifica a mano con `bun run check`.
- Límites de tamaño del documento completo (500 fichas recomendadas), longitud de `meta.source`,
  `fields[].value` vacío o array vacío, `chips` vacío: sin regla en el schema.
- Unicode exótico en `normalizeText` (`ß`, `ø`, ligaduras) y orden de `localeCompare` en `facetOptions`
  con valores de distinta caja/acento; BOM UTF-8 (se documenta la limitación, no se corrige).
- Edición concurrente de un archivo mientras el server o `bun run check` lo leen; directorios con
  miles de archivos o JSON muy grandes.
