---
type: guide
status: active
created: 2026-12-29
tags: [views, vistas, dossier-v2, relaciones, accesibilidad]
---

# Vistas

Las vistas son las lentes que el lector puede aplicar a un mismo documento. Un documento
`dossier.v2` las declara en la raíz, en `views[]`; la app las renderiza con seis componentes puros y
un conmutador. El contrato completo está en [`../schema.md`](../schema.md) (§6 a §7); este documento
explica cómo se implementan.

## Qué son

Una vista es una forma de mostrar las mismas fichas. No duplica datos ni agrega campos: cambia la
presentación. El patrón es el de Airtable, Notion y Linear —pocas vistas curadas, todas sobre los
mismos datos—, y sale de la investigación del proyecto
(`docs/research/visualizacion-datos.md` §2, §8 y §10).

La configuración es **referencial**, no embebida: una vista nombra la faceta que agrupa o los campos
que muestra, no copia sus valores. Por eso cambiar un dato no rompe una vista.

## El contrato `views[]`

```json
{
  "views": [
    { "id": "fichas", "mode": "cards", "default": true },
    { "id": "tablero", "mode": "board", "config": { "groupBy": "plan" } },
    { "id": "tabla", "mode": "table", "config": { "columns": ["title", "facet:plan"] } }
  ]
}
```

| Campo | Regla |
|---|---|
| `id` | Único; mismo patrón que las fichas (`/^[A-Za-z0-9_-]+$/`) |
| `mode` | `cards`, `board`, `table`, `outline`, `mindmap` o `graph` |
| `title` | Opcional; etiqueta visible (≤ 60). Sin él se usa el label del modo |
| `default` | Opcional; **a lo sumo una** vista puede ser `default: true` |
| `config` | Objeto según el `mode` (ver abajo) |

Los labels por defecto de cada modo están en `VIEW_MODE_LABELS`
(`src/app/(dossier)/services/view-models.ts`): Fichas, Tablero, Tabla, Esquema, Mapa mental, Grafo.

### `config` por modo

| Modo | `config` | Reglas |
|---|---|---|
| `cards` | — | No admite `config` |
| `board` | `{ "groupBy": "<id de faceta>" }` | `groupBy` obligatorio y debe ser una faceta declarada |
| `table` | `{ "columns": ["<columna>", …] }` | Al menos una columna, sin duplicadas |
| `outline` | `{ "groupBy": "<id de faceta>" }` | Opcional |
| `mindmap` | `{ "groupBy": "<id de faceta>" }` | Opcional |
| `graph` | `{ "labelEdges": true }` | Opcional |

Columnas válidas de `table`: los campos base de la ficha (`id`, `title`, `subtitle`, `badges`,
`chips`, `summary`, `links`), `facet:<id>` (una faceta declarada) y `field:<label>` (un `label`
presente en `fields[]` de al menos una ficha).

### `relations[]`

Las relaciones son aristas entre fichas: `{ "from": "<id>", "to": "<id>", "label": "<texto>" }`
(etiqueta opcional, ≤ 60). Reglas: `from` y `to` existen en `items[].id`, `from` no puede ser igual
a `to`, no se repite el par `(from, to)` y el conjunto no puede formar un ciclo.

Las relaciones alimentan el esquema, el mapa mental y el grafo. El esquema y el mapa mental pueden
agrupar por faceta en su lugar (`config.groupBy`); cuando no hay `groupBy`, usan las relaciones como
jerarquía padre-hijo.

Cuando una vista jerárquica usa `groupBy`, la jerarquía crea **un grupo por cada valor con fichas
visibles**: una opción declarada que ninguna ficha visible lleva no genera grupo (ni nodo «0
fichas» en el esquema, ni caja vacía en el mapa mental). Las fichas sin valor de esa faceta quedan
como raíces sueltas. El tablero no cambia: conserva la columna declarada aunque esté vacía.

## Validación

`src/app/(dossier)/schemas.ts` valida la forma con `z.discriminatedUnion("mode", …)` y las
referencias cruzadas en el `superRefine` de v2 (`refineV2`). El issue reporta siempre el `path`
exacto del campo:

| Qué se comprueba | Dónde |
|---|---|
| `mode` desconocido | `views[i].mode` |
| `config` con forma inválida o inexistente | `views[i].config` |
| `groupBy` que no nombra una faceta declarada | `views[i].config.groupBy` |
| Columna `facet:` o `field:` que no existe en el documento | `views[i].config.columns[j]` |
| Columna duplicada | `views[i].config.columns[j]` |
| Más de una vista con `default: true` | `views[i].default` |
| Id de vista duplicado | `views[i].id` |
| Vista `graph` sin relaciones | `views[i].mode` |
| Relación a una ficha inexistente | `relations[i].from` / `relations[i].to` |
| Relación a sí misma, par duplicado o ciclo | `relations[i].to` |
| Más de una relación entrante en una vista jerárquica sin `groupBy` | `relations[i].to` |
| `views` vacío | `views` |

