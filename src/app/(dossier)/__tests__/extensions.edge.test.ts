import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { FileExtensionRepository } from "@/infrastructure/fs/FileExtensionRepository";
import { GET } from "../e/[file]/route";
import { createDocumentsService } from "../services/documents-service";

let tempDir: string;

beforeAll(async () => {
  tempDir = await mkdtemp(path.join(os.tmpdir(), "dossier-ext-edge-"));
  await writeFile(
    path.join(tempDir, "grafico.html"),
    "<!doctype html><html><body>Grafico</body></html>",
  );
  await mkdir(path.join(tempDir, "carpeta.html"));
});

afterAll(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

function repository(): FileExtensionRepository {
  return new FileExtensionRepository(tempDir);
}

describe("extensions.edge · src inválidos en FileExtensionRepository", () => {
  test("un src con mayúsculas no existe", async () => {
    const repo = repository();
    expect(repo.exists("Grafico")).toBe(false);
    expect(await repo.readHtml("Grafico")).toEqual({
      ok: false,
      error: "not_found",
    });
  });

  test("un src con punto no existe", async () => {
    const repo = repository();
    expect(repo.exists("a.b")).toBe(false);
    expect(await repo.readHtml("a.b")).toEqual({
      ok: false,
      error: "not_found",
    });
  });

  test("un src con guion bajo no existe", async () => {
    const repo = repository();
    expect(repo.exists("a_b")).toBe(false);
    expect(await repo.readHtml("a_b")).toEqual({
      ok: false,
      error: "not_found",
    });
  });

  test("un src vacío no existe", async () => {
    const repo = repository();
    expect(repo.exists("")).toBe(false);
    expect(await repo.readHtml("")).toEqual({
      ok: false,
      error: "not_found",
    });
  });

  test("un src con espacios no existe", async () => {
    const repo = repository();
    expect(repo.exists("a b")).toBe(false);
    expect(await repo.readHtml("a b")).toEqual({
      ok: false,
      error: "not_found",
    });
  });

  test("un src codificado en porcentaje no existe", async () => {
    const repo = repository();
    expect(repo.exists("%2e%2e")).toBe(false);
    expect(await repo.readHtml("%2e%2e")).toEqual({
      ok: false,
      error: "not_found",
    });
  });

  test("un src con barra no existe", async () => {
    const repo = repository();
    expect(repo.exists("a/b")).toBe(false);
    expect(await repo.readHtml("a/b")).toEqual({
      ok: false,
      error: "not_found",
    });
  });

  test("exists coincide con readHtml en cada src", async () => {
    const repo = repository();
    for (const src of [
      "grafico",
      "Grafico",
      "a.b",
      "a_b",
      "",
      "a b",
      "%2e%2e",
      "a/b",
      "no-existe",
      "carpeta",
    ]) {
      const result = await repo.readHtml(src);
      const exists = repo.exists(src);
      expect(exists).toBe(result.ok);
    }
  });

  test("un symlink no existe", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "dossier-ext-edge-link-"));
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
      const repo = new FileExtensionRepository(dir);
      expect(repo.exists("enlace")).toBe(false);
      expect(await repo.readHtml("enlace")).toEqual({
        ok: false,
        error: "not_found",
      });
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  test("un directorio con nombre .html no existe", async () => {
    const repo = repository();
    expect(repo.exists("carpeta")).toBe(false);
    expect(await repo.readHtml("carpeta")).toEqual({
      ok: false,
      error: "not_found",
    });
  });
});

async function request(file: string): Promise<Response> {
  return GET(new Request(`http://localhost/e/${file}`), {
    params: Promise.resolve({ file }),
  });
}

