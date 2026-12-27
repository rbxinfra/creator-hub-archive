/* oxlint-disable rbx/no-hardcoded-translation-string -- Lifted verbatim from apps/creator-hub/modules/questionnaire during package extraction; pre-existing findings tracked for follow-up cleanup. */
import type { FunctionComponent } from 'react';
import React from 'react';
import { useTranslation } from '@rbx/intl';

export interface SeventeenPlusRestrictedCountriesTextProps {
  isContentMaturityEnabled: boolean;
}

const SeventeenPlusRestrictedCountriesText: FunctionComponent<
  React.PropsWithChildren<SeventeenPlusRestrictedCountriesTextProps>
> = (isContentMaturityEnabled) => {
  const { translate } = useTranslation();

  return (
    <span className='block text-caption-medium content-muted'>
      {isContentMaturityEnabled
        ? translate('Message.RestrictedMaturityDisabledCountries')
        : '17+ experiences are currently unplayable in Korea, Saudi Arabia, and Turkey.'}
    </span>
  );
};

export default SeventeenPlusRestrictedCountriesText;
