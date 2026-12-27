import type { FunctionComponent } from 'react';
import { useState, useCallback, useId } from 'react';
import type { LicenseResponse } from '@rbx/client-content-licensing-api/v1';
import { Checkbox } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { Button, FormControlLabel, FormHelperText, Grid, Typography } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import LinkButton from '@modules/ip/components/LinkButton';
import GuidelinesAndRestrictionsSummaryModal from '@modules/ip/license-manager/components/GuidelinesAndRestrictionsSummaryModal';
import {
  LicenseManagerImpressionEvent,
  useLicenseManagerLoggerLogOnce,
} from '@modules/ip/license-manager/utils/logger';
import { Flex } from '@modules/miscellaneous/components/Flex';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useApplyToLicenseContainerStyles from '../containers/ApplyToLicenseContainer.styles';
import LegacyLicenseTermsSummary from './LegacyLicenseTermsSummary';
import LicenseTermsSummary from './LicenseTermsSummary';

export interface ReviewTermsState {
  isConsentChecked: boolean;
  isGuidelinesAndRestrictionsReviewed: boolean;
  isGuidelinesAndRestrictionsChecked: boolean;
}

interface ReviewTermsStepProps {
  license: LicenseResponse;
  reviewTermsState: ReviewTermsState;
  setReviewTermsState: (state: ReviewTermsState) => void;
  useV2LicenseTerms: boolean;
  onNext: () => void;
  onPrev: () => void;
  onCancel: () => void;
}

