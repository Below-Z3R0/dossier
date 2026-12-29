# Bugs y refactors — (dossier)

## Hallazgos abiertos

Estado tras las rondas de fixes del review de integridad en contexto cero, del tester en contexto
cero sobre `dossier.v2` y de la ronda de cierre del tester sobre las vistas. Los hallazgos de las
cuatro rondas (H-*, V-* y T-*) están resueltos y registrados en `## Resueltos`. Queda **H-M2** como
MEDIO conocido, aceptado y documentado.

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

## Resueltos

### V-M1 — El grafo dejaba una columna muerta y colocaba los nodos sin aristas como los más profundos (MEDIO)

- **Causa:** en `buildGraph` una raíz exigía *no tener* arista entrante **y tener** saliente. Una
  ficha sin aristas visibles (porque el filtro oculta el otro extremo) no entraba nunca al BFS y
  recibía `depth = maxDepth + 1`: quedaba en la columna más a la derecha del lienzo y dejaba libre
  toda la primera columna.
- **Comportamiento anterior:** con un filtro que ocultaba todas las relaciones, los tres nodos
  quedaban en `x = 276` con `depth = 1` y el lienzo arrancaba con 276 px de espacio muerto a la
  izquierda; el lector veía una jerarquía que el JSON no declara.
- **Comportamiento nuevo:** una raíz es toda ficha sin arista entrante; las fichas sin aristas
  visibles quedan en la primera columna como raíces y el grafo normaliza la profundidad mínima a 0,
  así que no queda ninguna columna muerta.
- **Fix:** commit `2d3bc3f` (`fix(vistas): raíces sin aristas en el grafo y orden del documento en
  el árbol`), en `src/app/(dossier)/services/view-models.ts` (`buildGraph`).
- **Test que lo cubre:** `__tests__/views.test.ts` · «las fichas sin aristas visibles quedan como
  raíces en la primera columna» y «un grafo sin relaciones no deja una columna muerta»; runtime
  `/d/zz-fix-graph` (verificado en la ronda de fixes, tabla en `tests.md`).

### V-M2 — El mapa mental dibujaba los hermanos al revés que el documento y que su lista (MEDIO)

- **Causa:** el reparto vertical de `layoutTree` recorría la lista aplanada **al revés** e
  incrementaba el contador hacia arriba: el último hijo del documento recibía `y = 0` (arriba) y el
  primero el `y` mayor (abajo).
- **Comportamiento anterior:** el orden visual quedaba invertido respecto del orden del JSON y
  respecto de la «Lista equivalente» que el propio componente muestra debajo: quien leía la lista y
  quien miraba el dibujo recorren las ramas en orden inverso (WCAG 1.3.2).
- **Comportamiento nuevo:** las filas se reparten en el orden del pre-orden (el primer hijo del
  documento queda arriba) y el padre se centra entre sus hijos.
- **Fix:** commit `2d3bc3f`, en `src/app/(dossier)/services/view-models.ts` (`layoutTree`).
- **Test que lo cubre:** `__tests__/views.test.ts` · «los hijos salen en el orden del documento y el
  primero queda arriba»; runtime `/d/zz-fix-mindmap` (`H1` en `top: 0px`, `H2` en `top: 112px`,
  `H3` en `top: 224px`).

### V-M3 — En la vista «Tabla» el link del anexo de la ficha desaparecía si no había columna `title` (MEDIO)

- **Causa:** el anexo de una ficha (`items[].extension`) se dibujaba sólo dentro de la celda de la
  columna `title`, que es una columna opcional.
- **Comportamiento anterior:** un documento v2 válido con una vista de tabla sin columna `title`
  mostraba la tabla sin el anexo: en una de las seis vistas el anexo no existía para el lector, sin
  aviso y contra lo que decía la documentación del módulo.
- **Comportamiento nuevo:** el anexo va en una columna fija final «Anexo», que sólo aparece si
  alguna ficha visible tiene anexo; el link no se duplica en la celda de título y la fila sin anexo
  deja la celda vacía.
- **Fix:** commit `3f59698` (`fix(vistas): columna de anexo fija en la tabla`), en
  `src/app/(dossier)/components/views/TableView.tsx`.
- **Test que lo cubre:** `__tests__/table-view.test.tsx` (5 casos: el anexo se muestra sin columna
  `title`, la cabecera aparece una sola vez, no se duplica, la columna es condicional y la celda
  vacía muestra «—»); runtime `/d/zz-fix-temp`.

