import { memo, useCallback, useMemo } from 'react';
import { useFormState, useWatch, type Control } from 'react-hook-form';
import { clsx } from '@rbx/foundation-ui';
import TopCountriesTable from '@modules/regional-pricing/components/TopCountriesTable/TopCountriesTable';
import { openRegionalPricingPreviewDialog } from '@modules/regional-pricing/dialogs/RegionalPricingPreviewDialog';
import { useGetExperienceTopCountries } from '@modules/regional-pricing/queries/useGetExperienceTopCountries';
import { useGetRegionalPricingPreview } from '@modules/regional-pricing/queries/useGetRegionalPricingPreview';
import type { RegionalPriceDisplayInfo } from '@modules/regional-pricing/types';
import type { ConfigureSalesFormValues } from './types';

type Props = {
  universeId: number;
  control: Control<ConfigureSalesFormValues>;
  /** Whether to unmount the component when the regional pricing is disabled @default true*/
  shouldUnmount?: boolean;
  className?: string;
};

function RegionalPricesDisplay({ universeId, control, shouldUnmount = true, className }: Props) {
  const [isForSale, isManagedPricingEnabled, price] = useWatch({
    name: ['isForSale', 'isManagedPricingEnabled', 'price'],
    control,
  });

  const { isValid: isValidPrice } = useFormState({ name: 'price', control });

  const { data: topCountries } = useGetExperienceTopCountries({ universeId });
  const { data: regionalPrices } = useGetRegionalPricingPreview(
    // oxlint-disable-next-line typescript/no-non-null-assertion -- guarded by enabled flag
    { universeId, productType: 'GamePass', price: price! },
    { enabled: price !== null && price > 0 && !!isManagedPricingEnabled },
  );

  // TODO(jeminpark,VEO-228): fix regional prices table props here
  const topCountriesRegionalPriceDisplayInfo: RegionalPriceDisplayInfo[] = useMemo(() => {
    const regionalPricesMap = new Map<string, number>(
      regionalPrices?.map(({ country, price: regionalPrice }) => [country, regionalPrice]) ?? [],
    );
    return (topCountries ?? []).map((country) => {
      const regionalPrice = regionalPricesMap.get(country);
      let displayPrice = '';
      if (regionalPrice !== undefined) {
        displayPrice = regionalPrice.toString();
      } else {
        displayPrice = '--';
      }
      return { country, displayPrice };
    });
  }, [topCountries, regionalPrices]);

  const handleViewAllCountries = useCallback(() => {
    if (price === null) {
      return;
    }
    openRegionalPricingPreviewDialog({ universeId, productType: 'GamePass', price });
  }, [universeId, price]);

  if (!isManagedPricingEnabled && shouldUnmount) {
    return null;
  }

  const isDimmed = !isForSale || !isManagedPricingEnabled;

  return (
    <TopCountriesTable
      onViewAllCountries={handleViewAllCountries}
      disableViewAllCountries={!isForSale || !isValidPrice}
      topCountriesData={topCountriesRegionalPriceDisplayInfo}
      className={clsx(isDimmed && 'opacity-[0.5]', className)}
    />
  );
}

export default memo(RegionalPricesDisplay);
