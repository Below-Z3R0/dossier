"use client";

import { viewLabel } from "../services/view-models";
import type { ViewSwitcherProps } from "../types";

export function ViewSwitcher({ views, activeId, onChange }: ViewSwitcherProps) {
  if (views.length <= 1) return null;
  return (
    <fieldset
      aria-label="Vista"
      data-slot="view-switcher"
      className="flex flex-wrap gap-1.5"
    >
      <legend className="sr-only">Vista</legend>
      {views.map((view) => {
        const active = view.id === activeId;
        return (
          <button
            key={view.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(view.id)}
            className={`rounded-md border px-2.5 py-1 text-sm ${
              active
                ? "border-primary bg-primary-soft text-foreground"
                : "border-border bg-background text-muted-foreground hover:bg-hover"
            }`}
          >
            {viewLabel(view)}
          </button>
        );
      })}
    </fieldset>
  );
}
