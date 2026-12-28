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

describe("schema.v2 · dossier.v1 sigue válido", () => {
  test("un documento v1 con meta e items se acepta", () => {
    const doc = {
      schema: "dossier.v1",
      meta: { title: "V1", lang: "es", generated_at: "2026-11-30" },
      items: [{ id: "a", title: "A" }],
    };
    expect(documentSchema.safeParse(doc).success).toBe(true);
  });
});

describe("schema.v2 · v1 no admite los campos nuevos", () => {
  test("v1 con views se rechaza en views", () => {
    const doc = {
      schema: "dossier.v1",
      meta: { title: "V1", lang: "es", generated_at: "2026-11-30" },
      items: [{ id: "a", title: "A" }],
      views: [{ id: "v", mode: "cards" }],
    };
    expect(issuePaths(doc)).toContain("views");
  });

  test("v1 con relations se rechaza en relations", () => {
    const doc = {
      schema: "dossier.v1",
      meta: { title: "V1", lang: "es", generated_at: "2026-11-30" },
      items: [{ id: "a", title: "A" }],
      relations: [{ from: "a", to: "b" }],
    };
    expect(issuePaths(doc)).toContain("relations");
  });

  test("v1 con extensions se rechaza en extensions", () => {
    const doc = {
      schema: "dossier.v1",
      meta: { title: "V1", lang: "es", generated_at: "2026-11-30" },
      items: [{ id: "a", title: "A" }],
      extensions: [
        { id: "grafico", title: "Gráfico", src: "grafico", kind: "embed" },
      ],
    };
    expect(issuePaths(doc)).toContain("extensions");
  });

  test("v1 con items[].extension se rechaza en items[i].extension", () => {
    const doc = {
      schema: "dossier.v1",
      meta: { title: "V1", lang: "es", generated_at: "2026-11-30" },
      items: [{ id: "a", title: "A", extension: "grafico" }],
    };
    expect(issuePaths(doc)).toContain("items.0.extension");
  });

  test("el mensaje pide dossier.v2 y está en español", () => {
    const doc = {
      schema: "dossier.v1",
      meta: { title: "V1", lang: "es", generated_at: "2026-11-30" },
      items: [{ id: "a", title: "A" }],
      views: [{ id: "v", mode: "cards" }],
    };
    const result = documentSchema.safeParse(doc);
    expect(result.success).toBe(false);
    if (!result.success) {
      const issue = result.error.issues.find(
        (entry) => entry.path.join(".") === "views",
      );
      expect(issue?.message).toContain("dossier.v2");
    }
  });
});

describe("schema.v2 · las seis vistas válidas", () => {
  test("un documento v2 con cards, board, table, outline, mindmap y graph se acepta", () => {
    const doc = baseV2({
      views: [
        { id: "v1", mode: "cards", title: "Tarjetas", default: true },
        { id: "v2", mode: "board", config: { groupBy: "plan" } },
        {
          id: "v3",
          mode: "table",
          config: { columns: ["id", "title", "facet:plan", "field:Salario"] },
        },
        { id: "v4", mode: "outline", config: { groupBy: "plan" } },
        { id: "v5", mode: "mindmap", config: { groupBy: "plan" } },
        { id: "v6", mode: "graph", config: { labelEdges: true } },
      ],
      relations: [{ from: "a", to: "b", label: "sigue a" }],
      extensions: [
        {
          id: "grafico",
          title: "Gráfico",
          src: "grafico",
          kind: "embed",
          caption: "Un epígrafe",
        },
      ],
    });
    const result = documentSchema.safeParse(doc);
    expect(result.success).toBe(true);
  });

  test("un documento v2 sin views ni relations ni extensions se acepta", () => {
    expect(documentSchema.safeParse(baseV2()).success).toBe(true);
  });

  test("items[].extension que referencia una extensión declarada se acepta", () => {
    const doc = baseV2({
      items: [
        {
          id: "a",
          title: "Ficha A",
          facets: { plan: "D" },
          extension: "grafico",
        },
        { id: "b", title: "Ficha B" },
      ],
      extensions: [
        { id: "grafico", title: "Gráfico", src: "grafico", kind: "embed" },
      ],
    });
    expect(documentSchema.safeParse(doc).success).toBe(true);
  });
});