### V-M4 — `bun run check` contaba una falla por extensión, no por documento (MEDIO)

- **Causa:** `checkData` armaba una `failure` por cada extensión ausente, mientras `total` y
  `valid` contaban documentos.
- **Comportamiento anterior:** un documento con dos anexos ausentes producía dos `failures`, así que
  `total ≠ valid + failures.length` y el resumen final informaba «N con error» contando anexos en
  vez de documentos rotos.
- **Comportamiento nuevo:** hay **a lo sumo una failure por documento**: el mensaje es «Falta
  extensions/<src>.html» (o «Faltan N anexos: …») y lleva un issue por anexo faltante, con el path
  `extensions.<id>.src`. El documento no se cuenta como válido.
- **Fix:** commit `68c9ac8` (`fix(vistas): una failure por documento en checkData`), en
  `src/app/(dossier)/services/documents-service.ts` (`checkData`).
- **Test que lo cubre:** `__tests__/check.test.ts` · «Dos anexos faltantes dan una sola failure con
  dos issues»; runtime `bun run check`.

### V-M5 — La documentación raíz seguía describiendo el contrato `dossier.v1` y listaba archivos borrados (MEDIO)

- **Causa:** el candidato introdujo `dossier.v2` (vistas, relaciones, anexos), la ruta `/e/[file]`,
  el directorio `extensions/` y borró `src/components/components.ts` (lo renombró a
  `client-components.ts`), sin actualizar la documentación principal.
- **Comportamiento anterior:** el README raíz afirmaba que el contrato era `dossier.v1` (0
  menciones de `dossier.v2`), listaba el barrel borrado `components.ts` y decía «9 archivos de
  test» cuando había 19; `docs/README.md` describía `schema.md` como «contrato dossier.v1» y
  `docs/components/README.md:20` seguía nombrando el barrel viejo en su árbol.
- **Comportamiento nuevo:** el README raíz describe `dossier.v1`/`dossier.v2`, las seis vistas, las
  relaciones, los anexos, la ruta `/e/<src>.html`, el directorio `extensions/` y los barrels reales
  (`client-components.ts` y `scheletons.ts`), con el árbol y el conteo de tests reales; `docs/README.md`
  suma los módulos `views/` y `extensions/` y las decisiones nuevas; el árbol de
  `docs/components/README.md` lista los dos barrels.
- **Fix:** commit `2fa7fc1` (`docs(v2): README raiz y docs/README al dia con dossier.v2, vistas y
  anexos`) sobre `README.md`, `docs/README.md`, `docs/components/README.md` y
  `docs/decisions/module-architecture.md`.
- **Test que lo cubre:** revisión de doc contra código (documentación, sin test automatizado):
  `grep -c "dossier.v2" README.md` deja de dar 0, `ls src/components/` muestra los dos barrels y
  `bun test` reporta 343 tests en 19 archivos.

### V-B1 — Seis Markdown perdían el salto de línea final (BAJO)

- **Causa:** el diff del candidato mostraba `\ No newline at end of file` en seis archivos.
- **Comportamiento anterior:** `README.md`, `docs/components/README.md`, `docs/motion/README.md`,
  `src/app/(dossier)/README.md`, `src/app/(dossier)/tests.md` y `src/components/README.md`
  terminaban en `0x2e` en vez de `0x0a`.
- **Comportamiento nuevo:** los seis vuelven a terminar con salto de línea.
- **Fix:** commit `1106a08` (`fix(vistas): salto de línea final en los seis Markdown`).
- **Test que lo cubre:** `tail -c 1 <archivo> | xxd -p` devuelve `0a` en los seis (sin test
  automatizado).

### V-B2 — `docs/components/README.md` listaba el barrel borrado en el árbol (BAJO)

- **Causa:** la línea 20 del archivo mostraba `components.ts  barrel: API pública (ThemeSwitcher,
  LazyMotion, domAnimation)`, un archivo que ya no existe, mientras la línea 44 sí nombraba
  `client-components.ts`: el documento quedaba internamente contradictorio.
- **Comportamiento anterior:** quien usara ese árbol como mapa buscaba un archivo que no estaba.
- **Comportamiento nuevo:** el árbol lista `client-components.ts` (UI cliente) y `scheletons.ts`
  (skeletons), que son los dos barrels reales.
