---
type: decision
status: active
created: 2026-12-18
tags: [decision, datos, json, cache, nextjs]
---

# Decision: `data/<slug>.json` como única fuente, leído por request

## Contexto

El gesto que se busca es simple: escribir un JSON y ver el documento actualizado al recargar. El
repo público debe quedar desplegable con `next build` sin depender de una base de datos.

## Decisión

- Cada dossier es un archivo `data/<slug>.json` validado contra `dossier.v1` o `dossier.v2`; puede
  haber N dossiers y `/` lista todos (ordenados por slug).
- `/d/[slug]` lee el archivo con `fs` en cada request mediante `export const dynamic =
  "force-dynamic"` y `export const revalidate = 0`. No se active `cacheComponents`.
- El acceso a disco queda detrás del puerto `DocumentRepository`; el adapter
  `src/infrastructure/fs/FileDocumentRepository.ts` lee solo archivos regulares (rechaza symlinks
  y valida el slug) y `composition.ts` lo cablea al service.
- Los errores de validación se muestran como panel con issues de Zod (HTTP 200), no como pantalla
  rota; el detalle técnico de `read_error` e `invalid_json` se loguea en el server con tag
  `[documents]`.
- Un JSON inválido no impide ver los demás documentos, en el índice ni en `bun run check`.

## Alternativas descartadas

- **Exportar un HTML autocontenido** (`bun run export`, `out/*.html`): obligaba a un build por
  documento y a un segundo pipeline; el dato ya es el archivo.
- **Importar los JSON en build**: un cambio de contenido exigía recompilar, y el requisito es
  recargar sin reiniciar ni recompilar.
- **Base de datos**: no hace falta para documentos inmutables que se versionan como archivos.

## Consecuencias

- Editar un JSON y recargar alcanza en `dev` y en el build de producción.
- El build emite un warning informativo de Turbopack por `readdir` dinámico en el adapter; es
  esperado (el directorio `data/` es la entrada de datos).
- Los datos reales no van al repo público: cada instalación los guarda en su propio `data/`.
