// @vitest-environment jsdom
import React, { createContext, useContext, useEffect, useImperativeHandle, useRef, useState } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Deck, type DeckProps, type DirectionalLight, type LightingEffect, type PickingInfo, type View } from "@deck.gl/core";
import { MapLibreOverlay } from "@deck.gl/maplibre";
import type { ControlPosition, IControl, Map as MapLibreMap } from "maplibre-gl";
import { ElectionDataContext } from "@/context/ElectionDataProvider";
import { VoterSelectionProvider, useActiveHover, useUpdateActiveHover } from "@/context/VoterSelectionContext";
import type CombinedElectionRow from "@/lib/electionResults/CombinedElectionRow";
import VotesMap from "./index";
import { BUBBLE_BASE_LAYER_ID, BUBBLE_SCATTER_LAYER_ID, CHOROPLETH_LAYER_ID, SELECTION_HIGHLIGHT_LAYER_ID } from "./layerUtils";
import { MapPreferenceContext, MapsPreferenceContextProvider, type ITurnoutFilter } from "./PreferenceContext";
import { PERSPECTIVE_2D, PERSPECTIVE_3D } from "./useMapCamera";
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
  mapRef: { getMap: () => MapLibreMap };
  controls: IControl[];
  listeners: Map<string, Set<(...args: unknown[]) => void>>;
  triggerMove?: (viewState: { zoom: number; pitch?: number }) => void;
  triggerPitch?: (event: { viewState: { pitch: number }; originalEvent?: unknown }) => void;
}

const FakeMapContext = createContext<FakeMapContextValue | null>(null);

const mapHostState = vi.hoisted(() => ({
  latest: null as FakeMapContextValue | null,
}));

