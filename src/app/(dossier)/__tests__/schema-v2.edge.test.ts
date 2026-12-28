import { describe, expect, test } from "bun:test";
import { documentSchema } from "../schemas";

function baseV2(overrides: Record<string, unknown> = {}) {
  return {
    schema: "dossier.v2",
    meta: {
      title: "Documento v2",
      lang: "es",
      generated_at: "2026-11-30",
    },
    facets: [
      {
        id: "plan",
        label: "Plan",
        kind: "segmented",
        options: [{ value: "D", label: "Desarrollo" }],
        default: "all",
      },
    ],
    items: [
      {
        id: "a",
        title: "Ficha A",
        facets: { plan: "D" },
        fields: [{ label: "Salario", value: "alto" }],
      },
      { id: "b", title: "Ficha B" },
    ],
    ...overrides,
  };
}

function issuePaths(document: unknown): string[] {
  const result = documentSchema.safeParse(document);
  if (result.success) return [];
  return result.error.issues.map((issue) => issue.path.join("."));
}

describe("schema.v2 · longitudes límite de los campos nuevos", () => {
  test("el título de vista de 60 caracteres se acepta", () => {
    const doc = baseV2({
      views: [{ id: "v", mode: "cards", title: "x".repeat(60) }],
    });
    expect(documentSchema.safeParse(doc).success).toBe(true);
  });

  test("el título de vista de 61 caracteres se rechaza en views.0.title", () => {
    const doc = baseV2({
      views: [{ id: "v", mode: "cards", title: "x".repeat(61) }],
    });
    expect(issuePaths(doc)).toContain("views.0.title");
  });

  test("el título de vista con espacios alrededor se recorta y sigue siendo válido", () => {
    const doc = baseV2({
      views: [{ id: "v", mode: "cards", title: "   Vista   " }],
    });
    const result = documentSchema.safeParse(doc);
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.views?.[0]?.title).toBe("Vista");
  });

  test("el título de extensión de 80 caracteres se acepta", () => {
    const doc = baseV2({
      extensions: [
        { id: "g", title: "x".repeat(80), src: "g", kind: "embed" },
      ],
    });
    expect(documentSchema.safeParse(doc).success).toBe(true);
  });

  test("el título de extensión de 81 caracteres se rechaza en extensions.0.title", () => {
    const doc = baseV2({
      extensions: [
        { id: "g", title: "x".repeat(81), src: "g", kind: "embed" },
      ],
    });
    expect(issuePaths(doc)).toContain("extensions.0.title");
  });

  test("el epígrafe de extensión de 200 caracteres se acepta", () => {
    const doc = baseV2({
      extensions: [
        {
          id: "g",
          title: "Gráfico",
          src: "g",
          kind: "embed",
          caption: "x".repeat(200),
        },
      ],
    });
    expect(documentSchema.safeParse(doc).success).toBe(true);
  });

  test("el epígrafe de extensión de 201 caracteres se rechaza en extensions.0.caption", () => {
    const doc = baseV2({
      extensions: [
        {
          id: "g",
          title: "Gráfico",
          src: "g",
          kind: "embed",
          caption: "x".repeat(201),
        },
      ],
    });
    expect(issuePaths(doc)).toContain("extensions.0.caption");
  });

  test("la etiqueta de relación de 60 caracteres se acepta", () => {
    const doc = baseV2({
      relations: [{ from: "a", to: "b", label: "x".repeat(60) }],
    });
    expect(documentSchema.safeParse(doc).success).toBe(true);
  });

  test("la etiqueta de relación de 61 caracteres se rechaza en relations.0.label", () => {
    const doc = baseV2({
      relations: [{ from: "a", to: "b", label: "x".repeat(61) }],
    });
    expect(issuePaths(doc)).toContain("relations.0.label");
  });

  test("la etiqueta de relación con espacios se recorta", () => {
    const doc = baseV2({
      relations: [{ from: "a", to: "b", label: "  sigue  " }],
    });
    const result = documentSchema.safeParse(doc);
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.relations?.[0]?.label).toBe("sigue");
  });
});

