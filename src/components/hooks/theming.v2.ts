export type Theme = "light" | "dark" | "rosepine-dark" | "rosepine-light";

export type ThemeToken =
  | "background"
  | "background-foreground"
  | "card"
  | "card-foreground"
  | "popover"
  | "popover-foreground"
  | "primary"
  | "primary-foreground"
  | "primary-soft"
  | "primary-container"
  | "primary-container-foreground"
  | "secondary"
  | "secondary-foreground"
  | "tertiary"
  | "tertiary-foreground"
  | "muted"
  | "muted-foreground"
  | "accent"
  | "accent-foreground"
  | "destructive"
  | "destructive-foreground"
  | "destructive-soft"
  | "warning"
  | "warning-foreground"
  | "warning-soft"
  | "success"
  | "success-foreground"
  | "success-soft"
  | "border"
  | "border-foreground"
  | "border-glow"
  | "input"
  | "ring"
  | "hover"
  | "pressed"
  | "foreground"
  | "footer"
  | "grid"
  | "highlight-low"
  | "highlight-med"
  | "highlight-high"
  | "love"
  | "pine"
  | "foam"
  | "iris";

export type TailwindUtility =
  | "bg-background"
  | "bg-card"
  | "bg-popover"
  | "bg-primary"
  | "bg-primary-soft"
  | "bg-primary-container"
  | "bg-secondary"
  | "bg-tertiary"
  | "bg-muted"
  | "bg-accent"
  | "bg-destructive"
  | "bg-destructive-soft"
  | "bg-warning"
  | "bg-warning-soft"
  | "bg-success"
  | "bg-success-soft"
  | "bg-hover"
  | "bg-pressed"
  | "text-foreground"
  | "text-background-foreground"
  | "text-muted-foreground"
  | "text-primary"
  | "text-primary-foreground"
  | "text-destructive"
  | "text-destructive-foreground"
  | "text-warning"
  | "text-warning-foreground"
  | "text-success"
  | "text-success-foreground"
  | "border"
  | "border-border"
  | "border-border-foreground"
  | "border-border-glow"
  | "border-primary"
  | "border-destructive"
  | "border-warning"
  | "border-success"
  | "border-ring"
  | "ring-1"
  | "ring-primary"
  | "ring-warning"
  | "ring-destructive"
  | "hover:bg-primary"
  | "hover:border-primary"
  | "hover:text-primary"
  | "hover:bg-hover"
  | "hover:ring-primary";

export const THEME_PALETTES: Theme[] = [
  "light",
  "dark",
  "rosepine-dark",
  "rosepine-light",
];

export const ALL_TAILWIND_UTILITIES: TailwindUtility[] = [
  "bg-background",
  "bg-card",
  "bg-popover",
  "bg-primary",
  "bg-primary-soft",
  "bg-primary-container",
  "bg-secondary",
  "bg-tertiary",
  "bg-muted",
  "bg-accent",
  "bg-destructive",
  "bg-destructive-soft",
  "bg-warning",
  "bg-warning-soft",
  "bg-success",
  "bg-success-soft",
  "bg-hover",
  "bg-pressed",
  "text-foreground",
  "text-background-foreground",
  "text-muted-foreground",
  "text-primary",
  "text-primary-foreground",
  "text-destructive",
  "text-destructive-foreground",
  "text-warning",
  "text-warning-foreground",
  "text-success",
  "text-success-foreground",
  "border",
  "border-border",
  "border-border-foreground",
  "border-border-glow",
  "border-primary",
  "border-destructive",
  "border-warning",
  "border-success",
  "border-ring",
  "ring-1",
  "ring-primary",
  "ring-warning",
  "ring-destructive",
  "hover:bg-primary",
  "hover:border-primary",
  "hover:text-primary",
  "hover:bg-hover",
  "hover:ring-primary",
];
