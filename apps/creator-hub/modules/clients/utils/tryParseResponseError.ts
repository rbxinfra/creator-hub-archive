import type { ErrorType } from '../types';
import getResponseFromError from './getResponseFromError';

export type ResponseErrorEntry = {
  code: number;
  message: string;
  userFacingMessage?: string;
  fieldData?: unknown;
};

export type ResponseError = ResponseErrorEntry & {
  status: number;
  allErrors?: ResponseErrorEntry[];
};

// Some services (e.g. universes-api) do not use the BEDEV1 `{ errors: [...] }` envelope; they
// return a bare operation error `{ code, message }` (code serialized as a string), or an ASP.NET
// ProblemDetails `{ title, detail, status }` on a 500. Capture those too so a real message can be
// surfaced instead of a generic "Unknown Error".
type LooseErrorBody = Partial<ErrorType> & {
  code?: number | string;
  message?: string;
  userFacingMessage?: string;
  fieldData?: unknown;
  title?: string;
  detail?: string;
};

export default async function tryParseResponseError(err: unknown): Promise<ResponseError | null> {
  try {
    const response = getResponseFromError(err);
    if (!response) {
      return null;
    }
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- response.json() is untyped
    const responseBody = (await response.json()) as LooseErrorBody;

    // BEDEV1 envelope: { errors: [{ code, message, ... }] }
    if (Array.isArray(responseBody.errors) && responseBody.errors.length > 0) {
      const error = responseBody.errors[0];
      if (error) {
        return {
          status: response.status,
          code: error.code,
          message: error.message,
          userFacingMessage: error.userFacingMessage,
          fieldData: error.fieldData,
          allErrors: responseBody.errors.map((e) => ({
            code: e.code,
            message: e.message,
            userFacingMessage: e.userFacingMessage,
            fieldData: e.fieldData,
          })),
        };
      }
    }

    // Bare operation error: { code, message }. `code` may be a non-numeric string, in which case we
    // coerce to 0 and rely on `message` (which callers can surface directly).
    if (responseBody.message !== undefined || responseBody.code !== undefined) {
      return {
        status: response.status,
        code: typeof responseBody.code === 'number' ? responseBody.code : 0,
        message: responseBody.message ?? '',
        userFacingMessage: responseBody.userFacingMessage,
      };
    }

    // ASP.NET ProblemDetails: { title, detail, status }
    if (responseBody.detail !== undefined || responseBody.title !== undefined) {
      return {
        status: response.status,
        code: 0,
        message: responseBody.detail ?? responseBody.title ?? '',
      };
    }

    return null;
  } catch {
    return null;
  }
}
