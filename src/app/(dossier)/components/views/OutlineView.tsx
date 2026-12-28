import { buildHierarchy } from "../../services/view-models";
import type {
  ExtensionById,
  HierarchyNode,
  HierarchyViewProps,
} from "../../types";
import { ExtensionLink } from "./ExtensionLink";

export function OutlineView({
  items,
  relations,
  facets,
  groupBy,
  extensionById,
}: HierarchyViewProps) {
  const hierarchy = buildHierarchy(items, relations, { groupBy, facets });

  return (
    <ul aria-label="Esquema" className="flex flex-col gap-2">
      {hierarchy.map((node) => (
        <OutlineNode key={node.id} node={node} extensionById={extensionById} />
      ))}
    </ul>
  );
}

export function OutlineNode({
  node,
  extensionById,
}: {
  node: HierarchyNode;
  extensionById?: ExtensionById;
}) {
  const extension = node.item?.extension
    ? extensionById?.[node.item.extension]
    : undefined;

  return (
    <li className="flex flex-col gap-1">
      <div className="flex flex-wrap items-baseline gap-2">
        <span className="text-sm font-semibold text-foreground">
          {node.label}
        </span>
        {node.subtitle ? (
          <span className="text-xs text-muted-foreground">{node.subtitle}</span>
        ) : null}
        {extension ? <ExtensionLink extension={extension} /> : null}
      </div>
      {node.children.length > 0 ? (
        <ul className="ml-4 flex flex-col gap-1 border-l border-border pl-3">
          {node.children.map((child) => (
            <OutlineNode
              key={child.id}
              node={child}
              extensionById={extensionById}
            />
          ))}
        </ul>
      ) : null}
    </li>
  );
}
