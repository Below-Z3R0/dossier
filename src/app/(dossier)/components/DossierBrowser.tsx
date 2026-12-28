"use client";

import { useMemo, useState } from "react";
import { facetOptions, filterItems } from "../services/document-filters";
import {
  resolveActiveViewId,
  resolveViews,
  viewLabel,
} from "../services/view-models";
import type {
  DocumentItem,
  DossierBrowserProps,
  ExtensionById,
  Facet,
  RelationSpec,
  ViewSpec,
} from "../types";
import { FilterBar } from "./FilterBar";
import { ViewSwitcher } from "./ViewSwitcher";
import { BoardView } from "./views/BoardView";
import { CardsView } from "./views/CardsView";
import { GraphView } from "./views/GraphView";
import { MindMapView } from "./views/MindMapView";
import { OutlineView } from "./views/OutlineView";
import { TableView } from "./views/TableView";

type ViewContext = {
  items: DocumentItem[];
  facets: Facet[];
  relations: RelationSpec[];
  extensionById: ExtensionById;
};

export function DossierBrowser({
  facets,
  search,
  items,
  views,
  relations,
  extensions,
}: DossierBrowserProps) {
  const [selected, setSelected] = useState<Record<string, string>>(() =>
    Object.fromEntries(facets.map((facet) => [facet.id, facet.default])),
  );
  const [query, setQuery] = useState("");
  const resolvedViews = useMemo(() => resolveViews(views), [views]);
  const [activeViewId, setActiveViewId] = useState(() =>
    resolveActiveViewId(resolveViews(views)),
  );

  const optionsByFacet = useMemo(
    () =>
      Object.fromEntries(
        facets.map((facet) => [facet.id, facetOptions(facet, items)]),
      ),
    [facets, items],
  );

  const visibleItems = useMemo(
    () => filterItems(items, selected, query),
    [items, selected, query],
  );

  const extensionById = useMemo<ExtensionById>(
    () =>
      Object.fromEntries(
        (extensions ?? []).map((extension): [string, ExtensionById[string]] => [
          extension.id,
          extension,
        ]),
      ),
    [extensions],
  );

  const activeView =
    resolvedViews.find((view) => view.id === activeViewId) ?? resolvedViews[0];

  if (!activeView) return null;

  const context: ViewContext = {
    items: visibleItems,
    facets,
    relations: relations ?? [],
    extensionById,
  };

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
      <ViewSwitcher
        views={resolvedViews}
        activeId={activeView.id}
        onChange={setActiveViewId}
      />
      {visibleItems.length === 0 ? (
        <p className="rounded-lg border border-border bg-card p-6 text-sm text-muted-foreground">
          {items.length === 0
            ? "Este documento no tiene fichas."
            : "Ninguna ficha coincide con los filtros."}
        </p>
      ) : (
        renderView(activeView, context)
      )}
    </div>
  );
}

function renderView(view: ViewSpec, context: ViewContext) {
  const { items, facets, relations, extensionById } = context;

  switch (view.mode) {
    case "cards":
      return <CardsView items={items} extensionById={extensionById} />;
    case "board":
      return (
        <BoardView
          items={items}
          facets={facets}
          groupBy={view.config.groupBy}
          extensionById={extensionById}
        />
      );
    case "table":
      return (
        <TableView
          items={items}
          columns={view.config.columns}
          facets={facets}
          title={viewLabel(view)}
          extensionById={extensionById}
        />
      );
    case "outline":
      return (
        <OutlineView
          items={items}
          relations={relations}
          facets={facets}
          groupBy={view.config?.groupBy}
          extensionById={extensionById}
        />
      );
    case "mindmap":
      return (
        <MindMapView
          items={items}
          relations={relations}
          facets={facets}
          groupBy={view.config?.groupBy}
          extensionById={extensionById}
        />
      );
    case "graph":
      return (
        <GraphView
          items={items}
          relations={relations}
          labelEdges={view.config?.labelEdges}
          extensionById={extensionById}
        />
      );
    default:
      return null;
  }
}
