import { describe, expect, test } from "bun:test";
import { documentSchema } from "./schema";

function baseDocument(overrides: Record<string, unknown> = {}) {
  return {
    schema: "dossier.v1",
    meta: {
      title: "Documento de borde",
      lang: "es",
      generated_at: "2026-11-30",
    },
    items: [{ id: "a", title: "Ficha A" }],
    ...overrides,
  };
}

function itemWith(
  patch: Record<string, unknown>,
  docPatch: Record<string, unknown> = {},
) {
  const doc = baseDocument(docPatch);
  return {
    ...doc,
    items: [{ ...doc.items[0], ...patch }],
  };
}

describe("schema.edge · límites de longitud", () => {
  test("acepta los límites exactos (120/300/2000/200/60/2000/500)", () => {
    const doc = baseDocument({
      meta: {
        title: "T".repeat(120),
        subtitle: "S".repeat(300),
        description: "D".repeat(2000),
        lang: "es",
        generated_at: "2026-11-30",
      },
      footer: "F".repeat(500),
      items: [
        {
          id: "a",
          title: "I".repeat(200),
          summary: "R".repeat(2000),
          chips: ["C".repeat(60)],
        },
      ],
    });
    expect(documentSchema.safeParse(doc).success).toBe(true);
  });

  test("rechaza cada límite superado en 1 (121/301/2001/201/61/2001/501)", () => {
    const overTitle = baseDocument({
      meta: {
        title: "T".repeat(121),
        lang: "es",
        generated_at: "2026-11-30",
      },
    });
    const overSubtitle = baseDocument({
      meta: {
        title: "ok",
        subtitle: "S".repeat(301),
        lang: "es",
        generated_at: "2026-11-30",
      },
    });
    const overDescription = baseDocument({
      meta: {
        title: "ok",
        description: "D".repeat(2001),
        lang: "es",
        generated_at: "2026-11-30",
      },
    });
    const overItemTitle = itemWith({ title: "I".repeat(201) });
    const overSummary = itemWith({ summary: "R".repeat(2001) });
    const overChip = itemWith({ chips: ["C".repeat(61)] });
    const overFooter = baseDocument({ footer: "F".repeat(501) });

    for (const doc of [
      overTitle,
      overSubtitle,
      overDescription,
      overItemTitle,
      overSummary,
      overChip,
      overFooter,
    ]) {
      expect(documentSchema.safeParse(doc).success).toBe(false);
    }
  });
});

describe("schema.edge · fechas", () => {
  test("rechaza fechas con formato inválido (2026-1-1, 2026/01/01, texto)", () => {
    for (const generated_at of [
      "2026-1-1",
      "2026/01/01",
      "30-11-2026",
      "ayer",
      "2026-11-30T00:00:00Z",
      "",
    ]) {
      const doc = baseDocument({
        meta: { title: "ok", lang: "es", generated_at },
      });
      expect(documentSchema.safeParse(doc).success).toBe(false);
    }
  });

  test("rechaza fechas imposibles (2026-13-40, 2026-02-30, 2026-00-00)", () => {
    // BUG schema.ts:3-5: isoDateSchema solo chequea regex /^\d{4}-\d{2}-\d{2}$/ y acepta meses/días imposibles
    const accepted: string[] = [];
    for (const generated_at of [
      "2026-13-40",
      "2026-02-30",
      "2026-00-00",
      "2026-12-32",
    ]) {
      const doc = baseDocument({
        meta: { title: "ok", lang: "es", generated_at },
      });
      if (documentSchema.safeParse(doc).success) accepted.push(generated_at);
    }
    expect(accepted).toEqual([]);
  });
});

