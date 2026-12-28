# Revisión de integridad — `mod/vistas` (dossier.v2) — contexto cero

> Revisión en contexto cero del candidato congelado `mod/vistas` (HEAD `69c205d`, base `ce80750`,
> 16 commits). No se modificó código: este archivo es el único cambio de la ronda.
>
> Regla de esta revisión: **sólo entra un hallazgo si se reprodujo o se comprobó contra el código y
> el comportamiento real**. Cada uno lleva `archivo:línea`, una reproducción exacta y el impacto.

## Conteo

**CRÍTICO 0 · ALTO 0 · MEDIO 5 · BAJO 5**

| Severidad | Cantidad | IDs |
|---|---|---|
| CRÍTICO | 0 | — |
| ALTO | 0 | — |
| MEDIO | 5 | V-M1 … V-M5 |
| BAJO | 5 | V-B1 … V-B5 |

## Verificación base (una sola corrida, desde el worktree)

| Comando | Exit |
|---|---|
| `bun run typecheck` | 0 |
| `bun run lint` | 0 |
| `bun run test` | 0 (191 pass, 0 fail, 12 archivos) |
| `bun run check` | 0 |
| `bun run build` | 0 (extra, para el runtime) |

Áreas revisadas: contrato `dossier.v1`/`dossier.v2` en `schemas.ts` (incluidos `refineCommon`,
`refineV1`, `refineV2` y `findCycle`); servicios y puertos (`documents-service.ts`,
`extensions-service.ts`, `view-models.ts`, `document-filters.ts`, `composition.ts`); adapters fs
(`FileDocumentRepository.ts`, `FileExtensionRepository.ts`); ruta `/e/[file]` y sus cabeceras;
renderer (`DossierBrowser`, `DossierDocument`, `Card`, `ViewSwitcher`, `components/views/*`);
datos (`data/dossier-demo.json`, `examples/dossier-demo.json`, `extensions/demo-mapa.html`);
documentación (`README.md` raíz, `src/app/(dossier)/README.md`, `tests.md`, `docs/README.md`,
`docs/schema.md`, `docs/data/README.md`, `docs/components/README.md`); compatibilidad v1 contra los
documentos reales del repo principal (`argos-backlog.json`, `proyectos-b3l0w.json`).

Método: lectura del diff y del código, probes deterministas sobre las funciones puras
(`view-models.ts`, `schemas.ts`, `documents-service.ts`) y sobre el handler `GET` de `/e/[file]`, y
runtime real con `bun run build` + `PORT=3177 bun run start` (puerto libre; servidor terminado con
`kill $(lsof -ti:3177)`). Los documentos temporales usados (`data/zz-rev-temp*.json`) se borraron:
el worktree queda con un único archivo nuevo.

---

## MEDIO

### V-M1 — El grafo deja una columna muerta y coloca los nodos sin aristas como los más profundos

- **Dónde:** `src/app/(dossier)/services/view-models.ts:350-354` (detección de raíces) y
  `src/app/(dossier)/services/view-models.ts:366-373` (asignación de profundidad).
- **Qué se rompe:** en `buildGraph` una raíz exige *no tener* arista entrante **y tener** saliente
  (`if (hasIncoming.has(item.id) || !hasOutgoing.has(item.id)) continue;`). Una ficha que se queda
  sin aristas visibles (porque el filtro oculta el otro extremo) no entra nunca en el BFS, y al
  final recibe `depth = maxDepth + 1`: se dibuja en la columna **más a la derecha** de todo el
  grafo, como si fuera el nodo más profundo, y deja libre toda la primera columna. Con un filtro
  que oculta *todas* las relaciones, **todos** los nodos quedan en la columna 2 y el lienzo arranca
  con 276 px de espacio muerto a la izquierda.
- **Cómo se reproduce** (función pura, datos reales del demo):
  ```ts
  const demo = JSON.parse(readFileSync("data/dossier-demo.json", "utf8"));
  const visibles = filterItems(demo.items, { fit: "medio" }, ""); // E-02, E-06, E-07
  const g = buildGraph(visibles, demo.relations);
  // g.nodes.map(n => `${n.id}@x=${n.x},d=${n.depth}`)
  // → E-02@x=276,d=1 | E-06@x=276,d=1 | E-07@x=276,d=1
  // g.edges.length === 0 ; g.width === 480 ; margen izquierdo vacío = 276 px
  ```
  En la UI: `/d/dossier-demo` → botón «Grafo» → faceta «Encaje» = `medio`.
