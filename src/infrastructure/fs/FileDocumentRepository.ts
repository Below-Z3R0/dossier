import { lstatSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type {
  DocumentRepository,
  RawReadResult,
} from "@/app/(dossier)/ports/document-repository";
import { isValidSlug } from "@/utilities/slug";

function errorCode(error: unknown): string | undefined {
  if (
    error instanceof Error &&
    "code" in error &&
    typeof error.code === "string"
  ) {
    return error.code;
  }
  return undefined;
}

function isRegularFile(filePath: string): boolean {
  try {
    return lstatSync(filePath).isFile();
  } catch {
    return false;
  }
}

export class FileDocumentRepository implements DocumentRepository {
  private readonly dataDir: string;

  constructor(dataDir: string) {
    this.dataDir = dataDir;
  }

  private filePath(slug: string): string {
    return path.join(this.dataDir, `${slug}.json`);
  }

  async listSlugs(): Promise<string[]> {
    try {
      const entries = await readdir(this.dataDir, { withFileTypes: true });
      return entries
        .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
        .map((entry) => entry.name.slice(0, -".json".length))
        .sort((a, b) => a.localeCompare(b));
    } catch (error) {
      if (errorCode(error) === "ENOENT") return [];
      throw error;
    }
  }

  exists(slug: string): boolean {
    if (!isValidSlug(slug)) return false;
    return isRegularFile(this.filePath(slug));
  }

  async readRaw(slug: string): Promise<RawReadResult> {
    if (!isValidSlug(slug)) return { ok: false, error: "not_found" };
    const filePath = this.filePath(slug);
    if (!isRegularFile(filePath)) {
      return { ok: false, error: "not_found" };
    }
    try {
      const raw = await readFile(filePath, "utf8");
      return { ok: true, raw };
    } catch (error) {
      const code = errorCode(error);
      if (code === "ENOENT" || code === "EISDIR" || code === "ENOTDIR") {
        return { ok: false, error: "not_found" };
      }
      return {
        ok: false,
        error: "read_error",
        detail: error instanceof Error ? error.message : "Error de lectura",
      };
    }
  }
}
