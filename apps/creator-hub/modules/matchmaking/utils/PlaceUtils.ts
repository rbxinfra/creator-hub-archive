import type { RobloxApiDevelopModelsPlaceModel } from '@rbx/client-develop/v1';

export type Place = Required<Omit<RobloxApiDevelopModelsPlaceModel, 'universeId'>> &
  Pick<RobloxApiDevelopModelsPlaceModel, 'universeId'>;
export const isValidPlace = (place: RobloxApiDevelopModelsPlaceModel): place is Place =>
  place.id !== undefined && place.name !== undefined && place.description !== undefined;
