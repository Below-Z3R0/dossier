import {
  buildGraph,
  GRAPH_NODE_HEIGHT,
  GRAPH_NODE_WIDTH,
} from "../../services/view-models";
import type { GraphViewProps } from "../../types";
import { ExtensionLink } from "./ExtensionLink";

export function GraphView({
  items,
  relations,
  labelEdges,
  extensionById,
}: GraphViewProps) {
  const layout = buildGraph(items, relations);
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
              const x1 = from.x + GRAPH_NODE_WIDTH;
              const y1 = from.y + GRAPH_NODE_HEIGHT / 2;
              const x2 = to.x;
              const y2 = to.y + GRAPH_NODE_HEIGHT / 2;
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
            {labelEdges
              ? layout.edges.map((edge) => {
                  if (!edge.label) return null;
                  const from = byId.get(edge.from);
                  const to = byId.get(edge.to);
                  if (!from || !to) return null;
                  const x = (from.x + GRAPH_NODE_WIDTH + to.x) / 2;
                  const y = (from.y + to.y) / 2 + GRAPH_NODE_HEIGHT / 2 - 6;
                  return (
                    <text
                      key={`label-${edge.from}-${edge.to}`}
                      x={x}
                      y={y}
                      textAnchor="middle"
                      className="text-muted-foreground"
                      fill="currentColor"
                      fontSize={11}
                    >
                      {edge.label}
                    </text>
                  );
                })
              : null}
          </svg>
          {layout.nodes.map((node) => {
            const extension = node.item.extension
              ? extensionById?.[node.item.extension]
              : undefined;
            return (
              <div
                key={node.id}
                className="absolute flex flex-col gap-0.5 rounded-md border border-border bg-background p-2"
                style={{ left: node.x, top: node.y, width: GRAPH_NODE_WIDTH }}
              >
                <span className="text-xs font-semibold text-foreground">
                  {node.item.title}
                </span>
                <span className="text-xs text-muted-foreground">
                  {node.item.id}
                </span>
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
        <div className="mt-2 flex flex-col gap-3">
          <div>
            <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Aristas
            </h3>
            <ul className="mt-1 flex flex-col gap-1 text-sm text-foreground">
              {layout.edges.map((edge) => (
                <li key={`${edge.from}-${edge.to}`}>
                  {edge.from} → {edge.to}
                  {edge.label ? ` (${edge.label})` : ""}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Nodos
            </h3>
            <ul className="mt-1 flex flex-col gap-1 text-sm text-foreground">
              {layout.nodes.map((node) => (
                <li key={node.id}>
                  {node.id} — {node.item.title}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </details>
    </div>
  );
}
