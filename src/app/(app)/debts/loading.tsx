import { BezelCard } from "@/components/ui/bezel-card";
import { SkeletonBlock } from "@/components/ui/empty-state";

export default function DebtsLoading() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-2">
          <SkeletonBlock className="h-8 w-52" />
          <SkeletonBlock className="h-4 w-72" />
        </div>
        <div className="flex gap-2">
          <SkeletonBlock className="h-10 w-32" />
          <SkeletonBlock className="h-10 w-44" />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <BezelCard innerClassName="p-4 space-y-2">
          <SkeletonBlock className="h-3.5 w-28" />
          <SkeletonBlock className="h-7 w-40" />
        </BezelCard>
        <BezelCard innerClassName="p-4 space-y-2">
          <SkeletonBlock className="h-3.5 w-28" />
          <SkeletonBlock className="h-7 w-40" />
        </BezelCard>
        <BezelCard innerClassName="p-4 space-y-2">
          <SkeletonBlock className="h-3.5 w-28" />
          <SkeletonBlock className="h-7 w-40" />
        </BezelCard>
      </div>

      <div className="space-y-4">
        <BezelCard innerClassName="space-y-3">
          <SkeletonBlock className="h-5 w-48" />
          <SkeletonBlock className="h-3 w-full" />
          <SkeletonBlock className="h-9 w-56" />
        </BezelCard>
        <BezelCard innerClassName="space-y-3">
          <SkeletonBlock className="h-5 w-44" />
          <SkeletonBlock className="h-3 w-full" />
          <SkeletonBlock className="h-9 w-56" />
        </BezelCard>
      </div>
    </div>
  );
}