describe("schema.edge · ids y textos vacíos", () => {
  test("rechaza ids vacíos (ficha, faceta, opción, label vacíos)", () => {
    expect(documentSchema.safeParse(itemWith({ id: "" })).success).toBe(false);
    expect(
      documentSchema.safeParse(
        baseDocument({
          facets: [
            { id: "", label: "P", kind: "select", options: [], default: "all" },
          ],
        }),
      ).success,
    ).toBe(false);
    expect(
      documentSchema.safeParse(
        baseDocument({
          facets: [
            {
              id: "p",
              label: "P",
              kind: "segmented",
              options: [{ value: "", label: "Vacío" }],
              default: "all",
            },
          ],
        }),
      ).success,
    ).toBe(false);
    expect(
      documentSchema.safeParse(
        baseDocument({
          meta: { title: "", lang: "es", generated_at: "2026-11-30" },
        }),
      ).success,
    ).toBe(false);
  });

  test("id con espacios o # se acepta sin rechazo (limitación: ancla #item-<id> rota)", () => {
    expect(documentSchema.safeParse(itemWith({ id: " " })).success).toBe(true);
    expect(documentSchema.safeParse(itemWith({ id: "a b#c" })).success).toBe(
      true,
    );
  });

  test("title solo con espacios se acepta (limitación: min(1) sin trim)", () => {
    const doc = baseDocument({
      meta: { title: " ", lang: "es", generated_at: "2026-11-30" },
    });
    expect(documentSchema.safeParse(doc).success).toBe(true);
  });
});

