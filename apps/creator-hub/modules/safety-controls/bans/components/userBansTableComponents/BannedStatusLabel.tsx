import React from 'react';
import { useTranslation } from '@rbx/intl';
import { Label } from '@rbx/ui';
import { ONE_DAY_IN_SECONDS, ONE_HOUR_IN_SECONDS } from '../../constants/userBansConstants';
import { parseDurationSeconds } from '../../utils/userBansDataUtils';

type BannedStatusLabelProps = {
  active: boolean;
  duration: string | undefined;
  startTime: Date;
};

// This component currently assumes statuses are one of: Expired, Permanent or Non-Permanent Active.
// If unbans are added, the logic will need to be updated to handle that case.
const BannedStatusLabel = ({ active, duration, startTime }: BannedStatusLabelProps) => {
  const { translate } = useTranslation();

  const expiredLabelComponent = <Label labelText={translate('Label.Expired')} severity='success' />;
  if (!active) {
    return expiredLabelComponent;
  }
  const durationSeconds = parseDurationSeconds(duration);
  if (durationSeconds === undefined) {
    return <Label labelText={translate('Label.Permanent')} severity='error' />;
  }

  // oxlint-disable-next-line react/purity -- pre-existing; surfaced by the Open Cloud client migration touching this file
  const currentDate = new Date();
  const banExpiryDate = new Date(startTime.getTime());
  banExpiryDate.setSeconds(banExpiryDate.getSeconds() + durationSeconds);

  const banRemainingSeconds = Math.floor((banExpiryDate.getTime() - currentDate.getTime()) / 1000);

  let banDurationRemainingLabel;
  if (banRemainingSeconds > ONE_DAY_IN_SECONDS) {
    const daysRemaining = Math.floor(banRemainingSeconds / ONE_DAY_IN_SECONDS);
    // TODO: For Label.XDaysLeft, add ICU Syntax Pluralization support
    banDurationRemainingLabel = translate(
      daysRemaining === 1 ? 'Label.OneDayLeft' : 'Label.XDaysLeft',
      {
        daysLeft: daysRemaining.toString(),
      },
    );
  } else if (banRemainingSeconds > ONE_HOUR_IN_SECONDS) {
    const hoursRemaining = Math.floor(banRemainingSeconds / ONE_HOUR_IN_SECONDS);
    // TODO: For Label.XHoursLeft, add ICU Syntax Pluralization support
    banDurationRemainingLabel = translate(
      hoursRemaining === 1 ? 'Label.OneHourLeft' : 'Label.XHoursLeft',
      {
        hoursLeft: hoursRemaining.toString(),
      },
    );
  } else if (banRemainingSeconds > 0) {
    banDurationRemainingLabel = translate('Label.LessThanOneHourLeft');
  } else {
    return expiredLabelComponent;
  }

  return <Label labelText={banDurationRemainingLabel} severity='warning' />;
};

export default BannedStatusLabel;
