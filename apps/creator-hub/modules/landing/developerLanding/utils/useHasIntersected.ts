import React, { useEffect, useState } from 'react';

type IntersectionOptions = Pick<IntersectionObserverInit, 'rootMargin' | 'threshold'> & {
  rootRef?: React.RefObject<HTMLElement | null>;
};

const useHasIntersected = (
  sectionRef: React.RefObject<HTMLElement | null>,
  { rootRef, rootMargin, threshold }: IntersectionOptions = {},
) => {
  const [hasIntersected, setHasIntersected] = useState(false);

  useEffect(() => {
    // Only fire if we haven't intersected yet
    if (sectionRef.current && !hasIntersected && typeof IntersectionObserver !== 'undefined') {
      const observer = new IntersectionObserver(
        ([entry]) => {
          if (!hasIntersected && entry.isIntersecting) {
            setHasIntersected(true);
          }
        },
        {
          root: rootRef?.current,
          rootMargin,
          threshold,
        },
      );
      observer.observe(sectionRef.current);
      return () => {
        observer.disconnect();
      };
    }
    return () => {};
  }, [sectionRef, rootRef, rootMargin, threshold, hasIntersected]);

  return hasIntersected;
};

export default useHasIntersected;
