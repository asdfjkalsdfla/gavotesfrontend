import { GeoJsonLayer, ScatterplotLayer } from "@deck.gl/layers";
import type { Layer, PickingInfo } from "@deck.gl/core";
import { MAP_BUBBLE_METRICS, getMetricValue } from "@/config/metrics";
import type CombinedElectionRow from "@/lib/electionResults/CombinedElectionRow";
import type { ITurnoutFilter } from "./PreferenceContext";
import { createTurnoutFilterPredicate } from "./mapUtils";
import type { ColorFunction, ElevationFunction, GeoJSONFeature, GeoJSONFeatureCollection, MapFeatureProperties, RGBColor } from "./types";

const LAYER_STYLES = {
  HIGHLIGHT_COLOR: [255, 248, 196, 85] as RGBColor,
  BORDER_COLOR: [40, 40, 40] as RGBColor,
  TRANSPARENT_FILL: [158, 158, 158, 0] as RGBColor,
  FILTERED_OUT_FILL: [210, 216, 224, 55] as RGBColor,
  DEMOCRATIC_COLOR: [17, 62, 103] as [number, number, number],
  REPUBLICAN_COLOR: [170, 57, 57] as [number, number, number],
  BLACK_BORDER: [0, 0, 0, 255] as RGBColor,
  SELECTED_BORDER_COLOR: [250, 204, 21, 255] as RGBColor,
};

type FilterPredicate = ((item: GeoJSONFeature | MapFeatureProperties) => boolean) | null;

export const createScatterPlotLayer = ({
  colorApproach,
  dataPropsOnly,
  isCountyLevel,
  circleOpacity = 128,
  filterPredicate = null,
  filterKey = "off",
}: {
  colorApproach: string;
  dataPropsOnly: MapFeatureProperties[];
  isCountyLevel: boolean;
  circleOpacity?: number;
  filterPredicate?: FilterPredicate;
  filterKey?: string;
}) => {
  const isVoteMargin = colorApproach === "voteMargin";
  const getValue = (f: MapFeatureProperties) => getMetricValue(f as CombinedElectionRow, colorApproach) || 0;

  const getColor = (value: number): RGBColor => {
    return value < 0 ? [...LAYER_STYLES.REPUBLICAN_COLOR, circleOpacity] : [...LAYER_STYLES.DEMOCRATIC_COLOR, circleOpacity];
  };

  const getLineColor = (value: number): RGBColor => {
    return value < 0 ? [...LAYER_STYLES.REPUBLICAN_COLOR, circleOpacity + 120] : [...LAYER_STYLES.DEMOCRATIC_COLOR, circleOpacity + 120];
  };

  return new ScatterplotLayer<MapFeatureProperties>({
    id: `scatter_${colorApproach}`,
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
      getRadius: [colorApproach, dataPropsOnly, isCountyLevel, filterKey],
      getFillColor: [colorApproach, dataPropsOnly, filterKey],
      getLineColor: [colorApproach, dataPropsOnly, filterKey],
    },
  });
};

export const createElectionResultGeoLayer = ({
  colorApproach,
  dataGeoJSON,
  updateActiveSelection,
  showSecondaryColor = false,
  colorFunction,
  isCountyLevel,
}: {
  colorApproach: string;
  dataGeoJSON: GeoJSONFeatureCollection;
  updateActiveSelection: (selection: string | null) => void;
  showSecondaryColor?: boolean;
  colorFunction: ColorFunction | null;
  isCountyLevel: boolean;
}) => {
  return new GeoJsonLayer({
    id: `geojson_${colorApproach}`,
    pickable: true,
    autoHighlight: true,
    highlightColor: LAYER_STYLES.HIGHLIGHT_COLOR,
    data: dataGeoJSON as unknown as string,
    opacity: showSecondaryColor ? 0.2 : 1,
    stroked: true,
    filled: true,
    onClick: (info: PickingInfo<GeoJSONFeature>) => {
      if (info.object?.properties?.id) {
        updateActiveSelection(info.object.properties.id);
      }
    },
    getFillColor: showSecondaryColor && colorFunction ? (colorFunction as never) : LAYER_STYLES.TRANSPARENT_FILL,
    getLineColor: LAYER_STYLES.BORDER_COLOR,
    getLineWidth: 1,
    lineWidthMinPixels: isCountyLevel ? 1 : 1,
  });
};

