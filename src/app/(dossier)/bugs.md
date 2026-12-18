# Bugs y refactors — (dossier)

## Hallazgos abiertos

Revisión de integridad en contexto cero del refactor de arquitectura (HEAD `726742c`), contra
`project-code-standards` (`modular-architecture.md`, `nextjs-portfolio-standards.md`),
`Nextjs-Template/.hermes.md` y `Dossier/.hermes.md`. Los H1–H3, M1–M3 y B1–B8 del review anterior
quedaron resueltos; abajo van los hallazgos nuevos.

Conteo: **CRÍTICO 0 · ALTO 1 · MEDIO 3 · BAJO 7**.

### H-A1 — `decodeURIComponent` sin guardia: URI malformado da 500 en vez de 404

- **Dónde:** `src/proxy.ts:12`
- **Qué se rompe:** `decodeURIComponent(match[1])` lanza `URIError` con un `%` malformado. El proxy
  no lo captura, así que un `GET /d/%E0%A4%A` termina en error de servidor (500) en vez de 404.
- **Cómo se reproduce:** `curl -i 'http://localhost:3000/d/%E0%A4%A'`. También lo dispara el test
  `proxy.edge.test.ts` (archivo concurrente, ver nota del worktree): `call("/d/%E0%A4%A")` lanza
  `URIError: URI error` en `decodeURIComponent`.
- **Impacto:** URL basura = 500 y ruido en logs; ruta pública sin validar entrada.
- **Fix:** envolver el decode en `try/catch` y, si falla, `return NextResponse.next()` o el rewrite a
  `/__no-encontrado` (cualquier slug que no decodifica es inválido y no existe).

### H-M1 — Symlink `.json`: alcanzable en `/d/<slug>` pero invisible en `/` y en `check`

- **Dónde:** `src/infrastructure/fs/FileDocumentRepository.ts:31` (`entry.isFile()` sobre `Dirent`)
  vs `:42` (`statSync(...).isFile()`, que sigue symlinks).
- **Qué se rompe:** `listSlugs()` ignora symlinks (`Dirent.isFile()` es false para un symlink),
  mientras `exists()` devuelve true si el symlink apunta a un archivo. Un `data/enlace.json ->
  dossier-demo.json` no aparece en `/`, no lo valida `bun run check` (`checkData` usa
  `listDocuments` → `listSlugs`), pero `/d/enlace` responde 200 y renderiza el documento.
- **Cómo se reproduce:** `ln -s dossier-demo.json data/enlace.json` → `/` no muestra `enlace`,
  `bun run check` no lo cuenta, `curl -I http://localhost:3000/d/enlace` da 200.
- **Impacto:** índice y validación mienten por omisión; documento accesible sin aparecer ni validarse.
- **Fix:** decidir una política y aplicarla en los dos lados: o `await stat()` (sigue symlink) en
  `listSlugs`, o `lstatSync(...).isFile()` en `exists()` para rechazar symlinks.

### H-M2 — Carrera entre proxy y página: soft-404 con status 200

- **Dónde:** `src/app/(dossier)/d/[slug]/page.tsx:15` (`has()` + `notFound()`) y
  `src/app/(dossier)/README.md:83-84` (lo documenta como costo).
- **Qué se rompe:** si el archivo existe cuando corre el proxy pero se borra antes de que la página
  lea `has()`, `notFound()` se ejecuta con el stream de `loading.tsx` ya abierto: se ve 404 en la
  UI con HTTP 200 (soft-404). La rama `invalid_slug`/`not_found` de `page.tsx:20-22` es inalcanzable
  vía proxy salvo por esa carrera (el proxy ya reescribió cualquier slug inválido o inexistente).
- **Cómo se reproduce:** con `bun run dev`, abrir `/d/dossier-demo` y borrar
  `data/dossier-demo.json` en la misma ventana de milisegundos (o interponer un `sleep` en `has`);
  la respuesta llega 200 con el `not-found.tsx`.
- **Impacto:** estado HTTP incorrecto en una ventana chica; bots/curl ven 200.
- **Fix:** si no se quiere la carrera, mover el chequeo a un solo lugar: leer en la página y
  renderizar `DocumentError` con `not_found` (sin `notFound()`) cuando el proxy ya filtró, o quitar
  `loading.tsx` de esa ruta (no recomendado por el estándar). Como mínimo, documentar el 200 en el
  README sin llamarlo «404 real».

