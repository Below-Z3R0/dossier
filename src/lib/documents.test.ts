import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { listDocuments, readDocument } from "./documents";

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
    const result = await readDocument("dossier-demo");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.document.items).toHaveLength(8);
    }
  });

  test("rechaza slug inválido y path traversal", async () => {
    for (const slug of ["../secreto", "a/b", "Mayuscula", "con espacio", ""]) {
      const result = await readDocument(slug, tempDir);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error).toBe("invalid_slug");
    }
  });

  test("archivo inexistente devuelve not_found", async () => {
    const result = await readDocument("no-existe", tempDir);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBe("not_found");
  });

  test("JSON roto devuelve invalid_json", async () => {
    const result = await readDocument("roto", tempDir);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBe("invalid_json");
  });

  test("documento que no valida devuelve issues", async () => {
    const result = await readDocument("invalido", tempDir);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe("invalid_document");
      expect(result.issues?.length ?? 0).toBeGreaterThan(0);
    }
  });

  test("lee un documento válido del directorio temporal", async () => {
    const result = await readDocument("valido", tempDir);
    expect(result.ok).toBe(true);
    if (result.ok)
      expect(result.document.meta.title).toBe("Documento temporal");
  });
});

describe("listDocuments", () => {
  test("ordena por slug y reporta válidos e inválidos", async () => {
    const listed = await listDocuments(tempDir);
    expect(listed.map((entry) => entry.slug)).toEqual([
      "invalido",
      "roto",
      "valido",
    ]);
    expect(listed.filter((entry) => entry.ok)).toHaveLength(1);
    expect(listed.filter((entry) => !entry.ok)).toHaveLength(2);
  });

  test("directorio inexistente devuelve lista vacía", async () => {
    const listed = await listDocuments(path.join(tempDir, "no-existe"));
    expect(listed).toEqual([]);
  });
});
