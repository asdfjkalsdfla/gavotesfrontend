import { describe, it, expect } from "vitest";
import {
  countTurnoutSameDayMatches,
  createColorFunction,
  createElevationFunction,
  extractPolygonData,
  extractSimpleData,
  resolveLocationRow,
  convertD3ColorToArray,
  getTurnoutSameDayBounds,
  getTurnoutSameDayValue,
  createTurnoutFilterPredicate,
  getTurnoutSameDayStats,
} from "./mapUtils";

describe("mapUtils - createColorFunction", () => {
  describe("Vote Share (voteShare)", () => {
    const mockLocationResults = new Map();
    const { colorFunction, scaleToColorFunction, scaleMin, scaleMax } = createColorFunction("voteShare", true, mockLocationResults);

    it("initializes scale bounds to 0 and 1 with valid color function", () => {
      expect(scaleMin).toBe(0);
      expect(scaleMax).toBe(1);
      expect(typeof scaleToColorFunction).toBe("function");
      expect(typeof colorFunction).toBe("function");
    });

    it("maps high Republican share (low perDemocratic) to deep crimson/burgundy without salmon hue", () => {
      const featureStrongR = {
        properties: { electionResultsCurrent: { perDemocratic: 0.2 } }, // 80% R
      };
      const color = colorFunction(featureStrongR);
      expect(Array.isArray(color)).toBe(true);
      const [r, g, b] = color;
      expect(r).toBeGreaterThan(130);
      expect(g).toBeLessThan(40);
      expect(b).toBeLessThan(40);
    });

    it("maps 70% Republican county (perDemocratic 0.30) to classic brick red", () => {
      const featureSolidR = {
        properties: { electionResultsCurrent: { perDemocratic: 0.3 } },
      };
      const [r, g, b] = colorFunction(featureSolidR);
      expect(r).toBeGreaterThan(170);
      expect(g).toBeLessThan(65);
      expect(b).toBeLessThan(65);
    });

    it("maps 50% tie to neutral off-white", () => {
      const featureTie = {
        properties: { electionResultsCurrent: { perDemocratic: 0.5 } },
      };
      const [r, g, b] = colorFunction(featureTie);
      expect(r).toBeGreaterThan(240);
      expect(g).toBeGreaterThan(240);
      expect(b).toBeGreaterThan(240);
      expect(Math.abs(r - g)).toBeLessThanOrEqual(5);
      expect(Math.abs(g - b)).toBeLessThanOrEqual(5);
    });

    it("maps Democratic share to distinct royal and navy blues", () => {
      const featureSolidD = {
        properties: { electionResultsCurrent: { perDemocratic: 0.7 } },
      };
      const [r, , b] = colorFunction(featureSolidD);
      expect(b).toBeGreaterThan(r);
      expect(b).toBeGreaterThan(160);
      expect(r).toBeLessThan(60);
    });

    it("resolves metrics from locationResults by feature id without cloning GeoJSON", () => {
      const results = new Map([["13121", { electionResultsCurrent: { perDemocratic: 0.75 } }]]);
      const { colorFunction: fn } = createColorFunction("voteShare", true, results);
      const [r, , b] = fn({ properties: { id: "13121", CTYNAME: "Fulton" } });
      expect(b).toBeGreaterThan(150);
      expect(r).toBeLessThan(50);
    });

    it("provides distinct, distinguishable colors between 75% R, 62% R, and 52% R counties", () => {
      const color75R = colorFunction({ properties: { electionResultsCurrent: { perDemocratic: 0.25 } } });
      const color62R = colorFunction({ properties: { electionResultsCurrent: { perDemocratic: 0.38 } } });
      const color52R = colorFunction({ properties: { electionResultsCurrent: { perDemocratic: 0.48 } } });

      const dist = (c1, c2) => Math.sqrt((c1[0] - c2[0]) ** 2 + (c1[1] - c2[1]) ** 2 + (c1[2] - c2[2]) ** 2);

      expect(dist(color75R, color62R)).toBeGreaterThan(25);
      expect(dist(color62R, color52R)).toBeGreaterThan(25);
    });

    it("returns MISSING_DATA_COLOR for missing or null electionResultsCurrent", () => {
      const missingFeature = { properties: {} };
      const nullFeature = { properties: { electionResultsCurrent: { perDemocratic: null } } };
      expect(colorFunction(missingFeature)).toEqual([200, 204, 202, 180]);
      expect(colorFunction(nullFeature)).toEqual([200, 204, 202, 180]);
    });
  });

  describe("Scatter plot approaches (vote margin & shift)", () => {
    it("returns null color functions for scatter plot modes so continuous choropleth is not rendered", () => {
      const mockLocationResults = new Map();
      const marginResult = createColorFunction("voteMargin", true, mockLocationResults);
      expect(marginResult.colorFunction).toBeNull();
      expect(marginResult.scaleToColorFunction).toBeNull();

      const shiftResult = createColorFunction("voteShift", true, mockLocationResults);
      expect(shiftResult.colorFunction).toBeNull();

      const shiftNormResult = createColorFunction("voteShiftNormalized", true, mockLocationResults);
      expect(shiftNormResult.colorFunction).toBeNull();
    });
  });

  describe("Vote shift (voteSwing)", () => {
    it("creates symmetric scale centered at 0 with negative mapped to red and positive to blue", () => {
      const mockLocationResults = new Map([
        ["1", { electionResultsComparison: { perShiftDemocratic: -0.15 } }],
        ["2", { electionResultsComparison: { perShiftDemocratic: 0.1 } }],
      ]);
      const { colorFunction, scaleMin, scaleMax } = createColorFunction("voteSwing", true, mockLocationResults);

      expect(scaleMin).toBeLessThan(0);
      expect(scaleMax).toBe(-scaleMin);

      const colorRep = colorFunction({ properties: { id: "1" } });
      expect(colorRep[0]).toBeGreaterThan(colorRep[2]);

      const colorDem = colorFunction({ properties: { id: "2" } });
      expect(colorDem[2]).toBeGreaterThan(colorDem[0]);
    });
  });
});

