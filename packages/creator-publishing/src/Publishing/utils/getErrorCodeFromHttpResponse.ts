export const getErrorCodeFromHttpResponse = (error: unknown): number | undefined => {
  if (error instanceof Error && error.cause !== undefined) {
    return getErrorCodeFromHttpResponse(error.cause);
  }

  if (typeof error !== 'object' || error === null || !('errors' in error)) {
    return undefined;
  }

  const errors: unknown = error.errors;
  if (!Array.isArray(errors)) {
    return undefined;
  }

  const firstError: unknown = errors[0];
  if (typeof firstError !== 'object' || firstError === null || !('code' in firstError)) {
    return undefined;
  }

  const code: unknown = firstError.code;
  return typeof code === 'number' ? code : undefined;
};

export default getErrorCodeFromHttpResponse;
