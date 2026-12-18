# Bugs y refactors — dossier

Revisión de integridad de `f7e6170` (worktree `branches/fase-1`). Solo se editó este archivo.

## Hallazgos abiertos

Ordenados CRÍTICO → ALTO → MEDIO → BAJO.

### CRÍTICO

Ninguno. No hay XSS (`grep -rnE 'dangerouslySetInnerHTML|innerHTML' src` → sin resultados), no hay
path traversal (`SLUG_PATTERN = /^[a-z0-9-]+$/` en `src/lib/documents.ts:5`, chequeado en
`readDocument` línea 31 antes de `path.join` línea 39), no hay ejecución de datos del JSON y no se
escribe en disco.

### ALTO

#### H1 — `listDocuments` oculta en silencio los `.json` con slug inválido

- **Dónde:** `src/lib/documents.ts:88` (`.filter((slug) => SLUG_PATTERN.test(slug))`).
- **Qué se rompe:** un archivo real como `data/ronda_6.json`, `data/Ronda6.json` o `data/mi doc.json`
  nunca aparece en `/` (ni con error) y `/d/ronda_6` responde 404. El autor escribe el JSON y la app
  no da ninguna señal de por qué no existe. Contradice `README.md:19-20` («los JSON inválidos
  aparecen con su error») y `README.md:22` («un JSON que existe pero no valida muestra un panel con
  los errores de Zod»), porque el archivo existe y ni se lista.
- **Cómo se reproduce:** crear `data/ronda_6.json` válido; abrir `/` → no lista nada; abrir
  `/d/ronda_6` → 404. (Verificado por lectura: la regex solo admite `[a-z0-9-]`.)
- **Impacto:** pérdida silenciosa de documentos; el índice miente sobre el contenido de `data/`.
- **Fix propuesto:** en `listDocuments`, en vez de descartar, devolver una entrada
  `{ slug, ok: false, error: "invalid_slug", message: "El nombre no cumple /^[a-z0-9-]+$/ (renombrar a minúsculas y guiones)" }`
  para cada `.json` cuyo nombre no matchee; o separar `files` no-JSON de los inválidos y mostrarlos
  en `/` con el motivo. No tocar `readDocument`: el rechazo de slug sigue siendo correcto.

#### H2 — `schema.ts` rechaza un `default` válido cuando las opciones se derivan de los items

- **Dónde:** `src/dossier/schema.ts:120-126` (chequeo `facet.default !== "all" &&
  !optionValues.has(facet.default)`).
- **Qué se rompe:** el spec §3 (`docs/schema.md:56-57`) permite `kind: "select"` con `options: []` y
  dice que `default` es el «Valor inicial; `"all"` = sin filtrar». No exige que `default` sea `"all"`
  cuando las opciones son derivadas. El schema rechaza un documento con
  `{"id":"fit","kind":"select","options":[],"default":"alto"}` e items con `facets:{fit:"alto"}`
  con «Default inexistente en fit: alto», aunque `facetOptions` (`search.ts:43-53`) sí sabe derivar
  `alto` y `filterItems` filtraría bien. La ficha entera queda sustituida por «El documento no es
  válido» (`src/app/d/[slug]/page.tsx:25-33`).
- **Cómo se reproduce:** `documentSchema.safeParse(base({facets:[{id:"fit",label:"Fit",kind:"select",options:[],default:"alto"}],items:[{id:"a",title:"A",facets:{fit:"alto"}}]}))`
  → `success: false`, issue «Default inexistente en fit: alto» (verificado con `bun -e`, ver
  *Evidencia*).
- **Impacto:** documento permitido por el spec no se puede renderizar; bloqueo total de la vista.
- **Fix propuesto:** validar `default` contra `optionValues` solo si `facet.options.length > 0`;
  si `options: []` y `kind: "select"`, aceptar `default` no-`"all"` y comprobar (opcional) que el
  valor exista en los items: `document.items.some(i => i.facets?.[facet.id] === facet.default)`.

#### H3 — `options[].value === "all"` choca con el centinela «sin filtrar»

- **Dónde:** `src/dossier/schema.ts:29` + `src/dossier/search.ts:34` (`if (selectedValue === "all") continue;`).
- **Qué se rompe:** el schema acepta una opción con `value: "all"` (p. ej. etiqueta «Todo») y items
  con `facets: { plan: "all" }`. Al seleccionar esa opción, `filterItems` la interpreta como «sin
  filtro» y devuelve **todos** los items, incluidos los que no tienen la faceta o tienen otro valor.
  El spec §3 reserva `"all"` para «sin filtrar», pero el schema no lo prohíbe.
