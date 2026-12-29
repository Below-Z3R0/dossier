# Bugs del tester en contexto cero — `mod/vistas` (dossier.v2)

> Revisión en contexto cero del candidato `mod/vistas`: el tester leyó el código y el contrato sin
> el contexto de la ronda anterior, commiteó sus casos de borde y encontró **dos bugs reales** que
> la ronda previa no había visto. Este archivo documenta ambos con la reproducción exacta, el fix
> aplicado y el test de regresión que los cubre.
>
> Regla de esta revisión: **sólo entra un hallazgo si se reprodujo o se comprobó contra el
> código y el comportamiento real**. Cada uno lleva `archivo:línea`, una reproducción exacta y el
> impacto.
>
> Las líneas citadas son las del commit `23c0513` (punta cuando el tester cortó), que es donde
> estaba el bug; el fix las movió y se indica la línea actual en cada entrada.

## Conteo

**CRÍTICO 0 · ALTO 0 · MEDIO 2 · BAJO 0**

| Severidad | Cantidad | IDs |
|---|---|---|
| CRÍTICO | 0 | — |
| ALTO | 0 | — |
| MEDIO | 2 | T-1, T-2 |
| BAJO | 0 | — |

Ambos bugs están **resueltos** en esta rama.

## Estado del tester

El tester en contexto cero **se cortó por cuota** después de commitear sus tests y antes de
escribir su informe. Quedaron commiteados:

| Commit | Archivo | Qué aporta |
|---|---|---|
| `7ee8afa` | `__tests__/schema-v2.edge.test.ts` | 59 casos de borde del schema v2 |
| `232bb81` | `__tests__/views.edge.test.ts` | 33 casos de borde de los view-models |
| `232bb81` | `__tests__/views-render.test.tsx` | 12 renders SSR de las seis vistas |
| `232bb81` | `__tests__/extensions.edge.test.ts` | 20 casos de borde de anexos y de `/e/[file]` |
| `23c0513` | (los anteriores) | formato Biome |

Ningún test del tester se borró ni se reescribió su intención: sólo se ajustaron las expectativas
que dependían del esquema de claves de columna del tablero (T-1) y se conservaron sus casos.

**Sin otros bugs nuevos en lo revisado.** El resto de lo que el tester dejó es cobertura de borde
que pasó en verde.

---

## MEDIO

### T-1 — La clave de columna del tablero colisiona con el centinela `__sin-valor`

- **Dónde:** `src/app/(dossier)/services/view-models.ts:19` (definición de `SIN_VALOR_KEY`) y
  `src/app/(dossier)/services/view-models.ts:84-96` (`boardColumns`, que usaba el valor crudo de la
  opción como `column.key` y el centinela como clave de la columna de faltantes);
  `src/app/(dossier)/services/view-models.ts:208` (`buildHierarchy`, que comparaba
  `column.key === SIN_VALOR_KEY` para decidir si una columna era la de faltantes);
  `src/app/(dossier)/components/views/BoardView.tsx:28` (`key={column.key}`). Tras el fix, el
  esquema de claves vive en `view-models.ts:59` (`valueColumnKey`) y la decisión por `kind` en
  `view-models.ts:222`.
- **Qué se rompe:** el centinela que marca la columna de faltantes (`__sin-valor`) vive en el mismo
  espacio de nombres que el valor crudo de una opción. Una faceta que declare una opción con el
  valor literal `__sin-valor` produce **dos columnas con la misma clave** (`__sin-valor`): React
  recibe una key duplicada y puede duplicar u omitir una columna al re-renderizar. Peor: como
  `buildHierarchy` decidía "esto es la columna de faltantes" comparando la clave cruda con el
  centinela, tomaba la opción **declarada** por la columna de faltantes y la desarmaba en raíces
  sueltas: el grupo declarado desaparecía y sus fichas quedaban al nivel del raíz.
- **Cómo se reproduce** (funciones puras, sin servidor):
  ```ts
  const facet = {
    id: "plan", label: "Plan", kind: "segmented",
    options: [{ value: "__sin-valor", label: "Sin Plan declarada" }], default: "all",
  };
  const items = [
    { id: "a", title: "A", facets: { plan: "__sin-valor" } },
    { id: "b", title: "B" },
  ];
  boardColumns(items, facet).map((c) => c.key);
  // → ["__sin-valor", "__sin-valor"]   (duplicado)
  buildHierarchy(items, [], { groupBy: "plan", facets: [facet] }).map((n) => n.id);
  // → ["a", "b"]   (el grupo declarado se deshizo; faltaba "group:plan:__sin-valor")
  ```
- **Impacto:** en el tablero, dos columnas con la misma clave React (una duplicada, otra
  potencialmente omitida al re-renderizar) y, en el esquema y el mapa mental, la agrupación por
  faceta se pierde: las fichas de la opción declarada aparecen sueltas en vez de bajo su grupo.
  Sólo se dispara con un valor de opción igual al centinela, que el schema admite.
