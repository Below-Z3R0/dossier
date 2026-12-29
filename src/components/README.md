# components

## Qué es y por qué existe

UI compartida de Dossier: el sistema de theming v2 (4 paletas con `next-themes`), el selector de
paleta, la infraestructura de animación (`motion` vía `LazyMotion`) y los skeletons de carga. Existe
para que cualquier ruta o módulo de la app aplique el mismo tema, la misma barra y los mismos estados
de carga sin duplicar tokens ni hooks. Se instala con el repo y su única entrada externa son las
variables de `src/app/globals.css`; documentos relacionados: `docs/README.md`,
`../app/(dossier)/README.md`, [`tests.md`](tests.md) y [`bugs.md`](bugs.md).

## Qué NO hace

- No conoce el dominio Dossier: no importa `src/app/(dossier)/` ni lee `data/`.
- No define tokens ni valores de color: todo sale de `globals.css` (`bg-muted`, `border-border`,
  `bg-card`, `text-foreground`, `hover:bg-hover`, `bg-pressed`, `bg-popover`).
- No aporta primitivas de animación sin uso (`SectionReveal`, `TextReveal`, `StaggerGroup`,
  `BackgroundFX`, etc.): solo `domAnimation`, `LazyMotion` y los skeletons.
- No tiene un barrel único: la UI cliente se importa de `client-components.ts` y los skeletons de
  `scheletons.ts`.
- No monta el `ThemeProvider` ni el script anti-FOUC: eso vive en `src/app/layout.tsx`.
- No tiene iconos propios ni usa librerías de iconos; los símbolos son texto (`◐`, `✓`).

## Features

### Theming v2

- **Entrada:** `ThemeProvider` (wrapper de `next-themes`) recibe las props del provider con defaults
  `enableSystem = true`, `defaultTheme = "system"` y `themes = ["light", "dark", "rosepine-dark",
  "rosepine-light"]`; `ThemeSwitcher` acepta `className?: string`.
- **Salida:** `useTheme()` devuelve `{ theme, setTheme, mounted }` con `theme: Theme | null` (`null`
  mientras `mounted` es `false`: no afirma ninguna paleta; `ThemeSwitcher` usa `mounted` para el
  estado activo); `THEMES` trae los labels en español;
  `ThemeSwitcher` dibuja el botón «Cambiar paleta» con `aria-expanded`, el menú desplegable con
  `aria-pressed` en la activa y se cierra al elegir.
- **Errores:** no lanza; si `localStorage` no tiene una paleta válida, el script anti-FOUC de
  `layout.tsx` cae a `prefers-color-scheme` y `next-themes` aplica `system`. Los temas se cambian con
  `disableTransitionOnChange` para evitar transiciones globales.

### Animación (`motion` v14)

- **Entrada:** `Layout` raíz envuelve la barra y los children en `<LazyMotion features={domAnimation}
  strict>`; `Animations.tsx` re-exporta `domAnimation` y `LazyMotion` desde `motion/react`.
- **Salida:** el árbol queda listo para usar `m` (no `motion`) en componentes cliente; con `strict`
  usar `motion.div` rompe el build, lo que evita cargar el bundle completo (30 KB) en vez de `m`
  (4.6 KB).
- **Errores:** ninguno propio; cualquier primitiva futura debe usar `m` + `viewport={{ once: true }}`
  y variantes a nivel de módulo.

### Skeletons y loading

- **Entrada:** `SkeletonPulse` recibe `className?` para tamaño/forma; `HomePageSkeleton` y
  `DocumentSkeleton` no reciben props.
- **Salida:** `SkeletonPulse` es un bloque `animate-pulse rounded-md bg-muted`; `HomePageSkeleton`
  replica encabezado y tres tarjetas de la home; `DocumentSkeleton` replica encabezado, barra de
  filtros y 3 fichas fantasma. `skeletons/skeletonindex.tsx` re-exporta los tres y el barrel
  `scheletons.ts` los expone al resto de la app.
- **Errores:** ninguno; los skeletons son Server Components sin `<main>` ni `id="main-content"` para
  no duplicar landmarks mientras `loading.tsx` reemplaza la página. `animate-pulse` de Tailwind es
  el único pulso y está permitido; no hay loops propios.

