import { z } from 'zod';

export const SessionPlaceSchema = z.object({
  placeId: z.string().trim().min(1),
  placeName: z.preprocess((value: unknown): string | null => {
    return typeof value === 'string' && value !== '' ? value : null;
  }, z.string().nullable()),
  versions: z.preprocess((value: unknown): number[] => {
    return Array.isArray(value)
      ? value.filter((version): version is number => typeof version === 'number')
      : [];
  }, z.array(z.number())),
});

export type SessionPlaceWithVersions = z.infer<typeof SessionPlaceSchema>;

export type SessionPlacesWithVersions = Record<
  SessionPlaceWithVersions['placeId'],
  Omit<SessionPlaceWithVersions, 'placeId'>
>;

export const EMPTY_SESSION_PLACES: SessionPlacesWithVersions = {};
