import { isValidSlug } from "@/utilities/slug";
import type { DocumentRepository } from "../ports/document-repository";
import { documentSchema } from "../schemas";
import type {
  CheckedDocument,
  CheckFailure,
  CheckReport,
  DocumentData,
  ListedDocument,
  ReadDocumentResult,
} from "../types";

const INVALID_SLUG_MESSAGE =
  "El nombre no cumple /^[a-z0-9-]+$/ (usar minúsculas, números y guiones)";

export type DocumentsServiceOptions = {
  extensionExists?: (src: string) => boolean;
};

export function createDocumentsService(
  repository: DocumentRepository,
  options: DocumentsServiceOptions = {},
) {
  function missingExtensions(
    document: DocumentData,
  ): { id: string; src: string }[] {
    if (document.schema !== "dossier.v2") return [];
    const exists = options.extensionExists;
    if (!exists) return [];
    return (document.extensions ?? [])
      .filter((extension) => !exists(extension.src))
      .map((extension) => ({ id: extension.id, src: extension.src }));
  }

  function has(slug: string): boolean {
    return isValidSlug(slug) && repository.exists(slug);
  }

  async function readDocument(slug: string): Promise<ReadDocumentResult> {
    if (!isValidSlug(slug)) {
      return {
        ok: false,
        error: "invalid_slug",
        message: `Slug inválido: ${slug}`,
      };
    }

    const raw = await repository.readRaw(slug);
    if (!raw.ok) {
      if (raw.error === "not_found") {
        return {
          ok: false,
          error: "not_found",
          message: `No existe data/${slug}.json`,
        };
      }
      console.error(
        `[documents] no se pudo leer data/${slug}.json:`,
        raw.detail,
      );
      return {
        ok: false,
        error: "read_error",
        message: `No se pudo leer data/${slug}.json`,
      };
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw.raw);
    } catch (error) {
      console.error(`[documents] JSON inválido en data/${slug}.json:`, error);
      return {
        ok: false,
        error: "invalid_json",
        message: "El archivo no es JSON válido",
      };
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
        message: `El documento no cumple dossier.v1/dossier.v2 (${issues.length} errores)`,
        issues,
      };
    }

    return { ok: true, document: result.data };
  }

  async function listDocuments(): Promise<ListedDocument[]> {
    const slugs = await repository.listSlugs();
    const results: ListedDocument[] = [];
    for (const slug of slugs) {
      if (!isValidSlug(slug)) {
        results.push({
          slug,
          ok: false,
          error: "invalid_slug",
          message: INVALID_SLUG_MESSAGE,
        });
        continue;
      }
      const result = await readDocument(slug);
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

  async function checkData(): Promise<CheckReport> {
    const listed = await listDocuments();
    const documents: CheckedDocument[] = [];
    const failures: CheckFailure[] = [];

    for (const entry of listed) {
      const file = `${entry.slug}.json`;
      if (entry.ok) {
        const missing = missingExtensions(entry.document);
        if (missing.length > 0) {
          const missingFiles = missing.map(
            (extension) => `extensions/${extension.src}.html`,
          );
          failures.push({
            file,
            error: "missing_extension",
            message:
              missing.length === 1
                ? `Falta ${missingFiles[0]}`
                : `Faltan ${missing.length} anexos: ${missingFiles.join(", ")}`,
            issues: missing.map((extension) => ({
              path: `extensions.${extension.id}.src`,
              message: `Falta extensions/${extension.src}.html`,
            })),
          });
          continue;
        }
        documents.push({
          file,
          title: entry.document.meta.title,
          items: entry.document.items.length,
        });
        continue;
      }
      failures.push({
        file,
        error: entry.error,
        message: entry.message,
        issues: entry.issues,
      });
    }

    return {
      total: listed.length,
      valid: documents.length,
      documents,
      failures,
    };
  }

  return { has, readDocument, listDocuments, checkData };
}
