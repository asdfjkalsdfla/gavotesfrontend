import { createRootRouteWithContext, Outlet } from "@tanstack/react-router";
import type { QueryClient } from "@tanstack/react-query";
import * as z from "zod/mini";
import AppLayout from "../components/AppLayout.jsx";

export interface RouterContext {
  queryClient: QueryClient;
}

// Define search schema for URL parameters that apply globally
const searchSchema = z.optional(
  z.object({
    level: z.optional(z.string()),
    hideWelcome: z.optional(z.string()),
    hideOptions: z.optional(z.string()),
    elevationApproach: z.optional(z.string()),
    colorApproach: z.optional(z.string()),
    resultsElectionRaceCurrentID: z.optional(z.string()),
    resultsElectionRacePerviousID: z.optional(z.string()),
  }),
);

export const Route = createRootRouteWithContext<RouterContext>()({
  validateSearch: searchSchema,
  component: () => (
    <AppLayout>
      <Outlet />
    </AppLayout>
  ),
});