describe("schema.v2 · HTML, unicode y emoji", () => {
  test("un título de ficha con HTML se acepta (el renderer escapa)", () => {
    const doc = baseV2({
      items: [
        { id: "a", title: "<script>alert(1)</script>", summary: "<b>x</b>" },
      ],
    });
    expect(documentSchema.safeParse(doc).success).toBe(true);
  });

  test("un título de vista con HTML y emoji se acepta", () => {
    const doc = baseV2({
      views: [{ id: "v", mode: "cards", title: "<img src=x> 🗺️ vista" }],
    });
    expect(documentSchema.safeParse(doc).success).toBe(true);
  });

  test("una descripción con HTML se acepta", () => {
    const doc = baseV2({
      meta: {
        title: "T",
        description: "<script>alert(1)</script> descripción",
        lang: "es",
        generated_at: "2026-11-30",
      },
    });
    expect(documentSchema.safeParse(doc).success).toBe(true);
  });

  test("un id de ficha con emoji se rechaza en items.0.id", () => {
    const doc = baseV2({ items: [{ id: "🗂️", title: "Ficha" }] });
    expect(issuePaths(doc)).toContain("items.0.id");
  });

  test("un valor de opción con emoji se acepta", () => {
    const doc = baseV2({
      facets: [
        {
          id: "plan",
          label: "Plan",
          kind: "segmented",
          options: [{ value: "🅳", label: "Desarrollo" }],
          default: "all",
        },
      ],
      items: [{ id: "a", title: "Ficha A", facets: { plan: "🅳" } }],
    });
    expect(documentSchema.safeParse(doc).success).toBe(true);
  });
});

describe("schema.v2 · ids reservados", () => {
  test("el id de vista __proto__ se rechaza en views.0.id", () => {
    const doc = baseV2({ views: [{ id: "__proto__", mode: "cards" }] });
    expect(issuePaths(doc)).toContain("views.0.id");
  });

  test("el id de vista constructor se rechaza en views.0.id", () => {
    const doc = baseV2({ views: [{ id: "constructor", mode: "cards" }] });
    expect(issuePaths(doc)).toContain("views.0.id");
  });

  test("el id de vista prototype se rechaza en views.0.id", () => {
    const doc = baseV2({ views: [{ id: "prototype", mode: "cards" }] });
    expect(issuePaths(doc)).toContain("views.0.id");
  });

  test("el id de faceta __proto__ se rechaza en facets.0.id", () => {
    const doc = baseV2({
      facets: [
        {
          id: "__proto__",
          label: "Plan",
          kind: "select",
          options: [],
          default: "all",
        },
      ],
      items: [{ id: "a", title: "Ficha A" }],
    });
    expect(issuePaths(doc)).toContain("facets.0.id");
  });

  test("una clave de faceta __proto__ en un item se rechaza en items.0.facets.__proto__", () => {
    const facets = JSON.parse('{"__proto__": "D"}');
    const doc = baseV2({
      items: [{ id: "a", title: "Ficha A", facets }],
    });
    expect(issuePaths(doc)).toContain("items.0.facets.__proto__");
  });

  test("el prototipo global no se contamina con una clave de faceta reservada", () => {
    const facets = JSON.parse('{"__proto__": "D"}');
    documentSchema.safeParse(
      baseV2({ items: [{ id: "a", title: "Ficha A", facets }] }),
    );
    expect(({} as Record<string, unknown>).D).toBeUndefined();
  });
});

describe("schema.v2 · config por modo", () => {
  test("una vista board sin config se rechaza en views.0.config", () => {
    const doc = baseV2({ views: [{ id: "v", mode: "board" }] });
    expect(issuePaths(doc)).toContain("views.0.config");
  });

  test("una vista table sin config se rechaza en views.0.config", () => {
    const doc = baseV2({ views: [{ id: "v", mode: "table" }] });
    expect(issuePaths(doc)).toContain("views.0.config");
  });

  test("una vista outline sin config es válida", () => {
    const doc = baseV2({ views: [{ id: "v", mode: "outline" }] });
    expect(documentSchema.safeParse(doc).success).toBe(true);
  });

  test("una vista graph sin config es válida si hay relaciones", () => {
    const doc = baseV2({
      views: [{ id: "v", mode: "graph" }],
      relations: [{ from: "a", to: "b" }],
    });
    expect(documentSchema.safeParse(doc).success).toBe(true);
  });

  test("una vista cards sin config es válida", () => {
    const doc = baseV2({ views: [{ id: "v", mode: "cards" }] });
    expect(documentSchema.safeParse(doc).success).toBe(true);
  });
});

