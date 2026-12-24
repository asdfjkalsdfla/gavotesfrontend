export const quantile = (arr: unknown[], q: number | number[]): number[] => {
  const sorted = arr.filter((a): a is number => typeof a === "number" && Number.isFinite(a)).sort((a, b) => a - b);
  const quants = Array.isArray(q) ? q : [q];
  return quants.map((quant) => {
    const pos = (sorted.length - 1) * quant;
    const base = Math.floor(pos);
    const rest = pos - base;
    if (sorted[base + 1] !== undefined) {
      return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
    }
    return sorted[base];
  });
};

export const normalizeZeroOne = (value: number | null | undefined, min: number, max: number): number | undefined => {
  if (value === null || value === undefined || Number.isNaN(value)) return undefined;
  return Math.max(0, Math.min(1, (value - min) / (max - min) || 0));
};

export const normalizeZeroCenterToZeroOne = (value: number, min: number, max: number, scale = 1.0): number => {
  const absMax = Math.max(Math.abs(min), Math.abs(max));
  return Math.max(0, Math.min(1, (value / absMax) * 0.5 + 0.5)) * scale;
};

export interface WeightedRegressionPoint {
  x: number;
  y: number;
  weight?: number;
}

export interface WeightedRegressionResult {
  slope: number;
  intercept: number;
  r: number;
  rSquared: number;
  n: number;
  totalWeight: number;
  predict: (x: number) => number;
}

/**
 * Computes a weighted ordinary least squares (WLS) simple linear regression.
 * Points with positive finite weights contribute proportionally to their weight;
 * if no points have positive weights, falls back to equal weights of 1.
 */
export const weightedLinearRegression = (points: readonly WeightedRegressionPoint[]): WeightedRegressionResult | null => {
  const valid = points.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
  if (valid.length < 2) return null;

  const hasPositiveWeights = valid.some((p) => typeof p.weight === "number" && Number.isFinite(p.weight) && p.weight > 0);
  const weighted = hasPositiveWeights
    ? valid.filter((p) => typeof p.weight === "number" && Number.isFinite(p.weight) && p.weight > 0).map((p) => ({ x: p.x, y: p.y, w: p.weight as number }))
    : valid.map((p) => ({ x: p.x, y: p.y, w: 1 }));

  if (weighted.length < 2) return null;

  let totalWeight = 0;
  let sumWX = 0;
  let sumWY = 0;
  for (const p of weighted) {
    totalWeight += p.w;
    sumWX += p.w * p.x;
    sumWY += p.w * p.y;
  }

  if (totalWeight <= 0) return null;

  const meanX = sumWX / totalWeight;
  const meanY = sumWY / totalWeight;

  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  for (const p of weighted) {
    const dx = p.x - meanX;
    const dy = p.y - meanY;
    sxx += p.w * dx * dx;
    syy += p.w * dy * dy;
    sxy += p.w * dx * dy;
  }

  if (sxx <= 0) return null;

  const slope = sxy / sxx;
  const intercept = meanY - slope * meanX;
  const denom = Math.sqrt(sxx * syy);
  const r = denom > 0 ? Math.max(-1, Math.min(1, sxy / denom)) : 0;
  const rSquared = r * r;

  return {
    slope,
    intercept,
    r,
    rSquared,
    n: weighted.length,
    totalWeight,
    predict: (x: number) => intercept + slope * x,
  };
};
