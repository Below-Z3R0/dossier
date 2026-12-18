"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { ComponentProps } from "react";

const DEFAULT_THEMES = ["light", "dark", "rosepine-dark", "rosepine-light"];

export function ThemeProvider({
  children,
  enableSystem = true,
  defaultTheme = "system",
  themes = DEFAULT_THEMES,
  ...props
}: ComponentProps<typeof NextThemesProvider>) {
  return (
    <NextThemesProvider
      enableSystem={enableSystem}
      defaultTheme={defaultTheme}
      themes={themes}
      {...props}
    >
      {children}
    </NextThemesProvider>
  );
}
