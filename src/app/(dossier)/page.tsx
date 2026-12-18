import Link from "next/link";
import { documentsService } from "./composition";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function HomePage() {
  const documents = await documentsService.listDocuments();

  return (
    <main
      id="main-content"
      className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-10"
    >
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-semibold text-foreground">Dossier</h1>
        <p className="text-sm text-muted-foreground">
          Documentos disponibles en data/.
        </p>
      </header>

      {documents.length === 0 ? (
        <p className="rounded-lg border border-border bg-card p-6 text-sm text-muted-foreground">
          No hay documentos en data/.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {documents.map((entry) => (
            <li
              key={entry.slug}
              className="rounded-lg border border-border bg-card p-4 text-card-foreground"
            >
              {entry.ok ? (
                <Link
                  href={`/d/${entry.slug}`}
                  className="flex flex-col gap-1 text-card-foreground hover:underline"
                >
                  <span className="text-lg font-semibold text-foreground">
                    {entry.document.meta.title}
                  </span>
                  {entry.document.meta.subtitle ? (
                    <span className="text-sm text-muted-foreground">
                      {entry.document.meta.subtitle}
                    </span>
                  ) : null}
                  <span className="text-xs text-muted-foreground">
                    {entry.document.items.length} fichas ·{" "}
                    {entry.document.meta.generated_at}
                  </span>
                </Link>
              ) : (
                <div className="flex flex-col gap-1">
                  <span className="text-lg font-semibold text-foreground">
                    {entry.slug}
                  </span>
                  <span className="text-sm text-destructive">
                    {entry.error}
                    {entry.message ? `: ${entry.message}` : ""}
                  </span>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
