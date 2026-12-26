import { AmbientLight, DirectionalLight, LightingEffect, type LightingEffectProps } from "@deck.gl/core";
import { createEffectComponent } from "@deck.gl/react";
import { PolygonLayer, ScatterplotLayer } from "@deck.gl/react/layers";
import { useElectionData } from "@/context/ElectionDataProvider";
import type { ITurnoutFilter } from "./PreferenceContext";
import { createTurnoutFilterPredicate } from "./mapUtils";
import { getElectionResultGeoLayerProps, getScatterPlotLayerProps, getSelectionHighlightLayerProps, getStandardGeoLayerProps } from "./layerUtils";
import type { ColorFunction, ElevationFunction, MapFeatureProperties, MapPolygonItem } from "./types";

type ShadowColor = [number, number, number, number];

interface ShadowTintedLightingEffectProps {
  lights: LightingEffectProps;
  shadowColor?: ShadowColor;
}

class ShadowTintedLightingEffect extends LightingEffect {
  constructor({ lights, shadowColor }: ShadowTintedLightingEffectProps) {
    super(lights);
    if (shadowColor) {
      this.shadowColor = shadowColor;
    }
  }
}

const ShadowLightingEffect = createEffectComponent(ShadowTintedLightingEffect);

// Calibrated cartographic lighting: overhead-angled key light keeps horizontal top caps
// bright and true to legend colors while vertical side walls and subtle shadows add 3D depth
const CARTOGRAPHIC_LIGHTS: LightingEffectProps = {
  ambientLight: new AmbientLight({ color: [255, 255, 255], intensity: 0.56 }),
  dirLight: new DirectionalLight({
    color: [255, 253, 250],
    intensity: 0.88,
    direction: [-0.25, -0.35, -1.0],
    castShadows: true,
  }),
  fillLight: new DirectionalLight({ color: [238, 242, 248], intensity: 0.28, direction: [0.6, 0.5, -0.3] }),
};

// Subtle cool-slate shadow tint (normalized RGBA) so shadows add depth without muddying legend colors
const SHADOW_COLOR: ShadowColor = [0.06, 0.09, 0.16, 0.28];

export function CartographicLightingEffect() {
  return <ShadowLightingEffect lights={CARTOGRAPHIC_LIGHTS} shadowColor={SHADOW_COLOR} />;
}

interface ElectionBubbleLayersProps {
  colorApproach: string;
  polygonData: MapPolygonItem[];
  dataPropsOnly: MapFeatureProperties[];
  updateActiveSelection: (selection: string | null) => void;
  colorFunction: ColorFunction | null;
  isCountyLevel: boolean;
  turnoutFilter: ITurnoutFilter | null;
}

export function ElectionBubbleLayers({
  colorApproach,
  polygonData,
  dataPropsOnly,
  updateActiveSelection,
  colorFunction,
  isCountyLevel,
  turnoutFilter,
}: ElectionBubbleLayersProps) {
  const { locationResults } = useElectionData();
  const filterPredicate = createTurnoutFilterPredicate(turnoutFilter, locationResults);
  const filterKey = turnoutFilter?.enabled ? `${turnoutFilter.operator}_${turnoutFilter.threshold}` : "off";

  const baseProps = getElectionResultGeoLayerProps({
    polygonData,
    updateActiveSelection,
    colorFunction,
  });

  const scatterProps = getScatterPlotLayerProps({
    colorApproach,
    dataPropsOnly,
    locationResults,
    isCountyLevel,
    filterPredicate,
    filterKey,
  });

  return (
    <>
      <PolygonLayer {...baseProps} />
      <ScatterplotLayer {...scatterProps} />
    </>
  );
}

interface ChoroplethGeoLayerProps {
  elevationApproach: string;
  colorApproach: string;
  polygonData: MapPolygonItem[];
  updateActiveSelection: (selection: string | null) => void;
  elevationFunction: ElevationFunction | null;
  colorFunction: ColorFunction | null;
  elevationScale: number;
  isCountyLevel: boolean;
  is3DMode: boolean;
  turnoutFilter: ITurnoutFilter | null;
}

export function ChoroplethGeoLayer({
  elevationApproach,
  colorApproach,
  polygonData,
  updateActiveSelection,
  elevationFunction,
  colorFunction,
  elevationScale,
  isCountyLevel,
  is3DMode,
  turnoutFilter,
}: ChoroplethGeoLayerProps) {
  const { locationResults } = useElectionData();
  const filterPredicate = createTurnoutFilterPredicate(turnoutFilter, locationResults);
  const filterKey = turnoutFilter?.enabled ? `${turnoutFilter.operator}_${turnoutFilter.threshold}` : "off";

  const props = getStandardGeoLayerProps({
    elevationApproach,
    colorApproach,
    polygonData,
    locationResults,
    updateActiveSelection,
    elevationFunction,
    colorFunction,
    elevationScale,
    isCountyLevel,
    is3DMode,
    filterPredicate,
    filterKey,
  });

  return <PolygonLayer {...props} />;
}

interface SelectionHighlightLayerProps {
  polygonData: MapPolygonItem[];
  activeSelection: string | null;
  elevationFunction: ElevationFunction | null;
  elevationApproach: string;
  elevationScale: number;
  is3DMode: boolean;
}

export function SelectionHighlightLayer({
  polygonData,
  activeSelection,
  elevationFunction,
  elevationApproach,
  elevationScale,
  is3DMode,
}: SelectionHighlightLayerProps) {
  const { locationResults } = useElectionData();
  const props = getSelectionHighlightLayerProps({
    polygonData,
    activeSelection,
    locationResults,
    elevationFunction,
    elevationApproach,
    elevationScale,
    is3DMode,
  });

  if (!props) return null;
  return <PolygonLayer {...props} />;
}
