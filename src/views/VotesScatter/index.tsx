import { useState, useMemo, useRef, useCallback, useEffect, useTransition, type MouseEvent } from "react";
import { scaleLinear, scaleSqrt } from "d3-scale";
import { defineChart, dot, lineY } from "@tanstack/charts";
import { findNearestPoint } from "@tanstack/charts/scene";
import type { ChartScene } from "@tanstack/charts/types/core";
import { tooltip } from "@tanstack/charts/tooltip";
import { Chart } from "@tanstack/react-charts";
import { useElectionData } from "@/context/ElectionDataProvider";
import { DEFAULT_SCATTER_X_AXIS, DEFAULT_SCATTER_Y_AXIS } from "@/config/defaults";
import { useScatterPreference } from "./PreferenceContext";
import { quantile, weightedLinearRegression, type WeightedRegressionResult } from "@/lib/math";
import { formatMetricValue, getMetric, getMetricLabel, getMetricValue } from "@/config/metrics";
import { numberFormat } from "@/lib/format";
import "./VotesScatter.css";

const MIN_ZOOM = 0.01;
const DEFAULT_DOMAIN_X: [number, number] | null = null;
const HOVER_HIT_DISTANCE = 12;
const MIN_DRAG_PX = 5;
const FALLBACK_CHART_HEIGHT = 480;

const PERCENT_FORMATS = new Set(["percent", "partyShare", "partyPercent"]);

function formatSignedDecimal(value: number, decimals = 2): string {
  const abs = Math.abs(value).toFixed(decimals);
  if (Math.abs(value) < Math.pow(10, -(decimals + 1))) return (0).toFixed(decimals);
  return `${value > 0 ? "+" : "−"}${abs}`;
}

function formatRegressionSlope(slope: number, xMetricId: string, yMetricId: string): string {
  const xFormat = getMetric(xMetricId)?.format;
  const yFormat = getMetric(yMetricId)?.format;

  if (xFormat === "currency") {
    const per10k = slope * 10000;
    if (yFormat && PERCENT_FORMATS.has(yFormat)) {
      return `${formatSignedDecimal(per10k * 100, 1)} pp / $10k`;
    }
    if (yFormat === "ratio") {
      return `${formatSignedDecimal(per10k, 2)}× / $10k`;
    }
    return `${formatSignedDecimal(per10k, 2)} / $10k`;
  }

  return formatSignedDecimal(slope, 2);
}

interface ScatterPoint {
  id: string;
  x: number;
  y: number;
  z: number | undefined;
  county: string;
  precinct: string | undefined;
}

