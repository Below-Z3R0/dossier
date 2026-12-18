# `dossier.v1` — especificación del documento

Un dossier es un JSON con un encabezado, filtros declarativos y una lista de fichas. El renderer no
tiene lógica de negocio: todo lo que se filtra, se agrupa o se muestra sale de estos datos.

- El JSON no lleva HTML. Todos los strings son texto plano y el renderer los escapa.
- Los campos opcionales se **omiten**, nunca se ponen en `null`.
- Los identificadores (`facets[].id`, `options[].value`, `items[].id`) son únicos y estables.

## 1. Raíz

| Campo | Tipo | Obligatorio | Regla |
|---|---|---|---|
| `schema` | `"dossier.v1"` | sí | Versión del contrato |
| `meta` | objeto | sí | Ver §2 |
| `facets` | array | no | Filtros; si falta, no hay barra de filtros |
| `search` | objeto | no | Si falta, no hay búsqueda |
| `items` | array | sí | Fichas; puede ser `[]` |
| `footer` | string | no | Nota al pie (≤ 500) |

Límites recomendados: 500 fichas, 2.000 caracteres por `summary`, 200 por `title`, 60 por `chip`.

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
| `default` | string | Valor inicial; `"all"` = sin filtrar |
| `all_label` | string | Solo en `segmented`; etiqueta del botón «sin filtro» |

Reglas de filtrado:

- El filtro por faceta es una igualdad: `item.facets[id] === valor`.
- `"all"` no filtra por esa faceta.
- Un item sin esa clave en `facets` solo aparece en `"all"`.
- Varias facetas a la vez se combinan con **AND**.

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

## 6. Ejemplo mínimo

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

## 7. Versionado

`v1` fija cuatro piezas: encabezado, facetas, búsqueda y lista de fichas. Las versiones siguientes
agregan layouts (tabla, cronología) como campos opcionales nuevos: nada de lo anterior cambia de
significado. Un documento con `schema` desconocido se rechaza en la validación (Zod).
