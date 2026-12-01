export default function HomeLoading() {
  return (
    <div className="min-h-[100dvh] bg-[#F6F7F4] text-[#141916]">
      <div className="h-16 border-b border-[#141916]/[0.08] px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto flex items-center justify-between">
        <div className="h-7 w-32 rounded-lg bg-[#EAECE6] animate-pulse" />
        <div className="h-9 w-36 rounded-lg bg-[#EAECE6] animate-pulse" />
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-5 space-y-5">
          <div className="h-12 w-full rounded-xl bg-[#EAECE6] animate-pulse" />
          <div className="h-12 w-4/5 rounded-xl bg-[#EAECE6] animate-pulse" />
          <div className="h-16 w-full rounded-xl bg-[#EAECE6] animate-pulse" />
          <div className="flex gap-3 pt-2">
            <div className="h-11 w-40 rounded-lg bg-[#EAECE6] animate-pulse" />
            <div className="h-11 w-36 rounded-lg bg-[#EAECE6] animate-pulse" />
          </div>
        </div>
        <div className="lg:col-span-7">
          <div className="h-[420px] w-full rounded-2xl bg-[#EAECE6] animate-pulse" />
        </div>
      </div>
    </div>
  );
}
