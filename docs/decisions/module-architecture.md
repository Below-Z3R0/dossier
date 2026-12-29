---
type: decision
status: active
created: 2026-12-18
tags: [decision, arquitectura, modular, nextjs]
---

# Decision: dominio en `app/(dossier)`, puerto/adapter y UI compartida

## Contexto

La primera implementación tenía `src/dossier/` y `src/lib/` en la raíz de `src/`, mezclando
validación, acceso a disco y lógica en un `lib` que no existe en el árbol canónico de
`project-code-standards` (`modular-architecture` + `nextjs-portfolio-standards`).

## Decisión

- **Dominio = módulo** en `src/app/(dossier)/`: `page.tsx` (`/`), `d/[slug]/page.tsx`,
  `e/[file]/route.ts` (anexos HTML), `components/` (Card, FilterBar, DossierBrowser,
  DossierDocument, DocumentError, ViewSwitcher, `views/`), `services/` (`documents-service.ts`,
  `document-filters.ts`, `facet-value.ts`, `view-models.ts`, `extensions-service.ts`),
  `ports/document-repository.ts`, `ports/extension-repository.ts`, `composition.ts`, `schemas.ts`,
  `types.ts`, `__tests__/` y sus docs (`README.md`, `tests.md`, `bugs.md`). El route group
  `(dossier)` no agrega segmento a las URLs.
- **Puerto y adapter**: el service no conoce `node:fs`; los adapters viven en
  `src/infrastructure/fs/FileDocumentRepository.ts` y `src/infrastructure/fs/FileExtensionRepository.ts`
  y solo importan el puerto y `@/utilities/slug`. Cambiar de fuente es otro adapter +
  `composition.ts`.
- **UI compartida** en `src/components/` (atoms, hooks, animations, skeletons, `client-components.ts`,
  `scheletons.ts`, `types.ts`), con tokens y `theming.v2.ts`.
- **Helpers puros** en `src/utilities/` (slug, normalización de texto).
- Los componentes del dominio no importan Next ni `fs`; reciben props tipadas desde `types.ts`.
- La verificación y los tests de borde viven en `__tests__/` del dominio; el revisor y el tester
  trabajan en contexto cero y sus hallazgos se registran en `bugs.md`.

## Alternativas descartadas

- **Mantener `src/lib/` y `src/dossier/`**: es el "módulo hermano" fuera de `app/` que el perfil
  modular evita; no existe `lib/` en el árbol canónico.
- **Poner los componentes en `src/components/molecules|organisms`**: son específicos del dominio;
  la promoción a `src/components/` queda para piezas que use más de un dominio.

## Consecuencias

- El árbol coincide con el perfil modular y el estándar del template.
- Un archivo nuevo en el dominio se documenta en su `README.md` (tabla `## Archivos` con `wc -l`) y
  los tests se listan en `tests.md`.
