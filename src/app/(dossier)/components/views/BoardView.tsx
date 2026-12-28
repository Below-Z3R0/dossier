import { boardColumns } from "../../services/view-models";
import type { BoardViewProps } from "../../types";
import { badgeToneClass } from "../badge-tones";
import { ExtensionLink } from "./ExtensionLink";

export function BoardView({
  items,
  facets,
  groupBy,
  extensionById,
}: BoardViewProps) {
  const facet = facets.find((candidate) => candidate.id === groupBy);

  if (!facet) {
    return (
      <p className="rounded-lg border border-border bg-card p-6 text-sm text-muted-foreground">
        La vista de tablero no declara una faceta válida.
      </p>
    );
  }

  const columns = boardColumns(items, facet);

  return (
    <div className="flex gap-4 overflow-x-auto pb-2">
      {columns.map((column) => (
        <section
          key={column.key}
          aria-label={column.label}
          className="flex w-72 shrink-0 flex-col gap-3 rounded-lg border border-border bg-card p-3"
        >
          <header className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-foreground">
              {column.label}
            </h3>
            <span className="rounded-full border border-border bg-muted px-2 py-0.5 text-xs text-muted-foreground">
              {column.items.length}
            </span>
          </header>
          <ul className="flex flex-col gap-2">
            {column.items.map((item) => {
              const extension = item.extension
                ? extensionById?.[item.extension]
                : undefined;
              return (
                <li key={item.id}>
                  <article className="flex flex-col gap-2 rounded-md border border-border bg-background p-3">
                    <h4 className="text-sm font-semibold text-foreground">
                      {item.title}
                    </h4>
                    {item.subtitle ? (
                      <p className="text-xs text-muted-foreground">
                        {item.subtitle}
                      </p>
                    ) : null}
                    {(item.badges ?? []).length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {(item.badges ?? []).map((badge, index) => (
                          <span
                            key={`${badge.text}-${index}`}
                            className={`rounded-full px-2 py-0.5 text-xs font-medium ${badgeToneClass[badge.tone]}`}
                          >
                            {badge.text}
                          </span>
                        ))}
                      </div>
                    ) : null}
                    {(item.chips ?? []).length > 0 ? (
                      <ul className="flex flex-wrap gap-1">
                        {(item.chips ?? []).map((chip, index) => (
                          <li
                            key={`${chip}-${index}`}
                            className="rounded-md border border-border bg-muted px-1.5 py-0.5 text-xs text-muted-foreground"
                          >
                            {chip}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    {extension ? <ExtensionLink extension={extension} /> : null}
                  </article>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
