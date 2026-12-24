// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import WelcomeText, { ANALYSIS_PRESETS } from "./WelcomeText";
import { SummaryPreferenceContextProvider } from "@/views/VotesSummary/PreferenceContext";

const mockNavigate = vi.fn();

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mockNavigate,
}));

describe("WelcomeText", () => {
  beforeEach(() => {
    mockNavigate.mockReset();
    localStorage.clear();
  });

  it("renders all curated presets and applies them via router navigation", () => {
    render(
      <SummaryPreferenceContextProvider>
        <WelcomeText updateShowWelcome={vi.fn()} countyFilter="FULTON" />
      </SummaryPreferenceContextProvider>,
    );

    for (const preset of ANALYSIS_PRESETS) {
      expect(screen.getByText(preset.label)).toBeDefined();
    }

    fireEvent.click(screen.getByText("College % vs. Vote Share"));
    expect(mockNavigate).toHaveBeenCalledTimes(1);
    const navArg = mockNavigate.mock.calls[0][0];
    expect(navArg.to).toBe("/counties/FULTON/scatter");
    expect(navArg.search({})).toMatchObject({
      scatterXAxis: "collegePer",
      scatterYAxis: "voteShare",
    });
  });

  it("dismisses welcome card and persists flag in localStorage", () => {
    const updateShowWelcome = vi.fn();
    render(
      <SummaryPreferenceContextProvider>
        <WelcomeText updateShowWelcome={updateShowWelcome} />
      </SummaryPreferenceContextProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Dismiss welcome message" }));
    expect(localStorage.getItem("welcomeShown")).toBe("true");
    expect(updateShowWelcome).toHaveBeenCalledWith(false);
  });
});
