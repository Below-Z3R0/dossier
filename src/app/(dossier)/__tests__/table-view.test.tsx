import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { TableView } from "../components/views/TableView";
import type { DocumentItem, Extension } from "../types";

const extension: Extension = {
  id: "demo-mapa",
  title: "Mapa de ejemplo",
  src: "demo-mapa",
  kind: "embed",
};

const items: DocumentItem[] = [
  { id: "E-05", title: "Con anexo", subtitle: "sub", extension: "demo-mapa" },
  { id: "E-06", title: "Sin anexo" },
];

function render(columns: string[], rows: DocumentItem[] = items): string {
  return renderToStaticMarkup(
    <TableView
      items={rows}
      columns={columns}
      facets={[]}
      title="Tabla"
      extensionById={{ "demo-mapa": extension }}
    />,
  );
}

describe("TableView · columna de anexo", () => {
  test("el anexo se muestra sin columna title", () => {
    const html = render(["id", "subtitle"]);
    expect(html).toContain("Anexo: Mapa de ejemplo");
    expect(html).toContain('href="/e/demo-mapa.html"');
  });

  test("la cabecera Anexo aparece una sola vez", () => {
    const html = render(["id", "subtitle"]);
    expect(html.match(/<th[^>]*>Anexo<\/th>/g)).toHaveLength(1);
  });

  test("el link del anexo no se duplica en la celda de título", () => {
    const html = render(["title", "subtitle"]);
    expect(html.match(/Anexo: Mapa de ejemplo/g)).toHaveLength(1);
  });

  test("sin fichas con anexo no hay columna Anexo", () => {
    const html = render(["id"], [{ id: "E-06", title: "Sin anexo" }]);
    expect(html).not.toContain("Anexo");
    expect(html.match(/<th[^>]*>Anexo<\/th>/g)).toBeNull();
  });

  test("la fila sin anexo deja la celda vacía", () => {
    const html = render(["id"]);
    expect(html.match(/Anexo: Mapa de ejemplo/g)).toHaveLength(1);
    expect(html).toContain("—");
  });
});
