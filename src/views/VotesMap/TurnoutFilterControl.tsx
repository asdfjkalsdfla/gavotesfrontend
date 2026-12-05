import { numberFormatPercent, numberFormatRatio } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ITurnoutFilter } from "./PreferenceContext";
import type { TurnoutStats } from "./types";

const FILTER_MODE_BUTTONS = [
  { key: "off", label: "Off", title: "Show all locations" },
  { key: "gte", label: "≥ Above", title: "Find locations at or above turnout threshold" },
  { key: "lte", label: "≤ Below", title: "Find locations at or below turnout threshold" },
] as const;

interface TurnoutFilterToggleButtonsProps {
  turnoutFilter: ITurnoutFilter;
  onTurnoutFilterChange: (next: ITurnoutFilter) => void;
  defaultThreshold: number;
}

export function TurnoutFilterToggleButtons({ turnoutFilter, onTurnoutFilterChange, defaultThreshold }: TurnoutFilterToggleButtonsProps) {
  return (
    <div role="group" aria-label="Same-Day Turnout Filter Mode" className="inline-flex gap-0.5 rounded-md bg-slate-100 p-0.5">
      {FILTER_MODE_BUTTONS.map((btn) => {
        const isActive = btn.key === "off" ? !turnoutFilter.enabled : Boolean(turnoutFilter.enabled && turnoutFilter.operator === btn.key);
        return (
          <button
            key={btn.key}
            type="button"
            title={btn.title}
            onClick={() => {
              if (btn.key === "off" || isActive) {
                onTurnoutFilterChange({ ...turnoutFilter, enabled: false });
              } else {
                onTurnoutFilterChange({
                  enabled: true,
                  operator: btn.key,
                  threshold: turnoutFilter.enabled ? turnoutFilter.threshold : defaultThreshold,
                });
              }
            }}
            className={cn(
              "rounded px-1.5 py-0.5 text-[10px] border-none cursor-pointer transition-colors duration-150",
              isActive ? "bg-slate-800 text-white font-semibold" : "bg-transparent text-slate-600 font-medium",
            )}
          >
            {btn.label}
          </button>
        );
      })}
    </div>
  );
}

interface TurnoutFilterSliderProps {
  turnoutFilter: ITurnoutFilter;
  onTurnoutFilterChange: (next: ITurnoutFilter) => void;
  sliderMin: number;
  sliderMax: number;
  clampedThreshold: number;
  turnoutStats?: TurnoutStats;
  isCountyLevel: boolean;
}

export function TurnoutFilterSlider({
  turnoutFilter,
  onTurnoutFilterChange,
  sliderMin,
  sliderMax,
  clampedThreshold,
  turnoutStats,
  isCountyLevel,
}: TurnoutFilterSliderProps) {
  return (
    <div className="mt-1.5">
      <div className="mb-[3px] flex items-center justify-between text-[11px]">
        <span className="font-semibold text-slate-900">
          {turnoutFilter.operator === "lte" ? "≤" : "≥"} {numberFormatRatio.format(clampedThreshold)}×{" "}
          <span className="font-medium text-slate-500">({numberFormatPercent.format(clampedThreshold)})</span>
        </span>
        {turnoutStats && turnoutStats.totalCount > 0 && (
          <span
            data-testid="turnout-filter-match-count"
            className={cn(
              "rounded-full px-1.5 py-px text-[10px] font-semibold",
              turnoutStats.matchCount > 0 ? "bg-blue-50 text-blue-700" : "bg-red-50 text-red-700",
            )}
          >
            {turnoutStats.matchCount} / {turnoutStats.totalCount} {isCountyLevel ? "counties" : "precincts"}
          </span>
        )}
      </div>

      <input
        type="range"
        aria-label="Same-Day Turnout Threshold"
        min={sliderMin}
        max={sliderMax}
        step={0.01}
        value={clampedThreshold}
        onChange={(e) => {
          onTurnoutFilterChange({
            ...turnoutFilter,
            enabled: true,
            threshold: parseFloat(e.target.value),
          });
        }}
        className="my-0.5 w-full cursor-pointer accent-slate-800"
      />
    </div>
  );
}