describe("mapUtils - createElevationFunction", () => {
  it("returns null elevation for 'none'", () => {
    const { elevationFunction, elevationMin, elevationMax } = createElevationFunction("none", true, new Map());
    expect(elevationFunction).toBeNull();
    expect(elevationMin).toBe(0);
    expect(elevationMax).toBe(0);
  });

  describe("Dynamic scaling across election years (absenteeTurnoutSameDay)", () => {
    it("dynamically calculates elevationMin and elevationMax from actual locationResults via id lookup", () => {
      const mockLocationResults = new Map([
        ["13001", { absenteeBallotComparison: { turnoutAbsenteeBallotsSameDay: 0.75 } }],
        ["13003", { absenteeBallotComparison: { turnoutAbsenteeBallotsSameDay: 1.1 } }],
        ["13005", { absenteeBallotComparison: { turnoutAbsenteeBallotsSameDay: 1.55 } }],
      ]);

      const { elevationFunction, elevationMin, elevationMax } = createElevationFunction("absenteeTurnoutSameDay", true, mockLocationResults);

      expect(elevationMin).toBeCloseTo(0.75, 2);
      expect(elevationMax).toBeCloseTo(1.55, 2);

      const minElevation = elevationFunction({ properties: { id: "13001" } });
      expect(minElevation).toBeCloseTo(600, 0);

      const maxElevation = elevationFunction({ properties: { id: "13005" } });
      expect(maxElevation).toBeCloseTo(24600, 0);

      const midElevation = elevationFunction({ properties: { id: "13003" } });
      expect(midElevation).toBeGreaterThan(minElevation);
      expect(midElevation).toBeLessThan(maxElevation);
    });

    it("handles edge case when comparing year to itself (all counties have identical values) without NaN", () => {
      const identicalResults = new Map([
        ["13001", { absenteeBallotComparison: { turnoutAbsenteeBallotsSameDay: 1.0 } }],
        ["13003", { absenteeBallotComparison: { turnoutAbsenteeBallotsSameDay: 1.0 } }],
      ]);

      const { elevationFunction, elevationMin, elevationMax } = createElevationFunction("absenteeTurnoutSameDay", true, identicalResults);

      expect(elevationMin).toBe(1.0);
      expect(elevationMax).toBe(1.0);

      const elevation = elevationFunction({ properties: { id: "13001" } });
      expect(Number.isFinite(elevation)).toBe(true);
      expect(elevation).toBeGreaterThan(0);
      expect(Number.isNaN(elevation)).toBe(false);
    });

    it("returns 0 for features missing the elevation property", () => {
      const mockLocationResults = new Map([["13001", { absenteeBallotComparison: { turnoutAbsenteeBallotsSameDay: 1.0 } }]]);
      const { elevationFunction } = createElevationFunction("absenteeTurnoutSameDay", true, mockLocationResults);

      expect(elevationFunction({ properties: {} })).toBe(0);
      expect(elevationFunction({ properties: { absenteeBallotComparison: null } })).toBe(0);
    });
  });

  describe("Absolute votes elevation approach", () => {
    it("scales elevation based on totalAbsenteeVotes", () => {
      const mockLocationResults = new Map([
        ["13001", { absenteeCurrent: { totalAbsenteeVotes: 1000 } }],
        ["13121", { absenteeCurrent: { totalAbsenteeVotes: 80000 } }],
      ]);

      const { elevationFunction, elevationMin, elevationMax } = createElevationFunction("absenteeVotes", true, mockLocationResults);

      expect(elevationMin).toBe(1000);
      expect(elevationMax).toBe(80000);

      const elevSmall = elevationFunction({ properties: { id: "13001" } });
      const elevLarge = elevationFunction({ properties: { id: "13121" } });

      expect(elevLarge).toBeGreaterThan(elevSmall);
      expect(elevSmall).toBe(600 + 1000 * 0.25);
      expect(elevLarge).toBe(600 + 80000 * 0.25);
    });
  });
});

