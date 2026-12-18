"use client";

import { useState } from "react";
import { THEMES, useTheme } from "../hooks/useTheme";
import type { ThemeSwitcherProps } from "../types";

export function ThemeSwitcher({ className }: ThemeSwitcherProps) {
  const { theme, setTheme, mounted } = useTheme();
  const [open, setOpen] = useState(false);

  return (
    <div className={className ? `relative ${className}` : "relative"}>
      <button
        type="button"
        aria-label="Cambiar paleta"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex items-center gap-2 rounded-md border border-border bg-card px-3 py-1.5 text-sm text-card-foreground hover:bg-hover"
      >
        <span aria-hidden="true">◐</span>
        <span>Paleta</span>
      </button>

      {open ? (
        <div className="absolute right-0 z-50 mt-1 flex w-48 flex-col gap-1 rounded-md border border-border bg-popover p-1 shadow-lg">
          {THEMES.map((item) => {
            const active = mounted && theme === item.value;
            return (
              <button
                key={item.value}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setTheme(item.value);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-sm text-popover-foreground hover:bg-hover ${
                  active ? "bg-pressed font-semibold" : ""
                }`}
              >
                <span>{item.label}</span>
                {active ? <span aria-hidden="true">✓</span> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
