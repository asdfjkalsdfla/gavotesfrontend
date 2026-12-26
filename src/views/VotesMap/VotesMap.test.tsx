// @vitest-environment jsdom
import React, { createContext, useContext, useEffect, useImperativeHandle, useRef, useState } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Deck, type DeckProps, type DirectionalLight, type LightingEffect, type PickingInfo, type View } from "@deck.gl/core";
import { MapLibreOverlay } from "@deck.gl/maplibre";
import type { ControlPosition, IControl, Map as MapLibreMap } from "maplibre-gl";
import { ElectionDataContext } from "@/context/ElectionDataProvider";
import type CombinedElectionRow from "@/lib/electionResults/CombinedElectionRow";
import VotesMap from "./index";
import { MapPreferenceContext, MapsPreferenceContextProvider, type ITurnoutFilter } from "./PreferenceContext";
import type { GeoJSONFeatureCollection } from "./types";

vi.mock("maplibre-gl", () => ({
  setWorkerUrl: vi.fn(),
}));

vi.mock("maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url", () => ({
  default: "/mock-maplibre-worker.js",
}));

vi.mock("@tanstack/react-router", () => ({
  useSearch: () => ({}),
  useLocation: () => ({ pathname: "/maps" }),
  useParams: () => ({}),
  useNavigate: () => vi.fn(),
}));

interface FakeMapContextValue {
  map: MapLibreMap;
  controls: IControl[];
  listeners: Map<string, Set<(...args: unknown[]) => void>>;
}

const FakeMapContext = createContext<FakeMapContextValue | null>(null);

const mapHostState = vi.hoisted(() => ({
  latest: null as FakeMapContextValue | null,
}));

function createFakeMapLibreMap(container: HTMLDivElement, canvas: HTMLCanvasElement): FakeMapContextValue {
  const controls: IControl[] = [];
  const listeners = new Map<string, Set<(...args: unknown[]) => void>>();

  const map = {
    getContainer: () => container,
    getCanvas: () => canvas,
    getCenter: () => ({ lng: -83.4, lat: 32.7 }),
    getZoom: () => 6.7,
    getBearing: () => 352,
    getPitch: () => 42,
    getPadding: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
    getRenderWorldCopies: () => true,
    getProjection: () => ({ type: "mercator" }),
    isStyleLoaded: () => true,
    setPitch: vi.fn(),
    setBearing: vi.fn(),
    flyTo: vi.fn(),
    easeTo: vi.fn(),
    fitBounds: vi.fn(),
    on: vi.fn((event: string, handler: (...args: unknown[]) => void) => {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event)!.add(handler);
    }),
    off: vi.fn((event: string, handler: (...args: unknown[]) => void) => {
      listeners.get(event)?.delete(handler);
    }),
    hasControl: vi.fn((control: IControl) => controls.includes(control)),
    addControl: vi.fn((control: IControl, _position?: ControlPosition) => {
      controls.push(control);
      // Runs the real control.onAdd(map) against a real maplibregl-canvas DOM,
      // which throws immediately if an incompatible MapboxOverlay is ever attached to MapLibre.
      const el = control.onAdd(map as unknown as MapLibreMap);
      if (el) container.appendChild(el);
    }),
    removeControl: vi.fn((control: IControl) => {
      const idx = controls.indexOf(control);
      if (idx >= 0) controls.splice(idx, 1);
      control.onRemove(map as unknown as MapLibreMap);
    }),
  } as unknown as MapLibreMap;

  return { map, controls, listeners };
}