describe("mapUtils - extractPolygonData, resolveLocationRow & extractSimpleData", () => {
  it("flattens Polygon and MultiPolygon features into polygon rows sharing static properties", () => {
    const rawGeoJSON = {
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          properties: { id: "13121", CTYNAME: "Fulton" },
          geometry: {
            type: "Polygon",
            coordinates: [
              [
                [-84.5, 33.6],
                [-84.3, 33.6],
                [-84.3, 33.8],
                [-84.5, 33.6],
              ],
            ],
          },
        },
        {
          type: "Feature",
          properties: { id: "13051", CTYNAME: "Chatham" },
          geometry: {
            type: "MultiPolygon",
            coordinates: [
              [
                [
                  [-81.1, 32.0],
                  [-81.0, 32.0],
                  [-81.0, 32.1],
                  [-81.1, 32.0],
                ],
              ],
              [
                [
                  [-80.9, 31.9],
                  [-80.8, 31.9],
                  [-80.8, 32.0],
                  [-80.9, 31.9],
                ],
              ],
            ],
          },
        },
      ],
    };

    const polygons = extractPolygonData(rawGeoJSON);
    expect(polygons).toHaveLength(3);
    expect(polygons[0].properties).toBe(rawGeoJSON.features[0].properties);
    expect(polygons[1].properties).toBe(rawGeoJSON.features[1].properties);
    expect(polygons[2].properties).toBe(rawGeoJSON.features[1].properties);
    expect(extractPolygonData(null)).toEqual([]);
  });

  it("resolves rows from locationResults by feature id and extracts static feature properties", () => {
    const rawGeoJSON = {
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          properties: { id: "13121", CTYNAME: "Fulton" },
          geometry: { type: "Polygon", coordinates: [] },
        },
        {
          type: "Feature",
          properties: { id: "13089", CTYNAME: "DeKalb" },
          geometry: { type: "Polygon", coordinates: [] },
        },
      ],
    };

    const locationResults = new Map([
      ["13121", { electionResultsCurrent: { marginDemocratic: 120000 } }],
      ["13089", { electionResultsCurrent: { marginDemocratic: 85000 } }],
    ]);

    const simpleData = extractSimpleData(rawGeoJSON);
    expect(simpleData.length).toBe(2);
    expect(simpleData[0].id).toBe("13121");

    const fultonRow = resolveLocationRow(rawGeoJSON.features[0], locationResults);
    expect(fultonRow.electionResultsCurrent.marginDemocratic).toBe(120000);
    expect(resolveLocationRow(simpleData[1], locationResults).electionResultsCurrent.marginDemocratic).toBe(85000);
    expect(extractSimpleData(null)).toEqual([]);
  });
});

