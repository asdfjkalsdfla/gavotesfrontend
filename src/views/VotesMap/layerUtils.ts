import type { GeoJsonLayerProps, ScatterplotLayerProps } from "@deck.gl/layers";
import type { PickingInfo } from "@deck.gl/core";
import { MAP_BUBBLE_METRICS, getMetricValue } from "@/config/metrics";
import type CombinedElectionRow from "@/lib/electionResults/CombinedElectionRow";
import { resolveLocationRow } from "./mapUtils";
import type { ColorFunction, ElevationFunction, GeoJSONFeature, GeoJSONFeatureCollection, MapFeatureProperties, RGBColor } from "./types";

// Stable layer IDs allow deck.gl to reuse tessellated GPU geometry and run smooth transitions
// across metric switches and 2D/3D toggles instead of destroying and rebuilding layers.
export const CHOROPLETH_LAYER_ID = "election-choropleth";
export const SELECTION_HIGHLIGHT_LAYER_ID = "election-selection-highlight";
export const BUBBLE_BASE_LAYER_ID = "election-bubble-base";
export const BUBBLE_SCATTER_LAYER_ID = "election-bubbles";

const LAYER_STYLES = {
  HIGHLIGHT_COLOR: [255, 248, 196, 85] as RGBColor,
  BORDER_COLOR: [40, 40, 40] as RGBColor,
  TRANSPARENT_FILL: [158, 158, 158, 0] as RGBColor,
  FILTERED_OUT_FILL: [210, 216, 224, 55] as RGBColor,
  DEMOCRATIC_COLOR: [17, 62, 103] as [number, number, number],
  REPUBLICAN_COLOR: [170, 57, 57] as [number, number, number],
  SELECTED_BORDER_COLOR: [250, 204, 21, 255] as RGBColor,
};

export type FilterPredicate = ((item: GeoJSONFeature | MapFeatureProperties) => boolean) | null;

export interface ScatterPlotLayerOptions {
  colorApproach: string;
  dataPropsOnly: MapFeatureProperties[];
  locationResults?: Map<string, CombinedElectionRow> | null;
  isCountyLevel: boolean;
  circleOpacity?: number;
  filterPredicate?: FilterPredicate;
  filterKey?: string;
}

export const getScatterPlotLayerProps = ({
  colorApproach,
  dataPropsOnly,
  locationResults,
  isCountyLevel,
  circleOpacity = 128,
  filterPredicate = null,
  filterKey = "off",
}: ScatterPlotLayerOptions): ScatterplotLayerProps<MapFeatureProperties> => {
  const isVoteMargin = colorApproach === "voteMargin";
  const getValue = (f: MapFeatureProperties) => getMetricValue(resolveLocationRow(f, locationResults), colorApproach) || 0;

  const getColor = (value: number): RGBColor => {
    return value < 0 ? [...LAYER_STYLES.REPUBLICAN_COLOR, circleOpacity] : [...LAYER_STYLES.DEMOCRATIC_COLOR, circleOpacity];
  };

  const getLineColor = (value: number): RGBColor => {
    return value < 0 ? [...LAYER_STYLES.REPUBLICAN_COLOR, circleOpacity + 120] : [...LAYER_STYLES.DEMOCRATIC_COLOR, circleOpacity + 120];
  };

  return {
    id: BUBBLE_SCATTER_LAYER_ID,
    data: dataPropsOnly,
    pickable: false,
    opacity: 1,
    stroked: true,
    filled: true,
    radiusScale: 6,
    radiusMinPixels: 1,
    radiusMaxPixels: 10000,
    lineWidthMinPixels: isCountyLevel ? 2 : 1,
    getPosition: (f) => f.centroid ?? [0, 0],
    getRadius: (f) => {
      if (filterPredicate && !filterPredicate(f)) return 0;
      const value = getValue(f);
      const baseRadius = Math.sqrt(Math.abs(value));
      const levelMultiplier = isCountyLevel ? 4 : 1.5;
      const approachMultiplier = isVoteMargin ? 1 : 2;
      return baseRadius * levelMultiplier * approachMultiplier;
    },
    getFillColor: (f) => (filterPredicate && !filterPredicate(f) ? [0, 0, 0, 0] : getColor(getValue(f))),
    getLineColor: (f) => (filterPredicate && !filterPredicate(f) ? [0, 0, 0, 0] : getLineColor(getValue(f))),
    lineWidthMaxPixels: isCountyLevel ? 5 : 1,
    updateTriggers: {
      getRadius: [colorApproach, locationResults, isCountyLevel, filterKey],
      getFillColor: [colorApproach, locationResults, filterKey],
      getLineColor: [colorApproach, locationResults, filterKey],
    },
  };
};

export interface ElectionResultGeoLayerOptions {
  dataGeoJSON: GeoJSONFeatureCollection;
  updateActiveSelection: (selection: string | null) => void;
  showSecondaryColor?: boolean;
  colorFunction: ColorFunction | null;
}

export const getElectionResultGeoLayerProps = ({
  dataGeoJSON,
  updateActiveSelection,
  showSecondaryColor = false,
  colorFunction,
}: ElectionResultGeoLayerOptions): GeoJsonLayerProps<MapFeatureProperties> => ({
  id: BUBBLE_BASE_LAYER_ID,
  pickable: true,
  autoHighlight: true,
  highlightColor: LAYER_STYLES.HIGHLIGHT_COLOR,
  data: dataGeoJSON,
  opacity: showSecondaryColor ? 0.2 : 1,
  stroked: true,
  filled: true,
  onClick: (info: PickingInfo<GeoJSONFeature>) => {
    if (info.object?.properties?.id) {
      updateActiveSelection(info.object.properties.id);
    }
  },
  getFillColor: showSecondaryColor && colorFunction ? colorFunction : LAYER_STYLES.TRANSPARENT_FILL,
  getLineColor: LAYER_STYLES.BORDER_COLOR,
  getLineWidth: 1,
  lineWidthMinPixels: 1,
});

