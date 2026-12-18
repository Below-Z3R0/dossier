# Documentación — Dossier

Dossier es un visor de documentos JSON: la app lee `data/<slug>.json` en cada request, valida contra
`schema: "dossier.v1"` y renderiza el índice en `/` y cada documento en `/d/<slug>`. El dato es el
archivo; cambiar el JSON y recargar actualiza la página.

![Índice de Dossier en tema oscuro](screenshot.png)

## Contenido

| Documento | Qué encontrar |
|---|---|
| [`schema.md`](schema.md) | Contrato `dossier.v1`: campos, límites, facetas, búsqueda, tonos y versionado |
| [`screenshot.png`](screenshot.png) | Captura del índice con la paleta oscura |
| [`../src/app/(dossier)/README.md`](../src/app/(dossier)/README.md) | Módulo de dominio: rutas, schemas, service, componentes, puerto, tests y `bugs.md` |
| [`../src/app/(dossier)/tests.md`](../src/app/(dossier)/tests.md) | Qué prueba cada test y qué queda sin cubrir |
| [`../src/app/(dossier)/bugs.md`](../src/app/(dossier)/bugs.md) | Hallazgos y fixes (H1–H3, M1–M3, B1–B8) |
| [`../src/components/README.md`](../src/components/README.md) | UI compartida: theming v2, `ThemeSwitcher`, `LazyMotion` y skeletons |
| [`../README.md`](../README.md) | README humano: qué es, cómo escribir un documento, temas y licencia |

## Comandos

```bash
bun install
bun run dev          # Next en http://localhost:3000
bun run build        # build de producción
bun run start        # sirve el build en http://localhost:3000
bun run lint         # Biome check
bun run typecheck    # tsc --noEmit
bun run test         # bun test (9 archivos, 115 tests)
bun run check        # valida data/*.json contra dossier.v1 (exit 1 si algo falla)
```
