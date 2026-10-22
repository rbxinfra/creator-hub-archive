'use memo';

import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

/**
 * Returns a stable getter whose value advances only after React commits.
 *
 * Callers must invoke the getter outside render, such as from an asynchronous
 * request callback.
 */
const useLatestCommittedValue = <T>(value: T): (() => T) => {
  const valueRef = useRef(value);

  useIsomorphicLayoutEffect(() => {
    valueRef.current = value;
  }, [value]);

  return useCallback(() => valueRef.current, []);
};

export default useLatestCommittedValue;
