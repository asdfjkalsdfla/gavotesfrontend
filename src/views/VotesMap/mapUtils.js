import { quantile, normalizeZeroOne, normalizeZeroCenterToZeroOne } from "@/lib/math";
import { MAP_BUBBLE_METRICS, getMetricValue } from "@/config/metrics";
import { interpolateGreens, interpolateBlues, interpolateReds } from "d3-scale-chromatic";
import { scaleLinear } from "d3-scale";

// Color scale constants - high-contrast election cartography palette
// Carefully calibrated for Georgia's county distribution to eliminate washed-out pinks
// and maximize perceptual distinction between solid, moderate, lean, and competitive counties.
const COLOR_SCALE_DEM_V_REP = scaleLinear()
  .domain([0.0, 0.2, 0.3, 0.38, 0.45, 0.49, 0.5, 0.51, 0.55, 0.62, 0.7, 0.8, 1.0])
  .range([
    [128, 20, 28], // 0.00: Deep Garnet
    [170, 36, 38], // 0.20 (>80% R): Rich Crimson
    [198, 58, 56], // 0.30 (70-80% R): Brick Red
    [224, 110, 106], // 0.38 (62-70% R): Warm Coral Red
    [238, 168, 164], // 0.45 (55-62% R): Soft Rose
    [242, 206, 206], // 0.49 (51-55% R): Subtle Blush
    [246, 246, 248], // 0.50 (Tie): Clean Crisp Neutral Off-White
    [206, 222, 244], // 0.51 (51-55% D): Subtle Ice
    [158, 192, 232], // 0.55 (55-62% D): Soft Slate Blue
    [88, 148, 212], // 0.62 (62-70% D): Vibrant Steel Blue
    [36, 100, 180], // 0.70 (70-80% D): Classic Election Blue
    [16, 56, 136], // 0.80 (>80% D): Deep Navy Blue
    [8, 28, 88], // 1.00: Midnight Navy
  ]);

// Utility function to convert D3 color to array
export const convertD3ColorToArray = (color) =>
  color
    .replace("rgb(", "")
    .replace(")", "")
    .split(",")
    .map((val) => parseInt(val, 10));

// Elevation function factory
export const createElevationFunction = (elevationApproach, isCountyLevel, locationResults, heightScaleMultiplier = 1) => {
  const baseElevation = isCountyLevel ? 600 : 200;
  const heightScale = (isCountyLevel ? 24000 : 6000) * heightScaleMultiplier;
  // Gentle power curve (0.82) preserves clear height hierarchy without turning mid-range counties into a wall
  const shapeHeight = (n) => Math.pow(Math.min(1, Math.max(0, n)), isCountyLevel ? 0.82 : 0.85);
  let elevationMin = 0;
  let elevationMax = 1;

  if (elevationApproach === "none") {
    return { elevationFunction: null, elevationMin: 0, elevationMax: 0 };
  }

  if (elevationApproach === "absenteeVotes") {
    const values = [...locationResults.values()]
      .map((datapoint) => getMetricValue(datapoint, "absenteeVotes"))
      .filter((v) => typeof v === "number" && Number.isFinite(v));
    elevationMin = values.length > 0 ? Math.min(...values) : 0;
    elevationMax = values.length > 0 ? Math.max(...values) : 1;
    const elevationFunction = (f) => {
      const votes = getMetricValue(f.properties, "absenteeVotes");
      return votes ? baseElevation + votes * (isCountyLevel ? 0.25 : 1.5) * heightScaleMultiplier : 0;
    };
    return { elevationFunction, elevationMin, elevationMax };
  }

  const metricId = elevationApproach === "absenteeTurnoutSameDay" ? "absenteeTurnoutSameDay" : "absenteeTurnoutTotal";
  const values = [...locationResults.values()]
    .map((datapoint) => getMetricValue(datapoint, metricId))
    .filter((v) => typeof v === "number" && Number.isFinite(v));

  if (values.length > 0) {
    [elevationMin, elevationMax] = quantile(values, isCountyLevel ? [0.0, 1.0] : [0.02, 0.98]);
  }

  const elevationFunction = (f) => {
    const rawVal = getMetricValue(f.properties, metricId);
    if (rawVal === undefined || rawVal === null) return 0;
    // When all counties have identical values (e.g. comparing year to itself)
    if (elevationMax <= elevationMin) {
      return baseElevation + heightScale * 0.4;
    }
    const normalized = normalizeZeroOne(rawVal, elevationMin, elevationMax);
    return normalized !== undefined ? baseElevation + shapeHeight(normalized) * heightScale : 0;
  };
  return { elevationFunction, elevationMin, elevationMax };
};

const MISSING_DATA_COLOR = [200, 204, 202, 180];

