function SkeletonBlock({ className }: { className: string }) {
  return (
    <div
      aria-hidden="true"
      className={`bg-[#F2F3F5] border border-[#E6E6E2] motion-safe:animate-pulse ${className}`}
    />
  );
}

/** Esqueleto editorial de grilla filtrada (CatalogFlashGrid) con cero CLS */
export function StoreGridSkeleton() {
  return (
    <section
      aria-busy="true"
      aria-label="Cargando colección editorial WECOM"
      className="flex-1 bg-[#FFFFFF] px-4 sm:px-6 lg:px-8 py-6 min-h-[calc(100vh-156px)]"
    >
      <div className="max-w-[1400px] mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#1C1917]/10">
          <div className="space-y-2">
            <SkeletonBlock className="h-3 w-28 rounded" />
            <SkeletonBlock className="h-7 w-64 sm:w-80 rounded-md" />
          </div>
          <div className="flex items-center gap-2">
            <SkeletonBlock className="h-9 w-28 rounded-lg" />
            <SkeletonBlock className="h-9 w-24 rounded-lg" />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-[#E6E6E2] bg-[#F8F9FA] p-3 space-y-3"
            >
              <SkeletonBlock className="aspect-[4/4.4] w-full rounded-lg" />
              <div className="space-y-2">
                <SkeletonBlock className="h-2.5 w-20 rounded" />
                <SkeletonBlock className="h-4 w-5/6 rounded" />
                <div className="flex items-center justify-between pt-1">
                  <SkeletonBlock className="h-4 w-24 rounded" />
                  <SkeletonBlock className="h-8 w-16 rounded-md" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Esqueleto editorial de detalle de producto (CategoryImmersionView) */
export function ImmersionProductSkeleton() {
  return (
    <section
      aria-busy="true"
      aria-label="Cargando ficha de producto WECOM"
      className="flex-1 bg-[#FFFFFF] px-4 sm:px-6 lg:px-8 py-6 min-h-[calc(100vh-112px)]"
    >
      <div className="max-w-[1400px] mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#1C1917]/10">
          <SkeletonBlock className="h-8 w-36 rounded-lg" />
          <SkeletonBlock className="h-5 w-44 rounded" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
          <div className="lg:col-span-7 space-y-4">
            <SkeletonBlock className="aspect-[4/4.2] max-h-[540px] w-full rounded-2xl" />
            <div className="flex gap-2.5 overflow-hidden">
              {Array.from({ length: 4 }).map((_, idx) => (
                <SkeletonBlock
                  key={idx}
                  className="w-16 h-16 shrink-0 rounded-xl"
                />
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 space-y-5">
            <div className="space-y-2.5">
              <SkeletonBlock className="h-3 w-28 rounded" />
              <SkeletonBlock className="h-8 w-11/12 rounded-md" />
              <SkeletonBlock className="h-4 w-3/4 rounded" />
            </div>

            <div className="p-4 rounded-xl border border-[#E6E6E2] bg-[#F8F9FA] space-y-3">
              <SkeletonBlock className="h-8 w-40 rounded-md" />
              <SkeletonBlock className="h-3 w-52 rounded" />
            </div>

            <div className="flex gap-2">
              {Array.from({ length: 3 }).map((_, idx) => (
                <SkeletonBlock key={idx} className="h-9 w-24 rounded-lg" />
              ))}
            </div>

            <div className="space-y-2.5 pt-2">
              <SkeletonBlock className="h-12 w-full rounded-xl" />
              <SkeletonBlock className="h-11 w-full rounded-xl" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Esqueleto editorial de Panel WECOM (DashboardView) */
export function DashboardSkeleton() {
  return (
    <section
      aria-busy="true"
      aria-label="Cargando panel WECOM"
      className="flex-1 bg-[#FFFFFF] px-4 sm:px-6 lg:px-8 py-6 min-h-[calc(100vh-112px)]"
    >
      <div className="max-w-[1280px] mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#1C1917]/10">
          <div className="space-y-2">
            <SkeletonBlock className="h-3 w-32 rounded" />
            <SkeletonBlock className="h-7 w-64 rounded-md" />
          </div>
          <SkeletonBlock className="h-9 w-36 rounded-lg" />
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-[#E6E6E2] bg-[#F8F9FA] p-4 space-y-2.5"
            >
              <SkeletonBlock className="h-3 w-24 rounded" />
              <SkeletonBlock className="h-7 w-28 rounded-md" />
              <SkeletonBlock className="h-2.5 w-20 rounded" />
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 rounded-xl border border-[#E6E6E2] bg-[#F8F9FA] p-5 space-y-4">
            <SkeletonBlock className="h-5 w-48 rounded" />
            <SkeletonBlock className="h-56 w-full rounded-xl" />
          </div>
          <div className="lg:col-span-5 rounded-xl border border-[#E6E6E2] bg-[#F8F9FA] p-5 space-y-3">
            <SkeletonBlock className="h-5 w-40 rounded" />
            {Array.from({ length: 4 }).map((_, idx) => (
              <SkeletonBlock key={idx} className="h-14 w-full rounded-lg" />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Esqueleto editorial de Espacio Comerciante (MerchantWorkspaceView) */
export function MerchantSkeleton() {
  return (
    <section
      aria-busy="true"
      aria-label="Cargando espacio de comercio WECOM"
      className="flex-1 bg-[#FFFFFF] px-4 sm:px-6 lg:px-8 py-6 min-h-[calc(100vh-112px)]"
    >
      <div className="max-w-[1320px] mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#1C1917]/10">
          <div className="space-y-2">
            <SkeletonBlock className="h-3 w-36 rounded" />
            <SkeletonBlock className="h-7 w-72 rounded-md" />
          </div>
          <div className="flex gap-2">
            <SkeletonBlock className="h-9 w-28 rounded-lg" />
            <SkeletonBlock className="h-9 w-36 rounded-lg" />
          </div>
        </div>

        <div className="flex gap-2 overflow-hidden pb-1">
          {Array.from({ length: 5 }).map((_, idx) => (
            <SkeletonBlock key={idx} className="h-9 w-28 shrink-0 rounded-lg" />
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-[#E6E6E2] bg-[#F8F9FA] p-4 space-y-3"
            >
              <SkeletonBlock className="h-4 w-32 rounded" />
              <SkeletonBlock className="h-24 w-full rounded-lg" />
                <SkeletonBlock className="h-3 w-2/3 rounded" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Esqueleto editorial del escenario de mascota 3D */
export function PetStageSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Preparando escenario de mascota"
      className="h-[245px] sm:h-[280px] w-full rounded-2xl border border-[#1A1816]/12 bg-[#FFFFFF] p-4 flex flex-col items-center justify-between"
    >
      <SkeletonBlock className="w-28 h-4 rounded-full" />
      <SkeletonBlock className="w-24 h-24 rounded-full" />
      <SkeletonBlock className="w-40 h-3 rounded-full" />
    </div>
  );
}
