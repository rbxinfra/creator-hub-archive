import type { FC } from 'react';
import NextLink from 'next/link';
import { Button } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { creatorHub } from '@modules/miscellaneous/urls';

type DataCaptureCreateLinkProps = {
  universeId: number;
};

const DataCaptureCreateLink: FC<DataCaptureCreateLinkProps> = ({ universeId }) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const label = tPendingTranslation(
    'Request',
    'Button label that opens the data capture request form. Shown in the Data captures header and empty state.',
    translationKey('Action.RequestDataCapture', TranslationNamespace.AnalyticsObservability),
  );

  return (
    <Button asChild className='shrink-0' variant='Emphasis' size='Large'>
      <NextLink href={creatorHub.dashboard.getObservabilityDataCaptureCreateUrl(universeId)}>
        {label}
      </NextLink>
    </Button>
  );
};

export default DataCaptureCreateLink;
