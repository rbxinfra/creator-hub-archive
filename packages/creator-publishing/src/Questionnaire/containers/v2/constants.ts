export const authorityIDByRegion = {
  Australia: 7,
  Generic: 6,
} as const;

// Currently only contains Australia since that's the only region with an effective date planned at the moment,
// but more will be added in the future. This can be deleted if this information is moved to an endpoint.
export const effectiveDateByRegion = {
  Australia: new Date(Date.UTC(2027, 0, 27)), // ACB (Australia)
} as const;

export const authorityIDToEffectiveDate: Record<number, Date> = {
  [authorityIDByRegion.Australia]: effectiveDateByRegion.Australia,
};
