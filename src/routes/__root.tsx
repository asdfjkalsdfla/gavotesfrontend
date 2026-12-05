import { createRootRouteWithContext, Outlet } from "@tanstack/react-router";
import type { QueryClient } from "@tanstack/react-query";
import { dashboardSearchSchema } from "@/config/searchParams";
import { RouteErrorFallback } from "@/components/RouteErrorFallback";

export interface RouterContext {
  queryClient: QueryClient;
}

export const Route = createRootRouteWithContext<RouterContext>()({
  validateSearch: dashboardSearchSchema,
  errorComponent: RouteErrorFallback,
  component: () => <Outlet />,
});
