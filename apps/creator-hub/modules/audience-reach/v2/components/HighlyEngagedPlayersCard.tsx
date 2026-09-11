import type { FC } from 'react';
import {
  AudienceReachNoticeKeyEnum,
  HighlyEngagedPlayersStatusEnum,
  type GetUniverseAudienceReachResponseHighlyEngagedPlayers,
} from '@rbx/client-core-content-api/v1';
import { getProductionCreatorHubUrl } from '@rbx/env-utils';
import { Alert, IconButton, Tooltip, TooltipTrigger } from '@rbx/foundation-ui';
import { useLocalization, useTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import ContentThresholdBar from './ContentThresholdBar';

interface HighlyEngagedPlayersCardProps {
  highlyEngagedPlayers: GetUniverseAudienceReachResponseHighlyEngagedPlayers;
  noticeKeys: AudienceReachNoticeKeyEnum[];
}

const KIDS_AND_SELECT_DOCS_URL = `${getProductionCreatorHubUrl(
  process.env.buildTarget,
)}/docs/production/publishing/kids-and-select#publishing-requirements`;

const HighlyEngagedPlayersCard: FC<HighlyEngagedPlayersCardProps> = ({
  highlyEngagedPlayers,
  noticeKeys,
}) => {
  const { locale } = useLocalization();
  const { translateWithNamespace } = useTranslation();

  const showAtRiskCallout = noticeKeys.includes(AudienceReachNoticeKeyEnum.ThresholdAtRisk);
  const thresholdDeadline = highlyEngagedPlayers.graceDeadline
    ? new Date(highlyEngagedPlayers.graceDeadline).toLocaleDateString(locale ?? 'en-us', {
        timeZone: 'UTC',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : '';

  let valueLabel: string;
  switch (highlyEngagedPlayers.status) {
    case HighlyEngagedPlayersStatusEnum.Exempt:
      valueLabel = translateWithNamespace(TranslationNamespace.AudienceReach, 'Label.Exempt');
      break;
    case HighlyEngagedPlayersStatusEnum.NotApplicable:
      valueLabel = translateWithNamespace(
        TranslationNamespace.AudienceReach,
        'Label.NotApplicable',
      );
      break;
    case HighlyEngagedPlayersStatusEnum.NotEligible:
      valueLabel = translateWithNamespace(TranslationNamespace.AudienceReach, 'Label.NotEligible');
      break;
    case HighlyEngagedPlayersStatusEnum.Eligible:
    default:
      valueLabel = translateWithNamespace(TranslationNamespace.AudienceReach, 'Label.Eligible');
      break;
  }

  return (
    <div className='flex flex-col gap-medium padding-large radius-medium stroke-standard stroke-emphasis'>
      {showAtRiskCallout ? (
        <Alert
          variant='Feedback'
          severity='Warning'
          hasCloseAffordance={false}
          primaryActionLabel={translateWithNamespace(
            TranslationNamespace.AudienceReach,
            'Action.IncreaseEngagement',
          )}
          onPrimaryAction={() => {
            window.open(KIDS_AND_SELECT_DOCS_URL, '_blank', 'noopener,noreferrer');
          }}>
          <div className='flex flex-col min-width-0 gap-xsmall'>
            <span className='text-label-medium'>
              {translateWithNamespace(
                TranslationNamespace.AudienceReach,
                'Heading.ThresholdAtRisk',
              )}
            </span>
            <span>
              {translateWithNamespace(
                TranslationNamespace.AudienceReach,
                'Description.ThresholdAtRisk',
                {
                  targetUsers: String(highlyEngagedPlayers.thresholdReset),
                  deadline: thresholdDeadline,
                },
              )}
            </span>
          </div>
        </Alert>
      ) : null}
      <div className='flex items-center wrap gap-medium'>
        <div className='flex flex-col gap-xsmall grow-1 shrink-1'>
          <span className='text-body-medium content-muted'>
            {translateWithNamespace(
              TranslationNamespace.AudienceReach,
              'Label.HighlyEngagedPlayers',
            )}
          </span>
          <div className='flex items-center gap-small'>
            <span className='text-title-large'>{valueLabel}</span>
          </div>
        </div>
      </div>
      <div className='text-body-medium content-muted'>
        {translateWithNamespace(TranslationNamespace.AudienceReach, 'Description.ContentThreshold')}
      </div>
      <ContentThresholdBar
        score={highlyEngagedPlayers.engagedPlayersCount}
        thresholdTrigger={highlyEngagedPlayers.thresholdTrigger}
        barColor={highlyEngagedPlayers.thresholdBarColor}
      />
      {highlyEngagedPlayers.updatedAt && (
        <div className='flex items-center gap-xsmall text-body-medium content-muted'>
          {translateWithNamespace(TranslationNamespace.AudienceReach, 'Label.LastUpdated', {
            date: new Date(highlyEngagedPlayers.updatedAt).toLocaleDateString(locale ?? 'en-us', {
              timeZone: 'UTC',
            }),
          })}
          <Tooltip
            position='bottom-center'
            title={translateWithNamespace(
              TranslationNamespace.AudienceReach,
              'Label.HepGraphUpdateFrequency',
            )}>
            <TooltipTrigger asChild>
              <IconButton
                icon='icon-regular-circle-i'
                variant='Utility'
                size='XSmall'
                isCircular
                ariaLabel={translateWithNamespace(
                  TranslationNamespace.AudienceReach,
                  'Label.HepGraphUpdateFrequency',
                )}
              />
            </TooltipTrigger>
          </Tooltip>
        </div>
      )}
    </div>
  );
};

export default HighlyEngagedPlayersCard;
