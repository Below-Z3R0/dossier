---
type: guide
status: active
created: 2026-12-18
tags: [components, atomic-design, hooks, skeletons, barrel]
---

# Componentes

Qué vive en `src/components/` (UI compartida por todo el proyecto) y cómo se organiza. La UI
propia del dominio Dossier —`Card`, `FilterBar`, `DossierBrowser`, `DossierDocument`,
`DocumentError`— vive en `src/app/(dossier)/components/` y está documentada en
[`../../src/app/(dossier)/README.md`](<../../src/app/(dossier)/README.md>); no conoce Next ni el
sistema de archivos, solo recibe props.

## Estructura actual

```text
src/components/
  client-components.ts     barrel de la UI cliente (ThemeSwitcher, LazyMotion, domAnimation)
  scheletons.ts            barrel de los skeletons (DocumentSkeleton, HomePageSkeleton, SkeletonPulse)
  types.ts                 contratos de props de la UI compartida
  atoms/ThemeSwitcher.tsx  botón + menú de las 4 paletas (client)
  hooks/themeProvider.tsx  wrapper de next-themes
  hooks/useTheme.tsx       hook tipado: Theme, ThemeData, useTheme()
  hooks/theming.v2.ts      documentación ejecutable de tokens y utilities
  animations/Animations.tsx  re-exporta domAnimation y LazyMotion
  skeletons/SkeletonPulse.tsx, HomePageSkeleton.tsx, DocumentSkeleton.tsx, skeletonindex.tsx
  README.md                doc de este módulo
  tests.md                 cómo se verifica la UI compartida y qué no está cubierto
  bugs.md                  hallazgos del módulo
```

No hay `molecules/` ni `organisms/` compartidos todavía: la UI que existe o es primitiva de
`atoms/` o es del dominio Dossier. Cuando dos dominios compartan una pieza, se promueve acá.

## Atomic design

- `atoms/`: primitivas visuales sin lógica de negocio ni acceso a datos (`ThemeSwitcher`).
- `molecules/`: composición de atoms con interacción (se crea cuando aparece la necesidad).
- `organisms/`: secciones completas que reciben props tipadas (se crean cuando aparecen).
- Un componente por archivo, nombre = componente (`PascalCase`), named exports, props tipadas en
  `types.ts`. La dependencia va `organisms → molecules → atoms`; nunca al revés.

## Barrel

`src/components/client-components.ts` es la API pública del sistema de diseño:

```tsx
import { ThemeSwitcher } from "@/components/client-components";
```

El barrel reexporta componentes client y server; si Turbopack falla en SSR con
`Element type is invalid: ... but got: undefined` (bug `vercel/next.js#60449`), se importa directo
del archivo del componente client y el barrel se mantiene como API pública.

## Server vs Client

Por defecto todo es **Server Component**. `"use client"` va en la hoja más baja que necesita estado
o APIs del navegador:

```text
app/layout.tsx                 (server)
  ThemeProvider (client) + ThemeSwitcher (client)
  LazyMotion (client) -> {children} (server)
app/(dossier)/page.tsx         (server)
d/[slug]/page.tsx              (server)
  DossierBrowser               (client: estado de filtros + useMemo)
    FilterBar                  (client: controles nativos)
    Card                       (server, se renderiza dentro del cliente)
```

## Skeletons y estados de carga

- `src/app/error.tsx` y `src/app/loading.tsx` existen siempre; el error de `/d/[slug]` está
  además en `src/app/(dossier)/d/[slug]/loading.tsx`.
- Un skeleton por vista en `skeletons/`, todo indexado en `skeletonindex.tsx`:

| Skeleton | Cuándo se usa |
|---|---|
| `SkeletonPulse` | bloque base (`bg-muted animate-pulse rounded-md`) |
| `HomePageSkeleton` | `src/app/loading.tsx` |
| `DocumentSkeleton` | `src/app/(dossier)/d/[slug]/loading.tsx` |

- Los skeletons no usan `<main>` ni `id="main-content"` (los usa la página; duplicarlos da HTML
  inválido durante el streaming).
- `animate-pulse` de Tailwind es el único pulso; no se agregan loops propios.

## Cómo agregar un componente compartido

1. Definí si es `atom`, `molecule` u `organism` y creá el archivo con nombre PascalCase.
2. Declaralé props en `src/components/types.ts` y tipá `Record<...>` si tiene variantes.
3. Usá solo tokens de `globals.css`; nada de colores hardcodeados.
4. Exportalo en `src/components/client-components.ts` (si es cliente) o en
   `src/components/scheletons.ts` (si es un skeleton).
5. Si el componente nuevo es un skeleton, agregalo en `skeletons/` y exportalo en
   `skeletonindex.tsx`.
6. Actualizá `src/components/README.md` (tabla de archivos con `wc -l` real) y corré las
   verificaciones.
