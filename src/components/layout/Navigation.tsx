import { useEffect, useState } from "react";
import { useSearch, useParams, Link } from "@tanstack/react-router";
import { List, Map as MapIcon, MapPin, Menu, ScatterChart, Search, SlidersHorizontal, Table2, X } from "lucide-react";
import { buildViewPath, decodeCountyParam, type DisplayType } from "@/lib/routes";
import { cn } from "@/lib/utils";

interface NavigationProps {
  displayType: DisplayType | "counties";
  showOptions?: boolean;
  updateShowOptions?: (show: boolean) => void;
  onClearCountyFilter?: () => void;
  onOpenSearch?: () => void;
}

const NAV_ITEMS: ReadonlyArray<{
  id: DisplayType;
  label: string;
  icon: typeof MapIcon;
}> = [
  { id: "map", label: "Map", icon: MapIcon },
  { id: "scatter", label: "Scatter Plot", icon: ScatterChart },
  { id: "table", label: "Table", icon: Table2 },
];

export default function Navigation({ displayType, showOptions, updateShowOptions, onClearCountyFilter, onOpenSearch }: NavigationProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const search = useSearch({ strict: false });
  const params = useParams({ strict: false });
  const countyFilter = decodeCountyParam(params.county);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileMenuOpen]);

  return (
    <header className="sticky top-0 z-40 col-start-1 w-full border-b border-slate-200/80 bg-white/90 text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.04)] backdrop-blur-md backdrop-saturate-150 supports-[backdrop-filter]:bg-white/80">
      <nav className="relative mx-auto flex h-14 items-center justify-between gap-3 px-4 sm:px-5 md:grid md:grid-cols-[1fr_auto_1fr]" aria-label="Global">
        {/* Left: Brand lockup + optional county scope badge */}
        <div className="flex min-w-0 items-center gap-2.5">
          <Link
            to="/"
            search={true}
            onClick={() => setMobileMenuOpen(false)}
            className="group inline-flex shrink-0 items-center gap-2.5 rounded-lg py-1 pr-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-orange-50 to-amber-100/80 shadow-2xs ring-1 ring-orange-200/70 transition-transform duration-150 group-hover:scale-105">
              <img src="/peach.webp" height={18} width={18} alt="Georgia peach logo" className="size-[18px] object-contain" />
            </span>
            <span className="flex items-center gap-1.5 text-[15px] font-semibold tracking-tight text-slate-900">
              <span>Georgia Votes</span>
              <span className="rounded-md bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">Visual</span>
            </span>
          </Link>

          {countyFilter && (
            <div className="hidden min-w-0 items-center gap-2 lg:flex">
              <span aria-hidden="true" className="h-4 w-px bg-slate-200" />
              <div className="inline-flex min-w-0 items-center gap-1 rounded-full border border-slate-200/90 bg-slate-50/90 py-1 pl-2.5 pr-1.5 text-xs font-medium text-slate-700">
                <MapPin className="size-3 shrink-0 text-slate-400" />
                <span className="max-w-[140px] truncate">{countyFilter}</span>
                {onClearCountyFilter && (
                  <button
                    type="button"
                    onClick={onClearCountyFilter}
                    aria-label={`Clear ${countyFilter} county filter`}
                    title="Return to statewide view"
                    className="ml-0.5 inline-flex size-4 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-200/80 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20"
                  >
                    <X className="size-3" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Center: Desktop segmented view switcher */}
        <div className="hidden justify-center md:flex">
          <div className="inline-flex items-center gap-0.5 rounded-xl bg-slate-100/90 p-1 ring-1 ring-inset ring-slate-200/80">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const isActive = displayType === id;
              return (
                <Link
                  key={id}
                  to={buildViewPath(id, countyFilter)}
                  search={search}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "group inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] leading-none whitespace-nowrap transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20",
                    isActive
                      ? "bg-white font-semibold text-slate-950 shadow-xs ring-1 ring-slate-200/80"
                      : "font-medium text-slate-600 hover:bg-white/60 hover:text-slate-900",
                  )}
                >
                  <Icon className={cn("size-3.5 shrink-0 transition-colors", isActive ? "text-slate-900" : "text-slate-400 group-hover:text-slate-600")} />
                  <span>{label}</span>
                </Link>
              );
            })}
          </div>
        </div>

        {/* Right: Counties directory + Search trigger + Settings toggle + Mobile menu trigger */}
        <div className="flex items-center justify-end gap-1.5">
          <Link
            to="/counties"
            search={search}
            aria-current={displayType === "counties" ? "page" : undefined}
            className={cn(
              "hidden items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[13px] font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20 sm:px-3 md:inline-flex",
              displayType === "counties"
                ? "border-slate-900 bg-slate-900 text-white shadow-xs hover:bg-slate-800"
                : "border-slate-200/90 bg-white text-slate-600 shadow-2xs hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900",
            )}
          >
            <List className={cn("size-3.5 shrink-0", displayType === "counties" ? "text-white" : "text-slate-400")} />
            <span>Counties</span>
          </Link>
          {onOpenSearch && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenSearch();
              }}
              aria-label="Search counties and precincts"
              title="Search counties and precincts (⌘K)"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200/90 bg-white px-2.5 py-1.5 text-[13px] font-medium text-slate-600 shadow-2xs transition-all duration-150 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20 sm:px-3"
            >
              <Search className="size-3.5 shrink-0 text-slate-400" />
              <span className="hidden sm:inline">Search</span>
              <kbd className="ml-1 hidden rounded border border-slate-200 bg-slate-50 px-1 py-0.5 font-sans text-[10px] font-medium text-slate-400 lg:inline-block">
                ⌘K
              </kbd>
            </button>
          )}
          {updateShowOptions && (
            <button
              type="button"
              aria-pressed={Boolean(showOptions)}
              onClick={() => {
                updateShowOptions(!showOptions);
                setMobileMenuOpen(false);
              }}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[13px] font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20 sm:px-3",
                showOptions
                  ? "border-slate-900 bg-slate-900 text-white shadow-xs hover:bg-slate-800"
                  : "border-slate-200/90 bg-white text-slate-700 shadow-2xs hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900",
              )}
            >
              <SlidersHorizontal className="size-3.5 shrink-0" />
              <span className="sr-only sm:not-sr-only">Settings</span>
            </button>
          )}

          <button
            type="button"
            className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border border-slate-200/90 bg-white text-slate-700 shadow-2xs transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20 md:hidden"
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Toggle navigation menu"}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-menu"
            onClick={() => setMobileMenuOpen((open) => !open)}
          >
            {mobileMenuOpen ? <X className="size-4" /> : <Menu className="size-4" />}
          </button>
        </div>
      </nav>

      {/* Mobile navigation drawer */}
      {mobileMenuOpen && (
        <>
          <div
            aria-hidden="true"
            className="fixed inset-0 top-14 z-30 bg-slate-950/20 backdrop-blur-[1px] md:hidden"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div
            id="mobile-nav-menu"
            role="dialog"
            aria-label="Navigation menu"
            className="absolute inset-x-0 top-full z-40 border-b border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur-md md:hidden"
          >
            {countyFilter && (
              <div className="mb-2 flex items-center justify-between rounded-lg border border-slate-200/80 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700">
                <span className="inline-flex items-center gap-1.5 truncate">
                  <MapPin className="size-3.5 shrink-0 text-slate-400" />
                  <span className="truncate">{countyFilter}</span>
                </span>
                {onClearCountyFilter && (
                  <button
                    type="button"
                    onClick={() => {
                      onClearCountyFilter();
                      setMobileMenuOpen(false);
                    }}
                    className="ml-2 shrink-0 cursor-pointer rounded px-1.5 py-0.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-200/70 hover:text-slate-900"
                  >
                    Statewide
                  </button>
                )}
              </div>
            )}
            <ul className="m-0 flex list-none flex-col gap-1 p-0">
              {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
                const isActive = displayType === id;
                return (
                  <li key={id}>
                    <Link
                      to={buildViewPath(id, countyFilter)}
                      search={search}
                      aria-current={isActive ? "page" : undefined}
                      onClick={() => setMobileMenuOpen(false)}
                      className={cn(
                        "flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20",
                        isActive ? "bg-slate-900 font-semibold text-white shadow-2xs" : "font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-950",
                      )}
                    >
                      <Icon className={cn("size-4 shrink-0", isActive ? "text-white" : "text-slate-400")} />
                      <span>{label}</span>
                    </Link>
                  </li>
                );
              })}
              <li className="mt-1 border-t border-slate-100 pt-1">
                <Link
                  to="/counties"
                  search={search}
                  aria-current={displayType === "counties" ? "page" : undefined}
                  onClick={() => setMobileMenuOpen(false)}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20",
                    displayType === "counties"
                      ? "bg-slate-900 font-semibold text-white shadow-2xs"
                      : "font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-950",
                  )}
                >
                  <List className={cn("size-4 shrink-0", displayType === "counties" ? "text-white" : "text-slate-400")} />
                  <span>Browse All Counties</span>
                </Link>
              </li>
            </ul>
          </div>
        </>
      )}
    </header>
  );
}
