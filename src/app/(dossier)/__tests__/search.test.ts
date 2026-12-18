import { describe, expect, test } from "bun:test";
import { normalizeText } from "@/utilities/text";
import { facetOptions, filterItems } from "../services/document-filters";
import type { DocumentItem, Facet } from "../types";

const items: DocumentItem[] = [
  {
    id: "1",
    title: "Desarrollador Frontend",
    subtitle: "Estudio Alerce",
    badges: [{ text: "alto", tone: "good" }],
    chips: ["D — Desarrollo"],
    facets: { plan: "D", platform: "bolsa" },
    summary: "React y TypeScript en producción",
    fields: [{ label: "Stack", value: ["React", "Node"] }],
    list: { label: "Requisitos", items: ["Inglés técnico"] },
    callouts: [{ tone: "good", text: "Remoto confirmado" }],
    search: "semi senior",
  },
  {
    id: "2",
    title: "Soporte Técnico",
    subtitle: "Red Pampa",
    facets: { plan: "T", platform: "pampa" },
    summary: "Atención de tickets",
    fields: [{ label: "Modalidad", value: "Presencial" }],
  },
  {
    id: "3",
    title: "Freelance",
    facets: { platform: "bolsa" },
    summary: "Landing animada",
  },
];

describe("normalizeText", () => {
  test("quita acentos y mayúsculas", () => {
    expect(normalizeText("Pasantía TÉCNICA")).toBe("pasantia tecnica");
  });
});

describe("filterItems", () => {
  test("filtra por una faceta", () => {
    const result = filterItems(items, { plan: "D" }, "");
    expect(result.map((item) => item.id)).toEqual(["1"]);
  });

  test("combina facetas con AND", () => {
    const result = filterItems(items, { plan: "D", platform: "pampa" }, "");
    expect(result).toHaveLength(0);
  });

  test("all no filtra", () => {
    expect(
      filterItems(items, { plan: "all", platform: "all" }, ""),
    ).toHaveLength(3);
  });

  test("item sin la clave solo aparece en all", () => {
    const result = filterItems(items, { plan: "all" }, "");
    expect(result.map((item) => item.id)).toContain("3");
    expect(
      filterItems(items, { plan: "D" }, "").map((item) => item.id),
    ).not.toContain("3");
  });

  test("busca sin acentos en título y campos", () => {
    expect(filterItems(items, {}, "tecnico").map((item) => item.id)).toEqual([
      "1",
      "2",
    ]);
    expect(filterItems(items, {}, "SOPORTE").map((item) => item.id)).toEqual([
      "2",
    ]);
    expect(filterItems(items, {}, "node").map((item) => item.id)).toEqual([
      "1",
    ]);
  });

  test("busca en chips, lista, callouts y search", () => {
    expect(filterItems(items, {}, "desarrollo").map((item) => item.id)).toEqual(
      ["1"],
    );
    expect(filterItems(items, {}, "ingles").map((item) => item.id)).toEqual([
      "1",
    ]);
    expect(filterItems(items, {}, "remoto").map((item) => item.id)).toEqual([
      "1",
    ]);
    expect(filterItems(items, {}, "senior").map((item) => item.id)).toEqual([
      "1",
    ]);
  });
});

describe("facetOptions", () => {
  const facet: Facet = {
    id: "platform",
    label: "Plataforma",
    kind: "select",
    options: [],
    default: "all",
  };

  test("deriva opciones únicas ordenadas cuando options está vacío", () => {
    expect(facetOptions(facet, items)).toEqual([
      { value: "bolsa", label: "bolsa" },
      { value: "pampa", label: "pampa" },
    ]);
  });

  test("devuelve las opciones declaradas cuando existen", () => {
    const declared: Facet = {
      ...facet,
      options: [{ value: "bolsa", label: "Bolsa Andes" }],
    };
    expect(facetOptions(declared, items)).toEqual([
      { value: "bolsa", label: "Bolsa Andes" },
    ]);
  });
});
