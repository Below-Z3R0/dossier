import { z } from "zod";

const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "La fecha debe tener el formato YYYY-MM-DD")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00Z`);
    return (
      !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
    );
  }, "La fecha no existe en el calendario");

const hrefSchema = z
  .string()
  .trim()
  .refine((value) => {
    if (!/^https?:\/\//i.test(value)) return false;
    try {
      const url = new URL(value);
      return (
        (url.protocol === "http:" || url.protocol === "https:") &&
        url.hostname !== ""
      );
    } catch {
      return false;
    }
  }, "El enlace debe ser http o https con host")
  .transform((value) => new URL(value).toString());

const RESERVED_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const ID_PATTERN = /^[A-Za-z0-9_-]+$/;

const ID_MESSAGE = "El id solo admite letras, números, guiones y guiones bajos";

const facetIdSchema = z
  .string()
  .trim()
  .min(1)
  .regex(ID_PATTERN, ID_MESSAGE)
  .refine((value) => !RESERVED_KEYS.has(value), "Id de faceta reservado");

const itemFacetsSchema = z
  .custom<Record<string, unknown>>(
    (value) =>
      typeof value === "object" && value !== null && !Array.isArray(value),
    "facets debe ser un objeto",
  )
  .superRefine((value, ctx) => {
    for (const key of Object.keys(value)) {
      if (RESERVED_KEYS.has(key)) {
        ctx.addIssue({
          code: "custom",
          message: `Clave de faceta reservada: ${key}`,
          path: [key],
        });
      }
    }
  })
  .pipe(z.record(z.string(), z.string()));

export const toneSchema = z.enum(["neutral", "good", "warn", "bad"]);

export const metaSchema = z.object({
  title: z.string().trim().min(1).max(120),
  subtitle: z.string().max(300).optional(),
  description: z.string().max(2000).optional(),
  lang: z.literal("es"),
  generated_at: isoDateSchema,
  source: z.string().optional(),
  demo: z.boolean().optional(),
});

export const facetOptionSchema = z.object({
  value: z
    .string()
    .trim()
    .min(1)
    .refine(
      (value) => value !== "all",
      "El valor 'all' está reservado para sin filtrar",
    ),
  label: z.string().trim().min(1),
});

export const facetSchema = z
  .object({
    id: facetIdSchema,
    label: z.string().trim().min(1),
    kind: z.enum(["segmented", "select"]),
    options: z.array(facetOptionSchema),
    default: z.string().trim().min(1),
    all_label: z.string().trim().min(1).optional(),
  })
  .superRefine((facet, ctx) => {
    if (facet.kind === "segmented" && facet.options.length === 0) {
      ctx.addIssue({
        code: "custom",
        message: "segmented requiere al menos una opción",
        path: ["options"],
      });
    }
    if (facet.kind === "select" && facet.all_label !== undefined) {
      ctx.addIssue({
        code: "custom",
        message: "all_label solo aplica a segmented",
        path: ["all_label"],
      });
    }
  });

export const searchSchema = z.object({
  enabled: z.boolean(),
  placeholder: z.string().optional(),
});

export const badgeSchema = z.object({
  text: z.string().trim().min(1),
  tone: toneSchema,
});

export const fieldSchema = z.object({
  label: z.string().trim().min(1),
  value: z.union([z.string(), z.array(z.string())]),
});

export const listSchema = z.object({
  label: z.string().trim().min(1),
  items: z.array(z.string()),
});

export const calloutSchema = z.object({
  tone: toneSchema,
  label: z.string().trim().min(1).optional(),
  text: z.string().trim().min(1),
});

export const linkSchema = z.object({
  href: hrefSchema,
  label: z.string().trim().min(1),
});

const itemShape = {
  id: z.string().trim().min(1).regex(ID_PATTERN, ID_MESSAGE),
  title: z.string().trim().min(1).max(200),
  subtitle: z.string().max(300).optional(),
  badges: z.array(badgeSchema).optional(),
  chips: z.array(z.string().max(60)).optional(),
  facets: itemFacetsSchema.optional(),
  summary: z.string().max(2000).optional(),
  fields: z.array(fieldSchema).optional(),
  list: listSchema.optional(),
  callouts: z.array(calloutSchema).optional(),
  links: z.array(linkSchema).optional(),
  pending: z.boolean().optional(),
  search: z.string().optional(),
};

export const extensionIdSchema = z
  .string()
  .trim()
  .min(1)
  .regex(ID_PATTERN, ID_MESSAGE);

export const itemSchema = z.object({
  ...itemShape,
  extension: extensionIdSchema.optional(),
});

export const viewModeSchema = z.enum([
  "cards",
  "board",
  "table",
  "outline",
  "mindmap",
  "graph",
]);

export const BASE_COLUMNS = [
  "id",
  "title",
  "subtitle",
  "badges",
  "chips",
  "summary",
  "links",
] as const;

export const tableColumnSchema = z
  .string()
  .trim()
  .min(1)
  .refine(
    (value) =>
      (BASE_COLUMNS as readonly string[]).includes(value) ||
      /^facet:.+$/.test(value) ||
      /^field:.+$/.test(value),
    "Columna inválida: usá id, title, subtitle, badges, chips, summary, links, facet:<id> o field:<label>",
  );

const viewIdSchema = z
  .string()
  .trim()
  .min(1)
  .regex(ID_PATTERN, ID_MESSAGE)
  .refine((value) => !RESERVED_KEYS.has(value), "Id de vista reservado");

const viewTitleSchema = z
  .string()
  .trim()
  .min(1)
  .max(60, "El título de la vista puede tener hasta 60 caracteres");

const viewShape = {
  id: viewIdSchema,
  title: viewTitleSchema.optional(),
  default: z.boolean().optional(),
};

const cardsViewSchema = z.object({
  ...viewShape,
  mode: z.literal("cards"),
  config: z.never({ error: "La vista cards no admite config" }).optional(),
});

const boardViewSchema = z.object({
  ...viewShape,
  mode: z.literal("board"),
  config: z.object({ groupBy: facetIdSchema }),
});

const tableViewSchema = z.object({
  ...viewShape,
  mode: z.literal("table"),
  config: z.object({
    columns: z
      .array(tableColumnSchema)
      .min(1, "La vista table necesita al menos una columna"),
  }),
});

const outlineViewSchema = z.object({
  ...viewShape,
  mode: z.literal("outline"),
  config: z.object({ groupBy: facetIdSchema.optional() }).optional(),
});

const mindmapViewSchema = z.object({
  ...viewShape,
  mode: z.literal("mindmap"),
  config: z.object({ groupBy: facetIdSchema.optional() }).optional(),
});

const graphViewSchema = z.object({
  ...viewShape,
  mode: z.literal("graph"),
  config: z.object({ labelEdges: z.boolean().optional() }).optional(),
});

export const viewSchema = z.discriminatedUnion(
  "mode",
  [
    cardsViewSchema,
    boardViewSchema,
    tableViewSchema,
    outlineViewSchema,
    mindmapViewSchema,
    graphViewSchema,
  ],
  {
    error:
      "Modo de vista desconocido: usá cards, board, table, outline, mindmap o graph",
  },
);

export const relationSchema = z.object({
  from: z.string().trim().min(1).regex(ID_PATTERN, ID_MESSAGE),
  to: z.string().trim().min(1).regex(ID_PATTERN, ID_MESSAGE),
  label: z
    .string()
    .trim()
    .min(1)
    .max(60, "La etiqueta de la relación puede tener hasta 60 caracteres")
    .optional(),
});

export const extensionKindSchema = z.enum(["embed", "link"]);

export const extensionSchema = z.object({
  id: extensionIdSchema,
  title: z
    .string()
    .trim()
    .min(1)
    .max(80, "El título de la extensión puede tener hasta 80 caracteres"),
  src: z
    .string()
    .trim()
    .min(1)
    .regex(/^[a-z0-9-]+$/, "El src sólo admite minúsculas, números y guiones"),
  kind: extensionKindSchema,
  caption: z
    .string()
    .trim()
    .max(200, "El epígrafe puede tener hasta 200 caracteres")
    .optional(),
});

type FacetData = z.infer<typeof facetSchema>;

type ItemData = {
  id: string;
  facets?: Record<string, string>;
  extension?: string;
  fields?: { label: string; value: string | string[] }[];
};

type CommonDocument = {
  facets?: FacetData[];
  items: ItemData[];
};

function refineCommon(document: CommonDocument, ctx: z.RefinementCtx): void {
  const facetById = new Map<string, FacetData>();
  (document.facets ?? []).forEach((facet, facetIndex) => {
    if (facetById.has(facet.id)) {
      ctx.addIssue({
        code: "custom",
        message: `Faceta duplicada: ${facet.id}`,
        path: ["facets", facetIndex, "id"],
      });
    }
    facetById.set(facet.id, facet);
    const optionValues = new Set<string>();
    facet.options.forEach((option, optionIndex) => {
      if (optionValues.has(option.value)) {
        ctx.addIssue({
          code: "custom",
          message: `Opción duplicada en ${facet.id}: ${option.value}`,
          path: ["facets", facetIndex, "options", optionIndex, "value"],
        });
      }
      optionValues.add(option.value);
    });
    if (
      facet.options.length > 0 &&
      facet.default !== "all" &&
      !optionValues.has(facet.default)
    ) {
      ctx.addIssue({
        code: "custom",
        message: `Default inexistente en ${facet.id}: ${facet.default}`,
        path: ["facets", facetIndex, "default"],
      });
    }
  });

  const itemIds = new Set<string>();
  document.items.forEach((item, itemIndex) => {
    if (itemIds.has(item.id)) {
      ctx.addIssue({
        code: "custom",
        message: `Id de ficha duplicado: ${item.id}`,
        path: ["items", itemIndex, "id"],
      });
    }
    itemIds.add(item.id);

    for (const [facetId, value] of Object.entries(item.facets ?? {})) {
      if (RESERVED_KEYS.has(facetId)) {
        ctx.addIssue({
          code: "custom",
          message: `Clave de faceta reservada: ${facetId}`,
          path: ["items", itemIndex, "facets", facetId],
        });
        continue;
      }
      const facet = facetById.get(facetId);
      if (!facet) {
        ctx.addIssue({
          code: "custom",
          message: `Faceta no declarada: ${facetId}`,
          path: ["items", itemIndex, "facets", facetId],
        });
        continue;
      }
      if (value === "all") {
        ctx.addIssue({
          code: "custom",
          message: `El valor 'all' está reservado para sin filtrar (${facetId})`,
          path: ["items", itemIndex, "facets", facetId],
        });
        continue;
      }
      if (
        facet.options.length > 0 &&
        !facet.options.some((option) => option.value === value)
      ) {
        ctx.addIssue({
          code: "custom",
          message: `Valor inválido para ${facetId}: ${value}`,
          path: ["items", itemIndex, "facets", facetId],
        });
      }
    }
  });
}

type ViewData = z.infer<typeof viewSchema>;

type RelationData = z.infer<typeof relationSchema>;

type ExtensionData = z.infer<typeof extensionSchema>;

type V2Document = CommonDocument & {
  views?: ViewData[];
  relations?: RelationData[];
  extensions?: ExtensionData[];
};

function findCycle(relations: RelationData[]): number {
  const adjacency = new Map<string, number[]>();
  relations.forEach((relation, index) => {
    if (relation.from === relation.to) return;
    const targets = adjacency.get(relation.from) ?? [];
    targets.push(index);
    adjacency.set(relation.from, targets);
  });

  const visited = new Set<string>();
  const onPath = new Set<string>();

  const walk = (node: string): number => {
    visited.add(node);
    onPath.add(node);
    for (const index of adjacency.get(node) ?? []) {
      const target = relations[index]?.to ?? "";
      if (onPath.has(target)) return index;
      if (!visited.has(target)) {
        const found = walk(target);
        if (found !== -1) return found;
      }
    }
    onPath.delete(node);
    return -1;
  };

  for (const relation of relations) {
    if (visited.has(relation.from)) continue;
    const found = walk(relation.from);
    if (found !== -1) return found;
  }
  return -1;
}

function refineV2(document: V2Document, ctx: z.RefinementCtx): void {
  refineCommon(document, ctx);

  const facetIds = new Set((document.facets ?? []).map((facet) => facet.id));
  const itemIds = new Set(document.items.map((item) => item.id));
  const fieldLabels = new Set<string>();
  for (const item of document.items) {
    for (const field of item.fields ?? []) fieldLabels.add(field.label);
  }

  const views = document.views ?? [];
  const viewIds = new Set<string>();
  let defaultCount = 0;

  views.forEach((view, viewIndex) => {
    if (viewIds.has(view.id)) {
      ctx.addIssue({
        code: "custom",
        message: `Id de vista duplicado: ${view.id}`,
        path: ["views", viewIndex, "id"],
      });
    }
    viewIds.add(view.id);

    if (view.default === true) {
      defaultCount += 1;
      if (defaultCount > 1) {
        ctx.addIssue({
          code: "custom",
          message: "Sólo una vista puede ser la predeterminada",
          path: ["views", viewIndex, "default"],
        });
      }
    }

    if (
      view.mode === "board" ||
      view.mode === "outline" ||
      view.mode === "mindmap"
    ) {
      const groupBy = view.config?.groupBy;
      if (groupBy !== undefined && !facetIds.has(groupBy)) {
        ctx.addIssue({
          code: "custom",
          message: `Faceta no declarada: ${groupBy}`,
          path: ["views", viewIndex, "config", "groupBy"],
        });
      }
    }

    if (view.mode === "table") {
      const seen = new Set<string>();
      view.config.columns.forEach((column, columnIndex) => {
        if (seen.has(column)) {
          ctx.addIssue({
            code: "custom",
            message: `Columna duplicada: ${column}`,
            path: ["views", viewIndex, "config", "columns", columnIndex],
          });
        }
        seen.add(column);

        if (column.startsWith("facet:")) {
          const facetId = column.slice("facet:".length);
          if (!facetIds.has(facetId)) {
            ctx.addIssue({
              code: "custom",
              message: `Faceta no declarada: ${facetId}`,
              path: ["views", viewIndex, "config", "columns", columnIndex],
            });
          }
        }

        if (column.startsWith("field:")) {
          const label = column.slice("field:".length);
          if (!fieldLabels.has(label)) {
            ctx.addIssue({
              code: "custom",
              message: `Campo no declarado: ${label}`,
              path: ["views", viewIndex, "config", "columns", columnIndex],
            });
          }
        }
      });
    }

    if (view.mode === "graph" && (document.relations ?? []).length === 0) {
      ctx.addIssue({
        code: "custom",
        message: "La vista graph necesita al menos una relación",
        path: ["views", viewIndex, "mode"],
      });
    }
  });

  const relations = document.relations ?? [];
  const pairs = new Set<string>();

  relations.forEach((relation, relationIndex) => {
    if (!itemIds.has(relation.from)) {
      ctx.addIssue({
        code: "custom",
        message: `Ficha no declarada: ${relation.from}`,
        path: ["relations", relationIndex, "from"],
      });
    }
    if (!itemIds.has(relation.to)) {
      ctx.addIssue({
        code: "custom",
        message: `Ficha no declarada: ${relation.to}`,
        path: ["relations", relationIndex, "to"],
      });
    }
    if (relation.from === relation.to) {
      ctx.addIssue({
        code: "custom",
        message: "Una relación no puede apuntar a la misma ficha",
        path: ["relations", relationIndex, "to"],
      });
    }

    const pair = `${relation.from}->${relation.to}`;
    if (pairs.has(pair)) {
      ctx.addIssue({
        code: "custom",
        message: `Relación duplicada: ${relation.from} → ${relation.to}`,
        path: ["relations", relationIndex, "to"],
      });
    }
    pairs.add(pair);
  });

  const cycleIndex = findCycle(relations);
  if (cycleIndex !== -1) {
    ctx.addIssue({
      code: "custom",
      message: "Las relaciones forman un ciclo",
      path: ["relations", cycleIndex, "to"],
    });
  }

  const hierarchical = views.some(
    (view) =>
      (view.mode === "outline" || view.mode === "mindmap") &&
      !view.config?.groupBy,
  );
  if (hierarchical) {
    const seenIncoming = new Set<string>();
    relations.forEach((relation, relationIndex) => {
      if (seenIncoming.has(relation.to)) {
        ctx.addIssue({
          code: "custom",
          message: `Más de una relación entrante en ${relation.to}: la vista jerárquica admite un solo padre`,
          path: ["relations", relationIndex, "to"],
        });
      }
      seenIncoming.add(relation.to);
    });
  }

  const extensions = document.extensions ?? [];
  const extensionIds = new Set<string>();
  const extensionSrcs = new Set<string>();

  extensions.forEach((extension, extensionIndex) => {
    if (extensionIds.has(extension.id)) {
      ctx.addIssue({
        code: "custom",
        message: `Id de extensión duplicado: ${extension.id}`,
        path: ["extensions", extensionIndex, "id"],
      });
    }
    extensionIds.add(extension.id);

    if (extensionSrcs.has(extension.src)) {
      ctx.addIssue({
        code: "custom",
        message: `Src de extensión duplicado: ${extension.src}`,
        path: ["extensions", extensionIndex, "src"],
      });
    }
    extensionSrcs.add(extension.src);
  });

  document.items.forEach((item, itemIndex) => {
    if (item.extension === undefined) return;
    if (!extensionIds.has(item.extension)) {
      ctx.addIssue({
        code: "custom",
        message: `Extensión no declarada: ${item.extension}`,
        path: ["items", itemIndex, "extension"],
      });
    }
  });
}

function refineV1(document: CommonDocument, ctx: z.RefinementCtx): void {
  refineCommon(document, ctx);
  document.items.forEach((item, itemIndex) => {
    if (item.extension === undefined) return;
    ctx.addIssue({
      code: "custom",
      message: "El campo items[].extension requiere dossier.v2",
      path: ["items", itemIndex, "extension"],
    });
  });
}

const documentV1Schema = z
  .object({
    schema: z.literal("dossier.v1"),
    meta: metaSchema,
    facets: z.array(facetSchema).optional(),
    search: searchSchema.optional(),
    items: z.array(itemSchema),
    footer: z.string().max(500).optional(),
    views: z.never({ error: "El campo views requiere dossier.v2" }).optional(),
    relations: z
      .never({ error: "El campo relations requiere dossier.v2" })
      .optional(),
    extensions: z
      .never({ error: "El campo extensions requiere dossier.v2" })
      .optional(),
  })
  .superRefine(refineV1);

const documentV2Schema = z
  .object({
    schema: z.literal("dossier.v2"),
    meta: metaSchema,
    facets: z.array(facetSchema).optional(),
    search: searchSchema.optional(),
    items: z.array(itemSchema),
    footer: z.string().max(500).optional(),
    views: z
      .array(viewSchema)
      .min(1, "La lista de vistas necesita al menos una vista")
      .optional(),
    relations: z.array(relationSchema).optional(),
    extensions: z.array(extensionSchema).optional(),
  })
  .superRefine(refineV2);

export const documentSchema = z.discriminatedUnion(
  "schema",
  [documentV1Schema, documentV2Schema],
  { error: "El documento sólo admite dossier.v1 o dossier.v2" },
);

export type ViewMode = z.infer<typeof viewModeSchema>;
export type ViewSpec = z.infer<typeof viewSchema>;
export type TableColumn = z.infer<typeof tableColumnSchema>;
export type RelationSpec = z.infer<typeof relationSchema>;
export type Extension = z.infer<typeof extensionSchema>;
export type ExtensionKind = z.infer<typeof extensionKindSchema>;
