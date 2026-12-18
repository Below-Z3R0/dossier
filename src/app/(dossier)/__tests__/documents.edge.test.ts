import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { symlinkSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { FileDocumentRepository } from "@/infrastructure/fs/FileDocumentRepository";
import { isValidSlug } from "@/utilities/slug";
import { createDocumentsService } from "../services/documents-service";

function serviceFor(dataDir: string) {
  return createDocumentsService(new FileDocumentRepository(dataDir));
}

const validDocument = {
  schema: "dossier.v1",
  meta: {
    title: "Documento válido",
    lang: "es",
    generated_at: "2026-11-30",
  },
  items: [{ id: "a", title: "Ficha A" }],
};

let tempDir: string;

beforeAll(async () => {
  tempDir = await mkdtemp(path.join(os.tmpdir(), "dossier-edge-"));
  await writeFile(
    path.join(tempDir, "valido.json"),
    JSON.stringify(validDocument),
  );
  await writeFile(
    path.join(tempDir, "constructor.json"),
    JSON.stringify(validDocument),
  );
  await writeFile(
    path.join(tempDir, "invalido.json"),
    JSON.stringify({
      schema: "dossier.v1",
      meta: { title: "Sin idioma", generated_at: "2026-11-30" },
      items: [],
    }),
  );
  await writeFile(path.join(tempDir, "roto.json"), "{ no es json");
  await writeFile(path.join(tempDir, "vacio.json"), "");
  await writeFile(
    path.join(tempDir, "bom.json"),
    `\uFEFF${JSON.stringify(validDocument)}`,
  );
  await writeFile(path.join(tempDir, "basura.json"), "null");
  await writeFile(path.join(tempDir, "array.json"), "[]");
  await writeFile(
    path.join(tempDir, "lead.json"),
    `\n\t  ${JSON.stringify(validDocument)}`,
  );
  await writeFile(path.join(tempDir, "notas.txt"), "no es json");
  await writeFile(
    path.join(tempDir, "mayuscula.JSON"),
    JSON.stringify(validDocument),
  );
  await writeFile(
    path.join(tempDir, "a.b.json"),
    JSON.stringify(validDocument),
  );
  await writeFile(
    path.join(tempDir, ".oculto.json"),
    JSON.stringify(validDocument),
  );
  await mkdir(path.join(tempDir, "sub.json"));
  await writeFile(
    path.join(tempDir, "sub.json", "dentro.json"),
    JSON.stringify(validDocument),
  );
  await mkdir(path.join(tempDir, "profundo.json"));
});

afterAll(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

describe("documents.edge · slugs hostiles", () => {
  test("rechaza slugs con traversal, mayúsculas, guión bajo, punto, barra o null byte", async () => {
    const hostile = [
      "..",
      "../x",
      "..%2fx",
      "%2e%2e",
      "A",
      "a_b",
      "a/b",
      "a\\b",
      ".json",
      "a.json",
      "a..b",
      "",
      " dossier-demo",
      "dossier-demo ",
      "dossier demo",
      "__proto__",
      "a\u0000b",
      "a?b",
    ];
    for (const slug of hostile) {
      const result = await serviceFor(tempDir).readDocument(slug);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error).toBe("invalid_slug");
    }
  });

  test("slug 'constructor' y '__proto__.json' no contaminan el listado ni el mapa", async () => {
    const okResult = await serviceFor(tempDir).readDocument("constructor");
    expect(okResult.ok).toBe(true);
    const listed = await serviceFor(tempDir).listDocuments();
    expect(listed.map((entry) => entry.slug)).not.toContain("__proto__");
    expect(listed.map((entry) => entry.slug)).toContain("constructor");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("readDocument con dataDir inexistente devuelve not_found", async () => {
    const result = await serviceFor(
      path.join(tempDir, "no-existe"),
    ).readDocument("valido");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBe("not_found");
  });
});

describe("documents.edge · JSON hostil", () => {
  test("JSON con BOM se rechaza como invalid_json (limitación: no se limpia el BOM)", async () => {
    const result = await serviceFor(tempDir).readDocument("bom");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBe("invalid_json");
  });

  test("archivo vacío, basura y no-JSON dan invalid_json", async () => {
    for (const slug of ["vacio", "roto"]) {
      const result = await serviceFor(tempDir).readDocument(slug);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error).toBe("invalid_json");
    }
  });

  test("JSON válido con null, array en raíz o {} da invalid_document con issues", async () => {
    for (const slug of ["basura", "array", "invalido"]) {
      const result = await serviceFor(tempDir).readDocument(slug);
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.error).toBe("invalid_document");
        expect(result.issues?.length ?? 0).toBeGreaterThan(0);
      }
    }
  });

  test("documento inválido reporta el path del issue", async () => {
    const result = await serviceFor(tempDir).readDocument("invalido");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues?.some((issue) => issue.path === "meta.lang")).toBe(
        true,
      );
    }
  });

  test("JSON válido con espacios y tabs al inicio se acepta", async () => {
    const result = await serviceFor(tempDir).readDocument("lead");
    expect(result.ok).toBe(true);
  });

  test("directorio con nombre .json da error de lectura en vez de lanzar EISDIR", async () => {
    // BUG documents.ts:43-52: readFile lanza EISDIR (no es ENOENT) y se re-propaga; /d/profundo daría 500
    const result = await serviceFor(tempDir).readDocument("profundo");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBe("not_found");
  });
});

