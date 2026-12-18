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

const facetIdSchema = z
  .string()
  .trim()
  .min(1)
  .regex(
    ID_PATTERN,
    "El id solo admite letras, números, guiones y guiones bajos",
  )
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

export const itemSchema = z.object({
  id: z
    .string()
    .trim()
    .min(1)
    .regex(
      ID_PATTERN,
      "El id solo admite letras, números, guiones y guiones bajos",
    ),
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
});

export const documentSchema = z
  .object({
    schema: z.literal("dossier.v1"),
    meta: metaSchema,
    facets: z.array(facetSchema).optional(),
    search: searchSchema.optional(),
    items: z.array(itemSchema),
    footer: z.string().max(500).optional(),
  })
  .superRefine((document, ctx) => {
    const facetById = new Map<string, z.infer<typeof facetSchema>>();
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
  });

export type Tone = z.infer<typeof toneSchema>;
export type Meta = z.infer<typeof metaSchema>;
export type FacetOption = z.infer<typeof facetOptionSchema>;
export type Facet = z.infer<typeof facetSchema>;
export type Search = z.infer<typeof searchSchema>;
export type Badge = z.infer<typeof badgeSchema>;
export type Field = z.infer<typeof fieldSchema>;
export type ListBlock = z.infer<typeof listSchema>;
export type Callout = z.infer<typeof calloutSchema>;
export type LinkItem = z.infer<typeof linkSchema>;
export type Item = z.infer<typeof itemSchema>;
export type DocumentData = z.infer<typeof documentSchema>;
