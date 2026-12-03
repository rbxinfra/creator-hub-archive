import GenericBEDEV1Error from '@modules/clients/errors/GenericBEDEV1Error';
import UniverseAPIErrorCodes from '../enums/UniverseAPIErrorCodes';

/**
 * Resolves a user-facing message for an error thrown by the universes-api client (add-place,
 * remove-place, migrate-universe, ...).
 *
 * universes-api returns operation errors as a bare `{ code, message }` (code serialized as a
 * string), not the BEDEV1 `{ errors: [] }` envelope, and Creator Hub's `UniverseAPIErrorCodes`
 * enum does not line up 1:1 with the backend `OperationErrorCode`. Historically both mismatches
 * caused every failure to render as the generic "Unknown Error, please try again later", hiding
 * actionable messages like "Insufficient permissions for the place." (COLLAB-11427 / 11179 / 11161).
 *
 * Rather than depend on the fragile code mapping, prefer the backend's human-readable message when
 * present, fall back to a localized message for a known numeric code, and only then fall back to
 * the generic text.
 */
export default function resolveUniversesApiErrorMessage(
  error: unknown,
  translate: (key: string) => string,
): string {
  if (error instanceof GenericBEDEV1Error) {
    if (error.message) {
      return error.message;
    }

    const codeName: string | undefined = UniverseAPIErrorCodes[error.code];
    if (
      codeName !== undefined &&
      codeName !== UniverseAPIErrorCodes[UniverseAPIErrorCodes.UnknownError]
    ) {
      return translate(`Error.${codeName}`);
    }
  }

  return translate('Response.UnknownError');
}
