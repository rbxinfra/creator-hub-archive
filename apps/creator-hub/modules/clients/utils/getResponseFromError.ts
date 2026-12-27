export default function getResponseFromError(e: unknown) {
  if (e && typeof e === 'object' && 'response' in e) {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- duck-typed: thrown API errors carry the failed Response
    return e.response as Response;
  }

  if (e && typeof e === 'object' && 'json' in e) {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- duck-typed: a thrown Response itself
    return e as Response;
  }

  return null;
}
