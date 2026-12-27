export function getExperienceUrl(rootPlaceId: number): string {
  return `https://www.${process.env.robloxSiteDomain}/games/${String(rootPlaceId)}`;
}
