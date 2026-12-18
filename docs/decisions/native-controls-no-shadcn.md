---
type: decision
status: active
created: 2026-12-18
tags: [decision, ui, shadcn, tailwind]
---

# Decision: controles nativos y tokens propios; shadcn no se instala

## Contexto

La barra de filtros necesita botones segmentados, un `<select>` y un buscador. El usuario permitió
usar componentes de shadcn **siempre que se curaran** a la arquitectura y al sistema de diseño
propio (un solo sistema para todo).

## Decisión

Los controles de `FilterBar` son nativos (`<button type="button" aria-pressed>`, `<select>`,
`<input type="search">`) estilados con los tokens de `globals.css`. No se instala shadcn, Base UI,
Radix, `cva` ni utilidades de clases.

## Alternativas descartadas

- **shadcn actual**: hoy se apoya en Base UI y agrega su propio CSS (`cn-*`) más `cva`: sería un
  segundo sistema de estilos y dependencias para tres controles simples.
- **Radix + un `Select` custom**: más JS y foco/teclado a mantener sin necesidad.

## Consecuencias

- Cero dependencias de UI; el comportamiento es el del navegador y los estilos salen de tokens.
- Si un componente de shadcn se llegara a necesitar, se copia el patrón (props tipadas,
  `data-slot`, variantes por `Record`) y se adaptan las clases a los tokens, nunca su CSS.
