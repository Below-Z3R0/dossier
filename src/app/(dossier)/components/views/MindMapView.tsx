import {
  buildHierarchy,
  layoutTree,
  TREE_NODE_HEIGHT,
  TREE_NODE_WIDTH,
} from "../../services/view-models";
import type { HierarchyViewProps } from "../../types";
import { ExtensionLink } from "./ExtensionLink";
import { OutlineNode } from "./OutlineView";

export function MindMapView({
  items,
  relations,
  facets,
  groupBy,
  extensionById,
}: HierarchyViewProps) {
  const hierarchy = buildHierarchy(items, relations, { groupBy, facets });
  const layout = layoutTree(hierarchy);
  const byId = new Map(layout.nodes.map((node) => [node.id, node]));

  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-x-auto rounded-lg border border-border bg-card p-4">
        <div
          className="relative"
          style={{ width: layout.width, height: layout.height }}
        >
          <svg
            className="absolute inset-0"
            width={layout.width}
            height={layout.height}
            aria-hidden="true"
            focusable="false"
          >
            {layout.edges.map((edge) => {
              const from = byId.get(edge.from);
              const to = byId.get(edge.to);
              if (!from || !to) return null;
              const x1 = from.x + TREE_NODE_WIDTH;
              const y1 = from.y + TREE_NODE_HEIGHT / 2;
              const x2 = to.x;
              const y2 = to.y + TREE_NODE_HEIGHT / 2;
              const mid = (x1 + x2) / 2;
              return (
                <path
                  key={`${edge.from}-${edge.to}`}
                  d={`M ${x1} ${y1} C ${mid} ${y1}, ${mid} ${y2}, ${x2} ${y2}`}
                  className="text-border"
                  stroke="currentColor"
                  strokeWidth={1.5}
                  fill="none"
                />
              );
            })}
          </svg>
          {layout.nodes.map((node) => {
            const extension = node.item?.extension
              ? extensionById?.[node.item.extension]
              : undefined;
            return (
              <div
                key={node.id}
                className="absolute flex flex-col gap-0.5 rounded-md border border-border bg-background p-2"
                style={{ left: node.x, top: node.y, width: TREE_NODE_WIDTH }}
              >
                <span className="text-xs font-semibold text-foreground">
                  {node.label}
                </span>
                {node.subtitle ? (
                  <span className="text-xs text-muted-foreground">
                    {node.subtitle}
                  </span>
                ) : null}
                {extension ? <ExtensionLink extension={extension} /> : null}
              </div>
            );
          })}
        </div>
      </div>
      <details className="rounded-lg border border-border bg-card p-4">
        <summary className="cursor-pointer text-sm font-medium text-foreground">
          Lista equivalente
        </summary>
        <ul aria-label="Lista equivalente" className="mt-2 flex flex-col gap-1">
          {hierarchy.map((node) => (
            <OutlineNode
              key={node.id}
              node={node}
              extensionById={extensionById}
            />
          ))}
        </ul>
      </details>
    </div>
  );
}
