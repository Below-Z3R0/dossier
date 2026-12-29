---
type: index
status: active
created: 2026-12-18
tags: [decisiones, arquitectura]
---

# Decisiones técnicas

Registro de decisiones con contexto. Cada documento explica **qué** se decidió, **por qué** y
**qué alternativas** se descartaron.

## Cómo escribir una decisión

Nombre en `kebab-case`, sin fecha ni numeración. Contenido mínimo:

```md
# Decision: <título>

## Contexto

<Qué problema resuelve>

## Decisión

<Qué se decidió>

## Alternativas descartadas

<Qué se consideró y por qué no>

## Consecuencias

<Qué cambia para quien trabaja en el proyecto>
```

Con frontmatter:

```md
---
type: decision
status: active
created: 2026-12-18
tags: [decision, ...]
---
```

## Decisiones registradas

| Documento | Decisión |
|---|---|
| [`package-manager-bun.md`](package-manager-bun.md) | Bun, Biome, TypeScript estricto y Motion como stack único |
| [`json-files-source.md`](json-files-source.md) | `data/<slug>.json` como única fuente, leído por request con `force-dynamic`; sin export de HTML |
| [`no-supabase-auth.md`](no-supabase-auth.md) | Sin Supabase, auth, admin, i18n ni servicios externos |
| [`native-controls-no-shadcn.md`](native-controls-no-shadcn.md) | Controles nativos y tokens propios; shadcn no se instala |
| [`streaming-404-proxy.md`](streaming-404-proxy.md) | 404 real con `loading.tsx` mediante `src/proxy.ts` y la ruta reservada |
| [`module-architecture.md`](module-architecture.md) | Dominio en `app/(dossier)`, puerto/adapter fs, barrels y tipos en `components/` |
| [`schema-v2-views.md`](schema-v2-views.md) | `dossier.v2` como versión aditiva: seis vistas declarativas, relaciones y layout propio sin dependencias |
| [`html-extensions-sandbox.md`](html-extensions-sandbox.md) | Anexos HTML en `extensions/`, servidos en `/e/<src>.html` con `CSP: sandbox` y `frame-ancestors 'self'` |