### H-M3 — El puerto `exists()`/`readRaw()` confía en el slug; la única guardia es el service

- **Dónde:** `src/infrastructure/fs/FileDocumentRepository.ts:42` y `:49` (`path.join(this.dataDir,
  `${slug}.json`)`), `src/app/(dossier)/ports/document-repository.ts:9`.
- **Qué se rompe:** ni el puerto ni el adapter validan el slug, y el contrato no lo dice: el adapter
  hace `path.join` directo. `repository.exists("../fuera")` da true para un archivo fuera del
  `dataDir` y `repository.exists("")` busca `data/.json` (demostrado en `documents.edge.test.ts`).
  Hoy la UI está a salvo porque `documentsService.has()` corta con `isValidSlug` antes de llamar al
  puerto, y `readDocument` también; cualquier consumidor nuevo del puerto (script, otro service,
  test) hereda la defensa en un solo punto.
- **Cómo se reproduce:** `node -e` con `new FileDocumentRepository(dir).exists("../archivo")` →
  true si existe `archivo.json` junto a `dir` (lo cubre el test nuevo de `documents.edge.test.ts`).
- **Impacto:** acoplamiento de seguridad frágil; el port no documenta la precondición.
- **Fix:** validar en el adapter (`if (!isValidSlug(slug)) return false` / devolver `not_found`), o
  documentar la precondición en el tipo del puerto y testear el adapter con slugs hostiles.

### H-B1 — Rewrite a `/__no-encontrado`, una ruta que no existe

- **Dónde:** `src/proxy.ts:15`; sin ruta `src/app/__no-encontrado/` en el árbol.
- **Qué se rompe:** el 404 depende de que Next responda 404 para un path sin ruta. Funciona hoy
  (verificado por el orquestador: 404), pero es un path mágico sin dueño: si alguien crea
  `src/app/__no-encontrado/page.tsx` (o un route group equivalente), todo `/d/<slug>` inexistente
  pasa a 200 con esa página.
- **Cómo se reproduce:** crear `src/app/__no-encontrado/page.tsx` con `export default () => null` y
  pedir `/d/no-existe` → 200.
- **Impacto:** acoplamiento oculto; el README (`(dossier)/README.md:81-82`) ni siquiera nombra el
  path, dice «reescribe a la ruta not-found».
- **Fix:** agregar `src/app/__no-encontrado/page.tsx` que llame a `notFound()` (así el 404 es
  explícito y el path queda reservado) y nombrarlo en el README.

### H-B2 — README raíz ubica `proxy.ts` dentro de `src/app/`

- **Dónde:** `README.md:156` (árbol de Arquitectura: `src/app/` → `layout.tsx`, `loading.tsx`,
  `proxy.ts`), contra `src/proxy.ts` real (`ls src/proxy.ts`; `src/app/proxy.ts` no existe).
- **Qué se rompe:** el mapa de archivos apunta a una ruta inexistente.
- **Impacto:** desorienta a quien busca el proxy; contradice `(dossier)/README.md:81` (`src/proxy.ts`).
- **Fix:** sacar `proxy.ts` del bloque `src/app/` y ponerlo al nivel de `src/` (junto a
  `utilities/` e `infrastructure/`).

### H-B3 — README raíz lista `not_found` como error posible de `bun run check`

- **Dónde:** `README.md:84-85` («Los errores posibles por archivo son los mismos de `readDocument`:
  `invalid_slug`, `invalid_json`, `invalid_document` (con sus issues), `read_error` y `not_found`»).
- **Qué se rompe:** `checkData` parte de `listDocuments` → `listSlugs` (solo archivos presentes);
  `not_found` solo aparece si el archivo desaparece entre `readdir` y `readFile`. En la práctica el
  reporte no lo produce; `check.test.ts` no tiene ningún caso `not_found`.
- **Impacto:** documenta un caso que no se puede observar en el CLI.
- **Fix:** aclarar que `not_found` solo puede darse por carrera, o sacarlo de la lista del CLI.

### H-B4 — README del dominio omite `exists` en el contrato del puerto

- **Dónde:** `src/app/(dossier)/README.md:121` («El puerto (...) expone `listSlugs()` y
  `readRaw(slug)` con `RawReadResult`») contra `ports/document-repository.ts:6-10`, que declara
  `exists(slug: string): boolean` (y la tabla de la línea 134 sí lo lista).
