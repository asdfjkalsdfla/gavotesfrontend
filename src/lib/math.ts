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
