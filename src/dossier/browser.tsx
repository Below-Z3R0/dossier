"use client";

import { useMemo, useState } from "react";
import { Card } from "./card";
import { FilterBar } from "./filters";
import type { Facet, FacetOption, Item, Search } from "./schema";
import { facetOptions, filterItems } from "./search";

type DossierBrowserProps = {
  facets: Facet[];
  search?: Search;
  items: Item[];
};

export function DossierBrowser({ facets, search, items }: DossierBrowserProps) {
  const [selected, setSelected] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const facet of facets) initial[facet.id] = facet.default;
    return initial;
  });
  const [query, setQuery] = useState("");

  const optionsByFacet = useMemo(() => {
    const result: Record<string, FacetOption[]> = {};
    for (const facet of facets) result[facet.id] = facetOptions(facet, items);
    return result;
  }, [facets, items]);

  const visibleItems = useMemo(
    () => filterItems(items, selected, query),
    [items, selected, query],
  );

  return (
    <div className="flex flex-col gap-5">
      <FilterBar
        facets={facets}
        optionsByFacet={optionsByFacet}
        selected={selected}
        onFacetChange={(facetId, value) =>
          setSelected((prev) => ({ ...prev, [facetId]: value }))
        }
        query={query}
        onQueryChange={setQuery}
        search={search}
        visibleCount={visibleItems.length}
        totalCount={items.length}
      />
      {visibleItems.length === 0 ? (
        <p className="rounded-lg border border-border bg-card p-6 text-sm text-muted-foreground">
          Ninguna ficha coincide con los filtros.
        </p>
      ) : (
        <div className="flex flex-col gap-4">
          {visibleItems.map((item) => (
            <Card key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}
