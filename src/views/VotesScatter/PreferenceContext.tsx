import React, { createContext, useContext, useMemo } from "react";
import { DEFAULT_SCATTER_X_AXIS, DEFAULT_SCATTER_Y_AXIS } from "@/config/defaults";
import { SCATTER_Y_METRICS } from "@/config/metrics";
import { useSearchParamState } from "@/hooks/useSearchParamState";

const VALID_SCATTER_Y_METRICS: ReadonlySet<string> = new Set(SCATTER_Y_METRICS);

interface IScatterPlotPreferenceContext {
  scatterXAxis: string;
  updateScatterXAxis: React.Dispatch<React.SetStateAction<string>>;
  scatterYAxis: string;
  updateScatterYAxis: React.Dispatch<React.SetStateAction<string>>;
}

export const ScatterContext = createContext<IScatterPlotPreferenceContext | null>(null);

interface IProps {
  children: React.ReactNode;
}

export function ScatterPlotPreferenceContextProvider({ children }: IProps): React.ReactNode {
  const [scatterXAxis, updateScatterXAxis] = useSearchParamState("scatterXAxis", DEFAULT_SCATTER_X_AXIS);
  const [rawScatterYAxis, updateScatterYAxis] = useSearchParamState("scatterYAxis", DEFAULT_SCATTER_Y_AXIS);
  const scatterYAxis = VALID_SCATTER_Y_METRICS.has(rawScatterYAxis) ? rawScatterYAxis : DEFAULT_SCATTER_Y_AXIS;

  const contextValue = useMemo<IScatterPlotPreferenceContext>(
    () => ({
      scatterXAxis,
      updateScatterXAxis,
      scatterYAxis,
      updateScatterYAxis,
    }),
    [scatterXAxis, updateScatterXAxis, scatterYAxis, updateScatterYAxis],
  );

  return <ScatterContext.Provider value={contextValue}>{children}</ScatterContext.Provider>;
}

export function useScatterPreference(): IScatterPlotPreferenceContext | null {
  return useContext(ScatterContext);
}