describe("extensions.edge · ruta /e/[file]", () => {
  test("el anexo real se sirve con las cabeceras de aislamiento exactas", async () => {
    const response = await request("demo-mapa.html");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe(
      "text/html; charset=utf-8",
    );
    expect(response.headers.get("content-security-policy")).toBe(
      "sandbox allow-scripts allow-popups allow-forms; frame-ancestors 'self'",
    );
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
  });

  test("un archivo inexistente responde 404", async () => {
    expect((await request("nope.html")).status).toBe(404);
  });

  test("un traversal con puntos responde 404", async () => {
    expect((await request("../demo-mapa.html")).status).toBe(404);
  });

  test("un traversal codificado responde 404", async () => {
    expect((await request("..%2Fdemo-mapa.html")).status).toBe(404);
  });

  test("un nombre con mayúsculas responde 404", async () => {
    expect((await request("Demo-mapa.html")).status).toBe(404);
  });

  test("una extensión distinta de .html responde 404", async () => {
    expect((await request("demo-mapa.txt")).status).toBe(404);
  });

  test("un nombre con null byte responde 404", async () => {
    expect((await request("demo-mapa.html%00.txt")).status).toBe(404);
  });

  test("un nombre vacío responde 404", async () => {
    expect((await request(".html")).status).toBe(404);
  });
});

type StubDocument = {
  schema: string;
  meta: Record<string, unknown>;
  items: { id: string; title: string }[];
  views: { id: string; mode: string }[];
  extensions?: { id: string; title: string; src: string; kind: string }[];
};

function stubRepository(docs: Record<string, StubDocument>) {
  return {
    listSlugs: async () => Object.keys(docs),
    readRaw: async (slug: string) => {
      const doc = docs[slug];
      if (!doc) return { ok: false as const, error: "not_found" as const };
      return { ok: true as const, raw: JSON.stringify(doc) };
    },
    exists: () => true,
  };
}

const baseMeta = { title: "Documento", lang: "es", generated_at: "2026-11-30" };

describe("extensions.edge · checkData con anexos faltantes", () => {
  test("dos documentos con anexo faltante dan dos failures, una por documento", async () => {
    const service = createDocumentsService(
      stubRepository({
        "a-ok": {
          schema: "dossier.v2",
          meta: baseMeta,
          items: [{ id: "x", title: "X" }],
          views: [{ id: "f", mode: "cards" }],
        },
        "b-falta": {
          schema: "dossier.v2",
          meta: baseMeta,
          items: [{ id: "x", title: "X" }],
          views: [{ id: "f", mode: "cards" }],
          extensions: [
            { id: "g", title: "G", src: "no-existe", kind: "embed" },
          ],
        },
        "c-falta": {
          schema: "dossier.v2",
          meta: baseMeta,
          items: [{ id: "x", title: "X" }],
          views: [{ id: "f", mode: "cards" }],
          extensions: [
            { id: "g1", title: "G1", src: "no-1", kind: "embed" },
            { id: "g2", title: "G2", src: "no-2", kind: "embed" },
          ],
        },
      }),
      { extensionExists: () => false },
    );

    const report = await service.checkData();
    expect(report.total).toBe(3);
    expect(report.valid).toBe(1);
    expect(report.failures).toHaveLength(2);
    expect(report.total).toBe(report.valid + report.failures.length);
    expect(report.failures.map((failure) => failure.file)).toEqual([
      "b-falta.json",
      "c-falta.json",
    ]);
    expect(
      report.failures.every((failure) => failure.error === "missing_extension"),
    ).toBe(true);
    expect(report.failures[0]?.issues?.[0]?.path).toBe("extensions.g.src");
    expect(report.failures[1]?.issues?.map((issue) => issue.path)).toEqual([
      "extensions.g1.src",
      "extensions.g2.src",
    ]);
  });

  test("sin extensionExists los documentos con extensiones siguen siendo válidos", async () => {
    const service = createDocumentsService(
      stubRepository({
        "b-falta": {
          schema: "dossier.v2",
          meta: baseMeta,
          items: [{ id: "x", title: "X" }],
          views: [{ id: "f", mode: "cards" }],
          extensions: [
            { id: "g", title: "G", src: "no-existe", kind: "embed" },
          ],
        },
      }),
    );
    const report = await service.checkData();
    expect(report.total).toBe(1);
    expect(report.valid).toBe(1);
    expect(report.failures).toEqual([]);
  });
});
