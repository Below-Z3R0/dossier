# dossier

## Qué es y por qué existe

Módulo de presentación de Dossier: recibe un documento `dossier.v1` ya validado y lo dibuja como
encabezado, barra de filtros, búsqueda y fichas. Existe para separar los datos (JSON en `data/`) de
la presentación fija, sin lógica de negocio ni acceso a archivos dentro de los componentes.

## Qué NO hace

- No lee archivos ni valida el JSON completo: eso vive en `src/lib/documents.ts` y en las páginas de
  `src/app/`.
- No importa nada de Next (`next/link`, `next/navigation`, etc.): recibe props planos.
- No tiene layouts alternativos (`table`, `timeline`), export de HTML ni persistencia de filtros.
- No interpreta HTML ni Markdown: todo string se renderiza como texto.

## Features

### Render de documento

- **Entrada:** `document: DocumentData` (salida de `documentSchema` en `dossier/schema.ts`).
- **Salida:** JSX con header, `DossierBrowser` y footer opcional.
- **Errores:** ninguno; el documento ya viene validado.

### Filtrado y búsqueda

- **Entrada:** `facets`, `search` e `items` validados; el estado local del islote arranca con el
  `default` de cada faceta y query vacía.
- **Salida:** lista de fichas visibles en AND entre facetas, `"all"` sin filtrar, búsqueda sin
  acentos en title/subtitle/summary/chips/fields/list/callouts/search.
- **Errores:** ninguno; si nada coincide muestra «Ninguna ficha coincide con los filtros.».

### Opciones derivadas para `select`

- **Entrada:** faceta con `options: []` e items.
- **Salida:** opciones únicas ordenadas con `label = value`.
- **Errores:** ninguno.

## Cómo lo consume otro módulo

```tsx
import { DossierDocument } from "@/dossier/document";
import type { DocumentData } from "@/dossier/schema";

export function Pagina({ document }: { document: DocumentData }) {
  return <DossierDocument document={document} />;
}
```

- `DossierDocument` es un Server Component puro (sin `"use client"`); `DossierBrowser` es el único
  islote cliente y recibe `facets`, `search` e `items` serializables.
- `documentSchema.safeParse(unknown)` valida y devuelve `DocumentData` o los issues de Zod.
- `filterItems(items, selectedFacets, query)`, `normalizeText(value)` y `facetOptions(facet, items)`
  se pueden usar desde tests o desde `src/lib/`.
- Sin estado propio ni acceso a disco.

## Archivos

| Archivo | Líneas | Qué hace | Expone | Depende de |
|---|---|---|---|---|
| `schema.ts` | 175 | Valida `dossier.v1` con Zod y aplica reglas cruzadas | `documentSchema`, `DocumentData`, tipos inferidos | `zod` |
| `search.ts` | 53 | Normaliza texto, filtra por facetas/búsqueda y deriva opciones | `normalizeText`, `filterItems`, `facetOptions` | `schema` |
| `tones.ts` | 15 | Mapa de clases por tono para badges y callouts | `badgeToneClass`, `calloutToneClass` | `schema` |
| `card.tsx` | 130 | Dibuja una ficha completa con badges, chips, campos, lista, avisos y links | `Card` | `schema`, `tones` |
| `filters.tsx` | 119 | Barra de filtros y búsqueda con controles nativos (`use client`) | `FilterBar` | `schema` |
| `browser.tsx` | 62 | Islote cliente con estado de filtros, `useMemo` y estado vacío | `DossierBrowser` | `card`, `filters`, `schema`, `search` |
| `document.tsx` | 49 | Encabezado, browser y pie del documento | `DossierDocument` | `browser`, `schema` |
| `schema.test.ts` | 102 | Casos válidos e inválidos del schema | tests | `schema` |
| `search.test.ts` | 120 | Filtrado AND/all/acentos, búsqueda y opciones derivadas | tests | `search` |

## Decisiones

### Un solo islote cliente

- **Por qué:** el estado de filtros y búsqueda es el único estado interactivo; mantener el resto en
  Server Components reduce el JS enviado y respeta los límites del módulo.
- **Alternativa descartada:** marcar `card.tsx` y `document.tsx` como clientes.
- **Costo:** `DossierBrowser` serializa `facets`, `search` e `items` por el borde RSC.

### Controles nativos en vez de shadcn/Radix

- **Por qué:** el proyecto usa un solo sistema de tokens; un `<button aria-pressed>`, un `<select>`
  y un `<input type="search">` cubren el caso sin dependencias ni CSS extra.
- **Alternativa descartada:** instalar shadcn con Base UI, `cva` y Radix.
- **Costo:** estilos escritos a mano con tokens; no hay primitivos reutilizables fuera del módulo.

### Claves con índice en listas del JSON

- **Por qué:** el spec permite strings repetidos en chips, campos, listas y avisos, y no hay ids por
  elemento; la regla `noArrayIndexKey` de Biome queda apagada para este repo.
- **Alternativa descartada:** derivar claves sólo del texto (colisionarían en duplicados).
- **Costo:** las listas se asumen estáticas durante la vida del documento.
