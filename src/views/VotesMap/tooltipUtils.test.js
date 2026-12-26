import { describe, it, expect } from "vitest";
import { extractTooltipData } from "./tooltipUtils";

describe("tooltipUtils - extractTooltipData", () => {
  it("returns null when object is null or undefined", () => {
    expect(
      extractTooltipData({
        object: null,
        colorApproach: "voteShare",
        elevationApproach: "absenteeTurnoutSameDay",
      }),
    ).toBeNull();
  });

  it("resolves metrics via locationResults lookup without cloned GeoJSON properties", () => {
    const locationResults = new Map([
      [
        "13121",
        {
          CTYNAME: "Fulton",
          electionResultsCurrent: { perDemocratic: 0.728 },
          absenteeBallotComparison: { turnoutAbsenteeBallotsSameDay: 1.15 },
        },
      ],
    ]);

    const data = extractTooltipData({
      object: { properties: { id: "13121", CTYNAME: "Fulton" } },
      colorApproach: "voteShare",
      elevationApproach: "absenteeTurnoutSameDay",
      locationResults,
    });

    expect(data).toEqual({
      featureId: "13121",
      name: "Fulton",
      colorText: "D 72.8%",
      elevationText: "1.15×",
    });
  });

  it("formats Republican Vote Share (R 75.0% for Dem 0.25)", () => {
    const data = extractTooltipData({
      object: {
        properties: {
          id: "13001",
          CTYNAME: "Appling",
          electionResultsCurrent: { perDemocratic: 0.25 },
        },
      },
      colorApproach: "voteShare",
      elevationApproach: "none",
    });

    expect(data?.name).toBe("Appling");
    expect(data?.colorText).toBe("R 75.0%");
    expect(data?.elevationText).toBeUndefined();
  });

  it("formats Vote Margin with D+ and R+ indicators and integer count", () => {
    const dataDem = extractTooltipData({
      object: {
        properties: {
          id: "13121",
          CTYNAME: "Fulton",
          electionResultsCurrent: { marginDemocratic: 142500 },
        },
      },
      colorApproach: "voteMargin",
      elevationApproach: "none",
    });
    expect(dataDem?.colorText).toBe("D+142,500");

    const dataRep = extractTooltipData({
      object: {
        properties: {
          id: "13057",
          CTYNAME: "Cherokee",
          electionResultsCurrent: { marginDemocratic: -45200 },
        },
      },
      colorApproach: "voteMargin",
      elevationApproach: "none",
    });
    expect(dataRep?.colorText).toBe("R+45,200");
  });

  it("returns only featureId (no text fields) when feature has neither color nor elevation data", () => {
    const data = extractTooltipData({
      object: { properties: { id: "13000" } },
      colorApproach: "voteShare",
      elevationApproach: "absenteeTurnoutSameDay",
    });

    expect(data).toEqual({ featureId: "13000" });
    expect(data?.colorText).toBeUndefined();
    expect(data?.elevationText).toBeUndefined();
  });
});
