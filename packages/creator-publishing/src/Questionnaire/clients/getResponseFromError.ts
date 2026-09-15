/* oxlint-disable typescript/no-unsafe-type-assertion -- Lifted verbatim from apps/creator-hub/modules/questionnaire during package extraction; pre-existing findings tracked for follow-up cleanup. */
// Copied from creator-hub `@modules/clients/utils/getResponseFromError` so the questionnaire
// package stays self-contained (no `@modules/*` imports). Named export to match call sites.
export function getResponseFromError(e: unknown) {
  if (e && typeof e === 'object' && 'response' in e) {
    return e.response as Response;
  }

  if (e && typeof e === 'object' && 'json' in e) {
    return e as Response;
  }

  return null;
}

export default getResponseFromError;
