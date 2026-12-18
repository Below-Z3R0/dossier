import { SkeletonPulse } from "./SkeletonPulse";

export function DocumentSkeleton() {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-10">
      <section className="flex flex-col gap-3">
        <SkeletonPulse className="h-4 w-24" />
        <SkeletonPulse className="h-9 w-64" />
        <SkeletonPulse className="h-4 w-80" />
        <SkeletonPulse className="h-3 w-48" />
      </section>
      <div className="flex flex-wrap gap-3 rounded-lg border border-border bg-card p-4">
        <SkeletonPulse className="h-9 w-28" />
        <SkeletonPulse className="h-9 w-28" />
        <SkeletonPulse className="h-9 grow" />
      </div>
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-5">
          <SkeletonPulse className="h-6 w-1/2" />
          <SkeletonPulse className="h-4 w-3/4" />
          <SkeletonPulse className="h-4 w-full" />
          <SkeletonPulse className="h-4 w-5/6" />
        </div>
        <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-5">
          <SkeletonPulse className="h-6 w-2/5" />
          <SkeletonPulse className="h-4 w-2/3" />
          <SkeletonPulse className="h-4 w-full" />
          <SkeletonPulse className="h-4 w-4/5" />
        </div>
        <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-5">
          <SkeletonPulse className="h-6 w-1/3" />
          <SkeletonPulse className="h-4 w-3/5" />
          <SkeletonPulse className="h-4 w-full" />
          <SkeletonPulse className="h-4 w-3/4" />
        </div>
      </div>
    </div>
  );
}
