# `dossier.v1` y `dossier.v2` — especificación del documento

Un dossier es un JSON con un encabezado, filtros declarativos y una lista de fichas. El renderer no
tiene lógica de negocio: todo lo que se filtra, se agrupa o se muestra sale de estos datos.

- El JSON no lleva HTML. Todos los strings son texto plano y el renderer los escapa.
- Los campos opcionales se **omiten**, nunca se ponen en `null`.
- Los identificadores (`facets[].id`, `options[].value`, `items[].id`) son únicos y estables.
- `dossier.v2` amplía `dossier.v1`: todo lo de v1 sigue igual y suma `views`, `relations`,
  `extensions` y `items[].extension`.

## 1. Raíz

| Campo | Tipo | Obligatorio | Regla |
|---|---|---|---|
| `schema` | `"dossier.v1"` \| `"dossier.v2"` | sí | Versión del contrato |
| `meta` | objeto | sí | Ver §2 |
| `facets` | array | no | Filtros; si falta, no hay barra de filtros |
| `search` | objeto | no | Si falta, no hay búsqueda |
| `items` | array | sí | Fichas; puede ser `[]` |
| `footer` | string | no | Nota al pie (≤ 500) |
| `views` | array | no | Solo en v2; si está presente, al menos una vista |
| `relations` | array | no | Solo en v2; aristas entre fichas |
| `extensions` | array | no | Solo en v2; anexos HTML |

Límites recomendados: 500 fichas, 2.000 caracteres por `summary`, 200 por `title`, 60 por `chip`.

Un documento `dossier.v1` que traiga `views`, `relations`, `extensions` o `items[].extension` se
rechaza: esos campos requieren `dossier.v2`. Un `schema` distinto de `dossier.v1`/`dossier.v2`
también se rechaza.

## 2. `meta`

| Campo | Tipo | Obligatorio | Regla |
|---|---|---|---|
| `title` | string | sí | Título del documento (≤ 120) |
| `subtitle` | string | no | Línea de contexto (≤ 300) |
| `description` | string | no | Párrafo introductorio (≤ 2.000) |
| `lang` | `"es"` | sí | Idioma del documento |
| `generated_at` | `YYYY-MM-DD` | sí | Fecha de generación |
| `source` | string | no | De dónde salen los datos |
| `demo` | boolean | no | `true` marca datos ficticios y se muestra en la cabecera |

## 3. `facets` — filtros

```json
{
  "id": "plan",
  "label": "Plan",
  "kind": "segmented",
  "default": "all",
  "all_label": "Todos",
  "options": [
    { "value": "D", "label": "Desarrollo" },
    { "value": "T", "label": "Soporte" }
  ]
}
```

| Campo | Tipo | Regla |
|---|---|---|
| `id` | string | Único; se referencia desde `items[].facets` |
| `label` | string | Nombre visible |
| `kind` | `"segmented"` \| `"select"` | Botones en fila o desplegable |
| `options` | array | En `select` pueden ser `[]`: las opciones se derivan de los items |
| `default` | string | Valor inicial; `"all"` = sin filtrar. Sólo se aplica si algún item lleva ese valor; si no, la app arranca en `"all"` |
| `all_label` | string | Solo en `segmented`; etiqueta del botón «sin filtro» |

Reglas de filtrado:

- El filtro por faceta es una igualdad: `item.facets[id] === valor`.
- `"all"` no filtra por esa faceta.
- Un item sin esa clave en `facets` solo aparece en `"all"`.
- Varias facetas a la vez se combinan con **AND**.
- El `default` de una faceta es la **selección inicial**: se aplica sólo si al menos un item lleva
  ese valor en `item.facets[id]`. Si ningún item lo lleva, la app arranca en `"all"` y el documento
  se ve completo. No es un error de validación: el documento sigue siendo válido.

## 4. `search`

```json
{ "enabled": true, "placeholder": "Buscar en fichas…" }
```

El renderer busca en `title`, `subtitle`, `summary`, `chips`, `fields[].value`, `list.items`,
`callouts[].text` y el campo libre `search` del item. Insensible a mayúsculas y acentos.

## 5. `items[]` — una ficha

| Campo | Tipo | Regla |
|---|---|---|
| `id` | string | Único; se usa como key y ancla (`#item-<id>`) |
| `title` | string | Obligatorio |
| `subtitle` | string | Opcional; línea secundaria |
| `badges` | array `{text, tone}` | Píldoras a la derecha del título; `tone`: `neutral` \| `good` \| `warn` \| `bad` |
| `chips` | array string | Metadatos breves |
| `facets` | objeto `id → value` | Debe referenciar facetas declaradas |
| `summary` | string | Párrafo principal |
| `fields` | array `{label, value}` | Pares etiqueta/valor; `value` puede ser string o lista de strings |
| `list` | `{label, items[]}` | Lista con título (requisitos, hallazgos, pasos) |
| `callouts` | array `{tone, label?, text}` | Bloques con borde lateral; mismo `tone` que `badges` |
| `links` | array `{href, label}` | Solo `http` o `https`; se abren en pestaña nueva |
| `pending` | boolean | Atenúa la ficha y agrega la marca «PENDIENTE» |
| `search` | string | Texto adicional indexado, no visible |
| `extension` | string | Solo en v2; `id` de una extensión declarada (ver §8) |