- **Qué se rompe:** la prosa contradice al código y a su propia tabla.
- **Impacto:** quien implemente otro adapter se olvida de `exists`.
- **Fix:** agregar `exists(slug)` y su semántica síncrona a esa frase.

### H-B5 — Referencias residuales a `src/lib` y `src/dossier` en el README del dominio

- **Dónde:** `src/app/(dossier)/README.md:165`, `:175`, `:212` (`src/lib/documents.ts`, `src/lib y
  src/dossier eran dos mitades…`). `grep -rnE "src/dossier|src/lib" README.md docs/ src/` solo
  encuentra esas tres líneas.
- **Qué se rompe:** son menciones históricas («alternativa descartada»), no describen el árbol actual
  y el encargo pedía que no quedaran referencias a `src/dossier`/`src/lib` en doc.
- **Impacto:** cosmético; confunde si alguien las lee como rutas vigentes.
- **Fix:** reescribirlas como «el service anterior en `src/lib/documents.ts` (eliminado)» o
  directamente «el refactor anterior».

### H-B6 — Tabla `## Archivos` del dominio incluye filas de tests y de docs

- **Dónde:** `src/app/(dossier)/README.md:130-155` (filas `__tests__/*.test.ts`, `README.md`,
  `tests.md`, `bugs.md`). `readme-estructura-check` exige una fila por archivo de producción (sin
  tests); las seis secciones y los `wc -l` sí coinciden con HEAD.
- **Qué se rompe:** incumplimiento formal de la regla 4; además la tabla envejece con cada test nuevo
  (hoy el working tree ya tiene 2 archivos de test de más, ver nota del worktree).
- **Impacto:** cosmético/formal.
- **Fix:** dejar en la tabla solo archivos de producción y listar los tests en `tests.md`.

### H-B7 — `useTheme` devuelve `"rosepine-dark"` cuando todavía no montó

- **Dónde:** `src/components/hooks/useTheme.tsx:29-30` (`mounted && isTheme(resolvedTheme) ?
  resolvedTheme : "rosepine-dark"`).
- **Qué se rompe:** antes de la hidratación `theme` vale `"rosepine-dark"` aunque el tema real sea
  `system` (claro/oscuro). El `ThemeSwitcher` se salva porque usar `mounted` en `active`, pero el
  contrato del hook dice que `theme` es el tema actual y miente; cualquier consumidor que no mire
  `mounted` pinta la paleta equivocada.
- **Cómo se reproduce:** renderizar un componente cliente que muestre `useTheme().theme` en SSR:
  sale `rosepine-dark` aunque `defaultTheme="system"`.
- **Impacto:** UX/contrato engañoso; no rompe hoy la UI.
- **Fix:** tipar `theme: Theme | undefined` (o `null`) mientras `!mounted`, o usar el default real
  `"system"` sin afirmar una paleta.

### Verificado sin hallazgo (con la evidencia)

- **Árbol y capas:** no existen `src/dossier/`, `src/lib/`, `modules/`, `pages/`, `shared/` ni
  `index.ts`; `find src -type f` solo muestra `(dossier)/`, `components/`, `utilities/`,
  `infrastructure/fs/`, `app/*` y `proxy.ts`. `infrastructure/fs/FileDocumentRepository.ts:4-7` solo
  importa el puerto; `utilities/{slug,text}.ts` no importan dominio; `grep -rn 'from "next'`
  sobre `(dossier)/components`, `services`, `schemas.ts`, `types.ts`, `infrastructure`, `utilities`
  no devuelve nada; `page.tsx`/`d/[slug]/page.tsx` delegan en `composition.ts` (9 líneas).
- **Theming:** `globals.css` tiene 4 bloques `:where(.paleta, .paleta body)` con exactamente 45
  tokens cada uno y los mismos nombres (diff de conjuntos vacío); `theming.v2.ts` `ThemeToken` = 45
  nombres, idéntico al CSS (diff vacío); todos los colores usados en `className` existen en
  `@theme` (`bg-destructive-soft`, `text-footer`, `bg-pressed`, `hover:bg-hover`, etc.).