- **Impacto:** vista «Grafo» con la mitad del lienzo vacía y las fichas huérfanas dibujadas en el
  nivel más profundo, que no corresponde a ninguna relación. El lector interpreta una jerarquía que
  el JSON no declara.
- **Fix propuesto:** en `buildGraph`, tratar como raíz también a las fichas sin aristas visibles
  (`depth = 0` y, si se quiere, una columna propia «sin relaciones») en vez de asignarles
  `maxDepth + 1`; hoy la línea 351 exige `hasOutgoing` para entrar al BFS.

### V-M2 — El mapa mental dibuja los hermanos al revés que el documento y que su propia lista

- **Dónde:** `src/app/(dossier)/services/view-models.ts:287-299` (asignación de `y` por
  `leafSlot`) sobre el recorrido en pre-orden de `walk` (líneas 263-283).
- **Qué se rompe:** el bucle que reparte los huecos verticales recorre `flat` **al revés**
  (`for (let index = flat.length - 1; index >= 0; index -= 1)`) e incrementa `leafSlot` hacia
  arriba: el último hijo del documento recibe `y = 0` (arriba) y el primero el `y` mayor (abajo).
  El orden visual queda invertido respecto del orden del JSON y respecto de la «Lista equivalente»
  que el propio componente muestra debajo, que sí sale en orden de declaración.
- **Cómo se reproduce** (función pura):
  ```ts
  const items = [{id:"root"},{id:"h1"},{id:"h2"},{id:"h3"}];
  const h = buildHierarchy(items, [{from:"root",to:"h1"},{from:"root",to:"h2"},{from:"root",to:"h3"}], {facets:[]});
  layoutTree(h).nodes.map(n => `${n.id}@y=${n.y}`).sort(...)
  // → h3@y=0, h2@y=112, h1@y=224   (documento: h1, h2, h3)
  // h[0].children.map(c => c.id) → h1, h2, h3   (la lista equivalente, en orden correcto)
  ```
  Con los datos del demo (mapa mental por `fit`): la lista da
  `Alto | Medio | Bajo | Freelance — Landings animadas con Motion` y el dibujo, de arriba hacia
  abajo, da `E-08 (y=0) | Bajo (y=112) | Medio (y=336) | Alto (y=672)`: exactamente el revés.
  Lo mismo pasa en el tablero, que ordena las columnas por declaración (`Desarrollo | Soporte |
  Pasantías | Plan B | Sin Plan`).
- **Impacto:** el orden de lectura visual contradice el orden del JSON y el de la alternativa
  textual de la misma vista (WCAG 1.3.2, «meaningful sequence»): quien lee la lista y quien mira
  el dibujo recorren las ramas en orden inverso.
- **Fix propuesto:** en `layoutTree`, asignar los `leafSlot` recorriendo `flat` en el mismo orden
  que el pre-orden (o asignar `y` a los hijos en orden de declaración y recalcular el padre como
  promedio de sus hijos), de modo que el primer hijo del documento quede arriba.

### V-M3 — En la vista «Tabla» el link del anexo de la ficha desaparece si no hay columna `title`

- **Dónde:** `src/app/(dossier)/components/views/TableView.tsx:48`
  (`{column === "title" && extension ? (<ExtensionLink extension={extension} />) : null}`).
- **Qué se rompe:** el anexo de una ficha (`items[].extension`) sólo se dibuja dentro de la celda
  de la columna `title`. `title` es una columna opcional (`docs/schema.md` §6.1), así que un
  documento `dossier.v2` válido puede declarar una vista de tabla sin ella y el anexo queda
  invisible en esa vista. El README del dominio promete lo contrario: «Una ficha con
  `items[].extension` muestra el link del anexo en las seis vistas»
  (`src/app/(dossier)/README.md:143-144`).
