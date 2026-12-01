import type { FC } from 'react';
import NextLink from 'next/link';
import { Button, Tooltip, TooltipTrigger } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { creatorHub } from '@modules/miscellaneous/urls';
import {
  isDataCapturePublishDenied,
  isDataCapturePublishLookupFailed,
  useDataCapturePublishAccess,
  useDataCapturePublishDeniedMessage,
  useDataCapturePublishLookupFailedMessage,
} from '../hooks/useDataCapturePublishAccess';

type DataCaptureCreateLinkProps = {
  universeId: number;
};

const DataCaptureCreateLink: FC<DataCaptureCreateLinkProps> = ({ universeId }) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const publishAccess = useDataCapturePublishAccess(universeId);
  const { canPublish } = publishAccess;
  const deniedMessage = useDataCapturePublishDeniedMessage();
  const lookupFailedMessage = useDataCapturePublishLookupFailedMessage();
  const disabledReason = isDataCapturePublishLookupFailed(publishAccess)
    ? lookupFailedMessage
    : isDataCapturePublishDenied(publishAccess)
      ? deniedMessage
      : undefined;
  const label = tPendingTranslation(
    'Request',
    'Button label that opens the data capture request form. Shown in the Data captures header and empty state.',
    translationKey('Action.RequestDataCapture', TranslationNamespace.AnalyticsObservability),
  );

  if (!canPublish) {
    // A disabled button gets no pointer events, so the span carries the tooltip.
    const disabledButton = (
      <span className='shrink-0'>
        <Button isDisabled variant='Emphasis' size='Large'>
          {label}
        </Button>
      </span>
    );
    return disabledReason === undefined ? (
      disabledButton
    ) : (
      <Tooltip position='top-center' title={disabledReason}>
        <TooltipTrigger asChild>{disabledButton}</TooltipTrigger>
      </Tooltip>
    );
  }

  return (
    <Button asChild className='shrink-0' variant='Emphasis' size='Large'>
      <NextLink href={creatorHub.dashboard.getObservabilityDataCaptureCreateUrl(universeId)}>
        {label}
      </NextLink>
    </Button>
  );
};

export default DataCaptureCreateLink;
