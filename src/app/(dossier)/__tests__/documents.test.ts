import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { FileDocumentRepository } from "@/infrastructure/fs/FileDocumentRepository";
import { createDocumentsService } from "../services/documents-service";

function serviceFor(dataDir: string) {
  return createDocumentsService(new FileDocumentRepository(dataDir));
}

let tempDir: string;

beforeAll(async () => {
  tempDir = await mkdtemp(path.join(os.tmpdir(), "dossier-test-"));
  await writeFile(
    path.join(tempDir, "valido.json"),
    JSON.stringify({
      schema: "dossier.v1",
      meta: {
        title: "Documento temporal",
        lang: "es",
        generated_at: "2026-12-01",
      },
      items: [{ id: "a", title: "Ficha A" }],
    }),
  );
  await writeFile(path.join(tempDir, "roto.json"), "{ no es json");
  await writeFile(
    path.join(tempDir, "invalido.json"),
    JSON.stringify({
      schema: "dossier.v1",
      meta: { title: "Incompleto" },
      items: [],
    }),
  );
});

afterAll(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

describe("readDocument", () => {
  test("lee el documento demo de data/", async () => {
    const result = await serviceFor(
      path.join(process.cwd(), "data"),
    ).readDocument("dossier-demo");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.document.items).toHaveLength(8);
    }
  });

  test("rechaza slug inválido y path traversal", async () => {
    for (const slug of ["../secreto", "a/b", "Mayuscula", "con espacio", ""]) {
      const result = await serviceFor(tempDir).readDocument(slug);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error).toBe("invalid_slug");
    }
  });

  test("archivo inexistente devuelve not_found", async () => {
    const result = await serviceFor(tempDir).readDocument("no-existe");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBe("not_found");
  });

  test("JSON roto devuelve invalid_json", async () => {
    const result = await serviceFor(tempDir).readDocument("roto");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBe("invalid_json");
  });

  test("documento que no valida devuelve issues", async () => {
    const result = await serviceFor(tempDir).readDocument("invalido");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe("invalid_document");
      expect(result.issues?.length ?? 0).toBeGreaterThan(0);
    }
  });

  test("lee un documento válido del directorio temporal", async () => {
    const result = await serviceFor(tempDir).readDocument("valido");
    expect(result.ok).toBe(true);
    if (result.ok)
      expect(result.document.meta.title).toBe("Documento temporal");
  });
});

describe("listDocuments", () => {
  test("ordena por slug y reporta válidos e inválidos", async () => {
    const listed = await serviceFor(tempDir).listDocuments();
    expect(listed.map((entry) => entry.slug)).toEqual([
      "invalido",
      "roto",
      "valido",
    ]);
    expect(listed.filter((entry) => entry.ok)).toHaveLength(1);
    expect(listed.filter((entry) => !entry.ok)).toHaveLength(2);
  });

  test("directorio inexistente devuelve lista vacía", async () => {
    const listed = await serviceFor(
      path.join(tempDir, "no-existe"),
    ).listDocuments();
    expect(listed).toEqual([]);
  });
});
