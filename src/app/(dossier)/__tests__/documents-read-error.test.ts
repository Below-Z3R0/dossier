// Rama read_error de documentos: EACCES en readFile y readdir que no es ENOENT.

import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { chmod, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { FileDocumentRepository } from "@/infrastructure/fs/FileDocumentRepository";
import { createDocumentsService } from "../services/documents-service";

const isRoot = typeof process.getuid === "function" && process.getuid() === 0;

let tempDir: string;
let blockedFile: string;

const validDocument = {
  schema: "dossier.v2",
  meta: { title: "Documento", lang: "es", generated_at: "2026-12-29" },
  items: [{ id: "x", title: "X" }],
  views: [{ id: "f", mode: "cards" }],
};

beforeAll(async () => {
  tempDir = await mkdtemp(path.join(os.tmpdir(), "dossier-doc-error-"));
  blockedFile = path.join(tempDir, "bloqueado.json");
  await writeFile(blockedFile, JSON.stringify(validDocument));
  await chmod(blockedFile, 0o000);
});

afterAll(async () => {
  if (blockedFile) await chmod(blockedFile, 0o600).catch(() => undefined);
  if (tempDir) await rm(tempDir, { recursive: true, force: true });
});

describe("documents.read-error · readFile con EACCES", () => {
  test("readRaw devuelve read_error con el detalle del SO", async () => {
    if (isRoot) return;
    const repo = new FileDocumentRepository(tempDir);
    const result = await repo.readRaw("bloqueado");
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toBe("read_error");
    if (result.error !== "read_error") return;
    expect(result.detail).toContain("EACCES");
  });

  test("readDocument traduce el fallo a read_error y loguea [documents]", async () => {
    if (isRoot) return;
    const errors: unknown[][] = [];
    const original = console.error;
    console.error = (...args: unknown[]) => {
      errors.push(args);
    };
    let result: Awaited<
      ReturnType<ReturnType<typeof createDocumentsService>["readDocument"]>
    >;
    try {
      result = await createDocumentsService(
        new FileDocumentRepository(tempDir),
      ).readDocument("bloqueado");
    } finally {
      console.error = original;
    }
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toBe("read_error");
    expect(result.message).toContain("data/bloqueado.json");
    expect(errors).toHaveLength(1);
    expect(String(errors[0]?.[0])).toContain("[documents]");
  });

  test("checkData reporta el documento con error read_error", async () => {
    if (isRoot) return;
    const report = await createDocumentsService(
      new FileDocumentRepository(tempDir),
    ).checkData();
    expect(report.total).toBe(1);
    expect(report.valid).toBe(0);
    expect(report.failures).toHaveLength(1);
    expect(report.failures[0]?.file).toBe("bloqueado.json");
    expect(report.failures[0]?.error).toBe("read_error");
  });
});

describe("documents.read-error · readdir con error distinto de ENOENT", () => {
  test("listSlugs relanza el error cuando readdir falla con EACCES", async () => {
    if (isRoot) return;
    const locked = await mkdtemp(path.join(os.tmpdir(), "dossier-doc-dir-"));
    try {
      await chmod(locked, 0o000);
      const repo = new FileDocumentRepository(locked);
      let thrown: unknown;
      try {
        await repo.listSlugs();
      } catch (error) {
        thrown = error;
      }
      expect(thrown).toBeDefined();
      expect(
        thrown instanceof Error && "code" in thrown && thrown.code === "EACCES",
      ).toBe(true);
    } finally {
      await chmod(locked, 0o700).catch(() => undefined);
      await rm(locked, { recursive: true, force: true });
    }
  });
});
