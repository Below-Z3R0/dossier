import { statSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type {
  DocumentRepository,
  RawReadResult,
} from "@/app/(dossier)/ports/document-repository";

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

export class FileDocumentRepository implements DocumentRepository {
  private readonly dataDir: string;

  constructor(dataDir: string) {
    this.dataDir = dataDir;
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
    try {
      return statSync(path.join(this.dataDir, `${slug}.json`)).isFile();
    } catch {
      return false;
    }
  }

  async readRaw(slug: string): Promise<RawReadResult> {
    const filePath = path.join(this.dataDir, `${slug}.json`);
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
