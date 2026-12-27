import "maplibre-gl/dist/maplibre-gl.css";
import { useRef, useState } from "react";
import { Map, useMap } from "react-map-gl/maplibre";
import { setWorkerUrl } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import type { PickingInfo } from "@deck.gl/core";
import { DeckGL, type MapLibreDeckGLProps } from "@deck.gl/react/maplibre";
import { useElectionData } from "@/context/ElectionDataProvider";
import { useGeoJSON, getGeoJSONFile } from "@/hooks/useGeoJSON";
import { DEFAULT_COLOR_APPROACH, DEFAULT_ELEVATION_APPROACH } from "@/config/defaults";
import { useMapPreference, type ITurnoutFilter } from "./PreferenceContext";
import MapScale from "./MapScale";
import { MapControlsToolbar } from "./MapControlsToolbar";
import { MapLoadingOverlay } from "./MapLoadingOverlay";
import { CartographicLightingEffect, ChoroplethGeoLayer, ElectionBubbleLayers, SelectionHighlightLayer } from "./MapLayers";
import { MapTooltip, TOOLTIP_CONTAINER_STYLE } from "./MapTooltip";
import { useMapCamera } from "./useMapCamera";
import {
  countTurnoutSameDayMatches,
  createColorFunction,
  createElevationFunction,
  extractPolygonData,
  extractSimpleData,
  getTurnoutSameDayBounds,
} from "./mapUtils";
import { shouldUseScatterPlot } from "./layerUtils";
import { extractTooltipData } from "./tooltipUtils";
import type { MapPolygonItem } from "./types";

setWorkerUrl(workerUrl);

// Opt into WebGPU when supported by the browser, falling back automatically to WebGL2
const DECK_DEVICE_PROPS: MapLibreDeckGLProps["deviceProps"] = {
  type: "best-available",
};

function MapLibreDeckOverlay({ children, ...props }: Omit<MapLibreDeckGLProps, "map">) {
  const { current: map } = useMap();
  return (
    <DeckGL map={map} {...props}>
      {children}
    </DeckGL>
  );
}

interface VotesMapProps {
  mapStyle?: string;
  activeSelection: string | null;
  updateActiveSelection: (selection: string | null) => void;
  updateActiveHover: (hover: string | null) => void;
  isCountyLevel?: boolean;
  countyFilter?: string | null;
  updateIsCountyLevel: (isCounty: boolean) => void;
  initialZoom?: number;
  userHasSetLevel: boolean;
}

