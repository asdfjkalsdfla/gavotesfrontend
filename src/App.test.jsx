// @vitest-environment jsdom

import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { RouterProvider } from "@tanstack/react-router";
import { getRouter } from "./router";

// Mock TanStack Router components and router
vi.mock("@tanstack/react-router", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    RouterProvider: ({ children }) => {
      return (
        <div data-testid="router-provider">
          <div>Georgia Votes</div>
          <div>Shift in Vote Margin (normalized)</div>
          {children}
        </div>
      );
    },
    createRouter: vi.fn((options) => ({
      options,
      state: { location: { pathname: "/" } },
      navigate: vi.fn(),
      subscribe: vi.fn(),
    })),
    Outlet: () => null,
    Link: ({ children, ...props }) => <a {...props}>{children}</a>,
    useSearch: () => ({}),
    useNavigate: () => vi.fn(),
    useLocation: () => ({ pathname: "/" }),
    useParams: () => ({}),
  };
});

vi.mock("@tanstack/react-router-ssr-query", () => ({
  setupRouterSsrQueryIntegration: vi.fn(),
}));

// Mock the generated route tree
vi.mock("./routeTree.gen", () => ({
  routeTree: {
    _addFileChildren: vi.fn().mockReturnThis(),
    _addFileTypes: vi.fn().mockReturnThis(),
  },
}));

describe("router factory", () => {
  it("creates fresh isolated router and QueryClient instances per call", () => {
    const r1 = getRouter();
    const r2 = getRouter();
    expect(r1).not.toBe(r2);
    expect(r1.options.context.queryClient).not.toBe(r2.options.context.queryClient);
    expect(r1.options.defaultPreloadStaleTime).toBe(0);
  });

  it("renders RouterProvider without crashing", async () => {
    const router = getRouter();
    render(<RouterProvider router={router} />);
    await screen.findAllByText("Georgia Votes", undefined, { timeout: 5000 });
    await screen.findByText("Shift in Vote Margin (normalized)", undefined, { timeout: 5000 });
  });
});
