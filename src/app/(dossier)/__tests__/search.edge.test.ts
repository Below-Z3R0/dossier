import { describe, expect, test } from "bun:test";
import { normalizeText } from "@/utilities/text";
import { facetOptions, filterItems } from "../services/document-filters";
import type { DocumentItem, Facet } from "../types";

const baseItems: DocumentItem[] = [
  {
    id: "1",
    title: "Ñandú Piñón — 100% remoto",
    subtitle: "Estudio Alerce · posición técnica",
    chips: ["D — Desarrollo", "a_b"],
    facets: { plan: "D", platform: "bolsa" },
    summary: "React * Node (algo.*raro)",
    fields: [
      { label: "Stack", value: ["React", "Node", "TypeScript"] },
      { label: "Modalidad", value: "Presencial" },
    ],
    list: { label: "Requisitos", items: ["Inglés técnico de lectura"] },
    callouts: [{ tone: "good", text: "Remoto confirmado" }],
    search: "semi senior",
  },
  {
    id: "2",
    title: "Soporte Técnico",
    subtitle: "Red Pampa",
    facets: { plan: "T", platform: "pampa" },
    summary: "Atención de tickets",
  },
  {
    id: "3",
    title: "Freelance",
    facets: { platform: "bolsa" },
    summary: "Landing animada",
  },
];

describe("search.edge · normalizeText", () => {
  test("quita tildes, ñ y mayúsculas, y colapsa NFD", () => {
    expect(normalizeText("ÑANDÚ")).toBe("nandu");
    expect(normalizeText("ÁÉÍÓÚÜ")).toBe("aeiouu");
    expect(normalizeText("cafe\u0301")).toBe("cafe");
    expect(normalizeText("Piñón")).toBe("pinon");
    expect(normalizeText("")).toBe("");
  });

  test("no toca signos ni espacios", () => {
    expect(normalizeText("  A_B%  ")).toBe("  a_b%  ");
  });
});

describe("search.edge · query hostil", () => {
  test("query vacía o solo espacios devuelve todos los items", () => {
    for (const query of ["", "   ", "\t\n  "]) {
      expect(filterItems(baseItems, {}, query)).toHaveLength(3);
    }
  });

  test("query con tildes, mayúsculas y espacios múltiples", () => {
    expect(
      filterItems(baseItems, {}, "  ÑANDÚ    PINON  ").map((i) => i.id),
    ).toEqual(["1"]);
    expect(
      filterItems(baseItems, {}, "SOPORTE     técnico").map((i) => i.id),
    ).toEqual(["2"]);
  });

  test("comodines % y _ son literales, no wildcards", () => {
    expect(filterItems(baseItems, {}, "%").map((i) => i.id)).toEqual(["1"]);
    expect(filterItems(baseItems, {}, "_").map((i) => i.id)).toEqual(["1"]);
    expect(filterItems(baseItems, {}, "s_porte")).toEqual([]);
    expect(filterItems(baseItems, {}, "1_0")).toEqual([]);
    expect(filterItems(baseItems, {}, "s%orte")).toEqual([]);
  });

  test("caracteres de regex se buscan literales, no como patrón", () => {
    expect(filterItems(baseItems, {}, ".*").map((i) => i.id)).toEqual(["1"]);
    expect(filterItems(baseItems, {}, "(algo.*raro)").map((i) => i.id)).toEqual(
      ["1"],
    );
    expect(filterItems(baseItems, {}, "^soporte$")).toEqual([]);
  });

  test("varios términos se combinan con AND en todos los campos indexados", () => {
    expect(filterItems(baseItems, {}, "react ingles").map((i) => i.id)).toEqual(
      ["1"],
    );
    expect(
      filterItems(baseItems, {}, "react presencial").map((i) => i.id),
    ).toEqual(["1"]);
    expect(filterItems(baseItems, {}, "react freelance")).toEqual([]);
    expect(filterItems(baseItems, {}, "senior").map((i) => i.id)).toEqual([
      "1",
    ]);
    expect(
      filterItems(baseItems, {}, "remoto confirmado").map((i) => i.id),
    ).toEqual(["1"]);
  });

  test("item mínimo sin campos opcionales no rompe la búsqueda", () => {
    const minimal: DocumentItem[] = [{ id: "x", title: "Solo título" }];
    expect(filterItems(minimal, {}, "titulo").map((i) => i.id)).toEqual(["x"]);
    expect(filterItems(minimal, {}, "")).toHaveLength(1);
    expect(filterItems(minimal, {}, "otra cosa")).toEqual([]);
  });

  test("no muta el array de entrada", () => {
    const copy = [...baseItems];
    filterItems(baseItems, { plan: "D" }, "react");
    expect(baseItems).toEqual(copy);
  });
});

describe("search.edge · facetas hostiles", () => {
  test("faceta desconocida en selectedFacets deja la lista vacía", () => {
    expect(filterItems(baseItems, { fantasma: "x" }, "")).toEqual([]);
  });

  test("faceta desconocida con valor all no filtra", () => {
    expect(filterItems(baseItems, { fantasma: "all" }, "")).toHaveLength(3);
  });

  test("valor de faceta distinto de tipo o mayúscula no coincide", () => {
    expect(filterItems(baseItems, { plan: "d" }, "")).toEqual([]);
    expect(filterItems(baseItems, { plan: "" }, "")).toEqual([]);
  });

  test("item con valor real 'all' no se puede filtrar seleccionando 'all'", () => {
    // "all" es el centinela de sin filtrar: schema rechaza datos con ese valor, search lo saltea como antes
    const items: DocumentItem[] = [
      { id: "1", title: "Uno", facets: { plan: "all" } },
      { id: "2", title: "Dos", facets: { plan: "D" } },
    ];
    const result = filterItems(items, { plan: "all" }, "");
    expect(result.map((item) => item.id)).toEqual(["1", "2"]);
  });

  test("facetOptions deriva valores únicos, ordenados y descarta cadena vacía", () => {
    const facet: Facet = {
      id: "plan",
      label: "Plan",
      kind: "select",
      options: [],
      default: "all",
    };
    const items: DocumentItem[] = [
      { id: "1", title: "A", facets: { plan: "T" } },
      { id: "2", title: "B", facets: { plan: "D" } },
      { id: "3", title: "C", facets: { plan: "T" } },
      { id: "4", title: "D", facets: { plan: "" } },
      { id: "5", title: "E" },
    ];
    expect(facetOptions(facet, items)).toEqual([
      { value: "D", label: "D" },
      { value: "T", label: "T" },
    ]);
  });

  test("facetOptions sin items ni valores devuelve []", () => {
    const facet: Facet = {
      id: "plan",
      label: "Plan",
      kind: "select",
      options: [],
      default: "all",
    };
    expect(facetOptions(facet, [])).toEqual([]);
  });

  test("facetOptions respeta opciones declaradas aunque los items no las usen", () => {
    const facet: Facet = {
      id: "plan",
      label: "Plan",
      kind: "segmented",
      options: [{ value: "D", label: "Desarrollo" }],
      default: "all",
    };
    expect(facetOptions(facet, baseItems)).toEqual([
      { value: "D", label: "Desarrollo" },
    ]);
  });
});
