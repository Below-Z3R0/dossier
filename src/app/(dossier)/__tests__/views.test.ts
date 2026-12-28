import { describe, expect, test } from "bun:test";
import {
  boardColumns,
  buildGraph,
  buildHierarchy,
  columnLabel,
  layoutTree,
  resolveActiveViewId,
  resolveViews,
  tableCell,
} from "../services/view-models";
import type { DocumentItem, Facet, RelationSpec, ViewSpec } from "../types";

function item(id: string, extra: Partial<DocumentItem> = {}): DocumentItem {
  return { id, title: `Título ${id}`, ...extra };
}

function facet(
  id: string,
  label: string,
  options: { value: string; label: string }[] = [],
): Facet {
  return {
    id,
    label,
    kind: options.length > 0 ? "segmented" : "select",
    options,
    default: "all",
  };
}

const planFacet = facet("plan", "Plan", [
  { value: "D", label: "Desarrollo" },
  { value: "T", label: "Soporte" },
]);

describe("resolveViews", () => {
  test("sin vistas devuelve la vista cards", () => {
    expect(resolveViews()).toEqual([{ id: "cards", mode: "cards" }]);
    expect(resolveViews([])).toEqual([{ id: "cards", mode: "cards" }]);
  });

  test("con vistas las devuelve tal cual", () => {
    const views: ViewSpec[] = [
      { id: "tabla", mode: "table", config: { columns: ["title"] } },
      { id: "fichas", mode: "cards" },
    ];
    expect(resolveViews(views)).toBe(views);
  });
});

describe("resolveActiveViewId", () => {
  test("sin vistas devuelve cards", () => {
    expect(resolveActiveViewId([])).toBe("cards");
  });

  test("con default único gana el default", () => {
    const views: ViewSpec[] = [
      { id: "tabla", mode: "table", config: { columns: ["title"] } },
      { id: "fichas", mode: "cards", default: true },
    ];
    expect(resolveActiveViewId(views)).toBe("fichas");
  });

  test("sin default gana la primera", () => {
    const views: ViewSpec[] = [
      { id: "tabla", mode: "table", config: { columns: ["title"] } },
      { id: "fichas", mode: "cards" },
    ];
    expect(resolveActiveViewId(views)).toBe("tabla");
  });
});

describe("boardColumns", () => {
  test("usa las opciones declaradas con su label", () => {
    const items = [
      item("a", { facets: { plan: "D" } }),
      item("b", { facets: { plan: "T" } }),
    ];
    const columns = boardColumns(items, planFacet);
    expect(columns.map((column) => column.key)).toEqual(["D", "T"]);
    expect(columns[0]?.label).toBe("Desarrollo");
    expect(columns[0]?.items.map((entry) => entry.id)).toEqual(["a"]);
  });

  test("una faceta sin opciones deriva los valores presentes", () => {
    const derived = facet("plan", "Plan");
    const items = [
      item("a", { facets: { plan: "B" } }),
      item("b", { facets: { plan: "A" } }),
      item("c", { facets: { plan: "B" } }),
    ];
    const columns = boardColumns(items, derived);
    expect(columns.map((column) => column.key)).toEqual(["B", "A"]);
    expect(columns[0]?.label).toBe("B");
    expect(columns[0]?.items).toHaveLength(2);
  });

  test("los items sin valor van a una columna final", () => {
    const items = [item("a", { facets: { plan: "D" } }), item("b")];
    const columns = boardColumns(items, planFacet);
    const last = columns[columns.length - 1];
    expect(last?.key).toBe("__sin-valor");
    expect(last?.label).toBe("Sin Plan");
    expect(last?.items.map((entry) => entry.id)).toEqual(["b"]);
  });

  test("un valor fuera de las opciones va al final con su valor", () => {
    const items = [item("a", { facets: { plan: "Z" } })];
    const columns = boardColumns(items, planFacet);
    expect(columns.map((column) => column.key)).toEqual(["D", "T", "Z"]);
    expect(columns[2]?.label).toBe("Z");
  });

  test("sin faceta no hay columnas", () => {
    expect(boardColumns([item("a")], undefined)).toEqual([]);
  });
});

