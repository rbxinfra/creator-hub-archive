import type { FunctionComponent } from 'react';
import React from 'react';
import type { RestrictedCountry } from '@rbx/client-experience-questionnaire/v1';
import { useTranslation } from '@rbx/intl';
import InfoTooltip from '../components/InfoTooltip';

interface RestrictionsTableProps {
  restrictedCountries: Array<RestrictedCountry>;
  isContentMaturityEnabled: boolean;
}

const RestrictionsTable: FunctionComponent<React.PropsWithChildren<RestrictionsTableProps>> = ({
  restrictedCountries,
  isContentMaturityEnabled,
}) => {
  const { translate } = useTranslation();
  const sortedRestrictedCountries = [...restrictedCountries].sort((a, b) =>
    a.countryCode.localeCompare(b.countryCode),
  );

  return (
    <section className='padding-y-large stroke-muted [border-top-style:solid] [border-top-width:var(--stroke-thin)]'>
      <table
        aria-label={translate('Title.ComplianceTable')}
        className='width-full [table-layout:fixed]'>
        <thead>
          <tr>
            <th
              scope='col'
              className='padding-right-medium padding-bottom-xxsmall text-align-x-left [font-weight:inherit]'>
              <div className='flex items-center min-width-0 text-body-medium content-default'>
                <span>{translate('Title.GuidelinesRestrictedCountries')}</span>
                <InfoTooltip
                  tooltipText={translate(
                    isContentMaturityEnabled
                      ? 'Tooltip.MaturityNonCompliantRegionRestrictionHeader'
                      : 'Tooltip.NonCompliantRegionRestrictionHeader',
                  )}
                />
              </div>
            </th>
            <th
              scope='col'
              className='padding-right-medium padding-bottom-xxsmall text-align-x-left [font-weight:inherit]'>
              <div className='flex items-center min-width-0 text-body-medium content-default'>
                <span>{translate('TableHead.Descriptors')}</span>
                <InfoTooltip
                  tooltipText={translate('Tooltip.ContentDescriptorRestrictionHeader')}
                />
              </div>
            </th>
            <th
              scope='col'
              className='padding-bottom-xxsmall text-align-x-left [font-weight:inherit]'>
              <div className='flex items-center min-width-0 text-body-medium content-default'>
                <span>{translate('Title.GuidelinesAgeRestriction')}</span>
                <InfoTooltip tooltipText={translate('Tooltip.AgeRestrictionHeader')} />
              </div>
            </th>
          </tr>
        </thead>
        <tbody className='text-title-medium content-emphasis'>
          {sortedRestrictedCountries.length > 0 ? (
            sortedRestrictedCountries.map((countryRestriction) => (
              <tr
                key={`${countryRestriction.countryCode}-${countryRestriction.displayDescriptorName}`}>
                <td className='padding-right-medium text-align-y-top'>
                  {countryRestriction.displayCountryName}
                </td>
                <td className='padding-right-medium text-align-y-top'>
                  {countryRestriction.displayDescriptorName}
                </td>
                <td className='text-align-y-top'>{countryRestriction.displayAgeRangeName}</td>
              </tr>
            ))
          ) : (
            <tr>
              <td className='padding-right-medium text-align-y-top'>
                {translate('Message.NoRestrictedCountries')}
              </td>
              <td className='padding-right-medium text-align-y-top'>
                {translate('Message.NoFeatures')}
              </td>
              <td aria-label={translate('Message.NoFeatures')} />
            </tr>
          )}
        </tbody>
      </table>
    </section>
  );
};
export default RestrictionsTable;
