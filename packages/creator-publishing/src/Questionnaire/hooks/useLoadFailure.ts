import { useState } from 'react';

/**
 * Whether a load failed during this mount and its data is still missing. The failure stays up
 * while a retry's refetch resets the query to pending; a new mount starts out loading, as a query's
 * error count would not.
 */
const useLoadFailure = (hasFailed: boolean, isLoaded: boolean): boolean => {
  const [wasShown, setWasShown] = useState(false);
  const isShown = !isLoaded && (hasFailed || wasShown);
  if (isShown !== wasShown) {
    setWasShown(isShown);
  }
  return isShown;
};

export default useLoadFailure;