describe("documents.edge · listDocuments", () => {
  test("ignora no-JSON, subdirectorios y .JSON, y muestra slugs inválidos con error", async () => {
    const listed = await serviceFor(tempDir).listDocuments();
    const slugs = listed.map((entry) => entry.slug);
    expect(slugs).not.toContain("notas");
    expect(slugs).not.toContain("mayuscula");
    expect(slugs).not.toContain("sub");
    expect(slugs).not.toContain("profundo");
    for (const slug of [
      "array",
      "basura",
      "bom",
      "constructor",
      "invalido",
      "lead",
      "roto",
      "vacio",
      "valido",
      ".oculto",
      "a.b",
    ]) {
      expect(slugs).toContain(slug);
    }
    const oculto = listed.find((entry) => entry.slug === ".oculto");
    expect(oculto?.ok).toBe(false);
    if (oculto && !oculto.ok) {
      expect(oculto.error).toBe("invalid_slug");
      expect(oculto.message ?? "").toContain("minúsculas");
    }
    const conPunto = listed.find((entry) => entry.slug === "a.b");
    expect(conPunto?.ok).toBe(false);
    if (conPunto && !conPunto.ok) {
      expect(conPunto.error).toBe("invalid_slug");
    }
  });

  test("mezcla válidos e inválidos reportando error por entrada", async () => {
    const listed = await serviceFor(tempDir).listDocuments();
    const bySlug = new Map(listed.map((entry) => [entry.slug, entry]));
    expect(bySlug.get("valido")?.ok).toBe(true);
    expect(bySlug.get("constructor")?.ok).toBe(true);
    expect(bySlug.get("lead")?.ok).toBe(true);
    expect(bySlug.get("invalido")?.ok).toBe(false);
    expect(bySlug.get("roto")?.ok).toBe(false);
    expect(bySlug.get("bom")?.ok).toBe(false);
    expect(bySlug.get("vacio")?.ok).toBe(false);
    expect(bySlug.get("array")?.ok).toBe(false);
    expect(bySlug.get("basura")?.ok).toBe(false);
    const invalido = bySlug.get("invalido");
    if (invalido && !invalido.ok) {
      expect(invalido.error).toBe("invalid_document");
      expect(invalido.message ?? "").toContain("dossier.v1");
    }
    const roto = bySlug.get("roto");
    if (roto && !roto.ok) expect(roto.error).toBe("invalid_json");
  });

  test("un documento válido incluye el documento parseado completo", async () => {
    const listed = await serviceFor(tempDir).listDocuments();
    const valido = listed.find((entry) => entry.slug === "valido");
    expect(valido?.ok).toBe(true);
    if (valido?.ok) {
      expect(valido.document.meta.title).toBe("Documento válido");
      expect(valido.document.items).toHaveLength(1);
    }
  });

  test("listDocuments con directorio inexistente devuelve []", async () => {
    expect(
      await serviceFor(path.join(tempDir, "no-existe")).listDocuments(),
    ).toEqual([]);
  });
});