- **Layout:** `layout.tsx:13` script anti-FOUC inline en `<head>` (`:26-28`), `ThemeProvider` padre
  directo de `<body>` (`:29-44`), `LazyMotion features={domAnimation} strict` (`:37`),
  `suppressHydrationWarning` en `<html>` (`:24`), 4 paletas (`:33`); override de Biome
  `noDangerouslySetInnerHtml` acotado a `src/app/layout.tsx` (`biome.json` overrides), único
  `dangerouslySetInnerHTML` del repo.
- **Skeletons/loading/error:** `HomePageSkeleton` y `DocumentSkeleton` no tienen `<main>` ni
  `id="main-content"` (grep); `error.tsx` no muestra `error.message`, loguea con tag `[error]`;
  `DocumentError` muestra mensaje genérico + issues de Zod.
- **Datos y docs:** `git diff --stat main -- docs/schema.md examples/dossier-demo.json
  data/dossier-demo.json` vacío (intactos respecto de `main`); `AGENTS.md` ignorado en
  `.gitignore:9` y no trackeado (`git ls-files AGENTS.md` vacío); `scripts/check.ts` imprime
  `OK/ERROR`, issues con `(raíz)` y sale 1 con fallas (coincide con README:77-82).
- **Proxy (lo que sí está bien):** regex `/^\/d\/([^/]+)\/?$/` no matchea `/d/a/b` (cae a 404 de
  Next), `%2F` decodifica a `/` → slug inválido → 404, `/d/dossier-demo/` con barra final funciona,
  query fuera del pathname.

## README contra código