- **Cómo se reproduce:** facet `segmented` con opciones `[{value:"all",label:"Todo"},{value:"D",label:"D"}]`,
  items `a` con `plan:"all"` y `b` con `plan:"D"`;
  `filterItems(items, {plan:"all"}, "")` devuelve 2 (esperado 1). Verificado con `bun -e`.
- **Impacto:** resultado de filtrado incorrecto con un documento que el schema declara válido;
  la opción es inalcanzable.
- **Fix propuesto:** rechazar `value === "all"` en `facetOptionSchema` (`refine(v => v !== "all")`) y
  en `itemSchema`/`superRefine` (`facets[id] !== "all"`), o cambiar el centinela interno por un
  valor imposible (`"__all__"`) en `search.ts` y en el `default`/«Todos» de `filters.tsx:46,87`.

### MEDIO

#### M1 — Claves `__proto__`: `z.record` descarta datos y el estado inicial de filtros se rompe

- **Dónde:** `src/dossier/schema.ts:79` (`facets: z.record(z.string(), z.string())`),
  `schema.ts:34` (`id: z.string().min(1)` sin lista negra), `src/dossier/browser.tsx:18`
  (`initial[facet.id] = facet.default` sobre `{}`), `src/dossier/filters.tsx:36`
  (`selected[facet.id] ?? facet.default`).
- **Qué se rompe:**
  1. Un item con `"facets": {"__proto__": "D"}` (faceta no declarada) **pasa** la validación:
     Zod 4 arma el record con asignación y descarta la clave `__proto__`; `superRefine`
     (`schema.ts:140`) nunca la ve. Verificado: `safeParse` → `success: true`,
     `Object.keys(result.data.items[0].facets)` → `[]`.
  2. Una faceta con `id: "__proto__"` pasa el schema, pero en `browser.tsx:18`
     `initial["__proto__"] = "all"` no crea propiedad propia (intenta cambiar el prototipo) y
     `selected["__proto__"]` devuelve `Object.prototype`; `filters.tsx:36` recibe un objeto como
     `current`, ningún botón queda `aria-pressed` y el `<select>` queda sin opción seleccionada.
     Verificado con `bun -e`.
- **Cómo se reproduce:** documento mínimo con `facets: {"__proto__": "D"}` en un item → valida
  (debería fallar por faceta no declarada). Faceta `id: "__proto__"` → abre `/d/<slug>` y mirá la
  barra de filtros.
- **Impacto:** validación incompleta que descarta datos del autor sin aviso; estado de filtros roto
  en un caso borde de id.
- **Fix propuesto:** en `superRefine` rechazar `facet.id` y `item.facets` con claves
  `["__proto__","constructor","prototype"]` (o construir `facetById` como `Map` ya se hace, pero
  además validar los ids); en `browser.tsx` inicializar con `Object.fromEntries(facets.map(f => [f.id, f.default]))`
  y en `filters.tsx` usar `Object.hasOwn(selected, facet.id) ? selected[facet.id] : facet.default`.

#### M2 — `src/dossier/README.md` se contradice sobre validación y sobre el «único islote cliente»

- **Dónde:** `src/dossier/README.md:11-12` («No lee archivos ni valida el JSON completo: eso vive en
  `src/lib/documents.ts`…») y `src/dossier/README.md:50-51` («`DossierBrowser` es el único islote
  cliente»); en el código: `src/dossier/schema.ts:89-162` (el módulo **sí** valida todo el documento) y
  `src/dossier/filters.tsx:1` (`"use client"`); `README.md:90` repite «browser.tsx único islote cliente».
- **Qué se rompe:** la documentación miente en dos invariantes que el propio README usa como
  contrato: (a) la validación `dossier.v1` vive en `src/dossier/schema.ts`, invocada desde
  `src/lib/documents.ts:62`; el módulo no lee archivos pero sí valida; (b) `filters.tsx` también
  lleva la directiva `"use client"` (la tabla de la línea 65 lo admite, la prosa no). La
  investigación (`docs/research/renderer-nextjs.md:102-104,319`) permite la directiva en
  `filters.tsx`, así que no es bug de código; el error es de la prosa del README.
