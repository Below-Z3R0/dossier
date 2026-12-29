// Filtros aplicados antes de cada vista: sin nodos fantasma, columnas vacías y estado vacío.

import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { DossierBrowser } from "../components/DossierBrowser";
import { filterItems } from "../services/document-filters";
import {
  boardColumns,
  buildGraph,
  buildHierarchy,
  layoutTree,
  tableCell,
} from "../services/view-models";
import type { DocumentItem, Facet, RelationSpec } from "../types";

const facets: Facet[] = [
  {
    id: "plan",
    label: "Plan",
    kind: "segmented",
    options: [
      { value: "D", label: "Desarrollo" },
      { value: "T", label: "Soporte" },
    ],
    default: "all",
  },
];

const items: DocumentItem[] = [
  { id: "a", title: "A", facets: { plan: "D" } },
  { id: "b", title: "B", facets: { plan: "D" } },
  { id: "c", title: "C", facets: { plan: "T" } },
  { id: "d", title: "D" },
];

const relations: RelationSpec[] = [
  { from: "a", to: "b" },
  { from: "b", to: "c" },
];

describe("filters-views · el filtro se aplica antes de cada vista", () => {
  test("el tablero deja la columna declarada vacía y no inventa la de faltantes", () => {
    const visible = filterItems(items, { plan: "T" }, "");
    expect(visible.map((item) => item.id)).toEqual(["c"]);
    const columns = boardColumns(visible, facets[0]);
    expect(columns.map((column) => column.key)).toEqual(["value:D", "value:T"]);
    expect(columns[0]?.items).toEqual([]);
    expect(columns[1]?.items.map((item) => item.id)).toEqual(["c"]);
  });

  test("el tablero con sólo fichas sin valor deja la columna de faltantes", () => {
    const visible = filterItems(items, { plan: "all" }, "");
    const columns = boardColumns(
      visible.filter((item) => item.id === "d"),
      facets[0],
    );
    expect(columns.map((column) => column.key)).toEqual([
      "value:D",
      "value:T",
      "__sin-valor",
    ]);
    expect(columns[2]?.items.map((item) => item.id)).toEqual(["d"]);
  });

  test("el filtro por valor saca del tablero las fichas sin valor", () => {
    const visible = filterItems(items, { plan: "D" }, "");
    expect(visible.map((item) => item.id)).toEqual(["a", "b"]);
    const columns = boardColumns(visible, facets[0]);
    expect(columns.map((column) => column.key)).toEqual(["value:D", "value:T"]);
    expect(columns.some((column) => column.key === "__sin-valor")).toBe(false);
  });

  test("la tabla deja la celda vacía cuando la faceta ya no está", () => {
    const visible = filterItems(items, { plan: "T" }, "");
    const first = visible[0];
    if (!first) throw new Error("se esperaba al menos una ficha visible");
    expect(tableCell(first, "facet:plan", facets)).toEqual({
      kind: "text",
      text: "Soporte",
    });
    expect(tableCell({ id: "x", title: "X" }, "facet:plan", facets)).toEqual({
      kind: "empty",
    });
  });

  test("el esquema descarta la arista cuyo extremo queda fuera del filtro", () => {
    const visible = filterItems(items, { plan: "D" }, "");
    const hierarchy = buildHierarchy(visible, relations, { facets });
    expect(hierarchy.map((node) => node.id)).toEqual(["a"]);
    expect(hierarchy[0]?.children.map((child) => child.id)).toEqual(["b"]);
  });

  test("el mapa mental no deja nodos fantasma con el filtro puesto", () => {
    const visible = filterItems(items, { plan: "D" }, "");
    const layout = layoutTree(buildHierarchy(visible, relations, { facets }));
    expect(layout.nodes.map((node) => node.id)).toEqual(["a", "b"]);
    expect(layout.edges).toEqual([{ from: "a", to: "b" }]);
    expect(layout.nodes.every((node) => node.label !== "C")).toBe(true);
  });

  test("el grafo descarta las aristas con un extremo invisible", () => {
    const visible = filterItems(items, { plan: "D" }, "");
    const graph = buildGraph(visible, relations);
    expect(graph.nodes.map((node) => node.id)).toEqual(["a", "b"]);
    expect(graph.edges).toEqual([{ from: "a", to: "b" }]);
  });

  test("el grafo con el filtro en all conserva las aristas completas", () => {
    const visible = filterItems(items, { plan: "all" }, "");
    const graph = buildGraph(visible, relations);
    expect(graph.edges).toEqual([
      { from: "a", to: "b" },
      { from: "b", to: "c" },
    ]);
  });

  test("una búsqueda sin coincidencias deja la lista vacía", () => {
    const visible = filterItems(items, { plan: "all" }, "inexistente");
    expect(visible).toEqual([]);
  });
});

describe("filters-views · estado vacío en SSR", () => {
  test("sin fichas el navegador muestra el mensaje de documento vacío", () => {
    const html = renderToStaticMarkup(
      <DossierBrowser facets={facets} items={[]} />,
    );
    expect(html).toContain("Este documento no tiene fichas.");
    expect(html).not.toContain("Ninguna ficha coincide con los filtros.");
  });

  test("con filtros que no dejan fichas el navegador muestra el mensaje de filtros", () => {
    const conflicting: DocumentItem[] = [
      { id: "a", title: "A", facets: { plan: "D", etapa: "P" } },
      { id: "b", title: "B", facets: { plan: "D", etapa: "P" } },
      { id: "c", title: "C", facets: { plan: "T", etapa: "T" } },
      { id: "d", title: "D", facets: { plan: "T", etapa: "T" } },
    ];
    const html = renderToStaticMarkup(
      <DossierBrowser
        facets={[
          {
            id: "plan",
            label: "Plan",
            kind: "segmented",
            options: [
              { value: "D", label: "Desarrollo" },
              { value: "T", label: "Soporte" },
            ],
            default: "D",
          },
          {
            id: "etapa",
            label: "Etapa",
            kind: "segmented",
            options: [
              { value: "P", label: "Pronto" },
              { value: "T", label: "Tarde" },
            ],
            default: "T",
          },
        ]}
        items={conflicting}
      />,
    );
    expect(html).toContain("Ninguna ficha coincide con los filtros.");
    expect(html).toContain("0 de 4 fichas");
  });

  test("el navegador SSR muestra la ficha que pasa el filtro por defecto", () => {
    const html = renderToStaticMarkup(
      <DossierBrowser
        facets={[
          {
            id: "plan",
            label: "Plan",
            kind: "segmented",
            options: [
              { value: "D", label: "Desarrollo" },
              { value: "T", label: "Soporte" },
            ],
            default: "T",
          },
        ]}
        items={items}
      />,
    );
    expect(html).toContain("1 de 4 fichas");
    expect(html).toContain('data-slot="card"');
    expect(html).toContain("C");
    expect(html).not.toContain(">A<");
  });
});