| Afirmación (archivo:línea) | Código/evidencia | Resultado |
|---|---|---|
| `README.md:156` `proxy.ts` vive en `src/app/` | `src/proxy.ts`; `src/app/proxy.ts` no existe | **no coincide** (H-B2) |
| `README.md:176` «7 archivos de test» | HEAD: `git ls-files __tests__` = 7; working tree: 9 (2 concurrentes) | coincide con HEAD / **no** con working tree |
| `README.md:13` lint/typecheck/test/build/check en 0 | no recorro lint/typecheck/build en esta revisión; `bun run test` hoy sale 1 por test concurrente `proxy.edge.test.ts` | (verificar) |
| `README.md:84-85` `not_found` posible en `bun run check` | `checkData` → `listDocuments` → `listSlugs`; solo por carrera | parcial (H-B3) |
| `README.md:180` `components.ts` expone `ThemeSwitcher`, `LazyMotion`, `domAnimation` | `src/components/components.ts:1-2` | coincide |
| `README.md:189-190` `utilities` = `slug`, `normalizeText` | `src/utilities/slug.ts`, `src/utilities/text.ts` | coincide |
| `README.md:154-158` layout: anti-FOUC en `<head>`, `ThemeProvider` padre de `body`, `LazyMotion` | `layout.tsx:13,26-28,29-44,37` | coincide |
| `README.md:223-225` `loading.tsx` sin `<main>`; 404 vía proxy con `has` | skeletons sin `main`; `proxy.ts:13` | coincide |
| `README.md:134-137` 4 paletas, `defaultTheme="system"`, anti-FOUC inline | `layout.tsx:13,31-34`; `themeProvider.tsx:6-20` | coincide |
| `README.md:229-231` stack (React 19, Next 16, motion 14, next-themes, Zod, Bun, Biome) | `package.json` | coincide |
| `README.md:234-243` comandos `dev/build/start/lint/typecheck/test/check` | `package.json:scripts` + `scripts/check.ts` | coincide |
| `src/components/README.md` seis secciones `##` y tabla `## Archivos` con `wc -l` | `grep -c '^## '` = 6; `wc -l` de los 12 archivos coincide (2/3/50/25/37/154/3/3/11/29/39/156) | coincide |
| `src/components/README.md:7-9` no define tokens, todo sale de `globals.css` | `ThemeSwitcher.tsx:18,37-38`, `SkeletonPulse.tsx:8` usan solo utilities de `@theme` | coincide |
| `src/components/README.md:17-18` no aporta primitivas sin uso (`SectionReveal`, `BackgroundFX`, …) | `animations/Animations.tsx` (3 líneas) solo re-exporta `domAnimation`/`LazyMotion` | coincide |
| `src/components/README.md:78-80` `"use client"` en `themeProvider`, `useTheme`, `ThemeSwitcher`, `Animations` | `grep -rln '"use client"' src` los lista a los 4 (+ `error.tsx`, `DossierBrowser`, `FilterBar`) | coincide |
| `src/components/README.md:81-83` `theming.v2.ts` con `ThemeToken` de 45 tokens = `globals.css` | diff de conjuntos ThemeToken vs bloques de paleta: vacío | coincide |
| `src/components/README.md:100` `README.md` 156 líneas | `wc -l` = 156 | coincide |
| `src/app/(dossier)/README.md` seis secciones `##` | `grep -c '^## '` = 6 | coincide |
| `src/app/(dossier)/README.md:130-155` tabla `## Archivos` con `wc -l` | HEAD: todos coinciden (260/113/10/139/50/9/143/109/58/57/44/68/34/5/102/568/121/181/109/247/212/230/182/182); working tree: `documents.edge.test.ts` 364 y faltan `exists.test.ts`/`proxy.edge.test.ts` | coincide con HEAD / **no** con working tree |
| `src/app/(dossier)/README.md:130-155` filas de tests y docs en `## Archivos` | regla 4 (`readme-estructura-check`): solo producción | parcial (H-B6) |
| `src/app/(dossier)/README.md:47-54` `has(slug)` = `isValidSlug` + `statSync().isFile()`, síncrono | `documents-service.ts:16-18`, `FileDocumentRepository.ts:40-46` | coincide |
| `src/app/(dossier)/README.md:121-122` puerto expone `listSlugs()` y `readRaw(slug)` | `ports/document-repository.ts:6-10` también declara `exists` | parcial (H-B4) |
| `src/app/(dossier)/README.md:130-137` `ports/document-repository.ts` 10 líneas expone `exists` | `wc -l` = 10; `exists` en :9 | coincide |
| `src/app/(dossier)/README.md:81-82` «reescribe a la ruta not-found» | `proxy.ts:15` reescribe a `/__no-encontrado`, que no es una ruta | parcial (H-B1) |
| `src/app/(dossier)/README.md:83-84` carrera proxy→lectura da status 200 | `d/[slug]/page.tsx:15,20-22`; documentado, pero el README llama «404 real» al flujo | parcial (H-M2) |
| `src/app/(dossier)/README.md:165,175,212` menciona `src/lib` / `src/dossier` | `ls` no existen; grep solo esas 3 líneas | parcial (H-B5) |
| `src/app/(dossier)/README.md:14-15` adapter en infra, sin Next en components | `grep` de imports `next` en components/services/infra/utilities: vacío | coincide |
| `src/app/(dossier)/README.md:50-51` `exists` true para archivo regular | `FileDocumentRepository.ts:42` `statSync().isFile()` | coincide (symlinks: H-M1) |
| `src/app/(dossier)/tests.md:6` «7 archivos, 90 tests» | HEAD: 7 archivos; mi corrida: 9 archivos, 114 tests, 1 fail (concurrentes) | coincide con HEAD / **no** con working tree |
| `src/app/(dossier)/tests.md:12` solo `documents.test.ts` lee `data/dossier-demo.json` | `grep` data/dossier-demo: solo `documents.test.ts` (`schema.test.ts` lee `examples/dossier-demo.json`) | coincide |
| `src/app/(dossier)/tests.md:162-182` qué no está cubierto (render, proxy, `read_error`, EACCES) | `proxy.edge.test.ts` y `exists.test.ts` concurrentes cubren proxy/exists; el resto sigue sin test | parcial (working tree) |
| `docs/README.md` índice: 2 `##` (Contenido, Comandos) | es índice, no README de módulo; links a `schema.md`, `screenshot.png`, READMEs existen | coincide / 6 secciones no aplica |
| `docs/README.md:30` «7 archivos, 90 tests» | igual que `tests.md:6` | coincide con HEAD / **no** working tree |
| `docs/schema.md`, `examples/dossier-demo.json`, `data/dossier-demo.json` sin cambios vs `main` | `git diff --stat main -- …` vacío | coincide |
| `.gitignore:9` `AGENTS.md` ignorado y no trackeado | `git check-ignore -v AGENTS.md`; `git ls-files AGENTS.md` vacío | coincide |
| `biome.json` override `noDangerouslySetInnerHtml` solo en `src/app/layout.tsx` | `biome.json` overrides (1 entrada); único `dangerouslySetInnerHTML` en `layout.tsx:27` | coincide |

### Nota de integridad del worktree (cambios ajenos durante la revisión)