- **Fix:** commit `2fa7fc1`, en `docs/components/README.md`.
- **Test que lo cubre:** `ls src/components/` contra el árbol del documento (sin test automatizado).

### V-B3 — `/e/[file]` se servía sin `frame-ancestors` (BAJO)

- **Causa:** las cabeceras de aislamiento eran `Content-Security-Policy: sandbox allow-scripts
  allow-popups allow-forms`, `X-Content-Type-Options: nosniff`, `Cache-Control: no-store` y
  `Referrer-Policy: no-referrer`; faltaba restringir quién podía embeber el anexo.
- **Comportamiento anterior:** cualquier origen podía encuadrar `/e/<src>.html` (clickjacking sobre
  su propio contenido), y el banner de aislamiento quedaba incompleto.
- **Comportamiento nuevo:** la CSP suma `frame-ancestors 'self'`: sólo el propio dominio puede
  encuadrar el anexo.
- **Fix:** commit `686c23c` (`fix(vistas): frame-ancestors en la cabecera CSP del anexo`), en
  `src/app/(dossier)/e/[file]/route.ts` (`SECURITY_HEADERS`).
- **Test que lo cubre:** `__tests__/extension-route.test.ts` · «el anexo se sirve con
  `frame-ancestors 'self'`»; runtime `/e/demo-mapa.html`.

### V-B4 — Una relación `from === to` emitía dos issues en el mismo `path` (BAJO)

- **Causa:** el self-loop disparaba las dos reglas: la de «no puede apuntar a la misma ficha» y la
  de detección de ciclos.
- **Comportamiento anterior:** el autor recibía dos mensajes en `relations.0.to`, uno redundante.
- **Comportamiento nuevo:** `findCycle` excluye los self-loops de su entrada, así que la relación a
  sí misma deja un único issue en `relations[i].to`.
- **Fix:** commit `f2e57fb` (`fix(vistas): self-loop sin issue de ciclo y contrato de views vacío`),
  en `src/app/(dossier)/schemas.ts` (`findCycle`).
- **Test que lo cubre:** `__tests__/schema-v2.test.ts` · «una relación a sí misma deja un solo issue
  en `relations[i].to`».

### V-B5 — `views: []` era inválido para el schema, pero el contrato y los tests lo contemplaban (BAJO)

- **Causa:** el schema exige al menos una vista (`views: z.array(viewSchema).min(1)`), pero
  `resolveViews` tenía una rama para el array vacío y el test afirmaba ese comportamiento.
- **Comportamiento anterior:** el autor que escribiera `views: []` recibía un rechazo en lugar del
  fallback documentado, y el test verificaba un estado que el contrato real no admitía.
- **Comportamiento nuevo:** se alinearon las tres piezas: el schema sigue exigiendo al menos una
  vista, `resolveViews` conserva la rama vacía **como defensa del prop opcional** (si no hay
  `views`, el documento se muestra en fichas) y el test se renombró para decir exactamente eso.
- **Fix:** commit `f2e57fb`, en `src/app/(dossier)/schemas.ts` (sin cambios: el contrato ya era
  «al menos una vista») y en `__tests__/views.test.ts` (nombre del caso) más `docs/schema.md` y
  `README.md` del dominio.
- **Test que lo cubre:** `__tests__/schema-v2.test.ts` · «views vacío» (issue en `views`) y
  `__tests__/views.test.ts` · «views ausente y lista vacía devuelven cards como defensa del prop
  opcional».

### T-1 — La clave de columna del tablero colisionaba con el centinela `__sin-valor` (MEDIO)

- **Causa:** el centinela que marca la columna de faltantes (`__sin-valor`) vivía en el mismo
  espacio de nombres que el valor crudo de una opción. Una faceta que declarara una opción con el
  valor literal `__sin-valor` producía **dos columnas con la misma clave** (React recibe una key
  duplicada) y `buildHierarchy` tomaba la opción declarada por la columna de faltantes y la
  desarmaba en raíces sueltas.
- **Comportamiento anterior:** `boardColumns` devolvía `["__sin-valor", "__sin-valor"]`; el grupo
  declarado desaparecía de la jerarquía y sus fichas quedaban sueltas en el raíz.
