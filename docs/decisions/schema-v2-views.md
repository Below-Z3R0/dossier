---
type: decision
status: active
created: 2026-12-29
tags: [decision, dossier-v2, views, relaciones, schema]
---

# Decision: `dossier.v2` con vistas declarativas y relaciones

## Contexto

Dossier v1 tenía una sola forma de mostrar un documento: las fichas (`cards`). Los datos del
documento ya traían facetas (que son enumeraciones y se bancan un tablero) y campos con label (que
se bancan una tabla), pero el autor no podía pedir otra lente: el renderer era fijo y las fichas
eran la única salida.

La investigación del proyecto sobre visualización de datos (en la capa agente:
`docs/research/visualizacion-datos.md`, §2 el catálogo de técnicas, §8 los patrones de
especificación declarativa, §10 la recomendación) llegó a un consenso: pocas vistas curadas, cada
una respondiendo una pregunta distinta, todas sobre los mismos datos; configuración declarada por
campo y validada contra el documento; y el renderer fijo (componentes puros que reciben el
documento ya validado).

Ese mismo trabajo recommending seis modos para la primera tanda —fichas, tablero, tabla, esquema,
mapa mental y grafo— y dejó timeline y matriz 2×2 para una segunda, porque el timeline exige un
campo de fecha tipado que los documentos reales no tienen y la matriz dos escalas ordenables.

Había que decidir cómo llevar eso al contrato sin romper lo que ya funciona.

## Decisión

`dossier.v2` es una versión **nueva y aditiva** del contrato: mantiene todo lo de v1 con el mismo
significado y suma tres campos opcionales en la raíz más uno en la ficha.

- **`views[]`** — lista de vistas declaradas. Cada entrada tiene un `mode` (discriminante) y su
  `config` **referencial**: `board` nombra la faceta que agrupa (`groupBy`), `table` nombra las
  columnas (`columns`, con `facet:<id>` y `field:<label>`), `outline`/`mindmap` pueden agrupar por
  faceta o usar las relaciones, `graph` usa las aristas. `cards` no admite `config`.
- **`relations[]`** — aristas entre ids de ficha, con etiqueta opcional. Sin ciclos, sin pares
  repetidos, sin auto-aristas.
- **`extensions[]`** y **`items[].extension`** — anexos HTML referenciados (ver
  [`html-extensions-sandbox.md`](html-extensions-sandbox.md)).
- **Reglas de versión**: un documento `dossier.v1` que traiga `views`, `relations`, `extensions` o
  `items[].extension` **se rechaza en ese campo exacto**, con un mensaje que pide `dossier.v2`. Un
  `schema` distinto de `dossier.v1`/`dossier.v2` también se rechaza.
- **Sin `views`, cards**: un documento v2 sin `views` se muestra en fichas, igual que un v1. El
  schema exige al menos una vista cuando `views` está presente.
- **El renderer queda fijo**: seis componentes puros en `components/views/`, un conmutador
  (`ViewSwitcher`) y los view-models en `services/view-models.ts` (funciones puras, sin React).
  Ninguna vista importa Next.
- **Layout propio, sin dependencias**: el árbol y el grafo se calculan con un recorrido en
  pre-orden y un BFS por capas, con las coordenadas como constantes exportadas. No se instaló React
  Flow, `d3-hierarchy`, dagre ni cytoscape.
- **El estado vive en el islote**: `DossierBrowser` guarda filtros, búsqueda y vista activa; las
  vistas son puras. El filtro se aplica una vez y todas las vistas reciben los ítems ya filtrados.
- **Validación cruzada en el schema**: la forma se valida con `z.discriminatedUnion("mode", …)` y
  las referencias (la faceta del `groupBy`, las columnas `facet:`/`field:`, los ids de ficha de una
  relación, el `default` único, el in-degree de las vistas jerárquicas) en el `superRefine` del
  documento, con el `path` exacto del campo.

## Alternativas descartadas

- **Un solo `schema` con `views?`/`relations?` opcionales.** Más simple de validar, pero mezcla dos
  contratos: un documento viejo se renderizaría distinto según el lector y el error sería invisible.
  Se prefirió una versión explícita que rechaza los campos nuevos en v1.
- **Agregar el HTML al JSON** (el `extension` como string de markup). Rompe la regla de que el JSON
  no lleva HTML y mezcla dato con presentación en el mismo archivo.
- **React Flow o `d3-hierarchy` para el grafo y el mapa mental.** Dan pan, zoom y arrastre de nodos,
  pero agregan dependencias y peso al bundle para dos modos que el documento declara por completo.
  El layout propio es determinista y suficiente para el caso de uso.
- **Derivar las vistas automáticamente de las facetas.** Descubrir vistas por heurística produce
  resultados distintos según el documento y le quita al autor el control de qué se muestra.
- **Timeline y matriz 2×2 en esta tanda.** El timeline necesita una fecha tipada (hoy las fechas
  son texto libre en `fields[]`) y la matriz dos escalas ordenables. Entraron en el roadmap como
  fase siguiente, no en el contrato.
- **Config embebida** (copiar las opciones de la faceta dentro de la vista). Rompería con el
  slightest cambio de dato: la referencia por id no puede quedar desactualizada.

## Consecuencias

- `dossier.v1` queda intacto: los documentos v1 siguen validando y se siguen viendo en fichas.
- El schema tiene dos ramas (`documentV1Schema`, `documentV2Schema`) y un `superRefine` común
  factorizado (`refineCommon`) para no duplicar las reglas de facetas e items.
- Cada modo nuevo que se quiera agregar toca el schema, los tipos, un view-model, un componente y
  su registro en `DossierBrowser`; el recorrido está en
  [`../views/README.md`](../views/README.md).
- El documento declara su propia presentación: dos documentos con los mismos datos pueden tener
  vistas distintas.
- Los view-models son puros y deterministas, así que se testean sin DOM.
