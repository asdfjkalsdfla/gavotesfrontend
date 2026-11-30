#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const simplifyGeoJSON = require("simplify-geojson");

const SHAPE_DIR = path.resolve(import.meta.dirname, "../public/static/shapeFiles");

function getTolerance(filename) {
  if (filename === "GA_counties_simple.json") return 0.004;
  if (filename === "GA_precincts_simple_2022.json") return 0.0015;
  return 0.0005;
}

function roundCoord(val) {
  return Math.round(val * 1e5) / 1e5;
}

function roundCoords(coords) {
  if (typeof coords[0] === "number") {
    return [roundCoord(coords[0]), roundCoord(coords[1])];
  }
  return coords.map(roundCoords);
}

function countVertices(coords) {
  if (!Array.isArray(coords) || coords.length === 0) return 0;
  if (typeof coords[0] === "number") return 1;
  let total = 0;
  for (const c of coords) total += countVertices(c);
  return total;
}

function simplifyRing(ring, tolerance) {
  if (ring.length <= 4) return ring;
  try {
    const simplified = simplifyGeoJSON(
      { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [ring] } },
      tolerance,
    );
    const out = simplified?.geometry?.coordinates?.[0];
    if (Array.isArray(out) && out.length >= 4) return out;
  } catch {
    // Keep original ring if simplification fails
  }
  return ring;
}

function simplifyGeometry(geom, tolerance) {
  if (!geom || !geom.coordinates) return geom;
  if (geom.type === "Polygon") {
    return {
      type: "Polygon",
      coordinates: geom.coordinates.map((ring) => simplifyRing(ring, tolerance)),
    };
  }
  if (geom.type === "MultiPolygon") {
    return {
      type: "MultiPolygon",
      coordinates: geom.coordinates.map((poly) => poly.map((ring) => simplifyRing(ring, tolerance))),
    };
  }
  return geom;
}

function normalizeProperties(props = {}) {
  const out = {};
  if (props.id !== undefined && props.id !== null) out.id = String(props.id);
  if (props.CTYNAME !== undefined && props.CTYNAME !== null) out.CTYNAME = String(props.CTYNAME);
  if (props.PRECINCT_N !== undefined && props.PRECINCT_N !== null) out.PRECINCT_N = String(props.PRECINCT_N);
  if (Array.isArray(props.centroid) && props.centroid.length >= 2) {
    const cx = Number(props.centroid[0]);
    const cy = Number(props.centroid[1]);
    if (Number.isFinite(cx) && Number.isFinite(cy)) {
      out.centroid = [roundCoord(cx), roundCoord(cy)];
    }
  }
  return out;
}

function simplifyFile(filename) {
  const filePath = path.join(SHAPE_DIR, filename);
  const tolerance = getTolerance(filename);

  const rawBuf = fs.readFileSync(filePath);
  const original = JSON.parse(rawBuf.toString("utf8"));

  let origVerts = 0;
  let newVerts = 0;

  const features = original.features.map((feature) => {
    origVerts += countVertices(feature.geometry?.coordinates);

    const simplifiedGeom = simplifyGeometry(feature.geometry, tolerance);
    const roundedGeom = {
      ...simplifiedGeom,
      coordinates: roundCoords(simplifiedGeom.coordinates),
    };
    newVerts += countVertices(roundedGeom.coordinates);

    return {
      type: "Feature",
      properties: normalizeProperties(feature.properties),
      geometry: roundedGeom,
    };
  });

  const outBuf = Buffer.from(JSON.stringify({ type: "FeatureCollection", features }));
  fs.writeFileSync(filePath, outBuf);

  return {
    filename,
    origRaw: rawBuf.length,
    origGz: zlib.gzipSync(rawBuf).length,
    newRaw: outBuf.length,
    newGz: zlib.gzipSync(outBuf).length,
    newBr: zlib.brotliCompressSync(outBuf).length,
    origVerts,
    newVerts,
    features: features.length,
  };
}

const files = fs
  .readdirSync(SHAPE_DIR)
  .filter(
    (f) =>
      f.endsWith(".json") &&
      (f === "GA_counties_simple.json" ||
        f === "GA_precincts_simple_2022.json" ||
        f.startsWith("GA_precincts_2022_")),
  )
  .sort();

console.log(`Simplifying ${files.length} GeoJSON shapefiles in ${SHAPE_DIR}...`);

let totalOrigRaw = 0;
let totalNewRaw = 0;
const keyResults = [];

for (const file of files) {
  const stats = simplifyFile(file);
  totalOrigRaw += stats.origRaw;
  totalNewRaw += stats.newRaw;
  if (
    file === "GA_counties_simple.json" ||
    file === "GA_precincts_simple_2022.json" ||
    file === "GA_precincts_2022_FULTON_simple.json"
  ) {
    keyResults.push(stats);
  }
}

const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
console.log("\nKey shapefile results:");
for (const r of keyResults) {
  console.log(
    `  ${r.filename} (${r.features} features): ` +
      `${r.origVerts} -> ${r.newVerts} verts | ` +
      `${kb(r.origRaw)} (${kb(r.origGz)} gz) -> ${kb(r.newRaw)} (${kb(r.newGz)} gz / ${kb(r.newBr)} br)`,
  );
}
console.log(`\nTotal across ${files.length} files: ${kb(totalOrigRaw)} -> ${kb(totalNewRaw)}`);
