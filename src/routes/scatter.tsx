import { lazy, Suspense } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useVoterSelectionContext } from "../context/VoterSelectionContext";

const VotesScatterPlot = lazy(() => import("../views/VotesScatter/index.jsx"));

function ScatterPageWrapper() {
  const { isCountyLevel, updateActiveHover, updateActiveSelection } = useVoterSelectionContext();
  return (
    <Suspense fallback={<div className="p-4">Loading chart...</div>}>
      <VotesScatterPlot isCountyLevel={isCountyLevel} updateActiveHover={updateActiveHover} updateActiveSelection={updateActiveSelection} />
    </Suspense>
  );
}

export const Route = createFileRoute("/scatter")({
  component: ScatterPageWrapper,
});
