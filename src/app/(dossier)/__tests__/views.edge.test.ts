import { describe, expect, test } from "bun:test";
import { filterItems } from "../services/document-filters";
import {
  boardColumns,
  buildGraph,
  buildHierarchy,
  columnLabel,
  layoutTree,
  SIN_VALOR_KEY,
  tableCell,
} from "../services/view-models";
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
  { id: "b", title: "B", facets: { plan: "D" } },
  { id: "c", title: "C", facets: { plan: "T" } },
  { id: "d", title: "D" },
];

describe("views.edge · boardColumns al borde", () => {
  test("sin faceta no hay columnas", () => {
    expect(boardColumns(items, undefined)).toEqual([]);
  });

  test("con items vacíos salen las columnas declaradas vacías", () => {
    const columns = boardColumns([], facet);
    expect(columns.map((column) => column.key)).toEqual(["value:D", "value:T"]);
    expect(columns.every((column) => column.items.length === 0)).toBe(true);
  });

  test("una faceta sin opciones deriva los valores por orden de aparición", () => {
    const columns = boardColumns(items, { ...facet, options: [] });
    expect(columns.map((column) => column.key)).toEqual([
      "value:D",
      "value:T",
      SIN_VALOR_KEY,
    ]);
  });

  test("un valor repetido acumula en una sola columna", () => {
    const columns = boardColumns(items, facet);
    const dev = columns.find((column) => column.value === "D");
    expect(dev?.items.map((item) => item.id)).toEqual(["a", "b"]);
  });

  test("un valor fuera de las opciones va al final con su propio label", () => {
    const columns = boardColumns(
      [{ id: "x", title: "X", facets: { plan: "Z" } }],
      facet,
    );
    const last = columns[columns.length - 1];
    expect(last?.value).toBe("Z");
    expect(last?.label).toBe("Z");
  });

  test("la columna sin valor va al final con el label de la faceta", () => {
    const columns = boardColumns(items, facet);
    const last = columns[columns.length - 1];
    expect(last?.key).toBe(SIN_VALOR_KEY);
    expect(last?.label).toBe("Sin Plan");
    expect(last?.items.map((item) => item.id)).toEqual(["d"]);
  });

  test("no muta el array de items recibido", () => {
    const snapshot = JSON.stringify(items);
    boardColumns(items, facet);
    expect(JSON.stringify(items)).toBe(snapshot);
  });
});

describe("views.edge · tableCell al borde", () => {
  test("una lista de fields vacía queda vacía", () => {
    expect(
      tableCell({ id: "a", title: "A", fields: [] }, "field:Salario", [facet]),
    ).toEqual({ kind: "empty" });
  });

  test("dos fields con el mismo label gana el primero", () => {
    const cell = tableCell(
      {
        id: "a",
        title: "A",
        fields: [
          { label: "L", value: "primero" },
          { label: "L", value: "segundo" },
        ],
      },
      "field:L",
      [facet],
    );
    expect(cell).toEqual({ kind: "text", text: "primero" });
  });

  test("links, badges y chips vacíos quedan vacíos", () => {
    expect(
      tableCell({ id: "a", title: "A", links: [] }, "links", [facet]),
    ).toEqual({ kind: "empty" });
    expect(
      tableCell({ id: "a", title: "A", badges: [] }, "badges", [facet]),
    ).toEqual({ kind: "empty" });
    expect(
      tableCell({ id: "a", title: "A", chips: [] }, "chips", [facet]),
    ).toEqual({ kind: "empty" });
  });

  test("un field con arreglo se une con coma", () => {
    expect(
      tableCell(
        { id: "a", title: "A", fields: [{ label: "L", value: ["x", "y"] }] },
        "field:L",
        [facet],
      ),
    ).toEqual({ kind: "text", text: "x, y" });
  });

  test("un field con string vacío queda vacío", () => {
    expect(
      tableCell(
        { id: "a", title: "A", fields: [{ label: "L", value: "" }] },
        "field:L",
        [facet],
      ),
    ).toEqual({ kind: "empty" });
  });

  test("una faceta no declarada con valor devuelve el valor crudo", () => {
    expect(
      tableCell({ id: "a", title: "A", facets: { otro: "X" } }, "facet:otro", [
        facet,
      ]),
    ).toEqual({ kind: "text", text: "X" });
  });

  test("columnLabel devuelve el label de la faceta y el del campo", () => {
    expect(columnLabel("facet:plan", [facet])).toBe("Plan");
    expect(columnLabel("field:Publicado", [facet])).toBe("Publicado");
    expect(columnLabel("facet:fantasma", [facet])).toBe("fantasma");
  });
});

