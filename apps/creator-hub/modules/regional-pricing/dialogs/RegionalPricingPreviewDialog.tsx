import { useMemo } from 'react';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogTitle,
  ProgressCircle,
  SearchInput,
} from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { openDialog } from '@modules/monetization-shared/dialog/actions';
import { useTokenizedSearch } from '@modules/monetization-shared/useTokenizedSearch';
import AllCountriesTable from '../components/AllCountriesTable/AllCountriesTable';
import {
  useGetRegionalPricingPreview,
  type RegionalPriceProductType,
} from '../queries/useGetRegionalPricingPreview';
import type { AllCountriesDisplayInfo, RegionalPrice } from '../types';

const SEARCH_FIELDS = ['country'] as const satisfies readonly (keyof RegionalPrice)[];

const NO_REGIONAL_PRICES: RegionalPrice[] = [];

type Props = {
  universeId: number;
  productType: RegionalPriceProductType;
  price: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

function RegionalPricingPreviewDialog({
  universeId,
  productType,
  price,
  open,
  onOpenChange,
}: Props) {
  const { translate } = useTranslation();

  const {
    data: regionalPrices = NO_REGIONAL_PRICES,
    isLoading,
    isError,
  } = useGetRegionalPricingPreview({ universeId, productType, price });

  const {
    searchQuery,
    setSearchQuery,
    results: searchedRegionalPrices,
  } = useTokenizedSearch(regionalPrices, SEARCH_FIELDS);

  const countriesData = useMemo<AllCountriesDisplayInfo[]>(
    () => [
      {
        displayHeader: translate('Heading.AllCountriesTableRegionalPrice'),
        allCountriesDisplayInfo: searchedRegionalPrices.map(
          ({ country, price: regionalPrice }) => ({
            country,
            displayPrice: regionalPrice.toString(),
          }),
        ),
      },
    ],
    [searchedRegionalPrices, translate],
  );

  return (
    <Dialog
      size='Medium'
      isModal
      open={open}
      onOpenChange={onOpenChange}
      hasCloseAffordance
      closeLabel={translate('Action.Close')}>
      <DialogContent className='width-full'>
        <DialogBody className='flex flex-col gap-medium'>
          <DialogTitle className='text-heading-small margin-none'>
            {translate('Heading.AllCountriesModal')}
          </DialogTitle>
          <SearchInput
            aria-label={translate('Label.Search')}
            placeholder={translate('Label.Search')}
            leadingIconName='icon-regular-magnifying-glass'
            size='Small'
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            className='width-full'
          />
          {isLoading && (
            <div className='flex justify-center items-center height-[120px]'>
              <ProgressCircle
                ariaLabel={translate('Heading.AllCountriesModal')}
                size='Large'
                variant='Indeterminate'
              />
            </div>
          )}
          {isError && (
            <span className='text-body-medium content-system-alert'>
              {translate('Message.FailedToLoadRegionalPrices')}
            </span>
          )}
          {/* TODO: migrate placeholder table to new design system */}
          {!isLoading && !isError && (
            <div className='max-height-[50dvh] scroll-y'>
              <AllCountriesTable countriesData={countriesData} />
            </div>
          )}
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}

const TranslatedRegionalPricingPreviewDialog = withTranslation(RegionalPricingPreviewDialog, [
  TranslationNamespace.RegionalPricing,
]);

export function openRegionalPricingPreviewDialog(
  params: Pick<Props, 'universeId' | 'productType' | 'price'>,
) {
  openDialog({
    component: TranslatedRegionalPricingPreviewDialog,
    props: params,
    options: { mode: 'standalone' },
  });
}
