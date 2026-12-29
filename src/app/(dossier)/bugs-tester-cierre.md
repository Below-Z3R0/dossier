# Bugs — tester de cierre (vistas v2)

Ronda de cierre en contexto cero sobre `main` (`955a82a`), en el worktree
`branches/tester-cierre` (rama `test/vistas-cierre`). Sin cambios de código de la app: los
hallazgos se reportan, no se arreglan.

Conteo: **CRÍTICO 0 · ALTO 1 · MEDIO 0 · BAJO 1**.

---

## T-3 — Un `default` de faceta que ningún ítem lleva deja el documento vacío al abrirlo (ALTO)

- **Severidad:** ALTO
- **Dónde:**
  - `src/app/(dossier)/schemas.ts:346-355` (el `superRefine` valida que `default` esté entre las
    `options` **declaradas**, pero no que ningún ítem lo lleve);
  - `src/app/(dossier)/components/DossierBrowser.tsx:43` (el estado inicial de filtros se arma con
    `facet.default` sin verificarlo contra los ítems);
  - `src/app/(dossier)/services/document-filters.ts:29-30` (`filterItems` aplica el valor como
    igualdad estricta, así que un valor que nadie lleva deja la lista vacía).
- **Qué se rompe:** un documento `dossier.v2` **válido según el schema y aceptado por `bun run check`**
  se renderiza completamente vacío en la primera carga: la barra de filtros marca la opción sin
  ítems como activa (`aria-pressed="true"`), el contador dice «0 de N fichas» y el cuerpo muestra
  «Ninguna ficha coincide con los filtros.» — un mensaje que culpa al lector por un filtro que
  él no tocó. El lector ve un dossier vacío y no tiene forma de saber que el filtro viene del
  propio documento. Sólo lo destapa volviendo a «Todos» a mano.
  Con `kind: "select"` y `options: []` (opciones derivadas de los ítems) el fallo es peor: el
  `default` no aparece ni como opción del desplegable, así que el `<select>` se renderiza con
  `value="alto"` sin ninguna `<option selected>` que lo cubra (el navegador muestra «Todos»
  mientras el estado interno filtra por «alto»), y el documento tampoco se puede recuperar desde
  la propia barra de filtros: no hay forma de volver al valor que sí corresponde a un ítem.
- **Cómo se reproduce:**
  1. Documento con una faceta `segmented` de opciones `D`, `T`, `Z` y `default: "Z"`, e ítems
     que sólo llevan `plan: "D"` y `plan: "T"`.
  2. `bun run check` → `OK … — 2 válido(s), 0 con error` (el documento es válido).
  3. `curl http://localhost:3242/d/<slug>` → HTTP 200 con el cuerpo
     «Ninguna ficha coincide con los filtros.» y «0 de 2 fichas».
  4. En SSR, `renderToStaticMarkup(<DossierBrowser facets={…} items={…} />)` devuelve el mismo
     estado vacío, porque el estado inicial de filtros es `facet.default`.
- **Impacto:** el dato existe y es válido, pero la app lo oculta por su cuenta en la primera
  carga. Un dossier publicado con un `default` que la autora no sincroniza con sus ítems se ve
  vacío para todo el mundo; el síntoma («Ninguna ficha coincide con los filtros») apunta al
  filtro del usuario y hace que el diagnóstico real (el `default` del documento) sea elusive.
  Afecta también al caso `select` con opciones derivadas, donde no hay botón «Todos» visible que
  lo revierta.
- **Fix propuesto:** en `DossierBrowser`, sembrar el estado inicial de filtros con `facet.default`
  sólo si ese valor lo lleva al menos un ítem; si no, sembrar `"all"`. Alternativa (o
  complemento) en el schema: en `refineCommon`, además de comprobar que `default` esté entre las
  `options` declaradas, comprobar que para `kind: "select"` con `options: []` el `default` sea un
  valor derivado de los ítems, y reportar el issue en `facets[i].default` cuando el documento no
  lleva ningún ítem con ese valor. Con el ajuste en `DossierBrowser` el documento se abre con
  todas sus fichas y el filtro queda como el que la autora pidió, sin ocultación.
- **Test que lo demuestra** (queda como código en este archivo; no se deja como test rojo en la
  suite):

