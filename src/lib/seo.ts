import type CombinedElectionRow from "@/lib/electionResults/CombinedElectionRow";
import type { ElectionRace } from "@/lib/electionResults/types";
import { numberFormat, numberFormatPercent } from "@/lib/format";
import { buildViewPath, type DisplayType } from "@/lib/routes";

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

function formatShift(shiftDemocratic: number): string {
  const prefix = shiftDemocratic >= 0 ? "D+" : "R+";
  return `${prefix}${numberFormatPercent.format(Math.abs(shiftDemocratic))}`;
}

export function buildNarrativeSummary({
  row,
  currentRace,
  previousRace,
  county,
}: {
  row: CombinedElectionRow | undefined;
  currentRace: ElectionRace | undefined;
  previousRace: ElectionRace | undefined;
  county?: string | null;
}): string | null {
  const cur = row?.electionResultsCurrent;
  if (
    !cur ||
    !currentRace ||
    cur.totalVotes <= 0 ||
    cur.democratic === undefined ||
    cur.republican === undefined ||
    cur.perDemocratic === undefined ||
    cur.perRepublican === undefined
  ) {
    return null;
  }

  const place = county ? `${formatCountyName(county)} County, Georgia` : "Georgia";
  const demWon = cur.democratic >= cur.republican;
  const winnerName = demWon ? `${currentRace.democratic} (D)` : `${currentRace.republican} (R)`;
  const runnerUpName = demWon ? `${currentRace.republican} (R)` : `${currentRace.democratic} (D)`;
  const winnerPct = numberFormatPercent.format(demWon ? cur.perDemocratic : cur.perRepublican);
  const runnerUpPct = numberFormatPercent.format(demWon ? cur.perRepublican : cur.perDemocratic);
  const winnerVotes = numberFormat.format(demWon ? cur.democratic : cur.republican);
  const runnerUpVotes = numberFormat.format(demWon ? cur.republican : cur.democratic);
  const currentRaceLabel = currentRace.election?.label ? `${currentRace.election.label} ${currentRace.name}` : currentRace.name;

  let sentence1 = `In ${place}, ${winnerName} led ${runnerUpName} in the ${currentRaceLabel} race with ${winnerPct} (${winnerVotes} votes) to ${runnerUpPct} (${runnerUpVotes} votes)`;

  const prev = row?.electionResultsBase;
  const cmp = row?.electionResultsComparison;
  if (
    prev &&
    previousRace &&
    cmp?.perShiftDemocratic !== undefined &&
    prev.democratic !== undefined &&
    prev.republican !== undefined &&
    prev.perDemocratic !== undefined &&
    prev.perRepublican !== undefined
  ) {
    const prevLead =
      prev.democratic >= prev.republican
        ? `${previousRace.democratic} ${numberFormatPercent.format(prev.perDemocratic)} vs. ${previousRace.republican} ${numberFormatPercent.format(prev.perRepublican)}`
        : `${previousRace.republican} ${numberFormatPercent.format(prev.perRepublican)} vs. ${previousRace.democratic} ${numberFormatPercent.format(prev.perDemocratic)}`;
    const prevRaceLabel = previousRace.election?.label ? `${previousRace.election.label} ${previousRace.name}` : previousRace.name;
    sentence1 += `, a ${formatShift(cmp.perShiftDemocratic)} shift from the ${prevRaceLabel} race (${prevLead}).`;
  } else {
    sentence1 += ".";
  }

  const vap = row?.demographics?.vap;
  const estTurnout = cur.estVapTurnout;
  if (estTurnout !== undefined && vap && vap > 0) {
    return `${sentence1} Estimated turnout was ${numberFormatPercent.format(estTurnout)} across ${numberFormat.format(vap)} voting-age residents.`;
  }

  return sentence1;
}

export function buildDataMetaDescription({
  row,
  currentRace,
  previousRace,
  county,
  displayType,
}: {
  row: CombinedElectionRow | undefined;
  currentRace: ElectionRace | undefined;
  previousRace: ElectionRace | undefined;
  county?: string | null;
  displayType: DisplayType;
}): string | undefined {
  const cur = row?.electionResultsCurrent;
  if (
    !cur ||
    !currentRace ||
    cur.totalVotes <= 0 ||
    cur.democratic === undefined ||
    cur.republican === undefined ||
    cur.perDemocratic === undefined ||
    cur.perRepublican === undefined
  ) {
    return undefined;
  }

  const place = county ? `${formatCountyName(county)} County, GA` : "Georgia";
  const demWon = cur.democratic >= cur.republican;
  const winner = demWon ? `${currentRace.democratic} (D)` : `${currentRace.republican} (R)`;
  const winnerPct = numberFormatPercent.format(demWon ? cur.perDemocratic : cur.perRepublican);
  const runnerPct = numberFormatPercent.format(demWon ? cur.perRepublican : cur.perDemocratic);
  const shift = row?.electionResultsComparison?.perShiftDemocratic;
  const shiftPart = shift !== undefined && previousRace?.election?.label ? ` (${formatShift(shift)} vs. ${previousRace.election.label})` : "";
  const turnoutPart = cur.estVapTurnout !== undefined ? ` ${numberFormatPercent.format(cur.estVapTurnout)} Est. VAP turnout.` : "";
  const viewSuffix =
    displayType === "table"
      ? county
        ? " Precinct results table & demographics."
        : " County election results table & demographics."
      : displayType === "scatter"
        ? " Scatter plot & demographic correlation."
        : county
          ? " Interactive precinct map & demographics."
          : " Interactive election map & demographics.";
  const currentRaceLabel = currentRace.election?.label ? `${currentRace.election.label} ${currentRace.name}` : currentRace.name;

  return `${place}: ${winner} led ${currentRaceLabel} ${winnerPct}–${runnerPct}${shiftPart}.${turnoutPart}${viewSuffix}`;
}

