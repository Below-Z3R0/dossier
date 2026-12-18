"use client";

import { useTheme as useNextTheme } from "next-themes";
import { useEffect, useState } from "react";

export type Theme = "light" | "dark" | "rosepine-dark" | "rosepine-light";

export const THEMES: { value: Theme; label: string }[] = [
  { value: "light", label: "Claro" },
  { value: "dark", label: "Oscuro" },
  { value: "rosepine-dark", label: "Rosepine oscuro" },
  { value: "rosepine-light", label: "Rosepine claro" },
];

const THEME_VALUES: string[] = THEMES.map((item) => item.value);

function isTheme(value: string | undefined): value is Theme {
  return value !== undefined && THEME_VALUES.includes(value);
}

export function useTheme() {
  const { resolvedTheme, setTheme: setNextTheme } = useNextTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const theme: Theme =
    mounted && isTheme(resolvedTheme) ? resolvedTheme : "rosepine-dark";

  const setTheme = (newTheme: Theme) => {
    setNextTheme(newTheme);
  };

  return { theme, setTheme, mounted };
}
