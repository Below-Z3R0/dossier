import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { type DocumentData, documentSchema } from "@/dossier/schema";

export const SLUG_PATTERN = /^[a-z0-9-]+$/;

const DEFAULT_DATA_DIR = path.join(process.cwd(), "data");

export type DocumentIssue = {
  path: string;
  message: string;
};

export type ReadDocumentResult =
  | { ok: true; document: DocumentData }
  | {
      ok: false;
      error:
        | "invalid_slug"
        | "not_found"
        | "invalid_json"
        | "invalid_document"
        | "read_error";
      message?: string;
      issues?: DocumentIssue[];
    };

export type ListedDocument =
  | { slug: string; ok: true; document: DocumentData }
  | {
      slug: string;
      ok: false;
      error: string;
      message?: string;
      issues?: DocumentIssue[];
    };

export async function readDocument(
  slug: string,
  dataDir: string = DEFAULT_DATA_DIR,
): Promise<ReadDocumentResult> {
  if (!SLUG_PATTERN.test(slug)) {
    return {
      ok: false,
      error: "invalid_slug",
      message: `Slug inválido: ${slug}`,
    };
  }

  const filePath = path.join(dataDir, `${slug}.json`);
  let raw: string;
  try {
    raw = await readFile(filePath, "utf8");
  } catch (error) {
    const code =
      error instanceof Error && "code" in error ? error.code : undefined;
    if (code === "ENOENT" || code === "EISDIR" || code === "ENOTDIR") {
      return {
        ok: false,
        error: "not_found",
        message: `No existe data/${slug}.json`,
      };
    }
    const detail = error instanceof Error ? error.message : "Error de lectura";
    return {
      ok: false,
      error: "read_error",
      message: `No se pudo leer data/${slug}.json: ${detail}`,
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    const detail = error instanceof Error ? error.message : "JSON inválido";
    return { ok: false, error: "invalid_json", message: detail };
  }

  const result = documentSchema.safeParse(parsed);
  if (!result.success) {
    const issues = result.error.issues.map((issue) => ({
      path: issue.path.join("."),
      message: issue.message,
    }));
    return {
      ok: false,
      error: "invalid_document",
      message: `El documento no cumple dossier.v1 (${issues.length} errores)`,
      issues,
    };
  }

  return { ok: true, document: result.data };
}

export async function listDocuments(
  dataDir: string = DEFAULT_DATA_DIR,
): Promise<ListedDocument[]> {
  let entries: string[];
  try {
    const dirEntries = await readdir(dataDir, { withFileTypes: true });
    entries = dirEntries
      .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
      .map((entry) => entry.name.slice(0, -".json".length))
      .sort((a, b) => a.localeCompare(b));
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return [];
    }
    throw error;
  }

  const results: ListedDocument[] = [];
  for (const slug of entries) {
    if (!SLUG_PATTERN.test(slug)) {
      results.push({
        slug,
        ok: false,
        error: "invalid_slug",
        message:
          "El nombre no cumple /^[a-z0-9-]+$/ (usar minúsculas, números y guiones)",
      });
      continue;
    }
    const result = await readDocument(slug, dataDir);
    if (result.ok) {
      results.push({ slug, ok: true, document: result.document });
    } else {
      results.push({
        slug,
        ok: false,
        error: result.error,
        message: result.message,
        issues: result.issues,
      });
    }
  }
  return results;
}
