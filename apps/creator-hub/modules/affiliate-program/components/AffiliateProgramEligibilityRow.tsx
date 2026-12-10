import type { FunctionComponent } from 'react';
import React, { useMemo } from 'react';
import { useTranslation } from '@rbx/intl';
import { Typography } from '@rbx/ui';
import EligibilityRow, { EligibilityStatus } from '@modules/eligibility/components/EligibilityRow';
import type { EligibilityCheckType } from '../constants/AffiliateProgramChecksConstants';
import { EligibilityCheckIntlKeys } from '../constants/AffiliateProgramChecksConstants';

export interface AffiliateProgramEligibilityRowProps {
  eligibilityCheckType: EligibilityCheckType;
  status: EligibilityStatus;
  verifyLink?: () => void;
  isOpenInNewLink?: boolean;
  isCardComponent?: boolean;
}

const AffiliateProgramEligibilityRow: FunctionComponent<AffiliateProgramEligibilityRowProps> = ({
  eligibilityCheckType,
  status,
  verifyLink,
  isOpenInNewLink,
  isCardComponent = false,
}) => {
  const { translate } = useTranslation();
  const isVerified = useMemo(() => status === EligibilityStatus.Completed, [status]);

  const {
    title,
    titleShort,
    description,
    descriptionShort,
    buttonText,
    buttonTextFallback,
    buttonTextVerified,
    linkIconPosition,
  } = EligibilityCheckIntlKeys[eligibilityCheckType];

  const showButton =
    (!isVerified && verifyLink !== undefined) || (isVerified && buttonTextVerified !== undefined);

  const buttonKey = isVerified && buttonTextVerified ? buttonTextVerified : buttonText;
  const buttonLabel =
    translate(buttonKey) ||
    (buttonKey === buttonText && buttonTextFallback ? translate(buttonTextFallback) : '');

  return (
    <EligibilityRow
      key={eligibilityCheckType}
      headerText={translate(isCardComponent ? titleShort : title)}
      descriptionText={
        <Typography variant='body2' color='inherit'>
          {translate(isCardComponent ? descriptionShort : description)}
        </Typography>
      }
      status={status}
      linkText={showButton ? buttonLabel : undefined}
      onClickLink={showButton ? verifyLink : undefined}
      isLowerCaseLink
      linkIconPosition={linkIconPosition}
      isOpenInNewLink={isOpenInNewLink === true}
      buttonSize={isCardComponent ? 'small' : 'medium'}
      buttonStyle={{ marginLeft: isCardComponent ? '12px' : '24px', alignSelf: 'center' }}
    />
  );
};

export default AffiliateProgramEligibilityRow;
