// Bordes de las vistas jerárquicas: groupBy contra relaciones, in-degree y nodos filtrados.

import { describe, expect, test } from "bun:test";
import { documentSchema } from "../schemas";
import { buildHierarchy, layoutTree } from "../services/view-models";
import type { DocumentItem, Facet, RelationSpec } from "../types";

const meta = {
  title: "Documento",
  lang: "es",
  generated_at: "2026-12-29",
};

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
  { id: "b", title: "B", facets: { plan: "D" } },
  { id: "c", title: "C", facets: { plan: "T" } },
  { id: "d", title: "D" },
];

function documentWith(
  views: { id: string; mode: string; config?: unknown }[],
  relations: { from: string; to: string }[],
) {
  return {
    schema: "dossier.v2",
    meta,
    facets: [facet],
    items,
    views,
    relations,
  };
}

describe("views-hierarchy · in-degree según la vista declarada", () => {
  test("outline con groupBy admite in-degree dos", () => {
    const result = documentSchema.safeParse(
      documentWith(
        [{ id: "o", mode: "outline", config: { groupBy: "plan" } }],
        [
          { from: "a", to: "b" },
          { from: "c", to: "b" },
        ],
      ),
    );
    expect(result.success).toBe(true);
  });

  test("outline sin groupBy rechaza in-degree dos", () => {
    const result = documentSchema.safeParse(
      documentWith(
        [{ id: "o", mode: "outline" }],
        [
          { from: "a", to: "b" },
          { from: "c", to: "b" },
        ],
      ),
    );
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(
      result.error.issues.some(
        (issue) => issue.path.join(".") === "relations.1.to",
      ),
    ).toBe(true);
  });

  test("mindmap sin groupBy rechaza in-degree dos", () => {
    const result = documentSchema.safeParse(
      documentWith(
        [{ id: "m", mode: "mindmap" }],
        [
          { from: "a", to: "b" },
          { from: "c", to: "b" },
        ],
      ),
    );
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(
      result.error.issues.some(
        (issue) => issue.path.join(".") === "relations.1.to",
      ),
    ).toBe(true);
  });

  test("mindmap con groupBy admite in-degree dos", () => {
    const result = documentSchema.safeParse(
      documentWith(
        [{ id: "m", mode: "mindmap", config: { groupBy: "plan" } }],
        [
          { from: "a", to: "b" },
          { from: "c", to: "b" },
        ],
      ),
    );
    expect(result.success).toBe(true);
  });

  test("una sola vista jerárquica sin groupBy alcanza para rechazar todo el documento", () => {
    const result = documentSchema.safeParse(
      documentWith(
        [
          { id: "o", mode: "outline", config: { groupBy: "plan" } },
          { id: "m", mode: "mindmap" },
        ],
        [
          { from: "a", to: "b" },
          { from: "c", to: "b" },
        ],
      ),
    );
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(
      result.error.issues.some(
        (issue) => issue.path.join(".") === "relations.1.to",
      ),
    ).toBe(true);
  });

  test("una vista graph con in-degree dos se acepta", () => {
    const result = documentSchema.safeParse(
      documentWith(
        [{ id: "g", mode: "graph" }],
        [
          { from: "a", to: "b" },
          { from: "c", to: "b" },
        ],
      ),
    );
    expect(result.success).toBe(true);
  });

  test("una cadena con in-degree uno se acepta sin groupBy", () => {
    const result = documentSchema.safeParse(
      documentWith(
        [{ id: "o", mode: "outline" }],
        [
          { from: "a", to: "b" },
          { from: "b", to: "c" },
        ],
      ),
    );
    expect(result.success).toBe(true);
  });
});

