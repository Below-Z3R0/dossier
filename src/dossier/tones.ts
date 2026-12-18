import type { Tone } from "./schema";

export const badgeToneClass: Record<Tone, string> = {
  neutral: "border border-border bg-muted text-muted-foreground",
  good: "border border-success-soft bg-success-soft text-success",
  warn: "border border-warning-soft bg-warning-soft text-warning",
  bad: "border border-destructive-soft bg-destructive-soft text-destructive",
};

export const calloutToneClass: Record<Tone, string> = {
  neutral: "border-l-4 border-border bg-muted text-foreground",
  good: "border-l-4 border-success bg-success-soft text-foreground",
  warn: "border-l-4 border-warning bg-warning-soft text-foreground",
  bad: "border-l-4 border-destructive bg-destructive-soft text-foreground",
};
