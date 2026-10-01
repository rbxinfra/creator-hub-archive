import { useCallback, useInsertionEffect, useRef } from 'react';

/**
 * A function with a stable identity that calls the latest `callback`. Use it for callbacks
 * Highcharts only calls on hover, such as tooltip formatters: a caller passing a new function each
 * render then no longer changes the chart options, which would make Highcharts update the chart.
 */
const useStableCallback = <Args extends unknown[], Result>(
  callback: (...args: Args) => Result,
): ((...args: Args) => Result) => {
  const callbackRef = useRef(callback);
  // Insertion effects run before layout effects, where HighchartsReact updates the chart.
  useInsertionEffect(() => {
    callbackRef.current = callback;
  });
  return useCallback((...args: Args) => callbackRef.current(...args), []);
};

export default useStableCallback;
