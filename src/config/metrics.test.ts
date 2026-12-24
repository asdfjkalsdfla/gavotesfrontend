import { describe, it, expect } from "vitest";
import {
  ABSENTEE_METRICS,
  DEMOGRAPHIC_METRICS,
  DEMOGRAPHICS_DEPENDENT_METRICS,
  MAP_BUBBLE_METRICS,
  MAP_COLOR_METRICS,
  SCATTER_X_METRICS,
  SCATTER_Y_METRICS,
  formatMetricValue,
  getMetricLabel,
  getMetricSelectItems,
  getMetricValue,
} from "./metrics";
import type CombinedElectionRow from "@/lib/electionResults/CombinedElectionRow";

describe("metrics catalog", () => {
  it("derives domain and visualization sets automatically from METRICS", () => {
    expect(DEMOGRAPHIC_METRICS.has("whitePer")).toBe(true);
    expect(DEMOGRAPHIC_METRICS.has("asianPer")).toBe(true);
    expect(DEMOGRAPHIC_METRICS.has("collegePer")).toBe(true);
    expect(DEMOGRAPHIC_METRICS.has("medianIncome")).toBe(true);
    expect(DEMOGRAPHIC_METRICS.has("voteShare")).toBe(false);
    expect(DEMOGRAPHIC_METRICS.has("vapTurnout")).toBe(false);
    expect(DEMOGRAPHICS_DEPENDENT_METRICS.has("vapTurnout")).toBe(true);
    expect(DEMOGRAPHICS_DEPENDENT_METRICS.has("collegePer")).toBe(true);
    expect(DEMOGRAPHICS_DEPENDENT_METRICS.has("voteShare")).toBe(false);

    expect(ABSENTEE_METRICS.has("absenteeTurnoutSameDay")).toBe(true);
    expect(ABSENTEE_METRICS.has("absenteeVotes")).toBe(true);
    expect(ABSENTEE_METRICS.has("voteShare")).toBe(false);

    expect(MAP_BUBBLE_METRICS.has("voteMargin")).toBe(true);
    expect(MAP_BUBBLE_METRICS.has("voteShiftNormalized")).toBe(true);
    expect(MAP_BUBBLE_METRICS.has("voteShare")).toBe(false);
  });

  it("resolves context-specific labels with fallbacks to the default label", () => {
    expect(getMetricLabel("voteShare")).toBe("Vote Share (Rep / Dem)");
    expect(getMetricLabel("voteShare", "scatter")).toBe("Vote Share (Rep / Dem)");
    expect(getMetricLabel("voteShare", "legend")).toBe("Vote Share (Rep / Dem)");
    expect(getMetricLabel("absenteeTurnoutSameDay", "table")).toBe("Ratio on Same Day");
    expect(getMetricLabel("blackPer", "legend")).toBe("Black Population %");
    expect(getMetricLabel("whitePer", "table")).toBe("White %");
  });

  it("builds select option maps from allowlists", () => {
    const mapItems = getMetricSelectItems(MAP_COLOR_METRICS, "map");
    expect(mapItems.voteShare).toBe("Vote Share (Rep / Dem)");
    expect(mapItems.absenteeTurnoutTotal).toBe("% of Absentee Votes");
    expect(mapItems.collegePer).toBe("College Degree (25+) %");
    expect(mapItems.medianIncome).toBe("Median Household Income");

    const scatterXItems = getMetricSelectItems(SCATTER_X_METRICS, "scatter");
    expect(scatterXItems.voteShare).toBe("Vote Share (Rep / Dem)");
    expect(scatterXItems.whitePer).toBe("White %");

    // Demographics are explanatory (X axis only) and excluded from scatter outcomes (Y axis)
    const scatterXSet = new Set<string>(SCATTER_X_METRICS);
    const scatterYSet = new Set<string>(SCATTER_Y_METRICS);
    for (const metricId of DEMOGRAPHIC_METRICS) {
      expect(scatterXSet.has(metricId)).toBe(true);
      expect(scatterYSet.has(metricId)).toBe(false);
    }
  });

  it("extracts canonical values and formats them consistently per metric format", () => {
    const row = {
      id: "FULTON",
      CTYNAME: "FULTON",
      electionResultsCurrent: { perDemocratic: 0.72, perRepublican: 0.28, marginDemocratic: 140000, estVapTurnout: 0.685 },
      electionResultsBase: { perDemocratic: 0.7 },
      electionResultsComparison: {
        perShiftDemocratic: 0.03,
        perShiftRepublicanEarly: -0.02,
        totalVotesPercent: 1.05,
      },
      absenteeBallotComparison: { turnoutAbsenteeBallotsSameDay: 1.15 },
      demographics: { whitePer: 0.42, collegePer: 0.55, medianIncome: 84250 },
    } as unknown as CombinedElectionRow;

    expect(getMetricValue(row, "voteShare")).toBe(0.72);
    expect(getMetricValue(row, "previousVoteShare")).toBe(0.7);
    expect(getMetricValue(row, "voteMargin")).toBe(140000);
    expect(getMetricValue(row, "voteSwing")).toBe(0.03);
    expect(getMetricValue(row, "turnoutPercent")).toBe(1.05);
    expect(getMetricValue(row, "vapTurnout")).toBe(0.685);
    expect(getMetricValue(row, "absenteeTurnoutSameDay")).toBe(1.15);
    expect(getMetricValue(row, "whitePer")).toBe(0.42);
    expect(getMetricValue(row, "collegePer")).toBe(0.55);
    expect(getMetricValue(row, "medianIncome")).toBe(84250);

    expect(formatMetricValue(0.72, "voteShare")).toBe("D 72.0%");
    expect(formatMetricValue(0.25, "voteShare")).toBe("R 75.0%");
    expect(formatMetricValue(0.03, "voteSwing")).toBe("D+3.0%");
    expect(formatMetricValue(-0.02, "earlyVoteSwing")).toBe("D+2.0%");
    expect(formatMetricValue(140000, "voteMargin")).toBe("D+140,000");
    expect(formatMetricValue(1.15, "absenteeTurnoutSameDay")).toBe("1.15×");
    expect(formatMetricValue(0.42, "whitePer")).toBe("42.0%");
    expect(formatMetricValue(0.685, "vapTurnout")).toBe("68.5%");
    expect(formatMetricValue(84250, "medianIncome")).toBe("$84,250");
  });
});