export const createStandardGeoLayer = ({
  elevationApproach,
  colorApproach,
  dataGeoJSON,
  updateActiveSelection,
  elevationFunction,
  colorFunction,
  is3DMode = true,
  isCountyLevel = false,
  filterPredicate = null,
  filterKey = "off",
}: {
  elevationApproach: string;
  colorApproach: string;
  dataGeoJSON: GeoJSONFeatureCollection;
  updateActiveSelection: (selection: string | null) => void;
  elevationFunction: ElevationFunction | null;
  colorFunction: ColorFunction | null;
  is3DMode?: boolean;
  isCountyLevel?: boolean;
  filterPredicate?: FilterPredicate;
  filterKey?: string;
}) => {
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

  return new GeoJsonLayer({
    id: `geojson_${elevationApproach}_${colorApproach}_${isExtruded ? "3d" : "2d"}`,
    pickable: true,
    autoHighlight: true,
    highlightColor: LAYER_STYLES.HIGHLIGHT_COLOR,
    data: dataGeoJSON as unknown as string,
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
    material: isExtruded
      ? {
          ambient: 0.56,
          diffuse: 0.62,
          shininess: 24,
          specularColor: [38, 38, 38],
        }
      : false,
    getElevation: resolvedElevation as never,
    getFillColor: resolvedFillColor as never,
    getLineColor: isExtruded ? [20, 25, 35, 220] : isCountyLevel ? [255, 255, 255, 210] : [60, 60, 60, 160],
    lineWidthUnits: "pixels",
    getLineWidth: isExtruded ? 2 : 1,
    lineWidthMinPixels: isExtruded ? 1.5 : 1,
    transitions: {
      getElevation: { duration: 600, easing: (t: number) => 1 - Math.pow(1 - t, 3) },
      getFillColor: { duration: 400 },
    },
    updateTriggers: {
      getElevation: [isExtruded, elevationFunction, elevationApproach, dataGeoJSON, filterKey],
      getFillColor: [colorFunction, colorApproach, dataGeoJSON, filterKey],
    },
  });
};

export const createSelectionHighlightLayer = ({
  dataGeoJSON,
  activeSelection,
  elevationFunction,
  elevationApproach,
  is3DMode = true,
}: {
  dataGeoJSON: GeoJSONFeatureCollection;
  activeSelection: string | null;
  elevationFunction: ElevationFunction | null;
  elevationApproach: string;
  is3DMode?: boolean;
}) => {
  if (!activeSelection || !dataGeoJSON?.features) return null;
  const selectedFeatures = dataGeoJSON.features.filter((f) => String(f.properties?.id) === String(activeSelection));
  if (selectedFeatures.length === 0) return null;

  const isExtruded = Boolean(is3DMode && elevationApproach !== "none");

  return new GeoJsonLayer({
    id: `selection_highlight_${activeSelection}_${isExtruded ? "3d" : "2d"}`,
    pickable: false,
    shadowEnabled: false,
    data: { type: "FeatureCollection", features: selectedFeatures } as unknown as string,
    stroked: true,
    filled: isExtruded,
    extruded: isExtruded,
    wireframe: isExtruded,
    getElevation: (isExtruded && elevationFunction ? (f: GeoJSONFeature) => elevationFunction(f) + 80 : 0) as never,
    getFillColor: [250, 204, 21, 35],
    getLineColor: LAYER_STYLES.SELECTED_BORDER_COLOR,
    lineWidthUnits: "pixels",
    getLineWidth: 3,
    lineWidthMinPixels: 2.5,
    updateTriggers: {
      getElevation: [isExtruded, elevationFunction, activeSelection],
    },
  });
};

export const shouldUseScatterPlot = (colorApproach: string): boolean => {
  return MAP_BUBBLE_METRICS.has(colorApproach);
};

export const createMapLayers = ({
  colorApproach,
  elevationApproach,
  dataGeoJSON,
  dataPropsOnly,
  updateActiveSelection,
  elevationFunction,
  colorFunction,
  isCountyLevel,
  is3DMode = true,
  activeSelection = null,
  turnoutFilter = null,
}: {
  colorApproach: string;
  elevationApproach: string;
  dataGeoJSON: GeoJSONFeatureCollection;
  dataPropsOnly: MapFeatureProperties[];
  updateActiveSelection: (selection: string | null) => void;
  elevationFunction: ElevationFunction | null;
  colorFunction: ColorFunction | null;
  isCountyLevel: boolean;
  is3DMode?: boolean;
  activeSelection?: string | null;
  turnoutFilter?: ITurnoutFilter | null;
}): Layer[] => {
  const layers: Layer[] = [];
  const filterPredicate = createTurnoutFilterPredicate(turnoutFilter);
  const filterKey = turnoutFilter?.enabled ? `${turnoutFilter.operator}_${turnoutFilter.threshold}` : "off";

  if (shouldUseScatterPlot(colorApproach)) {
    const scatterLayer = createScatterPlotLayer({
      colorApproach,
      dataPropsOnly,
      isCountyLevel,
      filterPredicate,
      filterKey,
    });

    const geoLayer = createElectionResultGeoLayer({
      colorApproach,
      dataGeoJSON,
      updateActiveSelection,
      colorFunction,
      isCountyLevel,
    });

    layers.push(geoLayer, scatterLayer);
  } else {
    const standardLayer = createStandardGeoLayer({
      elevationApproach,
      colorApproach,
      dataGeoJSON,
      updateActiveSelection,
      elevationFunction,
      colorFunction,
      isCountyLevel,
      is3DMode,
      filterPredicate,
      filterKey,
    });

    layers.push(standardLayer);

    const selectionLayer = createSelectionHighlightLayer({
      dataGeoJSON,
      activeSelection,
      elevationFunction,
      elevationApproach,
      is3DMode,
    });
    if (selectionLayer) {
      layers.push(selectionLayer);
    }
  }

  return layers;
};