- **Cómo se reproduce** (runtime, build de producción):
  ```json
  { "schema": "dossier.v2", "views": [{ "id": "tabla", "mode": "table",
    "config": { "columns": ["id", "subtitle"] } }],
    "extensions": [{ "id": "demo-mapa", "title": "Mapa de ejemplo", "src": "demo-mapa", "kind": "embed" }],
    "items": [{ "id": "E-05", "title": "Con anexo", "subtitle": "sub", "extension": "demo-mapa" }] }
  ```
  → `GET /d/<slug>` responde 200, la tabla se dibuja con `<th>ID</th><th>Subtítulo</th>` y
  `grep -c "Anexo: Mapa de ejemplo"` sobre el HTML devuelve **0**. Con `columns: ["title", …]` el
  mismo documento sí muestra el link (verificado en `/d/dossier-demo`, que trae `title`).
- **Impacto:** en una de las seis vistas el anexo de la ficha no existe para el lector, sin
  aviso, contra lo que dice la documentación del módulo.
- **Fix propuesto:** sacar el link del anexo de la condición `column === "title"` y colocarlo en
  una celda propia (o como columna fija al final) para que no dependa de las columnas declaradas.

### V-M4 — `bun run check` cuenta una falla por extensión, no por documento: el resumen no cuadra

- **Dónde:** `src/app/(dossier)/services/documents-service.ts:134-149` (una `failure` por extensión
  ausente) y `scripts/check.ts:22`
  (`console.log(`${report.valid} válido(s), ${report.failures.length} con error`)`).
- **Qué se rompe:** `CheckReport.total` cuenta **documentos** (`listed.length`) y `valid` también,
  pero `failures` contiene **una entrada por extensión faltante**. Un documento con dos anexos
  ausentes produce dos `failures`, así que `total ≠ valid + failures.length` y el resumen final
  informa «N con error» contando anexos, no documentos rotos.
- **Cómo se reproduce** (runtime):
  ```json
  // data/zz-rev-temp3.json (temporal, ya borrado)
  { "schema": "dossier.v2", "meta": {"title":"T","lang":"es","generated_at":"2026-11-30"},
    "extensions": [ {"id":"e1","title":"Falta uno","src":"falta-uno","kind":"link"},
                    {"id":"e2","title":"Falta dos","src":"falta-dos","kind":"link"} ],
    "items": [{"id":"a","title":"A"}] }
  ```
  → `bun run check`:
  ```
  ERROR zz-rev-temp3.json — missing_extension: No existe extensions/falta-uno.html
    - extensions.e1.src: Falta extensions/falta-uno.html
  ERROR zz-rev-temp3.json — missing_extension: No existe extensions/falta-dos.html
    - extensions.e2.src: Falta extensions/falta-dos.html
  2 válido(s), 2 con error
  ```
  Hay **1** documento roto y **3** documentos en `data/`: el resumen dice «2 con error» y
  `2 + 2 = 4 ≠ 3 = total`. A nivel de servicio: `report.total = 1`, `report.valid = 0`,
  `report.failures.length = 2`.
- **Impacto:** el conteo agregado del reporte es engañoso: se lee como cantidad de documentos
  cuando son extensiones, y `total` deja de reconciliar con `valid + failures.length`. Quien
  automate el check sobre `CheckReport` no puede derivar cuántos documentos fallaron.
- **Fix propuesto:** agregar al reporte un conteo por documento (p. ej. `documentsWithErrors`) o
  emitir una sola `failure` por documento con las extensiones faltantes listadas en `issues`;
 alternativamente, en `scripts/check.ts`, agrupar las fallas por `file` antes de imprimir el
  resumen.

### V-M5 — La documentación raíz sigue describiendo el contrato `dossier.v1` y lista archivos que el candidato borró

- **Dónde:** `README.md:10`, `:27`, `:43`, `:218`, `:229`, `:233`, `:247`, `:299`;
  `docs/README.md:4`, `:14`, `:32`; y `docs/components/README.md:20`.
