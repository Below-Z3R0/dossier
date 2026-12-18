import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { FileDocumentRepository } from "@/infrastructure/fs/FileDocumentRepository";
import { isValidSlug } from "@/utilities/slug";
import type { DocumentRepository } from "../ports/document-repository";
import { createDocumentsService } from "../services/documents-service";

const validDocument = {
  schema: "dossier.v1",
  meta: { title: "Documento válido", lang: "es", generated_at: "2026-11-30" },
  items: [{ id: "a", title: "Ficha A" }],
};

let tempDir: string;
let repo: FileDocumentRepository;

beforeAll(async () => {
  tempDir = await mkdtemp(path.join(os.tmpdir(), "dossier-exists-"));
  await writeFile(
    path.join(tempDir, "valido.json"),
    JSON.stringify(validDocument),
  );
  await writeFile(path.join(tempDir, "roto.json"), "{ no es json");
  await writeFile(
    path.join(tempDir, "a.b.json"),
    JSON.stringify(validDocument),
  );
  await writeFile(
    path.join(tempDir, "mayuscula.JSON"),
    JSON.stringify(validDocument),
  );
  await mkdir(path.join(tempDir, "sub.json"));
  await writeFile(
    path.join(tempDir, "sub.json", "dentro.json"),
    JSON.stringify(validDocument),
  );
  repo = new FileDocumentRepository(tempDir);
});

afterAll(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

describe("exists · FileDocumentRepository", () => {
  test("true para un archivo .json existente", () => {
    expect(repo.exists("valido")).toBe(true);
  });

  test("false para un archivo inexistente", () => {
    expect(repo.exists("no-existe")).toBe(false);
  });

  test("false cuando <slug>.json es un directorio", () => {
    expect(repo.exists("sub")).toBe(false);
  });

  test("coincide con la extensión exacta .json (ignora .JSON)", () => {
    expect(repo.exists("mayuscula")).toBe(false);
  });

  test("devuelve boolean y no lanza con slugs inválidos", () => {
    const hostile = [
      "..",
      "../x",
      "/",
      "a/b",
      "A",
      "a_b",
      "",
      "%2e%2e",
      "a\u0000b",
      "__proto__",
    ];
    for (const slug of hostile) {
      const result = repo.exists(slug);
      expect(typeof result).toBe("boolean");
    }
  });

  test("false para traversal, mayúsculas, vacío, %2e%2e y null byte sin archivo real", () => {
    for (const slug of ["..", "A", "", "%2e%2e", "a\u0000b", "no-existe"]) {
      expect(repo.exists(slug)).toBe(false);
    }
  });

  test("false cuando <slug>.json es un archivo fuera del dataDir (traversal directo no resuelve a .json interno)", () => {
    expect(repo.exists(path.join("..", "valido"))).toBe(false);
  });
});

describe("has · documentsService", () => {
  test("true solo si el slug es válido y el archivo existe", () => {
    const service = createDocumentsService(repo);
    expect(service.has("valido")).toBe(true);
    expect(service.has("no-existe")).toBe(false);
    expect(service.has("sub")).toBe(false);
    expect(service.has("a.b")).toBe(false);
    expect(service.has("mayuscula")).toBe(false);
  });

  test("es coherente con isValidSlug para todos los slugs del directorio y hostiles", async () => {
    const service = createDocumentsService(repo);
    const slugs = new Set([
      ...(await repo.listSlugs()),
      "..",
      "../x",
      "/",
      "a/b",
      "A",
      "a_b",
      "",
      "%2e%2e",
      "a\u0000b",
      "__proto__",
      "valido",
      "no-existe",
    ]);
    for (const slug of slugs) {
      expect(service.has(slug)).toBe(isValidSlug(slug) && repo.exists(slug));
    }
  });

  test("no llama exists con slugs inválidos (cortocircuito de isValidSlug)", () => {
    const calls: string[] = [];
    const spy: DocumentRepository = {
      listSlugs: async () => [],
      readRaw: async () => ({ ok: false, error: "not_found" }),
      exists: (slug) => {
        calls.push(slug);
        return true;
      },
    };
    const service = createDocumentsService(spy);
    const invalid = ["..", "A", "a_b", "", "%2e%2e", "a\u0000b", "a/b"];
    for (const slug of invalid) expect(service.has(slug)).toBe(false);
    expect(calls).toEqual([]);
    expect(service.has("valido")).toBe(true);
    expect(calls).toEqual(["valido"]);
  });

  test("has no lee el contenido ni lista el directorio", async () => {
    let readCalls = 0;
    let listCalls = 0;
    const spy: DocumentRepository = {
      listSlugs: async () => {
        listCalls += 1;
        return [];
      },
      readRaw: async () => {
        readCalls += 1;
        return { ok: false, error: "not_found" };
      },
      exists: () => true,
    };
    const service = createDocumentsService(spy);
    expect(service.has("valido")).toBe(true);
    expect(readCalls).toBe(0);
    expect(listCalls).toBe(0);
  });

  test("has responde true para un JSON inválido (no valida contenido)", () => {
    const service = createDocumentsService(repo);
    expect(service.has("roto")).toBe(true);
  });

  test("has sin archivo (dataDir inexistente) es false sin lanzar", () => {
    const missing = createDocumentsService(
      new FileDocumentRepository(path.join(tempDir, "no-existe")),
    );
    expect(missing.has("valido")).toBe(false);
  });
});
