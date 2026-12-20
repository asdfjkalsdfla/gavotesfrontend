import { useMemo } from "react";
import { MAP_BUBBLE_METRICS, getMetric, getMetricLabel } from "@/config/metrics";
import { numberFormatPercent, numberFormatRatio, numberFormat, numberFormatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ITurnoutFilter } from "./PreferenceContext";
import { TurnoutFilterSlider, TurnoutFilterToggleButtons } from "./TurnoutFilterControl";
import type { RGBColor, ScaleToColorFunction, TurnoutStats } from "./types";

export const toCssColor = (color: RGBColor | string | null | undefined): string => {
  if (!color) return "transparent";
  if (Array.isArray(color)) {
    const [r, g, b, a] = color;
    if (a !== undefined) {
      const alpha = a > 1 ? a / 255 : a;
      return `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${alpha})`;
    }
    return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
  }
  return String(color);
};

const formatScaleValue = (val: number | undefined | null, metricId: string | undefined): string => {
  if (val === undefined || val === null) return "";
  const format = getMetric(metricId)?.format;
  if (format === "ratio") return `${numberFormatRatio.format(val)}×`;
  if (format === "currency") return numberFormatCurrency.format(val);
  if (format === "integer") return numberFormat.format(val);
  return numberFormatPercent.format(val);
};

function BubbleLegend({ colorApproach }: { colorApproach: string }) {
  return (
    <div>
      <div className="mb-1.5 text-[11px] font-semibold text-slate-700">
        {getMetric(colorApproach) ? getMetricLabel(colorApproach, "legend") : "Vote Margin"}
      </div>
      <div className="mb-1 flex items-center gap-3.5">
        <div className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-full border-[1.5px] border-[rgb(170,57,57)] bg-[rgba(170,57,57,0.65)]" />
          <span className="text-[11px] font-medium text-slate-700">Republican</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-full border-[1.5px] border-[rgb(17,62,103)] bg-[rgba(17,62,103,0.65)]" />
          <span className="text-[11px] font-medium text-slate-700">Democratic</span>
        </div>
      </div>
      <div className="text-[10px] italic text-slate-500">Circle size indicates margin volume</div>
    </div>
  );
}

function ColorGradientLegend({
  colorApproach,
  gradientStyle,
  scaleMin,
  scaleMax,
}: {
  colorApproach: string;
  gradientStyle: string;
  scaleMin: number;
  scaleMax: number;
}) {
  return (
    <div>
      <div className="mb-[5px] text-[11px] font-semibold text-slate-700">
        {getMetric(colorApproach) ? getMetricLabel(colorApproach, "legend") : "Color Scale"}
      </div>
      <div className="h-3 w-full rounded shadow-[inset_0_0_0_1px_rgba(0,0,0,0.1)]" style={{ background: gradientStyle }} />
      {colorApproach === "voteShare" ? (
        <div className="mt-1 flex justify-between text-[11px]">
          <span className="font-semibold text-red-700">R 100%</span>
          <span className="text-slate-500">Tie</span>
          <span className="font-semibold text-blue-700">D 100%</span>
        </div>
      ) : colorApproach === "voteSwing" ? (
        <div className="mt-1 flex justify-between text-[11px]">
          <span className="font-semibold text-red-700">R +{numberFormatPercent.format(Math.abs(scaleMin))}</span>
          <span className="text-slate-500">0%</span>
          <span className="font-semibold text-blue-700">D +{numberFormatPercent.format(scaleMax)}</span>
        </div>
      ) : (
        <div className="mt-1 flex justify-between text-[11px] text-slate-500">
          <span>{formatScaleValue(scaleMin, colorApproach)}</span>
          <span>{formatScaleValue(scaleMax, colorApproach)}</span>
        </div>
      )}
    </div>
  );
}

export interface MapScaleProps {
  scaleToColorFunction: ScaleToColorFunction | null;
  scaleMin: number;
  scaleMax: number;
  colorApproach: string;
  elevationMin?: number;
  elevationMax?: number;
  elevationApproach?: string;
  turnoutFilter?: ITurnoutFilter;
  onTurnoutFilterChange?: (next: ITurnoutFilter) => void;
  turnoutStats?: TurnoutStats;
  isCountyLevel?: boolean;
}

