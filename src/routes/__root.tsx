import React, { type ReactNode } from "react";
import { ClientOnly, createRootRouteWithContext, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import type { QueryClient } from "@tanstack/react-query";
import { dashboardSearchSchema } from "@/config/searchParams";
import { ElectionSelectionContextProvider } from "@/context/ElectionSelectionContext";
import { RouteErrorFallback } from "@/components/RouteErrorFallback";
import { MapsPreferenceContextProvider } from "@/views/VotesMap/PreferenceContext";
import { ScatterPlotPreferenceContextProvider } from "@/views/VotesScatter/PreferenceContext";
import { SummaryPreferenceContextProvider } from "@/views/VotesSummary/PreferenceContext";
import indexCss from "@/index.css?url";
import appCss from "@/App.css?url";

export interface RouterContext {
  queryClient: QueryClient;
}

const TanStackRouterDevtools =
  import.meta.env.MODE === "production"
    ? () => null
    : React.lazy(() =>
        import("@tanstack/router-devtools").then((res) => ({
          default: res.TanStackRouterDevtools,
        })),
      );

export const Route = createRootRouteWithContext<RouterContext>()({
  validateSearch: dashboardSearchSchema,
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, shrink-to-fit=no" },
      { name: "google-site-verification", content: "GX4tNNleWsGj2LURTGhwMl-3-e2FLO0Za7tYCpT_CPQ" },
      { name: "theme-color", content: "#ffffff" },
      { title: "Georgia Votes Visual" },
      {
        name: "description",
        content:
          "Interactive maps, scatter plots, and tables visualizing Georgia election results, absentee ballot turnout, and voter demographics by county and precinct.",
      },
    ],
    links: [
      { rel: "icon", href: "/peach.webp" },
      { rel: "manifest", href: "/manifest.json" },
      { rel: "preconnect", href: "https://basemaps.cartocdn.com", crossOrigin: "anonymous" },
      { rel: "preconnect", href: "https://tiles.basemaps.cartocdn.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: indexCss },
      { rel: "stylesheet", href: appCss },
    ],
  }),
  errorComponent: RouteErrorFallback,
  shellComponent: RootDocument,
  component: RootComponent,
});

function RootDocument({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <noscript>You need to enable JavaScript to run this app.</noscript>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  return (
    <ElectionSelectionContextProvider>
      <MapsPreferenceContextProvider>
        <ScatterPlotPreferenceContextProvider>
          <SummaryPreferenceContextProvider>
            <Outlet />
            {import.meta.env.DEV ? (
              <ClientOnly>
                <React.Suspense>
                  <TanStackRouterDevtools />
                </React.Suspense>
              </ClientOnly>
            ) : null}
          </SummaryPreferenceContextProvider>
        </ScatterPlotPreferenceContextProvider>
      </MapsPreferenceContextProvider>
    </ElectionSelectionContextProvider>
  );
}