describe("schema.edge · facetas", () => {
  test("rechaza facetas con id duplicado", () => {
    const doc = baseDocument({
      facets: [
        {
          id: "plan",
          label: "Plan",
          kind: "select",
          options: [],
          default: "all",
        },
        {
          id: "plan",
          label: "Plan 2",
          kind: "select",
          options: [],
          default: "all",
        },
      ],
    });
    const result = documentSchema.safeParse(doc);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(
        result.error.issues.some((i) => i.message.includes("duplicada")),
      ).toBe(true);
    }
  });

  test("rechaza opciones con value duplicado en la misma faceta", () => {
    const doc = baseDocument({
      facets: [
        {
          id: "plan",
          label: "Plan",
          kind: "segmented",
          options: [
            { value: "D", label: "Desarrollo" },
            { value: "D", label: "Duplicado" },
          ],
          default: "all",
        },
      ],
    });
    const result = documentSchema.safeParse(doc);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(
        result.error.issues.some((i) => i.message.includes("duplicada")),
      ).toBe(true);
    }
  });

  test("options: [] es válido en select y deriva valores de los items", () => {
    const doc = baseDocument({
      facets: [
        {
          id: "plan",
          label: "Plan",
          kind: "select",
          options: [],
          default: "all",
        },
      ],
      items: [{ id: "a", title: "A", facets: { plan: "D" } }],
    });
    expect(documentSchema.safeParse(doc).success).toBe(true);
  });

  test("rechaza options: [] en segmented (spec §3: solo en select)", () => {
    // BUG schema.ts:37: options: [] se acepta tambien para kind: "segmented" pese a que el spec §3 dice "En select pueden ser []"
    const doc = baseDocument({
      facets: [
        {
          id: "plan",
          label: "Plan",
          kind: "segmented",
          options: [],
          default: "all",
        },
      ],
    });
    expect(documentSchema.safeParse(doc).success).toBe(false);
  });

  test("rechaza all_label en select (spec §3: solo en segmented)", () => {
    // BUG schema.ts:39: all_label no se restringe a kind: "segmented"
    const doc = baseDocument({
      facets: [
        {
          id: "plan",
          label: "Plan",
          kind: "select",
          options: [],
          default: "all",
          all_label: "Todos",
        },
      ],
    });
    expect(documentSchema.safeParse(doc).success).toBe(false);
  });

  test("rechaza default inexistente y acepta default all o una opción real", () => {
    const bad = baseDocument({
      facets: [
        {
          id: "plan",
          label: "Plan",
          kind: "segmented",
          options: [{ value: "D", label: "Desarrollo" }],
          default: "X",
        },
      ],
    });
    const okAll = baseDocument({
      facets: [
        {
          id: "plan",
          label: "Plan",
          kind: "segmented",
          options: [{ value: "D", label: "Desarrollo" }],
          default: "all",
        },
      ],
    });
    const okReal = baseDocument({
      facets: [
        {
          id: "plan",
          label: "Plan",
          kind: "segmented",
          options: [{ value: "D", label: "Desarrollo" }],
          default: "D",
        },
      ],
    });
    expect(documentSchema.safeParse(bad).success).toBe(false);
    expect(documentSchema.safeParse(okAll).success).toBe(true);
    expect(documentSchema.safeParse(okReal).success).toBe(true);
  });

  test("acepta default derivado cuando select tiene options vacías", () => {
    const doc = baseDocument({
      facets: [
        {
          id: "fit",
          label: "Fit",
          kind: "select",
          options: [],
          default: "alto",
        },
      ],
      items: [{ id: "a", title: "A", facets: { fit: "alto" } }],
    });
    expect(documentSchema.safeParse(doc).success).toBe(true);
  });

  test("rechaza option con value 'all' y valor de faceta 'all'", () => {
    const withOptionAll = baseDocument({
      facets: [
        {
          id: "plan",
          label: "Plan",
          kind: "segmented",
          options: [{ value: "all", label: "Todo" }],
          default: "all",
        },
      ],
      items: [{ id: "a", title: "A", facets: { plan: "all" } }],
    });
    const withItemAll = baseDocument({
      facets: [
        {
          id: "plan",
          label: "Plan",
          kind: "segmented",
          options: [{ value: "D", label: "Desarrollo" }],
          default: "all",
        },
      ],
      items: [{ id: "a", title: "A", facets: { plan: "all" } }],
    });
    expect(documentSchema.safeParse(withOptionAll).success).toBe(false);
    expect(documentSchema.safeParse(withItemAll).success).toBe(false);
  });

  test("rechaza valor de item fuera de opciones y acepta valor derivado con options vacías", () => {
    const declared = baseDocument({
      facets: [
        {
          id: "plan",
          label: "Plan",
          kind: "segmented",
          options: [{ value: "D", label: "Desarrollo" }],
          default: "all",
        },
      ],
      items: [{ id: "a", title: "A", facets: { plan: "Z" } }],
    });
    const derived = baseDocument({
      facets: [
        {
          id: "plan",
          label: "Plan",
          kind: "select",
          options: [],
          default: "all",
        },
      ],
      items: [{ id: "a", title: "A", facets: { plan: "cualquiera" } }],
    });
    expect(documentSchema.safeParse(declared).success).toBe(false);
    expect(documentSchema.safeParse(derived).success).toBe(true);
  });

  test("rechaza item con faceta no declarada", () => {
    const doc = itemWith({ facets: { fantasma: "x" } });
    expect(documentSchema.safeParse(doc).success).toBe(false);
  });

  test("rechaza item con faceta __proto__ no declarada", () => {
    const parsed = JSON.parse(
      '{"schema":"dossier.v1","meta":{"title":"T","lang":"es","generated_at":"2026-11-30"},"items":[{"id":"a","title":"A","facets":{"__proto__":"D"}}]}',
    );
    expect(documentSchema.safeParse(parsed).success).toBe(false);
  });

  test("rechaza ids y claves de faceta reservadas (__proto__, constructor, prototype)", () => {
    for (const key of ["__proto__", "constructor", "prototype"]) {
      const withFacet = baseDocument({
        facets: [
          { id: key, label: "P", kind: "select", options: [], default: "all" },
        ],
      });
      const withKey = itemWith({ facets: { [key]: "D" } });
      expect(documentSchema.safeParse(withFacet).success).toBe(false);
      expect(documentSchema.safeParse(withKey).success).toBe(false);
    }
  });

  test("rechaza valores de faceta que no son string", () => {
    const doc = itemWith(
      { facets: { plan: 7 } },
      {
        facets: [
          {
            id: "plan",
            label: "Plan",
            kind: "select",
            options: [],
            default: "all",
          },
        ],
      },
    );
    expect(documentSchema.safeParse(doc).success).toBe(false);
  });
});