vi.mock("react-map-gl/maplibre", () => ({
  Map: React.forwardRef(function MockMap(
    {
      children,
      onLoad,
    }: {
      children?: React.ReactNode;
      onLoad?: (e: { target: MapLibreMap }) => void;
    },
    ref: React.Ref<unknown>,
  ) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const onLoadRef = useRef(onLoad);
    onLoadRef.current = onLoad;
    const [host, setHost] = useState<FakeMapContextValue | null>(null);

    useEffect(() => {
      if (!containerRef.current || !canvasRef.current) return;
      const created = createFakeMapLibreMap(containerRef.current, canvasRef.current);
      mapHostState.latest = created;
      setHost(created);
      onLoadRef.current?.({ target: created.map });
    }, []);

    useImperativeHandle(ref, () => host?.map ?? null, [host]);

    return (
      <div ref={containerRef} className="maplibregl-map" data-testid="mock-maplibre-map">
        <canvas ref={canvasRef} className="maplibregl-canvas" />
        {host && <FakeMapContext.Provider value={host}>{children}</FakeMapContext.Provider>}
      </div>
    );
  }),
  useControl: <T extends IControl>(onCreate: () => T): T => {
    const ctx = useContext(FakeMapContext);
    const controlRef = useRef<T | null>(null);
    if (!controlRef.current) {
      controlRef.current = onCreate();
    }
    useEffect(() => {
      const control = controlRef.current;
      if (!ctx || !control) return;
      ctx.map.addControl(control);
      return () => {
        if (ctx.map.hasControl(control)) {
          ctx.map.removeControl(control);
        }
      };
    }, [ctx]);
    return controlRef.current;
  },
}));

const SAMPLE_GEOJSON: GeoJSONFeatureCollection = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      properties: { id: "13121", CTYNAME: "Fulton", centroid: [-84.4, 33.7] },
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [-84.5, 33.6],
            [-84.3, 33.6],
            [-84.3, 33.8],
            [-84.5, 33.8],
            [-84.5, 33.6],
          ],
        ],
      },
    },
  ],
};

const createSampleLocationResults = () =>
  new Map<string, CombinedElectionRow>([
    [
      "13121",
      {
        id: "13121",
        CTYNAME: "Fulton",
        electionResultsCurrent: { perDemocratic: 0.728, marginDemocratic: 142500 },
        absenteeBallotComparison: { turnoutAbsenteeBallotsSameDay: 1.15, turnoutAbsenteeBallotsTotal: 1.05 },
      } as unknown as CombinedElectionRow,
    ],
  ]);

function getOverlayDeck(control: IControl): Deck<View | View[]> {
  const deck = (control as unknown as { _deck?: Deck<View | View[]> })._deck;
  if (!deck) {
    throw new Error("Expected MapLibreOverlay to have initialized an underlying Deck instance");
  }
  return deck;
}

function renderVotesMap(props: Partial<React.ComponentProps<typeof VotesMap>> = {}, prefs?: { elevationApproach?: string; colorApproach?: string }) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  queryClient.setQueryData(["geoJSON", "static/shapeFiles/GA_counties_simple.json"], SAMPLE_GEOJSON);

  const electionContext = {
    elections: [],
    statewideResults: { id: "GA", CTYNAME: "Georgia" } as CombinedElectionRow,
    locationResults: createSampleLocationResults(),
    countyResults: createSampleLocationResults(),
    isLoading: false,
    isError: false,
    error: null,
  };

  const mapElement = (
    <VotesMap
      activeSelection={null}
      updateActiveSelection={vi.fn()}
      updateActiveHover={vi.fn()}
      isCountyLevel={true}
      countyFilter={null}
      updateIsCountyLevel={vi.fn()}
      initialZoom={6.7}
      userHasSetLevel={false}
      {...props}
    />
  );

  const wrappedMap = prefs ? (
    <MapPreferenceContext.Provider
      value={{
        elevationApproach: prefs.elevationApproach ?? "none",
        updateElevationApproach: vi.fn(),
        colorApproach: prefs.colorApproach ?? "voteShare",
        updateColorApproach: vi.fn(),
        turnoutFilter: { enabled: false, operator: "gte", threshold: 1.0 } as ITurnoutFilter,
        updateTurnoutFilter: vi.fn(),
      }}
    >
      {mapElement}
    </MapPreferenceContext.Provider>
  ) : (
    <MapsPreferenceContextProvider>{mapElement}</MapsPreferenceContextProvider>
  );

  return render(
    <QueryClientProvider client={queryClient}>
      <ElectionDataContext.Provider value={electionContext}>{wrappedMap}</ElectionDataContext.Provider>
    </QueryClientProvider>,
  );
}

