import { describe, it, expect } from "vitest";
import {
  BUBBLE_BASE_LAYER_ID,
  BUBBLE_SCATTER_LAYER_ID,
  CHOROPLETH_LAYER_ID,
  SELECTION_HIGHLIGHT_LAYER_ID,
  getElectionResultGeoLayerProps,
  getScatterPlotLayerProps,
  getSelectionHighlightLayerProps,
  getStandardGeoLayerProps,
  shouldUseScatterPlot,
} from "./layerUtils";
import { createTurnoutFilterPredicate } from "./mapUtils";

describe("layerUtils - shouldUseScatterPlot", () => {
  it("identifies scatter plot approaches correctly", () => {
    expect(shouldUseScatterPlot("voteMargin")).toBe(true);
    expect(shouldUseScatterPlot("voteShift")).toBe(true);
    expect(shouldUseScatterPlot("voteShiftNormalized")).toBe(true);
  });

  it("identifies standard choropleth approaches correctly", () => {
    expect(shouldUseScatterPlot("voteShare")).toBe(false);
    expect(shouldUseScatterPlot("voteSwing")).toBe(false);
    expect(shouldUseScatterPlot("absenteeTurnoutSameDay")).toBe(false);
    expect(shouldUseScatterPlot("absenteeTurnoutTotal")).toBe(false);
    expect(shouldUseScatterPlot("absenteeVotes")).toBe(false);
    expect(shouldUseScatterPlot("blackPer")).toBe(false);
    expect(shouldUseScatterPlot("hispanicPer")).toBe(false);
  });
});

describe("layerUtils - getScatterPlotLayerProps (Vote Margin & Shift)", () => {
  const sampleStaticProps = [
    { id: "13121", county: "Fulton", centroid: [-84.4, 33.7] },
    { id: "13057", county: "Cherokee", centroid: [-84.5, 34.2] },
    { id: "13001", county: "Appling", centroid: [-82.3, 31.7] },
  ];

  const locationResults = new Map([
    ["13121", { id: "13121", electionResultsCurrent: { marginDemocratic: 140000 } }],
    ["13057", { id: "13057", electionResultsCurrent: { marginDemocratic: -45000 } }],
    ["13001", { id: "13001", electionResultsCurrent: { marginDemocratic: 0 } }],
  ]);

  it("calculates radius proportional to sqrt of vote margin via locationResults lookup", () => {
    const props = getScatterPlotLayerProps({
      colorApproach: "voteMargin",
      dataPropsOnly: sampleStaticProps,
      locationResults,
      isCountyLevel: true,
    });

    expect(props.id).toBe(BUBBLE_SCATTER_LAYER_ID);

    const radiusFulton = props.getRadius(sampleStaticProps[0]);
    const radiusCherokee = props.getRadius(sampleStaticProps[1]);
    const radiusAppling = props.getRadius(sampleStaticProps[2]);

    expect(radiusFulton).toBeGreaterThan(radiusCherokee);
    expect(radiusCherokee).toBeGreaterThan(radiusAppling);
    expect(radiusAppling).toBe(0);

    expect(radiusFulton).toBeCloseTo(Math.sqrt(140000) * 4, 1);
    expect(radiusCherokee).toBeCloseTo(Math.sqrt(45000) * 4, 1);
  });

  it("assigns blue for positive Democratic margins and red for negative Republican margins", () => {
    const props = getScatterPlotLayerProps({
      colorApproach: "voteMargin",
      dataPropsOnly: sampleStaticProps,
      locationResults,
      isCountyLevel: true,
      circleOpacity: 128,
    });

    expect(props.getFillColor(sampleStaticProps[0])).toEqual([17, 62, 103, 128]);
    expect(props.getFillColor(sampleStaticProps[1])).toEqual([170, 57, 57, 128]);
  });

  it("handles voteShift comparison attributes and keeps a stable layer ID", () => {
    const shiftResults = new Map([
      ["13121", { id: "13121", electionResultsComparison: { voteShiftDemocratic: 12500 } }],
      ["13057", { id: "13057", electionResultsComparison: { voteShiftDemocratic: -3200 } }],
    ]);

    const props = getScatterPlotLayerProps({
      colorApproach: "voteShift",
      dataPropsOnly: sampleStaticProps.slice(0, 2),
      locationResults: shiftResults,
      isCountyLevel: true,
    });

    expect(props.id).toBe(BUBBLE_SCATTER_LAYER_ID);
    expect(props.getRadius(sampleStaticProps[0])).toBeCloseTo(Math.sqrt(12500) * 4 * 2, 1);
    expect(props.getFillColor(sampleStaticProps[0])[0]).toBe(17);
    expect(props.getFillColor(sampleStaticProps[1])[0]).toBe(170);
  });
});

