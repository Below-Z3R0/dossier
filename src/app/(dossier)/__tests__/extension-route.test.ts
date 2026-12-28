import { describe, expect, test } from "bun:test";
import { GET } from "../e/[file]/route";

function request(file: string): Promise<Response> {
  return GET(new Request(`http://localhost/e/${file}`), {
    params: Promise.resolve({ file }),
  });
}

describe("ruta /e/[file] · cabeceras de aislamiento", () => {
  test("el anexo se sirve con frame-ancestors 'self'", async () => {
    const response = await request("demo-mapa.html");
    expect(response.status).toBe(200);
    const policy = response.headers.get("content-security-policy") ?? "";
    expect(policy).toContain("sandbox allow-scripts allow-popups allow-forms");
    expect(policy).toContain("frame-ancestors 'self'");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
  });

  test("un archivo inexistente responde 404", async () => {
    const response = await request("no-existe.html");
    expect(response.status).toBe(404);
  });

  test("un nombre fuera del patrón responde 404", async () => {
    const response = await request("demo-mapa.txt");
    expect(response.status).toBe(404);
  });
});
