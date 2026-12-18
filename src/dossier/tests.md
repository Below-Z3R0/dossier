# Tests — dossier

## Cómo correrlos

```bash
bun test
```

## Casos

| Test | Qué prueba | Entrada | Salida esperada |
|---|---|---|---|
| `schema.test.ts` · acepta el documento demo completo | Esquema completo sobre el ejemplo real | `examples/dossier-demo.json` | `success: true`, 8 items, 3 facetas |
| `schema.test.ts` · acepta el ejemplo mínimo | Campos obligatorios sueltos | documento de 2 items | `success: true` |
| `schema.test.ts` · rechaza schema desconocido | Literal de versión | `schema: "dossier.v2"` | `success: false` |
| `schema.test.ts` · rechaza id de ficha duplicado | Unicidad de `items[].id` | dos items con id `a` | `success: false` |
| `schema.test.ts` · rechaza faceta no declarada | Referencia cruzada | item con `facets.plan` sin facetas | `success: false` |
| `schema.test.ts` · rechaza link que no es http ni https | Protocolo del enlace | `javascript:alert(1)` | `success: false` |
| `schema.test.ts` · rechaza tono inválido | Enum de tonos | `tone: "purple"` | `success: false` |
| `schema.test.ts` · rechaza default de faceta inexistente | `default` vs opciones | `default: "X"` | `success: false` |
| `schema.test.ts` · rechaza valor de item fuera de opciones | Valores válidos por faceta | `plan: "Z"` con opciones `D` | `success: false` |
| `search.test.ts` · `normalizeText` | Sin acentos ni mayúsculas | `"Pasantía TÉCNICA"` | `"pasantia tecnica"` |
| `search.test.ts` · filtros | Igualdad por faceta, AND, `all`, item sin clave | items de prueba | subconjuntos esperados |
| `search.test.ts` · búsqueda | Sin acentos en title/fields/chips/list/callouts/search | términos varios | ids esperados |
| `search.test.ts` · `facetOptions` | Opciones derivadas ordenadas y declaradas | faceta con `options: []` | opciones derivadas |
| `documents.test.ts` · lee el demo | `readDocument` sobre `data/` | slug `dossier-demo` | `ok: true`, 8 items |
| `documents.test.ts` · slug inválido | Regex `/^[a-z0-9-]+$/` y path traversal | `../secreto`, `a/b`, mayúsculas | `invalid_slug` |
| `documents.test.ts` · inexistente | Archivo ausente | slug `no-existe` | `not_found` |
| `documents.test.ts` · JSON roto | Parseo fallido | `{ no es json` | `invalid_json` |
| `documents.test.ts` · documento inválido | Zod fallido con issues | meta sin `lang` | `invalid_document` con issues |
| `documents.test.ts` · directorio temporal | Directorio inyectado | JSON válido en tmp | `ok: true` |
| `documents.test.ts` · `listDocuments` | Orden y estado de cada archivo | 3 JSON en tmp | orden alfabético, 1 ok y 2 con error |
| `documents.test.ts` · directorio inexistente | `ENOENT` en `readdir` | ruta ausente | `[]` |

## Qué NO está cubierto

- Renderizado de componentes React (`card.tsx`, `filters.tsx`, `browser.tsx`, `document.tsx`): no hay
  runner de DOM en fase 1; se verifica con `bun run build` y la prueba de runtime con `curl`.
- Páginas de `src/app/` (`/`, `/d/[slug]`, 404): se cubren en la verificación manual de runtime del
  encargo.
- Interacción real de filtros y búsqueda en el navegador: queda para QA exploratorio posterior.