describe("tableCell", () => {
  const facets = [planFacet];
  const full = item("E-01", {
    subtitle: "Subtítulo",
    badges: [{ text: "alto", tone: "good" }],
    chips: ["uno", "dos"],
    summary: "Resumen",
    links: [{ href: "https://example.com/e-01", label: "Ver ficha" }],
    facets: { plan: "D" },
    fields: [
      { label: "Publicado", value: "2026-11-27" },
      { label: "Guardias", value: ["1 semana", "cada 6"] },
    ],
  });

  test("columnas base con texto", () => {
    expect(tableCell(full, "id", facets)).toEqual({
      kind: "text",
      text: "E-01",
    });
    expect(tableCell(full, "title", facets)).toEqual({
      kind: "text",
      text: "Título E-01",
    });
    expect(tableCell(full, "subtitle", facets)).toEqual({
      kind: "text",
      text: "Subtítulo",
    });
    expect(tableCell(full, "summary", facets)).toEqual({
      kind: "text",
      text: "Resumen",
    });
  });

  test("columnas base con arreglos", () => {
    expect(tableCell(full, "badges", facets).kind).toBe("badges");
    expect(tableCell(full, "chips", facets).kind).toBe("chips");
    expect(tableCell(full, "links", facets).kind).toBe("links");
  });

  test("una columna base ausente queda vacía", () => {
    const bare = item("E-02");
    expect(tableCell(bare, "subtitle", facets)).toEqual({ kind: "empty" });
    expect(tableCell(bare, "badges", facets)).toEqual({ kind: "empty" });
    expect(tableCell(bare, "chips", facets)).toEqual({ kind: "empty" });
    expect(tableCell(bare, "summary", facets)).toEqual({ kind: "empty" });
    expect(tableCell(bare, "links", facets)).toEqual({ kind: "empty" });
  });

  test("una faceta devuelve el label de la opción", () => {
    expect(tableCell(full, "facet:plan", facets)).toEqual({
      kind: "text",
      text: "Desarrollo",
    });
  });

  test("una faceta sin valor o inexistente queda vacía", () => {
    expect(tableCell(item("E-03"), "facet:plan", facets)).toEqual({
      kind: "empty",
    });
    expect(tableCell(full, "facet:fantasma", facets)).toEqual({
      kind: "empty",
    });
  });

  test("un campo devuelve el texto o la lista unida", () => {
    expect(tableCell(full, "field:Publicado", facets)).toEqual({
      kind: "text",
      text: "2026-11-27",
    });
    expect(tableCell(full, "field:Guardias", facets)).toEqual({
      kind: "text",
      text: "1 semana, cada 6",
    });
  });

  test("un campo ausente queda vacío", () => {
    expect(tableCell(full, "field:Antigüedad", facets)).toEqual({
      kind: "empty",
    });
  });

  test("columnLabel traduce las columnas base y las facetas", () => {
    expect(columnLabel("id", facets)).toBe("ID");
    expect(columnLabel("title", facets)).toBe("Título");
    expect(columnLabel("subtitle", facets)).toBe("Subtítulo");
    expect(columnLabel("badges", facets)).toBe("Badges");
    expect(columnLabel("chips", facets)).toBe("Chips");
    expect(columnLabel("summary", facets)).toBe("Resumen");
    expect(columnLabel("links", facets)).toBe("Enlaces");
    expect(columnLabel("facet:plan", facets)).toBe("Plan");
    expect(columnLabel("field:Publicado", facets)).toBe("Publicado");
  });
});

