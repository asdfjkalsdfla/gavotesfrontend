import elections from "@/data/elections.json";
import type { ColorApproach, ElevationApproach, ScatterXMetric, ScatterYMetric } from "./metrics";

export const DEFAULT_CURRENT_ELECTION = elections.find((e) => e.isCurrentElection)?.name || "2026_general";
export const DEFAULT_ABSENTEE_BASE_ELECTION = "2022_general";
export const DEFAULT_RESULTS_RACE_CURRENT_ID = "2026_general||US Senate";
export const DEFAULT_RESULTS_RACE_PREVIOUS_ID = "2024_general||President";

export const DEFAULT_COLOR_APPROACH: ColorApproach = "voteShare";
export const DEFAULT_ELEVATION_APPROACH: ElevationApproach = "none";
export const DEFAULT_SCATTER_X_AXIS: ScatterXMetric = "voteShare";
export const DEFAULT_SCATTER_Y_AXIS: ScatterYMetric = "absenteeTurnoutSameDay";