interface DragBox {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

interface VotesScatterPlotProps {
  isCountyLevel: boolean;
  updateActiveHover: (hover: string | null) => void;
  updateActiveSelection: (selection: string | null) => void;
}

export default function VotesScatterPlot({ isCountyLevel, updateActiveHover, updateActiveSelection }: VotesScatterPlotProps) {
  const { locationResults } = useElectionData();
  const scatterPrefs = useScatterPreference();
  const scatterXAxis = scatterPrefs?.scatterXAxis ?? DEFAULT_SCATTER_X_AXIS;
  const scatterYAxis = scatterPrefs?.scatterYAxis ?? DEFAULT_SCATTER_Y_AXIS;
  const [, startTransition] = useTransition();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<ChartScene | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const data = useMemo(() => {
    const pointsOnChart: ScatterPoint[] = [];
    let maxX = -Infinity;
    let minX = Infinity;

    locationResults.forEach((point, key) => {
      const x = getMetricValue(point, scatterXAxis);
      const y = getMetricValue(point, scatterYAxis);
      const z = point?.electionResultsCurrent?.totalVotes;
      if (typeof x === "number" && Number.isFinite(x) && typeof y === "number" && Number.isFinite(y)) {
        maxX = maxX < x ? x : maxX;
        minX = minX > x ? x : minX;
        pointsOnChart.push({ id: key, x, y, z, county: point?.CTYNAME, precinct: point?.PRECINCT_N });
      }
    });

    if (pointsOnChart.length === 0) {
      return {
        pointsOnChart: [] as ScatterPoint[],
        regressionLineData: [] as Array<{ x: number; y: number }>,
        regression: null as WeightedRegressionResult | null,
        defaultDomainY: [0, 1] as [number, number],
      };
    }

    const regression = weightedLinearRegression(
      pointsOnChart.map((point) => ({
        x: point.x,
        y: point.y,
        weight: point.z,
      })),
    );
    const regressionLineData = regression
      ? [
          { x: maxX, y: regression.predict(maxX) },
          { x: minX, y: regression.predict(minX) },
        ]
      : [];
    const [yMin, yMax] = quantile(
      pointsOnChart.map((point) => point.y),
      isCountyLevel ? [0, 1] : [0.01, 0.99],
    );
    const yPadding = Math.max((yMax - yMin) * 0.05, 0.01);
    const defaultDomainY: [number, number] = [yMin - yPadding, yMax + yPadding];
    return {
      pointsOnChart,
      regressionLineData,
      regression,
      defaultDomainY,
    };
  }, [locationResults, isCountyLevel, scatterXAxis, scatterYAxis]);

  const [prevDataParams, setPrevDataParams] = useState({
    scatterXAxis,
    scatterYAxis,
    isCountyLevel,
    locationResults,
  });
  const [customZoom, setCustomZoom] = useState<{ x: [number, number]; y: [number, number] } | null>(null);

  if (
    prevDataParams.scatterXAxis !== scatterXAxis ||
    prevDataParams.scatterYAxis !== scatterYAxis ||
    prevDataParams.isCountyLevel !== isCountyLevel ||
    prevDataParams.locationResults !== locationResults
  ) {
    setPrevDataParams({ scatterXAxis, scatterYAxis, isCountyLevel, locationResults });
    setCustomZoom(null);
  }

  const domainX = customZoom ? customZoom.x : DEFAULT_DOMAIN_X;
  const domainY = customZoom ? customZoom.y : data.defaultDomainY;
  const isZoomed = customZoom !== null;
  const resetZoom = useCallback(() => {
    setCustomZoom(null);
  }, []);

  const [chartHeight, setChartHeight] = useState(FALLBACK_CHART_HEIGHT);
  useEffect(() => {
    const node = containerRef.current;
    if (!node) return undefined;
    const observer = new ResizeObserver((entries) => {
      const height = entries[0]?.contentRect.height;
      if (height) setChartHeight(height);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const [dragBox, setDragBox] = useState<DragBox | null>(null);

  const handleFocusChange = useCallback(
    (point: { datum?: { id?: string } } | null) => {
      updateActiveHover(point?.datum?.id ?? null);
    },
    [updateActiveHover],
  );

  const handleSelect = useCallback(
    (point: { datum?: { id?: string } } | null) => {
      if (point?.datum?.id !== undefined) {
        updateActiveSelection(point.datum.id);
      }
    },
    [updateActiveSelection],
  );

  const handleRender = useCallback(({ scene, svg }: { scene: ChartScene; svg: SVGSVGElement }) => {
    sceneRef.current = scene;
    svgRef.current = svg;
  }, []);

  const toSceneCoords = useCallback((clientX: number, clientY: number) => {
    const svg = svgRef.current;
    const scene = sceneRef.current;
    if (!svg || !scene) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * scene.width,
      y: ((clientY - rect.top) / rect.height) * scene.height,
    };
  }, []);

  const handlePointerDown = useCallback(
    (e: MouseEvent<HTMLDivElement>) => {
      if (e.button !== 0) return;
      const scene = sceneRef.current;
      const sceneCoords = toSceneCoords(e.clientX, e.clientY);
      if (scene && sceneCoords) {
        const hit = findNearestPoint(scene, sceneCoords.x, sceneCoords.y, HOVER_HIT_DISTANCE);
        if ((hit?.datum as { id?: string } | undefined)?.id !== undefined) {
          return;
        }
      }
      const containerRect = containerRef.current?.getBoundingClientRect();
      if (!containerRect) return;
      const localX = e.clientX - containerRect.left;
      const localY = e.clientY - containerRect.top;
      setDragBox({ x1: localX, y1: localY, x2: localX, y2: localY });
    },
    [toSceneCoords],
  );

  const handlePointerMove = useCallback((e: MouseEvent<HTMLDivElement>) => {
    setDragBox((prev) => {
      if (!prev) return prev;
      const containerRect = containerRef.current?.getBoundingClientRect();
      if (!containerRect) return prev;
      const localX = e.clientX - containerRect.left;
      const localY = e.clientY - containerRect.top;
      return { ...prev, x2: localX, y2: localY };
    });
  }, []);

  const handlePointerUp = useCallback(() => {
    setDragBox((box) => {
      if (!box) return null;
      const scene = sceneRef.current;
      const svg = svgRef.current;
      const containerRect = containerRef.current?.getBoundingClientRect();
      if (scene && svg && containerRect && (Math.abs(box.x2 - box.x1) >= MIN_DRAG_PX || Math.abs(box.y2 - box.y1) >= MIN_DRAG_PX)) {
        const rect = svg.getBoundingClientRect();
        const toScene = (localX: number, localY: number) => ({
          x: ((localX + containerRect.left - rect.left) / rect.width) * scene.width,
          y: ((localY + containerRect.top - rect.top) / rect.height) * scene.height,
        });
        const c1 = toScene(box.x1, box.y1);
        const c2 = toScene(box.x2, box.y2);

        const interactiveX = scaleLinear()
          .domain(scene.scales.x.domain as [number, number])
          .range([scene.chart.x, scene.chart.x + scene.chart.width]);
        const interactiveY = scaleLinear()
          .domain(scene.scales.y.domain as [number, number])
          .range([scene.chart.y + scene.chart.height, scene.chart.y]);

        let x1 = interactiveX.invert(c1.x);
        let x2 = interactiveX.invert(c2.x);
        let y1 = interactiveY.invert(c1.y);
        let y2 = interactiveY.invert(c2.y);

        if (x1 > x2) [x1, x2] = [x2, x1];
        if (y1 > y2) [y1, y2] = [y2, y1];

        if (x2 - x1 >= MIN_ZOOM) {
          const padX = (x2 - x1) * 0.05;
          const padY = (y2 - y1) * 0.05;
          startTransition(() => {
            setCustomZoom({
              x: [x1 - padX, x2 + padX],
              y: [y1 - padY, y2 + padY],
            });
          });
        }
      }
      return null;
    });
  }, [startTransition]);

  const rMax = isCountyLevel ? 18 : 10;
  const xAxisLabel = getMetricLabel(scatterXAxis, "scatter");
  const yAxisLabel = getMetricLabel(scatterYAxis, "scatter");
  const xTickFormatter = useCallback((value: unknown) => formatMetricValue(Number(value), scatterXAxis), [scatterXAxis]);
  const yTickFormatter = useCallback((value: unknown) => formatMetricValue(Number(value), scatterYAxis), [scatterYAxis]);

  const definition = useMemo(() => {
    return defineChart({
      marks: [
        dot(data.pointsOnChart, {
          key: "id",
          x: "x",
          y: "y",
          r: "z",
          rScale: { scale: () => scaleSqrt().range([1, rMax]) },
          fill: "#000000",
          fillOpacity: isCountyLevel ? 0.6 : 0.15,
        }),
        lineY(data.regressionLineData, {
          id: "fit",
          x: "x",
          y: "y",
          stroke: "#8884d8",
          strokeWidth: 2,
        }),
      ],
      scales: {
        x: {
          scale: domainX ? scaleLinear().domain(domainX) : scaleLinear,
          grid: true,
          axis: { label: xAxisLabel, ticks: { format: xTickFormatter } },
        },
        y: {
          scale: scaleLinear().domain(domainY),
          grid: true,
          axis: { label: yAxisLabel, ticks: { format: yTickFormatter } },
        },
      },
      maxFocusDistance: HOVER_HIT_DISTANCE,
      animate: false,
      tooltip: {
        use: tooltip,
        items: [
          {
            id: "county",
            label: "County",
            text: (point) => (point.datum as Partial<ScatterPoint>).county,
          },
          {
            id: "precinct",
            label: "Precinct",
            text: (point) => (point.datum as Partial<ScatterPoint>).precinct,
          },
          "x",
          "y",
        ],
      },
    });
  }, [data, domainX, domainY, isCountyLevel, rMax, xAxisLabel, yAxisLabel, xTickFormatter, yTickFormatter]);

  const dragBoxStyle = useMemo(() => {
    if (!dragBox) return null;
    if (Math.abs(dragBox.x2 - dragBox.x1) < MIN_DRAG_PX && Math.abs(dragBox.y2 - dragBox.y1) < MIN_DRAG_PX) return null;
    const left = Math.min(dragBox.x1, dragBox.x2);
    const top = Math.min(dragBox.y1, dragBox.y2);
    return {
      left,
      top,
      width: Math.abs(dragBox.x2 - dragBox.x1),
      height: Math.abs(dragBox.y2 - dragBox.y1),
    };
  }, [dragBox]);

  return (
    <div className="h-full w-full" data-testid="scatterPlot">
      <div
        ref={containerRef}
        className="relative h-full w-full overflow-hidden"
        onMouseDown={handlePointerDown}
        onMouseMove={handlePointerMove}
        onMouseUp={handlePointerUp}
        onMouseLeave={handlePointerUp}
        onDoubleClick={resetZoom}
      >
        <Chart
          definition={definition}
          height={chartHeight}
          initialWidth={760}
          ariaLabel="Election results scatter plot"
          onRender={handleRender}
          onFocusChange={handleFocusChange as never}
          onSelect={handleSelect as never}
        />
        {dragBoxStyle && <div className="pointer-events-none absolute border border-red-500 bg-red-500/10" style={dragBoxStyle} />}
        {data.regression && (
          <div
            data-testid="regressionStats"
            className="pointer-events-none absolute top-2.5 left-14 z-10 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-slate-200/90 bg-white/90 px-3 py-1.5 text-xs text-slate-700 shadow-xs backdrop-blur-sm"
          >
            <span className="font-semibold text-indigo-700">Vote-Weighted Fit</span>
            <span>
              R² = <strong className="font-semibold text-slate-900">{data.regression.rSquared.toFixed(2)}</strong>
            </span>
            <span>
              r = <strong className="font-semibold text-slate-900">{formatSignedDecimal(data.regression.r, 2)}</strong>
            </span>
            <span>
              Slope = <strong className="font-semibold text-slate-900">{formatRegressionSlope(data.regression.slope, scatterXAxis, scatterYAxis)}</strong>
            </span>
            <span className="text-slate-500">
              n = {numberFormat.format(data.regression.n)} {isCountyLevel ? "counties" : "precincts"}
            </span>
          </div>
        )}
        {isZoomed && (
          <button type="button" className="scatterResetZoomButton" onClick={resetZoom}>
            Reset zoom
          </button>
        )}
      </div>
    </div>
  );
}