- **Cómo se reproduce:** leer `src/dossier/README.md:11` y `schema.ts:89`; `git grep -n '"use client"' src/dossier`
  → `filters.tsx:1`, `browser.tsx:1`.
- **Impacto:** quien integre el módulo cree que debe validar afuera (o que solo `browser.tsx` es
  cliente) y se confunda.
- **Fix propuesto:** en línea 11 cambiar a «No lee archivos: eso vive en `src/lib/documents.ts`.
  Valida el documento con `schema.ts` (`documentSchema.safeParse`) y no hace acceso a disco». En
  línea 50 y `README.md:90`: «`DossierBrowser` es el único islote con estado; `filters.tsx` solo
  declara `"use client"` para los controles y `card.tsx`/`document.tsx` son Server Components puros».

#### M3 — Un directorio `data/<slug>.json` hace explotar `/d/<slug>` (EISDIR re-lanzado)

- **Dónde:** `src/lib/documents.ts:43-52` (solo captura `ENOENT`; cualquier otro error de
  `readFile` se re-lanza en línea 51) y `src/lib/documents.ts:84-95` (`listDocuments` sí filtra con
  `entry.isFile()`, así que el índice no lo muestra).
- **Qué se rompe:** si existe el directorio `data/foo.json`, `/` no lo lista, pero `/d/foo` llama a
  `readFile("data/foo.json")` → error `EISDIR` → `readDocument` lo re-lanza → `src/app/error.tsx`
  («Algo salió mal») en vez de 404. Lo mismo con `EACCES` o un error de I/O.
- **Cómo se reproduce:** `mkdir data/foo.json && curl -i localhost:3000/d/foo` (con `bun run dev`)
  → página de error; el archivo ni siquiera aparece en `/`. En código:
  `bun -e 'import {readDocument} from "./src/lib/documents.ts"; await readDocument("foo")'` con ese
  directorio creado → promesa rechazada.
- **Impacto:** fallo no controlado de una ruta que debería ser 404; un path local raro tumba la
  vista en vez de dar un mensaje claro.
- **Fix propuesto:** capturar también `EISDIR` (y `ENOTDIR`) y devolver
  `{ ok: false, error: "not_found" }`; para otros errores de `readFile` devolver un error
  discriminado (`error: "read_error"`) con mensaje legible en vez de re-lanzar, o como mínimo
  `EISDIR → not_found`.

### BAJO

#### B1 — `schema.ts` acepta fechas imposibles (`2026-13-40`, `2026-02-30`)

- **Dónde:** `src/dossier/schema.ts:3-5` (solo regex `/^\d{4}-\d{2}-\d{2}$/`).
- **Qué se rompe:** `meta.generated_at: "2026-13-40"` valida y se muestra «Generado el 2026-13-40»
  (`src/dossier/document.tsx:35`). El spec §2 solo define el formato `YYYY-MM-DD`, así que es una
  limitación de validación, no una violación literal.
- **Cómo se reproduce:** `documentSchema.safeParse({...meta:{title:"T",lang:"es",generated_at:"2026-13-40"}})` → `success: true` (verificado).
- **Impacto:** fechas basura pasan la validación; la UI las muestra tal cual.
- **Fix propuesto:** después del regex, comprobar Round-trip: `const d = new Date(`${value}T00:00:00Z`); !Number.isNaN(d.getTime()) && d.toISOString().slice(0,10) === value`.

#### B2 — `schema.ts` no restringe `all_label` a `segmented` ni `options: []` a `select`

- **Dónde:** `src/dossier/schema.ts:37,39`; `src/dossier/filters.tsx:87` usa `facet.all_label` también
  en `<select>`.
- **Qué se rompe:** el spec §3 (`docs/schema.md:56-58`) dice «En `select` pueden ser `[]`» y
  «`all_label` — Solo en `segmented`». El schema acepta `options: []` en `segmented` (la barra queda
  con solo «Todos») y `all_label` en `select` (el `<select>` muestra esa etiqueta en vez de «Todos»).
  Verificado con `bun -e` (ambos `success: true`).
- **Cómo se reproduce:** `facets: [{id:"p",label:"P",kind:"segmented",options:[],default:"all"}]`
  y `facets: [{id:"p",label:"P",kind:"select",options:[],default:"all",all_label:"Todos"}]`.