Al empezar la revisión el worktree estaba limpio en `726742c`. Durante la revisión otro proceso
escribió en este mismo worktree sin ser este review:

- `?? src/app/(dossier)/__tests__/exists.test.ts` (171 líneas, 13 tests)
- `?? src/app/(dossier)/__tests__/proxy.edge.test.ts` (test que documenta H-A1 y **falla** con
  `URIError`)
- ` M src/app/(dossier)/__tests__/documents.edge.test.ts` (+117 líneas, bloque `exists, has y
  listSlugs con nombres raros`)
- ` M src/app/(dossier)/tests.md`

Consecuencia: `bun run test` salió **1** (113 pass, 1 fail; 114 tests en 9 archivos) y
`git status --short` no muestra solo `bugs.md`. En HEAD `726742c` la suite commiteada es de 7
archivos (247 líneas en `documents.edge.test.ts`) y el único archivo que este review tocó es
`src/app/(dossier)/bugs.md`. No se verificaron `bun run lint`, `bun run typecheck` ni `bun run build`
en esta revisión; no se levantó servidor para el 500 de H-A1 (se comprobó con el test de proxy).

---

## Resueltos

### H1 — `listDocuments` oculta los `.json` con slug inválido

- **Causa:** `listDocuments` filtraba con `SLUG_PATTERN`, descartando archivos reales como
  `data/ronda_6.json` sin ninguna señal en `/`.
- **Comportamiento anterior:** el archivo no aparecía en el índice y `/d/ronda_6` daba 404.
- **Comportamiento nuevo:** `listDocuments` devuelve una entrada por cada `.json` que es archivo;
  si el nombre no cumple `/^[a-z0-9-]+$/`, la entrada es
  `{ slug, ok: false, error: "invalid_slug", message: "El nombre no cumple /^[a-z0-9-]+$/ (usar minúsculas, números y guiones)" }`.
  `readDocument` sigue rechazando slugs inválidos.
- **Fix:** `src/app/(dossier)/services/documents-service.ts` (`listDocuments` sin filtro de patrón,
  rama `invalid_slug`).
- **Test que lo cubre:** `__tests__/documents.edge.test.ts` · `listDocuments` incluye slugs inválidos.

### H2 — `schemas.ts` rechazaba un `default` válido con opciones derivadas

- **Causa:** el chequeo de `default` contra `optionValues` corría también cuando `facet.options` era
  `[]` (select derivado).
- **Comportamiento anterior:** `{kind:"select", options:[], default:"alto"}` fallaba con «Default
  inexistente».
- **Comportamiento nuevo:** el chequeo corre solo si `facet.options.length > 0`; con `options: []`
  se acepta cualquier `default`.
- **Fix:** `src/app/(dossier)/schemas.ts` (`superRefine` de `documentSchema`).
- **Test que lo cubre:** `__tests__/schema.edge.test.ts` · acepta default derivado cuando select
  tiene options vacías.

### H3 — `"all"` como opción o valor de faceta chocaba con el centinela

- **Causa:** `"all"` está reservado por `filterItems` como «sin filtrar», pero el schema aceptaba
  `option.value = "all"` e `item.facets[id] = "all"`.
- **Comportamiento anterior:** seleccionar la opción «all» devolvía todos los items y los datos con
  ese valor quedaban inalcanzables.
- **Comportamiento nuevo:** `facetOptionSchema` rechaza `value === "all"` y `superRefine` rechaza
  `item.facets[id] === "all"`; `document-filters.ts` no cambia y sigue tratando `"all"` como centinela.
- **Fix:** `src/app/(dossier)/schemas.ts`.
- **Test que lo cubre:** `__tests__/schema.edge.test.ts` · rechaza option con value `all` y valor de
  faceta `all`; `__tests__/search.edge.test.ts` · valor real `all` queda como documentación del
  centinela.

### M1 — Claves `__proto__`/`constructor`/`prototype` en facetas

- **Causa:** `z.record` descartaba la clave `__proto__` antes de `superRefine`, y `facet.id` no
  tenía lista negra; el estado de filtros se inicializaba con asignación sobre `{}`.
- **Comportamiento anterior:** un item con `{"__proto__":"D"}` validaba sin issue; una faceta
  `id: "__proto__"` pasaba el schema y rompía `aria-pressed`/`select`.
