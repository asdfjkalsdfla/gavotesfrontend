import type { DisplayType } from "@/lib/routes";

export const SITE_ORIGIN = "https://georgiavotesvisual.com";
export const SITE_NAME = "Georgia Votes Visual";
const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/static/gavotes2.png`;

const COUNTY_DISPLAY_OVERRIDES: Record<string, string> = {
  DEKALB: "DeKalb",
  MCDUFFIE: "McDuffie",
  MCINTOSH: "McIntosh",
};

export function formatCountyName(county: string): string {
  const normalized = county.trim().toUpperCase();
  if (COUNTY_DISPLAY_OVERRIDES[normalized]) {
    return COUNTY_DISPLAY_OVERRIDES[normalized];
  }
  return normalized
    .split(/\s+/)
    .map((word) => (word.length > 0 ? word[0] + word.slice(1).toLowerCase() : ""))
    .join(" ");
}

function buildCanonicalUrl(pathname: string): string {
  const normalizedPath = pathname === "/" ? "/" : pathname.replace(/\/+$/, "");
  return `${SITE_ORIGIN}${normalizedPath}`;
}

export function buildDashboardHead({ displayType, county, canonicalPath }: { displayType: DisplayType; county?: string | null; canonicalPath: string }) {
  const countyDisplay = county ? formatCountyName(county) : null;
  const canonicalUrl = buildCanonicalUrl(canonicalPath);

  let title: string;
  let description: string;

  if (countyDisplay) {
    if (displayType === "table") {
      title = `${countyDisplay} County, GA Precinct Election Results Table | ${SITE_NAME}`;
      description = `Sortable table of precinct-level election results, vote margins, turnout, early voting, and Census demographics for ${countyDisplay} County, Georgia.`;
    } else if (displayType === "scatter") {
      title = `${countyDisplay} County, GA Election Scatter Plot & Demographics | ${SITE_NAME}`;
      description = `Interactive scatter plot comparing precinct election results, vote swings, turnout, and Census demographics across ${countyDisplay} County, Georgia.`;
    } else {
      title = `${countyDisplay} County, GA Election Results Map | ${SITE_NAME}`;
      description = `Interactive precinct map of election results, vote swings, early voting pace, and voter demographics in ${countyDisplay} County, Georgia.`;
    }
  } else if (displayType === "table") {
    title = `Georgia County & Precinct Election Results Table | ${SITE_NAME}`;
    description =
      "Sortable data table comparing Georgia election results, vote shifts, absentee turnout, and Census demographics across all 159 counties and precincts.";
  } else if (displayType === "scatter") {
    title = `Georgia Election Results Scatter Plot & Regression | ${SITE_NAME}`;
    description =
      "Interactive scatter plot with vote-weighted linear regression comparing Georgia election margins, shifts, turnout, and demographics by county and precinct.";
  } else {
    title = `${SITE_NAME} — Interactive Georgia Election Maps & Data`;
    description =
      "Interactive maps, scatter plots, and tables visualizing Georgia election results, absentee ballot turnout, and voter demographics by county and precinct.";
  }

  return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:site_name", content: SITE_NAME },
      { property: "og:type", content: "website" },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:url", content: canonicalUrl },
      { property: "og:image", content: DEFAULT_OG_IMAGE },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
      { name: "twitter:image", content: DEFAULT_OG_IMAGE },
    ],
    links: [{ rel: "canonical", href: canonicalUrl }],
  };
}
