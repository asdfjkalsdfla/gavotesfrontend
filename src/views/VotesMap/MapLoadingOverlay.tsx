export function MapLoadingOverlay() {
  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
      <div className="flex items-center gap-2.5 rounded-full bg-white/90 px-4 py-2 text-[13px] font-medium text-slate-600 shadow-[0_4px_14px_rgba(15,23,42,0.16)] backdrop-blur-md">
        <div className="h-[18px] w-[18px] animate-spin rounded-full border-[2.5px] border-slate-300 border-t-[#3b6fb6]" />
        <span>Loading map data...</span>
      </div>
    </div>
  );
}