describe("mapUtils - convertD3ColorToArray", () => {
  it("converts D3 rgb string to number array", () => {
    expect(convertD3ColorToArray("rgb(120, 45, 200)")).toEqual([120, 45, 200]);
    expect(convertD3ColorToArray("rgb(0, 0, 0)")).toEqual([0, 0, 0]);
  });
});

describe("mapUtils - Same-Day Turnout threshold filter utilities", () => {
  const sampleResults = new Map([
    ["13001", { absenteeBallotComparison: { turnoutAbsenteeBallotsSameDay: 0.78 } }],
    ["13003", { absenteeBallotComparison: { turnoutAbsenteeBallotsSameDay: 1.0 } }],
    ["13005", { absenteeBallotComparison: { turnoutAbsenteeBallotsSameDay: 1.32 } }],
    ["13007", { absenteeBallotComparison: {} }],
  ]);

  it("extracts turnoutAbsenteeBallotsSameDay from GeoJSON features, id lookups, and raw row objects", () => {
    expect(getTurnoutSameDayValue({ properties: { id: "13005" } }, sampleResults)).toBe(1.32);
    expect(
      getTurnoutSameDayValue({
        properties: { absenteeBallotComparison: { turnoutAbsenteeBallotsSameDay: 1.15 } },
      }),
    ).toBe(1.15);
    expect(
      getTurnoutSameDayValue({
        absenteeBallotComparison: { turnoutAbsenteeBallotsSameDay: 0.92 },
      }),
    ).toBe(0.92);
    expect(getTurnoutSameDayValue({})).toBeUndefined();
    expect(getTurnoutSameDayValue(null)).toBeUndefined();
  });

  it("creates gte and lte filter predicates and returns null when disabled", () => {
    expect(createTurnoutFilterPredicate(null)).toBeNull();
    expect(createTurnoutFilterPredicate({ enabled: false, operator: "gte", threshold: 1.0 })).toBeNull();

    const gteOne = createTurnoutFilterPredicate({ enabled: true, operator: "gte", threshold: 1.0 }, sampleResults);
    expect(gteOne({ properties: { id: "13003" } })).toBe(true);
    expect(gteOne({ properties: { id: "13005" } })).toBe(true);
    expect(gteOne({ properties: { id: "13001" } })).toBe(false);
    expect(gteOne({ properties: {} })).toBe(false);

    const lteOne = createTurnoutFilterPredicate({ enabled: true, operator: "lte", threshold: 1.0 }, sampleResults);
    expect(lteOne({ properties: { id: "13001" } })).toBe(true);
    expect(lteOne({ properties: { id: "13003" } })).toBe(true);
    expect(lteOne({ properties: { id: "13005" } })).toBe(false);
  });

  it("computes bounds once and counts matches without re-sorting", () => {
    const bounds = getTurnoutSameDayBounds(sampleResults, true);
    expect(bounds.min).toBeCloseTo(0.78, 2);
    expect(bounds.max).toBeCloseTo(1.32, 2);
    expect(bounds.values).toHaveLength(3);

    expect(countTurnoutSameDayMatches(bounds, { enabled: false, operator: "gte", threshold: 1.0 }).matchCount).toBe(3);
    expect(countTurnoutSameDayMatches(bounds, { enabled: true, operator: "gte", threshold: 1.0 }).matchCount).toBe(2);
    expect(countTurnoutSameDayMatches(bounds, { enabled: true, operator: "lte", threshold: 0.9 }).matchCount).toBe(1);

    const stats = getTurnoutSameDayStats(sampleResults, { enabled: true, operator: "gte", threshold: 1.0 }, true);
    expect(stats).toEqual({ min: bounds.min, max: bounds.max, matchCount: 2, totalCount: 3 });
  });
});
