# Bugs y refactors — components

## Hallazgos abiertos

**Sin bugs abiertos.** La revisión de este módulo no encontró hallazgos abiertos: el tema, el
selector de paletas, los hooks y los skeletons se comportan como declara
[`README.md`](README.md).

Conteo: **CRÍTICO 0 · ALTO 0 · MEDIO 0 · BAJO 0**.

## Nota de revisión

Qué se comprobó y contra qué:

| Comprobación | Resultado |
|---|---|
| `useTheme()` no afirma una paleta antes de montar | Devuelve `theme: null` hasta que `mounted` es `true` |
| `ThemeProvider` respeta `enableSystem`, `defaultTheme` y `themes` | Defaults `true`, `"system"` y las 4 paletas; sin `forcedTheme` |
| `ThemeSwitcher` marca la paleta activa | `aria-expanded` en el botón y `aria-pressed` en la opción activa |
| Los skeletons no duplican landmarks | Sin `<main>` ni `id="main-content"` en `skeletons/` |
| Los barrels son los dos reales | `client-components.ts` (UI cliente) y `scheletons.ts` (skeletons); no existe un barrel único |
| `theming.v2.ts` coincide con `globals.css` | Los 45 tokens y las utilities listadas existen |
| `bun run typecheck`, `bun run lint` y `bun run build` | Salen en 0 |

El bug de `useTheme` (devolvía `"rosepine-dark"` antes de montar) está resuelto y registrado en el
registro de la ronda de fixes: [`../app/(dossier)/bugs.md`](<../app/(dossier)/bugs.md>) (H-B7).

## Lo que no se cubre

La UI compartida **no tiene tests unitarios propios**: no hay un archivo de test en
`src/components/`. Lo que se verifica del módulo está en
[`tests.md`](tests.md), que dice exactamente qué se comprueba y con qué herramienta.

## Enlazados

- [`README.md`](README.md) — qué es el módulo, qué no hace y por qué.
- [`tests.md`](tests.md) — cómo se verifica la UI compartida y qué no está cubierto.
- [`../../docs/components/README.md`](../../docs/components/README.md) — guía de la UI compartida.
- [`../../docs/theming/README.md`](../../docs/theming/README.md) — las 4 paletas y los tokens.
- [`../../docs/motion/README.md`](../../docs/motion/README.md) — `LazyMotion` y `m`.
