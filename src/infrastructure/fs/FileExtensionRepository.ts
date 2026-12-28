import { lstatSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type {
  ExtensionReadResult,
  ExtensionRepository,
} from "@/app/(dossier)/ports/extension-repository";

const EXTENSION_SRC_PATTERN = /^[a-z0-9-]+$/;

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

export class FileExtensionRepository implements ExtensionRepository {
  private readonly extensionsDir: string;

  constructor(extensionsDir: string) {
    this.extensionsDir = extensionsDir;
  }

  private filePath(src: string): string | null {
    if (!EXTENSION_SRC_PATTERN.test(src)) return null;
    const base = path.resolve(this.extensionsDir);
    const target = path.resolve(base, `${src}.html`);
    if (target !== base && !target.startsWith(`${base}${path.sep}`))
      return null;
    return target;
  }

  exists(src: string): boolean {
    const filePath = this.filePath(src);
    if (!filePath) return false;
    return isRegularFile(filePath);
  }

  async readHtml(src: string): Promise<ExtensionReadResult> {
    const filePath = this.filePath(src);
    if (!filePath) return { ok: false, error: "not_found" };
    if (!isRegularFile(filePath)) {
      return { ok: false, error: "not_found" };
    }
    try {
      const html = await readFile(filePath, "utf8");
      return { ok: true, html };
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
