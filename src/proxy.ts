import { type NextRequest, NextResponse } from "next/server";
import { documentsService } from "@/app/(dossier)/composition";

export const config = {
  matcher: ["/d/:path*"],
};

function notFoundRewrite(request: NextRequest) {
  return NextResponse.rewrite(new URL("/__no-encontrado", request.url));
}

export function proxy(request: NextRequest) {
  const match = /^\/d\/([^/]+)\/?$/.exec(request.nextUrl.pathname);
  if (!match) return NextResponse.next();

  let slug: string;
  try {
    slug = decodeURIComponent(match[1]);
  } catch {
    return notFoundRewrite(request);
  }

  if (documentsService.has(slug)) return NextResponse.next();

  return notFoundRewrite(request);
}
