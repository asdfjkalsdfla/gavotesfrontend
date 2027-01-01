export type DisplayType = "map" | "scatter" | "table";

const DISPLAY_TYPE_TO_SEGMENT: Record<DisplayType, string> = {
  map: "maps",
  scatter: "scatter",
  table: "table",
};

export function getDisplayTypeFromPathname(pathname: string): DisplayType {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (normalized.endsWith("/scatter")) return "scatter";
  if (normalized.endsWith("/table")) return "table";
  return "map";
}

export function buildViewPath(displayType: DisplayType, county?: string | null): string {
  const segment = DISPLAY_TYPE_TO_SEGMENT[displayType];
  if (county) {
    return `/counties/${encodeURIComponent(county)}/${segment}`;
  }
  return `/${segment}`;
}

export function decodeCountyParam(county?: string | null): string | null {
  return county ? decodeURIComponent(county) : null;
}

export function parseCountyFromPathname(pathname: string): string | null {
  const match = pathname.match(/^\/counties\/([^/]+)\/(maps|scatter|table)\/?$/);
  return match ? decodeCountyParam(match[1]) : null;
}
