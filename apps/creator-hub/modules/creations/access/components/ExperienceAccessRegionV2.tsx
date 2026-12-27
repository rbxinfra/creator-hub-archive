import type { UseFormReturn } from 'react-hook-form';
import { Controller } from 'react-hook-form';
import { getProductionCreatorHubUrl } from '@rbx/env-utils';
import { Autocomplete, AutocompleteOption, Link } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { REGION_CONTROL_MAX_WIDTH_PX } from '../constants/AccessConstants';
import type { ExperienceAccessFormType, CountryInfo } from '../ExperienceAccessTypes';
import ExperienceAccessSection from './ExperienceAccessSection';

type Props = {
  methods: UseFormReturn<ExperienceAccessFormType>;
  allCountries: CountryInfo[];
};

function ExperienceAccessRegionV2({ methods: { control }, allCountries }: Props) {
  const { translate, translateHTML } = useTranslation();

  return (
    <ExperienceAccessSection
      title={translate('Heading.Region')}
      description={translateHTML('Description.Region', [
        {
          opening: 'startLink',
          closing: 'endLink',
          content(chunks) {
            return (
              <Link
                href={`${getProductionCreatorHubUrl(process.env.buildTarget)}/docs/production/publishing/publish-experiences-and-places#configure-experiences`}
                target='_blank'
                variant='Inline'
                underline='always'
                isExternal={false}>
                {chunks}
              </Link>
            );
          },
        },
      ])}>
      <div style={{ maxWidth: REGION_CONTROL_MAX_WIDTH_PX }}>
        <Controller
          name='restrictedCountries'
          control={control}
          render={({ field }) => {
            const allowedCountries = allCountries.filter(
              (country) => country.countryCode && !field.value?.includes(country.countryCode),
            );
            const isAllSelected = allowedCountries.length === allCountries.length;
            const selectedValues = isAllSelected
              ? ['ALL']
              : allowedCountries.map(({ countryCode }) => countryCode);

            return (
              <Autocomplete
                multiple
                size='Medium'
                value={selectedValues}
                placeholder={translate('Label.AllRegions')}
                listboxAriaLabel={translate('Label.Regions')}
                removeLabel={(selected) => `Remove ${selected}`} // TODO: fix me!
                hasError={allowedCountries.length === 0}
                error={allowedCountries.length === 0 ? translate('Message.NoRegions') : undefined}
                onValueChange={(newValue) => {
                  const newAllSelected = newValue.includes('ALL');

                  let restrictedCodes: string[];

                  if (newAllSelected !== isAllSelected) {
                    restrictedCodes = !newAllSelected
                      ? allCountries.map((country) => country.countryCode)
                      : [];
                  } else {
                    const allowedCodes = new Set(newValue.filter((value) => value !== 'ALL'));
                    restrictedCodes = allCountries
                      .filter((country) => !allowedCodes.has(country.countryCode))
                      .map((country) => country.countryCode);
                  }

                  field.onChange(restrictedCodes);
                }}>
                <AutocompleteOption value='ALL' title={translate('Label.AllRegions')} />
                {allCountries.map(({ countryCode, countryName }) => (
                  <AutocompleteOption key={countryCode} value={countryCode} title={countryName} />
                ))}
              </Autocomplete>
            );
          }}
        />
      </div>
    </ExperienceAccessSection>
  );
}

export default ExperienceAccessRegionV2;