// Color function factory
export const createColorFunction = (colorApproach, isCountyLevel, locationResults) => {
  if (MAP_BUBBLE_METRICS.has(colorApproach)) {
    // Bubble approaches use proportional circles instead of a continuous choropleth ramp
    return { colorFunction: null, scaleToColorFunction: null, scaleMin: 0, scaleMax: 0 };
  }

  if (colorApproach === "voteSwing") {
    const [firstMin, firstMax] = quantile(
      [...locationResults.values()].map((datapoint) => getMetricValue(datapoint, "voteSwing")),
      isCountyLevel ? [0.01, 0.99] : [0.02, 0.98],
    );
    const scaleMin = Math.abs(firstMin) > Math.abs(firstMax) ? -1 * Math.abs(firstMin) : -1 * Math.abs(firstMax);
    const scaleMax = -1 * scaleMin;
    const scaleToColorFunction = (value) => (value < 0.5 ? interpolateReds(1 - 2 * value) : interpolateBlues(2 * (value - 0.5)));

    const colorFunction = (f) => {
      const perAdjusted = normalizeZeroCenterToZeroOne(getMetricValue(f.properties, "voteSwing"), scaleMin, scaleMax);
      const color = !(perAdjusted === undefined) ? scaleToColorFunction(perAdjusted) : [255, 255, 255, 0];
      return convertD3ColorToArray(color);
    };
    return { colorFunction, scaleToColorFunction, scaleMin, scaleMax };
  }

  if (!colorApproach || colorApproach === "voteShare") {
    const scaleToColorFunction = COLOR_SCALE_DEM_V_REP;
    const colorFunction = (f) => {
      const value = getMetricValue(f.properties, "voteShare");
      if (value === undefined || value === null) return MISSING_DATA_COLOR;
      return scaleToColorFunction(value);
    };
    return { colorFunction, scaleToColorFunction, scaleMin: 0, scaleMax: 1 };
  }

  // Sequential continuous choropleth metrics (turnout, absentee, demographics)
  const [scaleMin, scaleMax] = quantile(
    [...locationResults.values()].map((datapoint) => getMetricValue(datapoint, colorApproach)),
    isCountyLevel ? [0.01, 0.99] : [0.02, 0.98],
  );
  const scaleToColorFunction = colorApproach === "absenteeVotes" ? interpolateBlues : interpolateGreens;
  const colorFunction = (f) => {
    const rawVal = getMetricValue(f.properties, colorApproach);
    if (rawVal === undefined || rawVal === null) return MISSING_DATA_COLOR;
    const value = normalizeZeroOne(rawVal, scaleMin, scaleMax);
    const color = scaleToColorFunction(value ?? 0);
    return convertD3ColorToArray(color);
  };
  return { colorFunction, scaleToColorFunction, scaleMin, scaleMax };
};

// Data processing utilities
export const processGeoJSONData = (dataGeoJSONBase, locationResults) => {
  if (!dataGeoJSONBase || !locationResults) return null;

  const features = dataGeoJSONBase.features.map((feature) => {
    const votingResultRaw = feature.properties;
    const properties = locationResults.has(votingResultRaw?.id) ? locationResults.get(votingResultRaw.id) : {};
    return {
      ...feature,
      properties: { ...feature.properties, ...properties },
    };
  });

  return { ...dataGeoJSONBase, features };
};

export const extractSimpleData = (dataGeoJSONBase) => {
  return dataGeoJSONBase?.features?.map((feature) => feature.properties) || [];
};

// Extract Same-Day Absentee Turnout ratio from either a GeoJSON feature or a properties/row object
export const getTurnoutSameDayValue = (item) => {
  const props = item?.properties ?? item;
  const val = getMetricValue(props, "absenteeTurnoutSameDay");
  return typeof val === "number" && Number.isFinite(val) ? val : undefined;
};

// Build a filter predicate for absenteeTurnoutSameDay threshold filtering
export const createTurnoutFilterPredicate = (turnoutFilter) => {
  if (!turnoutFilter || !turnoutFilter.enabled) return null;
  const threshold = Number(turnoutFilter.threshold);
  if (!Number.isFinite(threshold)) return null;
  const operator = turnoutFilter.operator === "lte" ? "lte" : "gte";

  return (item) => {
    const val = getTurnoutSameDayValue(item);
    if (val === undefined) return false;
    return operator === "lte" ? val <= threshold : val >= threshold;
  };
};

// Compute min, max, matchCount, and totalCount for absenteeTurnoutSameDay across locationResults
export const getTurnoutSameDayStats = (locationResults, turnoutFilter = null, isCountyLevel = true) => {
  if (!locationResults || typeof locationResults.values !== "function") {
    return { min: 0, max: 1, matchCount: 0, totalCount: 0 };
  }

  const values = [...locationResults.values()].map((datapoint) => getTurnoutSameDayValue(datapoint)).filter((v) => v !== undefined);

  if (values.length === 0) {
    return { min: 0, max: 1, matchCount: 0, totalCount: 0 };
  }

  const [min, max] = quantile(values, isCountyLevel ? [0.0, 1.0] : [0.02, 0.98]);
  const predicate = createTurnoutFilterPredicate(turnoutFilter);
  const matchCount = predicate
    ? values.filter((val) => (turnoutFilter.operator === "lte" ? val <= turnoutFilter.threshold : val >= turnoutFilter.threshold)).length
    : values.length;

  return {
    min,
    max,
    matchCount,
    totalCount: values.length,
  };
};
