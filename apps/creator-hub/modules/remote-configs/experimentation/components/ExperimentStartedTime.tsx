import type { FC } from 'react';
import { Icon, Tooltip, TooltipTrigger } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import useLocale from '@modules/charts-generic/context/useLocale';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { formatLocalStartedTime } from '../utils/experimentStartedTime';

type ExperimentStartedTimeProps = {
  startedTime: Date;
  /** Also show the start date, e.g. "Started Feb 10, 07:44 UTC" rather than "Started 07:44 UTC". */
  withDate?: boolean;
};

/**
 * When the experiment started, in UTC, since results are grouped by UTC day. Hovering shows the
 * same moment in the viewer's local time.
 */
const ExperimentStartedTime: FC<ExperimentStartedTimeProps> = ({
  startedTime,
  withDate = false,
}) => {
  const locale = useLocale();
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());

  const utcTime = startedTime.toLocaleString(locale, {
    ...(withDate && { month: 'short', day: 'numeric' }),
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'UTC',
    timeZoneName: 'short',
  });
  const localTime = formatLocalStartedTime(startedTime, locale);
  const localTimeLabel = tPendingTranslation(
    'Local time: {time}',
    "Tooltip on an experiment's UTC start time, showing the same time in the viewer's time zone. {time} includes the date when it's a different day, e.g. \"Feb 9, 11:44 PM\".",
    translationKey(
      'Label.ExperimentStartedLocalTime',
      TranslationNamespace.UniverseConfigAndExperimentation,
    ),
    { time: localTime },
  );

  return (
    <Tooltip title={localTimeLabel} position='top-center'>
      <TooltipTrigger asChild>
        <span
          className='inline-flex items-center gap-xsmall text-body-medium content-muted'
          data-testid='experiment-started-time'>
          <Icon
            name={withDate ? 'icon-regular-calendar' : 'icon-regular-clock'}
            size='Small'
            aria-hidden
          />
          <span>
            {tPendingTranslation(
              'Started {time}',
              'When an experiment started, in UTC, e.g. "Started 07:44 UTC" or "Started Feb 10, 07:44 UTC".',
              translationKey(
                'Label.ExperimentStartedTime',
                TranslationNamespace.UniverseConfigAndExperimentation,
              ),
              { time: utcTime },
            )}
          </span>
        </span>
      </TooltipTrigger>
    </Tooltip>
  );
};

export default ExperimentStartedTime;