- **Comportamiento nuevo:** `facetIdSchema` y el `itemFacetsSchema` (custom + pipe a `z.record`)
  rechazan `__proto__`, `constructor` y `prototype`; `DossierBrowser.tsx` inicializa con
  `Object.fromEntries` y `FilterBar.tsx` usa `Object.hasOwn(selected, facet.id)`.
- **Fix:** `src/app/(dossier)/schemas.ts`, `components/DossierBrowser.tsx`,
  `components/FilterBar.tsx`.
- **Test que lo cubre:** `__tests__/schema.edge.test.ts` · `__proto__` no declarada + ids y claves
  reservadas.

### M2 — README desactualizado sobre validación e islote cliente

- **Causa:** la doc decía que el módulo no valida el JSON y que `browser.tsx` era el único archivo
  con `"use client"`.
- **Comportamiento anterior:** `README.md` y el README de módulo contradecían al schema y a los
  filtros.
- **Comportamiento nuevo:** la doc aclara que `schemas.ts` valida todo el documento (invocado desde
  `documents-service.ts`), que `DossierBrowser.tsx` es el único islote con estado y `FilterBar.tsx`
  solo declara `"use client"` para los controles; se actualizaron tabla de archivos (`wc -l`),
  símbolos, temas, errores (`read_error`) y la ausencia de imports de Next en los componentes.
- **Fix:** `src/app/(dossier)/README.md`, `tests.md`, `bugs.md`, `README.md` raíz.
- **Test que lo cubre:** revisión de doc contra código (documentación, sin test automatizado).

### M3 — Un directorio `data/<slug>.json` rompía `/d/<slug>`

- **Causa:** `readDocument` solo capturaba `ENOENT`; `EISDIR`/`ENOTDIR` y otros errores de `readFile`
  se re-lanzaban.
- **Comportamiento anterior:** `readDocument("profundo")` con el directorio `profundo.json/`
  rechazaba la promesa y la página caía en `error.tsx`.
- **Comportamiento nuevo:** el adapter `FileDocumentRepository` devuelve
  `{ ok: false, error: "not_found" }` para `ENOENT`, `EISDIR` y `ENOTDIR`, y
  `{ ok: false, error: "read_error", detail }` para cualquier otro fallo; el service traduce
  `not_found` a su mensaje, loguea `[documents] ... detail` en el server y devuelve `read_error` con
  mensaje genérico que el panel de error muestra sin 500.
- **Fix:** `src/infrastructure/fs/FileDocumentRepository.ts`,
  `src/app/(dossier)/services/documents-service.ts`.
- **Test que lo cubre:** `__tests__/documents.edge.test.ts` · directorio con nombre `.json` da
  `not_found`.

### B1 — Fechas imposibles aceptadas

- **Causa:** `isoDateSchema` solo validaba el regex `^\d{4}-\d{2}-\d{2}$`.
- **Comportamiento anterior:** `2026-13-40`, `2026-02-30`, `2026-00-00` y `2026-12-32` validaban.
- **Comportamiento nuevo:** además del regex, round-trip UTC
  (`new Date(value + "T00:00:00Z").toISOString().slice(0, 10) === value`).
- **Fix:** `src/app/(dossier)/schemas.ts` (`isoDateSchema`).
- **Test que lo cubre:** `__tests__/schema.edge.test.ts` · rechaza fechas imposibles.

### B2 — `options: []` en segmented y `all_label` en select

- **Causa:** el schema no ataba `options` vacías ni `all_label` al `kind` de la faceta.
- **Comportamiento anterior:** ambos casos validaban contra el spec §3.
- **Comportamiento nuevo:** `facetSchema.superRefine` rechaza `segmented` con `options: []` y `select`
  con `all_label`.
- **Fix:** `src/app/(dossier)/schemas.ts` (`facetSchema`).
- **Test que lo cubre:** `__tests__/schema.edge.test.ts` · rechaza `options: []` en segmented y
  rechaza `all_label` en select.

### B3 — `min(1)` sin trim en textos obligatorios

- **Causa:** `z.string().min(1)` contaba espacios como contenido.
- **Comportamiento anterior:** `meta.title: " "` e `item.title: " "` validaban y renderizaban vacío.
- **Comportamiento nuevo:** los textos obligatorios usan `.trim().min(1)` (títulos, labels, ids,
  `default`, `all_label`, texts de badges/callouts, label de link).
