import { createFileRoute } from "@tanstack/react-router";
import React from "react";

const PrecinctsResultToShapeMatch = React.lazy(() => import("@/views/PrecinctMatch"));

export const Route = createFileRoute("/precincts/match")({
  ssr: false,
  head: () => ({
    meta: [{ title: "Precinct Shape Matching Tool | Georgia Votes Visual" }, { name: "robots", content: "noindex, nofollow" }],
  }),
  component: () => (
    <React.Suspense fallback={<div>Loading...</div>}>
      <PrecinctsResultToShapeMatch />
    </React.Suspense>
  ),
});
