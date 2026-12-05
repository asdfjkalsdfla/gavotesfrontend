import * as z from "zod/mini";

export const dashboardSearchSchema = z.object({
  level: z.optional(z.string()),
  hideWelcome: z.optional(z.string()),
  hideOptions: z.optional(z.string()),
  elevationApproach: z.optional(z.string()),
  colorApproach: z.optional(z.string()),
  scatterXAxis: z.optional(z.string()),
  scatterYAxis: z.optional(z.string()),
  absenteeElectionBaseID: z.optional(z.string()),
  resultsElectionRaceCurrentID: z.optional(z.string()),
  resultsElectionRacePreviousID: z.optional(z.string()),
});

export type DashboardSearchParams = z.infer<typeof dashboardSearchSchema>;
