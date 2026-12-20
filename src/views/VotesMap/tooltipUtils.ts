import { numberFormat, numberFormatCurrency, numberFormatPercent } from "@/lib/format";
import { formatMetricValue, getMetric, getMetricValue } from "@/config/metrics";
import type CombinedElectionRow from "@/lib/electionResults/CombinedElectionRow";
import type { GeoJSONFeature, MapFeatureProperties } from "./types";

type TooltipObject = GeoJSONFeature | MapFeatureProperties | null | undefined;

const extractLookup = (object: NonNullable<TooltipObject>): { lookup: MapFeatureProperties; featureId?: string } => {
  if ("properties" in object && object.properties && typeof object.properties === "object") {
    const props = object.properties as MapFeatureProperties;
    return { lookup: props, featureId: props.id };
  }
  return { lookup: object as MapFeatureProperties };
};

const resolveMetricValue = (lookup: MapFeatureProperties, metricId: string): number | undefined => {
  if (!metricId || metricId === "none") return undefined;
  if (typeof lookup[metricId] === "number") return lookup[metricId];
  return getMetricValue(lookup as CombinedElectionRow, metricId);
};

export interface MapTooltipResult {
  html: string;
  style: Record<string, string>;
}

/**
 * Creates a tooltip for map features based on color and elevation data
 */
export const createMapTooltip = ({
  object,
  colorApproach,
  elevationApproach,
  updateActiveHover,
}: {
  object: TooltipObject;
  colorApproach: string;
  elevationApproach: string;
  updateActiveHover: (hover: string | null) => void;
}): MapTooltipResult | null => {
  if (!object) {
    updateActiveHover(null);
    return null;
  }

  const { lookup, featureId } = extractLookup(object);
  if (featureId) {
    updateActiveHover(featureId);
  }

  const colorVal = resolveMetricValue(lookup, colorApproach);
  const elevationVal = elevationApproach !== "none" ? resolveMetricValue(lookup, elevationApproach) : undefined;

  const hasColorData = colorVal !== undefined && colorVal !== null;
  const hasElevationData = elevationVal !== undefined && elevationVal !== null;

  if (!hasColorData && !hasElevationData) {
    return null;
  }

  const name = lookup.CTYNAME || lookup.county || lookup.NAME || lookup.id;
  const titleHtml = name
    ? `<div style="font-weight: 700; font-size: 13px; color: #f8fafc; margin-bottom: 4px; padding-bottom: 3px; border-bottom: 1px solid rgba(148, 163, 184, 0.25);">${name}</div>`
    : "";

  const colorHtml = hasColorData
    ? `<div style="font-size: 12px; color: #f8fafc; font-weight: 500; line-height: 1.45;">Color: ${formatMetricValue(colorVal, colorApproach)}</div>`
    : "";
  const elevationHtml = hasElevationData
    ? `<div style="font-size: 12px; color: #cbd5e1; font-weight: 500; line-height: 1.45;">Height: ${formatMetricValue(elevationVal, elevationApproach)}</div>`
    : "";

  return {
    html: `${titleHtml}${colorHtml}${elevationHtml}`,
    style: {
      backgroundColor: "rgba(15, 23, 42, 0.92)",
      backdropFilter: "blur(8px)",
      WebkitBackdropFilter: "blur(8px)",
      color: "#f8fafc",
      borderRadius: "8px",
      padding: "8px 12px",
      boxShadow: "0 8px 20px rgba(15, 23, 42, 0.32)",
      border: "1px solid rgba(255, 255, 255, 0.14)",
      fontSize: "12px",
      pointerEvents: "none",
    },
  };
};

/**
 * Determines if a feature should show a tooltip based on available data
 */
export const shouldShowTooltip = (object: TooltipObject, colorApproach: string, elevationApproach: string): boolean => {
  if (!object) return false;

  const { lookup } = extractLookup(object);
  const colorVal = resolveMetricValue(lookup, colorApproach);
  const elevationVal = elevationApproach !== "none" ? resolveMetricValue(lookup, elevationApproach) : undefined;

  return (colorVal !== undefined && colorVal !== null) || (elevationVal !== undefined && elevationVal !== null);
};

/**
 * Formats a value based on the color approach type
 */
export const formatTooltipValue = (value: number, colorApproach: string): string => {
  const fmt = getMetric(colorApproach)?.format;
  if (fmt === "partyMargin") return numberFormat.format(value);
  if (fmt === "currency") return numberFormatCurrency.format(value);
  return numberFormatPercent.format(value);
};
