import type CombinedElectionRow from "@/lib/electionResults/CombinedElectionRow";

export type RGBColor = [number, number, number] | [number, number, number, number];

export type GeoJSONPosition = number[];

export type GeoJSONGeometry =
  | { type: "Point"; coordinates: GeoJSONPosition }
  | { type: "MultiPoint"; coordinates: GeoJSONPosition[] }
  | { type: "LineString"; coordinates: GeoJSONPosition[] }
  | { type: "MultiLineString"; coordinates: GeoJSONPosition[][] }
  | { type: "Polygon"; coordinates: GeoJSONPosition[][] }
  | { type: "MultiPolygon"; coordinates: GeoJSONPosition[][][] }
  | { type: "GeometryCollection"; geometries: GeoJSONGeometry[] };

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
  id?: string | number;
  properties: MapFeatureProperties;
  geometry: GeoJSONGeometry;
}

export interface GeoJSONFeatureCollection {
  type: "FeatureCollection";
  features: GeoJSONFeature[];
}

export interface MapPolygonItem {
  polygon: GeoJSONPosition[][];
  properties: MapFeatureProperties;
}

export type MapFeatureLike = GeoJSONFeature | MapPolygonItem;

export type ColorFunction = (feature: MapFeatureLike) => RGBColor;
export type ElevationFunction = (feature: MapFeatureLike) => number;
export type ScaleToColorFunction = (t: number) => RGBColor | string;

export interface TurnoutBounds {
  min: number;
  max: number;
  values: number[];
}

export interface TurnoutStats {
  min: number;
  max: number;
  matchCount: number;
  totalCount: number;
}