describe("views-hierarchy · buildHierarchy con groupBy y con relaciones", () => {
  test("con groupBy las relaciones se ignoran y manda la faceta", () => {
    const relations: RelationSpec[] = [{ from: "a", to: "b" }];
    const hierarchy = buildHierarchy(items, relations, {
      groupBy: "plan",
      facets: [facet],
    });
    expect(hierarchy.map((node) => node.id)).toEqual([
      "group:plan:D",
      "group:plan:T",
      "d",
    ]);
    const group = hierarchy[0];
    expect(group?.children.map((child) => child.id)).toEqual(["a", "b"]);
    expect(hierarchy[1]?.children.map((child) => child.id)).toEqual(["c"]);
    expect(hierarchy[2]?.children).toEqual([]);
    expect(hierarchy[2]?.item?.id).toBe("d");
  });

  test("sin groupBy manda la relación y la cadena queda anidada", () => {
    const relations: RelationSpec[] = [
      { from: "a", to: "b" },
      { from: "b", to: "c" },
    ];
    const hierarchy = buildHierarchy(items, relations, { facets: [facet] });
    expect(hierarchy.map((node) => node.id)).toEqual(["a", "d"]);
    expect(hierarchy[0]?.children.map((child) => child.id)).toEqual(["b"]);
    expect(
      hierarchy[0]?.children[0]?.children.map((child) => child.id),
    ).toEqual(["c"]);
  });

  test("un groupBy que no existe cae al árbol por relaciones", () => {
    const relations: RelationSpec[] = [{ from: "a", to: "b" }];
    const hierarchy = buildHierarchy(items, relations, {
      groupBy: "fantasma",
      facets: [facet],
    });
    expect(hierarchy.map((node) => node.id)).toEqual(["a", "c", "d"]);
    expect(hierarchy[0]?.children.map((child) => child.id)).toEqual(["b"]);
  });

  test("con groupBy y items filtrados no aparecen grupos vacíos", () => {
    const visible = items.filter((item) => item.id === "c");
    const hierarchy = buildHierarchy(visible, [], {
      groupBy: "plan",
      facets: [facet],
    });
    expect(hierarchy.map((node) => node.id)).toEqual(["group:plan:T"]);
    expect(hierarchy[0]?.children.map((child) => child.id)).toEqual(["c"]);
    expect(hierarchy[0]?.subtitle).toBe("1 ficha");
  });

  test("con groupBy una opción sin fichas no crea grupo", () => {
    const visible = items.filter((item) => item.id === "c");
    const hierarchy = buildHierarchy(visible, [], {
      groupBy: "plan",
      facets: [facet],
    });
    expect(hierarchy.some((node) => node.id === "group:plan:D")).toBe(false);
    expect(hierarchy.some((node) => node.subtitle === "0 fichas")).toBe(false);
  });

  test("con groupBy y sin ninguna ficha visible no queda ningún grupo", () => {
    const hierarchy = buildHierarchy([], [], {
      groupBy: "plan",
      facets: [facet],
    });
    expect(hierarchy).toEqual([]);
  });

  test("con groupBy las fichas sin valor siguen como raíces sueltas", () => {
    const visible = items.filter((item) => item.id === "d");
    const hierarchy = buildHierarchy(visible, [], {
      groupBy: "plan",
      facets: [facet],
    });
    expect(hierarchy.map((node) => node.id)).toEqual(["d"]);
    expect(hierarchy[0]?.children).toEqual([]);
    expect(hierarchy[0]?.item?.id).toBe("d");
  });

  test("sin groupBy y con relaciones a items filtrados se descartan las aristas", () => {
    const visible = items.filter((item) => item.id !== "b");
    const relations: RelationSpec[] = [{ from: "a", to: "b" }];
    const hierarchy = buildHierarchy(visible, relations, { facets: [facet] });
    expect(hierarchy.map((node) => node.id)).toEqual(["a", "c", "d"]);
    expect(hierarchy[0]?.children).toEqual([]);
  });

  test("el layout de un árbol con groupBy no deja aristas fantasma", () => {
    const hierarchy = buildHierarchy(items, [], {
      groupBy: "plan",
      facets: [facet],
    });
    const layout = layoutTree(hierarchy);
    expect(layout.edges).toEqual([
      { from: "group:plan:D", to: "a" },
      { from: "group:plan:D", to: "b" },
      { from: "group:plan:T", to: "c" },
    ]);
    expect(layout.nodes.map((node) => node.id)).toEqual([
      "group:plan:D",
      "a",
      "b",
      "group:plan:T",
      "c",
      "d",
    ]);
  });
});