## Cómo lo consume otro módulo

```tsx
import {
  domAnimation,
  LazyMotion,
  ThemeSwitcher,
} from "@/components/client-components";
import { ThemeProvider } from "@/components/hooks/themeProvider";
import { DocumentSkeleton } from "@/components/scheletons";

<ThemeProvider attribute="class" defaultTheme="system" enableSystem themes={[...]} disableTransitionOnChange>
  <LazyMotion features={domAnimation} strict>
    <ThemeSwitcher />
    {children}
  </LazyMotion>
</ThemeProvider>;
```

- `src/app/layout.tsx` importa `ThemeProvider`, `ThemeSwitcher`, `LazyMotion` y `domAnimation`; el
  resto de componentes de la app importa `ThemeSwitcher` desde el barrel
  `@/components/client-components` o los skeletons desde `@/components/scheletons`.
- `src/app/loading.tsx` devuelve `<HomePageSkeleton />`; `src/app/(dossier)/d/[slug]/loading.tsx`
  devuelve `<DocumentSkeleton />`.
- Los hooks y el átomo llevan `"use client"` en la hoja más baja (`themeProvider.tsx`,
  `useTheme.tsx`, `ThemeSwitcher.tsx`, `Animations.tsx`); `client-components.ts`, `scheletons.ts`,
  `types.ts`, `theming.v2.ts` y los skeletons se importan como Server Components.
- `theming.v2.ts` no se importa en runtime: es documentación ejecutable con `Theme`, `ThemeToken`
  (45 tokens, los mismos de `globals.css`), `TailwindUtility`, `THEME_PALETTES` y
  `ALL_TAILWIND_UTILITIES`.

## Archivos

| Archivo | Líneas | Qué hace | Expone | Depende de |
|---|---|---|---|---|
| `client-components.ts` | 2 | Barrel de la UI cliente | `domAnimation`, `LazyMotion`, `ThemeSwitcher` | `animations/Animations`, `atoms/ThemeSwitcher` |
| `scheletons.ts` | 5 | Barrel de los skeletons | `DocumentSkeleton`, `HomePageSkeleton`, `SkeletonPulse` | `skeletons/skeletonindex` |
| `types.ts` | 3 | Contratos de props de la UI compartida | `ThemeSwitcherProps` | — |
| `atoms/ThemeSwitcher.tsx` | 50 | Botón y menú de las 4 paletas con `aria-expanded`/`aria-pressed` | `ThemeSwitcher` | `hooks/useTheme`, `types` |
| `hooks/themeProvider.tsx` | 25 | Envuelve `next-themes` con las 4 paletas y default `system` | `ThemeProvider` | `next-themes` |
| `hooks/useTheme.tsx` | 37 | Hook tipado de tema con `mounted` y labels en español | `Theme`, `THEMES`, `useTheme` | `next-themes` |
| `hooks/theming.v2.ts` | 154 | Documentación ejecutable del sistema de tokens y utilities | `Theme`, `ThemeToken`, `TailwindUtility`, `THEME_PALETTES`, `ALL_TAILWIND_UTILITIES` | — |
| `animations/Animations.tsx` | 3 | Punto de entrada de `motion/react` para `LazyMotion` | `domAnimation`, `LazyMotion` | `motion/react` |
| `skeletons/skeletonindex.tsx` | 3 | Barrel interno de skeletons | `DocumentSkeleton`, `HomePageSkeleton`, `SkeletonPulse` | `skeletons/*` |
| `skeletons/SkeletonPulse.tsx` | 11 | Bloque pulsante base con `bg-muted` y `animate-pulse` | `SkeletonPulse`, `SkeletonPulseProps` | — |
| `skeletons/HomePageSkeleton.tsx` | 29 | Skeleton de la home (encabezado + 3 tarjetas) | `HomePageSkeleton` | `skeletons/SkeletonPulse` |
| `skeletons/DocumentSkeleton.tsx` | 39 | Skeleton del documento (encabezado + filtros + 3 fichas) | `DocumentSkeleton` | `skeletons/SkeletonPulse` |

Fuera del módulo, los consumidores son `src/app/layout.tsx` (layout con `ThemeProvider` y
`LazyMotion`), `src/app/loading.tsx` y `src/app/(dossier)/d/[slug]/loading.tsx`.