describe("schema.v2 · facetas select sin opciones", () => {
  const selectFacet = {
    id: "canal",
    label: "Canal",
    kind: "select",
    options: [],
    default: "all",
  };

  test("una faceta select sin opciones es válida y acepta cualquier valor", () => {
    const doc = baseV2({
      facets: [selectFacet],
      items: [{ id: "a", title: "Ficha A", facets: { canal: "cualquiera" } }],
    });
    expect(documentSchema.safeParse(doc).success).toBe(true);
  });

  test("una vista board puede agrupar por una faceta select sin opciones", () => {
    const doc = baseV2({
      facets: [selectFacet],
      items: [{ id: "a", title: "Ficha A", facets: { canal: "web" } }],
      views: [{ id: "v", mode: "board", config: { groupBy: "canal" } }],
    });
    expect(documentSchema.safeParse(doc).success).toBe(true);
  });

  test("un groupBy con id de faceta reservado se rechaza en views.0.config.groupBy", () => {
    const doc = baseV2({
      views: [{ id: "v", mode: "board", config: { groupBy: "__proto__" } }],
    });
    expect(issuePaths(doc)).toContain("views.0.config.groupBy");
  });
});

describe("schema.v2 · columnas de tabla al borde", () => {
  test("una columna field: sin etiqueta se rechaza en views.0.config.columns.0", () => {
    const doc = baseV2({
      views: [{ id: "v", mode: "table", config: { columns: ["field:"] } }],
    });
    expect(issuePaths(doc)).toContain("views.0.config.columns.0");
  });

  test("una columna field: con solo espacios se rechaza en views.0.config.columns.0", () => {
    const doc = baseV2({
      views: [{ id: "v", mode: "table", config: { columns: ["field:   "] } }],
    });
    expect(issuePaths(doc)).toContain("views.0.config.columns.0");
  });

  test("una columna field: con espacio tras los dos puntos se rechaza en views.0.config.columns.0", () => {
    const doc = baseV2({
      views: [{ id: "v", mode: "table", config: { columns: ["field: Salario"] } }],
    });
    expect(issuePaths(doc)).toContain("views.0.config.columns.0");
  });

  test("una columna field: con etiqueta inexistente se rechaza en views.0.config.columns.0", () => {
    const doc = baseV2({
      views: [
        { id: "v", mode: "table", config: { columns: ["field:Antigüedad"] } },
      ],
    });
    expect(issuePaths(doc)).toContain("views.0.config.columns.0");
  });

  test("una columna field: con etiqueta que tiene espacios se acepta", () => {
    const doc = baseV2({
      items: [
        {
          id: "a",
          title: "Ficha A",
          fields: [{ label: "Salario neto", value: "x" }],
        },
      ],
      views: [
        { id: "v", mode: "table", config: { columns: ["field:Salario neto"] } },
      ],
    });
    expect(documentSchema.safeParse(doc).success).toBe(true);
  });

  test("una columna facet: con id reservado se rechaza en views.0.config.columns.0", () => {
    const doc = baseV2({
      views: [
        { id: "v", mode: "table", config: { columns: ["facet:__proto__"] } },
      ],
    });
    expect(issuePaths(doc)).toContain("views.0.config.columns.0");
  });

  test("una columna facet: inexistente se rechaza en views.0.config.columns.0", () => {
    const doc = baseV2({
      views: [
        { id: "v", mode: "table", config: { columns: ["facet:fantasma"] } },
      ],
    });
    expect(issuePaths(doc)).toContain("views.0.config.columns.0");
  });

  test("columnas duplicadas se rechazan en el índice de la repetida", () => {
    const doc = baseV2({
      views: [
        {
          id: "v",
          mode: "table",
          config: { columns: ["title", "id", "title"] },
        },
      ],
    });
    expect(issuePaths(doc)).toContain("views.0.config.columns.2");
  });
});