describe("layerUtils - getStandardGeoLayerProps (3D vs 2D modes, stable IDs, GPU elevationScale)", () => {
  const emptyGeoJSON = { type: "FeatureCollection", features: [] };

  it("configures 3D extrusion, wireframe, lighting material, GPU elevationScale, and stable ID", () => {
    const props = getStandardGeoLayerProps({
      elevationApproach: "absenteeTurnoutSameDay",
      colorApproach: "voteShare",
      dataGeoJSON: emptyGeoJSON,
      updateActiveSelection: () => {},
      elevationFunction: () => 1000,
      colorFunction: () => [180, 40, 42],
      elevationScale: 1.5,
      is3DMode: true,
    });

    expect(props.id).toBe(CHOROPLETH_LAYER_ID);
    expect(props.extruded).toBe(true);
    expect(props.wireframe).toBe(true);
    expect(props.elevationScale).toBe(1.5);
    expect(props.opacity).toBe(1);
    expect(props.material).not.toBe(false);
    expect(props.material.ambient).toBe(0.56);
    expect(props.material.diffuse).toBe(0.62);
    expect(props.getLineColor).toEqual([20, 25, 35, 220]);
    expect(props.lineWidthMinPixels).toBe(1.5);
  });

  it("keeps the same stable ID when switching metrics or toggling to 2D flat mode so transitions work", () => {
    const props3D = getStandardGeoLayerProps({
      elevationApproach: "absenteeTurnoutSameDay",
      colorApproach: "voteShare",
      dataGeoJSON: emptyGeoJSON,
      updateActiveSelection: () => {},
      elevationFunction: () => 1000,
      colorFunction: () => [180, 40, 42],
      is3DMode: true,
    });

    const props2D = getStandardGeoLayerProps({
      elevationApproach: "absenteeTurnoutSameDay",
      colorApproach: "blackPer",
      dataGeoJSON: emptyGeoJSON,
      updateActiveSelection: () => {},
      elevationFunction: () => 1000,
      colorFunction: () => [100, 200, 100],
      is3DMode: false,
    });

    expect(props2D.id).toBe(props3D.id);
    expect(props2D.extruded).toBe(false);
    expect(props2D.wireframe).toBe(false);
    expect(props2D.elevationScale).toBe(1);
    expect(props2D.opacity).toBe(0.65);
    expect(props2D.material).toBe(false);
    expect(props2D.getElevation).toBe(0);
  });

  it("dims and flattens features that do not match the active turnoutFilter", () => {
    const locationResults = new Map([
      ["13121", { absenteeBallotComparison: { turnoutAbsenteeBallotsSameDay: 1.15 } }],
      ["13001", { absenteeBallotComparison: { turnoutAbsenteeBallotsSameDay: 0.82 } }],
    ]);
    const filterPredicate = createTurnoutFilterPredicate({ enabled: true, operator: "gte", threshold: 1.0 }, locationResults);

    const props = getStandardGeoLayerProps({
      elevationApproach: "absenteeTurnoutSameDay",
      colorApproach: "voteShare",
      dataGeoJSON: emptyGeoJSON,
      locationResults,
      updateActiveSelection: () => {},
      elevationFunction: () => 5000,
      colorFunction: () => [180, 40, 42],
      isCountyLevel: true,
      is3DMode: true,
      filterPredicate,
      filterKey: "gte_1",
    });

    const matchingFeature = { properties: { id: "13121" } };
    const nonMatchingFeature = { properties: { id: "13001" } };

    expect(props.getElevation(matchingFeature)).toBe(5000);
    expect(props.getElevation(nonMatchingFeature)).toBe(0);
    expect(props.getFillColor(matchingFeature)).toEqual([180, 40, 42]);
    expect(props.getFillColor(nonMatchingFeature)).toEqual([210, 216, 224, 55]);
  });
});

describe("layerUtils - bubble base and selection highlight props", () => {
  it("creates bubble base layer props with stable ID", () => {
    const props = getElectionResultGeoLayerProps({
      dataGeoJSON: { type: "FeatureCollection", features: [] },
      updateActiveSelection: () => {},
      colorFunction: null,
    });
    expect(props.id).toBe(BUBBLE_BASE_LAYER_ID);
    expect(props.pickable).toBe(true);
  });

  it("creates non-shadow-casting selection highlight props with matching elevationScale when selection matches", () => {
    const dataGeoJSON = {
      type: "FeatureCollection",
      features: [{ type: "Feature", properties: { id: "13121", CTYNAME: "Fulton" }, geometry: { type: "Polygon", coordinates: [] } }],
    };

    const props = getSelectionHighlightLayerProps({
      dataGeoJSON,
      activeSelection: "13121",
      elevationFunction: () => 1000,
      elevationApproach: "absenteeTurnoutSameDay",
      elevationScale: 0.5,
      is3DMode: true,
    });

    expect(props).not.toBeNull();
    expect(props.id).toBe(SELECTION_HIGHLIGHT_LAYER_ID);
    expect(props.shadowEnabled).toBe(false);
    expect(props.elevationScale).toBe(0.5);
    expect(props.getElevation(dataGeoJSON.features[0])).toBe(1080);

    expect(
      getSelectionHighlightLayerProps({
        dataGeoJSON,
        activeSelection: null,
        elevationFunction: null,
        elevationApproach: "none",
      }),
    ).toBeNull();
  });
});
