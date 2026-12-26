import "maplibre-gl/dist/maplibre-gl.css";
import { useState, useMemo } from "react";
import { Map, useControl } from "react-map-gl/maplibre";
import { setWorkerUrl } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { LightingEffect, AmbientLight, DirectionalLight, type PickingInfo } from "@deck.gl/core";
import { MapLibreOverlay, type MapLibreOverlayProps } from "@deck.gl/maplibre";
import { useElectionData } from "@/context/ElectionDataProvider";
import { useGeoJSON, getGeoJSONFile } from "@/hooks/useGeoJSON";
import { DEFAULT_COLOR_APPROACH, DEFAULT_ELEVATION_APPROACH } from "@/config/defaults";
import { useMapPreference, type ITurnoutFilter } from "./PreferenceContext";
import MapScale from "./MapScale";
import { MapControlsToolbar } from "./MapControlsToolbar";
import { MapLoadingOverlay } from "./MapLoadingOverlay";
import { useMapCamera } from "./useMapCamera";
import { createElevationFunction, createColorFunction, processGeoJSONData, extractSimpleData, getTurnoutSameDayStats } from "./mapUtils";
import { createMapLayers, shouldUseScatterPlot } from "./layerUtils";
import { createMapTooltip } from "./tooltipUtils";
import type { GeoJSONFeature, GeoJSONFeatureCollection } from "./types";

setWorkerUrl(workerUrl);

// Calibrated cartographic lighting: overhead-angled key light keeps horizontal top caps
// bright and true to legend colors while vertical side walls and subtle shadows add 3D depth
const ambientLight = new AmbientLight({ color: [255, 255, 255], intensity: 0.56 });
const dirLight = new DirectionalLight({
  color: [255, 253, 250],
  intensity: 0.88,
  direction: [-0.25, -0.35, -1.0],
  castShadows: true,
});
const fillLight = new DirectionalLight({ color: [238, 242, 248], intensity: 0.28, direction: [0.6, 0.5, -0.3] });
const lightingEffect = new LightingEffect({ ambientLight, dirLight, fillLight });
// Subtle cool-slate shadow tint (normalized RGBA) so shadows add depth without muddying legend colors
lightingEffect.shadowColor = [0.06, 0.09, 0.16, 0.28];

// Opt into WebGPU when supported by the browser, falling back automatically to WebGL2
const DECK_DEVICE_PROPS: MapLibreOverlayProps["deviceProps"] = {
  type: "best-available",
};

function DeckGLOverlay(props: MapLibreOverlayProps) {
  const overlay = useControl(() => new MapLibreOverlay(props));
  overlay.setProps(props);
  return null;
}

interface VotesMapProps {
  mapStyle?: string;
  activeSelection: string | null;
  updateActiveSelection: (selection: string | null) => void;
  updateActiveHover: (hover: string | null) => void;
  isCountyLevel?: boolean;
  countyFilter?: string | null;
  updateIsCountyLevel: (isCounty: boolean) => void;
  initialZoom: number;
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
  initialZoom,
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

  const geoJSONFile = getGeoJSONFile(countyFilter, isCountyLevel);
  const { data: dataGeoJSONBase, isLoading: isLoadingGeoJSON, error: geoJSONError } = useGeoJSON(geoJSONFile);

  const { mapRef, initialViewState, is3DMode, isMapLoaded, hasShownMap, togglePerspective, rotateCamera, resetCameraView, onMapLoad, updateZoomLevel } =
    useMapCamera({
      countyFilter,
      elevationApproach,
      colorApproach,
      updateColorApproach,
      initialZoom,
      userHasSetLevel,
      updateIsCountyLevel,
      isLoadingGeoJSON,
    });

  const dataGeoJSON = useMemo(() => {
    if (!dataGeoJSONBase || !locationResults) return undefined;
    return processGeoJSONData(dataGeoJSONBase as GeoJSONFeatureCollection, locationResults) ?? undefined;
  }, [dataGeoJSONBase, locationResults]);

  const dataPropsOnly = useMemo(() => {
    if (!dataGeoJSON) return [];
    return extractSimpleData(dataGeoJSON);
  }, [dataGeoJSON]);

  const { elevationFunction, elevationMin, elevationMax } = useMemo(
    () => createElevationFunction(elevationApproach, isCountyLevel, locationResults, heightScaleMultiplier),
    [elevationApproach, isCountyLevel, locationResults, heightScaleMultiplier],
  );

  const { colorFunction, scaleToColorFunction, scaleMin, scaleMax } = useMemo(
    () => createColorFunction(colorApproach, isCountyLevel, locationResults),
    [colorApproach, isCountyLevel, locationResults],
  );

  const turnoutStats = useMemo(() => getTurnoutSameDayStats(locationResults, turnoutFilter, isCountyLevel), [locationResults, turnoutFilter, isCountyLevel]);

  const layers = useMemo(() => {
    if (!dataGeoJSON) return [];
    return createMapLayers({
      colorApproach,
      elevationApproach,
      dataGeoJSON,
      dataPropsOnly,
      updateActiveSelection,
      elevationFunction,
      colorFunction,
      isCountyLevel,
      is3DMode,
      activeSelection,
      turnoutFilter,
    });
  }, [
    colorApproach,
    elevationApproach,
    dataGeoJSON,
    dataPropsOnly,
    updateActiveSelection,
    elevationFunction,
    colorFunction,
    isCountyLevel,
    is3DMode,
    activeSelection,
    turnoutFilter,
  ]);

  const effects = useMemo(() => {
    return is3DMode && elevationApproach !== "none" ? [lightingEffect] : [];
  }, [is3DMode, elevationApproach]);

  const getTooltip = (info: PickingInfo<GeoJSONFeature>) =>
    createMapTooltip({
      object: info.object,
      colorApproach,
      elevationApproach,
      updateActiveHover,
    });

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
        >
          <DeckGLOverlay deviceProps={DECK_DEVICE_PROPS} layers={layers} effects={effects} getTooltip={getTooltip} />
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