- **Fix aplicado:** commit `b39b913` (`fix(vistas): T-1 la clave de columna del tablero no colisiona
  con el centinela`). Las columnas de valor llevan ahora la clave namespaced `value:<valor>` y la de
  faltantes conserva `__sin-valor`; `BoardColumn` pasó a ser una unión discriminada con
  `kind: "value" | "missing"` y el campo `value` (el valor crudo), así que `buildHierarchy` decide
  por `kind` y no por igualdad de clave. El id de grupo sigue siendo `group:<facetId>:<valor>`.
- **Test que lo cubre:** `src/app/(dossier)/__tests__/views.bugs.test.tsx` — «T-1 · el centinela no
  colisiona con un valor de opción» (4 tests: claves distintas, etiquetas separadas, jerarquía con
  el grupo declarado y render SSR sin `console.error`).

### T-2 — La lectura de `item.facets` por id de faceta heredado devuelve la función del prototipo

- **Dónde:** `src/app/(dossier)/services/document-filters.ts:29` (`filterItems`) y
  `src/app/(dossier)/services/document-filters.ts:44` (`facetOptions`);
  `src/app/(dossier)/services/view-models.ts:68` (`boardColumns`) y
  `src/app/(dossier)/services/view-models.ts:141` (`tableCell`). Todas leían con
  `item.facets?.[facetId]`. Tras el fix, las cuatro pasan por
  `src/app/(dossier)/services/facet-value.ts:3` (`facetValue`).
- **Qué se rompe:** el schema sólo reserva `__proto__`, `constructor` y `prototype` como ids de
  faceta, así que un id como `toString` o `isPrototypeOf` es **válido** en `dossier.v1` y
  `dossier.v2`. Pero `item.facets?.[facetId]` es una lectura por prototipo: cuando la ficha no tiene
  esa clave propia, devuelve la función heredada de `Object.prototype` en lugar de `undefined`. Esa
  función terminaba como valor de faceta: la columna del tablero se armaba con una función (y no
  con la columna de faltantes que corresponde), la celda de tabla devolvía una función como texto y
  la etiqueta del grupo del esquema salía con la firma de la función.
- **Cómo se reproduce** (funciones puras, sin servidor):
  ```ts
  const facet = { id: "toString", label: "Hereda", kind: "select", options: [], default: "all" };
  const items = [
    { id: "a", title: "A", facets: { otro: "D" } },
    { id: "b", title: "B", facets: { otro: "T" } },
  ];
  boardColumns(items, facet);
  // → 1 columna: key = function toString() { [native code] }
  //              label = function toString() { [native code] }
  //              items = a, b
  //    en vez de la columna de faltantes con las dos fichas
  tableCell(items[0], "facet:toString", [facet]);
  // → { kind: "text", text: function toString() { [native code] } }
  //    en vez de { kind: "empty" }
  buildHierarchy(items, [], { groupBy: "toString", facets: [facet] }).map((n) => n.id);
  // → ["group:toString:function toString() { [native code] }"]
  ```
- **Impacto:** con un id de faceta heredado, el tablero no agrupa por la faceta (la columna «sin
  valor» no aparece), la tabla muestra el texto de una función en vez de una celda vacía y el
  esquema rotula el grupo con la firma de la función. El dato es válido: el bug es la lectura, no
  el contrato, así que **no se cambió la aceptación del schema**.
- **Fix aplicado:** commit `6966d2f` (`fix(vistas): T-2 las facetas se leen por clave propia y no
  heredan del prototipo`). Se agregó `src/app/(dossier)/services/facet-value.ts` con
  `facetValue(item, facetId)`, que lee con `Object.hasOwn(item.facets ?? {}, facetId)` y devuelve
  `undefined` cuando la clave no es propia; las cuatro lecturas de `item.facets` del dominio pasan
  ahora por ese helper (`grep -rn "item.facets" src/` no deja ninguna lectura directa).
- **Test que lo cubre:** `src/app/(dossier)/__tests__/views.bugs.test.tsx` — «T-2 · la lectura de
  facetas no hereda del prototipo» (9 tests: `boardColumns`, `tableCell` con y sin valor propio,
  `buildHierarchy`, `filterItems`, `facetOptions`, el prototipo de `Object` intacto y el schema
  sigue aceptando el id).

---

## Verificación

Corrida final sobre el árbol quieto, desde
`/home/b3low-z3r0/Documents/Github/Dossier/branches/vistas`:

| Comando | Exit |
|---|---|
| `bun run typecheck` | 0 |
| `bun run lint` | 0 |
| `bun run test` | 0 (343 pass, 0 fail, 19 archivos) |
| `bun run build` | 0 |
| `bun run check` | 0 |

Los tests de regresión se verificaron en rojo antes del fix: con `view-models.ts` y `types.ts` de
`23c0513` fallan 2 de los 4 tests de T-1; con las lecturas por prototipo restauradas fallan 5 de
los 9 tests de T-2.