describe("documents.edge · exists, has y listSlugs con nombres raros", () => {
  let root: string;
  let weirdDir: string;
  let weirdRepo: FileDocumentRepository;

  beforeAll(async () => {
    root = await mkdtemp(path.join(os.tmpdir(), "dossier-weird-"));
    weirdDir = path.join(root, "data");
    await mkdir(weirdDir);
    await writeFile(
      path.join(root, "fuera.json"),
      JSON.stringify(validDocument),
    );
    for (const name of [
      ".json",
      "..json",
      "Mayus.json",
      "a.b.json",
      "con_underscore.json",
      "roto.json",
      "valido.json",
    ]) {
      await writeFile(
        path.join(weirdDir, name),
        name === "roto.json" ? "{ roto" : JSON.stringify(validDocument),
      );
    }
    await writeFile(
      path.join(weirdDir, "raro.JSON"),
      JSON.stringify(validDocument),
    );
    await writeFile(path.join(weirdDir, "notas.txt"), "texto");
    await mkdir(path.join(weirdDir, "sub.json"));
    weirdRepo = new FileDocumentRepository(weirdDir);
  });

  afterAll(async () => {
    await rm(root, { recursive: true, force: true });
  });

  test("listSlugs incluye mayúsculas, guión bajo, puntos y ..json; ignora .JSON, dirs y .txt", async () => {
    const slugs = await weirdRepo.listSlugs();
    expect(new Set(slugs)).toEqual(
      new Set(["", ".", "Mayus", "a.b", "con_underscore", "roto", "valido"]),
    );
    expect(slugs).not.toContain("raro");
    expect(slugs).not.toContain("sub");
    expect(slugs).not.toContain("notas");
  });

  test("exists solo acepta slugs válidos con archivo real .json; inválidos, .JSON y dirs dan false", () => {
    for (const slug of ["valido", "roto"]) {
      expect(weirdRepo.exists(slug)).toBe(true);
    }
    for (const slug of [
      "Mayus",
      "a.b",
      "con_underscore",
      "raro",
      "sub",
      "notas",
      "no-existe",
    ]) {
      expect(weirdRepo.exists(slug)).toBe(false);
    }
  });

  test("exists('') es false aunque exista data/.json: el adapter valida el slug", () => {
    const service = createDocumentsService(weirdRepo);
    expect(weirdRepo.exists("")).toBe(false);
    expect(service.has("")).toBe(false);
  });

  test("exists('../fuera') es false: el adapter no sale del dataDir", async () => {
    expect(weirdRepo.exists("../fuera")).toBe(false);
    expect(await weirdRepo.readRaw("../fuera")).toEqual({
      ok: false,
      error: "not_found",
    });
    const service = createDocumentsService(weirdRepo);
    expect(service.has("../fuera")).toBe(false);
  });

  test("has es coherente con isValidSlug && exists para slugs listados y hostiles", async () => {
    const service = createDocumentsService(weirdRepo);
    const hostile = [
      "..",
      "../x",
      "..%2fx",
      "%2e%2e",
      "A",
      "a_b",
      "a/b",
      "a\\b",
      "",
      " dossier-demo",
      "dossier-demo ",
      "__proto__",
      "a\u0000b",
      "a?b",
    ];
    const slugs = [...(await weirdRepo.listSlugs()), ...hostile];
    for (const slug of slugs) {
      expect(service.has(slug)).toBe(
        isValidSlug(slug) && weirdRepo.exists(slug),
      );
    }
  });

  test("has devuelve true para archivo con JSON roto (no lee contenido)", () => {
    const service = createDocumentsService(weirdRepo);
    expect(service.has("roto")).toBe(true);
  });

  test("listSlugs con dataDir inexistente devuelve []", async () => {
    const missing = new FileDocumentRepository(path.join(root, "no-existe"));
    expect(await missing.listSlugs()).toEqual([]);
    expect(missing.exists("valido")).toBe(false);
  });
});

describe("documents.edge · symlinks rechazados por politica unica", () => {
  let symDir: string;
  let symRepo: FileDocumentRepository;

  beforeAll(async () => {
    symDir = await mkdtemp(path.join(os.tmpdir(), "dossier-symlink-"));
    await writeFile(
      path.join(symDir, "valido.json"),
      JSON.stringify(validDocument),
    );
    symRepo = new FileDocumentRepository(symDir);
  });

  afterAll(async () => {
    await rm(symDir, { recursive: true, force: true });
  });

  test("listSlugs no lo lista, exists false y readRaw not_found", async () => {
    let linked = false;
    try {
      symlinkSync(
        path.join(symDir, "valido.json"),
        path.join(symDir, "enlace.json"),
      );
      linked = true;
    } catch {
      linked = false;
    }
    if (!linked) {
      console.log("symlink no soportado por el SO: test omitido");
      return;
    }

    const slugs = await symRepo.listSlugs();
    expect(slugs).toContain("valido");
    expect(slugs).not.toContain("enlace");
    expect(symRepo.exists("enlace")).toBe(false);
    expect(await symRepo.readRaw("enlace")).toEqual({
      ok: false,
      error: "not_found",
    });
  });
});
