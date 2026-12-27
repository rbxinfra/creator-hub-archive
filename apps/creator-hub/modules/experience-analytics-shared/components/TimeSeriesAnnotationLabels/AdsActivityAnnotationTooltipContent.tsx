import type { FC } from 'react';
import { Skeleton } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import type { TPendingTranslationFunction } from '@modules/analytics-translations/types';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { useAuthentication } from '@modules/authentication/providers';
import type { TimeSeriesAnnotation } from '@modules/charts-generic/charts/types/Annotations';
import ChartResourceType from '@modules/charts-generic/enums/ChartResourceType';
import { AdsActivityEventType } from '@modules/clients/analytics/annotations/adsActivityAnnotations';
import type { AnnotationType } from '@modules/clients/analytics/annotations/annotations';
import type { CampaignCreativePreview } from '@modules/clients/analytics/annotations/campaignCreatives';
import { Link } from '@modules/miscellaneous/components';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { getAdsCampaignDetailsUrl } from '@modules/miscellaneous/urls/www';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import useChartResourceProvider from '../../hooks/useChartResourceProvider';
import RecordedCampaignAds from './RecordedCampaignAds';
import useCampaignNameQuery from './useCampaignNameQuery';

const getActivityLabel = (
  eventType: AdsActivityEventType,
  tPendingTranslation: TPendingTranslationFunction,
): string => {
  switch (eventType) {
    case AdsActivityEventType.CampaignStarted:
      return tPendingTranslation(
        'Campaign started',
        'Ads activity chart tooltip describing a scheduled boundary for a campaign to start',
        translationKey('Label.AdsActivity.CampaignStarted', TranslationNamespace.Analytics),
      );
    case AdsActivityEventType.CampaignPaused:
      return tPendingTranslation(
        'Campaign paused',
        'Ads activity chart tooltip describing a control or history action; it does not imply ad delivery or expose actors or budget details',
        translationKey('Label.AdsActivity.CampaignPaused', TranslationNamespace.Analytics),
      );
    case AdsActivityEventType.CampaignResumed:
      return tPendingTranslation(
        'Campaign resumed',
        'Ads activity chart tooltip describing a control or history action; it does not imply ad delivery or expose actors or budget details',
        translationKey('Label.AdsActivity.CampaignResumed', TranslationNamespace.Analytics),
      );
    case AdsActivityEventType.CampaignInsufficientCreditPaused:
      return tPendingTranslation(
        'Campaign paused: insufficient ad credit',
        'Ads activity chart tooltip describing a control or history action; it does not imply ad delivery or expose actors or budget details',
        translationKey(
          'Label.AdsActivity.CampaignInsufficientCreditPaused',
          TranslationNamespace.Analytics,
        ),
      );
    case AdsActivityEventType.CampaignScheduledEndReached:
      return tPendingTranslation(
        'Campaign ended',
        'Ads activity chart tooltip describing the scheduled boundary for a campaign to end',
        translationKey(
          'Label.AdsActivity.CampaignScheduledEndReached',
          TranslationNamespace.Analytics,
        ),
      );
    default: {
      const exhaustiveCheck: never = eventType;
      throw new Error(`Unsupported Ads activity action: ${String(exhaustiveCheck)}`);
    }
  }
};

export type ScopedCampaignPreview = {
  scope: string;
  preview: CampaignCreativePreview;
};

const AdsActivityAnnotationTooltipContent: FC<{
  annotation: Extract<TimeSeriesAnnotation, { type: AnnotationType.AdsActivity }>;
  campaignPreview?: ScopedCampaignPreview;
}> = ({ annotation, campaignPreview }) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { user } = useAuthentication();
  const currentGroup = useCurrentGroup();
  const resourceProvider = useChartResourceProvider(ChartResourceType.Universe);
  const universeId = resourceProvider?.getChartResource().id;
  const scope = `${user?.id ?? 'unknown'}:${currentGroup?.id ?? 'personal'}:${universeId ?? 'unknown'}`;
  const campaign = useCampaignNameQuery(scope, annotation.campaignId, universeId);
  const name = campaign.data ?? annotation.campaignId;
  const showAds =
    annotation.eventType === AdsActivityEventType.CampaignStarted ||
    annotation.eventType === AdsActivityEventType.CampaignResumed;
  return (
    <div
      className='flex items-center gap-small padding-xsmall text-caption-medium max-width-[240px] [box-sizing:border-box] [white-space:normal] [overflow-wrap:anywhere]'
      data-testid='ads-activity-tooltip-content'>
      {showAds && (
        <div className='shrink-0 [&:empty]:hidden' data-testid='ads-activity-gallery'>
          <RecordedCampaignAds
            key={`${scope}:${annotation.campaignId}`}
            campaignId={annotation.campaignId}
            scope={scope}
            fallback={campaignPreview?.scope === scope ? campaignPreview.preview : undefined}
          />
        </div>
      )}
      {campaign.isLoading ? (
        <div aria-busy='true' data-testid='campaign-name-loading'>
          <Skeleton variant='Text' width={130} />
        </div>
      ) : (
        <div className='min-width-0 max-width-[140px]'>
          <Link
            href={getAdsCampaignDetailsUrl(annotation.campaignId, universeId)}
            target='_blank'
            rel='noopener noreferrer'
            color='inherit'
            display='block'
            underline='always'
            title={name}
            className='block max-width-full text-no-wrap text-truncate-end'>
            {name}
          </Link>
          <div>{getActivityLabel(annotation.eventType, tPendingTranslation)}</div>
        </div>
      )}
    </div>
  );
};

export default AdsActivityAnnotationTooltipContent;
