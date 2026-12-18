---
type: decision
status: active
created: 2026-12-18
tags: [decision, nextjs, 404, streaming, proxy]
---

# Decision: 404 real con `loading.tsx` mediante `src/proxy.ts`

## Contexto

Con `src/app/(dossier)/d/[slug]/loading.tsx` presente, Next 16 abre el stream de la página con
HTTP 200 antes de que corra el `notFound()` de `page.tsx`. Un `/d/no-existe` terminaba en 200 con
la UI de 404 (soft-404). En Next 16 `middleware.ts` se llama `proxy.ts` y `params` es una
`Promise`.

## Decisión

- `src/proxy.ts` corre en `/d/:path*` antes del render: decodifica el slug (una URI malformada cae
  al mismo camino de 404), consulta `documentsService.has(slug)` (slug válido + archivo regular vía
  `exists`) y si no existe reescribe a `/__no-encontrado`.
- `src/app/__no-encontrado/page.tsx` es una ruta reservada que llama a `notFound()`: el 404 es
  explícito y el path del rewrite queda bajo control del repo.
- La página conserva su `notFound()` como red de seguridad para la carrera entre el chequeo y la
  lectura.

## Alternativas descartadas

- **Quitar `loading.tsx`**: el estándar del template lo exige siempre.
- **Devolver 404 desde `error.tsx`**: llega tarde, cuando el stream ya empezó.
- **Reescribir `/d/<slug>` directo en la página sin proxy**: el estado HTTP ya salió 200.

## Consecuencias

- `/d/<slug>` inexistente o con slug inválido responde 404 real.
- Un `statSync` extra por request en `/d/*` (barato, solo existencia).
- Si el archivo se borra justo entre el proxy y la lectura de la página, la UI muestra el 404 con
  HTTP 200 (carrera mínima documentada como H-M2 en `bugs.md`).