```tsx
// src/app/(dossier)/__tests__/views.default-facet.edge.test.tsx (propuesta, no commiteada)
import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { DossierBrowser } from "../components/DossierBrowser";
import { documentSchema } from "../schemas";

const document = {
  schema: "dossier.v2",
  meta: { title: "Documento", lang: "es", generated_at: "2026-12-29" },
  facets: [
    {
      id: "plan",
      label: "Plan",
      kind: "segmented",
      options: [
        { value: "D", label: "Desarrollo" },
        { value: "T", label: "Soporte" },
        { value: "Z", label: "Zeta" },
      ],
      default: "Z",
    },
  ],
  items: [
    { id: "a", title: "Ficha A", facets: { plan: "D" } },
    { id: "b", title: "Ficha B", facets: { plan: "T" } },
  ],
  views: [{ id: "fichas", mode: "cards", default: true }],
};

describe("T-3 · default de faceta que ningún ítem lleva", () => {
  test("el schema acepta el documento", () => {
    expect(documentSchema.safeParse(document).success).toBe(true);
  });

  test("el navegador abre el documento vacío", () => {
    const parsed = documentSchema.parse(document);
    if (parsed.schema !== "dossier.v2") throw new Error("v2 esperado");
    const html = renderToStaticMarkup(
      <DossierBrowser facets={parsed.facets ?? []} items={parsed.items} />,
    );
    expect(html).toContain("Ninguna ficha coincide con los filtros.");
    expect(html).toContain("0 de 2 fichas");
  });

  test("con opciones derivadas el desplegable no ofrece el default", () => {
    const derived = {
      ...document,
      facets: [
        {
          id: "fit",
          label: "Fit",
          kind: "select",
          options: [],
          default: "alto",
        },
      ],
      items: [
        { id: "a", title: "Ficha A", facets: { fit: "bajo" } },
        { id: "b", title: "Ficha B", facets: { fit: "medio" } },
      ],
    };
    const parsed = documentSchema.parse(derived);
    if (parsed.schema !== "dossier.v2") throw new Error("v2 esperado");
    const html = renderToStaticMarkup(
      <DossierBrowser facets={parsed.facets ?? []} items={parsed.items} />,
    );
    expect(html).toContain("0 de 2 fichas");
    expect(html).not.toContain('<option value="alto"');
  });
});
```

---

## T-4 — La vista jerárquica deja grupos vacíos cuando la faceta de agrupación tiene opciones sin ítems (BAJO)

- **Severidad:** BAJO
- **Dónde:** `src/app/(dossier)/services/view-models.ts:219-236` (`buildHierarchy`, rama de
  `groupBy`), que reutiliza `boardColumns` y por lo tanto hereda sus columnas declaradas vacías;
  `src/app/(dossier)/components/views/OutlineView.tsx:16` y
  `src/app/(dossier)/components/views/MindMapView.tsx:18` (consumen esa jerarquía sin filtrar).
- **Qué se rompe:** con `groupBy`, la jerarquía crea un nodo raíz por cada **opción declarada** de
  la faceta, aunque ninguna ficha la lleve. El nodo lleva el rótulo de la opción y el subtítulo
  «0 fichas», y en el mapa mental ocupa una casilla (con su `<svg>` y su posición) que no
  corresponde a ninguna ficha. Es el mismo criterio que usa el tablero (columna declarada vacía),
  pero en un árbol un grupo sin hijos es ruido visual: el lector ve «Desarrollo — 0 fichas» como
  rama de primer nivel junto a las ramas con contenido.
  El caso más visible no es el documento inicial sino el filtrado: al filtrar por otra faceta, las
  opciones de la faceta de agrupación quedan vacías y sus grupos sobreviven con «0 fichas».
- **Cómo se reproduce:**
  1. Documento con faceta `plan` (opciones `D`, `T`) e ítems que sólo llevan `plan: "T"`, con
     una vista `outline` (o `mindmap`) con `config: { "groupBy": "plan" }`.
  2. `buildHierarchy(items, [], { groupBy: "plan", facets })` devuelve
     `["group:plan:D", "group:plan:T"]`, con `group:plan:D` sin hijos y subtítulo «0 fichas».
  3. `renderToStaticMarkup(<OutlineView … groupBy="plan" />)` imprime
     `<span>Desarrollo</span><span>0 fichas</span>` como primer `<li>`.
  4. En runtime, el mismo grupo vacío aparece en el esquema y en el mapa mental tras filtrar.
- **Impacto:** ruido visual, no pérdida de información: las fichas no desaparecen y el conteo del
  grupo dice «0 fichas», así que el dato es correcto. Agrava la lectura en el mapa mental, donde
  cada grupo vacío suma una caja con etiqueta y ocupa espacio en el lienzo.
- **Fix propuesto:** en `buildHierarchy`, cuando la rama de `groupBy` está activa, descartar los
  grupos con `column.items.length === 0` (y dejar las fichas sin valor como raíces sueltas, que ya
  es lo que hace la columna `missing`), de modo que la jerarquía tenga un nodo raíz por grupo con
  fichas. Si se quiere conservar la columna vacía del tablero, el cambio queda acotado a la rama de
  `groupBy` de `buildHierarchy` y no toca `boardColumns`.