describe("VotesMap MapLibre + deck.gl v10 integration", () => {
  beforeEach(() => {
    mapHostState.latest = null;
    // Prevent real GPU device creation in jsdom while keeping Deck, MapLibreOverlay, layers, and effects real.
    vi.spyOn(Deck.prototype as unknown as { _createDevice: () => Promise<never> }, "_createDevice").mockReturnValue(new Promise(() => {}));
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("mounts a real MapLibreOverlay on a MapLibre canvas with WebGPU/WebGL2 fallback and 3D shadows", () => {
    renderVotesMap({}, { elevationApproach: "absenteeTurnoutSameDay" });

    expect(mapHostState.latest).not.toBeNull();
    expect(mapHostState.latest!.controls).toHaveLength(1);
    const overlay = mapHostState.latest!.controls[0];
    expect(overlay).toBeInstanceOf(MapLibreOverlay);

    // Overlaid deck container should be inserted immediately after the MapLibre canvas
    const mapEl = screen.getByTestId("mock-maplibre-map");
    const canvas = mapEl.querySelector("canvas.maplibregl-canvas");
    expect(canvas?.nextElementSibling?.hasAttribute("data-deck-overlaid")).toBe(true);

    // Real Deck instance should receive WebGPU + automatic WebGL2 fallback and the maplibre view
    const deck = getOverlayDeck(overlay);
    const deckProps = deck.props as DeckProps<View | View[]>;
    expect(deckProps.deviceProps?.type).toBe("best-available");

    const views = Array.isArray(deckProps.views) ? deckProps.views : [deckProps.views];
    expect(views[0]?.id).toBe("maplibre");

    // 3D mode enables LightingEffect with subtle shadows on the key DirectionalLight
    const effects = deckProps.effects ?? [];
    expect(effects).toHaveLength(1);
    const lighting = effects[0] as LightingEffect;
    const keyLight = lighting.props.dirLight as DirectionalLight;
    expect(keyLight.castShadows).toBe(true);
    expect(lighting.shadowColor[3]).toBeGreaterThan(0);
    expect(lighting.shadowColor[3]).toBeLessThan(0.5);
  });

  it("passes GeoJSON layers, non-shadow-casting selection highlight, and working tooltips to Deck", () => {
    const updateActiveHover = vi.fn();
    renderVotesMap({ activeSelection: "13121", updateActiveHover }, { elevationApproach: "absenteeTurnoutSameDay" });

    const deck = getOverlayDeck(mapHostState.latest!.controls[0]);
    const layers = (deck.props.layers ?? []) as Array<{ id: string; props: { shadowEnabled?: boolean } }>;
    expect(layers).toHaveLength(2);
    expect(layers[0].id).toContain("geojson_");
    expect(layers[1].id).toBe("selection_highlight_13121_3d");
    expect(layers[1].props.shadowEnabled).toBe(false);

    // Tooltip callback formats hovered feature and notifies active hover handler
    const tooltip = deck.props.getTooltip?.({
      object: {
        ...SAMPLE_GEOJSON.features[0],
        properties: {
          ...SAMPLE_GEOJSON.features[0].properties,
          electionResultsCurrent: { perDemocratic: 0.728 },
          absenteeBallotComparison: { turnoutAbsenteeBallotsSameDay: 1.15 },
        },
      },
    } as PickingInfo);

    expect(tooltip && typeof tooltip === "object" && "html" in tooltip ? tooltip.html : "").toContain("Fulton");
    expect(updateActiveHover).toHaveBeenCalledWith("13121");
  });

  it("disables 3D lighting effects when toggling to 2D flat perspective", () => {
    renderVotesMap({}, { elevationApproach: "absenteeTurnoutSameDay" });

    const deck = getOverlayDeck(mapHostState.latest!.controls[0]);
    expect(deck.props.effects).toHaveLength(1);

    fireEvent.click(screen.getByText("3D Perspective"));

    expect(screen.getByText("2D Flat")).toBeDefined();
    expect(deck.props.effects).toEqual([]);
  });

  it("cleans up overlay DOM, MapLibre listeners, and Deck resources on unmount", () => {
    const finalizeSpy = vi.spyOn(Deck.prototype, "finalize");
    const { unmount } = renderVotesMap();

    const host = mapHostState.latest!;
    expect(host.listeners.get("render")?.size).toBe(1);

    unmount();

    expect(finalizeSpy).toHaveBeenCalledTimes(1);
    expect(host.controls).toHaveLength(0);
    expect(host.listeners.get("render")?.size).toBe(0);
    expect(host.listeners.get("mousemove")?.size).toBe(0);
    expect(host.listeners.get("click")?.size).toBe(0);
  });
});
