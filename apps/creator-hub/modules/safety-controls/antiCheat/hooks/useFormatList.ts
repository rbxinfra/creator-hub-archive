import { useCallback, useMemo } from 'react';
import useLocale from '@modules/charts-generic/context/useLocale';

/** Formats a list of names for a dropdown value in the creator's locale, such as "Full, Standard". */
const useFormatList = (): ((items: readonly string[]) => string) => {
  const locale = useLocale();
  const listFormat = useMemo(
    () => new Intl.ListFormat(locale, { style: 'short', type: 'unit' }),
    [locale],
  );

  return useCallback((items: readonly string[]) => listFormat.format(items), [listFormat]);
};

export default useFormatList;