- **Impacto:** divergencia de contrato con el spec; documentos que el spec dice inválidos pasan.
- **Fix propuesto:** en `facetSchema.superRefine` (o `z.discriminatedUnion("kind", …)`):
  `if (kind === "segmented" && options.length === 0) issue; if (kind === "select" && all_label) issue`.

#### B3 — `min(1)` sin `trim`: títulos y labels de solo espacios pasan

- **Dónde:** `src/dossier/schema.ts:19,29-30,35,39,48,53,58,64,70,74,75`.
- **Qué se rompe:** `meta.title: " "` o `item.title: " "` validan (`min(1)` cuenta el espacio) y
  renderizan encabezados vacíos.
- **Cómo se reproduce:** `documentSchema.safeParse({...meta:{title:" ",lang:"es",generated_at:"2026-11-30"}})` → `success: true` (verificado).
- **Impacto:** fichas con título invisible; el filtro de UI no se rompe.
- **Fix propuesto:** usar `z.string().trim().min(1)` en los textos obligatorios (title, labels, ids).

#### B4 — `item.id` acepta espacios y `#`, rompiendo el ancla `#item-<id>`

- **Dónde:** `src/dossier/schema.ts:74`; `src/dossier/card.tsx:7` (`id={`item-${item.id}`}`).
- **Qué se rompe:** el spec §5 dice «`id` … se usa como key y ancla (`#item-<id>`)». Un id `"a b#c"`
  valida y produce `id="item-a b#c"`; el ancla `#item-a b#c` no navega.
- **Cómo se reproduce:** `itemWith({id:"a b#c"})` → `success: true` (verificado).
- **Impacto:** enlaces profundos a fichas con ids raros no funcionan.
- **Fix propuesto:** restringir `id` a `/^[a-z0-9-]+$/` (igual que el slug) en `itemSchema.id`.

#### B5 — `href` acepta `http:alert(1)` y espacios alrededor

- **Dónde:** `src/dossier/schema.ts:7-14`; `src/dossier/card.tsx:118-120`.
- **Qué se rompe:** `new URL("http:alert(1)")` no lanza y da protocolo `http:` (se normaliza a
  `http://alert(1)/`); ` " https://example.com "` también pasa y el `href` renderizado conserva los
  espacios. No es XSS (el protocolo sigue siendo http/https y React escapa el atributo).
- **Cómo se reproduce:** `safeParse` con `links:[{href:"http:alert(1)",label:"L"}]` → `success: true` (verificado).
- **Impacto:** links basura o con espacios; navegación a un host inválido.
- **Fix propuesto:** validar con `z.string().trim().url()` + protocolo http/https y exigir
  `url.hostname !== ""` (`new URL(value)` con `//` requerido), y normalizar `href` con `url.toString()`.

#### B6 — Estado vacío dice «Ninguna ficha coincide con los filtros» aunque no haya filtros ni fichas

- **Dónde:** `src/dossier/browser.tsx:49-52`.
- **Qué se rompe:** un documento válido con `items: []` (permitido por el spec §1) muestra «Ninguna
  ficha coincide con los filtros.» cuando no hay filtros activos; con `facets` ausentes y 0 fichas
  el mensaje es falso/confuso.
- **Cómo se reproduce:** documento con `items: []` → `/d/<slug>`.
- **Impacto:** UX confusa en un documento vacío.
- **Fix propuesto:** `items.length === 0 ? "Este documento no tiene fichas." : "Ninguna ficha coincide con los filtros."`

#### B7 — Tema duplicado y `useTheme` sin uso; `ThemeProvider` pisa props con valores fijos

- **Dónde:** `src/components/hooks/themeProvider.tsx:13-16` (`enableSystem`, `defaultTheme`,
  `forcedTheme={undefined}`, `themes` después de `{...props}`), `src/components/hooks/useTheme.tsx:8-13,23-30`
  (`ThemeData` con etiquetas «Light», «Dark»… que no son valores de tema, `useTheme` no se importa en
  ningún archivo: `grep -rn "useTheme" src` solo encuentra su definición), `src/app/layout.tsx:12,33`
  (lista de 4 temas repetida dentro del script anti-FOUC y en `themes`).
