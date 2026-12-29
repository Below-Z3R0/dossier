---
type: guide
status: active
created: 2026-12-18
tags: [theming, paleta, receta, css]
---

# Agregar una paleta nueva

Receta para sumar una quinta paleta (ejemplo: `ocean`). Son **7 pasos en 5 archivos** más la
verificación final;
`ThemeSwitcher` no se toca porque arma el menú desde `ThemeData`. El anti-FOUC no es un paso
aparte: `next-themes` arma su `<script>` con el array `themes` del provider.

## Resumen

| # | Archivo | Qué hacer |
|---|---|---|
| 1 | `src/app/globals.css` | Nuevo bloque `:where(.ocean, .ocean body) { ... }` con las **45** variables |
| 2 | `src/components/hooks/theming.v2.ts` | Agregar `"ocean"` al tipo `Theme` |
| 3 | `src/components/hooks/useTheme.tsx` | Agregar `"ocean"` al tipo `Theme` y `"Ocean"` a `ThemeData` |
| 4 | `src/components/hooks/useTheme.tsx` | Agregar `resolvedTheme === "ocean"` a la comparación de `currentTheme` |
| 5 | `src/components/hooks/themeProvider.tsx` | Agregar `"ocean"` al array `themes` del `NextThemesProvider` |
| 6 | `src/app/layout.tsx` | Agregar `"ocean"` al array `themes` de `<ThemeProvider>` |
| 7 | `src/components/atoms/ThemeSwitcher.tsx` | **No cambia**: itera `ThemeData` y pasa el label por `toLowerCase()` |

> El wrapper `themeProvider.tsx` **fuerza** `enableSystem`, `defaultTheme` y `themes` **después**
> de `{...props}`: los props que llegan del `layout.tsx` para esos tres campos se ignoran. Por eso
> los pasos 5 y 6 hacen los dos: el del provider es el que manda y el del layout documenta la
> intención y mantiene el layout legible.

## Paso 1 — Bloque de la paleta en `globals.css`

Copiá el bloque de una paleta existente (por ejemplo `:where(.rosepine-light, .rosepine-light body)`)
y cambiá los 45 valores. El bloque nuevo va después de la última paleta. Los nombres de las
variables son exactamente los de `ThemeToken` en `theming.v2.ts`.

```css
:where(.ocean, .ocean body) {
  --background: #0b1d2a;
  --background-foreground: #d7e6f0;
  /* ... las 45 variables con los mismos nombres que las otras paletas ... */
  --iris: #4cc3e0;
}
```

Si la paleta introduce un token que no existe, primero agregalo a las 4 paletas actuales, a
`@theme` (`--color-<nombre>: var(--<nombre>);`) y a `theming.v2.ts` (ver `README.md` de esta
carpeta).

## Paso 2 — `theming.v2.ts`

```ts
export type Theme =
  | "light"
  | "dark"
  | "rosepine-dark"
  | "rosepine-light"
  | "ocean";
```

## Paso 3 — `useTheme.tsx`: tipo y `ThemeData`

```ts
export type Theme =
  | "light"
  | "dark"
  | "rosepine-dark"
  | "rosepine-light"
  | "ocean";

export const ThemeData: string[] = [
  "Light",
  "Dark",
  "Rosepine-Dark",
  "Rosepine-Light",
  "Ocean",
];
```

### La regla del label

`ThemeSwitcher` hace `setTheme(cat.toLowerCase() as Theme)`, así que el label debe pasar a
`toLowerCase()` sin espacios ni caracteres raros:

| Label en `ThemeData` | `toLowerCase()` | Estado |
|---|---|---|
| `"Ocean"` | `"ocean"` | Correcto |
| `"Ocean-Dark"` | `"ocean-dark"` | Correcto |
| `"OCEAN"` | `"ocean"` | Funciona, pero rompe el estilo de labels |
| `"Ocean "` (con espacio) | `"ocean "` | **Roto**: el espacio va al nombre de la clase |

La convención es `Label` con mayúscula inicial y guiones entre palabras (`"Rosepine-Dark"`).

## Paso 4 — `useTheme.tsx`: resolución del tema actual

`useTheme` valida `resolvedTheme` contra la lista de valores conocidos y cae a `"rosepine-dark"`.
Si no agregás `"ocean"` a esa comparación, el hook no reporta `ocean` como tema activo (el
`setTheme("ocean")` aplica la clase igual, pero el estado activo del menú queda mal):

```ts
const currentTheme: Theme =
  mounted &&
  (resolvedTheme === "dark" ||
    resolvedTheme === "light" ||
    resolvedTheme === "rosepine-dark" ||
    resolvedTheme === "rosepine-light" ||
    resolvedTheme === "ocean")
    ? resolvedTheme
    : "rosepine-dark";
```

## Paso 5 — `themeProvider.tsx`

```tsx
<NextThemesProvider
  {...props}
  enableSystem={false}
  defaultTheme="rosepine-dark"
  forcedTheme={undefined}
  themes={["light", "dark", "rosepine-dark", "rosepine-light", "ocean"]}
>
```

## Paso 6 — `layout.tsx`

```tsx
<ThemeProvider
  attribute="class"
  defaultTheme="rosepine-dark"
  enableSystem={false}
  themes={["light", "dark", "rosepine-dark", "rosepine-light", "ocean"]}
  disableTransitionOnChange
>
```

## Paso 7 — `ThemeSwitcher.tsx`

No cambia: itera `ThemeData`, calcula `cat.toLowerCase() as Theme` y marca la opción activa con
`theme === value`. Con el paso 3 la paleta nueva aparece sola en el menú.

## Paso 8 — Verificar

```bash
bun run typecheck
bun run lint
bun run test
bun run build
```

Abrí la app, elegí la paleta en el menú «Paleta» y comprobá que cambian fondo, tarjetas, bordes y
texto (los 4 roles base) y que al recargar no hay flash (el script de `next-themes` toma el valor
de `localStorage`).
