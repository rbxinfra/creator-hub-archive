import tryParseResponseError from './tryParseResponseError';

export default async function parseExceptionToString(e: unknown): Promise<string> {
  if (e instanceof Error) {
    return e.toString();
  }
  const error = await tryParseResponseError(e);
  if (error !== null) {
    return `code=${error.code} message="${error.message}"`;
  }
  try {
    // `JSON.stringify` returns `undefined` for `undefined`, functions and symbols.
    return JSON.stringify(e) ?? 'Unknown error';
  } catch {
    // Circular objects and BigInts can't be serialized.
    return 'Unserializable error';
  }
}
