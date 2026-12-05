import { cn } from "@/lib/utils";
import { PERSPECTIVE_3D } from "./useMapCamera";

const HEIGHT_SCALE_OPTIONS = [
  { label: "0.5×", value: 0.5, title: "Compact height (reduces overlap)" },
  { label: "1×", value: 1, title: "Standard 3D height" },
  { label: "1.5×", value: 1.5, title: "Exaggerated 3D height" },
] as const;

interface MapControlsToolbarProps {
  is3DMode: boolean;
  heightScaleMultiplier: number;
  onHeightScaleChange: (value: number) => void;
  onTogglePerspective: () => void;
  onRotateCamera: (deltaBearing: number) => void;
  onResetCamera: () => void;
}

const pillBaseClass =
  "flex items-center rounded-full bg-white/85 backdrop-blur-md backdrop-saturate-150 border border-slate-200/90 shadow-[0_4px_14px_rgba(15,23,42,0.14)] select-none";

export function MapControlsToolbar({
  is3DMode,
  heightScaleMultiplier,
  onHeightScaleChange,
  onTogglePerspective,
  onRotateCamera,
  onResetCamera,
}: MapControlsToolbarProps) {
  return (
    <div className="absolute top-3.5 left-3.5 z-10 flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={onTogglePerspective}
        className={cn(
          pillBaseClass,
          "gap-1.5 px-3.5 py-[7px] text-xs font-semibold text-slate-800 cursor-pointer transition-all duration-150 hover:-translate-y-px hover:shadow-[0_6px_18px_rgba(15,23,42,0.22)]",
        )}
        title={is3DMode ? "Click for 2D flat view (colors will display turnout)" : "Click for 3D perspective view (height displays turnout)"}
      >
        <span>{is3DMode ? "3D Perspective" : "2D Flat"}</span>
        <span className="text-[10px] font-medium text-slate-500">({is3DMode ? `${PERSPECTIVE_3D.pitch}°` : "0°"})</span>
      </button>

      {is3DMode && (
        <>
          <div className={cn(pillBaseClass, "p-[3px] text-[11px]")} title="Adjust 3D column height scale">
            <span className="pl-2 pr-[7px] font-medium text-slate-500">Height</span>
            {HEIGHT_SCALE_OPTIONS.map((opt) => {
              const isActive = heightScaleMultiplier === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onHeightScaleChange(opt.value)}
                  title={opt.title}
                  className={cn(
                    "rounded-full px-2 py-1 text-[11px] border-none cursor-pointer transition-colors duration-150",
                    isActive ? "bg-slate-800 text-white font-semibold" : "bg-transparent text-slate-600 font-medium",
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className={cn(pillBaseClass, "p-[3px]")}>
            <button
              type="button"
              onClick={() => onRotateCamera(-30)}
              title="Rotate map counter-clockwise (or right-click + drag)"
              className="rounded-full px-2 py-1 text-xs font-semibold text-slate-700 bg-transparent border-none cursor-pointer hover:text-slate-950"
            >
              ↺
            </button>
            <button
              type="button"
              onClick={() => onRotateCamera(30)}
              title="Rotate map clockwise (or right-click + drag)"
              className="rounded-full px-2 py-1 text-xs font-semibold text-slate-700 bg-transparent border-none cursor-pointer hover:text-slate-950"
            >
              ↻
            </button>
            <button
              type="button"
              onClick={onResetCamera}
              title="Reset camera angle and zoom"
              className="rounded-full px-[9px] py-1 text-[11px] font-semibold text-slate-600 bg-transparent border-none cursor-pointer hover:text-slate-950"
            >
              Reset
            </button>
          </div>
        </>
      )}
    </div>
  );
}