describe("schema.v2 · muchas vistas y defaults", () => {
  test("veinte vistas distintas se aceptan", () => {
    const doc = baseV2({
      views: Array.from({ length: 20 }, (_, index) => ({
        id: `v${index}`,
        mode: "cards",
      })),
    });
    expect(documentSchema.safeParse(doc).success).toBe(true);
  });

  test("tres vistas con default true se rechazan en views.1.default y views.2.default", () => {
    const doc = baseV2({
      views: [
        { id: "v1", mode: "cards", default: true },
        { id: "v2", mode: "cards", default: true },
        { id: "v3", mode: "cards", default: true },
      ],
    });
    const paths = issuePaths(doc);
    expect(paths).toContain("views.1.default");
    expect(paths).toContain("views.2.default");
  });

  test("tres vistas con el mismo id se rechazan en views.2.id", () => {
    const doc = baseV2({
      views: [
        { id: "v", mode: "cards" },
        { id: "v", mode: "cards" },
        { id: "v", mode: "cards" },
      ],
    });
    expect(issuePaths(doc)).toContain("views.2.id");
  });

  test("un default false no cuenta como default duplicado", () => {
    const doc = baseV2({
      views: [
        { id: "v1", mode: "cards", default: false },
        { id: "v2", mode: "cards", default: true },
      ],
    });
    expect(documentSchema.safeParse(doc).success).toBe(true);
  });
});

describe("schema.v2 · relaciones al borde", () => {
  const items = [
    { id: "a", title: "A" },
    { id: "b", title: "B" },
    { id: "c", title: "C" },
    { id: "d", title: "D" },
  ];

  test("un ciclo de tres nodos se rechaza en relations.2.to", () => {
    const doc = baseV2({
      items,
      views: [{ id: "v", mode: "graph" }],
      relations: [
        { from: "a", to: "b" },
        { from: "b", to: "c" },
        { from: "c", to: "a" },
      ],
    });
    expect(issuePaths(doc)).toContain("relations.2.to");
  });

  test("un diamante es válido con una vista graph", () => {
    const doc = baseV2({
      items,
      views: [{ id: "v", mode: "graph" }],
      relations: [
        { from: "a", to: "b" },
        { from: "a", to: "c" },
        { from: "b", to: "d" },
        { from: "c", to: "d" },
      ],
    });
    expect(documentSchema.safeParse(doc).success).toBe(true);
  });

  test("un diamante se rechaza en relations.3.to con una vista mindmap sin groupBy", () => {
    const doc = baseV2({
      items,
      views: [{ id: "v", mode: "mindmap" }],
      relations: [
        { from: "a", to: "b" },
        { from: "a", to: "c" },
        { from: "b", to: "d" },
        { from: "c", to: "d" },
      ],
    });
    expect(issuePaths(doc)).toContain("relations.3.to");
  });

  test("un diamante se rechaza en relations.3.to con una vista outline sin groupBy", () => {
    const doc = baseV2({
      items,
      views: [{ id: "v", mode: "outline" }],
      relations: [
        { from: "a", to: "b" },
        { from: "a", to: "c" },
        { from: "b", to: "d" },
        { from: "c", to: "d" },
      ],
    });
    expect(issuePaths(doc)).toContain("relations.3.to");
  });

  test("un diamante se acepta si la vista jerárquica agrupa por faceta", () => {
    const doc = baseV2({
      items,
      views: [{ id: "v", mode: "mindmap", config: { groupBy: "plan" } }],
      relations: [
        { from: "a", to: "b" },
        { from: "a", to: "c" },
        { from: "b", to: "d" },
        { from: "c", to: "d" },
      ],
    });
    expect(documentSchema.safeParse(doc).success).toBe(true);
  });

  test("una vista graph con relations vacío se rechaza en views.0.mode", () => {
    const doc = baseV2({
      views: [{ id: "v", mode: "graph" }],
      relations: [],
    });
    expect(issuePaths(doc)).toContain("views.0.mode");
  });

  test("una relación invertida respecto de otra no es ciclo", () => {
    const doc = baseV2({
      items,
      views: [{ id: "v", mode: "graph" }],
      relations: [
        { from: "a", to: "b" },
        { from: "b", to: "c" },
        { from: "a", to: "c" },
      ],
    });
    expect(documentSchema.safeParse(doc).success).toBe(true);
  });
});

