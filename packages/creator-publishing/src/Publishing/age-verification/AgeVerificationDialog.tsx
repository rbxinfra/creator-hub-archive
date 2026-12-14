import React, { type FunctionComponent } from 'react';
import { Dialog, DialogBody, DialogContent, DialogTitle } from '@rbx/foundation-ui';
import { Translate, useTranslationWithNamespace } from '@rbx/intl';
import AgeVerificationChallengeLayer from './AgeVerificationChallengeLayer';
import FacialAgeEstimation, { type TFacialAgeEstimationProps } from './FacialAgeEstimation';

export type TAgeVerificationDialogProps = TFacialAgeEstimationProps & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

const PublishingNamespace = 'CreatorDashboard.Publishing';

const AgeVerificationDialog: FunctionComponent<TAgeVerificationDialogProps> = ({
  open,
  onOpenChange,
  verificationMethod,
  ...ageVerificationProps
}) => {
  const { translate } = useTranslationWithNamespace(PublishingNamespace);
  const headingKey =
    verificationMethod === 'id'
      ? 'Heading.VerifyIdentityToReachMorePlayers'
      : 'Heading.FacialAgeEstimation';

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={onOpenChange}
        size='Large'
        isModal
        hasCloseAffordance
        closeLabel={translate('Action.Close')}>
        <DialogContent className='width-full'>
          <DialogBody>
            <DialogTitle hidden>
              <Translate namespace={PublishingNamespace} translationKey={headingKey} />
            </DialogTitle>
            <FacialAgeEstimation
              {...ageVerificationProps}
              verificationMethod={verificationMethod}
              variant='Dialog'
            />
          </DialogBody>
        </DialogContent>
      </Dialog>
      {open && <AgeVerificationChallengeLayer title={translate(headingKey)} />}
    </>
  );
};

export default AgeVerificationDialog;
