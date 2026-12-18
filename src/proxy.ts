import { type NextRequest, NextResponse } from "next/server";
import { documentsService } from "@/app/(dossier)/composition";

export const config = {
  matcher: ["/d/:path*"],
};

export function proxy(request: NextRequest) {
  const match = /^\/d\/([^/]+)\/?$/.exec(request.nextUrl.pathname);
  if (!match) return NextResponse.next();

  const slug = decodeURIComponent(match[1]);
  if (documentsService.has(slug)) return NextResponse.next();

  return NextResponse.rewrite(new URL("/__no-encontrado", request.url));
}
