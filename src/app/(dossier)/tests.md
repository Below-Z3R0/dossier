# Tests — (dossier)

## Cómo correrlos

```bash
bun test                                        # toda la suite (9 archivos, 114 tests; 1 rojo por bug de proxy)
bun test "src/app/(dossier)/__tests__"          # solo este dominio
bun test "src/app/(dossier)/__tests__/check.test.ts"
```

Los tests usan `bun:test`; los de documentos y check crean directorios temporales con `mkdtemp` +
`os.tmpdir()`, limpiados en `afterAll`/`finally`. Solo `documents.test.ts` lee `data/dossier-demo.json`
del proyecto. El service se arma en cada test con `createDocumentsService(new
FileDocumentRepository(dir))`; ningún test toca el disco fuera del `dataDir` inyectado.

## Casos

### `schema.test.ts`

| Test | Qué prueba | Entrada | Salida esperada |
|---|---|---|---|
| acepta el documento demo completo | Esquema completo sobre el ejemplo real | `examples/dossier-demo.json` | `success: true`, 8 items, 3 facetas |
| acepta el ejemplo mínimo | Campos obligatorios sueltos | documento de 2 items | `success: true` |
| rechaza schema desconocido | Literal de versión | `schema: "dossier.v2"` | `success: false` |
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
| `exists` vs archivos reales | Coincidencia con `.json` exacto | mismos archivos | true para `valido`, `Mayus`, `a.b`, `con_underscore`, `roto`; false para `raro` (`.JSON`), `sub` (dir), `notas`, `no-existe` |
| `exists("")` vs `has("")` | Guardia de `isValidSlug` en el service | archivo `data/.json` presente | `exists("")` true; `has("")` false |
| `exists("../fuera")` vs `has("../fuera")` | Escape del dataDir en el puerto vs guardia del service | `fuera.json` en el directorio padre del `dataDir` | `exists` true (NOTA: adapter no valida slug); `has` false |
| `has` coherente con `isValidSlug` | Coherencia puerto/servicio | todos los slugs de `listSlugs` + 14 hostiles | `has(s) === isValidSlug(s) && exists(s)` |
| `has` con JSON roto | `has` no lee contenido | `roto.json` con `{ roto` | true |
| `exists`/`listSlugs` con `dataDir` inexistente | `ENOENT` | ruta ausente | `listSlugs` `[]`, `exists` false |

### `check.test.ts`

| Test | Qué prueba | Entrada | Salida esperada |
|---|---|---|---|
| JSON válido reporta total, valid y documento | Reporte feliz | `ok.json` válido | `total: 1`, `valid: 1`, `failures: []`, `documents: [{ file, title, items: 2 }]` |
| JSON roto da `invalid_json` con el archivo | Error de parseo en reporte | `roto.json` con `{ no es json` | failure con `file: "roto.json"`, `error: "invalid_json"`, `message` no vacío |
| Documento que no valida da `invalid_document` con issues | Path y mensaje de Zod | `schema: "dossier.v2"` + meta sin `lang` | failure `invalid_document` con issues no vacíos; incluye `schema` y `meta.lang` |
| Nombre de archivo inválido da `invalid_slug` | Nombre con mayúscula | `Roto.json` válido por contenido | failure `file: "Roto.json"`, `error: "invalid_slug"`, mensaje con «minúsculas» |
| Directorio inexistente o vacío | Sin documentos ni fallas | ruta ausente y dir vacío | `{ total: 0, valid: 0, documents: [], failures: [] }` |
| Un fallo no impide reportar los demás | Mezcla y no-JSON | `a-ok.json`, `b-roto.json`, `Malo.json`, `notas.txt` | `total: 3`, `valid: 1`, fallas `b-roto.json` (`invalid_json`) y `Malo.json` (`invalid_slug`) |
| Directorio compartido | Válidos y fallas del mismo dir | `valido.json`, `roto.json`, `invalido.json`, `Roto.json` | `total: 4`, `valid: 1`, 3 fallas |

### `exists.test.ts`

| Test | Qué prueba | Entrada | Salida esperada |
|---|---|---|---|
| `exists` con archivo válido | `statSync().isFile()` | `valido.json` | `true` |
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
| URI malformado en `/d/%E0%A4%A` no lanza | **BUG** | `GET /d/%E0%A4%A` | no lanzar; `decodeURIComponent` tira `URIError` → runtime 500 | **rojo** |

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
| `/d/%E0%A4%A` | 404 o 400 | **500 `Internal Server Error`** (BUG) |
| `/d/dossier-demo?x=1` | 200 | 200 (8 cards) |
| `/d/zz-invalido` (`schema: dossier.v2`) | 200 con panel | 200 con «El documento no es válido» |
| `/d/zz-invalido/` | 200 con panel | 308 → `/d/zz-invalido` → 200 con el panel (con `-L`) |

