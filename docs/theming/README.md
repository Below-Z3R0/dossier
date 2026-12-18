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
| `src/components/hooks/themeProvider.tsx` | Wrapper de `next-themes` con defaults (`enableSystem`, `defaultTheme="system"`, las 4 paletas) |
| `src/components/hooks/useTheme.tsx` | Hook tipado: `Theme`, `THEMES` con labels en español, `useTheme()` |
| `src/components/hooks/theming.v2.ts` | Documentación ejecutable: `Theme`, `ThemeToken`, `TailwindUtility` |
| `src/components/atoms/ThemeSwitcher.tsx` | Botón «Paleta» con menú de las 4 opciones |
| `src/app/layout.tsx` | `ThemeProvider` padre directo de `<body>`, script anti-FOUC inline en `<head>`, `LazyMotion` |

## Las 4 paletas

| Clase | Origen | Descripción |
|---|---|---|
| `.dark` | Default | Violeta oscuro, fondo negro |
| `.light` | Default | Violeta claro, fondo blanco |
| `.rosepine-dark` | Rosepine | Rosepine main |
| `.rosepine-light` | Rosepine Dawn | Rosepine claro |

Cada paleta define **las mismas 45 variables**. Si falta una en una paleta, esa paleta hereda el
valor de otra y el sistema queda inconsistente. Los bloques de `globals.css` usan el selector
`:where(.dark, .dark body)` (y sus equivalentes) para cubrir tanto `<html>` como `<body>` con
especificidad 0.

## Cómo funciona el cambio de tema

```text
1. Usuario abre ThemeSwitcher y elige una paleta
2. setTheme(item.value) llama a next-themes
3. next-themes guarda el valor en localStorage ("theme")
4. next-themes aplica la clase en <html>
5. las utilities de Tailwind leen las variables CSS y cambian solas
```

- El tema inicial es `system` (sigue a `prefers-color-scheme`); la elección manual lo reemplaza.
- `disableTransitionOnChange` evita el barrido de transiciones al cambiar de paleta.
- `useTheme()` devuelve `{ theme: Theme | null, setTheme, mounted }`: antes de montar `theme` es
  `null` y `ThemeSwitcher` usa `mounted` para no marcar una opción antes de hidratar.

## Anti-FOUC

`src/app/layout.tsx` pone un `<script>` inline en `<head>` con `dangerouslySetInnerHTML` (el único
del repo; Biome tiene `noDangerouslySetInnerHtml` apagado solo para `layout.tsx`). Lee
`localStorage.theme`; si es una de las 4 paletas aplica esa clase; si no, aplica `dark` o `light`
según `prefers-color-scheme`. `<html>` lleva `suppressHydrationWarning`.

`ThemeProvider` se monta como **padre directo de `<body>`** (no dentro), sin providers apilados
entre medio: es la estructura que Turbooplack acepta sin errores de scripts.

## Agregar una variable nueva

1. Definir el valor en las **4 paletas** de `globals.css`.
2. Exponerla en `@theme` como `--color-<nombre>: var(--<nombre>);`.
3. Sumarla a `ThemeToken` (y a `TailwindUtility` si expone utilities) en
   `src/components/hooks/theming.v2.ts`.
4. Usarla siempre como utility (`bg-...`, `text-...`, `border-...`), nunca hardcodear colores.

## Agregar una paleta nueva

La receta completa (5 archivos, 6 pasos) está en [`paleta-nueva.md`](paleta-nueva.md).

## Convenciones de uso

| Correcto | Incorrecto |
|---|---|
| `text-foreground`, `text-muted-foreground` | `text-white`, `text-background` |
| `bg-card`, `bg-muted`, `bg-popover` | `bg-slate-900/50`, `bg-border` |
| `border border-border` | `border` suelto o triple borde |
| `transition-colors` | `transition: all` |

Las clases que no existen en `@theme` compilan pero no hacen nada: el error es silencioso.
