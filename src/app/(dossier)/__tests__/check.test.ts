import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { FileDocumentRepository } from "@/infrastructure/fs/FileDocumentRepository";
import { createDocumentsService } from "../services/documents-service";

function checkData(dataDir: string) {
  return createDocumentsService(
    new FileDocumentRepository(dataDir),
  ).checkData();
}

const validDocument = {
  schema: "dossier.v1",
  meta: {
    title: "Documento válido",
    subtitle: "Subtítulo de prueba",
    lang: "es",
    generated_at: "2026-11-30",
  },
  items: [
    { id: "a", title: "Ficha A" },
    { id: "b", title: "Ficha B" },
  ],
};

let tempDir: string;

beforeAll(async () => {
  tempDir = await mkdtemp(path.join(os.tmpdir(), "dossier-check-"));
  await writeFile(
    path.join(tempDir, "valido.json"),
    JSON.stringify(validDocument),
  );
  await writeFile(path.join(tempDir, "roto.json"), "{ no es json");
  await writeFile(
    path.join(tempDir, "invalido.json"),
    JSON.stringify({
      schema: "dossier.v2",
      meta: { title: "Sin idioma", generated_at: "2026-11-30" },
      items: [],
    }),
  );
  await writeFile(
    path.join(tempDir, "Roto.json"),
    JSON.stringify(validDocument),
  );
});
afterAll(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

describe("check.checkData · validaciones", () => {
  test("JSON válido reporta total, valid y el documento con título y fichas", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "dossier-check-ok-"));
    try {
      await writeFile(path.join(dir, "ok.json"), JSON.stringify(validDocument));
      const report = await checkData(dir);
      expect(report.total).toBe(1);
      expect(report.valid).toBe(1);
      expect(report.failures).toEqual([]);
      expect(report.documents).toEqual([
        { file: "ok.json", title: "Documento válido", items: 2 },
      ]);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  test("JSON roto da failure invalid_json con el archivo", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "dossier-check-json-"));
    try {
      await writeFile(path.join(dir, "roto.json"), "{ no es json");
      const report = await checkData(dir);
      expect(report.total).toBe(1);
      expect(report.valid).toBe(0);
      expect(report.failures).toHaveLength(1);
      const failure = report.failures[0];
      expect(failure?.file).toBe("roto.json");
      expect(failure?.error).toBe("invalid_json");
      expect(failure?.message ?? "").not.toBe("");
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  test("documento que no valida da invalid_document con issues con path y mensaje", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "dossier-check-doc-"));
    try {
      await writeFile(
        path.join(dir, "invalido.json"),
        JSON.stringify({
          schema: "dossier.v2",
          meta: { title: "Sin idioma", generated_at: "2026-11-30" },
          items: [],
        }),
      );
      await writeFile(
        path.join(dir, "version.json"),
        JSON.stringify({
          schema: "dossier.v9",
          meta: { title: "Versión desconocida", lang: "es" },
          items: [],
        }),
      );
      const report = await checkData(dir);
      expect(report.failures).toHaveLength(2);
      const failure = report.failures.find(
        (entry) => entry.file === "invalido.json",
      );
      expect(failure?.error).toBe("invalid_document");
      const issues = failure?.issues ?? [];
      expect(issues.length).toBeGreaterThan(0);
      for (const issue of issues) {
        expect(typeof issue.path).toBe("string");
        expect(issue.message).not.toBe("");
      }
      expect(issues.some((issue) => issue.path === "meta.lang")).toBe(true);

      const version = report.failures.find(
        (entry) => entry.file === "version.json",
      );
      expect(version?.error).toBe("invalid_document");
      const versionIssues = version?.issues ?? [];
      expect(versionIssues.some((issue) => issue.path === "schema")).toBe(true);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  test("nombre de archivo inválido da failure invalid_slug", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "dossier-check-slug-"));
    try {
      await writeFile(
        path.join(dir, "Roto.json"),
        JSON.stringify(validDocument),
      );
      const report = await checkData(dir);
      expect(report.total).toBe(1);
      expect(report.valid).toBe(0);
      expect(report.failures).toHaveLength(1);
      const failure = report.failures[0];
      expect(failure?.file).toBe("Roto.json");
      expect(failure?.error).toBe("invalid_slug");
      expect(failure?.message ?? "").toContain("minúsculas");
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  test("directorio inexistente o vacío da 0 documentos y sin fallas", async () => {
    const missing = path.join(tempDir, "no-existe");
    const missingReport = await checkData(missing);
    expect(missingReport).toEqual({
      total: 0,
      valid: 0,
      documents: [],
      failures: [],
    });

    const empty = await mkdtemp(path.join(os.tmpdir(), "dossier-check-empty-"));
    try {
      const emptyReport = await checkData(empty);
      expect(emptyReport).toEqual({
        total: 0,
        valid: 0,
        documents: [],
        failures: [],
      });
    } finally {
      await rm(empty, { recursive: true, force: true });
    }
  });

  test("un fallo no impide reportar los demás documentos", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "dossier-check-mix-"));
    try {
      await writeFile(
        path.join(dir, "a-ok.json"),
        JSON.stringify(validDocument),
      );
      await writeFile(path.join(dir, "b-roto.json"), "{ roto");
      await writeFile(
        path.join(dir, "Malo.json"),
        JSON.stringify(validDocument),
      );
      await mkdir(path.join(dir, "no-json.txt"), { recursive: true });
      await writeFile(path.join(dir, "notas.txt"), "texto");

      const report = await checkData(dir);
      expect(report.total).toBe(3);
      expect(report.valid).toBe(1);
      expect(report.documents.map((entry) => entry.file)).toEqual([
        "a-ok.json",
      ]);
      expect(report.failures.map((failure) => failure.file)).toEqual([
        "b-roto.json",
        "Malo.json",
      ]);
      expect(report.failures.map((failure) => failure.error)).toEqual([
        "invalid_json",
        "invalid_slug",
      ]);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe("check.checkData · extensiones faltantes", () => {
  const v2WithExtension = {
    schema: "dossier.v2",
    meta: { title: "Con extensión", lang: "es", generated_at: "2026-11-30" },
    items: [{ id: "a", title: "Ficha A", extension: "grafico" }],
    extensions: [
      { id: "grafico", title: "Gráfico", src: "grafico", kind: "embed" },
    ],
  };

  test("una extensión con archivo existente deja el documento válido", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "dossier-check-ext-ok-"));
    try {
      await writeFile(
        path.join(dir, "con-extension.json"),
        JSON.stringify(v2WithExtension),
      );
      const report = await createDocumentsService(
        new FileDocumentRepository(dir),
        { extensionExists: () => true },
      ).checkData();
      expect(report.total).toBe(1);
      expect(report.valid).toBe(1);
      expect(report.failures).toEqual([]);
      expect(report.documents.map((entry) => entry.file)).toEqual([
        "con-extension.json",
      ]);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  test("una extensión sin archivo da failure missing_extension con path", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "dossier-check-ext-ko-"));
    try {
      await writeFile(
        path.join(dir, "con-extension.json"),
        JSON.stringify(v2WithExtension),
      );
      const report = await createDocumentsService(
        new FileDocumentRepository(dir),
        { extensionExists: () => false },
      ).checkData();
      expect(report.total).toBe(1);
      expect(report.valid).toBe(0);
      expect(report.documents).toEqual([]);
      expect(report.failures).toHaveLength(1);
      const failure = report.failures[0];
      expect(failure?.file).toBe("con-extension.json");
      expect(failure?.error).toBe("missing_extension");
      expect(failure?.message ?? "").toContain("extensions/grafico.html");
      const issues = failure?.issues ?? [];
      expect(issues).toHaveLength(1);
      expect(issues[0]?.path).toBe("extensions.grafico.src");
      expect(issues[0]?.message ?? "").toContain("extensions/grafico.html");
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  test("sin extensionExists el documento con extensiones sigue válido", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "dossier-check-ext-sin-"));
    try {
      await writeFile(
        path.join(dir, "con-extension.json"),
        JSON.stringify(v2WithExtension),
      );
      const report = await checkData(dir);
      expect(report.valid).toBe(1);
      expect(report.failures).toEqual([]);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  test("dos anexos faltantes dan una sola failure con dos issues", async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "dossier-check-ext-dos-"));
    try {
      await writeFile(
        path.join(dir, "con-dos-extension.json"),
        JSON.stringify({
          schema: "dossier.v2",
          meta: {
            title: "Con dos anexos",
            lang: "es",
            generated_at: "2026-11-30",
          },
          items: [{ id: "a", title: "Ficha A", extension: "uno" }],
          extensions: [
            { id: "uno", title: "Uno", src: "uno", kind: "embed" },
            { id: "dos", title: "Dos", src: "dos", kind: "link" },
          ],
        }),
      );
      const report = await createDocumentsService(
        new FileDocumentRepository(dir),
        { extensionExists: () => false },
      ).checkData();
      expect(report.total).toBe(1);
      expect(report.valid).toBe(0);
      expect(report.documents).toEqual([]);
      expect(report.failures).toHaveLength(1);
      const failure = report.failures[0];
      expect(failure?.file).toBe("con-dos-extension.json");
      expect(failure?.error).toBe("missing_extension");
      expect(failure?.message ?? "").toContain("extensions/uno.html");
      expect(failure?.message ?? "").toContain("extensions/dos.html");
      const issues = failure?.issues ?? [];
      expect(issues).toHaveLength(2);
      expect(issues.map((issue) => issue.path)).toEqual([
        "extensions.uno.src",
        "extensions.dos.src",
      ]);
      expect(report.total).toBe(report.valid + report.failures.length);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe("check.checkData · directorio compartido", () => {
  test("reporta válidos y fallas del mismo directorio sin cortarse", async () => {
    const report = await checkData(tempDir);
    expect(report.total).toBe(4);
    expect(report.valid).toBe(1);
    expect(report.documents.map((entry) => entry.file)).toEqual([
      "valido.json",
    ]);
    expect(report.failures).toHaveLength(3);
    expect(report.failures.map((failure) => failure.file).sort()).toEqual([
      "Roto.json",
      "invalido.json",
      "roto.json",
    ]);
    expect(report.total).toBe(report.valid + report.failures.length);
  });
});
