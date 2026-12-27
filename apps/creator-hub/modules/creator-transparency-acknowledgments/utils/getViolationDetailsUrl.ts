const getViolationDetailsUrl = (violationId: string): string =>
  `https://${process.env.robloxSiteDomain}/safety-dashboard#/violations/${encodeURIComponent(violationId)}`;

export default getViolationDetailsUrl;
