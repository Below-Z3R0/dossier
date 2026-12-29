import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { BoardView } from "../components/views/BoardView";
import { documentSchema } from "../schemas";
import { facetOptions, filterItems } from "../services/document-filters";
import {
  boardColumns,
  buildHierarchy,
  tableCell,
} from "../services/view-models";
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

const protoFacet: Facet = {
  id: "toString",
  label: "Hereda",
  kind: "select",
  options: [],
  default: "all",
};

const protoItems: DocumentItem[] = [
  { id: "a", title: "A", facets: { otro: "D" } },
  { id: "b", title: "B", facets: { otro: "T" } },
];

describe("T-2 · la lectura de facetas no hereda del prototipo", () => {
  test("una faceta con id heredado manda todo a la columna sin valor", () => {
    const columns = boardColumns(protoItems, protoFacet);
    expect(columns).toHaveLength(1);
    expect(columns[0]?.kind).toBe("missing");
    expect(columns[0]?.items.map((item) => item.id)).toEqual(["a", "b"]);
    expect(columns[0]?.label).toBe("Sin Hereda");
  });

  test("una ficha con la faceta propia se agrupa por su valor", () => {
    const columns = boardColumns(
      [...protoItems, { id: "c", title: "C", facets: { toString: "X" } }],
      protoFacet,
    );
    expect(columns.map((column) => column.kind)).toEqual(["value", "missing"]);
    expect(columns[0]?.value).toBe("X");
    expect(columns[0]?.items.map((item) => item.id)).toEqual(["c"]);
    expect(columns[1]?.items.map((item) => item.id)).toEqual(["a", "b"]);
  });

  test("la celda de una faceta heredada queda vacía sin valor propio", () => {
    expect(
      tableCell(protoItems[0] as DocumentItem, "facet:toString", [protoFacet]),
    ).toEqual({ kind: "empty" });
  });

  test("la celda de una faceta heredada con valor propio devuelve el valor", () => {
    expect(
      tableCell(
        { id: "c", title: "C", facets: { toString: "X" } },
        "facet:toString",
        [protoFacet],
      ),
    ).toEqual({ kind: "text", text: "X" });
  });

  test("la jerarquía no usa la función heredada como etiqueta", () => {
    const hierarchy = buildHierarchy(protoItems, [], {
      groupBy: "toString",
      facets: [protoFacet],
    });
    expect(hierarchy.map((node) => node.id)).toEqual(["a", "b"]);
    for (const node of hierarchy) {
      expect(typeof node.label).toBe("string");
      expect(node.id).not.toContain("function");
    }
  });

  test("el filtro con all incluye todo y con un valor excluye las faltantes", () => {
    expect(
      filterItems(protoItems, { toString: "all" }, "").map((item) => item.id),
    ).toEqual(["a", "b"]);
    expect(
      filterItems(protoItems, { toString: "D" }, "").map((item) => item.id),
    ).toEqual([]);
    expect(
      filterItems(
        [{ id: "c", title: "C", facets: { toString: "D" } }],
        { toString: "D" },
        "",
      ).map((item) => item.id),
    ).toEqual(["c"]);
  });

  test("las opciones derivadas no toman la función heredada por valor", () => {
    expect(facetOptions(protoFacet, protoItems)).toEqual([]);
    expect(
      facetOptions(protoFacet, [
        { id: "c", title: "C", facets: { toString: "X" } },
      ]),
    ).toEqual([{ value: "X", label: "X" }]);
  });

  test("el prototipo de Object queda intacto", () => {
    expect(typeof Object.prototype.toString).toBe("function");
    expect(Object.prototype.toString.call({})).toBe("[object Object]");
    expect(({} as { toString?: unknown }).toString).toBe(
      Object.prototype.toString,
    );
  });

  test("el schema sigue aceptando un id de faceta heredado", () => {
    const document = {
      schema: "dossier.v2",
      meta: { title: "Documento", lang: "es", generated_at: "2026-12-29" },
      facets: [
        {
          id: "toString",
          label: "Hereda",
          kind: "select",
          options: [],
          default: "all",
        },
      ],
      items: [
        { id: "a", title: "A", facets: { toString: "X" } },
        { id: "b", title: "B" },
      ],
    };
    expect(documentSchema.safeParse(document).success).toBe(true);
  });
});
