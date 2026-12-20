import type { DemographicsData } from "./types";

export default class Demographics {
  id?: string;
  county?: string;
  CTYNAME?: string;
  precinct?: string;
  pop?: number;
  vap?: number;
  white?: number;
  black?: number;
  hispanic?: number;
  asian?: number;
  other?: number;
  male?: number;
  female?: number;
  age18to29?: number;
  age30to44?: number;
  age45to64?: number;
  age65Plus?: number;
  eduPop25Plus?: number;
  college?: number;
  households?: number;
  medianIncome?: number;
  source?: string;

  constructor(template?: DemographicsData) {
    if (template) Object.assign(this, template);
  }

  private ratio(numerator: number | undefined, denominator: number | undefined): number | undefined {
    if (numerator === undefined || !denominator || denominator <= 0) return undefined;
    return numerator / denominator;
  }

  get total(): number | undefined {
    return this.pop;
  }

  // Race & Hispanic/Latino (% of total population)
  get whitePer(): number | undefined {
    return this.ratio(this.white, this.pop);
  }

  get blackPer(): number | undefined {
    return this.ratio(this.black, this.pop);
  }

  get hispanicPer(): number | undefined {
    return this.ratio(this.hispanic, this.pop);
  }

  get asianPer(): number | undefined {
    return this.ratio(this.asian, this.pop);
  }

  get otherPer(): number | undefined {
    return this.ratio(this.other, this.pop);
  }

  // Gender (% of total population)
  get malePer(): number | undefined {
    return this.ratio(this.male, this.pop);
  }

  get femalePer(): number | undefined {
    return this.ratio(this.female, this.pop);
  }

  // Voting-age population (% of total) and adult age brackets (% of 18+ VAP)
  get vapPer(): number | undefined {
    return this.ratio(this.vap, this.pop);
  }

  get age18to29Per(): number | undefined {
    return this.ratio(this.age18to29, this.vap);
  }

  get age30to44Per(): number | undefined {
    return this.ratio(this.age30to44, this.vap);
  }

  get age45to64Per(): number | undefined {
    return this.ratio(this.age45to64, this.vap);
  }

  get age65PlusPer(): number | undefined {
    return this.ratio(this.age65Plus, this.vap);
  }

  // Education (% of 25+ population with Bachelor's degree or higher)
  get collegePer(): number | undefined {
    return this.ratio(this.college, this.eduPop25Plus);
  }
}
