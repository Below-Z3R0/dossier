import { describe, expect, test } from "bun:test";
import demo from "../../../../examples/dossier-demo.json";
import { documentSchema } from "../schemas";

function minimalDocument() {
  return {
    schema: "dossier.v1",
    meta: { title: "Tres opciones", lang: "es", generated_at: "2026-11-30" },
    items: [
      { id: "a", title: "Opción A" },
      { id: "b", title: "Opción B" },
    ],
  };
}

describe("documentSchema", () => {
  test("acepta el documento demo completo", () => {
    const result = documentSchema.safeParse(demo);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.items).toHaveLength(8);
      expect(result.data.facets).toHaveLength(3);
    }
  });

  test("acepta el ejemplo mínimo", () => {
    expect(documentSchema.safeParse(minimalDocument()).success).toBe(true);
  });

  test("rechaza schema desconocido", () => {
    const doc = { ...minimalDocument(), schema: "dossier.v2" };
    const result = documentSchema.safeParse(doc);
    expect(result.success).toBe(false);
  });

  test("rechaza id de ficha duplicado", () => {
    const doc = minimalDocument();
    doc.items[1] = { id: "a", title: "Opción repetida" };
    const result = documentSchema.safeParse(doc);
    expect(result.success).toBe(false);
  });

  test("rechaza faceta no declarada en un item", () => {
    const doc = minimalDocument();
    Object.assign(doc.items[0], { facets: { plan: "D" } });
    const result = documentSchema.safeParse(doc);
    expect(result.success).toBe(false);
  });

  test("rechaza link que no es http ni https", () => {
    const doc = minimalDocument();
    Object.assign(doc.items[0], {
      links: [{ href: "javascript:alert(1)", label: "Malo" }],
    });
    const result = documentSchema.safeParse(doc);
    expect(result.success).toBe(false);
  });

  test("rechaza tono inválido", () => {
    const doc = minimalDocument();
    Object.assign(doc.items[0], {
      badges: [{ text: "alto", tone: "purple" }],
    });
    const result = documentSchema.safeParse(doc);
    expect(result.success).toBe(false);
  });

  test("rechaza default de faceta inexistente", () => {
    const doc = minimalDocument();
    Object.assign(doc, {
      facets: [
        {
          id: "plan",
          label: "Plan",
          kind: "segmented",
          default: "X",
          options: [{ value: "D", label: "Desarrollo" }],
        },
      ],
    });
    const result = documentSchema.safeParse(doc);
    expect(result.success).toBe(false);
  });

  test("rechaza valor de item fuera de las opciones de la faceta", () => {
    const doc = minimalDocument();
    Object.assign(doc, {
      facets: [
        {
          id: "plan",
          label: "Plan",
          kind: "segmented",
          default: "all",
          options: [{ value: "D", label: "Desarrollo" }],
        },
      ],
    });
    Object.assign(doc.items[0], { facets: { plan: "Z" } });
    const result = documentSchema.safeParse(doc);
    expect(result.success).toBe(false);
  });
});