- **Test que lo demuestra** (queda como código en este archivo; el comportamiento actual está
  fijado en `__tests__/views-hierarchy.edge.test.ts`, que lo documenta como esperado):

```tsx
// src/app/(dossier)/__tests__/views-hierarchy.edge.test.tsx (propuesta, no commiteada)
import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { OutlineView } from "../components/views/OutlineView";
import { buildHierarchy } from "../services/view-models";
import type { DocumentItem, Facet } from "../types";

const facet: Facet = {
  id: "plan",
  label: "Plan",
  kind: "segmented",
  options: [
    { value: "D", label: "Desarrollo" },
    { value: "T", label: "Soporte" },
  ],
  default: "all",
};

const items: DocumentItem[] = [
  { id: "a", title: "A", facets: { plan: "D" } },
  { id: "c", title: "C", facets: { plan: "T" } },
];

describe("T-4 · grupo vacío en la jerarquía", () => {
  test("la jerarquía crea un nodo raíz por opción declarada, aunque esté vacía", () => {
    const visible = items.filter((item) => item.id === "c");
    const hierarchy = buildHierarchy(visible, [], {
      groupBy: "plan",
      facets: [facet],
    });
    expect(hierarchy.map((node) => node.id)).toEqual([
      "group:plan:D",
      "group:plan:T",
    ]);
    expect(hierarchy[0]?.children).toEqual([]);
    expect(hierarchy[0]?.subtitle).toBe("0 fichas");
  });

  test("el esquema renderiza el grupo vacío", () => {
    const visible = items.filter((item) => item.id === "c");
    const html = renderToStaticMarkup(
      <OutlineView
        items={visible}
        relations={[]}
        facets={[facet]}
        groupBy="plan"
      />,
    );
    expect(html).toContain("Desarrollo");
    expect(html).toContain("0 fichas");
  });
});
```

---

## Probado y sin bug

- **Vistas jerárquicas con `groupBy` contra relaciones:** el esquema ignora las relaciones cuando
  la vista jerárquica trae `groupBy` (documentado en `docs/views/README.md`) y `buildHierarchy`
  devuelve los grupos por faceta, no el árbol de relaciones; la cadena sin `groupBy` anida según
  las relaciones. Sin nodos fantasma: un `groupBy` inexistente cae al árbol por relaciones.
- **In-degree:** con `groupBy` se admite in-degree 2; sin `groupBy`, el schema lo rechaza con issue
  en `relations[i].to`; basta **una** vista jerárquica sin `groupBy` para que el documento entero se
  rechace; una vista `graph` sola admite in-degree 2.
- **Anexos:** la rama `read_error` del adapter (EACCES con `chmod 000` en un `mkdtemp` de `/tmp`)
  devuelve `{ ok: false, error: "read_error", detail }` con el mensaje del SO; `exists` sigue siendo
  `true`; el service no lo degrada a `not_found`; la ruta `/e/[file]` responde **500** con el cuerpo
  «No se pudo leer la extensión» y loguea `[extensions] no se pudo leer extensions/<src>.html: …`.
  Verificado contra el server real con `chmod 000` sobre `extensions/demo-mapa.html` (HTTP 500) y
  restaurando los permisos después. Las cabeceras del 200 son las cinco esperadas, con
  `frame-ancestors 'self'`.
- **`kind: link` contra `kind: embed`:** en SSR de `DossierDocument`, `embed` renderiza el
  `<iframe>` con `sandbox="allow-scripts allow-popups allow-forms"` más el link «Abrir en pestaña
  nueva»; `link` renderiza sólo el link y ningún `<iframe>`; el texto del título y del epígrafe
  escapa el HTML.
- **Filtros + vistas:** el filtro se aplica antes de cada vista; el tablero conserva la columna
  declarada vacía y no inventa la columna de faltantes; la tabla deja la celda vacía; el esquema, el
  mapa mental y el grafo descartan las aristas cuyo extremo queda fuera del filtro (sin nodos
  fantasma); una búsqueda sin coincidencias deja la lista vacía y el navegador muestra el estado
  vacío en SSR.
- **Theming `next-themes`:** el HTML servido no trae script anti-FOUC propio en `<head>` (ni
  `ANTI_FOUC_SCRIPT` en la página); el `<script>` inline de `next-themes` va **dentro de `<body>`**
  con `"rosepine-dark"`, `enableSystem` en `false` y las cuatro paletas
  (`light`, `dark`, `rosepine-dark`, `rosepine-light`); `/` y `/d/dossier-demo` responden 200.