export default function VotesMap({
  mapStyle = "https://basemaps.cartocdn.com/gl/positron-nolabels-gl-style/style.json",
  activeSelection,
  updateActiveSelection,
  updateActiveHover,
  isCountyLevel = false,
  countyFilter,
  updateIsCountyLevel,
  userHasSetLevel,
}: VotesMapProps) {
  const { locationResults } = useElectionData();
  const mapPrefs = useMapPreference();
  const elevationApproach = mapPrefs?.elevationApproach ?? DEFAULT_ELEVATION_APPROACH;
  const colorApproach = mapPrefs?.colorApproach ?? DEFAULT_COLOR_APPROACH;
  const updateColorApproach = mapPrefs?.updateColorApproach;

  const [localTurnoutFilter, setLocalTurnoutFilter] = useState<ITurnoutFilter>({
    enabled: false,
    operator: "gte",
    threshold: 1.0,
  });
  const turnoutFilter = mapPrefs?.turnoutFilter ?? localTurnoutFilter;
  const updateTurnoutFilter = mapPrefs?.updateTurnoutFilter ?? setLocalTurnoutFilter;
  const [heightScaleMultiplier, setHeightScaleMultiplier] = useState(1);
  const lastHoveredIdRef = useRef<string | null>(null);

  const notifyHover = (nextId: string | null) => {
    if (lastHoveredIdRef.current !== nextId) {
      lastHoveredIdRef.current = nextId;
      updateActiveHover(nextId);
    }
  };

  const geoJSONFile = getGeoJSONFile(countyFilter, isCountyLevel);
  const { data: dataGeoJSON, isLoading: isLoadingGeoJSON, error: geoJSONError } = useGeoJSON(geoJSONFile);

  const {
    mapRef,
    initialViewState,
    is3DMode,
    isMapLoaded,
    hasShownMap,
    togglePerspective,
    rotateCamera,
    resetCameraView,
    onMapLoad,
    onMapPitch,
    updateZoomLevel,
  } = useMapCamera({
    countyFilter,
    elevationApproach,
    colorApproach,
    updateColorApproach,
    userHasSetLevel,
    updateIsCountyLevel,
    isLoadingGeoJSON,
  });

  // Derived from static GeoJSON only (no cloning when election results change)
  const polygonData = extractPolygonData(dataGeoJSON);
  const dataPropsOnly = extractSimpleData(dataGeoJSON);

  const { elevationFunction, elevationMin, elevationMax } = createElevationFunction(elevationApproach, isCountyLevel, locationResults);
  const { colorFunction, scaleToColorFunction, scaleMin, scaleMax } = createColorFunction(colorApproach, isCountyLevel, locationResults);

  // Split quantile bounds from match counting so dragging the turnout slider never re-sorts
  const turnoutBounds = getTurnoutSameDayBounds(locationResults, isCountyLevel);
  const turnoutStats = countTurnoutSameDayMatches(turnoutBounds, turnoutFilter);

  const getTooltip: MapLibreDeckGLProps["getTooltip"] = (info: PickingInfo<MapPolygonItem>) => {
    if (!info.object) {
      notifyHover(null);
      return null;
    }

    const data = extractTooltipData({
      object: info.object,
      colorApproach,
      elevationApproach,
      locationResults,
    });

    notifyHover(data?.featureId ?? null);

    if (!data || (!data.colorText && !data.elevationText)) {
      return null;
    }

    return {
      // Omit a changing `key` so React updates the tooltip text nodes in place on hover
      element: <MapTooltip data={data} />,
      style: TOOLTIP_CONTAINER_STYLE,
    };
  };

  if (geoJSONError) {
    const errorMessage = geoJSONError instanceof Error ? geoJSONError.message : String(geoJSONError);
    return (
      <div className="flex h-full w-full items-center justify-center">
        <div>Error loading map data: {errorMessage}</div>
      </div>
    );
  }

  const isScatterPlot = shouldUseScatterPlot(colorApproach);
  const isMapVisible = hasShownMap || (isMapLoaded && !isLoadingGeoJSON);
  const showLoadingOverlay = !isMapVisible || isLoadingGeoJSON;

  return (
    <div className="relative h-full w-full">
      {showLoadingOverlay && <MapLoadingOverlay />}
      <div className="h-full w-full transition-opacity duration-200 ease-out" style={{ opacity: isMapVisible ? 1 : 0 }}>
        {elevationApproach !== "none" && !isScatterPlot && (
          <MapControlsToolbar
            is3DMode={is3DMode}
            heightScaleMultiplier={heightScaleMultiplier}
            onHeightScaleChange={setHeightScaleMultiplier}
            onTogglePerspective={togglePerspective}
            onRotateCamera={rotateCamera}
            onResetCamera={resetCameraView}
          />
        )}
        <Map
          initialViewState={initialViewState}
          reuseMaps
          mapStyle={mapStyle}
          ref={mapRef}
          onLoad={(e) => onMapLoad({ target: e.target as never })}
          onMove={(e) => updateZoomLevel(e.viewState)}
          onPitch={onMapPitch}
        >
          <MapLibreDeckOverlay deviceProps={DECK_DEVICE_PROPS} getTooltip={getTooltip}>
            {is3DMode && elevationApproach !== "none" && <CartographicLightingEffect />}
            {polygonData.length > 0 &&
              (isScatterPlot ? (
                <ElectionBubbleLayers
                  colorApproach={colorApproach}
                  polygonData={polygonData}
                  dataPropsOnly={dataPropsOnly}
                  updateActiveSelection={updateActiveSelection}
                  colorFunction={colorFunction}
                  isCountyLevel={isCountyLevel}
                  turnoutFilter={turnoutFilter}
                />
              ) : (
                <>
                  <ChoroplethGeoLayer
                    elevationApproach={elevationApproach}
                    colorApproach={colorApproach}
                    polygonData={polygonData}
                    updateActiveSelection={updateActiveSelection}
                    elevationFunction={elevationFunction}
                    colorFunction={colorFunction}
                    elevationScale={heightScaleMultiplier}
                    isCountyLevel={isCountyLevel}
                    is3DMode={is3DMode}
                    turnoutFilter={turnoutFilter}
                  />
                  <SelectionHighlightLayer
                    polygonData={polygonData}
                    activeSelection={activeSelection}
                    elevationFunction={elevationFunction}
                    elevationApproach={elevationApproach}
                    elevationScale={heightScaleMultiplier}
                    is3DMode={is3DMode}
                  />
                </>
              ))}
          </MapLibreDeckOverlay>
        </Map>
        {(scaleToColorFunction || isScatterPlot || (is3DMode && !isScatterPlot && elevationApproach !== "none") || turnoutFilter?.enabled) && (
          <MapScale
            scaleToColorFunction={scaleToColorFunction}
            scaleMin={scaleMin}
            scaleMax={scaleMax}
            colorApproach={colorApproach}
            elevationMin={elevationMin}
            elevationMax={elevationMax}
            elevationApproach={is3DMode && !isScatterPlot ? elevationApproach : "none"}
            turnoutFilter={turnoutFilter}
            onTurnoutFilterChange={updateTurnoutFilter}
            turnoutStats={turnoutStats}
            isCountyLevel={isCountyLevel}
          />
        )}
      </div>
    </div>
  );
}
