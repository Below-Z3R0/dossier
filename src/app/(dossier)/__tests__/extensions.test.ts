import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { FileExtensionRepository } from "@/infrastructure/fs/FileExtensionRepository";
import { createExtensionsService } from "../services/extensions-service";

let tempDir: string;

beforeAll(async () => {
  tempDir = await mkdtemp(path.join(os.tmpdir(), "dossier-ext-"));
  await writeFile(
    path.join(tempDir, "grafico.html"),
    "<!doctype html><html><body>Gráfico</body></html>",
  );
  await mkdir(path.join(tempDir, "carpeta.html"));
});

afterAll(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

function repository(): FileExtensionRepository {
  return new FileExtensionRepository(tempDir);
}

describe("extensions · FileExtensionRepository", () => {
  test("lee el HTML de una extensión válida", async () => {
    const result = await repository().readHtml("grafico");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.html).toContain("Gráfico");
    }
  });

  test("un src inválido devuelve not_found", async () => {
    const result = await repository().readHtml("Grafico_1");
    expect(result).toEqual({ ok: false, error: "not_found" });
  });

  test("un src con traversal devuelve not_found", async () => {
    for (const src of ["../secreto", "..", "a/b", "a\\b"]) {
      const result = await repository().readHtml(src);
      expect(result).toEqual({ ok: false, error: "not_found" });
    }
  });

  test("una extensión inexistente devuelve not_found", async () => {
    const result = await repository().readHtml("no-existe");
    expect(result).toEqual({ ok: false, error: "not_found" });
  });

  test("un symlink devuelve not_found", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "dossier-ext-link-"));
    try {
      await writeFile(path.join(dir, "real.html"), "<p>real</p>");
      try {
        await symlink(
          path.join(dir, "real.html"),
          path.join(dir, "enlace.html"),
        );
      } catch {
        return;
      }
      const result = await new FileExtensionRepository(dir).readHtml("enlace");
      expect(result).toEqual({ ok: false, error: "not_found" });
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  test("un directorio con nombre .html devuelve not_found", async () => {
    const result = await repository().readHtml("carpeta");
    expect(result).toEqual({ ok: false, error: "not_found" });
  });

  test("exists es coherente con readHtml", async () => {
    const repo = repository();
    expect(repo.exists("grafico")).toBe(true);
    expect(repo.exists("no-existe")).toBe(false);
    expect(repo.exists("carpeta")).toBe(false);
    expect(repo.exists("Grafico_1")).toBe(false);
    expect(repo.exists("../secreto")).toBe(false);
  });

  test("un directorio base inexistente devuelve not_found", async () => {
    const repo = new FileExtensionRepository(path.join(tempDir, "no-existe"));
    expect(repo.exists("grafico")).toBe(false);
    expect(await repo.readHtml("grafico")).toEqual({
      ok: false,
      error: "not_found",
    });
  });
});

describe("extensions · createExtensionsService", () => {
  test("delega la lectura de un src válido", async () => {
    const service = createExtensionsService(repository());
    const result = await service.read("grafico");
    expect(result.ok).toBe(true);
  });

  test("valida el src antes de delegar", async () => {
    const service = createExtensionsService(repository());
    for (const src of ["Grafico_1", "../secreto", "a/b"]) {
      expect(await service.read(src)).toEqual({
        ok: false,
        error: "not_found",
      });
      expect(service.exists(src)).toBe(false);
    }
  });

  test("exists refleja el repositorio", () => {
    const service = createExtensionsService(repository());
    expect(service.exists("grafico")).toBe(true);
    expect(service.exists("no-existe")).toBe(false);
  });
});
