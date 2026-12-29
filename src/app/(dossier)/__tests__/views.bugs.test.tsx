import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { BoardView } from "../components/views/BoardView";
import { boardColumns, buildHierarchy } from "../services/view-models";
import type { DocumentItem, Facet } from "../types";

const sentinelFacet: Facet = {
  id: "plan",
  label: "Plan",
  kind: "segmented",
  options: [{ value: "__sin-valor", label: "Sin Plan declarada" }],
  default: "all",
};

const sentinelItems: DocumentItem[] = [
  { id: "a", title: "A", facets: { plan: "__sin-valor" } },
  { id: "b", title: "B" },
];

describe("T-1 · el centinela no colisiona con un valor de opción", () => {
  test("una opción con el valor del centinela da dos claves distintas", () => {
    const columns = boardColumns(sentinelItems, sentinelFacet);
    expect(columns).toHaveLength(2);
    expect(new Set(columns.map((column) => column.key)).size).toBe(2);
    expect(columns.map((column) => column.key)).toEqual([
      "value:__sin-valor",
      "__sin-valor",
    ]);
  });

  test("la opción declarada conserva su etiqueta y la ficha sin valor va aparte", () => {
    const columns = boardColumns(sentinelItems, sentinelFacet);
    expect(columns[0]?.label).toBe("Sin Plan declarada");
    expect(columns[0]?.items.map((item) => item.id)).toEqual(["a"]);
    expect(columns[1]?.label).toBe("Sin Plan");
    expect(columns[1]?.items.map((item) => item.id)).toEqual(["b"]);
  });

  test("la jerarquía agrupa la opción declarada y suelta la ficha sin valor", () => {
    const hierarchy = buildHierarchy(sentinelItems, [], {
      groupBy: "plan",
      facets: [sentinelFacet],
    });
    expect(hierarchy.map((node) => node.id)).toEqual([
      "group:plan:__sin-valor",
      "b",
    ]);
    expect(hierarchy[0]?.children.map((node) => node.id)).toEqual(["a"]);
    expect(hierarchy[1]?.children).toEqual([]);
  });

  test("el tablero renderiza las dos columnas sin error en consola", () => {
    const errors: unknown[][] = [];
    const original = console.error;
    console.error = (...args: unknown[]) => {
      errors.push(args);
    };
    let html = "";
    try {
      html = renderToStaticMarkup(
        <BoardView
          items={sentinelItems}
          facets={[sentinelFacet]}
          groupBy="plan"
        />,
      );
    } finally {
      console.error = original;
    }
    expect(errors).toEqual([]);
    expect(html).toContain('aria-label="Sin Plan declarada"');
    expect(html).toContain('aria-label="Sin Plan"');
    expect(html.match(/<section/g)).toHaveLength(2);
  });
});
