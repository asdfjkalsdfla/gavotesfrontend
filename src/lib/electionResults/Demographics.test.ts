// @vitest-environment node

import { describe, it, expect, beforeAll } from "vitest";
import Demographics from "./Demographics";

describe.concurrent("Demographics", () => {
  let demographic: Demographics;
  beforeAll(() => {
    demographic = new Demographics({
      id: "FORSYTH",
      county: "FORSYTH",
      CTYNAME: "FORSYTH",
      pop: 1000,
      vap: 800,
      white: 500,
      black: 200,
      hispanic: 150,
      asian: 100,
      other: 50,
      male: 490,
      female: 510,
      age18to29: 160,
      age30to44: 240,
      age45to64: 280,
      age65Plus: 120,
      eduPop25Plus: 700,
      college: 350,
      households: 380,
      medianIncome: 112500,
      source: "ACS 5-Year (2020-2024)",
    });
  });

  it("computes Census race, gender, age, education, and income metrics", () => {
    expect(demographic.total).toBe(1000);
    expect(demographic.whitePer).toBeCloseTo(0.5, 5);
    expect(demographic.blackPer).toBeCloseTo(0.2, 5);
    expect(demographic.hispanicPer).toBeCloseTo(0.15, 5);
    expect(demographic.asianPer).toBeCloseTo(0.1, 5);
    expect(demographic.otherPer).toBeCloseTo(0.05, 5);
    expect(demographic.malePer).toBeCloseTo(0.49, 5);
    expect(demographic.femalePer).toBeCloseTo(0.51, 5);
    expect(demographic.vapPer).toBeCloseTo(0.8, 5);
    expect(demographic.age18to29Per).toBeCloseTo(0.2, 5);
    expect(demographic.age30to44Per).toBeCloseTo(0.3, 5);
    expect(demographic.age45to64Per).toBeCloseTo(0.35, 5);
    expect(demographic.age65PlusPer).toBeCloseTo(0.15, 5);
    expect(demographic.collegePer).toBeCloseTo(0.5, 5);
    expect(demographic.medianIncome).toBe(112500);
  });

  it("returns undefined ratios when denominators are zero or missing", () => {
    const empty = new Demographics({ id: "EMPTY", pop: 0, vap: 0, eduPop25Plus: 0 });
    expect(empty.whitePer).toBeUndefined();
    expect(empty.age18to29Per).toBeUndefined();
    expect(empty.collegePer).toBeUndefined();
  });
});
