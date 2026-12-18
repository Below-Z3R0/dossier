import { DossierBrowser } from "./browser";
import type { DocumentData } from "./schema";

export function DossierDocument({
  document,
  backHref,
}: {
  document: DocumentData;
  backHref?: string;
}) {
  const { meta, facets, search, items, footer } = document;

  return (
    <main
      id="main-content"
      className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-10"
    >
      <header className="flex flex-col gap-2">
        {backHref ? (
          <a
            href={backHref}
            className="w-fit text-sm text-muted-foreground hover:text-foreground"
          >
            ← Volver a dossiers
          </a>
        ) : null}
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Dossier
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-semibold text-foreground">
            {meta.title}
          </h1>
          {meta.demo ? (
            <span className="rounded-full border border-border bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">
              DEMO
            </span>
          ) : null}
        </div>
        {meta.subtitle ? (
          <p className="text-base text-muted-foreground">{meta.subtitle}</p>
        ) : null}
        {meta.description ? (
          <p className="text-sm leading-relaxed text-foreground">
            {meta.description}
          </p>
        ) : null}
        <p className="text-xs text-footer">
          Generado el {meta.generated_at}
          {meta.source ? ` · ${meta.source}` : ""}
        </p>
      </header>

      <DossierBrowser facets={facets ?? []} search={search} items={items} />

      {footer ? (
        <footer className="border-t border-border pt-4 text-sm text-muted-foreground">
          {footer}
        </footer>
      ) : null}
    </main>
  );
}
