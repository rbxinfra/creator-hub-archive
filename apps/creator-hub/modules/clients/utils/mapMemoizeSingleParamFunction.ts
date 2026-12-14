/**
 * This memoize function caches the results of a function that accepts a single parameter.
 * It uses a Map, so it will handle primitive data type parameters or objects, but
 *  CAUTION: using this on functions that accept object parameters will retain the
 *  object parameters in memory indefinitely.
 */
function mapMemoizeSingleParamFunction<TParam, TReturn>(
  fn: (param: TParam) => TReturn,
): (param: TParam) => TReturn {
  // Wrapped so a cached `undefined` result is still a hit.
  const seen = new Map<TParam, { result: TReturn }>();
  return (param: TParam) => {
    const cached = seen.get(param);
    if (cached) {
      return cached.result;
    }
    const result = fn(param);
    seen.set(param, { result });
    return result;
  };
}

export default mapMemoizeSingleParamFunction;