- **Comportamiento nuevo:** las columnas de valor llevan la clave namespaced `value:<valor>` y la de
  faltantes conserva `__sin-valor`; `BoardColumn` pasó a ser una unión discriminada con
  `kind: "value" | "missing"` y el campo `value` (el valor crudo), así que `buildHierarchy` decide
  por `kind` y no por igualdad de clave. El id de grupo sigue siendo `group:<facetId>:<valor>`.
- **Fix:** commit `b39b913` (`fix(vistas): T-1 la clave de columna del tablero no colisiona con el
  centinela`), en `src/app/(dossier)/services/view-models.ts` y `types.ts`.
- **Test que lo cubre:** `__tests__/views.bugs.test.tsx` — «T-1 · el centinela no colisiona con un
  valor de opción» (4 casos: claves distintas, etiquetas separadas, jerarquía con el grupo
  declarado y render SSR sin `console.error`).

### T-2 — La lectura de `item.facets` por id de faceta heredado devolvía la función del prototipo (MEDIO)

- **Causa:** el schema sólo reserva `__proto__`, `constructor` y `prototype` como ids de faceta, así
  que un id como `toString` es válido. Pero `item.facets?.[facetId]` es una lectura por prototipo:
  cuando la ficha no tiene esa clave propia, devuelve la función heredada de `Object.prototype` en
  lugar de `undefined`. Esa función terminaba como valor de faceta: la columna del tablero se armaba
  con una función, la celda de tabla devolvía una función como texto y la etiqueta del grupo salía
  con la firma de la función.
- **Comportamiento anterior:** `boardColumns` devolvía una columna con `key` y `label` =
  `function toString() { [native code] }`; `tableCell` devolvía `{ kind: "text", text: function … }`;
  `buildHierarchy` rotulaba el grupo con la firma de la función.
- **Comportamiento nuevo:** `facetValue` lee con `Object.hasOwn` y devuelve `undefined` cuando la
  clave no es propia; las cuatro lecturas de `item.facets` del dominio pasan por ese helper. **No
  se cambió la aceptación del schema**: el bug era la lectura, no el contrato, así que un id de
  faceta heredado sigue siendo válido.
- **Fix:** commit `6966d2f` (`fix(vistas): T-2 las facetas se leen por clave propia y no heredan
  del prototipo`), con el módulo nuevo `src/app/(dossier)/services/facet-value.ts`.
- **Test que lo cubre:** `__tests__/views.bugs.test.tsx` — «T-2 · la lectura de facetas no hereda
  del prototipo» (9 casos: `boardColumns`, `tableCell` con y sin valor propio, `buildHierarchy`,
  `filterItems`, `facetOptions`, el prototipo de `Object` intacto y el schema sigue aceptando el
  id).

### T-3 — Un `default` de faceta que ningún ítem lleva dejaba el documento vacío al abrirlo (ALTO)

- **Causa:** `DossierBrowser` sembraba el estado inicial de filtros con `facet.default` sin
  verificarlo contra los ítems, y `filterItems` aplica el valor como igualdad estricta: un valor
  que nadie lleva dejaba la lista vacía. El schema sólo valida que `default` esté entre las
  `options` declaradas, no que algún ítem lo lleve.
- **Comportamiento anterior:** un documento `dossier.v2` **válido según el schema y aceptado por
  `bun run check`** se renderizaba completamente vacío en la primera carga: la barra de filtros
  marcaba la opción sin ítems como activa (`aria-pressed="true"`), el contador decía «0 de N
  fichas» y el cuerpo mostraba «Ninguna ficha coincide con los filtros.» — un mensaje que culpa
  al lector por un filtro que él no tocó. Con `kind: "select"` y `options: []` (opciones
  derivadas) el fallo era peor: el `default` no aparecía ni como opción del desplegable, así que
  el `<select>` se renderizaba con un value sin `<option selected>` y no había forma de volver al
  valor que sí correspondía a un ítem.
- **Comportamiento nuevo:** `initialFacetSelection(facets, items)` devuelve, por faceta,
  `facet.default` **sólo si algún ítem lleva ese valor propio** en `item.facets[facet.id]` (leído
  con `facetValue`, sin acceso directo al objeto), y `"all"` en caso contrario. `DossierBrowser` usa
  ese helper en el `useState` inicial: el documento abre con todas sus fichas y la barra queda en
  «Todos». **No se endureció el contrato**: un `default` sin ítems sigue siendo un documento
  válido y `bun run check` lo acepta; no es un error de validación.
