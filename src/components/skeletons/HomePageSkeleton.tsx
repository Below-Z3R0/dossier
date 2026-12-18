import { SkeletonPulse } from "./SkeletonPulse";

export function HomePageSkeleton() {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-10">
      <section className="flex flex-col gap-2">
        <SkeletonPulse className="h-9 w-40" />
        <SkeletonPulse className="h-4 w-64" />
      </section>
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-2 rounded-lg border border-border bg-card p-4">
          <SkeletonPulse className="h-6 w-1/2" />
          <SkeletonPulse className="h-4 w-2/3" />
          <SkeletonPulse className="h-3 w-32" />
        </div>
        <div className="flex flex-col gap-2 rounded-lg border border-border bg-card p-4">
          <SkeletonPulse className="h-6 w-2/5" />
          <SkeletonPulse className="h-4 w-1/2" />
          <SkeletonPulse className="h-3 w-32" />
        </div>
        <div className="flex flex-col gap-2 rounded-lg border border-border bg-card p-4">
          <SkeletonPulse className="h-6 w-1/3" />
          <SkeletonPulse className="h-4 w-3/5" />
          <SkeletonPulse className="h-3 w-32" />
        </div>
      </div>
    </div>
  );
}
