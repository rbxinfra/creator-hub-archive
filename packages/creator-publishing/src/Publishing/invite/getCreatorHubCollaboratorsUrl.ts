export function getCreatorHubCollaboratorsUrl(universeId: number): string {
  return `https://create.${process.env.robloxSiteDomain}/dashboard/creations/experiences/${universeId}/collaborators`;
}
