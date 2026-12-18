export type SkeletonPulseProps = {
  className?: string;
};

export function SkeletonPulse({ className }: SkeletonPulseProps) {
  return (
    <div
      className={`animate-pulse rounded-md bg-muted ${className ?? ""}`.trim()}
    />
  );
}