## Rojos y bugs

| Bug | Archivo:línea | Entrada exacta | Observado | Test que lo documenta |
|---|---|---|---|---|
| `decodeURIComponent` sin `try/catch` en el proxy | `src/proxy.ts:12` | `GET /d/%E0%A4%A` | `URIError: URI error` → HTTP 500 `Internal Server Error` | `proxy.edge.test.ts` · «URI malformado en /d/%E0%A4%A no lanza» (**rojo**, queda con comentario de una línea) |

Observaciones no rojas:

- `FileDocumentRepository.ts:42` · `exists(slug)` no valida el slug: con `../fuera` (`fuera.json` en el padre del `dataDir`) devuelve `true` porque `path.join` sale del directorio. No es explotable hoy porque `createDocumentsService.has` cortocircuita con `isValidSlug` antes de llamar a `exists` (y el page también usa `has`). Queda como `NOTA` en `documents.edge.test.ts` y conviene defenderlo también en el adapter.
- `/d/..` y `/d/%2e%2e` no llegan al proxy: el parser URL de `NextRequest`/Next los resuelve a `/` (verificado también en unit: `new NextRequest("http://localhost/d/..").nextUrl.pathname === "/"`); el resultado es la home 200 sin tarjetas, no un listado de archivos.
- `/d/dossier-demo/` y `/d/zz-invalido/`: Next responde 308 (quita la barra final) antes de la página; con `-L` termina en 200 con el contenido esperado.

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

## Qué NO está cubierto

- Renderizado de componentes React (`components/Card.tsx`, `FilterBar.tsx`, `DossierBrowser.tsx`,
  `DossierDocument.tsx`, `DocumentError.tsx`): no hay runner de DOM; se verifica con `bun run build`
  y la prueba de runtime con `curl`.
- Páginas del dominio (`(dossier)/page.tsx`, `d/[slug]/page.tsx`, 404) y el proxy de punta a punta:
  cubiertos por la verificación manual de runtime con `curl` (tabla arriba), no por tests automatizados
  de HTTP; `proxy.edge.test.ts` invoca `proxy()` directo con `NextRequest`, sin servidor.
- Proxy con URI malformado (`/d/%E0%A4%A`): queda **rojo** a propósito en `proxy.edge.test.ts`
  documentando el 500; no hay test de integración que levante el server.
- `FileDocumentRepository.exists` con slug que escapa del `dataDir` (`../fuera`): el puerto devuelve
  `true`; solo lo frena `isValidSlug` en el service (documentado como `NOTA`, sin corregir el adapter).
- Redirección 308 del trailing slash (`/d/<slug>/` → `/d/<slug>`) y normalización de `/d/..` y
  `/d/%2e%2e` a `/`: comportamiento de Next, verificado a mano, no fijado por test.
- Componentes de `src/components/` (`ThemeSwitcher`, `useTheme`, `themeProvider`): el SSR del botón
  se verifica con `curl`; apertura del menú, clic en cada paleta y persistencia en `localStorage`
  no tienen test automatizado.
- Interacción real de filtros y búsqueda en el navegador: queda para QA exploratorio posterior.
- `read_error` (permisos `EACCES` en `readFile`) y `listDocuments` cuando `readdir` falla con algo
  distinto de `ENOENT` (se re-lanza): las ramas existen en el service y el adapter, sin test que las
  dispare; `EISDIR` cubre el caso de error de `readFile` en el edge test.
- Salida por consola y código de salida de `scripts/check.ts`: se verifica a mano con `bun run check`.
- Límites de tamaño del documento completo (500 fichas recomendadas), longitud de `meta.source`,
  `fields[].value` vacío o array vacío, `chips` vacío: sin regla en el schema.
- Unicode exótico en `normalizeText` (`ß`, `ø`, ligaduras) y orden de `localeCompare` en `facetOptions`
  con valores de distinta caja/acento; BOM UTF-8 (se documenta la limitación, no se corrige).
- Edición concurrente de un archivo mientras el server o `bun run check` lo leen; directorios con
  miles de archivos o JSON muy grandes.