function buildDatasetJsonLd(canonicalUrl: string) {
  return {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: "Georgia Election Results, Early Voting & Voter Demographics (2016–2026)",
    description:
      "County- and precinct-level Georgia election results (2016–2026), absentee and early voting turnout, and US Census ACS 5-year voter demographics.",
    url: canonicalUrl,
    license: "https://opensource.org/licenses/MIT",
    spatialCoverage: {
      "@type": "Place",
      name: "Georgia, United States",
    },
    temporalCoverage: "2016/2026",
    variableMeasured: ["Election Results", "Vote Margin", "Vote Swing", "Voter Turnout", "Absentee Ballots", "Demographics"],
    creator: {
      "@type": "Organization",
      name: SITE_NAME,
      url: SITE_ORIGIN,
    },
    isBasedOn: ["https://elections.sos.ga.gov/Elections/voterabsenteefile.do", "https://electionlab.mit.edu/", "https://www.census.gov/programs-surveys/acs"],
  };
}

function buildWebSiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: SITE_ORIGIN,
    description:
      "Interactive maps, scatter plots, and tables visualizing Georgia election results, absentee ballot turnout, and voter demographics by county and precinct.",
  };
}

export function buildBreadcrumbJsonLd(items: Array<{ name: string; url: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

export function buildDashboardHead({
  displayType,
  county,
  canonicalPath,
  metaDescription,
}: {
  displayType: DisplayType;
  county?: string | null;
  canonicalPath: string;
  metaDescription?: string;
}) {
  const countyDisplay = county ? formatCountyName(county) : null;
  const canonicalUrl = buildCanonicalUrl(canonicalPath);

  let title: string;
  let fallbackDescription: string;

  if (countyDisplay) {
    if (displayType === "table") {
      title = `${countyDisplay} County, GA Precinct Election Results Table | ${SITE_NAME}`;
      fallbackDescription = `Sortable table of precinct-level election results, vote margins, turnout, early voting, and Census demographics for ${countyDisplay} County, Georgia.`;
    } else if (displayType === "scatter") {
      title = `${countyDisplay} County, GA Election Scatter Plot & Demographics | ${SITE_NAME}`;
      fallbackDescription = `Interactive scatter plot comparing precinct election results, vote swings, turnout, and Census demographics across ${countyDisplay} County, Georgia.`;
    } else {
      title = `${countyDisplay} County, GA Election Results Map | ${SITE_NAME}`;
      fallbackDescription = `Interactive precinct map of election results, vote swings, early voting pace, and voter demographics in ${countyDisplay} County, Georgia.`;
    }
  } else if (displayType === "table") {
    title = `Georgia County & Precinct Election Results Table | ${SITE_NAME}`;
    fallbackDescription =
      "Sortable data table comparing Georgia election results, vote shifts, absentee turnout, and Census demographics across all 159 counties and precincts.";
  } else if (displayType === "scatter") {
    title = `Georgia Election Results Scatter Plot & Regression | ${SITE_NAME}`;
    fallbackDescription =
      "Interactive scatter plot with vote-weighted linear regression comparing Georgia election margins, shifts, turnout, and demographics by county and precinct.";
  } else {
    title = `${SITE_NAME} — Interactive Georgia Election Maps & Data`;
    fallbackDescription =
      "Interactive maps, scatter plots, and tables visualizing Georgia election results, absentee ballot turnout, and voter demographics by county and precinct.";
  }

  const description = metaDescription || fallbackDescription;

  const jsonLdScripts: Array<{ type: string; children: string }> = [];
  if (countyDisplay && county) {
    const viewLabel = displayType === "table" ? "Precinct Table" : displayType === "scatter" ? "Scatter Plot" : "Precinct Map";
    jsonLdScripts.push({
      type: "application/ld+json",
      children: JSON.stringify(
        buildBreadcrumbJsonLd([
          { name: "Georgia", url: `${SITE_ORIGIN}/` },
          { name: "Counties", url: `${SITE_ORIGIN}/counties` },
          { name: `${countyDisplay} County`, url: buildCanonicalUrl(buildViewPath("map", county)) },
          ...(displayType !== "map" ? [{ name: viewLabel, url: canonicalUrl }] : []),
        ]),
      ),
    });
  } else if (canonicalPath === "/" || canonicalPath === "/table" || canonicalPath === "/scatter") {
    if (canonicalPath === "/") {
      jsonLdScripts.push({
        type: "application/ld+json",
        children: JSON.stringify(buildWebSiteJsonLd()),
      });
    }
    jsonLdScripts.push({
      type: "application/ld+json",
      children: JSON.stringify(buildDatasetJsonLd(canonicalUrl)),
    });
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
    scripts: jsonLdScripts,
  };
}

export function buildCountiesDirectoryHead() {
  const canonicalUrl = buildCanonicalUrl("/counties");
  const title = `All 159 Georgia Counties — Election Results & Demographics | ${SITE_NAME}`;
  const description =
    "Browse interactive precinct maps, sortable election tables, scatter plots, vote swings, turnout, and Census demographics for all 159 counties in Georgia.";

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
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify(
          buildBreadcrumbJsonLd([
            { name: "Georgia", url: `${SITE_ORIGIN}/` },
            { name: "Counties", url: canonicalUrl },
          ]),
        ),
      },
      {
        type: "application/ld+json",
        children: JSON.stringify(buildDatasetJsonLd(canonicalUrl)),
      },
    ],
  };
}
