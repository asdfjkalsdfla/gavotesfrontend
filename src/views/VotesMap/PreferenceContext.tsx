import React, { createContext, useContext, useMemo, useState } from "react";
import { DEFAULT_COLOR_APPROACH, DEFAULT_ELEVATION_APPROACH } from "@/config/defaults";
import { useSearchParamState } from "@/hooks/useSearchParamState";

export interface ITurnoutFilter {
  enabled: boolean;
  operator: "gte" | "lte";
  threshold: number;
}

interface IMapPreferenceContext {
  elevationApproach: string;
  updateElevationApproach: React.Dispatch<React.SetStateAction<string>>;
  colorApproach: string;
  updateColorApproach: React.Dispatch<React.SetStateAction<string>>;
  turnoutFilter: ITurnoutFilter;
  updateTurnoutFilter: React.Dispatch<React.SetStateAction<ITurnoutFilter>>;
}

export const MapPreferenceContext = createContext<IMapPreferenceContext | null>(null);

interface IProps {
  children: React.ReactNode;
}

export function MapsPreferenceContextProvider({ children }: IProps): React.ReactNode {
  const [elevationApproach, updateElevationApproach] = useSearchParamState(
    "elevationApproach",
    DEFAULT_ELEVATION_APPROACH,
  );
  const [colorApproach, updateColorApproach] = useSearchParamState("colorApproach", DEFAULT_COLOR_APPROACH);
  const [turnoutFilter, updateTurnoutFilter] = useState<ITurnoutFilter>({
    enabled: false,
    operator: "gte",
    threshold: 1.0,
  });

  const contextValue = useMemo<IMapPreferenceContext>(
    () => ({
      elevationApproach,
      updateElevationApproach,
      colorApproach,
      updateColorApproach,
      turnoutFilter,
      updateTurnoutFilter,
    }),
    [elevationApproach, updateElevationApproach, colorApproach, updateColorApproach, turnoutFilter],
  );

  return <MapPreferenceContext.Provider value={contextValue}>{children}</MapPreferenceContext.Provider>;
}

export function useMapPreference(): IMapPreferenceContext | null {
  return useContext(MapPreferenceContext);
}
