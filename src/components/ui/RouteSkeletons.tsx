function SkeletonBlock({ className = "" }: { className?: string }) {
  return <div className={`skeleton rounded-xl ${className}`} />;
}

export function DesaListSkeleton() {
  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <SkeletonBlock className="h-8 w-36" />
          <SkeletonBlock className="h-4 w-64" />
        </div>
        <SkeletonBlock className="h-12 w-24" />
      </div>
      <SkeletonBlock className="h-20 w-full" />
      <SkeletonBlock className="h-24 w-full" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, index) => (
          <div key={index} className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-2">
                <SkeletonBlock className="h-5 w-32" />
                <SkeletonBlock className="h-4 w-24" />
              </div>
              <SkeletonBlock className="h-6 w-16 rounded-full" />
            </div>
            <SkeletonBlock className="mt-4 h-4 w-full" />
            <SkeletonBlock className="mt-2 h-4 w-3/4" />
            <SkeletonBlock className="mt-4 h-2.5 w-full rounded-full" />
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <SkeletonBlock className="h-14" />
              <SkeletonBlock className="h-14" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function DesaDetailSkeleton() {
  return (
    <div className="mx-auto max-w-5xl space-y-4 px-4 py-5 sm:space-y-5 sm:px-6" role="status">
      <div className="loading-bar" aria-hidden />
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">Memuat data desa…</p>
        <SkeletonBlock className="h-10 w-28" />
      </div>
      <div className="lux-card grid overflow-hidden lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-4 p-4 sm:p-7">
          <SkeletonBlock className="h-9 w-3/4" />
          <SkeletonBlock className="h-4 w-1/2" />
          <SkeletonBlock className="h-7 w-44 rounded-full" />
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            {Array.from({ length: 4 }).map((_, index) => (
              <SkeletonBlock key={index} className="h-[4.5rem] rounded-2xl" />
            ))}
          </div>
        </div>
        <SkeletonBlock className="h-48 rounded-none lg:h-full" />
      </div>
      <SkeletonBlock className="h-11 w-full rounded-full" />
      {Array.from({ length: 2 }).map((_, index) => (
        <div key={index} className="lux-card space-y-3 p-4 sm:p-6">
          <SkeletonBlock className="h-6 w-40" />
          <SkeletonBlock className="h-4 w-full" />
          <SkeletonBlock className="h-4 w-5/6" />
          <SkeletonBlock className="h-4 w-2/3" />
        </div>
      ))}
    </div>
  );
}

export function SuaraWargaSkeleton() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="rounded-3xl bg-indigo-50 p-6 sm:p-8">
        <SkeletonBlock className="h-6 w-40" />
        <SkeletonBlock className="mt-4 h-9 w-56" />
        <SkeletonBlock className="mt-3 h-16 w-full" />
        <div className="mt-5 flex gap-4">
          <SkeletonBlock className="h-10 w-20" />
          <SkeletonBlock className="h-10 w-20" />
          <SkeletonBlock className="h-10 w-24" />
        </div>
      </div>
      <SkeletonBlock className="h-24 w-full" />
      <SkeletonBlock className="h-28 w-full" />
      {Array.from({ length: 3 }).map((_, index) => (
        <SkeletonBlock key={index} className="h-40 w-full" />
      ))}
    </div>
  );
}