## Decisiones

### `motion` vía `LazyMotion` + re-export mínimo

- **Por qué:** el estándar exige `motion` con `LazyMotion features={domAnimation} strict`; cargar el
  bundle completo cuesta ~30 KB contra 4.6 KB de `m`, y el layout queda listo para animar sin tocar
  fichas todavía.
- **Alternativa descartada:** copiar `Animations.tsx` completo del template (`SectionReveal`,
  `TextReveal`, `StaggerGroup`, `BackgroundFX`, etc.) y sumar primitivas que Dossier no usa.
- **Costo:** hoy el único consumidor de `motion/react` es el propio layout; las primitivas se
  agregarán cuando un componente las necesite.

### Anti-FOUC inline en `<head>` y `ThemeProvider` envolviendo a `<body>`

- **Por qué:** el script aplica la clase de paleta antes del primer pintado sin pedir un chunk extra
  (`next/script` con `beforeInteractive` agrega un script externo y un provider intermedio); con
  `ThemeProvider` como padre directo de `<body>` (envuelve a `<body>`, sin `<div>` ni providers
  apilados entre medio) y `LazyMotion` dentro de `body` no hay `<div>` extra rompiendo el layout ni
  providers apilados que Turbopack rechaza.
- **Alternativa descartada:** `<Script strategy="beforeInteractive">` y un `<div>` envolvente como en
  el layout previo a R2.
- **Costo:** el script usa `dangerouslySetInnerHTML`; la regla `noDangerouslySetInnerHtml` de Biome
  queda desactivada solo para `src/app/layout.tsx` en `biome.json`, con el script como constante
  estática sin datos de usuario.

### `theming.v2.ts` sincronizado, sin tokens inventados

- **Por qué:** el tipo `ThemeToken` documenta los 45 tokens reales de `globals.css` (los cuatro
  bloques de paleta declaran exactamente los mismos) y `ALL_TAILWIND_UTILITIES` solo lista
  utilities que existen en `@theme`; si se agrega una variable, se actualizan las 4 paletas, `@theme`
  y este archivo.
- **Alternativa descartada:** copiar el archivo del template tal cual, que referencia tokens de
  portfolio (`text-foreground-muted`) y primitivas ausentes.
- **Costo:** mantener la lista a mano (no hay import de CSS en TypeScript).

### Skeletons separados del layout y sin `<main>`

- **Por qué:** `loading.tsx` reemplaza solo el contenido de la ruta mientras el layout sigue montado;
  si el skeleton trajera `<main id="main-content">` habría dos landmarks durante la transición. Los
  componentes van en `skeletons/` con un índice único para que el agregado sea en un archivo.
- **Alternativa descartada:** poner los skeletons inline en cada `loading.tsx`.
- **Costo:** tres bloques casi iguales en los dos skeletons; el pulso usa `animate-pulse` de
  Tailwind como el template.

### Dos barrels en vez de uno

- **Por qué:** el estándar separa la UI cliente de la que se puede importar como Server Component:
  `client-components.ts` reexporta `ThemeSwitcher`, `LazyMotion` y `domAnimation` (todo lo que
  arrastra `"use client"` o `motion`), y `scheletons.ts` reexporta los tres skeletons. Un barrel
  único mezclaba cliente y servidor y obligaba a los `loading.tsx` a entrar por el mismo archivo.
- **Alternativa descartada:** mantener `components.ts` con todo junto (el nombre no decía qué
  había detrás) o duplicar los imports en cada consumidor.
- **Costo:** un archivo más (`scheletons.ts`) y `skeletons/skeletonindex.tsx` queda como indice
  interno de `skeletons/`.

### `ThemeSwitcherProps` con `className` opcional

- **Por qué:** el contrato anterior (`Record<string, never>`) no documentaba nada útil y obligaba a
  que cualquier ajuste de layout se hiciera por fuera; `{ className?: string }` es opcional, no
  cambia el render por defecto y permite al layout (u otra barra) ubicar el botón.
- **Alternativa descartada:** borrar `types.ts` y el tipo (dejaba un archivo huérfano y un contrato
  sin documentar).
- **Costo:** un prop extra que hoy nadie pasa.
