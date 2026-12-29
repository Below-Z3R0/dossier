import type {
  BoardColumn,
  DocumentItem,
  Facet,
  GraphEdge,
  GraphLayout,
  GraphNode,
  HierarchyNode,
  HierarchyOptions,
  RelationSpec,
  TableCell,
  TableColumn,
  TreeEdge,
  TreeLayout,
  TreeNode,
  ViewSpec,
} from "../types";
import { facetValue } from "./facet-value";

export const SIN_VALOR_KEY = "__sin-valor";

export const TREE_NODE_WIDTH = 200;
export const TREE_NODE_HEIGHT = 80;
export const TREE_COLUMN_GAP = 80;
export const TREE_ROW_GAP = 32;
export const TREE_PADDING = 24;

export const GRAPH_NODE_WIDTH = 180;
export const GRAPH_NODE_HEIGHT = 72;
export const GRAPH_COLUMN_GAP = 96;
export const GRAPH_ROW_GAP = 28;
export const GRAPH_PADDING = 24;

export const VIEW_MODE_LABELS: Record<ViewSpec["mode"], string> = {
  cards: "Fichas",
  board: "Tablero",
  table: "Tabla",
  outline: "Esquema",
  mindmap: "Mapa mental",
  graph: "Grafo",
};

export function resolveViews(views?: ViewSpec[]): ViewSpec[] {
  if (!views || views.length === 0) return [{ id: "cards", mode: "cards" }];
  return views;
}

export function resolveActiveViewId(views: ViewSpec[]): string {
  const preferred = views.find((view) => view.default === true);
  if (preferred) return preferred.id;
  const first = views[0];
  return first ? first.id : "cards";
}

export function viewLabel(view: ViewSpec): string {
  return view.title ?? VIEW_MODE_LABELS[view.mode];
}

function valueColumnKey(value: string): string {
  return `value:${value}`;
}

export function boardColumns(
  items: DocumentItem[],
  facet: Facet | undefined,
): BoardColumn[] {
  if (!facet) return [];
  const buckets = new Map<string, DocumentItem[]>();
  const seen: string[] = [];
  const withoutValue: DocumentItem[] = [];

  for (const item of items) {
    const value = facetValue(item, facet.id);
    if (!value) {
      withoutValue.push(item);
      continue;
    }
    const bucket = buckets.get(value);
    if (bucket) {
      bucket.push(item);
      continue;
    }
    buckets.set(value, [item]);
    seen.push(value);
  }

  const declared = new Set(facet.options.map((option) => option.value));
  const columns: BoardColumn[] = facet.options.map((option) => ({
    kind: "value",
    key: valueColumnKey(option.value),
    label: option.label,
    value: option.value,
    items: buckets.get(option.value) ?? [],
  }));

  for (const value of seen) {
    if (declared.has(value)) continue;
    columns.push({
      kind: "value",
      key: valueColumnKey(value),
      label: value,
      value,
      items: buckets.get(value) ?? [],
    });
  }

  if (withoutValue.length > 0) {
    columns.push({
      kind: "missing",
      key: SIN_VALOR_KEY,
      label: `Sin ${facet.label}`,
      items: withoutValue,
    });
  }

  return columns;
}

export function tableCell(
  item: DocumentItem,
  column: TableColumn,
  facets: Facet[],
): TableCell {
  switch (column) {
    case "id":
      return { kind: "text", text: item.id };
    case "title":
      return { kind: "text", text: item.title };
    case "subtitle":
      return item.subtitle
        ? { kind: "text", text: item.subtitle }
        : { kind: "empty" };
    case "badges": {
      const badges = item.badges ?? [];
      return badges.length > 0 ? { kind: "badges", badges } : { kind: "empty" };
    }
    case "chips": {
      const chips = item.chips ?? [];
      return chips.length > 0 ? { kind: "chips", chips } : { kind: "empty" };
    }
    case "summary":
      return item.summary
        ? { kind: "text", text: item.summary }
        : { kind: "empty" };
    case "links": {
      const links = item.links ?? [];
      return links.length > 0 ? { kind: "links", links } : { kind: "empty" };
    }
    default:
      break;
  }

  if (column.startsWith("facet:")) {
    const facetId = column.slice("facet:".length);
    const value = facetValue(item, facetId);
    if (!value) return { kind: "empty" };
    const facet = facets.find((candidate) => candidate.id === facetId);
    const option = facet?.options.find(
      (candidate) => candidate.value === value,
    );
    return { kind: "text", text: option?.label ?? value };
  }

  if (column.startsWith("field:")) {
    const label = column.slice("field:".length);
    const field = (item.fields ?? []).find(
      (candidate) => candidate.label === label,
    );
    if (!field) return { kind: "empty" };
    const text = Array.isArray(field.value)
      ? field.value.join(", ")
      : field.value;
    return text ? { kind: "text", text } : { kind: "empty" };
  }

  return { kind: "empty" };
}

