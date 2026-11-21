import { useCallback, useInsertionEffect, useRef } from 'react';

/**
 * Returns a stable function that calls the latest committed callback.
 * The callback updates before any layout effect runs, including children's, and a suspended or
 * abandoned render never publishes its callback.
 * Call the returned function from effects and event handlers. During render it can still call
 * the previous committed callback.
 */
const useStableCallback = <Args extends unknown[], Result>(
  callback: (...args: Args) => Result,
): ((...args: Args) => Result) => {
  const callbackRef = useRef(callback);
  // Insertion effects run before every layout effect in the commit.
  useInsertionEffect(() => {
    callbackRef.current = callback;
  });
  return useCallback((...args: Args) => callbackRef.current(...args), []);
};

export default useStableCallback;
