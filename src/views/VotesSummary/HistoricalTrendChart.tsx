import { useCallback, useMemo, useState } from "react";
import { scaleLinear } from "d3-scale";
import { defineChart, dot, lineY, ruleY } from "@tanstack/charts";
import { tooltip } from "@tanstack/charts/tooltip";
import { Chart } from "@tanstack/react-charts";
import { Button } from "@/components/ui/button";
import { RDIndicator } from "@/components/RDIndicator";
import { useHistoricalElectionData, type HistoricalElectionPoint } from "@/hooks/useHistoricalElectionData";
import type { ElectionDataLevel } from "@/hooks/useElectionData";
import { numberFormat, numberFormatPercent } from "@/lib/format";

type TrendMetricMode = "margin" | "turnout";

interface HistoricalTrendChartProps {
  level: ElectionDataLevel;
  locationId: string | null;
}

function formatPartyMarginPercent(value: number): string {
  if (Math.abs(value) < 0.0005) return "Tie";
  const prefix = value > 0 ? "D+" : "R+";
  return `${prefix}${numberFormatPercent.format(Math.abs(value))}`;
}

function formatCompactVotes(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(value >= 100_000 ? 0 : 1)}k`;
  return numberFormat.format(value);
}

export default function HistoricalTrendChart({ level, locationId }: HistoricalTrendChartProps) {
  const [mode, setMode] = useState<TrendMetricMode>("margin");
  const { points, isLoading } = useHistoricalElectionData({ level, locationId, enabled: true });

  const xTickFormatter = useCallback(
    (value: unknown) => {
      const idx = Math.round(Number(value));
      return points[idx]?.shortLabel ?? "";
    },
    [points],
  );

  const yTickFormatter = useCallback(
    (value: unknown) => {
      const num = Number(value);
      if (mode === "margin") return formatPartyMarginPercent(num);
      return formatCompactVotes(num);
    },
    [mode],
  );

  const chartData = useMemo(() => {
    const demPoints: HistoricalElectionPoint[] = [];
    const repPoints: HistoricalElectionPoint[] = [];
    let maxAbsMargin = 0.05;
    let maxVotes = 0;

    for (const p of points) {
      if (p.marginDemocratic >= 0) {
        demPoints.push(p);
      } else {
        repPoints.push(p);
      }
      maxAbsMargin = Math.max(maxAbsMargin, Math.abs(p.marginDemocratic));
      maxVotes = Math.max(maxVotes, p.totalVotes);
    }

    const marginBound = Math.min(1, Math.ceil((maxAbsMargin + 0.04) * 20) / 20);

    return {
      demPoints,
      repPoints,
      marginDomain: [-marginBound, marginBound] as [number, number],
      turnoutDomain: [0, Math.max(10, Math.ceil(maxVotes * 1.1))] as [number, number],
    };
  }, [points]);

  const netShift = useMemo(() => {
    if (points.length < 2) return null;
    const first = points[0];
    const last = points[points.length - 1];
    return {
      fromLabel: first.electionLabel.split(" ")[0],
      toLabel: last.electionLabel.split(" ")[0],
      marginShift: last.marginDemocratic - first.marginDemocratic,
      votesChange: last.totalVotes - first.totalVotes,
    };
  }, [points]);

  const xDomain = useMemo<[number, number]>(() => [0, Math.max(1, points.length - 1)], [points.length]);
  const xTickValues = useMemo(() => points.map((p) => p.index), [points]);

  const marginDefinition = useMemo(
    () =>
      defineChart({
        marks: [
          ruleY([0], {
            id: "tie-line",
            stroke: "#94a3b8",
            strokeWidth: 1,
            strokeDasharray: "4 3",
          }),
          lineY(points, {
            id: "margin-trend",
            x: "index",
            y: "marginDemocratic",
            stroke: "#475569",
            strokeWidth: 2,
          }),
          dot(chartData.demPoints, {
            key: "electionName",
            x: "index",
            y: "marginDemocratic",
            r: 4,
            fill: "#1d4ed8",
            stroke: "#ffffff",
            strokeWidth: 1.5,
          }),
          dot(chartData.repPoints, {
            key: "electionName",
            x: "index",
            y: "marginDemocratic",
            r: 4,
            fill: "#b91c1c",
            stroke: "#ffffff",
            strokeWidth: 1.5,
          }),
        ],
        scales: {
          x: {
            scale: scaleLinear().domain(xDomain),
            grid: false,
            axis: { ticks: { values: xTickValues, format: xTickFormatter } },
          },
          y: {
            scale: scaleLinear().domain(chartData.marginDomain),
            grid: true,
            axis: { ticks: { count: 5, format: yTickFormatter } },
          },
        },
        animate: false,
        focus: "nearest",
        tooltip: {
          use: tooltip,
          items: [
            {
              id: "election",
              label: "Election",
              text: (pt) => {
                const d = pt.datum as Partial<HistoricalElectionPoint>;
                return d.electionLabel ? `${d.electionLabel} (${d.raceName})` : "";
              },
            },
            {
              id: "margin",
              label: "Margin",
              text: (pt) => {
                const d = pt.datum as Partial<HistoricalElectionPoint>;
                return d.marginDemocratic !== undefined ? formatPartyMarginPercent(d.marginDemocratic) : "";
              },
            },
            {
              id: "split",
              label: "D / R",
              text: (pt) => {
                const d = pt.datum as Partial<HistoricalElectionPoint>;
                if (d.perDemocratic === undefined || d.perRepublican === undefined) return "";
                return `${numberFormatPercent.format(d.perDemocratic)} / ${numberFormatPercent.format(d.perRepublican)}`;
              },
            },
            {
              id: "votes",
              label: "Total Votes",
              text: (pt) => {
                const d = pt.datum as Partial<HistoricalElectionPoint>;
                return d.totalVotes !== undefined ? numberFormat.format(d.totalVotes) : "";
              },
            },
          ],
        },
      }),
    [points, chartData.demPoints, chartData.repPoints, chartData.marginDomain, xDomain, xTickValues, xTickFormatter, yTickFormatter],
  );

  const turnoutDefinition = useMemo(
    () =>
      defineChart({
        marks: [
          lineY(points, {
            id: "turnout-trend",
            x: "index",
            y: "totalVotes",
            stroke: "#4f46e5",
            strokeWidth: 2,
          }),
          dot(points, {
            key: "electionName",
            x: "index",
            y: "totalVotes",
            r: 4,
            fill: "#4f46e5",
            stroke: "#ffffff",
            strokeWidth: 1.5,
          }),
        ],
        scales: {
          x: {
            scale: scaleLinear().domain(xDomain),
            grid: false,
            axis: { ticks: { values: xTickValues, format: xTickFormatter } },
          },
          y: {
            scale: scaleLinear().domain(chartData.turnoutDomain),
            nice: true,
            grid: true,
            axis: { ticks: { count: 4, format: yTickFormatter } },
          },
        },
        animate: false,
        focus: "nearest",
        tooltip: {
          use: tooltip,
          items: [
            {
              id: "election",
              label: "Election",
              text: (pt) => {
                const d = pt.datum as Partial<HistoricalElectionPoint>;
                return d.electionLabel ? `${d.electionLabel} (${d.raceName})` : "";
              },
            },
            {
              id: "votes",
              label: "Total Votes",
              text: (pt) => {
                const d = pt.datum as Partial<HistoricalElectionPoint>;
                return d.totalVotes !== undefined ? numberFormat.format(d.totalVotes) : "";
              },
            },
            {
              id: "margin",
              label: "Margin",
              text: (pt) => {
                const d = pt.datum as Partial<HistoricalElectionPoint>;
                return d.marginDemocratic !== undefined ? formatPartyMarginPercent(d.marginDemocratic) : "";
              },
            },
          ],
        },
      }),
    [points, chartData.turnoutDomain, xDomain, xTickValues, xTickFormatter, yTickFormatter],
  );

  if (isLoading) {
    return <div className="py-4 text-xs text-muted-foreground">Loading historical trend...</div>;
  }

  if (points.length < 2) {
    return null;
  }

  return (
    <div className="space-y-2" data-testid="historicalTrendChart">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs text-muted-foreground">
          {netShift && mode === "margin" ? (
            <span>
              {netShift.fromLabel}→{netShift.toLabel} shift:{" "}
              <strong className="font-semibold text-slate-900">
                <RDIndicator value={netShift.marginShift} /> {numberFormatPercent.format(Math.abs(netShift.marginShift))}
              </strong>
            </span>
          ) : netShift ? (
            <span>
              {netShift.fromLabel}→{netShift.toLabel}:{" "}
              <strong className="font-semibold text-slate-900">
                {netShift.votesChange >= 0 ? "+" : ""}
                {numberFormat.format(netShift.votesChange)} votes
              </strong>
            </span>
          ) : null}
        </div>
        <div className="flex gap-1" role="group" aria-label="Historical trend metric">
          <Button
            type="button"
            variant={mode === "margin" ? "default" : "outline"}
            size="sm"
            className="h-7 px-2.5 text-xs"
            onClick={() => setMode("margin")}
            aria-pressed={mode === "margin"}
          >
            Margin
          </Button>
          <Button
            type="button"
            variant={mode === "turnout" ? "default" : "outline"}
            size="sm"
            className="h-7 px-2.5 text-xs"
            onClick={() => setMode("turnout")}
            aria-pressed={mode === "turnout"}
          >
            Turnout
          </Button>
        </div>
      </div>
      {mode === "margin" ? (
        <Chart definition={marginDefinition} height={190} initialWidth={320} ariaLabel="Historical election margin trend" />
      ) : (
        <Chart definition={turnoutDefinition} height={190} initialWidth={320} ariaLabel="Historical election turnout trend" />
      )}
    </div>
  );
}