Un documento `dossier.v1` que traiga `views` o `relations` se rechaza en ese campo, con un mensaje
que pide `dossier.v2`.

## Cómo se renderiza

1. `DossierDocument` (server) pasa `views`, `relations` y `extensions` al islote `DossierBrowser`.
2. `resolveViews(views)` devuelve la lista declarada o, si no hay, `[{ id: "cards", mode: "cards" }]`
   (la defensa del prop opcional). `resolveActiveViewId(views)` elige la vista con `default: true`,
   si no la primera, si no `cards`.
3. `DossierBrowser` (el único islote con estado) guarda la vista activa y dibuja el `ViewSwitcher`:
   un `<fieldset aria-label="Vista">` con un `<button aria-pressed>` por vista. Si hay una sola vista,
   el conmutador no se dibuja.
4. La vista activa se renderiza con los ítems **ya filtrados** por facetas y búsqueda: el filtro no
   se recalcula por vista.
5. `services/view-models.ts` (funciones puras, sin React) deriva lo que cada vista necesita:
   columnas del tablero, celdas de tabla, jerarquía, layout de árbol y layout de grafo.

### Los seis modos

| Modo | Componente | Qué dibuja |
|---|---|---|
| `cards` | `components/views/CardsView.tsx` | Una `Card` por ficha visible |
| `board` | `components/views/BoardView.tsx` | Columnas por faceta, con contador y columna `Sin <faceta>` |
| `table` | `components/views/TableView.tsx` | `<table>` con `<caption>` y `<th scope="col">`; columna fija final «Anexo» si alguna ficha visible tiene anexo |
| `outline` | `components/views/OutlineView.tsx` | Lista jerárquica anidada (`<ul>`/`<li>`) |
| `mindmap` | `components/views/MindMapView.tsx` | Layout de árbol, SVG de conectores y lista equivalente |
| `graph` | `components/views/GraphView.tsx` | Capas por BFS, aristas etiquetadas y lista equivalente |

Los view-models son deterministas: `layoutTree` y `buildGraph` devuelven las mismas coordenadas
para la misma entrada, y exportan sus constantes de celda (`TREE_NODE_WIDTH`, `GRAPH_COLUMN_GAP`, …).

El tablero usa claves namespaced: las columnas de valor llevan `value:<valor>` y la de faltantes
`__sin-valor`. Así una opción declarada con el valor literal `__sin-valor` no colisiona con la
columna de faltantes.

## Accesibilidad

- **El color no es el único canal** (WCAG 1.4.1): el tono de los badges y avisos siempre va
  acompañado del texto.
- **El mapa mental y el grafo tienen alternativa textual** (WCAG 1.1.1): el SVG es decorativo
  (`aria-hidden="true"`, `focusable="false"`) y la misma información aparece en un `<details>` «Lista
  equivalente». El `outline` es la versión accesible de la jerarquía.
- **El orden de lectura sigue al visual**: el árbol reparte las filas en el orden del documento (el
  primer hijo queda arriba) y el grafo deja como raíces de la primera columna las fichas sin aristas
  visibles, sin columna muerta.
- **El conmutador es operable con teclado**: son botones nativos con `aria-pressed`, agrupados en un
  `fieldset` con `legend`.

## Cómo agregar un modo

Agregar un modo es tocar código; esta sección describe el recorrido para quien lo haga.

1. **Contrato:** sumar el modo al enum de `schemas.ts` (`viewModeSchema`) y su config a la unión
   discriminada `viewSchema`. Si el modo exige datos que el documento puede no tener (como `graph`
   con `relations`), la comprobación va en `refineV2` con el `path` exacto.
2. **Tipos:** ampliar `ViewSpec["mode"]` en `types.ts` y, si hace falta, un tipo de celda o columna.
3. **View-model:** si el modo necesita cálculo, sumarlo a `services/view-models.ts` como función
   pura (sin React, sin estado) y exportarlo.
4. **Componente:** crear `components/views/<Modo>View.tsx` como componente puro que recibe `items`,
   `facets`, `relations`, `extensionById` y `view`; no importa Next.
5. **Registro:** sumar el caso al `switch` (o al mapa) que elige el componente en `DossierBrowser`, y
   el label a `VIEW_MODE_LABELS`.
6. **Accesibilidad:** si el modo codifica información en posición o color, agregar la alternativa
   textual.
7. **Verificación:** sumar los casos a `src/app/(dossier)/tests.md` y `__tests__/views*.test.ts*`,
   y actualizar la tabla `## Archivos` de `src/app/(dossier)/README.md` con el `wc -l` real.

## Relación con el resto de la documentación

- El contrato: [`../schema.md`](../schema.md) (§6 `views[]`, §7 `relations[]`).
- Los datos: [`../data/README.md`](../data/README.md) (el demo v2 declara las seis vistas).
- El módulo de código: [`../../src/app/(dossier)/README.md`](<../../src/app/(dossier)/README.md>)
  (componentes, services y ports).
- Los anexos HTML que las vistas pueden enlazar: [`../extensions/README.md`](../extensions/README.md).