/** A component that displays a step in the request license flow where the user reviews the terms of the license. */
const ReviewTermsStep: FunctionComponent<ReviewTermsStepProps> = ({
  license,
  reviewTermsState,
  setReviewTermsState,
  useV2LicenseTerms,
  onNext,
  onPrev,
  onCancel,
}) => {
  const translation = useTranslation();
  const { translate, translateHTML, translateWithNamespace } = translation;
  const { tPendingHtmlTranslation, tPendingTranslation } = useTranslationWrapper(translation);
  const { classes } = useApplyToLicenseContainerStyles();
  const guidelinesCheckboxLabelId = useId();
  const consentCheckboxLabelId = useId();

  const { logOnce } = useLicenseManagerLoggerLogOnce();
  logOnce(LicenseManagerImpressionEvent.AcknowledgeTermsStepImpressionEvent);

  const [internalState, setInternalState] = useState<ReviewTermsState>(reviewTermsState);
  const [checkboxErrorMessage, setCheckboxErrorMessage] = useState<string | null>(null);
  const [guidelinesAndRestrictionsErrorMessage, setGuidelinesAndRestrictionsErrorMessage] =
    useState<string | null>(null);
  const [isGuidelinesAndRestrictionsModalOpen, setIsGuidelinesAndRestrictionsModalOpen] =
    useState(false);

  const onClickNext = useCallback(() => {
    const {
      isGuidelinesAndRestrictionsReviewed,
      isGuidelinesAndRestrictionsChecked,
      isConsentChecked,
    } = internalState;
    if (!isGuidelinesAndRestrictionsReviewed) {
      setGuidelinesAndRestrictionsErrorMessage(
        translate('Label.ErrorGuidelinesAndRestrictionsNotReviewed'),
      );
    }
    if (!isGuidelinesAndRestrictionsChecked || !isConsentChecked) {
      setCheckboxErrorMessage(translate('Label.ErrorCheckboxNotChecked'));
    }
    if (
      isGuidelinesAndRestrictionsReviewed &&
      isGuidelinesAndRestrictionsChecked &&
      isConsentChecked
    ) {
      setGuidelinesAndRestrictionsErrorMessage(null);
      setCheckboxErrorMessage(null);
      setReviewTermsState(internalState);
      onNext();
    }
  }, [internalState, onNext, setReviewTermsState, translate]);

  const onClickPrev = useCallback(() => {
    setReviewTermsState(internalState);
    onPrev();
  }, [internalState, onPrev, setReviewTermsState]);

  const handleGuidelinesAndRestrictionsCheckboxChange = useCallback(
    (nextChecked: boolean) => {
      const { isGuidelinesAndRestrictionsReviewed, isConsentChecked } = internalState;

      if (nextChecked && !isGuidelinesAndRestrictionsReviewed) {
        setGuidelinesAndRestrictionsErrorMessage(
          translate('Label.ErrorGuidelinesAndRestrictionsNotReviewed'),
        );
        return;
      }

      if (nextChecked && isConsentChecked) {
        setCheckboxErrorMessage(null);
      }
      setInternalState((prev) => ({
        ...prev,
        isGuidelinesAndRestrictionsChecked: nextChecked,
      }));
    },
    [internalState, translate],
  );

  const handleGuidelinesAndRestrictionsClick = useCallback(() => {
    setIsGuidelinesAndRestrictionsModalOpen(true);
    setGuidelinesAndRestrictionsErrorMessage(null);
    setInternalState((prev) => ({ ...prev, isGuidelinesAndRestrictionsReviewed: true }));
  }, []);

  const handleConsentCheckboxChange = useCallback(
    (nextChecked: boolean) => {
      if (nextChecked && internalState.isGuidelinesAndRestrictionsChecked) {
        setCheckboxErrorMessage(null);
      }
      setInternalState((prev) => ({ ...prev, isConsentChecked: nextChecked }));
    },
    [internalState],
  );

  return (
    <>
      <Grid container flexDirection='column' padding={1.5} spacing={2}>
        {useV2LicenseTerms ? (
          <LicenseTermsSummary />
        ) : (
          <LegacyLicenseTermsSummary license={license} />
        )}
        <Grid item container flexDirection='column' alignItems='stretch'>
          <Grid item>
            <Typography variant='h6' className={classes.reviewTermsAgreeHeading}>
              {useV2LicenseTerms
                ? tPendingTranslation(
                    'Confirm these statements',
                    'Heading above the required agreement and age or group-authority checkboxes for V2 License Terms.',
                    translationKey(
                      'Heading.TermsV2ConfirmStatements',
                      TranslationNamespace.Licenses,
                    ),
                  )
                : translate('Description.ReviewAndAgreeToTerms')}
            </Typography>
          </Grid>
          <Grid
            item
            container
            flexDirection='column'
            alignItems='left'
            className={classes.reviewTermsFirstCheckboxBlock}>
            <FormControlLabel
              classes={{ root: classes.reviewTermsCheckboxFormLabel }}
              control={
                <span className={classes.reviewTermsCheckboxControlSlot}>
                  <Checkbox
                    isChecked={internalState.isGuidelinesAndRestrictionsChecked}
                    color='primary'
                    size='Small'
                    placement='Start'
                    aria-labelledby={guidelinesCheckboxLabelId}
                    onCheckedChange={(value) =>
                      handleGuidelinesAndRestrictionsCheckboxChange(value === true)
                    }
                    data-testid='apply-to-license-guidelines-checkbox'
                  />
                </span>
              }
              label={
                <span id={guidelinesCheckboxLabelId}>
                  {useV2LicenseTerms
                    ? tPendingHtmlTranslation(
                        'I agree to these License Terms and the details of this License, including the revenue share, {linkStart}Content Standards and Brand Guidelines{linkEnd} (if any).',
                        'Checkbox confirming that a creator agrees to the V2 license terms and license details. {linkStart} and {linkEnd} wrap a button that opens the Content Standards and Brand Guidelines.',
                        translationKey(
                          'Label.TermsV2AgreementCheckbox',
                          TranslationNamespace.Licenses,
                        ),
                        [
                          {
                            opening: 'linkStart',
                            closing: 'linkEnd',
                            content(chunks) {
                              return (
                                <LinkButton
                                  className={classes.inlineLinkButton}
                                  onClick={handleGuidelinesAndRestrictionsClick}
                                  data-testid='apply-to-license-guidelines-link'>
                                  {chunks}
                                </LinkButton>
                              );
                            },
                          },
                        ],
                      )
                    : translateHTML('Label.GuidelinesAndRestrictionsCheckbox', [
                        {
                          opening: 'linkStart',
                          closing: 'linkEnd',
                          content() {
                            return (
                              <LinkButton
                                className={classes.inlineLinkButton}
                                onClick={handleGuidelinesAndRestrictionsClick}
                                data-testid='apply-to-license-guidelines-link'>
                                {translate('Label.GuidelinesAndRestrictions')}
                              </LinkButton>
                            );
                          },
                        },
                      ])}
                </span>
              }
            />
            <Grid item>
              {guidelinesAndRestrictionsErrorMessage && (
                <FormHelperText error classes={{ root: classes.errorMessageStyle }}>
                  {guidelinesAndRestrictionsErrorMessage}
                </FormHelperText>
              )}
            </Grid>
          </Grid>
          <Grid item className={classes.reviewTermsConsentCheckboxRow}>
            <FormControlLabel
              classes={{ root: classes.reviewTermsCheckboxFormLabel }}
              control={
                <span className={classes.reviewTermsCheckboxControlSlot}>
                  <Checkbox
                    isChecked={internalState.isConsentChecked}
                    color='primary'
                    size='Small'
                    placement='Start'
                    aria-labelledby={consentCheckboxLabelId}
                    onCheckedChange={(value) => handleConsentCheckboxChange(value === true)}
                    data-testid='apply-to-license-consent-checkbox'
                  />
                </span>
              }
              label={
                <span id={consentCheckboxLabelId}>
                  {useV2LicenseTerms
                    ? tPendingTranslation(
                        'I am at least 18. If I am accepting these License Terms for a group, I have authority to bind the group.',
                        'Checkbox confirming that a creator is at least 18 and has authority to accept the V2 license terms for a group.',
                        translationKey(
                          'Label.TermsV2AuthorityCheckbox',
                          TranslationNamespace.Licenses,
                        ),
                      )
                    : tPendingTranslation(
                        'I am over the age of 18 or am the authorized parent or legal guardian of the creator',
                        'Confirmation of creator adulthood or guardian authorization.',
                        translationKey(
                          'Label.ParentalConsentCheckbox',
                          TranslationNamespace.Licenses,
                        ),
                      )}
                </span>
              }
            />
          </Grid>
          <Grid item>
            {checkboxErrorMessage && (
              <FormHelperText error classes={{ root: classes.errorMessageStyle }}>
                {checkboxErrorMessage}
              </FormHelperText>
            )}
          </Grid>
        </Grid>
        <Grid item marginTop={6}>
          <Flex flexDirection='row' gap={10}>
            <Button
              variant='contained'
              onClick={onClickNext}
              data-testid='apply-to-license-step-next'>
              {translateWithNamespace(TranslationNamespace.Controls, 'Action.Continue')}
            </Button>
            <Button
              variant='contained'
              color='secondary'
              onClick={onClickPrev}
              data-testid='apply-to-license-step-back'>
              {translate('Action.Back')}
            </Button>
            <Button
              variant='text'
              color='secondary'
              onClick={onCancel}
              data-testid='apply-to-license-step-cancel'>
              {translate('Action.Cancel')}
            </Button>
          </Flex>
        </Grid>
      </Grid>
      <GuidelinesAndRestrictionsSummaryModal
        isOpen={isGuidelinesAndRestrictionsModalOpen}
        setOpen={setIsGuidelinesAndRestrictionsModalOpen}
        license={license}
        isCreator
      />
    </>
  );
};

export default ReviewTermsStep;
