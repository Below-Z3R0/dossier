// T-4: la jerarquía con groupBy no crea grupos sin fichas.

import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { MindMapView } from "../components/views/MindMapView";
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
  { id: "d", title: "D" },
];

describe("T-4 · la jerarquía con groupBy no deja grupos vacíos", () => {
  test("una opción sin fichas no crea grupo", () => {
    const visible = items.filter((item) => item.id === "c");
    const hierarchy = buildHierarchy(visible, [], {
      groupBy: "plan",
      facets: [facet],
    });
    expect(hierarchy.map((node) => node.id)).toEqual(["group:plan:T"]);
  });

  test("el esquema no renderiza el grupo vacío", () => {
    const visible = items.filter((item) => item.id === "c");
    const html = renderToStaticMarkup(
      <OutlineView
        items={visible}
        relations={[]}
        facets={[facet]}
        groupBy="plan"
      />,
    );
    expect(html).not.toContain("Desarrollo");
    expect(html).not.toContain("0 fichas");
    expect(html).toContain("Soporte");
    expect(html).toContain("1 ficha");
  });

  test("el mapa mental no dibuja la caja del grupo vacío", () => {
    const visible = items.filter((item) => item.id === "c");
    const html = renderToStaticMarkup(
      <MindMapView
        items={visible}
        relations={[]}
        facets={[facet]}
        groupBy="plan"
      />,
    );
    expect(html).not.toContain("Desarrollo");
    expect(html).not.toContain("0 fichas");
    expect(html).toContain("Soporte");
  });

  test("las fichas sin valor de faceta siguen como raíces sueltas", () => {
    const visible = items.filter((item) => item.id === "d");
    const html = renderToStaticMarkup(
      <OutlineView
        items={visible}
        relations={[]}
        facets={[facet]}
        groupBy="plan"
      />,
    );
    expect(html).toContain("D");
    expect(html).not.toContain("0 fichas");
    expect(html).not.toContain("Sin Plan");
  });
});
