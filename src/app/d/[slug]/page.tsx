import Link from "next/link";
import { notFound } from "next/navigation";
import { DossierDocument } from "@/dossier/document";
import { readDocument } from "@/lib/documents";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function DocumentPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const result = await readDocument(slug);

  if (!result.ok) {
    if (result.error === "invalid_slug" || result.error === "not_found") {
      notFound();
    }
    return (
      <main
        id="main-content"
        className="mx-auto flex max-w-3xl flex-col gap-4 px-4 py-10"
      >
        <Link
          href="/"
          className="w-fit text-sm text-muted-foreground hover:text-foreground"
        >
          ← Volver a dossiers
        </Link>
        <h1 className="text-2xl font-semibold text-foreground">
          El documento no es válido
        </h1>
        <p className="text-sm text-muted-foreground">
          Archivo: data/{slug}.json
        </p>
        <p className="rounded-md border-l-4 border-destructive bg-destructive-soft px-4 py-2 text-sm text-foreground">
          {result.message ?? result.error}
        </p>
        {result.issues && result.issues.length > 0 ? (
          <ul className="flex flex-col gap-2 text-sm">
            {result.issues.map((issue, index) => (
              <li
                key={`${issue.path}-${index}`}
                className="rounded-md border border-border bg-card px-3 py-2 text-card-foreground"
              >
                <span className="font-mono text-xs text-muted-foreground">
                  {issue.path || "(raíz)"}
                </span>
                <span className="block">{issue.message}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </main>
    );
  }

  return <DossierDocument document={result.document} backHref="/" />;
}
