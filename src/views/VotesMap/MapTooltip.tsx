import type { MapTooltipData } from "./tooltipUtils";

/**
 * Resets deck.gl's built-in TooltipWidget container so the Tailwind <MapTooltip /> card
 * controls all visual styling without an extra dark outer frame.
 */
export const TOOLTIP_CONTAINER_STYLE: Partial<CSSStyleDeclaration> = {
  backgroundColor: "transparent",
  padding: "0",
  color: "inherit",
  pointerEvents: "none",
};

interface MapTooltipProps {
  data: MapTooltipData;
}

export function MapTooltip({ data }: MapTooltipProps) {
  return (
    <div
      data-testid="map-tooltip"
      className="pointer-events-none rounded-lg border border-white/15 bg-slate-900/92 px-3 py-2 text-xs text-slate-50 shadow-[0_8px_20px_rgba(15,23,42,0.32)] backdrop-blur-md"
    >
      {data.name && <div className="mb-1 border-b border-slate-400/25 pb-0.5 text-[13px] font-bold text-slate-50">{data.name}</div>}
      {data.colorText && <div className="font-medium leading-snug text-slate-50">Color: {data.colorText}</div>}
      {data.elevationText && <div className="font-medium leading-snug text-slate-300">Height: {data.elevationText}</div>}
    </div>
  );
}