- **Qué se rompe:** el `ThemeProvider` ignora los props que le pasa `layout.tsx` (los pisa con los
  mismos valores fijos), así que cambiar `themes`/`defaultTheme` en el layout no tiene efecto; la
  lista de temas vive en 3 lugares y `useTheme`/`ThemeData` son código muerto con `ThemeData` mal
  tipado (etiquetas con mayúscula que no coinciden con `Theme`).
- **Cómo se reproduce:** `grep -rn "useTheme\|ThemeData" src` → solo en `hooks/useTheme.tsx`;
  cambiar `defaultTheme` en `layout.tsx` y ver que `themeProvider.tsx` lo sobrescribe.
- **Impacto:** acoplamiento y deuda de mantenimiento; sin efecto observable hoy porque los valores
  coinciden.
- **Fix propuesto:** en `themeProvider.tsx` respetar `{...props}` (dejar solo defaults con
  `props.enableSystem ?? true`), borrar `forcedTheme={undefined}`; exportar la lista de temas desde
  un único módulo (p. ej. `src/lib/themes.ts`) y usarla en layout/script/provider; eliminar
  `useTheme.tsx` o tipar `ThemeData` como `{ value: Theme; label: string }[]`.

#### B8 — Comentarios en `globals.css` violan la regla 1 de `.hermes.md`

- **Dónde:** `src/app/globals.css:3-16,18,46,…` (bloques `/* … */` en 20+ líneas).
- **Qué se rompe:** `.hermes.md` regla 1 pide código sin comentarios salvo encabezados mínimos; el
  CSS heredado del template trae bloques largos de prosa («Convención: {rol}…», «Nuevos roles para
  expandir…»).
- **Cómo se reproduce:** `grep -n '/\*' src/app/globals.css`.
- **Impacto:** cosmético/estilo; no afecta runtime.
- **Fix propuesto:** al podar el template, reducir a un encabezado por paleta o eliminar los
  comentarios; si se decide conservarlo como excepción documentarlo en `.hermes.md`.

## Sin hallazgos (verificado)

- **XSS:** `grep -rnE 'dangerouslySetInnerHTML|innerHTML' src` → 0 resultados; todos los strings del
  JSON se renderizan como hijos de JSX (`card.tsx`, `document.tsx`, páginas) y React escapa.
- **Path traversal:** `SLUG_PATTERN` `src/lib/documents.ts:5` + chequeo línea 31; tests
  `documents.test.ts:47-53` cubren `../secreto`, `a/b`, mayúsculas, espacios y `""`.
- **Imports de Next dentro de `src/dossier/`:** `grep -rn 'from "next' src/dossier` → solo
  `"use client"` en `browser.tsx:1` y `filters.tsx:1`; `document.tsx`, `card.tsx`, `schema.ts`,
  `search.ts`, `tones.ts` no importan Next.
- **`any`:** `grep -rnE ':\s*any\b|as any' src` → 0 resultados.
- **Tokens prohibidos:** `grep -rnE 'text-white|bg-border|transition:\s*all|transition-all' src` →
  0 resultados; los tokens usados (`text-footer`, `bg-hover`, `border-destructive-soft`,
  `bg-primary-soft`, etc.) están en `@theme` de `globals.css`.
- **`"use server"`:** no existe.
- **`key`s:** `${texto}-${indice}` en `card.tsx` y `item.id` en `browser.tsx:56`; la regla
  `noArrayIndexKey` está en `"off"` (`biome.json:38`) y la decisión está documentada en
  `src/dossier/README.md:87-92`; no se reporta como bug.
- **`useMemo` / estado derivado:** `optionsByFacet` depende de `[facets, items]`
  (`browser.tsx:27`), `visibleItems` de `[items, selected, query]` (`browser.tsx:30-32`); no hay
  estado duplicado de lo derivado (`visibleCount`/`totalCount` salen de los arrays).
- **Filtrado (salvo H3):** `filterItems` implementa igualdad, `"all"` sin filtrar, item sin clave
  solo en `"all"` y AND entre facetas (`search.ts:32-40`); búsqueda sin acentos en los 8 campos del
  spec (`search.ts:10-24`).

## Nota de integridad del worktree

- Al inicio de la revisión (`git status --short`) el worktree estaba limpio en `f7e6170`.
- Durante la revisión aparecieron tres archivos **no rastreados** que no pertenecen a `f7e6170`
  (`git ls-files` no los incluye, mtime 2026-12-18 16:02): `src/dossier/schema.edge.test.ts`,
  `src/dossier/search.edge.test.ts`, `src/lib/documents.edge.test.ts`. Con ellos presentes:
  `bun run test` → **74 pass / 6 fail** (fechas imposibles; `options: []` en segmented; `all_label`
  en select; faceta `__proto__` no declarada; valor real `"all"` no filtrable; directorio `.json`
  EISDIR) y `bun run lint` → **exit 1** (formateo de `schema.edge.test.ts`).
