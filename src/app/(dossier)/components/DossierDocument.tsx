import type { DossierDocumentProps } from "../types";
import { DossierBrowser } from "./DossierBrowser";

export function DossierDocument({ document, backHref }: DossierDocumentProps) {
  const { meta, facets, search, items, footer } = document;
  const views = "views" in document ? document.views : undefined;
  const relations = "relations" in document ? document.relations : undefined;
  const extensions = "extensions" in document ? document.extensions : undefined;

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

      <DossierBrowser
        facets={facets ?? []}
        search={search}
        items={items}
        views={views}
        relations={relations}
        extensions={extensions}
      />

      {extensions && extensions.length > 0 ? (
        <section aria-label="Anexos" className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold text-foreground">Anexos</h2>
          {extensions.map((extension) => (
            <div
              key={extension.id}
              className="flex flex-col gap-2 rounded-lg border border-border bg-card p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-foreground">
                  {extension.title}
                </h3>
                <a
                  href={`/e/${extension.src}.html`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-primary underline underline-offset-2"
                >
                  Abrir en pestaña nueva
                </a>
              </div>
              {extension.caption ? (
                <p className="text-sm text-muted-foreground">
                  {extension.caption}
                </p>
              ) : null}
              {extension.kind === "embed" ? (
                <details className="flex flex-col gap-2">
                  <summary className="cursor-pointer text-sm font-medium text-foreground">
                    Ver {extension.title}
                  </summary>
                  <iframe
                    src={`/e/${extension.src}.html`}
                    title={extension.title}
                    sandbox="allow-scripts allow-popups allow-forms"
                    className="h-96 w-full rounded-md border border-border bg-card"
                    loading="lazy"
                  />
                </details>
              ) : null}
            </div>
          ))}
        </section>
      ) : null}

      {footer ? (
        <footer className="border-t border-border pt-4 text-sm text-muted-foreground">
          {footer}
        </footer>
      ) : null}
    </main>
  );
}
