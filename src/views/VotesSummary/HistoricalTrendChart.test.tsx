// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import HistoricalTrendChart from "./HistoricalTrendChart";

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

describe("HistoricalTrendChart", () => {
  beforeEach(() => {
    vi.spyOn(global, "fetch").mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("2016_general-county.json")) {
        return new Response(
          JSON.stringify([{ county: "FULTON", races: [{ race: "President of the United States", democratic: 290000, republican: 110000 }] }]),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.includes("2024_general-county.json")) {
        return new Response(JSON.stringify([{ county: "FULTON", races: [{ race: "President", democratic: 360000, republican: 140000 }] }]), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response("Not Found", { status: 404 });
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders multi-election margin trend and toggles to turnout mode", async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={queryClient}>
        <HistoricalTrendChart level="county" locationId="FULTON" />
      </QueryClientProvider>,
    );

    const chart = await waitFor(() => screen.getByTestId("historicalTrendChart"));
    expect(chart.textContent).toContain("2016→2024 shift:");

    const marginBtn = screen.getByRole("button", { name: "Margin" });
    const turnoutBtn = screen.getByRole("button", { name: "Turnout" });
    expect(marginBtn.getAttribute("aria-pressed")).toBe("true");
    expect(turnoutBtn.getAttribute("aria-pressed")).toBe("false");

    fireEvent.click(turnoutBtn);
    expect(turnoutBtn.getAttribute("aria-pressed")).toBe("true");
    expect(chart.textContent).toContain("+100,000 votes");
  });
});