- Solo con archivos rastreados: `bun test src/dossier/schema.test.ts src/dossier/search.test.ts
  src/lib/documents.test.ts` → **26 pass / 0 fail**; `bun run typecheck` → exit 0;
  `bunx biome check $(git ls-files …)` → 24 archivos OK; `bun run build` → exit 0 (rutas `/`
  dinámica, `/_not-found` estática, `/d/[slug]` dinámica; warning de Turbopack por `readdir`, ya
  documentado).
- No se borraron ni editaron: están fuera del alcance (no se modifican tests). Quedan reportados
  para que los resuelva el dueño del worktree.

## README contra código

### `src/dossier/README.md`

| Afirmación | Dónde en código | Estado |
|---|---|---|
| Recibe documento ya validado y dibuja encabezado, filtros, búsqueda y fichas | `document.tsx:4-48`, `browser.tsx:15-61`, `filters.tsx:17-118`, `card.tsx:4-129` | coincide |
| No lee archivos ni valida el JSON completo; eso vive en `src/lib/documents.ts` y `src/app/` | `schema.ts:89-162` (valida el documento completo en el módulo); `documents.ts:62` | **no coincide** (M2) |
| No importa nada de Next | grep `from "next` en `src/dossier` → 0; solo `"use client"` | coincide |
| No tiene layouts alternativos, export HTML ni persistencia | no hay rutas de export ni estado persistido | coincide |
| No interpreta HTML ni Markdown; todo string se renderiza como texto | sin `dangerouslySetInnerHTML`; JSX directo en `card.tsx`/`document.tsx` | coincide |
| `document: DocumentData` (salida de `documentSchema`) | `document.tsx:4`, `schema.ts:175` | coincide (ruta real `src/dossier/schema.ts`) |
| Salida: header, `DossierBrowser` y footer opcional | `document.tsx:12-46` | coincide |
| Filtrado: estado arranca con `default` de cada faceta y query vacía | `browser.tsx:16-21` | coincide |
| AND entre facetas, `"all"` sin filtrar, búsqueda sin acentos en los campos listados | `search.ts:10-40` | coincide (salvo colisión H3) |
| Mensaje «Ninguna ficha coincide con los filtros.» | `browser.tsx:51` | coincide (texto exacto) |
| Opciones derivadas únicas ordenadas con `label = value` | `search.ts:43-53` | coincide |
| `DossierDocument` Server Component puro; `DossierBrowser` único islote cliente | `document.tsx` sin directiva; `filters.tsx:1` también tiene `"use client"` | **parcial** (M2) |
| `documentSchema.safeParse(unknown)` devuelve `DocumentData` o issues | `schema.ts:89`, `documents.ts:62-74` | coincide |
| `filterItems`, `normalizeText`, `facetOptions` exportadas y usables desde tests/`src/lib` | `search.ts:3,26,43` | coincide |
| Sin estado propio ni acceso a disco (el módulo) | `browser.tsx:16-21` tiene estado local del islote; sin `fs` en `src/dossier` | parcial (ambiguo: el estado vive en el islote cliente) |
| Tabla de archivos: líneas 175/53/15/130/119/62/49/102/120 | `wc -l`: 175, 53, 15, 130, 119, 62, 49, 102, 120 | coincide (9/9) |
| `schema.ts` expone `documentSchema`, `DocumentData`, tipos inferidos | exporta además `toneSchema`, `metaSchema`, `facetSchema`, `searchSchema`, `badgeSchema`, `fieldSchema`, `listSchema`, `calloutSchema`, `linkSchema`, `itemSchema` | parcial (lista incompleta, no falso) |
| Dependencias por archivo (`zod`; `schema`; `schema`,`tones`; `schema`; `card`,`filters`,`schema`,`search`; `browser`,`schema`) | imports reales en cada `src/dossier/*.ts(x)` | coincide |
| `filters.tsx` con controles nativos (`use client`) | `filters.tsx:1,44-55,80-93,103-109` | coincide |
| `browser.tsx`: estado de filtros, `useMemo`, estado vacío | `browser.tsx:16-32,49-52` | coincide |
| `card.tsx`: badges, chips, campos, lista, avisos y links | `card.tsx:28-127` | coincide |
| `document.tsx`: encabezado, browser y pie | `document.tsx:12-46` | coincide |
| `schema.test.ts` 102 líneas, `search.test.ts` 120 | `wc -l` | coincide |
| Decisión: un solo islote cliente | ver M2 | parcial |
| Decisión: controles nativos en vez de shadcn/Radix | `filters.tsx` usa `<button>`, `<select>`, `<input type="search">`; `package.json` sin shadcn/Radix | coincide |
| Decisión: claves con índice en listas del JSON; `noArrayIndexKey` apagada | `card.tsx:30,43,62,72,91,101,117`; `biome.json:38` | coincide |