describe("views.edge · buildHierarchy al borde", () => {
  test("con groupBy y faceta sin opciones agrupa por valor presente", () => {
    const hierarchy = buildHierarchy(items, [], {
      groupBy: "plan",
      facets: [{ ...facet, options: [] }],
    });
    expect(hierarchy.map((node) => node.id)).toEqual([
      "group:plan:D",
      "group:plan:T",
      "d",
    ]);
    expect(hierarchy[0]?.children.map((node) => node.id)).toEqual(["a", "b"]);
  });

  test("con groupBy los items sin valor quedan como raíces hoja", () => {
    const hierarchy = buildHierarchy(items, [], {
      groupBy: "plan",
      facets: [facet],
    });
    const loose = hierarchy.find((node) => node.id === "d");
    expect(loose?.children).toEqual([]);
  });

  test("descarta la arista cuyo extremo no está en los items", () => {
    const hierarchy = buildHierarchy(
      [items[0] as DocumentItem],
      [{ from: "a", to: "b" }],
      { facets: [facet] },
    );
    expect(hierarchy).toHaveLength(1);
    expect(hierarchy[0]?.children).toEqual([]);
  });

  test("sin relaciones deja un bosque de raíces planas", () => {
    const hierarchy = buildHierarchy(items, [], { facets: [facet] });
    expect(hierarchy.map((node) => node.id)).toEqual(["a", "b", "c", "d"]);
  });

  test("un bosque con relaciones deja huérfanos como raíces", () => {
    const hierarchy = buildHierarchy(items, [{ from: "a", to: "b" }], {
      facets: [facet],
    });
    expect(hierarchy.map((node) => node.id)).toEqual(["a", "c", "d"]);
    expect(hierarchy[0]?.children.map((node) => node.id)).toEqual(["b"]);
  });

  test("una cadena profunda anida los descendientes", () => {
    const chain: DocumentItem[] = [
      { id: "n1", title: "1" },
      { id: "n2", title: "2" },
      { id: "n3", title: "3" },
      { id: "n4", title: "4" },
    ];
    const hierarchy = buildHierarchy(
      chain,
      [
        { from: "n1", to: "n2" },
        { from: "n2", to: "n3" },
        { from: "n3", to: "n4" },
      ],
      { facets: [facet] },
    );
    expect(hierarchy).toHaveLength(1);
    expect(hierarchy[0]?.children[0]?.children[0]?.children[0]?.id).toBe("n4");
  });
});

