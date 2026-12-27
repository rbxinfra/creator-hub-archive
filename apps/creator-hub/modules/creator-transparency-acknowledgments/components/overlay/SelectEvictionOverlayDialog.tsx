import type { ReactElement } from 'react';
import { useCallback, useEffect, useMemo } from 'react';
import type { SelectGracePeriodValues } from '@rbx/client-creator-transparency-service/v1';
import {
  Alert,
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
  ProgressCircle,
} from '@rbx/foundation-ui';
import { Locale, useLocalization, useTranslation, withTranslation } from '@rbx/intl';
import { UnifiedLogger } from '@rbx/unified-logger';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { useAuthentication } from '@modules/authentication/providers';
import type { CreatorAcknowledgment } from '@modules/clients/creatorTransparency';
import CreatorDashboardEventType from '@modules/eventStream/enum/CreatorDashboardEventType';
import { eventStreamBaseUrl } from '@modules/eventStream/tracker';
import { useUniverseDetailsQuery } from '@modules/ip/license-manager/agreements/hooks/useUniverseDetailsQuery';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useModerationViolation from '../../hooks/useModerationViolation';
import getSelectEvictionLogParameters from '../../utils/getSelectEvictionLogParameters';
import getViolationDetailsUrl from '../../utils/getViolationDetailsUrl';
import ViolationDetails from './ViolationDetails';

type SelectEvictionOverlayDialogProps = {
  acknowledgment: CreatorAcknowledgment;
  values: SelectGracePeriodValues;
  onDismiss: (acknowledgment: CreatorAcknowledgment) => void;
};

const SelectEvictionOverlayDialog = ({
  acknowledgment,
  values,
  onDismiss,
}: SelectEvictionOverlayDialogProps) => {
  const { translateWithNamespace, translateWithNamespaceHTML } =
    useTranslationWrapper(useTranslation());
  const { locale } = useLocalization();
  const unifiedLogger = useMemo(
    () =>
      new UnifiedLogger({
        product: 'CreatorDashboard',
        eventBaseUrl: eventStreamBaseUrl,
      }),
    [],
  );
  const { user } = useAuthentication();
  const {
    data: violation,
    isLoading,
    error,
  } = useModerationViolation(user?.id, values.decisionEventId);
  const { data: universe } = useUniverseDetailsQuery(acknowledgment.universeId);

  const title = translateWithNamespace(
    TranslationNamespace.DashboardModeration,
    'Heading.GameHasIssue',
  );
  const okLabel = translateWithNamespace(TranslationNamespace.Controls, 'Action.OK');
  const viewDetailsLabel = translateWithNamespace(TranslationNamespace.Home, 'Label.ViewDetails');
  const detailsUrl = getViolationDetailsUrl(values.decisionEventId);

  const logParameters = useMemo(
    () => getSelectEvictionLogParameters(acknowledgment, values),
    [acknowledgment, values],
  );

  const fixByDate = useMemo(
    () =>
      acknowledgment.expiresAt &&
      new Intl.DateTimeFormat(locale ?? Locale.English, { dateStyle: 'medium' }).format(
        acknowledgment.expiresAt,
      ),
    [acknowledgment.expiresAt, locale],
  );

  useEffect(() => {
    unifiedLogger.logImpressionEvent({
      eventName: CreatorDashboardEventType.SelectEvictionAckOverlayImpression,
      parameters: logParameters,
    });
  }, [unifiedLogger, logParameters]);

  const handleDismiss = useCallback(() => {
    onDismiss(acknowledgment);
  }, [acknowledgment, onDismiss]);

  const handleViewDetailsClick = useCallback(() => {
    unifiedLogger.logClickEvent({
      eventName: CreatorDashboardEventType.SelectEvictionAckOverlayDetailClick,
      parameters: logParameters,
    });
  }, [unifiedLogger, logParameters]);

  let body: ReactElement;
  if (isLoading) {
    body = (
      <div className='flex justify-center padding-y-large'>
        <ProgressCircle
          ariaLabel={translateWithNamespace(TranslationNamespace.Creations, 'Label.Loading')}
          size='Medium'
          variant='Indeterminate'
        />
      </div>
    );
  } else if (error || !violation) {
    body = (
      <p className='text-body-medium margin-none'>
        {translateWithNamespace(TranslationNamespace.Error, 'Response.UnknownError')}
      </p>
    );
  } else {
    body = <ViolationDetails violation={violation} />;
  }

  return (
    <Dialog open size='Medium' isModal hasCloseAffordance={false}>
      <DialogContent>
        <DialogBody>
          <DialogTitle className='text-heading-small margin-none'>{title}</DialogTitle>
          {universe?.name && <p className='content-default'>{universe.name}</p>}
          {fixByDate && (
            <div className='margin-top-small'>
              <Alert variant='Feedback' severity='Warning' hasCloseAffordance={false}>
                <span>
                  {translateWithNamespaceHTML(
                    TranslationNamespace.DashboardModeration,
                    'Description.AvoidSelectRemoval',
                    [
                      {
                        opening: 'boldStart',
                        closing: 'boldEnd',
                        content: (chunks) => <strong>{chunks}</strong>,
                      },
                    ],
                    { date: fixByDate },
                  )}
                </span>
              </Alert>
            </div>
          )}
          <div className='flex flex-col gap-medium margin-top-medium'>
            {body}
            <Button
              as='a'
              href={detailsUrl}
              target='_blank'
              variant='Standard'
              size='Small'
              className='width-full'
              onClick={handleViewDetailsClick}>
              <span className='text-body-medium'>{viewDetailsLabel}</span>
            </Button>
          </div>
        </DialogBody>
        <DialogFooter>
          <div className='flex justify-end width-full'>
            <Button variant='Emphasis' type='button' onClick={handleDismiss} className='width-full'>
              {okLabel}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default withTranslation(SelectEvictionOverlayDialog, [
  TranslationNamespace.Home,
  TranslationNamespace.DashboardModeration,
  TranslationNamespace.Controls,
  TranslationNamespace.Creations,
  TranslationNamespace.Error,
]);
