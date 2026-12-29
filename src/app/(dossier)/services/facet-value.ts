import type { DocumentItem } from "../types";

export function facetValue(
  item: DocumentItem,
  facetId: string,
): string | undefined {
  const facets = item.facets;
  if (!facets) return undefined;
  if (!Object.hasOwn(facets, facetId)) return undefined;
  return facets[facetId];
}
