import { extensionsService } from "../../composition";

export const dynamic = "force-dynamic";

const FILE_PATTERN = /^([a-z0-9-]+)\.html$/;

const SECURITY_HEADERS = {
  "Content-Security-Policy":
    "sandbox allow-scripts allow-popups allow-forms; frame-ancestors 'self'",
  "X-Content-Type-Options": "nosniff",
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
};

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ file: string }> },
) {
  const { file } = await params;
  const match = FILE_PATTERN.exec(file);
  if (!match) {
    return new Response("No encontrado", { status: 404 });
  }

  const src = match[1];
  const result = await extensionsService.read(src);
  if (!result.ok) {
    if (result.error === "read_error") {
      console.error(
        `[extensions] no se pudo leer extensions/${src}.html:`,
        result.detail,
      );
      return new Response("No se pudo leer la extensión", { status: 500 });
    }
    return new Response("No encontrado", { status: 404 });
  }

  return new Response(result.html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      ...SECURITY_HEADERS,
    },
  });
}
