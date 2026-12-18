# Dossier

El agente escribe un JSON; la app lo muestra. Un visor de documentos hecho con React y Next.js
sobre archivos JSON: cambiar el dato es cambiar el archivo, y la página se actualiza al recargar.

> **Estado:** especificación `dossier.v1` cerrada y ejemplo completo. El código (componentes, app
> y carga de datos) arranca en la próxima iteración. **No hay implementación todavía.**

## Cómo funciona

```
data/<slug>.json  →  app Next.js (lee el archivo en el servidor en cada request)  →  /d/<slug>
```

1. El agente escribe o actualiza `data/<slug>.json` (validado contra `dossier.v1`).
2. `bun run dev` (o `bun run build && bun run start`) sirve la app en `localhost:3000`.
3. El documento se ve en `/d/<slug>`: encabezado, filtros, búsqueda y fichas. Si se cambia el JSON,
   al recargar ya está lo nuevo: **no hay paso de build por documento**.
4. En Hermes Desktop se abre en el panel lateral (`desktop_preview` con la URL) y se conduce con
   `drive_preview`.

Es el mismo gesto que cambiarle el contenido a un portfolio: los datos viven en archivos, la
presentación es fija y reutilizable.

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
src/dossier/            componentes React (sin lógica de negocio)
  document.tsx          encabezado, barra de filtros, lista, estado vacío, pie
  card.tsx              badges, chips, campos, lista, avisos, enlaces
  filters.tsx           facetas segmentadas/select + búsqueda
  schema.ts             validación con Zod
src/app/                Next.js 16 (App Router)
  page.tsx              índice: lista los documentos de data/
  d/[slug]/page.tsx     lee data/<slug>.json en el servidor y lo renderiza
data/                   documentos fuente (un JSON por documento)
examples/               ejemplo de referencia
```

- **Componentes sin lógica de negocio.** Reciben el documento validado y lo dibujan; filtrar es una
  igualdad `item.facets[id] === valor` combinada con búsqueda de texto.
- **El servidor lee el archivo, no una base.** `d/[slug]/page.tsx` lee `data/<slug>.json` con `fs`
  en cada request (`dynamic = 'force-dynamic'`): no hace falta recompilar ni reiniciar para ver un
  JSON nuevo. En desarrollo además hay recarga en caliente.
- **Validación en el borde.** `schema.ts` valida con Zod antes de renderizar; un JSON inválido
  muestra el error, no una pantalla rota.
- **Next.js para todo.** Bun, Biome, Tailwind v4 con tokens, Zod, Motion. Sin base de datos, sin
  autenticación, sin Vite.

## Stack

React 19 · Next.js 16 (App Router) · TypeScript · Tailwind v4 · Zod · Motion · Bun · Biome.

## Por qué no un HTML exportado

Un archivo autocontenido obliga a un paso de build por documento y a mantener un segundo pipeline
solo para eso. Acá el documento **ya** es el dato: se cambia el JSON, se recarga y listo. El mismo
repo sigue siendo desplegable como sitio estático si hiciera falta (`next build`), pero no es el
camino de uso.

## Roadmap

| Fase | Qué entrega |
|---|---|
| 0 · contrato | `docs/schema.md` + `examples/dossier-demo.json` — **hecho** |
| 1 · renderer | `src/dossier/*`, `/d/[slug]` leyendo `data/`, validación con Zod |
| 2 · índice y carga | `/` lista los documentos; `data/` con el ejemplo; `bun run check` valida todos los JSON |
| 3 · caso real | migrar un dossier existente al esquema y comparar |
| 4 · layouts | `table` y `timeline` como campos opcionales nuevos (sin romper v1) |

## Licencia

Sin licencia definida todavía.
