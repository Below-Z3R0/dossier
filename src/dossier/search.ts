import type { Facet, FacetOption, Item } from "./schema";

export function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function searchableText(item: Item): string {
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
  items: Item[],
  selectedFacets: Record<string, string>,
  query: string,
): Item[] {
  const terms = normalizeText(query).trim().split(/\s+/).filter(Boolean);
  return items.filter((item) => {
    for (const [facetId, selectedValue] of Object.entries(selectedFacets)) {
      if (selectedValue === "all") continue;
      if (item.facets?.[facetId] !== selectedValue) return false;
    }
    if (terms.length === 0) return true;
    const haystack = normalizeText(searchableText(item));
    return terms.every((term) => haystack.includes(term));
  });
}

export function facetOptions(facet: Facet, items: Item[]): FacetOption[] {
  if (facet.options.length > 0) return facet.options;
  const values = new Set<string>();
  for (const item of items) {
    const value = item.facets?.[facet.id];
    if (value) values.add(value);
  }
  return [...values]
    .sort((a, b) => a.localeCompare(b))
    .map((value) => ({ value, label: value }));
}