export function columnLabel(column: TableColumn, facets: Facet[]): string {
  switch (column) {
    case "id":
      return "ID";
    case "title":
      return "Título";
    case "subtitle":
      return "Subtítulo";
    case "badges":
      return "Badges";
    case "chips":
      return "Chips";
    case "summary":
      return "Resumen";
    case "links":
      return "Enlaces";
    default:
      break;
  }

  if (column.startsWith("facet:")) {
    const facetId = column.slice("facet:".length);
    const facet = facets.find((candidate) => candidate.id === facetId);
    return facet?.label ?? facetId;
  }

  if (column.startsWith("field:")) return column.slice("field:".length);

  return column;
}

export function buildHierarchy(
  items: DocumentItem[],
  relations: RelationSpec[],
  options: HierarchyOptions,
): HierarchyNode[] {
  const facet = options.groupBy
    ? options.facets.find((candidate) => candidate.id === options.groupBy)
    : undefined;

  if (options.groupBy && facet) {
    const roots: HierarchyNode[] = [];
    for (const column of boardColumns(items, facet)) {
      if (column.kind === "missing") {
        for (const item of column.items) roots.push(itemNode(item));
        continue;
      }
      if (column.items.length === 0) continue;
      roots.push({
        id: `group:${facet.id}:${column.value}`,
        label: column.label,
        subtitle: `${column.items.length} ${
          column.items.length === 1 ? "ficha" : "fichas"
        }`,
        children: column.items.map(itemNode),
      });
    }
    return roots;
  }

  const byId = new Map(items.map((item) => [item.id, item]));
  const position = new Map(items.map((item, index) => [item.id, index]));
  const parentOf = new Map<string, string>();
  const childIds = new Map<string, string[]>();

  for (const relation of relations) {
    if (!byId.has(relation.from) || !byId.has(relation.to)) continue;
    if (parentOf.has(relation.to)) continue;
    parentOf.set(relation.to, relation.from);
    const list = childIds.get(relation.from) ?? [];
    list.push(relation.to);
    childIds.set(relation.from, list);
  }

  for (const list of childIds.values()) {
    list.sort((a, b) => (position.get(a) ?? 0) - (position.get(b) ?? 0));
  }

  const build = (item: DocumentItem, path: Set<string>): HierarchyNode => {
    const node = itemNode(item);
    if (path.has(item.id)) return node;
    const nextPath = new Set(path);
    nextPath.add(item.id);
    node.children = (childIds.get(item.id) ?? [])
      .map((childId) => byId.get(childId))
      .filter((child): child is DocumentItem => child !== undefined)
      .map((child) => build(child, nextPath));
    return node;
  };

  return items
    .filter((item) => !parentOf.has(item.id))
    .map((item) => build(item, new Set()));
}

export function layoutTree(forest: HierarchyNode[]): TreeLayout {
  const used = new Set<string>();
  const flat: FlatNode[] = [];

  const walk = (
    node: HierarchyNode,
    depth: number,
    parentId?: string,
  ): FlatNode => {
    let id = node.id;
    let suffix = 1;
    while (used.has(id)) {
      id = `${node.id}#${suffix}`;
      suffix += 1;
    }
    used.add(id);
    const entry: FlatNode = { node, depth, id, childIds: [] };
    if (parentId !== undefined) entry.parentId = parentId;
    flat.push(entry);
    for (const child of node.children) {
      const childEntry = walk(child, depth + 1, id);
      entry.childIds.push(childEntry.id);
    }
    return entry;
  };

  for (const root of forest) walk(root, 0);

  const yById = new Map<string, number>();
  let leafSlot = 0;
  for (const entry of flat) {
    if (entry.childIds.length > 0) continue;
    yById.set(entry.id, leafSlot * (TREE_NODE_HEIGHT + TREE_ROW_GAP));
    leafSlot += 1;
  }
  for (let index = flat.length - 1; index >= 0; index -= 1) {
    const entry = flat[index];
    if (entry.childIds.length === 0) continue;
    const first = yById.get(entry.childIds[0]) ?? 0;
    const last = yById.get(entry.childIds[entry.childIds.length - 1]) ?? first;
    yById.set(entry.id, (first + last) / 2);
  }

  const nodes: TreeNode[] = flat.map((entry) => ({
    id: entry.id,
    label: entry.node.label,
    subtitle: entry.node.subtitle,
    item: entry.node.item,
    x: entry.depth * (TREE_NODE_WIDTH + TREE_COLUMN_GAP),
    y: yById.get(entry.id) ?? 0,
    depth: entry.depth,
  }));

  const edges: TreeEdge[] = [];
  for (const entry of flat) {
    if (entry.parentId === undefined) continue;
    edges.push({ from: entry.parentId, to: entry.id });
  }

  const maxX = nodes.reduce((acc, node) => Math.max(acc, node.x), 0);
  const maxY = nodes.reduce((acc, node) => Math.max(acc, node.y), 0);

  return {
    nodes,
    edges,
    width: maxX + TREE_NODE_WIDTH + TREE_PADDING,
    height: maxY + TREE_NODE_HEIGHT + TREE_PADDING,
  };
}

