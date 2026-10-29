import { useState } from 'react';
import { Alert } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { useInterval } from '@rbx/react-utilities';
import { Grid } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { getHoursLeftInUtcDay } from '../../utils/experimentProperties';

const NOW_REFRESH_INTERVAL_MS = 60 * 1000;
// Day 1 counts as partial when less than this many hours of the start's UTC day are left.
const PARTIAL_FIRST_DAY_MAX_HOURS = 3;

type PartialFirstDayBannerProps = {
  // null means "Start now".
  scheduledAt: Date | null;
};

const PartialFirstDayBanner = ({ scheduledAt }: PartialFirstDayBannerProps) => {
  const { translate } = useTranslationWrapper(useTranslation());
  // "Start now" starts on submit, so keep the current time fresh while the step is open.
  const [now, setNow] = useState(() => new Date());
  useInterval(() => setNow(new Date()), NOW_REFRESH_INTERVAL_MS);

  const hoursLeft = getHoursLeftInUtcDay(scheduledAt ?? now);
  // An invalid scheduled date gives NaN, which shows nothing.
  if (Number.isNaN(hoursLeft) || hoursLeft >= PARTIAL_FIRST_DAY_MAX_HOURS) {
    return null;
  }

  const roundedHours = Math.round(hoursLeft);
  let title;
  if (hoursLeft < 1) {
    title = translate(
      translationKey(
        'Title.ExperimentCreation.PartialFirstDayLessThanHour',
        TranslationNamespace.UniverseConfigAndExperimentation,
      ),
    );
  } else if (roundedHours === 1) {
    title = translate(
      translationKey(
        'Title.ExperimentCreation.PartialFirstDayOneHour',
        TranslationNamespace.UniverseConfigAndExperimentation,
      ),
    );
  } else {
    title = translate(
      translationKey(
        'Title.ExperimentCreation.PartialFirstDayHours',
        TranslationNamespace.UniverseConfigAndExperimentation,
      ),
      { hours: String(roundedHours) },
    );
  }

  // Alert rather than Banner: Banner caps its description width and truncates the title, while
  // this notice spans the step like the scheduling alert below it.
  return (
    <Grid item>
      <Alert severity='Info' variant='Feedback' hasCloseAffordance={false}>
        <div className='flex flex-col gap-xxsmall'>
          <span className='text-title-medium'>{title}</span>
          <span className='text-body-medium'>
            {translate(
              translationKey(
                'Description.ExperimentCreation.PartialFirstDay',
                TranslationNamespace.UniverseConfigAndExperimentation,
              ),
            )}
          </span>
        </div>
      </Alert>
    </Grid>
  );
};

export default PartialFirstDayBanner;