- **Qué se rompe:** el candidato introduce `dossier.v2` (vistas, relaciones, anexos), la ruta
  `/e/[file]`, el directorio `extensions/` y borra `src/components/components.ts` (lo renombra a
  `client-components.ts`), pero la documentación principal no se actualizó:
  - `README.md` afirma 13 veces que el contrato es `dossier.v1` y **0** veces `dossier.v2`; la
    línea 10 dice «valida contra `dossier.v1` con Zod», la 43 «Zod `dossier.v1`», la 218
    «schemas.ts validación Zod de dossier.v1», la 247 «schema.md contrato dossier.v1» y la 299
    «bun run check … valida data/*.json contra dossier.v1». No menciona `views`, `extensions`,
    `/e/[file]` ni el directorio `extensions/`.
  - `README.md:233` lista `components.ts barrel de la UI compartida`, archivo que **ya no existe**
    (borrado en este candidato; el barrel real es `src/components/client-components.ts`).
  - `README.md:229` dice «`__tests__/` 9 archivos de test»; en HEAD hay **12**
    (`check`, `documents`, `documents.edge`, `exists`, `extensions`, `proxy.edge`, `schema`,
    `schema.edge`, `schema-v2`, `search`, `search.edge`, `views`).
  - `docs/README.md:14` describe `schema.md` como «contrato dossier.v1» cuando el archivo ya
    documenta `dossier.v1` **y** `dossier.v2` (`docs/schema.md:1`).
- **Cómo se reproduce:** `grep -c "dossier.v2" README.md` → `0`; `grep -n "9 archivos\|components.ts" README.md`
  → líneas 229 y 233; `ls src/components/` → `client-components.ts` (sin `components.ts`);
  `find src -name "*.test.ts*" | wc -l` → `12`.
- **Impacto:** el README es la puerta de entrada del repo público y describe un contrato y un árbol
  de archivos que ya no son los del código: un lector (o el propio agente) que lo siga escribe
  `dossier.v1`, no conoce las vistas ni los anexos, y busca un barrel que no existe.
- **Fix propuesto:** actualizar `README.md` y `docs/README.md` con el contrato `dossier.v2` (vistas,
  relaciones, anexos, ruta `/e/[file]`, directorio `extensions/`), corregir el árbol de archivos
  (`client-components.ts`, `services/view-models.ts`, `services/extensions-service.ts`,
  `ports/extension-repository.ts`, `components/views/`, `components/ViewSwitcher.tsx`,
  `e/[file]/route.ts`, `FileExtensionRepository.ts`) y el conteo de tests (12).

---

## BAJO

### V-B1 — Seis Markdown del candidato pierden el salto de línea final

- **Dónde:** `README.md`, `docs/components/README.md`, `docs/motion/README.md`,
  `src/app/(dossier)/README.md`, `src/app/(dossier)/tests.md`, `src/components/README.md`
  (último byte: `0x2e` en HEAD; era `0x0a` en `ce80750`).
- **Qué se rompe:** el diff del candidato muestra `\ No newline at end of file` en esos seis
  archivos; antes de esta ronda todos terminaban en newline.
- **Cómo se reproduce:** `git show ce80750:README.md | tail -c 1 | xxd -p` → `0a`;
  `tail -c 1 README.md | xxd -p` → `2e`. Ídem para los otros cinco.
- **Impacto:** cosmético, pero ensucia el diff y rompe la convención de fin de línea de los `.md`
  del repo.
- **Fix propuesto:** devolver el salto de línea final a los seis archivos.

### V-B2 — `docs/components/README.md` sigue listando el barrel borrado en el árbol de `src/components/`

- **Dónde:** `docs/components/README.md:20` (`components.ts  barrel: API pública (ThemeSwitcher,
  LazyMotion, domAnimation)`) frente a `docs/components/README.md:44`, que el candidato sí corrigió
  a `client-components.ts`.
- **Qué se reproduce:** `git show ce80750:src/components/components.ts` existe;
  `ls src/components/` en HEAD muestra `client-components.ts` y `scheletons.ts`, sin `components.ts`.
  El mismo archivo queda internamente contradictorio: la línea 44 nombra el barrel nuevo y la 20
  el viejo.
- **Impacto:** cosmético-documental; quien use el árbol de `docs/components/README.md` como mapa
  busca un archivo que no está.
- **Fix propuesto:** en la línea 20, listar `client-components.ts` y `scheletons.ts` como barrels.

### V-B3 — `/e/[file]` se sirve sin `frame-ancestors` ni `X-Frame-Options`

- **Dónde:** `src/app/(dossier)/e/[file]/route.ts:7-12` (constante `SECURITY_HEADERS`) y
  `src/app/(dossier)/e/[file]/route.ts:37-43` (respuesta 200).
- **Qué se rompe:** las cabeceras de aislamiento son `Content-Security-Policy: sandbox
  allow-scripts allow-popups allow-forms`, `X-Content-Type-Options: nosniff`, `Cache-Control:
  no-store` y `Referrer-Policy: no-referrer`; falta restringir **quién puede embeber el anexo**.
  La propia investigación del proyecto (`docs/research/visualizacion-datos.md` §9.2 y §10.3)
  pide «`frame-ancestors` acotado al propio dominio» para el anexo y lista el clickjacking como
  vector. Hoy cualquier origen puede embeber `/e/<src>.html`.
- **Cómo se reproduce** (runtime, `PORT=3177`):
  ```
  curl -s -D - -o /dev/null http://localhost:3177/e/demo-mapa.html
  → cache-control: no-store
    content-security-policy: sandbox allow-scripts allow-popups allow-forms
    content-type: text/html; charset=utf-8
    referrer-policy: no-referrer
    x-content-type-options: nosniff
  ```
  No hay `frame-ancestors` ni `x-frame-options`.
- **Impacto:** acotado — el anexo se sirve en origen opaco (`sandbox` sin `allow-same-origin`), así
  que no alcanza cookies ni storage de la app; el riesgo real es que un tercero pueda encuadrar el
  anexo (clickjacking sobre su propio contenido) y el banner de aislamiento queda incompleto
  respecto de la investigación.
- **Fix propuesto:** añadir `Content-Security-Policy: …; frame-ancestors 'self'` (o
  `X-Frame-Options: SAMEORIGIN`) a `SECURITY_HEADERS` en `e/[file]/route.ts`.

### V-B4 — Una relación `from === to` emite dos issues en el mismo `path`

- **Dónde:** `src/app/(dossier)/schemas.ts:568-574` (relación a la misma ficha) y
  `src/app/(dossier)/schemas.ts:587-594` (detección de ciclos).
- **Qué se rompe:** el `self-loop` dispara las dos reglas y el autor recibe dos mensajes en
  `relations.0.to`, uno de los cuales («Las relaciones forman un ciclo») es redundante: una
  relación a sí misma ya es un ciclo.
- **Cómo se reproduce:**
  ```ts
  documentSchema.safeParse({ schema:"dossier.v2", meta:{title:"T",lang:"es",generated_at:"2026-11-30"},
    items:[{id:"a",title:"A"},{id:"b",title:"B"}],
    relations:[{from:"a",to:"a"}], views:[{id:"m",mode:"mindmap"}] });
  // → relations.0.to: "Una relación no puede apuntar a la misma ficha"
  // → relations.0.to: "Las relaciones forman un ciclo"
  ```
  (El ciclo de 2 y el de 3 nodos se detectan correctamente; el diamante `a→b, a→c, b→d, c→d` **no**
  se reporta como ciclo, sólo como in-degree > 1, que es lo esperado por el contrato.)
- **Impacto:** cosmético en el reporte de errores; dos mensajes por un único error.
- **Fix propuesto:** en `refineV2`, omitir el mensaje de ciclo cuando `relation.from === relation.to`
  (o excluir los self-loops de la entrada de `findCycle`).

### V-B5 — `views: []` es inválido para el schema, pero el contrato y los tests lo contemplan

- **Dónde:** `src/app/(dossier)/schemas.ts:689-691` (`views: z.array(viewSchema).min(1, …)`) frente
  a `src/app/(dossier)/services/view-models.ts:42-45` (`resolveViews` con rama `views.length === 0`)
  y al test «sin vistas devuelve la vista cards» de `src/app/(dossier)/__tests__/views.test.ts`
  (que afirma `resolveViews` con `undefined` **y** con `[]`).
- **Qué se rompe:** el contrato de la investigación (`docs/research/visualizacion-datos.md` §8.3,
  «Modo por defecto y migración») fija «`views` ausente ⇒ cards» y §10.2 lo expresa como «si no
  está (o está vacío), el documento se muestra en cards». El schema rechaza `views: []`
  («La lista de vistas necesita al menos una vista»), de modo que la rama de `resolveViews` para
  el array vacío es código muerto y el test verifica un estado que el contrato no admite.
- **Cómo se reproduce:**
  ```ts
  documentSchema.safeParse({ schema:"dossier.v2", meta:{title:"T",lang:"es",generated_at:"2026-11-30"},
    items:[{id:"a",title:"A"}], views:[] });
  // → success:false, path=[views], "La lista de vistas necesita al menos una vista"
  ```
  `resolveViews([])` sí devuelve `[{id:"cards",mode:"cards"}]`, rama a la que el schema nunca deja
  llegar.
- **Impacto:** bajo y de contrato: el autor que escriba `views: []` recibe un rechazo en lugar del
  fallback documentado, y el tests.md afirma una cobertura que el contrato real no tiene.
- **Fix propuesto:** decidir una sola regla y alinearla — si el fallback a cards es lo que se
  quiere, permitir `views: []` en el schema (o quitar `.min(1)`); si lo que se quiere es exigir al
  menos una vista, sacar la rama `views.length === 0` de `resolveViews` y ajustar el test.

---

## Lo que sí se verificó y no es hallazgo

- **Compatibilidad `dossier.v1`:** `argos-backlog.json` y `proyectos-b3l0w.json` (v1, repo
  principal) validan contra el schema actual (`safeParse(...).success === true`), igual que el
  `dossier-demo.json` v1 de la base.
- **Rechazo de los campos de v2 en un documento v1:** `views`, `relations`, `extensions` y
  `items[].extension` se rechazan con el path exacto (`views`, `relations`, `extensions`,
  `items.0.extension`) y el mensaje que pide `dossier.v2`; un `schema` desconocido se rechaza en
  `schema`.
- **Ciclo y grafo:** ciclo de 2 y de 3 nodos detectados; el diamante no se marca como ciclo.
  In-degree > 1 rechazado sólo cuando hay vista jerárquica **sin** `groupBy`, como dice el
  contrato.
- **Rutas y adjuntos:** `/e/demo-mapa.html` responde 200 con
  `content-security-policy: sandbox allow-scripts allow-popups allow-forms`,
  `x-content-type-options: nosniff`, `cache-control: no-store`, `referrer-policy: no-referrer` y
  `content-type: text/html; charset=utf-8`; `demo-mapa.HTML`, `nope.html`,
  `../data/dossier-demo.json` y `demo-mapa.html%00` responden 404, y lo mismo por HTTP
  (`--path-as-is`) con `%2e%2e%2f` y `../`. El `src` del schema (`/^[a-z0-9-]+$/`) y el patrón de
  la ruta (`/^([a-z0-9-]+)\.html$/`) coinciden.
- **XSS:** no hay `dangerouslySetInnerHTML` en el dominio; el único script inline del repo es el
  anti-FOUC de `src/app/layout.tsx`, con constante propia. Todo el texto del JSON sale como texto de
  React, y el `iframe` del anexo usa `sandbox="allow-scripts allow-popups allow-forms"` sin
  `allow-same-origin`.
- **README del dominio:** las 29 filas de la tabla «## Archivos» coinciden con `wc -l` real de cada
  archivo (`schemas.ts` 709, `types.ts` 249, `view-models.ts` 430, `documents-service.ts` 175,
  `e/[file]/route.ts` 44, `FileExtensionRepository.ts` 73, etc.) y `tests.md` declara 12 archivos /
  191 tests, que es lo que corre la suite.
- **Tono y limpieza:** sin `transition-all`, sin colores hardcodeados en el código de la app, sin
  `any`; los imports del barrel viejo (`@/components/components`) no quedan en el árbol.

## Pendientes / no revisado

- Recorrido de la interacción de filtros y búsqueda en navegador con teclado y lector de pantalla
  (la verificación de filtros se hizo a nivel de función y por HTTP, no con un lector real).
- Carga y comportamiento con documentos grandes (miles de fichas) y con SVG de grafo/mapa mental
  muy anchos: no se midió el costo de render de `layoutTree`/`buildGraph` con cientos de nodos.
- `read_error` del adapter de anexos (permisos `EACCES`) y el log `[extensions]`: ramas sin
  disparar.
- Emparejamiento entre `src/app/(dossier)/bugs.md` (registro de la ronda anterior) y este archivo:
  este documento no fusiona sus hallazgos con los de aquella ronda, por pedido de la revisión.
- Fase 3 (migrar la ronda 6) y fase 4 (layouts `table`/`timeline` adicionales) del plan: fuera del
  alcance de este candidato.
