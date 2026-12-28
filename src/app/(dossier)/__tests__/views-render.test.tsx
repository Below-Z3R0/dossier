import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { BoardView } from "../components/views/BoardView";
import { CardsView } from "../components/views/CardsView";
import { GraphView } from "../components/views/GraphView";
import { MindMapView } from "../components/views/MindMapView";
import { OutlineView } from "../components/views/OutlineView";
import { TableView } from "../components/views/TableView";
import type { DocumentItem, Extension, Facet, RelationSpec } from "../types";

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

const extension: Extension = {
  id: "demo-mapa",
  title: "Mapa de ejemplo",
  src: "demo-mapa",
  kind: "embed",
};

const extensionById = { "demo-mapa": extension };

const items: DocumentItem[] = [
  {
    id: "E-01",
    title: "Desarrollador Web",
    subtitle: "Estudio Alerce",
    badges: [{ text: "alto", tone: "good" }],
    chips: ["D — Desarrollo"],
    facets: { plan: "D" },
    summary: "Equipo de producto.",
    fields: [{ label: "Publicado", value: "2026-11-27" }],
    links: [{ href: "https://example.com/e-01", label: "Ver ficha" }],
    extension: "demo-mapa",
  },
  {
    id: "E-02",
    title: "Ingeniero de Plataforma",
    subtitle: "Nube Andina",
    facets: { plan: "T" },
    summary: "Mantenimiento de infraestructura.",
  },
];

const relations: RelationSpec[] = [
  { from: "E-02", to: "E-01", label: "similar" },
];

const hostile: DocumentItem[] = [
  {
    id: "X-01",
    title: "<script>alert(1)</script>",
    subtitle: "<img src=x onerror=alert(2)>",
    summary: "<iframe src=evil></iframe>",
    facets: { plan: "D" },
    extension: "demo-mapa",
  },
];

describe("views-render · las seis vistas se renderizan en SSR", () => {
  test("CardsView escapa el HTML del título y del resumen", () => {
    const html = renderToStaticMarkup(
      <CardsView items={hostile} extensionById={extensionById} />,
    );
    expect(html).not.toContain("<script");
    expect(html).not.toContain("<iframe");
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("&lt;img");
  });

  test("CardsView muestra el enlace del anexo de la ficha", () => {
    const html = renderToStaticMarkup(
      <CardsView items={items} extensionById={extensionById} />,
    );
    expect(html).toContain("Anexo: Mapa de ejemplo");
    expect(html).toContain('href="/e/demo-mapa.html"');
  });

  test("BoardView agrupa por la faceta y escapa el texto", () => {
    const html = renderToStaticMarkup(
      <BoardView
        items={[...items, ...hostile]}
        facets={facets}
        groupBy="plan"
        extensionById={extensionById}
      />,
    );
    expect(html).toContain('aria-label="Desarrollo"');
    expect(html).toContain('aria-label="Soporte"');
    expect(html).not.toContain("<script");
    expect(html).toContain("&lt;script&gt;");
  });

  test("BoardView avisa cuando la faceta de agrupación no existe", () => {
    const html = renderToStaticMarkup(
      <BoardView
        items={items}
        facets={facets}
        groupBy="fantasma"
        extensionById={extensionById}
      />,
    );
    expect(html).toContain("no declara una faceta válida");
  });

  test("TableView emite tabla con caption, cabeceras y anexo", () => {
    const html = renderToStaticMarkup(
      <TableView
        items={items}
        columns={["id", "title", "facet:plan", "field:Publicado"]}
        facets={facets}
        title="Tabla"
        extensionById={extensionById}
      />,
    );
    expect(html).toContain("<table");
    expect(html).toContain("<caption");
    expect(html).toContain("Tabla</caption>");
    expect(html).toContain('<th scope="col"');
    expect(html).toContain("Anexo: Mapa de ejemplo");
  });

  test("TableView escapa el HTML dentro de la celda", () => {
    const html = renderToStaticMarkup(
      <TableView
        items={hostile}
        columns={["id", "title"]}
        facets={facets}
        title="Tabla"
        extensionById={extensionById}
      />,
    );
    expect(html).not.toContain("<script");
    expect(html).toContain("&lt;script&gt;");
  });

  test("OutlineView lista la jerarquía y escapa el texto", () => {
    const html = renderToStaticMarkup(
      <OutlineView
        items={hostile}
        relations={relations}
        facets={facets}
        extensionById={extensionById}
      />,
    );
    expect(html).toContain('aria-label="Esquema"');
    expect(html).not.toContain("<script");
    expect(html).toContain("&lt;script&gt;");
  });

  test("MindMapView dibuja el SVG decorativo y la lista equivalente", () => {
    const html = renderToStaticMarkup(
      <MindMapView
        items={items}
        relations={relations}
        facets={facets}
        extensionById={extensionById}
      />,
    );
    expect(html).toContain("<svg");
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('focusable="false"');
    expect(html).toContain("<details");
    expect(html).toContain("Lista equivalente");
  });

  test("MindMapView no falla con items vacíos ni sin relaciones", () => {
    expect(() =>
      renderToStaticMarkup(
        <MindMapView items={[]} relations={[]} facets={[]} />,
      ),
    ).not.toThrow();
    expect(() =>
      renderToStaticMarkup(
        <MindMapView items={items} relations={[]} facets={facets} />,
      ),
    ).not.toThrow();
  });

  test("GraphView dibuja el SVG decorativo y la lista equivalente", () => {
    const html = renderToStaticMarkup(
      <GraphView
        items={items}
        relations={relations}
        labelEdges
        extensionById={extensionById}
      />,
    );
    expect(html).toContain("<svg");
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('focusable="false"');
    expect(html).toContain("<details");
    expect(html).toContain("Lista equivalente");
    expect(html).toContain("similar");
  });

  test("GraphView no falla con items vacíos ni sin relaciones", () => {
    expect(() =>
      renderToStaticMarkup(<GraphView items={[]} relations={[]} />),
    ).not.toThrow();
    expect(() =>
      renderToStaticMarkup(<GraphView items={items} relations={[]} />),
    ).not.toThrow();
  });

  test("las seis vistas del demo v2 se renderizan sin lanzar", () => {
    expect(() =>
      renderToStaticMarkup(
        <CardsView items={items} extensionById={extensionById} />,
      ),
    ).not.toThrow();
    expect(() =>
      renderToStaticMarkup(
        <BoardView
          items={items}
          facets={facets}
          groupBy="plan"
          extensionById={extensionById}
        />,
      ),
    ).not.toThrow();
    expect(() =>
      renderToStaticMarkup(
        <TableView
          items={items}
          columns={["id", "title"]}
          facets={facets}
          title="Tabla"
          extensionById={extensionById}
        />,
      ),
    ).not.toThrow();
    expect(() =>
      renderToStaticMarkup(
        <OutlineView
          items={items}
          relations={relations}
          facets={facets}
          extensionById={extensionById}
        />,
      ),
    ).not.toThrow();
    expect(() =>
      renderToStaticMarkup(
        <MindMapView
          items={items}
          relations={relations}
          facets={facets}
          extensionById={extensionById}
        />,
      ),
    ).not.toThrow();
    expect(() =>
      renderToStaticMarkup(
        <GraphView
          items={items}
          relations={relations}
          extensionById={extensionById}
        />,
      ),
    ).not.toThrow();
  });
});
