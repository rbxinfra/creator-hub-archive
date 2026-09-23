const getCreatorHubOrigin = (): string => `https://create.${process.env.robloxSiteDomain}`;

export function getCreatorHubPlaceIconUrl(universeId: number, placeId: number): string {
  return `${getCreatorHubOrigin()}/dashboard/creations/experiences/${universeId}/places/${placeId}/icon`;
}

export function getCreatorHubPlaceThumbnailsUrl(universeId: number, placeId: number): string {
  return `${getCreatorHubOrigin()}/dashboard/creations/experiences/${universeId}/places/${placeId}/thumbnails`;
}