describe("schema.v2 · views inválidas", () => {
  test("mode desconocido se rechaza en views[i].mode", () => {
    const doc = baseV2({ views: [{ id: "v", mode: "galaxy" }] });
    expect(issuePaths(doc)).toContain("views.0.mode");
  });

  test("config en cards se rechaza en views[i].config", () => {
    const doc = baseV2({
      views: [{ id: "v", mode: "cards", config: { groupBy: "plan" } }],
    });
    expect(issuePaths(doc)).toContain("views.0.config");
  });

  test("groupBy inexistente se rechaza en views[i].config.groupBy", () => {
    const doc = baseV2({
      views: [{ id: "v", mode: "board", config: { groupBy: "fantasma" } }],
    });
    expect(issuePaths(doc)).toContain("views.0.config.groupBy");
  });

  test("columna facet: inexistente se rechaza en views[i].config.columns[j]", () => {
    const doc = baseV2({
      views: [
        {
          id: "v",
          mode: "table",
          config: { columns: ["title", "facet:fantasma"] },
        },
      ],
    });
    expect(issuePaths(doc)).toContain("views.0.config.columns.1");
  });

  test("columna field: inexistente se rechaza en views[i].config.columns[j]", () => {
    const doc = baseV2({
      views: [
        {
          id: "v",
          mode: "table",
          config: { columns: ["title", "field:Antigüedad"] },
        },
      ],
    });
    expect(issuePaths(doc)).toContain("views.0.config.columns.1");
  });

  test("columna duplicada se rechaza en views[i].config.columns[j]", () => {
    const doc = baseV2({
      views: [
        { id: "v", mode: "table", config: { columns: ["title", "title"] } },
      ],
    });
    expect(issuePaths(doc)).toContain("views.0.config.columns.1");
  });

  test("columna inválida se rechaza en views[i].config.columns[j]", () => {
    const doc = baseV2({
      views: [{ id: "v", mode: "table", config: { columns: ["inventada"] } }],
    });
    expect(issuePaths(doc)).toContain("views.0.config.columns.0");
  });

  test("table sin columnas se rechaza en views[i].config.columns", () => {
    const doc = baseV2({
      views: [{ id: "v", mode: "table", config: { columns: [] } }],
    });
    expect(issuePaths(doc)).toContain("views.0.config.columns");
  });

  test("dos vistas con default true se rechazan en views[i].default", () => {
    const doc = baseV2({
      views: [
        { id: "v1", mode: "cards", default: true },
        { id: "v2", mode: "cards", default: true },
      ],
    });
    expect(issuePaths(doc)).toContain("views.1.default");
  });

  test("id de vista duplicado se rechaza en views[i].id", () => {
    const doc = baseV2({
      views: [
        { id: "v", mode: "cards" },
        { id: "v", mode: "cards" },
      ],
    });
    expect(issuePaths(doc)).toContain("views.1.id");
  });

  test("graph sin relaciones se rechaza en views[i].mode", () => {
    const doc = baseV2({ views: [{ id: "v", mode: "graph" }] });
    expect(issuePaths(doc)).toContain("views.0.mode");
  });

  test("views vacío se rechaza en views", () => {
    const doc = baseV2({ views: [] });
    expect(issuePaths(doc)).toContain("views");
  });
});

describe("schema.v2 · relations inválidas", () => {
  test("relación a un id inexistente se rechaza en relations[i].from", () => {
    const doc = baseV2({ relations: [{ from: "fantasma", to: "a" }] });
    expect(issuePaths(doc)).toContain("relations.0.from");
  });

  test("relación a un id inexistente se rechaza en relations[i].to", () => {
    const doc = baseV2({ relations: [{ from: "a", to: "fantasma" }] });
    expect(issuePaths(doc)).toContain("relations.0.to");
  });

  test("relación a sí misma se rechaza en relations[i].to", () => {
    const doc = baseV2({ relations: [{ from: "a", to: "a" }] });
    expect(issuePaths(doc)).toContain("relations.0.to");
  });

  test("una relación a sí misma deja un solo issue en relations[i].to", () => {
    const doc = baseV2({ relations: [{ from: "a", to: "a" }] });
    const result = documentSchema.safeParse(doc);
    expect(result.success).toBe(false);
    if (result.success) return;
    const issues = result.error.issues.filter(
      (issue) => issue.path.join(".") === "relations.0.to",
    );
    expect(issues).toHaveLength(1);
    expect(issues[0]?.message).toContain("misma ficha");
  });

  test("par de relaciones duplicado se rechaza en relations[i].to", () => {
    const doc = baseV2({
      relations: [
        { from: "a", to: "b" },
        { from: "a", to: "b" },
      ],
    });
    expect(issuePaths(doc)).toContain("relations.1.to");
  });

  test("ciclo de relaciones se rechaza en relations[i].to", () => {
    const doc = baseV2({
      views: [{ id: "v", mode: "graph" }],
      relations: [
        { from: "a", to: "b" },
        { from: "b", to: "a" },
      ],
    });
    expect(issuePaths(doc)).toContain("relations.1.to");
  });

  test("in-degree mayor a uno con vista mindmap se rechaza en relations[i].to", () => {
    const doc = baseV2({
      views: [{ id: "v", mode: "mindmap" }],
      relations: [
        { from: "a", to: "b" },
        { from: "b", to: "b" },
      ],
    });
    expect(issuePaths(doc)).toContain("relations.1.to");
  });
});

describe("schema.v2 · extensions inválidas", () => {
  test("src inválido se rechaza en extensions[i].src", () => {
    const doc = baseV2({
      extensions: [
        { id: "grafico", title: "Gráfico", src: "Grafico_1", kind: "embed" },
      ],
    });
    expect(issuePaths(doc)).toContain("extensions.0.src");
  });

  test("src duplicado se rechaza en extensions[i].src", () => {
    const doc = baseV2({
      extensions: [
        { id: "uno", title: "Uno", src: "grafico", kind: "embed" },
        { id: "dos", title: "Dos", src: "grafico", kind: "link" },
      ],
    });
    expect(issuePaths(doc)).toContain("extensions.1.src");
  });

  test("id de extensión duplicado se rechaza en extensions[i].id", () => {
    const doc = baseV2({
      extensions: [
        { id: "grafico", title: "Uno", src: "uno", kind: "embed" },
        { id: "grafico", title: "Dos", src: "dos", kind: "link" },
      ],
    });
    expect(issuePaths(doc)).toContain("extensions.1.id");
  });

  test("item.extension que no declara ninguna extensión se rechaza en items[i].extension", () => {
    const doc = baseV2({
      items: [
        {
          id: "a",
          title: "Ficha A",
          facets: { plan: "D" },
          extension: "grafico",
        },
        { id: "b", title: "Ficha B" },
      ],
    });
    expect(issuePaths(doc)).toContain("items.0.extension");
  });
});