## 6. `views[]` — vistas declaradas (v2)

Lista de vistas que el documento ofrece. Sin `views` el documento se muestra en cards.

```json
{
  "views": [
    { "id": "tarjetas", "mode": "cards", "title": "Tarjetas", "default": true },
    { "id": "tabla", "mode": "table", "config": { "columns": ["title", "facet:plan"] } },
    { "id": "mapa", "mode": "graph" }
  ]
}
```

| Campo | Tipo | Regla |
|---|---|---|
| `id` | string | Único; mismo patrón que las fichas |
| `mode` | enum | `cards`, `board`, `table`, `outline`, `mindmap` o `graph` |
| `title` | string | Opcional; etiqueta visible (≤ 60) |
| `default` | boolean | Opcional; **a lo sumo una** vista puede ser `default: true` |
| `config` | objeto | Depende del `mode` (ver abajo) |

### 6.1 `config` por modo

| Modo | `config` | Reglas |
|---|---|---|
| `cards` | — | No admite `config` |
| `board` | `{ "groupBy": "<id de faceta>" }` | `groupBy` obligatorio y debe ser una faceta declarada |
| `table` | `{ "columns": ["<columna>", …] }` | Al menos una columna, sin duplicadas |
| `outline` | `{ "groupBy": "<id de faceta>" }` | Opcional |
| `mindmap` | `{ "groupBy": "<id de faceta>" }` | Opcional |
| `graph` | `{ "labelEdges": true }` | Opcional |

Columnas válidas de `table`:

- `id`, `title`, `subtitle`, `badges`, `chips`, `summary`, `links` (campos base de la ficha);
- `facet:<id>` — una faceta declarada en `facets[]`;
- `field:<label>` — un `label` presente en `fields[]` de al menos una ficha.

Una referencia inválida se reporta en `views[i].config.columns[j]`.

### 6.2 Reglas cruzadas de `views`

- Un `mode` desconocido o un `config` con forma inválida se rechazan en la vista.
- Un `groupBy` que no nombra una faceta declarada se rechaza en `views[i].config.groupBy`.
- Una vista `graph` exige al menos una arista en `relations`; si falta, se rechaza en
  `views[i].mode`.
- Si hay una vista `outline` o `mindmap` **sin** `groupBy`, cada nodo admite como máximo una
  relación entrante (in-degree ≤ 1).

## 7. `relations[]` — aristas (v2)

```json
{ "from": "a", "to": "b", "label": "sigue a" }
```

| Campo | Tipo | Regla |
|---|---|---|
| `from` | string | `id` de una ficha declarada |
| `to` | string | `id` de una ficha declarada |
| `label` | string | Opcional; texto de la arista (≤ 60) |

Reglas: `from` y `to` existen en `items[].id`, `from` no puede ser igual a `to`, no puede repetirse
el par `(from, to)` y el conjunto no puede formar un ciclo.

## 8. `extensions[]` — anexos HTML (v2)

```json
{
  "id": "grafico",
  "title": "Gráfico de la ronda",
  "src": "grafico-ronda",
  "kind": "embed",
  "caption": "Generado el 30-11-2026"
}
```

| Campo | Tipo | Regla |
|---|---|---|
| `id` | string | Único; mismo patrón que las fichas |
| `title` | string | Visible; entre 1 y 80 caracteres |
| `src` | string | Slug del archivo; sólo minúsculas, números y guiones (`/^[a-z0-9-]+$/`) y único |
| `kind` | `"embed"` \| `"link"` | Cómo se muestra el anexo |
| `caption` | string | Opcional; epígrafe (≤ 200) |

`src` es una **referencia**, no un path: se resuelve contra `extensions/<src>.html` en el servidor.
El HTML se sirve en `/e/<src>.html` con `Content-Security-Policy: sandbox`, sin `allow-same-origin`,
así que no puede tocar la app.

Una ficha puede apuntar a un anexo con `items[].extension`, que debe referenciar un
`extensions[].id` declarado.

## 9. Ejemplo mínimo

```json
{
  "schema": "dossier.v1",
  "meta": { "title": "Tres opciones", "lang": "es", "generated_at": "2026-11-30" },
  "items": [
    { "id": "a", "title": "Opción A" },
    { "id": "b", "title": "Opción B", "badges": [{ "text": "elegida", "tone": "good" }] }
  ]
}
```

El ejemplo completo, con todas las secciones, está en `examples/dossier-demo.json`.

## 10. Versionado

`v1` fija cuatro piezas: encabezado, facetas, búsqueda y lista de fichas. `v2` suma las vistas
declaradas (`views`), las relaciones entre fichas (`relations`) y los anexos HTML (`extensions`,
`items[].extension`) como campos opcionales nuevos: nada de lo anterior cambia de significado.

Un documento `dossier.v1` **no** puede llevar los campos de v2: se rechaza en el campo exacto que
aparece, con un mensaje que pide `dossier.v2`. Un documento con `schema` desconocido se rechaza en
la validación (Zod).
