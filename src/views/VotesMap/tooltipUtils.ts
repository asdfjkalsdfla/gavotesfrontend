import { formatMetricValue, getMetricValue } from "@/config/metrics";
import type CombinedElectionRow from "@/lib/electionResults/CombinedElectionRow";
import { resolveLocationRow } from "./mapUtils";
import type { GeoJSONFeature, MapFeatureProperties, MapPolygonItem } from "./types";

type TooltipObject = GeoJSONFeature | MapPolygonItem | MapFeatureProperties | null | undefined;

const resolveMetricValue = (props: MapFeatureProperties, row: CombinedElectionRow | undefined, metricId: string): number | undefined => {
  if (!metricId || metricId === "none") return undefined;
  if (typeof props[metricId] === "number") return props[metricId];
  return getMetricValue(row ?? (props as CombinedElectionRow), metricId);
};

export interface MapTooltipData {
  featureId?: string;
  name?: string;
  colorText?: string;
  elevationText?: string;
}

/**
 * Resolves formatted tooltip fields for a hovered map feature, looking up the latest
 * election metrics from `locationResults` by feature id when provided.
 */
export const extractTooltipData = ({
  object,
  colorApproach,
  elevationApproach,
  locationResults,
}: {
  object: TooltipObject;
  colorApproach: string;
  elevationApproach: string;
  locationResults?: Map<string, CombinedElectionRow> | null;
}): MapTooltipData | null => {
  if (!object) return null;

  const props: MapFeatureProperties =
    "properties" in object && object.properties && typeof object.properties === "object"
      ? (object.properties as MapFeatureProperties)
      : (object as MapFeatureProperties);
  const featureId = typeof props.id === "string" ? props.id : undefined;
  const row = resolveLocationRow(object, locationResults);

  const colorVal = resolveMetricValue(props, row, colorApproach);
  const elevationVal = elevationApproach !== "none" ? resolveMetricValue(props, row, elevationApproach) : undefined;

  const hasColorData = colorVal !== undefined && colorVal !== null;
  const hasElevationData = elevationVal !== undefined && elevationVal !== null;

  if (!hasColorData && !hasElevationData) {
    return featureId ? { featureId } : null;
  }

  return {
    featureId,
    name: props.CTYNAME || row?.CTYNAME || props.county || props.NAME || featureId,
    colorText: hasColorData ? formatMetricValue(colorVal, colorApproach) : undefined,
    elevationText: hasElevationData ? formatMetricValue(elevationVal, elevationApproach) : undefined,
  };
};
