---
type: decision
status: active
created: 2026-12-18
tags: [decision, bun, biome, typescript, motion]
---

# Decision: Bun, Biome, TypeScript estricto y Motion

## Contexto

El proyecto se crea desde el template Next.js 16 del usuario. Hay que fijar el stack sin
alternativas para no mezclar herramientas ni duplicar configuración.

## Decisión

- **Bun** como package manager y runner de tests/scripts (`bun install`, `bun run dev`, `bun test`,
  `packageManager: bun@1.4.4`, `bun.lock`). Nunca npm, pnpm ni yarn.
- **Biome** para lint y formato (`bun run lint` = `biome check`); sin ESLint ni Prettier.
- **TypeScript** estricto (`strict: true`), sin `any` ni `@ts-ignore`.
- **Tailwind v4** con `@theme` como única fuente de tokens; sin CSS hardcodeado por componente.
- **Motion v14** (`motion/react`) con `LazyMotion` + `domAnimation`; no framer-motion.
- **Zod 4** en el borde de los datos (`dossier.v1`).

## Alternativas descartadas

- **npm/pnpm**: rompe el estándar del usuario y del template; el lockfile ya es de Bun.
- **ESLint + Prettier**: dos herramientas y dos configs en lugar de un binario.
- **Sin Motion**: el template lo exige como stack obligatorio; está montado `LazyMotion` aunque
  todavía no haya animaciones de fichas.

## Consecuencias

- Todo comando del repo se corre con `bun run <script>`.
- Las dependencias nuevas se evalúan contra este stack; no se agregan librerías de estilos,
  iconos ni runners de test sin una decisión explícita.
- `bun run lint`, `bun run typecheck`, `bun run test` y `bun run build` son la verificación mínima.
