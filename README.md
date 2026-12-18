# Dossier

Un JSON entra; un documento HTML autocontenido sale. Componentes React reutilizables, filtros
declarados en los datos y un único archivo que se abre en cualquier navegador sin servidor.

> **Estado:** especificación `dossier.v1` cerrada y ejemplo completo. El código (renderer, app
> Next.js y export) arranca en la próxima iteración. **No hay implementación todavía**: lo que ves
> acá es el contrato y el plan.

## El problema

Cuando un agente tiene que presentar información larga (una comparación, un relevamiento, una
auditoría) termina escribiendo un HTML nuevo cada vez: CSS, filtros, tarjetas y búsqueda
reimplementados con plantillas de strings. El resultado funciona una vez y no se puede reutilizar
ni validar.

Dossier separa las dos cosas:

- **datos** → un JSON validado contra un esquema (`dossier.v1`);
- **presentación** → componentes React que ya saben mostrar cualquier documento.

## Cómo se usa

```
documento.json  →  bun run export documento  →  out/documento.html
```

El HTML resultante lleva el JSON, el JavaScript y el CSS **embebidos**: se abre con doble clic, se
comparte como archivo, se archiva sin servidor y funciona sin conexión. En Hermes Desktop se abre
además en el panel lateral, y en el chat se puede incrustar con `::preview{file="…"}`.

En desarrollo hay una app Next.js que lee `data/*.json` con recarga en caliente; el export usa los
mismos componentes.

## El esquema

`dossier.v1` tiene cuatro piezas: encabezado (`meta`), filtros (`facets`), búsqueda (`search`) y
fichas (`items`).

```json
{
  "schema": "dossier.v1",
  "meta": { "title": "Tres opciones", "lang": "es", "generated_at": "2026-11-30" },
  "facets": [
    { "id": "fit", "label": "Encaje", "kind": "select", "default": "all",
      "options": [{ "value": "alto", "label": "Alto" }] }
  ],
  "search": { "enabled": true, "placeholder": "Buscar…" },
  "items": [
    {
      "id": "a",
      "title": "Opción A",
      "subtitle": "Remoto · 3 meses",
      "badges": [{ "text": "alto", "tone": "good" }],
      "chips": ["D — Desarrollo"],
      "facets": { "fit": "alto" },
      "summary": "Por qué encaja.",
      "fields": [{ "label": "Publicado", "value": "2026-11-27" }],
      "list": { "label": "Requisitos", "items": ["TypeScript", "React"] },
      "callouts": [{ "tone": "warn", "text": "Falta el presupuesto." }],
      "links": [{ "href": "https://example.com", "label": "Ver ficha" }]
    }
  ]
}
```

La especificación completa —reglas de filtrado, tonos, límites y versionado— está en
[`docs/schema.md`](docs/schema.md). El ejemplo con todas las secciones:
[`examples/dossier-demo.json`](examples/dossier-demo.json).

## Arquitectura

```
src/dossier/            componentes React puros (sin imports de Next)
  document.tsx          encabezado, barra de filtros, lista, estado vacío, pie
  card.tsx              badges, chips, campos, lista, avisos, enlaces
  filters.tsx           facetas segmentadas/select + búsqueda
  schema.ts             validación con Zod
src/app/                Next.js 16 (App Router) para iterar con HMR
scripts/export.ts       bun build + Tailwind CLI → un solo HTML
data/                   documentos JSON
out/                    HTML exportado (no se versiona)
```

- **Componentes sin lógica de negocio.** Reciben el documento validado y lo dibujan; filtrar es una
  igualdad `item.facets[id] === valor` combinada con búsqueda de texto.
- **Next.js para el taller.** Mismo stack del template: Bun, Biome, Tailwind v4 con tokens, Zod,
  Motion. Sin base de datos, sin autenticación.
- **Export sin bundler externo.** `bun build` (incluido en Bun) compila los componentes; los
  estilos se generan con `@tailwindcss/cli`. No hay Vite ni Webpack.
- **Sin red.** El documento no hace `fetch`, no carga fuentes ni imágenes externas.

## Por qué un archivo único

Un documento tiene que sobrevivir a la sesión que lo generó. Un `localhost` sirve para desarrollar,
pero no se guarda ni se comparte; un HTML autocontenido sí. Y como el JSON vive dentro del archivo,
el documento se puede volver a inspeccionar o re-exportar más tarde.

## Roadmap

| Fase | Qué entrega |
|---|---|
| 0 · contrato | `docs/schema.md` + `examples/dossier-demo.json` — **hecho** |
| 1 · renderer | `src/dossier/*`, app Next.js que lee `data/`, validación con Zod |
| 2 · export | `bun run export`, CSS embebido, salida verificada con el ejemplo |
| 3 · esquema en la vida real | migrar un dossier existente y comparar con el HTML anterior |
| 4 · layouts | `table` y `timeline` como campos opcionales nuevos (sin romper v1) |

## Stack

React 19 · Next.js 16 (App Router) · TypeScript · Tailwind v4 · Zod · Motion · Bun · Biome.

## Licencia

Sin licencia definida todavía.
