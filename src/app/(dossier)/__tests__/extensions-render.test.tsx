// Render SSR de DossierDocument: anexo kind link vs embed y cabeceras del anexo real.

import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { DossierDocument } from "../components/DossierDocument";
import { documentSchema } from "../schemas";
import type { DocumentData, Extension } from "../types";

const meta = {
  title: "Documento de prueba",
  lang: "es",
  generated_at: "2026-12-29",
};

function documentWith(extensions: Extension[]): DocumentData {
  const item: { id: string; title: string; extension?: string } = {
    id: "E-01",
    title: "Ficha",
  };
  if (extensions[0]) item.extension = extensions[0].id;
  const parsed = documentSchema.parse({
    schema: "dossier.v2",
    meta,
    items: [item],
    views: [{ id: "fichas", mode: "cards" }],
    extensions,
  });
  if (parsed.schema !== "dossier.v2") throw new Error("documento v2 esperado");
  return parsed;
}

describe("extensions-render · kind link y kind embed en SSR", () => {
  test("kind embed renderiza el iframe con su sandbox y el link", () => {
    const html = renderToStaticMarkup(
      <DossierDocument
        document={documentWith([
          {
            id: "mapa",
            title: "Mapa",
            src: "demo-mapa",
            kind: "embed",
            caption: "Epígrafe del anexo",
          },
        ])}
        backHref="/"
      />,
    );
    expect(html).toContain('src="/e/demo-mapa.html"');
    expect(html).toContain('sandbox="allow-scripts allow-popups allow-forms"');
    expect(html).toContain("Ver Mapa");
    expect(html).toContain("Abrir en pestaña nueva");
    expect(html).toContain("Epígrafe del anexo");
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('target="_blank"');
  });

  test("kind link renderiza el link pero ningún iframe", () => {
    const html = renderToStaticMarkup(
      <DossierDocument
        document={documentWith([
          { id: "mapa", title: "Mapa", src: "demo-mapa", kind: "link" },
        ])}
        backHref="/"
      />,
    );
    expect(html).toContain('href="/e/demo-mapa.html"');
    expect(html).toContain("Abrir en pestaña nueva");
    expect(html).not.toContain("<iframe");
    expect(html).not.toContain("Ver Mapa");
  });

  test("sin extensiones no se renderiza la sección de anexos", () => {
    const html = renderToStaticMarkup(
      <DossierDocument document={documentWith([])} backHref="/" />,
    );
    expect(html).not.toContain('aria-label="Anexos"');
    expect(html).not.toContain("<iframe");
  });

  test("la ficha con anexo muestra el enlace del anexo", () => {
    const html = renderToStaticMarkup(
      <DossierDocument
        document={documentWith([
          { id: "mapa", title: "Mapa", src: "demo-mapa", kind: "link" },
        ])}
        backHref="/"
      />,
    );
    expect(html).toContain("Anexo: Mapa");
  });

  test("el texto de la extensión se escapa en el título y el epígrafe", () => {
    const html = renderToStaticMarkup(
      <DossierDocument
        document={documentWith([
          {
            id: "mapa",
            title: "<script>alert(1)</script>",
            src: "demo-mapa",
            kind: "embed",
            caption: "<img src=x onerror=alert(2)>",
          },
        ])}
        backHref="/"
      />,
    );
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).not.toContain("<img src=x");
    expect(html).toContain("&lt;img src=x onerror=alert(2)&gt;");
  });
});