- **Fix:** `src/app/(dossier)/schemas.ts`.
- **Test que lo cubre:** `__tests__/schema.edge.test.ts` · rechaza title solo con espacios.

### B4 — `item.id` con espacios o `#`

- **Causa:** `item.id` y `facet.id` solo exigían `min(1)`.
- **Comportamiento anterior:** `id: "a b#c"` validaba y generaba un ancla `#item-a b#c` rota.
- **Comportamiento nuevo:** ambos ids exigen `/^[A-Za-z0-9_-]+$/` (el demo usa `E-01`…`E-08` y sigue
  validando).
- **Fix:** `src/app/(dossier)/schemas.ts` (`ID_PATTERN` en `facetIdSchema` e `itemSchema.id`).
- **Test que lo cubre:** `__tests__/schema.edge.test.ts` · rechaza ids con espacios o # + acepta
  `E-01`.

### B5 — `href` con `http:alert(1)` y espacios

- **Causa:** `new URL` acepta `http:alert(1)` como `http://alert(1)/` y no se hacía trim.
- **Comportamiento anterior:** pasaba sin host válido y con espacios alrededor.
- **Comportamiento nuevo:** `hrefSchema` hace `.trim()`, exige `^https?://` y `hostname !== ""`, y
  normaliza con `new URL(value).toString()`.
- **Fix:** `src/app/(dossier)/schemas.ts` (`hrefSchema`).
- **Test que lo cubre:** `__tests__/schema.edge.test.ts` · rechaza `http:alert(1)` sin host y acepta
  mayúsculas/espacios normalizados.

### B6 — Estado vacío indistinguía documento sin fichas de filtro sin resultados

- **Causa:** `browser.tsx` mostraba siempre «Ninguna ficha coincide con los filtros.».
- **Comportamiento anterior:** un documento con `items: []` mostraba ese mensaje.
- **Comportamiento nuevo:** si `items.length === 0` muestra «Este documento no tiene fichas.»; si hay
  items y el filtro no da nada, el mensaje anterior.
- **Fix:** `components/DossierBrowser.tsx`.
- **Test que lo cubre:** verificado por typecheck/lint/build y runtime de `/d/dossier-demo`.

### B7 — ThemeProvider pisaba props y `useTheme` era código muerto

- **Causa:** `themeProvider.tsx` repetía valores fijos después de `{...props}` y `forcedTheme`;
  `useTheme.tsx` no se importaba en ningún archivo.
- **Comportamiento anterior:** los props de `layout.tsx` se ignoraban y `useTheme`/`ThemeData`
  quedaban sin uso con etiquetas mal tipadas.
- **Comportamiento nuevo:** `ThemeProvider` respeta `enableSystem`, `defaultTheme` y `themes` con
  defaults (`true`, `"system"`, las 4 paletas) y sin `forcedTheme`; `useTheme.tsx` se restauró
  curado (`THEMES` en español) y `ThemeSwitcher.tsx` lo consume.
- **Fix:** `src/components/hooks/themeProvider.tsx`, `src/components/hooks/useTheme.tsx`.
- **Test que lo cubre:** typecheck/lint/build.

### B8 — Comentarios de prosa en `globals.css`

- **Causa:** el template traía bloques `/* … */` largos explicando convenciones.
- **Comportamiento anterior:** comentarios de 10+ líneas por paleta.
- **Comportamiento nuevo:** un encabezado corto por sección/paleta (`/* Dark */`,
  `/* Rosepine light */`, etc.) y sin comentarios inline; valores CSS intactos.
- **Fix:** `src/app/globals.css`.
- **Test que lo cubre:** `bun run lint` y diffs de solo comentarios.

---

## Nota de verificación

- Sin `dangerouslySetInnerHTML` ni `innerHTML`; sin `any`; sin `transition: all` ni `text-white`;
  sin imports de Next en `src/app/(dossier)/components/` (solo `"use client"` en `FilterBar.tsx` y
  `DossierBrowser.tsx`).
- `data/dossier-demo.json` sigue validando (8 fichas `E-01`…`E-08`, facetas `plan`, `platform` y
  `fit`).
- `read_error` e `invalid_json` devuelven mensaje genérico al usuario; el detalle crudo va a
  `console.error("[documents] ...", detail)` en el server. Los `issues` de Zod siguen visibles.
- Sin push ni merge.
