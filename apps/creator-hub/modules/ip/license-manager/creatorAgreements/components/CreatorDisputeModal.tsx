import type { FunctionComponent } from 'react';
import { useState, useEffect, useId } from 'react';
import { DisputeReason, LicenseType } from '@rbx/client-content-licensing-api/v1';
import {
  Button,
  Checkbox,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
  Radio,
  RadioGroup,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { Stepper, Step, StepLabel, FormControlLabel, FormHelperText, Link } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { foundationRadioLabel } from '../../agreements/utils/foundationRadioLabel';
import { FAIR_USE_HREF } from '../../urls';
import {
  LicenseManagerClickEvent,
  LicenseManagerImpressionEvent,
  useLicenseManagerLogger,
} from '../../utils/logger';
import useCreatorDisputeModalStyles from './CreatorDisputeModal.styles';

const DISPUTE_REASON_FROM_RADIO_VALUE: Record<string, DisputeReason> = {
  [DisputeReason.IPNotUsed]: DisputeReason.IPNotUsed,
  [DisputeReason.FairUse]: DisputeReason.FairUse,
  [DisputeReason.IPRemoved]: DisputeReason.IPRemoved,
};

function disputeReasonFromRadioValue(value: string): DisputeReason | undefined {
  return DISPUTE_REASON_FROM_RADIO_VALUE[value];
}

enum Steps {
  ReasonForDispute = 0,
  LegalAgreements = 1,
}

interface CreatorDisputeModalProps {
  agreementId: string;
  isOpen: boolean;
  licenseType: LicenseType | undefined;
  showConfirmation: boolean;
  closeModal: () => void;
  submitDispute: (reason: DisputeReason) => void;
  isSubmitting?: boolean;
}

const CreatorDisputeModal: FunctionComponent<CreatorDisputeModalProps> = ({
  agreementId,
  isOpen,
  licenseType,
  showConfirmation,
  closeModal,
  submitDispute,
  isSubmitting = false,
}) => {
  const translation = useTranslation();
  const { translate, translateHTML } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const { classes } = useCreatorDisputeModalStyles();
  const { logEvent } = useLicenseManagerLogger();
  const rightsholderCheckboxLabelId = useId();
  const fraudulentCheckboxLabelId = useId();

  const [isConfirmed, setIsConfirmed] = useState<boolean>(false);
  const [activeStep, setActiveStep] = useState<Steps>(Steps.ReasonForDispute);
  const [reason, setReason] = useState<DisputeReason | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isRightsholderChecked, setIsRightsholderChecked] = useState<boolean>(false);
  const [isFradulentChecked, setIsFradulentChecked] = useState<boolean>(false);

  // Handles the next and submit actions on the Submit Dispute Modal
  const onNext = () => {
    if (activeStep === Steps.ReasonForDispute && !reason) {
      setError('Label.ErrorNoDisputeReasonSelected');
      return;
    }
    if (activeStep === Steps.LegalAgreements && (!isRightsholderChecked || !isFradulentChecked)) {
      setError('Label.ErrorCheckboxesNotChecked');
      return;
    }
    if (activeStep === Steps.LegalAgreements && reason) {
      submitDispute(reason);
      closeModal();
    } else {
      logEvent(
        LicenseManagerImpressionEvent.CreatorAgreementDetailsPageDisputeStepAcknowledgeTermsImpressionEvent,
        {
          agreementId,
        },
      );

      setActiveStep(activeStep + 1);
    }
  };

  // Handles the prev action on the Submit Dispute modal
  const onPrev = () => {
    logEvent(
      LicenseManagerImpressionEvent.CreatorAgreementDetailsPageDisputeStepSelectReasonImpressionEvent,
      {
        agreementId,
      },
    );

    setError(null);
    setActiveStep(activeStep - 1);
  };

  // Handles the cancel action on the Submit Dispute modal
  const onCancelDispute = () => {
    logEvent(LicenseManagerClickEvent.CreatorAgreementDetailsPageCloseDisputeModalClickEvent, {
      agreementId,
      activeStep: Steps[activeStep],
    });

    closeModal();
    setError(null);
    setReason(null);
    setIsRightsholderChecked(false);
    setIsFradulentChecked(false);
    setActiveStep(Steps.ReasonForDispute);
    setIsConfirmed(false);
  };

  const handleRadioChange = (selectedReason: DisputeReason | null) => {
    setError(null);
    setReason(selectedReason);
  };

  const handleRightsholderCheckboxChange = (isChecked: boolean) => {
    if (isChecked && isFradulentChecked) {
      setError(null);
    }
    setIsRightsholderChecked(isChecked);
  };

  const handleFradulentCheckboxChange = (isChecked: boolean) => {
    if (isChecked && isRightsholderChecked) {
      setError(null);
    }
    setIsFradulentChecked(isChecked);
  };

  const renderMainContent = () => (
    <Dialog open={isOpen} size='Large' isModal hasCloseAffordance={false}>
      <DialogContent>
        <DialogTitle className='margin-none margin-left-small padding-top-xlarge padding-left-medium text-heading-small'>
          {translate('Heading.DisputeLicenseOffer')}
        </DialogTitle>
        <DialogBody className='min-height-[350px]'>
          <Stepper activeStep={activeStep} className={classes.stepper}>
            <Step>
              <StepLabel>{translate('Label.ReasonForDispute')}</StepLabel>
            </Step>
            <Step>
              <StepLabel>{translate('Label.LegalAgreements')}</StepLabel>
            </Step>
          </Stepper>
          {activeStep === Steps.ReasonForDispute && (
            <RadioGroup
              className={classes.stepContent}
              value={reason ?? ''}
              onValueChange={(value) => {
                const next = disputeReasonFromRadioValue(value);
                handleRadioChange(next ?? null);
              }}
              size='Medium'>
              <div className={classes.option}>
                <Radio
                  value={DisputeReason.IPNotUsed}
                  label={foundationRadioLabel(
                    <>
                      <div className='text-body-large content-emphasis'>
                        {tPendingTranslation(
                          'My creation does not use this IP',
                          'Dispute reason when a creation does not use IP.',
                          translationKey(
                            'Label.DisputeReasonNotUsingIP',
                            TranslationNamespace.AgreementsManager,
                          ),
                        )}
                      </div>
                      <div className='text-body-medium content-muted'>
                        {translate('Label.DisputeReasonNotUsingIPSupport')}
                      </div>
                    </>,
                  )}
                />
              </div>
              <div className={classes.option}>
                <Radio
                  value={DisputeReason.FairUse}
                  label={foundationRadioLabel(
                    <>
                      <div className='text-body-large content-emphasis'>
                        {tPendingTranslation(
                          'My use of the content is authorized',
                          'Dispute reason for authorized use of licensed content.',
                          translationKey(
                            'Label.DisputeReasonFairUse',
                            TranslationNamespace.AgreementsManager,
                          ),
                        )}
                      </div>
                      <div className='text-body-medium content-muted'>
                        {translateHTML('Label.DisputeReasonFairUseSupport', [
                          {
                            opening: 'linkStart',
                            closing: 'linkEnd',
                            content(chunks) {
                              return (
                                <Link href={FAIR_USE_HREF} target='_blank'>
                                  {chunks}
                                </Link>
                              );
                            },
                          },
                        ])}
                      </div>
                    </>,
                  )}
                />
              </div>
              {licenseType !== LicenseType.MarketplaceSale &&
                licenseType !== LicenseType.InternalLicense && (
                  <div className={classes.option}>
                    <Radio
                      value={DisputeReason.IPRemoved}
                      label={foundationRadioLabel(
                        <>
                          <div className='text-body-large content-emphasis'>
                            {translate('Label.DisputeReasonIPRemoved')}
                          </div>
                          <div className='text-body-medium content-muted'>
                            {translate('Label.DisputeReasonIPRemovedSupport')}
                          </div>
                        </>,
                      )}
                    />
                  </div>
                )}
            </RadioGroup>
          )}
          {activeStep === Steps.LegalAgreements && (
            <div className={`${classes.legalAgreementsStepContent} flex flex-col gap-medium`}>
              <FormControlLabel
                classes={{ root: classes.disputeCheckboxFormLabel }}
                control={
                  <span className={classes.disputeCheckboxControlSlot}>
                    <Checkbox
                      isChecked={isRightsholderChecked}
                      color='primary'
                      size='Small'
                      placement='Start'
                      aria-labelledby={rightsholderCheckboxLabelId}
                      onCheckedChange={(value) => handleRightsholderCheckboxChange(value === true)}
                      data-testid='rightsholder-checkbox'
                    />
                  </span>
                }
                label={
                  <span
                    id={rightsholderCheckboxLabelId}
                    className='text-body-large content-emphasis'>
                    {tPendingTranslation(
                      'I understand that the rights holder will be able to review my dispute including my username or group name and reason for dispute. If the rights holder disagrees with the dispute, they may choose to submit a takedown notice or take legal action against me.',
                      'Acknowledgment that rights holders can review creator disputes.',
                      translationKey(
                        'Label.IUnderstandRightsholderReviews',
                        TranslationNamespace.AgreementsManager,
                      ),
                    )}
                  </span>
                }
              />
              <FormControlLabel
                classes={{ root: classes.disputeCheckboxFormLabel }}
                control={
                  <span className={classes.disputeCheckboxControlSlot}>
                    <Checkbox
                      isChecked={isFradulentChecked}
                      color='primary'
                      size='Small'
                      placement='Start'
                      aria-labelledby={fraudulentCheckboxLabelId}
                      onCheckedChange={(value) => handleFradulentCheckboxChange(value === true)}
                      data-testid='fradulent-checkbox'
                    />
                  </span>
                }
                label={
                  <span id={fraudulentCheckboxLabelId} className='text-body-large content-emphasis'>
                    {tPendingTranslation(
                      'I understand that submitting abusive disputes is against Roblox terms and policies.',
                      'Acknowledgment that abusive disputes violate Roblox policies.',
                      translationKey(
                        'Label.IUnderstandFradulentDisputes',
                        TranslationNamespace.AgreementsManager,
                      ),
                    )}
                  </span>
                }
              />
            </div>
          )}
          {error && (
            <FormHelperText className={classes.error} error>
              {translate(error)}
            </FormHelperText>
          )}
        </DialogBody>
        <DialogFooter className='flex flex-col gap-small'>
          <div className='flex flex-row justify-between items-center width-full'>
            <Button
              size='Large'
              variant='Standard'
              type='button'
              onClick={onCancelDispute}
              isDisabled={isSubmitting}>
              {translate('Action.Cancel')}
            </Button>
            <div className='flex flex-row gap-small'>
              {activeStep === Steps.LegalAgreements && (
                <Button
                  size='Large'
                  variant='Standard'
                  type='button'
                  onClick={onPrev}
                  isDisabled={isSubmitting}>
                  {translate('Action.Back')}
                </Button>
              )}
              <Button
                size='Large'
                variant='Emphasis'
                type='button'
                onClick={onNext}
                isDisabled={isSubmitting}
                isLoading={isSubmitting}>
                {activeStep === Steps.ReasonForDispute
                  ? translate('Action.Next')
                  : translate('Action.Dispute')}
              </Button>
            </div>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  // Handles the cancel action on the Confirm Final Dispute modal
  const onCancelConfirmation = () => {
    setIsConfirmed(false);
    closeModal();
  };

  // Handles the continue action on the Confirm Final Dispute modal
  const handleContinueConfirmation = () => {
    setIsConfirmed(true);
  };

  const renderConfirmationModal = () => (
    <Dialog open={isOpen && !isConfirmed} size='Medium' isModal hasCloseAffordance={false}>
      <DialogContent>
        <DialogBody className='flex flex-col gap-y-xsmall'>
          <DialogTitle className='text-heading-small margin-y-none padding-bottom-xsmall'>
            {translate('Heading.AreYouSure')}
          </DialogTitle>
          <span className='text-body-medium content-muted margin-none'>
            {tPendingTranslation(
              'This is the final dispute action you can take on this license offer. If the rights holder disagrees with the dispute, they may choose to submit a takedown notice or take legal action against you.',
              'Warning shown before a creator’s final dispute.',
              translationKey(
                'Description.FinalDisputeInfo',
                TranslationNamespace.AgreementsManager,
              ),
            )}
          </span>
        </DialogBody>
        <DialogFooter className='flex flex-col gap-small'>
          <div className='flex flex-row justify-between items-center width-full'>
            <Button
              size='Large'
              variant='Standard'
              onClick={onCancelConfirmation}
              isDisabled={isSubmitting}>
              {translate('Action.Cancel')}
            </Button>
            <Button
              size='Large'
              variant='Emphasis'
              onClick={handleContinueConfirmation}
              isDisabled={isSubmitting}>
              {translate('Action.Continue')}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );

  useEffect(() => {
    if (isOpen) {
      if (showConfirmation && !isConfirmed) {
        logEvent(
          LicenseManagerImpressionEvent.CreatorAgreementDetailsPageMaxDisputeConfirmationModalImpressionEvent,
          {
            agreementId,
          },
        );
      } else {
        logEvent(
          LicenseManagerImpressionEvent.CreatorAgreementDetailsPageDisputeStepSelectReasonImpressionEvent,
          {
            agreementId,
          },
        );
      }
    }
  }, [agreementId, isOpen, isConfirmed, showConfirmation, logEvent]);

  if (showConfirmation && !isConfirmed) {
    if (isOpen) {
      return renderConfirmationModal();
    }
    // Prevent visual flash of main content when cancel is selected
    return null;
  }

  return renderMainContent();
};

export default CreatorDisputeModal;