export interface StandardGeoLayerOptions {
  elevationApproach: string;
  colorApproach: string;
  dataGeoJSON: GeoJSONFeatureCollection;
  locationResults?: Map<string, CombinedElectionRow> | null;
  updateActiveSelection: (selection: string | null) => void;
  elevationFunction: ElevationFunction | null;
  colorFunction: ColorFunction | null;
  elevationScale?: number;
  is3DMode?: boolean;
  isCountyLevel?: boolean;
  filterPredicate?: FilterPredicate;
  filterKey?: string;
}

export const getStandardGeoLayerProps = ({
  elevationApproach,
  colorApproach,
  dataGeoJSON,
  locationResults,
  updateActiveSelection,
  elevationFunction,
  colorFunction,
  elevationScale = 1,
  is3DMode = true,
  isCountyLevel = false,
  filterPredicate = null,
  filterKey = "off",
}: StandardGeoLayerOptions): GeoJsonLayerProps<MapFeatureProperties> => {
  const isExtruded = Boolean(is3DMode && elevationApproach !== "none");

  const resolvedElevation: ElevationFunction | number = isExtruded
    ? filterPredicate && elevationFunction
      ? (f: GeoJSONFeature) => (filterPredicate(f) ? elevationFunction(f) : 0)
      : (elevationFunction ?? 0)
    : 0;

  const resolvedFillColor: ColorFunction | RGBColor =
    filterPredicate && colorFunction
      ? (f: GeoJSONFeature) => (filterPredicate(f) ? colorFunction(f) : LAYER_STYLES.FILTERED_OUT_FILL)
      : (colorFunction ?? LAYER_STYLES.TRANSPARENT_FILL);

  return {
    id: CHOROPLETH_LAYER_ID,
    pickable: true,
    autoHighlight: true,
    highlightColor: LAYER_STYLES.HIGHLIGHT_COLOR,
    data: dataGeoJSON,
    opacity: isExtruded ? 1 : isCountyLevel ? 0.88 : 0.65,
    stroked: true,
    filled: true,
    onClick: (info: PickingInfo<GeoJSONFeature>) => {
      if (info?.object?.properties?.id) {
        updateActiveSelection(info.object.properties.id);
      }
    },
    extruded: isExtruded,
    wireframe: isExtruded,
    elevationScale: isExtruded ? elevationScale : 1,
    material: isExtruded
      ? {
          ambient: 0.56,
          diffuse: 0.62,
          shininess: 24,
          specularColor: [38, 38, 38],
        }
      : false,
    getElevation: resolvedElevation,
    getFillColor: resolvedFillColor,
    getLineColor: isExtruded ? [20, 25, 35, 220] : isCountyLevel ? [255, 255, 255, 210] : [60, 60, 60, 160],
    lineWidthUnits: "pixels",
    getLineWidth: isExtruded ? 2 : 1,
    lineWidthMinPixels: isExtruded ? 1.5 : 1,
    transitions: {
      elevationScale: { duration: 300 },
      getElevation: { duration: 600, easing: (t: number) => 1 - Math.pow(1 - t, 3) },
      getFillColor: { duration: 400 },
    },
    updateTriggers: {
      getElevation: [isExtruded, elevationApproach, locationResults, filterKey],
      getFillColor: [colorApproach, locationResults, filterKey],
    },
  };
};

export interface SelectionHighlightLayerOptions {
  dataGeoJSON: GeoJSONFeatureCollection;
  activeSelection: string | null;
  locationResults?: Map<string, CombinedElectionRow> | null;
  elevationFunction: ElevationFunction | null;
  elevationApproach: string;
  elevationScale?: number;
  is3DMode?: boolean;
}

export const getSelectionHighlightLayerProps = ({
  dataGeoJSON,
  activeSelection,
  locationResults,
  elevationFunction,
  elevationApproach,
  elevationScale = 1,
  is3DMode = true,
}: SelectionHighlightLayerOptions): GeoJsonLayerProps<MapFeatureProperties> | null => {
  if (!activeSelection || !dataGeoJSON?.features) return null;
  const selectedFeatures = dataGeoJSON.features.filter((f) => String(f.properties?.id) === String(activeSelection));
  if (selectedFeatures.length === 0) return null;

  const isExtruded = Boolean(is3DMode && elevationApproach !== "none");
  const selectedCollection: GeoJSONFeatureCollection = { type: "FeatureCollection", features: selectedFeatures };

  return {
    id: SELECTION_HIGHLIGHT_LAYER_ID,
    pickable: false,
    shadowEnabled: false,
    data: selectedCollection,
    stroked: true,
    filled: isExtruded,
    extruded: isExtruded,
    wireframe: isExtruded,
    elevationScale: isExtruded ? elevationScale : 1,
    getElevation: isExtruded && elevationFunction ? (f: GeoJSONFeature) => elevationFunction(f) + 80 : 0,
    getFillColor: [250, 204, 21, 35],
    getLineColor: LAYER_STYLES.SELECTED_BORDER_COLOR,
    lineWidthUnits: "pixels",
    getLineWidth: 3,
    lineWidthMinPixels: 2.5,
    transitions: {
      elevationScale: { duration: 300 },
    },
    updateTriggers: {
      getElevation: [isExtruded, elevationApproach, locationResults, activeSelection],
    },
  };
};

export const shouldUseScatterPlot = (colorApproach: string): boolean => {
  return MAP_BUBBLE_METRICS.has(colorApproach);
};
