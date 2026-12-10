import { useCallback, useEffect, useMemo } from 'react';
import type { SelectGracePeriodValues } from '@rbx/client-creator-transparency-service/v1';
import { Alert } from '@rbx/foundation-ui';
import { useLocalization, useTranslation, withTranslation } from '@rbx/intl';
import { UnifiedLogger } from '@rbx/unified-logger';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import type { CreatorAcknowledgment } from '@modules/clients/creatorTransparency';
import CreatorDashboardEventType from '@modules/eventStream/enum/CreatorDashboardEventType';
import { eventStreamBaseUrl } from '@modules/eventStream/tracker';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import getSelectEvictionLogParameters from '../../utils/getSelectEvictionLogParameters';
import getViolationDetailsUrl from '../../utils/getViolationDetailsUrl';

export const EXPIRATION_DATE_FORMAT_OPTIONS = {
  weekday: 'long',
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
} as const satisfies Intl.DateTimeFormatOptions;

const getExpirationDateLabel = (
  expiresAt: Date | undefined,
  locale: string | undefined,
): string => {
  if (!(expiresAt instanceof Date) || Number.isNaN(expiresAt.getTime())) {
    return '';
  }
  return new Intl.DateTimeFormat(locale, EXPIRATION_DATE_FORMAT_OPTIONS).format(expiresAt);
};

type SelectEvictionBannerProps = {
  acknowledgment: CreatorAcknowledgment;
  values: SelectGracePeriodValues;
  onDismiss: (acknowledgment: CreatorAcknowledgment) => void;
};

const SelectEvictionBanner = ({ acknowledgment, values, onDismiss }: SelectEvictionBannerProps) => {
  const { locale } = useLocalization();
  const { translateWithNamespace, translateWithNamespaceHTML } =
    useTranslationWrapper(useTranslation());
  const unifiedLogger = useMemo(
    () =>
      new UnifiedLogger({
        product: 'CreatorDashboard',
        eventBaseUrl: eventStreamBaseUrl,
      }),
    [],
  );
  const expirationDate = useMemo(
    () => getExpirationDateLabel(acknowledgment.expiresAt, locale ?? undefined),
    [acknowledgment.expiresAt, locale],
  );
  const logParameters = useMemo(
    () => getSelectEvictionLogParameters(acknowledgment, values),
    [acknowledgment, values],
  );
  useEffect(() => {
    unifiedLogger.logImpressionEvent({
      eventName: CreatorDashboardEventType.SelectEvictionAckBannerImpression,
      parameters: logParameters,
    });
  }, [unifiedLogger, logParameters]);

  const handleDismiss = useCallback(() => {
    onDismiss(acknowledgment);
  }, [acknowledgment, onDismiss]);

  const handleViewDetailsClick = useCallback(() => {
    unifiedLogger.logClickEvent({
      eventName: CreatorDashboardEventType.SelectEvictionAckBannerDetailClick,
      parameters: logParameters,
    });
  }, [unifiedLogger, logParameters]);

  const message = translateWithNamespaceHTML(
    TranslationNamespace.DashboardModeration,
    'Description.SelectFixNeeded',
    [
      {
        opening: 'boldStart',
        closing: 'boldEnd',
        content: (chunks) => <strong>{chunks}</strong>,
      },
    ],
    { date: expirationDate },
  );
  const viewDetailsLabel = translateWithNamespace(TranslationNamespace.Home, 'Label.ViewDetails');
  const dismissLabel = translateWithNamespace(TranslationNamespace.Controls, 'Action.Close');

  return (
    <Alert
      variant='Feedback'
      severity='Warning'
      // Alert is designed weirdly. I would have just liked to use primaryActionHref, but this doesn't allow target='_blank',
      // so we have to use primaryActionLinkTarget instead. The text is still somehow sourced from primaryActionLabel, though.
      primaryActionLabel={viewDetailsLabel}
      onPrimaryAction={handleViewDetailsClick}
      primaryActionLinkTarget={
        <a href={getViolationDetailsUrl(values.decisionEventId)} target='_blank'>
          {viewDetailsLabel}
        </a>
      }
      closeLabel={dismissLabel}
      onDismiss={handleDismiss}>
      <span>{message}</span>
    </Alert>
  );
};

export default withTranslation(SelectEvictionBanner, [
  TranslationNamespace.Home,
  TranslationNamespace.DashboardModeration,
  TranslationNamespace.Controls,
]);