### `README.md` raíz

| Afirmación | Dónde en código | Estado |
|---|---|---|
| Fase 1 completa; `lint`, `typecheck`, `test` y `build` en 0 | tracked: 26 tests ok, typecheck 0, biome 24 archivos ok, `bun run build` exit 0 (warning de `readdir`, rutas dinámicas) | coincide en HEAD; con los `.edge.test.ts` ajenos no rastreados fallan test/lint (ver Nota) |
| `/` lista título, subtítulo, cantidad de fichas y fecha; inválidos con su error | `src/app/page.tsx:33-61` | coincide (salvo H1 para slugs inválidos) |
| `/d/<slug>`: encabezado, filtros, búsqueda y fichas; sin build por documento | `src/app/d/[slug]/page.tsx:5-6,53`, `document.tsx:40` | coincide |
| Slug inválido o inexistente → 404; JSON existente que no valida → panel de issues | `page.tsx:16-19` → `notFound()`; `page.tsx:20-49`; `documents.ts:31-37,44-49,62-74` | coincide |
| `dossier.v1` = meta, facets, search, items | `schema.ts:89-97` | coincide |
| `docs/schema.md` spec; `examples/dossier-demo.json` copiado a `data/dossier-demo.json` | `diff -q data/dossier-demo.json examples/dossier-demo.json` → idénticos | coincide |
| Arquitectura y descripción de cada archivo de `src/app/` y `src/dossier/` | verificado archivo por archivo (layout/page/slug/not-found/error/globals/schema/search/tones/document/browser/filters/card) | coincide |
| `src/lib/documents.ts`: `readDocument`/`listDocuments` con fs y slugs seguros | `documents.ts:5,27-112` | coincide |
| `src/components/hooks/`: themeProvider y useTheme (next-themes) | ambos existen; `useTheme` no se usa (B7) | coincide (con B7) |
| Filtrar = igualdad `item.facets[id] === valor` + búsqueda, AND entre facetas | `search.ts:33-39` | coincide (salvo H3) |
| `force-dynamic` + `revalidate = 0` en `/d/[slug]`; lectura con `fs` por request | `d/[slug]/page.tsx:5-6`; `page.tsx:4-5`; `documents.ts:42` | coincide |
| Validación Zod antes de renderizar; slug `/^[a-z0-9-]+$/` antes de tocar fs | `documents.ts:31,62`; `page.tsx:20-49` | coincide |
| Sin `dangerouslySetInnerHTML` ni `innerHTML` | grep → 0 | coincide |
| Stack: React 19, Next 16, TS, Tailwind v4, Zod, next-themes, Bun, Biome; sin DB/auth/servicios | `package.json:14-31`; `bun.lock`; no hay clientes de red | coincide |
| Comandos `dev/build/start/lint/typecheck/test` | `package.json:6-12` | coincide |
| `not-found.tsx`: 404 con link al índice | `not-found.tsx:13-15` | coincide |
| `error.tsx`: límite de error de cliente | `error.tsx:1` (`"use client"`) | coincide |
| `layout.tsx`: tema (4 paletas + system), anti-FOUC, metadata | `layout.tsx:6-12,26-37,33` | coincide |
| `globals.css`: tokens Tailwind v4 y 4 paletas | `globals.css:17-91` y 4 bloques `:where(...)` | coincide |
| Roadmap fase 2: `bun run check` | no existe aún en `package.json` (marcado como siguiente) | coincide |
| Licencia sin definir | no hay archivo `LICENSE` | coincide |

## Resueltos
