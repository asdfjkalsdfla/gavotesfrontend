// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import Navigation from "./Navigation";

let mockParams: Record<string, string | undefined> = {};
let mockSearch: Record<string, string | undefined> = {};

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to, search, onClick, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { to?: string; search?: unknown; children?: ReactNode }) => {
    const qs =
      search && typeof search === "object" && Object.keys(search).length > 0 ? `?${new URLSearchParams(search as Record<string, string>).toString()}` : "";
    return (
      <a
        href={`${to ?? ""}${qs}`}
        onClick={(e) => {
          e.preventDefault();
          onClick?.(e);
        }}
        {...props}
      >
        {children}
      </a>
    );
  },
  useSearch: () => mockSearch,
  useParams: () => mockParams,
}));

describe("Navigation", () => {
  beforeEach(() => {
    mockParams = {};
    mockSearch = {};
  });

  it("renders the brand lockup and highlights the active view", () => {
    render(<Navigation displayType="scatter" showOptions={false} updateShowOptions={vi.fn()} />);

    expect(screen.getByText("Georgia Votes")).toBeDefined();
    expect(screen.getByText("Visual")).toBeDefined();

    const mapLink = screen.getByRole("link", { name: "Map" });
    const scatterLink = screen.getByRole("link", { name: "Scatter Plot" });
    const tableLink = screen.getByRole("link", { name: "Table" });

    expect(mapLink.getAttribute("aria-current")).toBeNull();
    expect(scatterLink.getAttribute("aria-current")).toBe("page");
    expect(tableLink.getAttribute("aria-current")).toBeNull();
  });

  it("toggles Settings and reflects active state via aria-pressed", () => {
    const updateShowOptions = vi.fn();
    const { rerender } = render(<Navigation displayType="map" showOptions={false} updateShowOptions={updateShowOptions} />);

    const settingsBtn = screen.getByRole("button", { name: "Settings" });
    expect(settingsBtn.getAttribute("aria-pressed")).toBe("false");

    fireEvent.click(settingsBtn);
    expect(updateShowOptions).toHaveBeenCalledWith(true);

    rerender(<Navigation displayType="map" showOptions={true} updateShowOptions={updateShowOptions} />);
    expect(screen.getByRole("button", { name: "Settings" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("shows the active county filter pill and invokes clear handler", () => {
    mockParams = { county: "FULTON" };
    const onClearCountyFilter = vi.fn();

    render(<Navigation displayType="map" showOptions={false} updateShowOptions={vi.fn()} onClearCountyFilter={onClearCountyFilter} />);

    expect(screen.getByText("FULTON")).toBeDefined();
    const clearBtn = screen.getByRole("button", { name: "Clear FULTON county filter" });
    fireEvent.click(clearBtn);
    expect(onClearCountyFilter).toHaveBeenCalledTimes(1);
  });

  it("opens mobile menu and closes it on Escape or navigation click", () => {
    render(<Navigation displayType="table" showOptions={false} updateShowOptions={vi.fn()} />);

    const toggleBtn = screen.getByRole("button", { name: "Toggle navigation menu" });
    expect(toggleBtn.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("dialog", { name: "Navigation menu" })).toBeNull();

    fireEvent.click(toggleBtn);
    expect(screen.getByRole("dialog", { name: "Navigation menu" })).toBeDefined();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Navigation menu" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Toggle navigation menu" }));
    const dialog = screen.getByRole("dialog", { name: "Navigation menu" });
    const mobileMapLink = dialog.querySelector('a[href="/maps"]');
    expect(mobileMapLink).not.toBeNull();
    fireEvent.click(mobileMapLink!);
    expect(screen.queryByRole("dialog", { name: "Navigation menu" })).toBeNull();
  });

  it("renders search button when onOpenSearch is provided and triggers it on click", () => {
    const onOpenSearch = vi.fn();
    render(<Navigation displayType="map" showOptions={false} updateShowOptions={vi.fn()} onOpenSearch={onOpenSearch} />);

    const searchBtn = screen.getByRole("button", { name: "Search counties and precincts" });
    fireEvent.click(searchBtn);
    expect(onOpenSearch).toHaveBeenCalledTimes(1);
  });

  it("carries URL search params onto the Counties directory link", () => {
    mockSearch = { colorApproach: "voteSwing", resultsElectionRaceCurrentID: "2024_general||President" };
    render(<Navigation displayType="map" showOptions={false} updateShowOptions={vi.fn()} onOpenSearch={vi.fn()} />);

    const countiesLink = screen.getByRole("link", { name: "Counties" });
    expect(countiesLink.getAttribute("href")).toBe("/counties?colorApproach=voteSwing&resultsElectionRaceCurrentID=2024_general%7C%7CPresident");
  });
});
