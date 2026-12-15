import type { FunctionComponent } from 'react';
import React, { useCallback } from 'react';
import { useTranslation } from '@rbx/intl';
import { RadioGroup, FormControlLabel, Radio } from '@rbx/ui';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import UnsubscribeScope from './UnsubscribeScope';

interface UnsubscribeFormProps {
  onChange: (unsubscribePreference: UnsubscribeScope) => void;
  unsubscribeScope: UnsubscribeScope;
  notificationType: string;
}

const UnsubscribeForm: FunctionComponent<React.PropsWithChildren<UnsubscribeFormProps>> = ({
  onChange,
  unsubscribeScope,
  notificationType,
}) => {
  const { translate } = useTranslation();
  const handleUnsubscribePreferenceChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const { value } = event.target;
      if (isValidEnumValue(UnsubscribeScope, value)) {
        onChange(value);
      }
    },
    [onChange],
  );

  const unsubscribeEventLabel =
    translate(`Description.UnsubscribeFrom${notificationType}`) ||
    translate('Label.StopReceivingEmailNotificationsTypeV2', {
      eventType: translate(`Label.NotificationType${notificationType}`),
    });

  return (
    <RadioGroup value={unsubscribeScope} onChange={handleUnsubscribePreferenceChange}>
      <FormControlLabel
        value={UnsubscribeScope.Event}
        control={<Radio aria-label={unsubscribeEventLabel} />}
        label={unsubscribeEventLabel}
      />
      <FormControlLabel
        value={UnsubscribeScope.All}
        control={<Radio aria-label={translate('Label.StopReceivingAllEmailNotificationsV2')} />}
        label={translate('Label.StopReceivingAllEmailNotificationsV2')}
      />
    </RadioGroup>
  );
};

export default UnsubscribeForm;