- **Fix:** commit `60a1eb9` (`fix(vistas): T-3 el default de faceta sólo aplica si algún ítem lo
  lleva`), en `src/app/(dossier)/services/document-filters.ts` (helper nuevo) y
  `src/app/(dossier)/components/DossierBrowser.tsx` (estado inicial).
- **Test que lo cubre:** `__tests__/views.default-facet.edge.test.tsx` — «T-3 · initialFacetSelection»
  (8 casos: default presente, ausente, `"all"`, sin fichas, opciones derivadas presentes y
  ausentes, id de faceta heredado y prototipo intacto) y «T-3 · el navegador abre el documento con
  todas sus fichas» (3 casos: el schema sigue aceptando el documento, el SSR muestra «2 de 2
  fichas» sin el mensaje de filtros y el desplegable derivado arranca en «Todos»).

### T-4 — La vista jerárquica dejaba grupos vacíos cuando la faceta de agrupación tenía opciones sin ítems (BAJO)

- **Causa:** en la rama `groupBy` de `buildHierarchy` se creaba un nodo raíz por cada **opción
  declarada** de la faceta, aunque ninguna ficha visible la llevara; el nodo llevaba el rótulo de
  la opción y el subtítulo «0 fichas», y en el mapa mental ocupaba una caja con su `<svg>` y su
  posición. El caso más visible era el filtrado: al filtrar por otra faceta, las opciones de la
  faceta de agrupación quedaban vacías y sus grupos sobrevivían con «0 fichas».
- **Comportamiento anterior:** `buildHierarchy` devolvía `["group:plan:D", "group:plan:T"]` con
  `group:plan:D` sin hijos y «0 fichas» como primer `<li>` del esquema.
- **Comportamiento nuevo:** la rama `groupBy` descarta las columnas con `column.items.length === 0`:
  la jerarquía tiene **un grupo por cada valor con fichas visibles**. Las fichas sin valor de esa
  faceta siguen saliendo como raíces sueltas (columna `missing`, que ya emitía los ítems
  directamente). El tablero no cambia: conserva la columna declarada aunque esté vacía.
- **Fix:** commit `ca3826c` (`fix(vistas): T-4 la jerarquia con groupBy no crea grupos vacios`), en
  `src/app/(dossier)/services/view-models.ts` (`buildHierarchy`).
- **Test que lo cubre:** `__tests__/views.group.edge.test.tsx` — «T-4 · la jerarquía con groupBy no
  deja grupos vacíos» (4 casos: la jerarquía, el esquema y el mapa mental sin grupo vacío, y las
  fichas sin valor como raíces sueltas) y `__tests__/views-hierarchy.edge.test.ts` — el caso
  «con groupBy y items filtrados no aparecen grupos vacíos» (ajustado: la opción `D` sin fichas
  ya no crea grupo) más tres regresiones nuevas.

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
- **Comportamiento nuevo:** `## Archivos` lista solo los archivos de producción del dominio con
  `wc -l` real, y los tests viven en `tests.md`. `src/components/README.md` también queda solo con
  producción (sin fila de `README.md`), con `wc -l` verificados.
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

### H1 — `listDocuments` ocultaba los `.json` con slug inválido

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
  `fit`; documento `dossier.v2` con seis vistas, cinco relaciones y un anexo).
- `read_error` e `invalid_json` devuelven mensaje genérico al usuario; el detalle crudo va a
  `console.error("[documents] ...", detail)` en el server. Los `issues` de Zod siguen visibles.
- Adapter: `lstatSync().isFile()` en `exists` y pre-check en `readRaw` (symlinks rechazados);
  `isValidSlug` en `exists`/`readRaw`; `listSlugs` con `Dirent.isFile()`.
- Anexos: el `src` se valida con `/^[a-z0-9-]+$/` en el service, en el adapter y en la ruta; el
  adapter verifica contención dentro de `extensions/` y exige archivo regular.
- Proxy: `decodeURIComponent` en `try/catch` con rewrite a `/__no-encontrado`; la ruta existe en
  `src/app/__no-encontrado/page.tsx` y llama a `notFound()`.
- Suite: 26 archivos, 400 tests, 0 fail; `bun run typecheck`, `bun run lint`, `bun run build` y
  `bun run check` en 0. Sin push ni merge.