describe("buildHierarchy", () => {
  test("con groupBy agrupa por valor de faceta", () => {
    const items = [
      item("a", { facets: { plan: "D" } }),
      item("b", { facets: { plan: "D" } }),
      item("c", { facets: { plan: "T" } }),
    ];
    const hierarchy = buildHierarchy(items, [], {
      groupBy: "plan",
      facets: [planFacet],
    });
    expect(hierarchy.map((node) => node.id)).toEqual([
      "group:plan:D",
      "group:plan:T",
    ]);
    expect(hierarchy[0]?.label).toBe("Desarrollo");
    expect(hierarchy[0]?.children.map((node) => node.id)).toEqual(["a", "b"]);
  });

  test("con groupBy los items sin valor quedan como raíces hojas", () => {
    const items = [item("a", { facets: { plan: "D" } }), item("b")];
    const hierarchy = buildHierarchy(items, [], {
      groupBy: "plan",
      facets: [planFacet],
    });
    const last = hierarchy[hierarchy.length - 1];
    expect(last?.id).toBe("b");
    expect(last?.children).toEqual([]);
  });

  test("sin groupBy usa las relaciones y deja huérfanos como raíces", () => {
    const items = [item("a"), item("b"), item("c")];
    const relations: RelationSpec[] = [{ from: "a", to: "b" }];
    const hierarchy = buildHierarchy(items, relations, { facets: [] });
    expect(hierarchy.map((node) => node.id)).toEqual(["a", "c"]);
    expect(hierarchy[0]?.children.map((node) => node.id)).toEqual(["b"]);
  });

  test("descarta aristas cuyo extremo no está en los items", () => {
    const items = [item("a")];
    const relations: RelationSpec[] = [{ from: "a", to: "fantasma" }];
    const hierarchy = buildHierarchy(items, relations, { facets: [] });
    expect(hierarchy.map((node) => node.id)).toEqual(["a"]);
    expect(hierarchy[0]?.children).toEqual([]);
  });

  test("sin relaciones ni groupBy devuelve las raíces planas", () => {
    const items = [item("a"), item("b")];
    const hierarchy = buildHierarchy(items, [], { facets: [] });
    expect(hierarchy.map((node) => node.id)).toEqual(["a", "b"]);
    expect(hierarchy.every((node) => node.children.length === 0)).toBe(true);
  });

  test("el id del grupo no colisiona con el id de una ficha", () => {
    const items = [item("plan", { facets: { plan: "D" } })];
    const hierarchy = buildHierarchy(items, [], {
      groupBy: "plan",
      facets: [planFacet],
    });
    expect(hierarchy[0]?.id).toBe("group:plan:D");
    expect(hierarchy[0]?.children[0]?.id).toBe("plan");
  });
});

describe("layoutTree", () => {
  const items = [item("a"), item("b"), item("c")];
  const relations: RelationSpec[] = [{ from: "a", to: "b" }];
  const forest = buildHierarchy(items, relations, { facets: [] });

  test("todos los nodos tienen coordenadas finitas", () => {
    const layout = layoutTree(forest);
    expect(layout.nodes).toHaveLength(3);
    for (const node of layout.nodes) {
      expect(Number.isFinite(node.x)).toBe(true);
      expect(Number.isFinite(node.y)).toBe(true);
    }
    expect(layout.width).toBeGreaterThan(0);
    expect(layout.height).toBeGreaterThan(0);
  });

  test("es determinístico", () => {
    expect(layoutTree(forest)).toEqual(layoutTree(forest));
  });

  test("los hijos quedan a la derecha del padre", () => {
    const layout = layoutTree(forest);
    const parent = layout.nodes.find((node) => node.id === "a");
    const child = layout.nodes.find((node) => node.id === "b");
    expect(parent).toBeDefined();
    expect(child).toBeDefined();
    expect(child?.x ?? 0).toBeGreaterThan(parent?.x ?? 0);
    expect(child?.depth ?? 0).toBe(1);
  });

  test("las aristas unen padre e hijo", () => {
    const layout = layoutTree(forest);
    expect(layout.edges).toEqual([{ from: "a", to: "b" }]);
  });
});

describe("buildGraph", () => {
  const items = [item("a"), item("b"), item("c")];

  test("es determinístico", () => {
    const relations: RelationSpec[] = [{ from: "a", to: "b" }];
    expect(buildGraph(items, relations)).toEqual(buildGraph(items, relations));
  });

  test("descarta aristas con extremos invisibles", () => {
    const relations: RelationSpec[] = [
      { from: "a", to: "b" },
      { from: "a", to: "fantasma" },
    ];
    const layout = buildGraph(items, relations);
    expect(layout.edges).toEqual([{ from: "a", to: "b" }]);
  });

  test("incluye los nodos aislados", () => {
    const relations: RelationSpec[] = [{ from: "a", to: "b" }];
    const layout = buildGraph(items, relations);
    expect(layout.nodes.map((node) => node.id).sort()).toEqual(["a", "b", "c"]);
    for (const node of layout.nodes) {
      expect(Number.isFinite(node.x)).toBe(true);
      expect(Number.isFinite(node.y)).toBe(true);
    }
  });

  test("conserva el label de la arista", () => {
    const relations: RelationSpec[] = [
      { from: "a", to: "b", label: "similar" },
    ];
    const layout = buildGraph(items, relations);
    expect(layout.edges[0]?.label).toBe("similar");
  });
});
