---
type: guide
status: active
created: 2026-12-18
tags: [motion, animaciones, lazyload, nextjs]
---

# Motion

Animaciones con `motion` (v14), importado desde `motion/react`. En Dossier está montada la
infraestructura (`LazyMotion + domAnimation`); todavía no hay animaciones de entrada en las fichas.

## Archivos

| Archivo | Rol |
|---|---|
| `src/components/animations/Animations.tsx` | `"use client"`: re-exporta `domAnimation` y `LazyMotion` de `motion/react` |
| `src/components/client-components.ts` | Expone `domAnimation`, `LazyMotion` y `ThemeSwitcher` como API del sistema de diseño |
| `src/app/layout.tsx` | Envuelve barra de tema y `{children}` en `<LazyMotion features={domAnimation} strict>` |

## LazyMotion + m

`layout.tsx` envuelve la app en `<LazyMotion features={domAnimation} strict>`. Con `strict` hay que
usar el componente `m` en lugar de `motion`; `m` no arrastra el código completo de animaciones al
bundle.

```tsx
"use client";

import { m } from "motion/react";

export function MiBloque() {
  return <m.div initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} />;
}
```

Usar `motion.div` dentro de `LazyMotion strict` rompe el build.

## Cómo agregar una animación

1. Crear el componente en `src/components/animations/` (o entre las primitivas de
   `Animations.tsx` si es genérica) con `"use client"` si usa hooks o Motion.
2. Importarlo desde `@/components/client-components` (si el barrel mezcla client y server rompe el SSR por
   el bug de Turbopack `vercel/next.js#60449`: en ese caso importá directo del archivo).
3. Usar `m` (nunca `motion`), variantes definidas a nivel de módulo y `viewport={{ once: true }}` en
   las animaciones de entrada.
4. Para animar listas que salen/entran (filtros), usar `AnimatePresence` y `layout`.
5. No hay dependencias extra: `motion` ya está instalado en `package.json`.

Las primitivas de referencia del template (`SectionReveal`, `TextReveal`, `StaggerGroup`, etc.) se
pueden copiar de `~/Documents/Github/Nextjs-Template/nextjs-template/src/components/animations/Animations.tsx`
cuando alguna se necesite; hoy no se copiaron para no dejar código muerto.

## Reglas

- **NUNCA** loops infinitos salvo que estén controlados (`isLoading`).
- **NUNCA** `IntersectionObserver` manual: se usa `whileInView`.
- `viewport={{ once: true }}` en animaciones de entrada; si no, se repiten al entrar/salir.
- Las variantes van a nivel de módulo, no inline en cada render.
- `StaggerItem` no define `initial` ni `whileInView`: hereda del padre.
- `"use client"` en la hoja más baja (el componente animado), no en un organism que envuelve
  children de servidor.
- Por defecto las fichas del dossier **no** se animan; si se agrega una animación, respetar los
  tokens y no bloquear la lectura de datos.
