import { describe, expect, test } from "bun:test";
import { NextRequest, type NextResponse } from "next/server";
import { proxy } from "@/proxy";

function call(pathname: string) {
  return proxy(new NextRequest(`http://localhost${pathname}`));
}

function isNext(response: NextResponse): boolean {
  return response.headers.get("x-middleware-next") === "1";
}

function rewriteTarget(response: NextResponse): string {
  return response.headers.get("x-middleware-rewrite") ?? "";
}

describe("proxy · /d/:path*", () => {
  test("slug existente y válido sigue con next", () => {
    expect(isNext(call("/d/dossier-demo"))).toBe(true);
    expect(isNext(call("/d/dossier-demo/"))).toBe(true);
  });

  test("slug inexistente o inválido reescribe a /__no-encontrado", () => {
    for (const slug of ["no-existe", "Ronda_6", "dossier_demo", "%2e%2e%2fx"]) {
      const response = call(`/d/${slug}`);
      expect(isNext(response)).toBe(false);
      expect(rewriteTarget(response)).toContain("/__no-encontrado");
    }
  });

  test("rutas fuera de /d/:path* no se tocan", () => {
    expect(isNext(call("/"))).toBe(true);
    expect(isNext(call("/otra"))).toBe(true);
  });

  test("URI malformado en /d/%E0%A4%A no lanza", () => {
    // BUG src/proxy.ts:12: decodeURIComponent lanza URIError y el runtime responde 500
    expect(() => call("/d/%E0%A4%A")).not.toThrow();
  });
});
