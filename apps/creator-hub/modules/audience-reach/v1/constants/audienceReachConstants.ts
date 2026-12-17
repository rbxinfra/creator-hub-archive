import { StatusCodes } from '@rbx/core';
import getResponseFromError from '@modules/clients/utils/getResponseFromError';

/** Age boundary below which content qualifies as "All Ages" for reach purposes. */
export const AllAgesThreshold = 9;
/** Age boundary at and above which reach is capped at 16+. */
export const Ages16PlusThreshold = 16;

/**
 * Experience descriptor that experience-guidelines applies to a simplified rating, for creators who
 * haven't finished the full questionnaire. Shown as "Content May Vary".
 */
export const ContentMayVaryDescriptor = 'content-may-vary';

export const PublishingPermissionsRoute = '/settings/eligibility/publishing-permissions';
export const ExperienceQuestionnaireRoute = '/experience-questionnaire';
export const SelectReviewDocsLink =
  '/docs/production/publishing/publish-games-and-places#expedited-review-fee';

/**
 * The app-wide QueryClient disables retries (`retry: false`), which means a single transient
 * blip on any of the audience-reach content queries replaces the page with FailureView.
 * Opt those queries into a small exponential backoff to absorb such blips. A 4xx other than 408
 * or 429 won't change on retry, so it fails at once.
 */
const TransientQueryMaxRetries = 2;
export const transientQueryRetry = (failureCount: number, error: unknown): boolean => {
  const status = getResponseFromError(error)?.status;
  return (
    failureCount < TransientQueryMaxRetries &&
    (status === undefined ||
      status === StatusCodes.REQUEST_TIMEOUT ||
      status === StatusCodes.TOO_MANY_REQUESTS ||
      status >= StatusCodes.INTERNAL_SERVER_ERROR)
  );
};
export const transientQueryRetryDelay = (attemptIndex: number): number =>
  Math.min(1000 * 2 ** attemptIndex, 30_000);
