import type { z } from "zod";
import type {
  badgeSchema,
  calloutSchema,
  documentSchema,
  extensionKindSchema,
  extensionSchema,
  facetOptionSchema,
  facetSchema,
  fieldSchema,
  itemSchema,
  linkSchema,
  listSchema,
  metaSchema,
  relationSchema,
  searchSchema,
  tableColumnSchema,
  toneSchema,
  viewModeSchema,
  viewSchema,
} from "./schemas";

export type Tone = z.infer<typeof toneSchema>;
export type Meta = z.infer<typeof metaSchema>;
export type FacetOption = z.infer<typeof facetOptionSchema>;
export type Facet = z.infer<typeof facetSchema>;
export type Search = z.infer<typeof searchSchema>;
export type Badge = z.infer<typeof badgeSchema>;
export type Field = z.infer<typeof fieldSchema>;
export type ListBlock = z.infer<typeof listSchema>;
export type Callout = z.infer<typeof calloutSchema>;
export type LinkItem = z.infer<typeof linkSchema>;
export type DocumentItem = z.infer<typeof itemSchema>;
export type DocumentData = z.infer<typeof documentSchema>;

export type ViewMode = z.infer<typeof viewModeSchema>;
export type ViewSpec = z.infer<typeof viewSchema>;
export type TableColumn = z.infer<typeof tableColumnSchema>;
export type RelationSpec = z.infer<typeof relationSchema>;
export type Extension = z.infer<typeof extensionSchema>;
export type ExtensionKind = z.infer<typeof extensionKindSchema>;

export type DocumentIssue = {
  path: string;
  message: string;
};

export type DocumentErrorCode =
  | "invalid_slug"
  | "not_found"
  | "invalid_json"
  | "invalid_document"
  | "read_error";

export type ReadDocumentResult =
  | { ok: true; document: DocumentData }
  | {
      ok: false;
      error: DocumentErrorCode;
      message?: string;
      issues?: DocumentIssue[];
    };

export type ListedDocument =
  | { slug: string; ok: true; document: DocumentData }
  | {
      slug: string;
      ok: false;
      error: string;
      message?: string;
      issues?: DocumentIssue[];
    };

export type CheckFailure = {
  file: string;
  error: string;
  message?: string;
  issues?: DocumentIssue[];
};

export type CheckedDocument = {
  file: string;
  title: string;
  items: number;
};

export type CheckReport = {
  total: number;
  valid: number;
  documents: CheckedDocument[];
  failures: CheckFailure[];
};

export type BoardColumn =
  | {
      kind: "value";
      key: string;
      label: string;
      value: string;
      items: DocumentItem[];
    }
  | {
      kind: "missing";
      key: string;
      label: string;
      value?: undefined;
      items: DocumentItem[];
    };

export type TableCell = {
  kind: "text" | "badges" | "chips" | "links" | "empty";
  text?: string;
  badges?: Badge[];
  chips?: string[];
  links?: LinkItem[];
};

export type HierarchyNode = {
  id: string;
  label: string;
  subtitle?: string;
  item?: DocumentItem;
  children: HierarchyNode[];
};

export type HierarchyOptions = {
  groupBy?: string;
  facets: Facet[];
};

export type TreeEdge = {
  from: string;
  to: string;
  label?: string;
};

export type TreeNode = {
  id: string;
  label: string;
  subtitle?: string;
  item?: DocumentItem;
  x: number;
  y: number;
  depth: number;
};

export type TreeLayout = {
  nodes: TreeNode[];
  edges: TreeEdge[];
  width: number;
  height: number;
};

export type GraphEdge = {
  from: string;
  to: string;
  label?: string;
};

export type GraphNode = {
  id: string;
  item: DocumentItem;
  x: number;
  y: number;
  depth: number;
};

export type GraphLayout = {
  nodes: GraphNode[];
  edges: GraphEdge[];
  width: number;
  height: number;
};

export type ExtensionById = Record<string, Extension>;

export type CardProps = {
  item: DocumentItem;
  extension?: Extension;
};

export type FilterBarProps = {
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

export type DossierBrowserProps = {
  facets: Facet[];
  search?: Search;
  items: DocumentItem[];
  views?: ViewSpec[];
  relations?: RelationSpec[];
  extensions?: Extension[];
};

export type CardsViewProps = {
  items: DocumentItem[];
  extensionById?: ExtensionById;
};

export type BoardViewProps = {
  items: DocumentItem[];
  facets: Facet[];
  groupBy: string;
  extensionById?: ExtensionById;
};

export type TableViewProps = {
  items: DocumentItem[];
  columns: string[];
  facets: Facet[];
  title: string;
  extensionById?: ExtensionById;
};

export type HierarchyViewProps = {
  items: DocumentItem[];
  relations: RelationSpec[];
  facets: Facet[];
  groupBy?: string;
  extensionById?: ExtensionById;
};

export type GraphViewProps = {
  items: DocumentItem[];
  relations: RelationSpec[];
  labelEdges?: boolean;
  extensionById?: ExtensionById;
};

export type ViewSwitcherProps = {
  views: ViewSpec[];
  activeId: string;
  onChange: (viewId: string) => void;
};

export type ExtensionLinkProps = {
  extension: Extension;
  label?: string;
};

export type DossierDocumentProps = {
  document: DocumentData;
  backHref?: string;
};

export type DocumentErrorProps = {
  slug: string;
  error: string;
  message?: string;
  issues?: DocumentIssue[];
};