describe("schema.v2 · extensiones al borde", () => {
  test("un src con mayúsculas se rechaza en extensions.0.src", () => {
    const doc = baseV2({
      extensions: [{ id: "g", title: "G", src: "Demo", kind: "embed" }],
    });
    expect(issuePaths(doc)).toContain("extensions.0.src");
  });

  test("un src con barra se rechaza en extensions.0.src", () => {
    const doc = baseV2({
      extensions: [{ id: "g", title: "G", src: "a/b", kind: "embed" }],
    });
    expect(issuePaths(doc)).toContain("extensions.0.src");
  });

  test("un src con punto se rechaza en extensions.0.src", () => {
    const doc = baseV2({
      extensions: [{ id: "g", title: "G", src: "a.b", kind: "embed" }],
    });
    expect(issuePaths(doc)).toContain("extensions.0.src");
  });

  test("un src con espacios se rechaza en extensions.0.src", () => {
    const doc = baseV2({
      extensions: [{ id: "g", title: "G", src: "a b", kind: "embed" }],
    });
    expect(issuePaths(doc)).toContain("extensions.0.src");
  });

  test("un src con guion bajo se rechaza en extensions.0.src", () => {
    const doc = baseV2({
      extensions: [{ id: "g", title: "G", src: "a_b", kind: "embed" }],
    });
    expect(issuePaths(doc)).toContain("extensions.0.src");
  });

  test("un kind desconocido se rechaza en extensions.0.kind", () => {
    const doc = baseV2({
      extensions: [
        { id: "g", title: "G", src: "g", kind: "iframe" },
      ],
    });
    expect(issuePaths(doc)).toContain("extensions.0.kind");
  });

  test("un item.extension a una extensión no declarada se rechaza en items.0.extension", () => {
    const doc = baseV2({
      items: [{ id: "a", title: "Ficha A", extension: "constructor" }],
    });
    expect(issuePaths(doc)).toContain("items.0.extension");
  });

  test("una extensión sin src se rechaza en extensions.0.src", () => {
    const doc = baseV2({
      extensions: [{ id: "g", title: "G", kind: "embed" }],
    });
    expect(issuePaths(doc)).toContain("extensions.0.src");
  });
});

describe("schema.v2 · documentos de ejemplo", () => {
  test("un dossier.v1 completo de ejemplo se acepta", () => {
    const doc = {
      schema: "dossier.v1",
      meta: {
        title: "Cuadrilla de apoyo",
        subtitle: "Cinco fichas inventadas",
        description: "Ejemplo de dossier.v1 para el tester.",
        lang: "es",
        generated_at: "2026-12-01",
        source: "Datos ficticios",
        demo: true,
      },
      facets: [
        {
          id: "estado",
          label: "Estado",
          kind: "segmented",
          options: [
            { value: "nuevo", label: "Nuevo" },
            { value: "cerrado", label: "Cerrado" },
          ],
          default: "all",
          all_label: "Todos",
        },
      ],
      search: { enabled: true, placeholder: "Buscar por puesto" },
      items: [
        {
          id: "c-01",
          title: "Operativa de arranque",
          subtitle: "Turno mañana",
          badges: [{ text: "nuevo", tone: "good" }],
          chips: ["por revisar"],
          facets: { estado: "nuevo" },
          summary: "Resumen de ejemplo.",
          fields: [{ label: "Duración", value: "2 h" }],
          list: { label: "Requisitos", items: ["Gorra", "Botas"] },
          callouts: [
            { tone: "warn", label: "Ojo", text: "Falta confirmar el horario." },
          ],
          links: [{ href: "https://example.com/c-01", label: "Ver ficha" }],
          pending: false,
          search: "operativa arranque",
        },
      ],
      footer: "Ejemplo ficticio.",
    };
    expect(documentSchema.safeParse(doc).success).toBe(true);
  });

  test("un dossier.v2 mínimo con una vista cards se acepta", () => {
    const doc = {
      schema: "dossier.v2",
      meta: { title: "Mínimo", lang: "es", generated_at: "2026-12-01" },
      items: [{ id: "a", title: "Ficha A" }],
      views: [{ id: "fichas", mode: "cards", default: true }],
    };
    expect(documentSchema.safeParse(doc).success).toBe(true);
  });

  test("un dossier.v2 con items vacíos y una vista cards se acepta", () => {
    const doc = {
      schema: "dossier.v2",
      meta: { title: "Vacío", lang: "es", generated_at: "2026-12-01" },
      items: [],
      views: [{ id: "fichas", mode: "cards" }],
    };
    expect(documentSchema.safeParse(doc).success).toBe(true);
  });
});
