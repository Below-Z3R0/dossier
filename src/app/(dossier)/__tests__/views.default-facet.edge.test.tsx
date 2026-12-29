// T-3: el default de una faceta sólo se aplica si algún ítem lleva ese valor.

import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { DossierBrowser } from "../components/DossierBrowser";
import { documentSchema } from "../schemas";
import { initialFacetSelection } from "../services/document-filters";
import type { DocumentItem, Facet } from "../types";

const segmented: Facet = {
  id: "plan",
  label: "Plan",
  kind: "segmented",
  options: [
    { value: "D", label: "Desarrollo" },
    { value: "T", label: "Soporte" },
    { value: "Z", label: "Zeta" },
  ],
  default: "all",
};

const derived: Facet = {
  id: "fit",
  label: "Fit",
  kind: "select",
  options: [],
  default: "all",
};

const items: DocumentItem[] = [
  { id: "a", title: "Ficha A", facets: { plan: "D" } },
  { id: "b", title: "Ficha B", facets: { plan: "T" } },
];

describe("T-3 · initialFacetSelection", () => {
  test("un default que un ítem lleva queda como selección inicial", () => {
    const facet: Facet = { ...segmented, default: "T" };
    expect(initialFacetSelection([facet], items)).toEqual({ plan: "T" });
  });

  test("un default que ningún ítem lleva arranca en todos", () => {
    const facet: Facet = { ...segmented, default: "Z" };
    expect(initialFacetSelection([facet], items)).toEqual({ plan: "all" });
  });

  test("un default en all queda en all", () => {
    expect(initialFacetSelection([segmented], items)).toEqual({ plan: "all" });
  });

  test("una faceta sin fichas deja todo en all", () => {
    const facet: Facet = { ...segmented, default: "D" };
    expect(initialFacetSelection([facet], [])).toEqual({ plan: "all" });
  });

  test("con opciones derivadas el default presente se aplica", () => {
    const facet: Facet = { ...derived, default: "alto" };
    const derivedItems: DocumentItem[] = [
      { id: "a", title: "Ficha A", facets: { fit: "alto" } },
      { id: "b", title: "Ficha B", facets: { fit: "bajo" } },
    ];
    expect(initialFacetSelection([facet], derivedItems)).toEqual({
      fit: "alto",
    });
  });

  test("con opciones derivadas el default ausente arranca en todos", () => {
    const facet: Facet = { ...derived, default: "alto" };
    const derivedItems: DocumentItem[] = [
      { id: "a", title: "Ficha A", facets: { fit: "bajo" } },
      { id: "b", title: "Ficha B", facets: { fit: "medio" } },
    ];
    expect(initialFacetSelection([facet], derivedItems)).toEqual({
      fit: "all",
    });
  });

  test("una faceta con id heredado no toma el valor del prototipo", () => {
    const facet: Facet = {
      id: "toString",
      label: "Hereda",
      kind: "select",
      options: [],
      default: "X",
    };
    const own: DocumentItem[] = [
      { id: "a", title: "Ficha A", facets: { toString: "X" } },
    ];
    expect(initialFacetSelection([facet], own)).toEqual({ toString: "X" });
    expect(initialFacetSelection([facet], items)).toEqual({ toString: "all" });
  });

  test("la selección inicial no hereda del prototipo de Object", () => {
    const facet: Facet = { ...segmented, id: "constructor", default: "D" };
    const selection = initialFacetSelection([facet], items);
    expect(Object.hasOwn(selection, "constructor")).toBe(true);
    expect(Object.hasOwn(selection, "toString")).toBe(false);
  });
});

describe("T-3 · el navegador abre el documento con todas sus fichas", () => {
  test("el schema sigue aceptando el documento con un default sin ítems", () => {
    const document = {
      schema: "dossier.v2",
      meta: { title: "Documento", lang: "es", generated_at: "2026-12-29" },
      facets: [{ ...segmented, default: "Z" }],
      items,
      views: [{ id: "fichas", mode: "cards", default: true }],
    };
    expect(documentSchema.safeParse(document).success).toBe(true);
  });

  test("con un default que ningún ítem lleva se ven todas las fichas", () => {
    const html = renderToStaticMarkup(
      <DossierBrowser
        facets={[{ ...segmented, default: "Z" }]}
        items={items}
      />,
    );
    expect(html).toContain("2 de 2 fichas");
    expect(html).not.toContain("Ninguna ficha coincide con los filtros.");
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain("Todos");
  });

  test("con opciones derivadas el desplegable arranca en todos", () => {
    const derivedItems: DocumentItem[] = [
      { id: "a", title: "Ficha A", facets: { fit: "bajo" } },
      { id: "b", title: "Ficha B", facets: { fit: "medio" } },
    ];
    const html = renderToStaticMarkup(
      <DossierBrowser
        facets={[{ ...derived, default: "alto" }]}
        items={derivedItems}
      />,
    );
    expect(html).toContain("2 de 2 fichas");
    expect(html).not.toContain("Ninguna ficha coincide con los filtros.");
    expect(html).not.toContain('<option value="alto"');
  });
});
