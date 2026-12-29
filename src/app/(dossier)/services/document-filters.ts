import { normalizeText } from "@/utilities/text";
import type { DocumentItem, Facet, FacetOption } from "../types";
import { facetValue } from "./facet-value";

function searchableText(item: DocumentItem): string {
  const parts: string[] = [item.title, item.subtitle ?? "", item.summary ?? ""];
  for (const chip of item.chips ?? []) parts.push(chip);
  for (const field of item.fields ?? []) {
    if (Array.isArray(field.value)) {
      for (const value of field.value) parts.push(value);
    } else {
      parts.push(field.value);
    }
  }
  for (const listItem of item.list?.items ?? []) parts.push(listItem);
  for (const callout of item.callouts ?? []) parts.push(callout.text);
  if (item.search) parts.push(item.search);
  return parts.join(" ");
}

export function filterItems(
  items: DocumentItem[],
  selectedFacets: Record<string, string>,
  query: string,
): DocumentItem[] {
  const terms = normalizeText(query).trim().split(/\s+/).filter(Boolean);
  return items.filter((item) => {
    for (const [facetId, selectedValue] of Object.entries(selectedFacets)) {
      if (selectedValue === "all") continue;
      if (facetValue(item, facetId) !== selectedValue) return false;
    }
    if (terms.length === 0) return true;
    const haystack = normalizeText(searchableText(item));
    return terms.every((term) => haystack.includes(term));
  });
}

export function initialFacetSelection(
  facets: Facet[],
  items: DocumentItem[],
): Record<string, string> {
  const entries = facets.map((facet): [string, string] => {
    if (facet.default === "all") return [facet.id, "all"];
    const carried = items.some(
      (item) => facetValue(item, facet.id) === facet.default,
    );
    return [facet.id, carried ? facet.default : "all"];
  });
  return Object.fromEntries(entries);
}

export function facetOptions(
  facet: Facet,
  items: DocumentItem[],
): FacetOption[] {
  if (facet.options.length > 0) return facet.options;
  const values = new Set<string>();
  for (const item of items) {
    const value = facetValue(item, facet.id);
    if (value) values.add(value);
  }
  return [...values]
    .sort((a, b) => a.localeCompare(b))
    .map((value) => ({ value, label: value }));
}
