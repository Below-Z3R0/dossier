# Tests — components

## Cómo se verifica

La UI compartida **no tiene tests unitarios propios**: no hay ningún archivo de test en
`src/components/`. Lo que se verifica del módulo es con el typecheck, el lint, el build y el
runtime del servidor.

```bash
bun run typecheck    # tsc --noEmit: tipos de los props, del hook y del provider
bun run lint         # Biome: formato y reglas de React
bun run build        # build de producción: compila el layout, el barrel y los skeletons
bun run dev          # runtime: selector de paletas y skeletons de carga
```

La suite de tests del repo (`bun test`) **no cubre este módulo**: los 382 tests de 24 archivos son
del dominio `(dossier)`. La lista completa está en
[`../app/(dossier)/tests.md`](<../app/(dossier)/tests.md>).

## Qué se comprueba y cómo

| Qué | Cómo | Resultado esperado |
|---|---|---|
| Los props de `ThemeSwitcher` y el tipo del hook | `bun run typecheck` | Sin errores; `useTheme()` devuelve `{ theme: Theme, setTheme }` |
| El `ThemeProvider` con sus defaults | `bun run typecheck` + runtime del selector | Fuerza `enableSystem={false}`, `defaultTheme="rosepine-dark"` y las 4 paletas |
| La paleta activa y el estado del menú | Runtime en el navegador | El botón declara `aria-expanded`; la opción activa declara `aria-pressed`; el menú se cierra al elegir |
| La persistencia de la paleta | Runtime en el navegador | La elección queda en `localStorage` y se aplica al recargar (`<script>` anti-FOUC de `next-themes`) |
| El fallback sin paleta guardada | Runtime | El tema inicial es `rosepine-dark` (`enableSystem={false}`) |
| El script inline de `next-themes` en el HTML servido | `bun run build` + `PORT=3242 bun run start` + `curl` | Va **dentro de `<body>`** (no en `<head>`), con `("class","theme","rosepine-dark",null,["light","dark","rosepine-dark","rosepine-light"],null,false,true)`: `defaultTheme` `rosepine-dark`, `enableSystem` `false` y las 4 paletas |
| Que no haya script anti-FOUC propio | `curl` sobre `/` y `/d/dossier-demo` | Ningún `<script>` inline en `<head>` (los de `<head>` son todos externos) y `ANTI_FOUC_SCRIPT` ausente del HTML |
| Los skeletons de carga | Runtime en `/` y en `/d/<slug>` | `HomePageSkeleton` y `DocumentSkeleton` aparecen mientras carga la ruta |
| Que los skeletons no dupliquen landmarks | Revisión del HTML servido | Un solo `<main id="main-content">` por página |
| Que el barrel cliente sea el único importado por la app | `bun run build` | El build compila sin el error de SSR de Turbopack (`vercel/next.js#60449`) |

## Qué NO está cubierto

- **Sin tests unitarios**: no hay aserciones automatizadas sobre `useTheme`, `ThemeProvider`,
  `ThemeSwitcher` ni los skeletons. Un cambio en el comportamiento del selector puede pasar el
  typecheck y el build y sólo notarse en el navegador.
- **Sin runner de DOM**: no hay test de interacción (abrir el menú, elegir una paleta, persistir) ni
  de hidratación. La verificación es manual sobre el build; el HTML servido sí se inspeccionó con
  `curl` (script inline de `next-themes` dentro de `<body>`, `defaultTheme`, `enableSystem` y las
  cuatro paletas), pero sin aserción automatizada que lo fije.
- **`theming.v2.ts` no se importa en runtime**: es documentación ejecutable de los tokens; que
  coincida con `globals.css` se revisa a mano, no con un test.
- **Las primitivas de animación**: `motion` está montado (`LazyMotion features={domAnimation}
  strict`) pero ninguna animación se usa todavía; no hay nada que testear hasta que se agreguen.
- **La lista de tokens**: los 45 tokens de `theming.v2.ts` y los cuatro bloques de paleta de
  `globals.css` se mantienen a mano; una variable nueva tiene que actualizar los tres lugares
  (paletas, `@theme` y `theming.v2.ts`).

## Enlazados

- [`README.md`](README.md) — qué es el módulo y qué no hace.
- [`bugs.md`](bugs.md) — hallazgos del módulo (ninguno abierto).
- [`../../docs/components/README.md`](../../docs/components/README.md) — guía de la UI compartida.
