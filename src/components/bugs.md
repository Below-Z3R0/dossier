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
| `useTheme()` cae a `rosepine-dark` hasta montar | `theme: Theme` (no `null`); `mounted` interno con `useEffect` |
| `ThemeProvider` fija defaults del template | `enableSystem={false}`, `defaultTheme="rosepine-dark"`, `forcedTheme={undefined}`, 4 paletas |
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

## Resueltos

### next-themes alineado al template (2026-12-29)

- **Causa:** el template y `nextjs-portfolio-standards` quitaron el script anti-FOUC propio y
  movieron `ThemeProvider` dentro de `<body>` (next-themes inyecta su propio `<script>` inline); el
  tema inicial pasó a `rosepine-dark` con `enableSystem={false}` y `useTheme` expone `ThemeData` y
  un `Theme` no nulo.
- **Comportamiento anterior:** `layout.tsx` tenía `ANTI_FOUC_SCRIPT` con `dangerouslySetInnerHTML`
  en `<head>`, el provider envolvía a `<body>`, `defaultTheme="system"` con `enableSystem` y
  `useTheme` devolvía `null`/`THEMES` en español.
- **Comportamiento nuevo:** sin script propio ni `<head>` manual; `ThemeProvider` dentro de
  `<body>` con defaults fijados en el wrapper; `useTheme.tsx` con `ThemeData` y fallback
  `rosepine-dark`; `ThemeSwitcher` itera `ThemeData` (`toLowerCase()`).
- **Fix:** `src/app/layout.tsx`, `src/components/hooks/themeProvider.tsx`,
  `src/components/hooks/useTheme.tsx`, `src/components/atoms/ThemeSwitcher.tsx`.
- **Test que lo cubre:** typecheck + build + runtime del selector (no hay runner de DOM).
