import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { toRobloxLocale, Locale, useLocalization } from '@rbx/intl';
import type { CountryRegionsRequest } from '@modules/clients/countryRegions';
import countryRegionsClient from '@modules/clients/countryRegions';

const countryRegionsKey = 'countryRegionsClient/getCountryRegions';

const useCountryList = () => {
  const { locale } = useLocalization();
  const getCountryRegionsRequest: CountryRegionsRequest = useMemo(
    () => ({
      locale: toRobloxLocale(locale ?? Locale.English),
    }),
    [locale],
  );
  const response = useQuery({
    queryKey: [countryRegionsKey, locale],
    queryFn: async () => {
      const countryRegions = await countryRegionsClient.getCountryRegions(getCountryRegionsRequest);
      return countryRegions.countryRegionList?.map((region) => region.displayName ?? '');
    },
    enabled: !!locale,
  });

  const countries = response.data ?? [];

  // oxlint-disable-next-line @tanstack/query/no-rest-destructuring -- returning the whole query result is this hook's API
  return { countries, ...response };
};
export default useCountryList;
