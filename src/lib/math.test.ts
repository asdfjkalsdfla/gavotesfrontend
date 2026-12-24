import { describe, it, expect } from "vitest";
import { weightedLinearRegression } from "./math";

describe("weightedLinearRegression", () => {
  it("computes exact slope, intercept, r, and R² for collinear points", () => {
    const res = weightedLinearRegression([
      { x: 0, y: 1, weight: 100 },
      { x: 2, y: 5, weight: 300 },
      { x: 5, y: 11, weight: 600 },
    ]);
    expect(res).not.toBeNull();
    expect(res!.slope).toBeCloseTo(2, 6);
    expect(res!.intercept).toBeCloseTo(1, 6);
    expect(res!.r).toBeCloseTo(1, 6);
    expect(res!.rSquared).toBeCloseTo(1, 6);
    expect(res!.n).toBe(3);
    expect(res!.totalWeight).toBe(1000);
    expect(res!.predict(3)).toBeCloseTo(7, 6);
  });

  it("weights large-vote points more heavily than tiny outliers", () => {
    // Two large counties follow y = x (slope = +1); one tiny county is at (1, 0)
    const res = weightedLinearRegression([
      { x: 0, y: 0, weight: 500000 },
      { x: 1, y: 1, weight: 500000 },
      { x: 1, y: 0, weight: 100 },
    ]);
    expect(res).not.toBeNull();
    // Unweighted slope would be 0.5; weighted slope should be very close to 1.0
    expect(res!.slope).toBeGreaterThan(0.99);
    expect(res!.rSquared).toBeGreaterThan(0.99);
  });

  it("handles negative correlation cleanly", () => {
    const res = weightedLinearRegression([
      { x: 0, y: 10, weight: 100 },
      { x: 5, y: 0, weight: 200 },
    ]);
    expect(res).not.toBeNull();
    expect(res!.slope).toBeCloseTo(-2, 6);
    expect(res!.r).toBeCloseTo(-1, 6);
    expect(res!.rSquared).toBeCloseTo(1, 6);
  });

  it("falls back to equal weights when weights are omitted or zero", () => {
    const res = weightedLinearRegression([
      { x: 0, y: 2 },
      { x: 4, y: 10, weight: 0 },
    ]);
    expect(res).not.toBeNull();
    expect(res!.slope).toBeCloseTo(2, 6);
    expect(res!.intercept).toBeCloseTo(2, 6);
  });

  it("returns null when fewer than 2 valid points or zero X variance", () => {
    expect(weightedLinearRegression([])).toBeNull();
    expect(weightedLinearRegression([{ x: 1, y: 2, weight: 10 }])).toBeNull();
    expect(
      weightedLinearRegression([
        { x: 5, y: 1, weight: 10 },
        { x: 5, y: 3, weight: 20 },
      ]),
    ).toBeNull();
  });
});
