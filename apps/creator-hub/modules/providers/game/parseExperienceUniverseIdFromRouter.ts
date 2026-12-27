import type { NextRouter } from 'next/router';
import { uninitializedUniverseId } from '@modules/miscellaneous/common/constants/commonConstants';

type RouterUniverseIdSource = Pick<NextRouter, 'pathname' | 'query'>;

const isExperienceUniverseRoute = (pathname: string): boolean =>
  pathname.includes('/creations/experiences/');

export const parseExperienceUniverseIdFromRouter = (router: RouterUniverseIdSource): number => {
  if (!isExperienceUniverseRoute(router.pathname)) {
    return uninitializedUniverseId;
  }

  const rawId = router.query.id;
  if (typeof rawId !== 'string') {
    return uninitializedUniverseId;
  }

  const parsed = Number.parseInt(rawId, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return uninitializedUniverseId;
  }

  return parsed;
};
