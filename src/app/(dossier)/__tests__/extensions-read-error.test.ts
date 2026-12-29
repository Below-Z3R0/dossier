// Rama read_error de anexos: EACCES en el adapter, 500 y log [extensions] en la ruta.

import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { chmod, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { FileExtensionRepository } from "@/infrastructure/fs/FileExtensionRepository";
import { createExtensionsService } from "../services/extensions-service";

const routePath = path.join(
  process.cwd(),
  "src/app/(dossier)/e/[file]/route.ts",
);

let tempDir: string;
let blockedFile: string;

const isRoot = typeof process.getuid === "function" && process.getuid() === 0;

beforeAll(async () => {
  tempDir = await mkdtemp(path.join(os.tmpdir(), "dossier-ext-error-"));
  blockedFile = path.join(tempDir, "bloqueado.html");
  await writeFile(blockedFile, "<p>secreto</p>");
  await chmod(blockedFile, 0o000);
});

afterAll(async () => {
  if (blockedFile) await chmod(blockedFile, 0o600).catch(() => undefined);
  if (tempDir) await rm(tempDir, { recursive: true, force: true });
});

describe("extensions.read-error · adapter", () => {
  test("un archivo sin permiso de lectura devuelve read_error con detalle", async () => {
    if (isRoot) return;
    const repo = new FileExtensionRepository(tempDir);
    const result = await repo.readHtml("bloqueado");
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toBe("read_error");
    if (result.error !== "read_error") return;
    expect(result.detail.length).toBeGreaterThan(0);
    expect(result.detail).toContain("EACCES");
  });

  test("exists sigue siendo true con el archivo sin permiso de lectura", async () => {
    if (isRoot) return;
    const repo = new FileExtensionRepository(tempDir);
    expect(repo.exists("bloqueado")).toBe(true);
  });

  test("el service propaga read_error sin convertirlo en not_found", async () => {
    if (isRoot) return;
    const service = createExtensionsService(
      new FileExtensionRepository(tempDir),
    );
    const result = await service.read("bloqueado");
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toBe("read_error");
  });

  test("un src inválido sigue devolviendo not_found", async () => {
    const service = createExtensionsService(
      new FileExtensionRepository(tempDir),
    );
    expect(await service.read("no-existe")).toEqual({
      ok: false,
      error: "not_found",
    });
    expect(await service.read("Grafico_1")).toEqual({
      ok: false,
      error: "not_found",
    });
  });
});

describe("extensions.read-error · ruta /e/[file] con EACCES", () => {
  test("la ruta responde 500 y loguea [extensions]", async () => {
    if (isRoot) return;

    const root = await mkdtemp(path.join(os.tmpdir(), "dossier-ext-route-"));
    try {
      const extensionsDir = path.join(root, "extensions");
      await mkdir(extensionsDir);
      const file = path.join(extensionsDir, "bloqueado.html");
      await writeFile(file, "<p>secreto</p>");
      await chmod(file, 0o000);

      const script = path.join(root, "probe.ts");
      await writeFile(
        script,
        [
          `const routePath = ${JSON.stringify(routePath)};`,
          "const errors = [];",
          "const original = console.error;",
          "console.error = (...args) => {",
          "  errors.push(args.map((value) => String(value)).join(' '));",
          "};",
          "const mod = await import(routePath);",
          "const response = await mod.GET(",
          '  new Request("http://localhost/e/bloqueado.html"),',
          '  { params: Promise.resolve({ file: "bloqueado.html" }) },',
          ");",
          "console.error = original;",
          "console.log(JSON.stringify({",
          "  status: response.status,",
          "  body: await response.text(),",
          "  errors,",
          "}));",
        ].join("\n"),
      );

      const child = Bun.spawn(["bun", "run", script], {
        cwd: root,
        stdout: "pipe",
        stderr: "pipe",
      });
      const [stdout, stderr, exitCode] = await Promise.all([
        new Response(child.stdout).text(),
        new Response(child.stderr).text(),
        child.exited,
      ]);

      expect(exitCode).toBe(0);
      expect(stderr).toBe("");
      const result = JSON.parse(stdout.trim()) as {
        status: number;
        body: string;
        errors: string[];
      };
      expect(result.status).toBe(500);
      expect(result.body).toBe("No se pudo leer la extensión");
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0]).toContain("[extensions]");
      expect(result.errors[0]).toContain("bloqueado.html");
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  }, 30_000);
});
