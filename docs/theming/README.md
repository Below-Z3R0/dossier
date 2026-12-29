---
type: guide
status: active
created: 2026-12-18
tags: [theming, paletas, tokens, next-themes]
---

# Theming v2

Sistema de temas con 4 paletas y **45 variables CSS por paleta**, montado con `next-themes` y
`attribute="class"`. Los componentes no conocen la paleta activa: usan utilities de Tailwind que
leen variables CSS.

## Archivos

| Archivo | Rol |
|---|---|
| `src/app/globals.css` | Fuente de verdad: `@theme` y las 4 paletas con selectores `:where(...)` |
| `src/components/hooks/themeProvider.tsx` | Wrapper de `next-themes` que fija `enableSystem={false}`, `defaultTheme="rosepine-dark"`, `forcedTheme={undefined}` y las 4 paletas |
| `src/components/hooks/useTheme.tsx` | Hook tipado: `Theme`, `ThemeData` (labels), `useTheme()` |
| `src/components/hooks/theming.v2.ts` | Documentación ejecutable: `Theme`, `ThemeToken`, `TailwindUtility` |
| `src/components/atoms/ThemeSwitcher.tsx` | Botón «Paleta» con menú que itera `ThemeData` |
| `src/app/layout.tsx` | Monta el provider **dentro de `<body>`** (el anti-FOUC lo aporta `next-themes`), `LazyMotion` y la barra con `ThemeSwitcher` |

## Las 4 paletas

| Clase | Label en `ThemeData` | Origen | Descripción |
|---|---|---|---|
| `.dark` | `Dark` | Default | Violeta oscuro, fondo negro |
| `.light` | `Light` | Default | Violeta claro, fondo blanco |
| `.rosepine-dark` | `Rosepine-Dark` | Rosepine | Rosepine main (paleta inicial) |
| `.rosepine-light` | `Rosepine-Light` | Rosepine Dawn | Rosepine claro |

Cada paleta define **las mismas 45 variables**. Si falta una en una paleta, esa paleta hereda el
valor de otra y el sistema queda inconsistente. Los bloques de `globals.css` usan el selector
`:where(.dark, .dark body)` (y sus equivalentes) para cubrir tanto `<html>` como `<body>` con
especificidad 0.

## Cómo funciona el cambio de tema

```text
1. Usuario abre ThemeSwitcher y elige una paleta (ThemeData → toLowerCase())
2. setTheme(value) llama a next-themes
3. next-themes guarda el valor en localStorage ("theme")
4. next-themes aplica la clase en <html>
5. las utilities de Tailwind leen las variables CSS y cambian solas
```

- El tema inicial es **`rosepine-dark`** con `enableSystem={false}` (no sigue a
  `prefers-color-scheme`); la elección se guarda en `localStorage` bajo `"theme"`.
- `disableTransitionOnChange` evita el barrido de transiciones al cambiar de paleta.
- `useTheme()` devuelve `{ theme, setTheme }`: `theme` es siempre un `Theme`; hasta que monta cae a
  `"rosepine-dark"` y `ThemeSwitcher` marca la opción activa comparando contra `theme`.
- `ThemeData` es `["Light", "Dark", "Rosepine-Dark", "Rosepine-Light"]`; el `ThemeSwitcher`
  pasa cada label por `toLowerCase()` para obtener el valor de `Theme`. La convención es
  `Label` con mayúscula inicial y guiones entre palabras.

## Anti-FOUC

No hay script propio en el layout: `next-themes` renderiza un `<script>` inline antes de los
children del provider que lee `localStorage.theme`, lo valida contra la prop `themes`, resuelve
`"system"` con `prefers-color-scheme`, le pone la clase al `<html>` y setea `color-scheme`. Corre
antes del primer paint, así que no hay flash del tema por defecto. El `suppressHydrationWarning` de
`<html>` es necesario porque esa clase la agrega el script y no el HTML del server.

`ThemeProvider` se monta **dentro de `<body>`** (nunca envolviéndolo): next-themes renderiza su
propio `<script>` y si el provider es hijo de `<html>` ese script queda como hijo de `<html>` →
error de hidratación. Nada de `<head>` manual con `<script>` (React 19 lo rechaza).

## Agregar una variable nueva

1. Definir el valor en las **4 paletas** de `globals.css`.
2. Exponerla en `@theme` como `--color-<nombre>: var(--<nombre>);`.
3. Sumarla a `ThemeToken` (y a `TailwindUtility` si expone utilities) en
   `src/components/hooks/theming.v2.ts`.
4. Usarla siempre como utility (`bg-...`, `text-...`, `border-...`), nunca hardcodear colores.

## Agregar una paleta nueva

Son 7 pasos en 5 archivos: el bloque de CSS, el tipo `Theme` en `theming.v2.ts`, el tipo `Theme`,
`ThemeData` y la comparación de `useTheme.tsx`, y los dos arrays `themes` (`themeProvider.tsx` y
`layout.tsx`). El anti-FOUC no es un paso aparte: `next-themes` arma su `<script>` con el array
`themes` del provider.

La receta completa, con paths y nombres exactos, está en [`paleta-nueva.md`](paleta-nueva.md).

## Regla de los selectores

En `globals.css` las paletas se definen con selectores `:where(.paleta, .paleta body)` de
especificidad 0. Si necesitás aplicar variables a un subárbol, usá `:where()` para no subir la
especificidad:

```css
/* Bien: especificidad 0, no pisa nada */
:where(.dark, .dark body) { ... }

/* Mal: especificidad alta, pisa reglas posteriores */
.dark body { ... }
```

## Convenciones de uso

| Correcto | Incorrecto |
|---|---|
| `text-foreground`, `text-muted-foreground` | `text-white`, `text-background` |
| `bg-card`, `bg-muted`, `bg-popover` | `bg-slate-900/50`, `bg-border` |
| `border border-border` | `border` suelto o triple borde |
| `transition-colors` | `transition: all` |

Las clases que no existen en `@theme` compilan pero no hacen nada: el error es silencioso.