export function buildGraph(
  items: DocumentItem[],
  relations: RelationSpec[],
): GraphLayout {
  const known = new Set(items.map((item) => item.id));
  const visible = relations.filter(
    (relation) => known.has(relation.from) && known.has(relation.to),
  );

  const hasIncoming = new Set<string>();
  const childIds = new Map<string, string[]>();
  for (const relation of visible) {
    hasIncoming.add(relation.to);
    const list = childIds.get(relation.from) ?? [];
    list.push(relation.to);
    childIds.set(relation.from, list);
  }

  const depth = new Map<string, number>();
  const queue: string[] = [];
  for (const item of items) {
    if (hasIncoming.has(item.id)) continue;
    depth.set(item.id, 0);
    queue.push(item.id);
  }
  while (queue.length > 0) {
    const current = queue.shift();
    if (current === undefined) break;
    const currentDepth = depth.get(current) ?? 0;
    for (const childId of childIds.get(current) ?? []) {
      if (depth.has(childId)) continue;
      depth.set(childId, currentDepth + 1);
      queue.push(childId);
    }
  }

  const maxDepth = items.reduce(
    (acc, item) => Math.max(acc, depth.get(item.id) ?? 0),
    0,
  );
  for (const item of items) {
    if (depth.has(item.id)) continue;
    depth.set(item.id, maxDepth + 1);
  }

  const minDepth = items.reduce(
    (acc, item) => Math.min(acc, depth.get(item.id) ?? 0),
    Number.POSITIVE_INFINITY,
  );
  if (Number.isFinite(minDepth) && minDepth > 0) {
    for (const item of items) {
      const value = depth.get(item.id);
      if (value === undefined) continue;
      depth.set(item.id, value - minDepth);
    }
  }

  const layers = new Map<number, DocumentItem[]>();
  for (const item of items) {
    const layerDepth = depth.get(item.id) ?? 0;
    const list = layers.get(layerDepth) ?? [];
    list.push(item);
    layers.set(layerDepth, list);
  }

  const nodes: GraphNode[] = [];
  const orderedLayers = [...layers.entries()].sort((a, b) => a[0] - b[0]);
  for (const [layerDepth, layerItems] of orderedLayers) {
    layerItems.forEach((item, index) => {
      nodes.push({
        id: item.id,
        item,
        x: layerDepth * (GRAPH_NODE_WIDTH + GRAPH_COLUMN_GAP),
        y: index * (GRAPH_NODE_HEIGHT + GRAPH_ROW_GAP),
        depth: layerDepth,
      });
    });
  }

  const edges: GraphEdge[] = visible.map((relation) => {
    const edge: GraphEdge = { from: relation.from, to: relation.to };
    if (relation.label !== undefined) edge.label = relation.label;
    return edge;
  });

  const maxX = nodes.reduce((acc, node) => Math.max(acc, node.x), 0);
  const maxY = nodes.reduce((acc, node) => Math.max(acc, node.y), 0);

  return {
    nodes,
    edges,
    width: maxX + GRAPH_NODE_WIDTH + GRAPH_PADDING,
    height: maxY + GRAPH_NODE_HEIGHT + GRAPH_PADDING,
  };
}

function itemNode(item: DocumentItem): HierarchyNode {
  return {
    id: item.id,
    label: item.title,
    subtitle: item.subtitle,
    item,
    children: [],
  };
}

type FlatNode = {
  node: HierarchyNode;
  depth: number;
  id: string;
  parentId?: string;
  childIds: string[];
};
