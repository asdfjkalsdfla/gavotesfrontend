import type CombinedElectionRow from "@/lib/electionResults/CombinedElectionRow";

export type RGBColor = [number, number, number] | [number, number, number, number];

export interface MapFeatureProperties extends Partial<CombinedElectionRow> {
  id?: string;
  CTYNAME?: string;
  PRECINCT_N?: string;
  county?: string;
  NAME?: string;
  centroid?: [number, number];
  [key: string]: unknown;
}

export interface GeoJSONFeature {
  type: "Feature";
  properties: MapFeatureProperties;
  geometry: unknown;
}

export interface GeoJSONFeatureCollection {
  type: "FeatureCollection";
  features: GeoJSONFeature[];
}

export type ColorFunction = (feature: GeoJSONFeature) => RGBColor;
export type ElevationFunction = (feature: GeoJSONFeature) => number;
export type ScaleToColorFunction = (t: number) => RGBColor | string;

export interface TurnoutStats {
  min: number;
  max: number;
  matchCount: number;
  totalCount: number;
}