function createFakeMapLibreMap(container: HTMLDivElement, canvas: HTMLCanvasElement): FakeMapContextValue {
  const controls: IControl[] = [];
  const listeners = new Map<string, Set<(...args: unknown[]) => void>>();
  let currentPitch = 42;
  let currentBearing = 352;

  const map = {
    getContainer: () => container,
    getCanvas: () => canvas,
    getCenter: () => ({ lng: -83.4, lat: 32.7 }),
    getZoom: () => 6.7,
    getBearing: () => currentBearing,
    getPitch: () => currentPitch,
    getPadding: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
    getRenderWorldCopies: () => true,
    getProjection: () => ({ type: "mercator" }),
    isStyleLoaded: () => true,
    setPitch: vi.fn((pitch: number) => {
      currentPitch = pitch;
    }),
    setBearing: vi.fn((bearing: number) => {
      currentBearing = bearing;
    }),
    flyTo: vi.fn((opts?: { pitch?: number; bearing?: number }) => {
      if (typeof opts?.pitch === "number") currentPitch = opts.pitch;
      if (typeof opts?.bearing === "number") currentBearing = opts.bearing;
    }),
    easeTo: vi.fn((opts?: { pitch?: number; bearing?: number }) => {
      if (typeof opts?.pitch === "number") currentPitch = opts.pitch;
      if (typeof opts?.bearing === "number") currentBearing = opts.bearing;
    }),
    fitBounds: vi.fn((_bounds: unknown, opts?: { pitch?: number; bearing?: number }) => {
      if (typeof opts?.pitch === "number") currentPitch = opts.pitch;
      if (typeof opts?.bearing === "number") currentBearing = opts.bearing;
    }),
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

  return { map, mapRef: { getMap: () => map }, controls, listeners };
}

vi.mock("react-map-gl/maplibre", () => ({
  Map: React.forwardRef(function MockMap(
    {
      children,
      onLoad,
      onMove,
      onPitch,
    }: {
      children?: React.ReactNode;
      onLoad?: (e: { target: MapLibreMap }) => void;
      onMove?: (e: { viewState: { zoom: number; pitch?: number } }) => void;
      onPitch?: (e: { viewState: { pitch: number }; originalEvent?: unknown }) => void;
    },
    ref: React.Ref<unknown>,
  ) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const onLoadRef = useRef(onLoad);
    onLoadRef.current = onLoad;
    const onMoveRef = useRef(onMove);
    onMoveRef.current = onMove;
    const onPitchRef = useRef(onPitch);
    onPitchRef.current = onPitch;
    const [host, setHost] = useState<FakeMapContextValue | null>(null);

    useEffect(() => {
      if (!containerRef.current || !canvasRef.current) return;
      const created = createFakeMapLibreMap(containerRef.current, canvasRef.current);
      created.triggerMove = (viewState) => onMoveRef.current?.({ viewState });
      created.triggerPitch = (event) => onPitchRef.current?.(event);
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
  useMap: () => {
    const ctx = useContext(FakeMapContext);
    return {
      current: ctx?.mapRef,
    };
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
    {
      type: "Feature",
      properties: { id: "13089", CTYNAME: "DeKalb", centroid: [-84.2, 33.77] },
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [-84.3, 33.7],
            [-84.1, 33.7],
            [-84.1, 33.85],
            [-84.3, 33.85],
            [-84.3, 33.7],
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
    [
      "13089",
      {
        id: "13089",
        CTYNAME: "DeKalb",
        electionResultsCurrent: { perDemocratic: 0.831, marginDemocratic: 195000 },
        absenteeBallotComparison: { turnoutAbsenteeBallotsSameDay: 1.08, turnoutAbsenteeBallotsTotal: 1.02 },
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

describe("VotesMap @deck.gl/react/maplibre v10 integration", () => {
  beforeEach(() => {
    mapHostState.latest = null;
    // Prevent real GPU device creation in jsdom while keeping Deck, MapLibreOverlay,
    // the @deck.gl/react Fiber renderer, JSX layers, and effects real.
    vi.spyOn(Deck.prototype as unknown as { _createDevice: () => Promise<never> }, "_createDevice").mockReturnValue(new Promise(() => {}));
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("mounts a real MapLibreOverlay on a MapLibre canvas with WebGPU/WebGL2 fallback and unshadowed 3D lighting", async () => {
    renderVotesMap({}, { elevationApproach: "absenteeTurnoutSameDay" });

    await waitFor(() => {
      expect(mapHostState.latest?.controls).toHaveLength(1);
    });

    const overlay = mapHostState.latest!.controls[0];
    expect(overlay).toBeInstanceOf(MapLibreOverlay);

    const mapEl = screen.getByTestId("mock-maplibre-map");
    const canvas = mapEl.querySelector("canvas.maplibregl-canvas");
    expect(canvas?.nextElementSibling?.hasAttribute("data-deck-overlaid")).toBe(true);

    const deck = getOverlayDeck(overlay);
    const deckProps = deck.props as DeckProps<View | View[]>;
    expect(deckProps.deviceProps?.type).toBe("best-available");

    const views = Array.isArray(deckProps.views) ? deckProps.views : [deckProps.views];
    expect(views[0]?.id).toBe("maplibre");

    await waitFor(() => {
      expect(deck.props.effects).toHaveLength(1);
    });
    const lighting = deck.props.effects[0] as LightingEffect;
    const keyLight = lighting.props.dirLight as DirectionalLight;
    expect(keyLight.castShadows).toBe(false);
  });

  it("reuses static GeoJSON reference with stable IDs and renders React JSX tooltips via locationResults lookup", async () => {
    const updateActiveHover = vi.fn();
    renderVotesMap({ activeSelection: "13121", updateActiveHover }, { elevationApproach: "absenteeTurnoutSameDay" });

    await waitFor(() => {
      expect(mapHostState.latest?.controls).toHaveLength(1);
    });

    const deck = getOverlayDeck(mapHostState.latest!.controls[0]);
    let polygonItem: unknown;
    await waitFor(() => {
      const layers = (deck.props.layers ?? []) as Array<{ id: string; props: { data?: Array<{ properties: unknown }>; shadowEnabled?: boolean } }>;
      expect(layers).toHaveLength(2);
      expect(layers[0].id).toBe(CHOROPLETH_LAYER_ID);
      expect(layers[0].props.data).toHaveLength(2);
      // Polygon row reuses the static GeoJSON feature properties reference without cloning on election updates
      expect(layers[0].props.data?.[0]?.properties).toBe(SAMPLE_GEOJSON.features[0].properties);
      polygonItem = layers[0].props.data?.[0];
      expect(layers[1].id).toBe(SELECTION_HIGHLIGHT_LAYER_ID);
      expect(layers[1].props.shadowEnabled).toBe(false);
    });

    // Tooltip resolves metrics from locationResults even when polygon properties have only static fields
    let tooltip: ReturnType<NonNullable<DeckProps["getTooltip"]>>;
    act(() => {
      tooltip = deck.props.getTooltip?.({
        object: polygonItem,
      } as PickingInfo);
    });

    expect(tooltip && typeof tooltip === "object" && "element" in tooltip && tooltip.element instanceof HTMLElement).toBe(true);
    const tooltipEl = (tooltip as { element: HTMLElement; style?: Partial<CSSStyleDeclaration> }).element;
    expect((tooltip as { style?: Partial<CSSStyleDeclaration> }).style?.backgroundColor).toBe("transparent");
    await waitFor(() => {
      expect(tooltipEl.textContent).toContain("Fulton");
      expect(tooltipEl.textContent).toContain("Color: D 72.8%");
      expect(tooltipEl.textContent).toContain("Height: 1.15×");
    });
    expect(updateActiveHover).toHaveBeenCalledWith("13121");
  });

  it("updates GPU elevationScale when changing 3D height multiplier while keeping layer ID stable", async () => {
    renderVotesMap({}, { elevationApproach: "absenteeTurnoutSameDay" });

    await waitFor(() => {
      expect(mapHostState.latest?.controls).toHaveLength(1);
    });

    const deck = getOverlayDeck(mapHostState.latest!.controls[0]);
    await waitFor(() => {
      const layers = (deck.props.layers ?? []) as Array<{ id: string; props: { elevationScale?: number } }>;
      expect(layers[0]?.id).toBe(CHOROPLETH_LAYER_ID);
      expect(layers[0]?.props.elevationScale).toBe(1);
    });

    fireEvent.click(screen.getByText("1.5×"));

    await waitFor(() => {
      const layers = (deck.props.layers ?? []) as Array<{ id: string; props: { elevationScale?: number } }>;
      expect(layers[0]?.id).toBe(CHOROPLETH_LAYER_ID);
      expect(layers[0]?.props.elevationScale).toBe(1.5);
    });
  });

  it("reconciles bubble metric layers (GeoJsonLayer + ScatterplotLayer) declaratively", async () => {
    renderVotesMap({}, { colorApproach: "voteMargin", elevationApproach: "none" });

    await waitFor(() => {
      expect(mapHostState.latest?.controls).toHaveLength(1);
    });

    const deck = getOverlayDeck(mapHostState.latest!.controls[0]);
    await waitFor(() => {
      const layers = (deck.props.layers ?? []) as Array<{ id: string }>;
      expect(layers).toHaveLength(2);
      expect(layers[0].id).toBe(BUBBLE_BASE_LAYER_ID);
      expect(layers[1].id).toBe(BUBBLE_SCATTER_LAYER_ID);
    });
  });

  it("removes 3D lighting effects when toggling to 2D flat perspective and only notifies level changes on threshold crossing", async () => {
    const updateIsCountyLevel = vi.fn();
    renderVotesMap({ updateIsCountyLevel }, { elevationApproach: "absenteeTurnoutSameDay" });

    await waitFor(() => {
      expect(mapHostState.latest?.controls).toHaveLength(1);
    });

    // Repeated move frames within county zoom range only notify once instead of every frame
    act(() => {
      mapHostState.latest!.triggerMove?.({ zoom: 6.8, pitch: 42 });
      mapHostState.latest!.triggerMove?.({ zoom: 7.0, pitch: 42 });
      mapHostState.latest!.triggerMove?.({ zoom: 7.2, pitch: 42 });
    });
    expect(updateIsCountyLevel).toHaveBeenCalledTimes(1);
    expect(updateIsCountyLevel).toHaveBeenLastCalledWith(true);

    // Crossing above TRANSITION_ZOOM (8) triggers one transition to precinct level
    act(() => {
      mapHostState.latest!.triggerMove?.({ zoom: 8.5, pitch: 42 });
      mapHostState.latest!.triggerMove?.({ zoom: 9.0, pitch: 42 });
    });
    expect(updateIsCountyLevel).toHaveBeenCalledTimes(2);
    expect(updateIsCountyLevel).toHaveBeenLastCalledWith(false);

    const deck = getOverlayDeck(mapHostState.latest!.controls[0]);
    await waitFor(() => {
      expect(deck.props.effects).toHaveLength(1);
    });

    fireEvent.click(screen.getByText("3D Perspective"));

    expect(screen.getByText("2D Flat")).toBeDefined();
    await waitFor(() => {
      expect(deck.props.effects).toEqual([]);
    });
  });

  it("updates hover subscribers and tooltip in place without re-reconciling DeckGL", async () => {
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

    function HoverConsumer() {
      const activeHover = useActiveHover();
      return <div data-testid="hover-consumer">{activeHover ?? "none"}</div>;
    }

    function MapWithHoverStore() {
      const updateActiveHover = useUpdateActiveHover();
      return (
        <VotesMap
          activeSelection={null}
          updateActiveSelection={vi.fn()}
          updateActiveHover={updateActiveHover}
          isCountyLevel={true}
          countyFilter={null}
          updateIsCountyLevel={vi.fn()}
          initialZoom={6.7}
          userHasSetLevel={false}
        />
      );
    }

    const selectionValue = {
      isCountyLevel: true,
      activeSelection: null,
      userHasSetLevel: false,
      updateActiveSelection: vi.fn(),
      updateIsCountyLevel: vi.fn(),
      updateUserHasSetLevel: vi.fn(),
    };

    render(
      <QueryClientProvider client={queryClient}>
        <ElectionDataContext.Provider value={electionContext}>
          <VoterSelectionProvider value={selectionValue}>
            <MapsPreferenceContextProvider>
              <MapWithHoverStore />
              <HoverConsumer />
            </MapsPreferenceContextProvider>
          </VoterSelectionProvider>
        </ElectionDataContext.Provider>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(mapHostState.latest?.controls).toHaveLength(1);
    });

    const overlay = mapHostState.latest!.controls[0] as MapLibreOverlay;
    const deck = getOverlayDeck(overlay);
    let polygonItems: Array<{ properties: { id?: string } }> = [];
    await waitFor(() => {
      const layers = (deck.props.layers ?? []) as Array<{ props: { data?: Array<{ properties: { id?: string } }> } }>;
      expect(layers[0]?.props.data).toHaveLength(2);
      polygonItems = layers[0].props.data!;
    });

    const setPropsSpy = vi.spyOn(overlay, "setProps");

    // Hover Fulton twice (second call within same county should be deduplicated)
    let firstTooltipEl: HTMLElement | undefined;
    act(() => {
      const t1 = deck.props.getTooltip?.({ object: polygonItems[0] } as PickingInfo) as { element: HTMLElement };
      firstTooltipEl = t1.element;
      deck.props.getTooltip?.({ object: polygonItems[0] } as PickingInfo);
    });

    await waitFor(() => {
      expect(screen.getByTestId("hover-consumer").textContent).toBe("13121");
      expect(firstTooltipEl?.textContent).toContain("Fulton");
    });

    const tooltipCardNode = firstTooltipEl?.querySelector('[data-testid="map-tooltip"]');
    expect(tooltipCardNode).not.toBeNull();

    // Hover DeKalb: tooltip card DOM node updates in place (not unmounted/remounted)
    // and MapLibreOverlay.setProps is never called by the hover state change
    act(() => {
      deck.props.getTooltip?.({ object: polygonItems[1] } as PickingInfo);
    });

    await waitFor(() => {
      expect(screen.getByTestId("hover-consumer").textContent).toBe("13089");
      expect(firstTooltipEl?.textContent).toContain("DeKalb");
    });

    expect(firstTooltipEl?.querySelector('[data-testid="map-tooltip"]')).toBe(tooltipCardNode);
    expect(setPropsSpy).not.toHaveBeenCalled();
  });

  it("cleans up overlay DOM, MapLibre listeners, and Deck resources on unmount", async () => {
    const finalizeSpy = vi.spyOn(Deck.prototype, "finalize");
    const { unmount } = renderVotesMap();

    await waitFor(() => {
      expect(mapHostState.latest?.controls).toHaveLength(1);
    });

    const host = mapHostState.latest!;
    expect(host.listeners.get("render")?.size).toBe(1);

    unmount();

    expect(finalizeSpy).toHaveBeenCalledTimes(1);
    expect(host.controls).toHaveLength(0);
    expect(host.listeners.get("render")?.size).toBe(0);
    expect(host.listeners.get("mousemove")?.size).toBe(0);
    expect(host.listeners.get("click")?.size).toBe(0);
  });

  it("defaults to 3D perspective when selecting an elevation option after moving on a 2D map", async () => {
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

    const renderWithElevation = (elevationApproach: string, countyFilter: string | null = null) => (
      <QueryClientProvider client={queryClient}>
        <ElectionDataContext.Provider value={electionContext}>
          <MapPreferenceContext.Provider
            value={{
              elevationApproach,
              updateElevationApproach: vi.fn(),
              colorApproach: "voteShare",
              updateColorApproach: vi.fn(),
              turnoutFilter: { enabled: false, operator: "gte", threshold: 1.0 } as ITurnoutFilter,
              updateTurnoutFilter: vi.fn(),
            }}
          >
            <VotesMap
              activeSelection={null}
              updateActiveSelection={vi.fn()}
              updateActiveHover={vi.fn()}
              isCountyLevel={true}
              countyFilter={countyFilter}
              updateIsCountyLevel={vi.fn()}
              initialZoom={6.7}
              userHasSetLevel={false}
            />
          </MapPreferenceContext.Provider>
        </ElectionDataContext.Provider>
      </QueryClientProvider>
    );

    const { rerender } = render(renderWithElevation("none"));

    await waitFor(() => {
      expect(mapHostState.latest?.controls).toHaveLength(1);
    });

    const host = mapHostState.latest!;
    expect(host.map.setPitch).toHaveBeenCalledWith(PERSPECTIVE_2D.pitch);

    // Simulate panning/zooming on the 2D map (pitch === 0) before selecting an elevation metric
    act(() => {
      host.triggerMove?.({ zoom: 6.9, pitch: 0 });
    });

    // Selecting an elevation metric (e.g. Early Vote Pace preset) should enter 3D by default
    rerender(renderWithElevation("absenteeTurnoutSameDay"));

    expect(screen.getByText("3D Perspective")).toBeDefined();
    expect(host.map.flyTo).toHaveBeenCalledWith({ ...PERSPECTIVE_3D, duration: 800 });

    const deck = getOverlayDeck(host.controls[0]);
    await waitFor(() => {
      expect(deck.props.effects).toHaveLength(1);
      const layers = (deck.props.layers ?? []) as Array<{ props: { extruded?: boolean } }>;
      expect(layers[0]?.props.extruded).toBe(true);
    });

    // Programmatic intermediate pitch frames during flyTo (no originalEvent) must not revert to 2D
    act(() => {
      host.triggerPitch?.({ viewState: { pitch: 3 } });
    });
    expect(screen.getByText("3D Perspective")).toBeDefined();

    // User-initiated pitch down to flat switches to 2D Flat
    act(() => {
      host.triggerPitch?.({ viewState: { pitch: 5 }, originalEvent: new MouseEvent("mousemove") });
    });
    expect(screen.getByText("2D Flat")).toBeDefined();

    // Selecting a different elevation option resets to 3D by default
    host.map.setPitch(0);
    vi.mocked(host.map.flyTo).mockClear();
    rerender(renderWithElevation("absenteeTurnoutTotal"));

    expect(screen.getByText("3D Perspective")).toBeDefined();
    expect(host.map.flyTo).toHaveBeenCalledWith({ ...PERSPECTIVE_3D, duration: 800 });

    // Clearing elevation returns to 2D
    vi.mocked(host.map.flyTo).mockClear();
    rerender(renderWithElevation("none"));
    expect(host.map.flyTo).toHaveBeenCalledWith({ ...PERSPECTIVE_2D, duration: 800 });
  });

  it("does not cancel 3D flyTo with fitBounds when selecting an elevation option on a county-filtered map", async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    queryClient.setQueryData(["geoJSON", "static/shapeFiles/counties/FULTON.json"], SAMPLE_GEOJSON);
    const electionContext = {
      elections: [],
      statewideResults: { id: "GA", CTYNAME: "Georgia" } as CombinedElectionRow,
      locationResults: createSampleLocationResults(),
      countyResults: createSampleLocationResults(),
      isLoading: false,
      isError: false,
      error: null,
    };

    const renderCountyMap = (elevationApproach: string) => (
      <QueryClientProvider client={queryClient}>
        <ElectionDataContext.Provider value={electionContext}>
          <MapPreferenceContext.Provider
            value={{
              elevationApproach,
              updateElevationApproach: vi.fn(),
              colorApproach: "voteShare",
              updateColorApproach: vi.fn(),
              turnoutFilter: { enabled: false, operator: "gte", threshold: 1.0 } as ITurnoutFilter,
              updateTurnoutFilter: vi.fn(),
            }}
          >
            <VotesMap
              activeSelection={null}
              updateActiveSelection={vi.fn()}
              updateActiveHover={vi.fn()}
              isCountyLevel={false}
              countyFilter="FULTON"
              updateIsCountyLevel={vi.fn()}
              initialZoom={10}
              userHasSetLevel={false}
            />
          </MapPreferenceContext.Provider>
        </ElectionDataContext.Provider>
      </QueryClientProvider>
    );

    const { rerender } = render(renderCountyMap("none"));

    await waitFor(() => {
      expect(mapHostState.latest?.controls).toHaveLength(1);
    });

    const host = mapHostState.latest!;
    vi.mocked(host.map.fitBounds).mockClear();
    vi.mocked(host.map.flyTo).mockClear();

    rerender(renderCountyMap("absenteeTurnoutSameDay"));

    expect(screen.getByText("3D Perspective")).toBeDefined();
    expect(host.map.flyTo).toHaveBeenCalledWith({ ...PERSPECTIVE_3D, duration: 800 });
    expect(host.map.fitBounds).not.toHaveBeenCalled();
  });
});
