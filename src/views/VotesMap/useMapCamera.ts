import { useEffect, useRef, useState } from "react";
import type { MapRef } from "react-map-gl/maplibre";
import { DEFAULT_COLOR_APPROACH } from "@/config/defaults";
import boundingBoxesForCounties from "@/data/VotesMapCountiesBB.json";

export const PERSPECTIVE_3D = {
  pitch: 42,
  bearing: 352,
} as const;

export const PERSPECTIVE_2D = {
  pitch: 0,
  bearing: 0,
} as const;

const TRANSITION_ZOOM = 8;
const COUNTY_BOUNDS = boundingBoxesForCounties as unknown as Record<string, [number, number, number, number]>;

interface UseMapCameraOptions {
  countyFilter: string | null | undefined;
  elevationApproach: string;
  colorApproach: string;
  updateColorApproach?: React.Dispatch<React.SetStateAction<string>>;
  userHasSetLevel: boolean;
  updateIsCountyLevel: (isCounty: boolean) => void;
  isLoadingGeoJSON: boolean;
}

export function useMapCamera({
  countyFilter,
  elevationApproach,
  colorApproach,
  updateColorApproach,
  userHasSetLevel,
  updateIsCountyLevel,
  isLoadingGeoJSON,
}: UseMapCameraOptions) {
  const mapRef = useRef<MapRef | null>(null);
  const [userPrefersFlat, setUserPrefersFlat] = useState(false);
  const [prevElevationApproach, setPrevElevationApproach] = useState(elevationApproach);
  const [isMapLoaded, setIsMapLoaded] = useState(false);
  const [hasShownMap, setHasShownMap] = useState(false);

  // Track last auto-switched level so pan/zoom frames never trigger redundant state updates
  const lastAutoCountyLevelRef = useRef<boolean | null>(null);

  // Selecting an elevation option (or switching between them) should default to 3D
  if (prevElevationApproach !== elevationApproach) {
    setPrevElevationApproach(elevationApproach);
    if (userPrefersFlat) {
      setUserPrefersFlat(false);
    }
  }

  const is3DMode = elevationApproach !== "none" && !userPrefersFlat;

  // Track the user's 3D color preference so it can be restored when returning to 3D
  const last3DColorRef = useRef<string>(colorApproach !== elevationApproach ? colorApproach : DEFAULT_COLOR_APPROACH);

  useEffect(() => {
    if (is3DMode && colorApproach !== elevationApproach && elevationApproach !== "none") {
      last3DColorRef.current = colorApproach;
    }
  }, [colorApproach, elevationApproach, is3DMode]);

  const is3DInitial = elevationApproach !== "none";
  const initialPitch = is3DInitial ? PERSPECTIVE_3D.pitch : PERSPECTIVE_2D.pitch;
  const initialBearing = is3DInitial ? PERSPECTIVE_3D.bearing : PERSPECTIVE_2D.bearing;
  const boundingBox = COUNTY_BOUNDS[countyFilter || "STATE"];
  const backupZoom = countyFilter ? 10 : 6.7;
  const backupLatLong = { latitude: 32.7, longitude: -82.5641 };

  const initialViewState = {
    ...(boundingBox
      ? {
          bounds: boundingBox,
          fitBoundsOptions: {
            maxZoom: 12,
            padding: { left: 28, right: 28, bottom: 64, top: is3DInitial ? 56 : 24 },
            pitch: initialPitch,
            bearing: initialBearing,
          },
        }
      : {
          ...backupLatLong,
          zoom: backupZoom,
        }),
    minZoom: 5,
    maxZoom: 20,
    pitch: initialPitch,
    bearing: initialBearing,
  };

  // Adjust pitch and bearing when changing the elevation approach
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (elevationApproach === "none") {
      const pitch = map.getPitch ? map.getPitch() : 0;
      const bearing = map.getBearing ? map.getBearing() : 0;
      if (pitch > 0 || bearing !== 0) {
        map.flyTo({ ...PERSPECTIVE_2D, duration: 800 });
      }
    } else {
      const pitch = map.getPitch ? map.getPitch() : 0;
      if (pitch < 15) {
        map.flyTo({ ...PERSPECTIVE_3D, duration: 800 });
      }
    }
  }, [elevationApproach]);

  const prevCountyFilterRef = useRef(countyFilter);
  useEffect(() => {
    const map = mapRef.current;
    if (map && prevCountyFilterRef.current !== countyFilter) {
      prevCountyFilterRef.current = countyFilter;
      const target = is3DMode ? PERSPECTIVE_3D : PERSPECTIVE_2D;
      const bounds = COUNTY_BOUNDS[countyFilter || "STATE"];
      if (bounds) {
        map.fitBounds(bounds, {
          bearing: target.bearing,
          pitch: target.pitch,
          padding: { left: 28, right: 28, bottom: 64, top: is3DMode ? 56 : 24 },
        });
      }
    }
  }, [countyFilter, is3DMode]);

  if (isMapLoaded && !isLoadingGeoJSON && !hasShownMap) {
    setHasShownMap(true);
  }

  const togglePerspective = () => {
    const map = mapRef.current;
    if (!map) return;
    if (is3DMode) {
      map.flyTo({ ...PERSPECTIVE_2D, duration: 600 });
      setUserPrefersFlat(true);
      if (elevationApproach !== "none" && elevationApproach !== colorApproach) {
        last3DColorRef.current = colorApproach;
        updateColorApproach?.(elevationApproach);
      }
    } else {
      map.flyTo({ ...PERSPECTIVE_3D, duration: 600 });
      setUserPrefersFlat(false);
      if (elevationApproach !== "none" && colorApproach === elevationApproach) {
        const restoreColor = last3DColorRef.current || DEFAULT_COLOR_APPROACH;
        updateColorApproach?.(restoreColor);
      }
    }
  };

  const rotateCamera = (deltaBearing: number) => {
    const map = mapRef.current;
    if (!map) return;
    const currentBearing = map.getBearing ? map.getBearing() : PERSPECTIVE_3D.bearing;
    const currentPitch = map.getPitch ? map.getPitch() : PERSPECTIVE_3D.pitch;
    map.easeTo({
      bearing: (currentBearing + deltaBearing + 360) % 360,
      pitch: Math.max(currentPitch, PERSPECTIVE_3D.pitch),
      duration: 350,
    });
  };

  const resetCameraView = () => {
    const map = mapRef.current;
    if (!map) return;
    const target = is3DMode ? PERSPECTIVE_3D : PERSPECTIVE_2D;
    const bounds = COUNTY_BOUNDS[countyFilter || "STATE"];
    if (bounds && map.fitBounds) {
      map.fitBounds(bounds, {
        bearing: target.bearing,
        pitch: target.pitch,
        padding: { left: 28, right: 28, bottom: 64, top: is3DMode ? 56 : 24 },
        duration: 600,
      });
    } else {
      map.flyTo({ ...target, duration: 600 });
    }
  };

  const onMapLoad = (event: { target?: MapRef }) => {
    const map = event?.target || mapRef.current;
    if (map) {
      const target = is3DMode ? PERSPECTIVE_3D : PERSPECTIVE_2D;
      map.setPitch(target.pitch);
      map.setBearing(target.bearing);
    }
    setIsMapLoaded(true);
  };

  const onMapPitch = (event: { viewState?: { pitch?: number }; originalEvent?: unknown }) => {
    // Only user-initiated pitch gestures while an elevation metric is active should toggle flat preference
    if (elevationApproach === "none" || !event.originalEvent) return;
    const pitch = event.viewState?.pitch;
    if (typeof pitch === "number") {
      setUserPrefersFlat(pitch <= 15);
    }
  };

  const updateZoomLevel = (viewState: { zoom: number }) => {
    if (!userHasSetLevel) {
      const nextIsCounty = viewState.zoom <= TRANSITION_ZOOM;
      if (lastAutoCountyLevelRef.current !== nextIsCounty) {
        lastAutoCountyLevelRef.current = nextIsCounty;
        updateIsCountyLevel(nextIsCounty);
      }
    }
  };

  return {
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
  };
}
