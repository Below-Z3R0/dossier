"use client";

import type { Facet, FacetOption, Search } from "./schema";

type FilterBarProps = {
  facets: Facet[];
  optionsByFacet: Record<string, FacetOption[]>;
  selected: Record<string, string>;
  onFacetChange: (facetId: string, value: string) => void;
  query: string;
  onQueryChange: (value: string) => void;
  search?: Search;
  visibleCount: number;
  totalCount: number;
};

export function FilterBar({
  facets,
  optionsByFacet,
  selected,
  onFacetChange,
  query,
  onQueryChange,
  search,
  visibleCount,
  totalCount,
}: FilterBarProps) {
  return (
    <div
      data-slot="filter-bar"
      className="flex flex-col gap-4 rounded-lg border border-border bg-card p-4"
    >
      <div className="flex flex-wrap items-end gap-4">
        {facets.map((facet) => {
          const options = optionsByFacet[facet.id] ?? facet.options;
          const current = Object.hasOwn(selected, facet.id)
            ? selected[facet.id]
            : facet.default;
          if (facet.kind === "segmented") {
            return (
              <fieldset key={facet.id} className="flex flex-col gap-1.5">
                <legend className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {facet.label}
                </legend>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    aria-pressed={current === "all"}
                    onClick={() => onFacetChange(facet.id, "all")}
                    className={`rounded-md border px-2.5 py-1 text-sm ${
                      current === "all"
                        ? "border-primary bg-primary-soft text-foreground"
                        : "border-border bg-background text-muted-foreground hover:bg-hover"
                    }`}
                  >
                    {facet.all_label ?? "Todos"}
                  </button>
                  {options.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={current === option.value}
                      onClick={() => onFacetChange(facet.id, option.value)}
                      className={`rounded-md border px-2.5 py-1 text-sm ${
                        current === option.value
                          ? "border-primary bg-primary-soft text-foreground"
                          : "border-border bg-background text-muted-foreground hover:bg-hover"
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </fieldset>
            );
          }
          return (
            <label key={facet.id} className="flex flex-col gap-1.5">
              <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {facet.label}
              </span>
              <select
                value={current}
                onChange={(event) =>
                  onFacetChange(facet.id, event.target.value)
                }
                className="rounded-md border border-border bg-background px-2.5 py-1.5 text-sm text-foreground"
              >
                <option value="all">{facet.all_label ?? "Todos"}</option>
                {options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          );
        })}

        {search?.enabled ? (
          <label className="flex min-w-56 flex-1 flex-col gap-1.5">
            <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Buscar
            </span>
            <input
              type="search"
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              placeholder={search.placeholder ?? "Buscar…"}
              className="rounded-md border border-border bg-background px-3 py-1.5 text-sm text-foreground placeholder:text-muted-foreground"
            />
          </label>
        ) : null}
      </div>

      <p className="text-sm text-muted-foreground">
        {visibleCount} de {totalCount} fichas
      </p>
    </div>
  );
}