export default function MapScale({
  scaleToColorFunction,
  scaleMin,
  scaleMax,
  colorApproach,
  elevationMin,
  elevationMax,
  elevationApproach,
  turnoutFilter,
  onTurnoutFilterChange,
  turnoutStats,
  isCountyLevel = true,
}: MapScaleProps) {
  const isScatterPlot = MAP_BUBBLE_METRICS.has(colorApproach);

  const gradientStyle = useMemo(() => {
    if (!scaleToColorFunction || isScatterPlot) return null;
    const samples = 25;
    const stops = Array.from({ length: samples }, (_, i) => {
      const t = i / (samples - 1);
      const color = scaleToColorFunction(t);
      return `${toCssColor(color)} ${(t * 100).toFixed(1)}%`;
    });
    return `linear-gradient(to right, ${stops.join(", ")})`;
  }, [scaleToColorFunction, isScatterPlot]);

  const showElevationScale = Boolean(
    !isScatterPlot && elevationApproach && elevationApproach !== "none" && elevationMin !== undefined && elevationMax !== undefined,
  );

  const isTurnoutElevation = elevationApproach === "absenteeTurnoutSameDay" || elevationApproach === "absenteeTurnoutTotal";

  const showTurnoutFilter = Boolean(
    turnoutFilter &&
    onTurnoutFilterChange &&
    ((showElevationScale && isTurnoutElevation) || colorApproach === "absenteeTurnoutSameDay" || turnoutFilter?.enabled),
  );

  const rawMin =
    isTurnoutElevation && elevationMin !== undefined ? elevationMin : turnoutStats?.min !== undefined && turnoutStats.totalCount > 0 ? turnoutStats.min : 0.5;
  const rawMax =
    isTurnoutElevation && elevationMax !== undefined ? elevationMax : turnoutStats?.max !== undefined && turnoutStats.totalCount > 0 ? turnoutStats.max : 1.5;

  const sliderMin = Math.max(0, Math.floor(rawMin * 100) / 100);
  const sliderMax = Math.max(sliderMin + 0.05, Math.ceil(rawMax * 100) / 100);
  const hasParityInRange = sliderMin <= 1.0 && sliderMax >= 1.0;
  const midThreshold = Number(((sliderMin + sliderMax) / 2).toFixed(2));

  const currentThreshold = Number(turnoutFilter?.threshold);
  const defaultThreshold =
    Number.isFinite(currentThreshold) && currentThreshold >= sliderMin && currentThreshold <= sliderMax
      ? currentThreshold
      : hasParityInRange
        ? 1.0
        : midThreshold;

  const clampedThreshold =
    turnoutFilter?.threshold !== undefined ? Math.min(sliderMax, Math.max(sliderMin, Number(turnoutFilter.threshold))) : defaultThreshold;

  if (!gradientStyle && !isScatterPlot && !showElevationScale && !showTurnoutFilter) {
    return null;
  }

  const hasColorSection = Boolean(gradientStyle || isScatterPlot);

  return (
    <div className="pointer-events-auto absolute bottom-5 left-3.5 z-20 min-w-[235px] max-w-[300px] rounded-lg border border-slate-200 bg-white/95 px-3 py-2.5 text-xs shadow-[0_2px_10px_rgba(0,0,0,0.18)] backdrop-blur-sm">
      {isScatterPlot && <BubbleLegend colorApproach={colorApproach} />}

      {gradientStyle && <ColorGradientLegend colorApproach={colorApproach} gradientStyle={gradientStyle} scaleMin={scaleMin} scaleMax={scaleMax} />}

      {showElevationScale && (
        <div className={cn(hasColorSection && "mt-2.5 border-t border-slate-200 pt-2")}>
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-700">
            <span className="inline-flex items-center gap-1.5">
              <span>Height: {elevationApproach === "absenteeVotes" ? "Absentee Votes" : "Turnout Ratio"}</span>
              <span aria-hidden="true" className="inline-flex h-3 items-end gap-0.5">
                {[4, 7, 10, 12].map((h) => (
                  <span key={h} className="w-[3px] rounded-[1px] bg-slate-500" style={{ height: h, opacity: 0.35 + (h / 12) * 0.55 }} />
                ))}
              </span>
            </span>
            {showTurnoutFilter && isTurnoutElevation && turnoutFilter && onTurnoutFilterChange && (
              <TurnoutFilterToggleButtons turnoutFilter={turnoutFilter} onTurnoutFilterChange={onTurnoutFilterChange} defaultThreshold={defaultThreshold} />
            )}
          </div>

          {showTurnoutFilter && isTurnoutElevation && turnoutFilter?.enabled && onTurnoutFilterChange && (
            <TurnoutFilterSlider
              turnoutFilter={turnoutFilter}
              onTurnoutFilterChange={onTurnoutFilterChange}
              sliderMin={sliderMin}
              sliderMax={sliderMax}
              clampedThreshold={clampedThreshold}
              turnoutStats={turnoutStats}
              isCountyLevel={isCountyLevel}
            />
          )}

          <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
            {showTurnoutFilter && isTurnoutElevation && turnoutFilter?.enabled && onTurnoutFilterChange ? (
              <>
                <button
                  type="button"
                  title="Set threshold to minimum"
                  onClick={() => onTurnoutFilterChange({ ...turnoutFilter, enabled: true, threshold: sliderMin })}
                  className="cursor-pointer border-none bg-transparent p-0 text-[11px] text-slate-500 hover:text-slate-800"
                >
                  {formatScaleValue(elevationMin, elevationApproach)} (Min)
                </button>
                <button
                  type="button"
                  title={hasParityInRange ? "Snap to 1.00× (100% parity)" : "Snap to midpoint"}
                  onClick={() =>
                    onTurnoutFilterChange({
                      ...turnoutFilter,
                      enabled: true,
                      threshold: hasParityInRange ? 1.0 : midThreshold,
                    })
                  }
                  className={cn(
                    "cursor-pointer rounded border border-slate-300 px-1.5 py-px text-[10px] font-semibold text-slate-700",
                    Math.abs(clampedThreshold - (hasParityInRange ? 1.0 : midThreshold)) < 0.005 ? "bg-slate-200" : "bg-slate-50",
                  )}
                >
                  {hasParityInRange ? "1.00× Parity" : `${numberFormatRatio.format(midThreshold)}× Mid`}
                </button>
                <button
                  type="button"
                  title="Set threshold to maximum"
                  onClick={() => onTurnoutFilterChange({ ...turnoutFilter, enabled: true, threshold: sliderMax })}
                  className="cursor-pointer border-none bg-transparent p-0 text-[11px] text-slate-500 hover:text-slate-800"
                >
                  {formatScaleValue(elevationMax, elevationApproach)} (Max)
                </button>
              </>
            ) : (
              <>
                <span>{formatScaleValue(elevationMin, elevationApproach)} (Min)</span>
                <span>{formatScaleValue(elevationMax, elevationApproach)} (Max)</span>
              </>
            )}
          </div>
        </div>
      )}

      {!showElevationScale && showTurnoutFilter && turnoutFilter && onTurnoutFilterChange && (
        <div className={cn(hasColorSection && "mt-2.5 border-t border-slate-200 pt-2")}>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-700">Turnout Ratio</span>
            <TurnoutFilterToggleButtons turnoutFilter={turnoutFilter} onTurnoutFilterChange={onTurnoutFilterChange} defaultThreshold={defaultThreshold} />
          </div>
          {turnoutFilter.enabled && (
            <TurnoutFilterSlider
              turnoutFilter={turnoutFilter}
              onTurnoutFilterChange={onTurnoutFilterChange}
              sliderMin={sliderMin}
              sliderMax={sliderMax}
              clampedThreshold={clampedThreshold}
              turnoutStats={turnoutStats}
              isCountyLevel={isCountyLevel}
            />
          )}
        </div>
      )}
    </div>
  );
}