describe("views.edge · layoutTree al borde", () => {
  test("un solo nodo da un layout de una columna", () => {
    const layout = layoutTree([{ id: "solo", label: "S", children: [] }]);
    expect(layout.nodes).toHaveLength(1);
    expect(layout.edges).toEqual([]);
    expect(layout.nodes[0]?.x).toBe(0);
    expect(layout.nodes[0]?.y).toBe(0);
  });

  test("ids repetidos se desambiguan con sufijo", () => {
    const layout = layoutTree([
      { id: "x", label: "X", children: [] },
      { id: "x", label: "X2", children: [] },
    ]);
    expect(layout.nodes.map((node) => node.id)).toEqual(["x", "x#1"]);
    expect(new Set(layout.nodes.map((node) => node.id)).size).toBe(2);
  });

  test("con 30 nodos no hay coordenadas no finitas ni ids repetidos", () => {
    const forest = Array.from({ length: 30 }, (_, index) => ({
      id: `n${index}`,
      label: `N${index}`,
      children: [],
    }));
    const layout = layoutTree(forest);
    expect(layout.nodes).toHaveLength(30);
    expect(
      layout.nodes.every(
        (node) => Number.isFinite(node.x) && Number.isFinite(node.y),
      ),
    ).toBe(true);
    expect(new Set(layout.nodes.map((node) => node.id)).size).toBe(30);
  });

  test("el layout es determinista con 30 nodos", () => {
    const forest = Array.from({ length: 30 }, (_, index) => ({
      id: `n${index}`,
      label: `N${index}`,
      children: [],
    }));
    expect(layoutTree(forest)).toEqual(layoutTree(forest));
  });

  test("el ancho crece con la profundidad y el alto con las hojas", () => {
    const layout = layoutTree([
      {
        id: "a",
        label: "A",
        children: [{ id: "b", label: "B", children: [] }],
      },
    ]);
    expect(layout.width).toBeGreaterThan(200);
    expect(layout.nodes[1]?.x).toBeGreaterThan(layout.nodes[0]?.x ?? 0);
  });
});

describe("views.edge · buildGraph al borde", () => {
  test("descarta las aristas con extremos invisibles", () => {
    const layout = buildGraph(
      [items[0] as DocumentItem],
      [{ from: "a", to: "b" }],
    );
    expect(layout.edges).toEqual([]);
    expect(layout.nodes).toHaveLength(1);
  });

  test("una cadena de dos nodos los coloca en columnas contiguas", () => {
    const layout = buildGraph(
      [
        { id: "a", title: "A" },
        { id: "b", title: "B" },
      ],
      [{ from: "a", to: "b" }],
    );
    expect(layout.nodes.map((node) => node.depth)).toEqual([0, 1]);
    expect(layout.nodes[1]?.x).toBeGreaterThan(layout.nodes[0]?.x ?? 0);
  });

  test("los nodos aislados quedan en la primera columna", () => {
    const layout = buildGraph(
      [items[0] as DocumentItem, items[3] as DocumentItem],
      [],
    );
    expect(layout.nodes.map((node) => node.depth)).toEqual([0, 0]);
    expect(layout.nodes.every((node) => node.x === 0)).toBe(true);
    expect(layout.nodes[1]?.y).toBeGreaterThan(layout.nodes[0]?.y ?? 0);
  });

  test("un ciclo no cuelga el cálculo de profundidad", () => {
    const layout = buildGraph(
      [
        { id: "a", title: "A" },
        { id: "b", title: "B" },
      ],
      [
        { from: "a", to: "b" },
        { from: "b", to: "a" },
      ],
    );
    expect(layout.nodes).toHaveLength(2);
    expect(layout.nodes.every((node) => Number.isFinite(node.x))).toBe(true);
  });

  test("conserva el label de la arista", () => {
    const layout = buildGraph(
      [
        { id: "a", title: "A" },
        { id: "b", title: "B" },
      ],
      [{ from: "a", to: "b", label: "sigue" }],
    );
    expect(layout.edges[0]?.label).toBe("sigue");
  });
});

describe("views.edge · filtro y vista juntos", () => {
  test("al filtrar desaparece la arista cuyo extremo salió", () => {
    const visible = filterItems(items, { plan: "D" }, "");
    expect(visible.map((item) => item.id)).toEqual(["a", "b"]);
    const hierarchy = buildHierarchy(visible, [{ from: "a", to: "c" }], {
      facets: [facet],
    });
    expect(hierarchy.every((node) => node.children.length === 0)).toBe(true);
  });

  test("el grafo filtrado no muestra aristas con extremos ausentes", () => {
    const visible = filterItems(items, { plan: "D" }, "");
    const layout = buildGraph(visible, [{ from: "a", to: "c" }]);
    expect(layout.edges).toEqual([]);
    expect(layout.nodes.map((node) => node.id)).toEqual(["a", "b"]);
  });

  test("el filtro por texto deja las fichas que coinciden", () => {
    const visible = filterItems(items, {}, "a");
    expect(visible.map((item) => item.id)).toEqual(["a"]);
  });
});