describe("schema.edge · enlaces", () => {
  test("rechaza javascript:, data:, vbscript:, file: en cualquier caja", () => {
    for (const href of [
      "javascript:alert(1)",
      "JaVaScRiPt:alert(1)",
      " java\tscript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "data:text/plain,hola",
      "vbscript:msgbox(1)",
      "file:///etc/passwd",
      "//evil.example",
      "/relativa",
      "example.com",
      "https://",
      "",
    ]) {
      const doc = itemWith({ links: [{ href, label: "Link" }] });
      expect(documentSchema.safeParse(doc).success).toBe(false);
    }
  });

  test("acepta http/https en mayúsculas y con espacios alrededor", () => {
    for (const href of [
      "http://example.com",
      "https://example.com/a?b=1#c",
      "HTTPS://EXAMPLE.COM",
      " https://example.com ",
    ]) {
      const doc = itemWith({ links: [{ href, label: "Link" }] });
      expect(documentSchema.safeParse(doc).success).toBe(true);
    }
  });

  test("acepta 'http:alert(1)' sin host (limitación: protocolo http sin // pasa new URL)", () => {
    const doc = itemWith({ links: [{ href: "http:alert(1)", label: "Link" }] });
    expect(documentSchema.safeParse(doc).success).toBe(true);
  });
});

describe("schema.edge · tipos y raíz", () => {
  test("rechaza documento vacío, array, null, primitivos y sin items", () => {
    for (const raw of [
      {},
      [],
      null,
      "dossier.v1",
      42,
      { schema: "dossier.v1" },
      {
        schema: "dossier.v1",
        meta: { title: "T", lang: "es", generated_at: "2026-11-30" },
      },
    ]) {
      expect(documentSchema.safeParse(raw).success).toBe(false);
    }
  });

  test("acepta items: [] (documento vacío válido)", () => {
    expect(documentSchema.safeParse(baseDocument({ items: [] })).success).toBe(
      true,
    );
  });

  test("rechaza tipos incorrectos en items, chips, fields, badges, meta y search", () => {
    const cases = [
      baseDocument({ items: {} }),
      itemWith({ chips: [1] }),
      itemWith({ chips: "texto" }),
      itemWith({ fields: [{ label: "L", value: 3 }] }),
      itemWith({ fields: { label: "L", value: "v" } }),
      itemWith({ badges: [{ text: "x", tone: 1 }] }),
      itemWith({ badges: [{ text: "x", tone: "purple" }] }),
      baseDocument({
        meta: { title: "T", lang: "en", generated_at: "2026-11-30" },
      }),
      baseDocument({
        meta: {
          title: "T",
          lang: "es",
          generated_at: "2026-11-30",
          demo: "true",
        },
      }),
      baseDocument({ search: {} }),
      baseDocument({ search: { enabled: "true" } }),
      baseDocument({ facets: {} }),
      baseDocument({
        facets: [
          { id: "p", label: "P", kind: "buttons", options: [], default: "all" },
        ],
      }),
      itemWith({ pending: "true" }),
      itemWith({ callouts: [{ tone: "good", text: 5 }] }),
      itemWith({ list: { label: "L", items: [1] } }),
    ];
    for (const doc of cases) {
      expect(documentSchema.safeParse(doc).success).toBe(false);
    }
  });

  test("ignora campos desconocidos en raíz, meta e item (z.object no es strict)", () => {
    const doc = baseDocument({
      meta: {
        title: "T",
        lang: "es",
        generated_at: "2026-11-30",
        extra: "sobra",
      },
      items: [{ id: "a", title: "A", html: "<b>x</b>" }],
      sorpresa: true,
    });
    const result = documentSchema.safeParse(doc);
    expect(result.success).toBe(true);
    if (result.success) {
      expect("sorpresa" in result.data).toBe(false);
      expect("html" in result.data.items[0]).toBe(false);
      expect("extra" in result.data.meta).toBe(false);
    }
  });
});
