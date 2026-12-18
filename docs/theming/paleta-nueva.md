---
type: guide
status: active
created: 2026-12-18
tags: [theming, paleta, receta, css]
---

# Agregar una paleta nueva

Receta para sumar una quinta paleta (ejemplo: `ocean`). Son **6 pasos en 4 archivos**;
`ThemeSwitcher` no se toca porque arma el menú desde `THEMES`.

## Resumen

| # | Archivo | Qué hacer |
|---|---|---|
| 1 | `src/app/globals.css` | Nuevo bloque `:where(.ocean, .ocean body) { ... }` con las **45** variables |
| 2 | `src/components/hooks/theming.v2.ts` | Agregar `"ocean"` al tipo `Theme` |
| 3 | `src/components/hooks/useTheme.tsx` | Agregar `"ocean"` al tipo `Theme` y `{ value: "ocean", label: "Ocean" }` a `THEMES` |
| 4 | `src/app/layout.tsx` | Agregar `"ocean"` al array `themes` de `ThemeProvider` |
| 5 | `src/app/layout.tsx` | Agregar `"ocean"` al array `v` de `ANTI_FOUC_SCRIPT` |
| 6 | `src/components/atoms/ThemeSwitcher.tsx` | **No cambia**: itera `THEMES` y usa `item.value` |

El label de `THEMES` es solo texto visible; el valor tiene que coincidir con el nombre del bloque
CSS y con la clase que aplica `next-themes`.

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

## Paso 3 — `useTheme.tsx`

```ts
export type Theme = "light" | "dark" | "rosepine-dark" | "rosepine-light" | "ocean";

export const THEMES: { value: Theme; label: string }[] = [
  { value: "light", label: "Claro" },
  { value: "dark", label: "Oscuro" },
  { value: "rosepine-dark", label: "Rosepine oscuro" },
  { value: "rosepine-light", label: "Rosepine claro" },
  { value: "ocean", label: "Ocean" },
];
```

## Paso 4 — `layout.tsx`, `themes` del provider

```tsx
<ThemeProvider
  attribute="class"
  defaultTheme="system"
  enableSystem
  themes={["light", "dark", "rosepine-dark", "rosepine-light", "ocean"]}
  disableTransitionOnChange
>
```

## Paso 5 — `layout.tsx`, script anti-FOUC

En `ANTI_FOUC_SCRIPT`, sumá `"ocean"` al array `v`. Si no se agrega, la paleta no se aplica en el
primer paint y hay flash con el tema anterior hasta que hidrata.

## Paso 6 — Verificar

```bash
bun run typecheck
bun run lint
bun run test
bun run build
```

Abrí la app, elegí la paleta en el menú «Paleta» y comprobá que cambian fondo, tarjetas, bordes y
texto (los 4 roles base) y que al recargar no hay flash.
