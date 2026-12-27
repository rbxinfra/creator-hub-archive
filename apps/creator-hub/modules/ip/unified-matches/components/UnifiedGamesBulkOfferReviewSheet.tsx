import { useCallback, useId, useMemo, useState } from 'react';
import { LicenseType, type LicenseResponse } from '@rbx/client-content-licensing-api/v1';
import {
  Alert,
  Button,
  Dropdown,
  Menu,
  MenuItem,
  ProgressCircle,
  Radio,
  RadioGroup,
  SheetActions,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetRoot,
  SheetTitle,
} from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { Thumbnail2d } from '@rbx/thumbnails';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import LicenseSelect from '../../license-manager/agreements/components/LicenseSelect';
import { foundationRadioLabel } from '../../license-manager/agreements/utils/foundationRadioLabel';
import getEligibleAgreementCandidateLicenses from '../../license-manager/agreements/utils/getEligibleAgreementCandidateLicenses';
import type { UnifiedMatchesSelectionItem } from '../selection/types';
import getUnifiedMatchesSelectionThumbnailProps from '../utils/getUnifiedMatchesSelectionThumbnailProps';

export interface UnifiedMatchesBulkOfferTerms {
  licenseId: string;
  enableMonetization: boolean;
}

export type UnifiedGamesBulkOfferTerms = UnifiedMatchesBulkOfferTerms;

export interface UnifiedGamesBulkOfferReviewSheetProps {
  isOpen: boolean;
  selections: readonly UnifiedMatchesSelectionItem[];
  ipFamilyName?: string;
  licenses?: readonly LicenseResponse[];
  isLoadingLicenses?: boolean;
  hasLicenseLoadError?: boolean;
  isSubmitting?: boolean;
  hasSubmissionError?: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onSubmit: (terms: UnifiedGamesBulkOfferTerms) => void;
}

interface UnifiedMatchesBulkOfferReviewSheetProps extends UnifiedGamesBulkOfferReviewSheetProps {
  applicableLicenseType: LicenseType;
  showAdditionalOfferTerms: boolean;
  showDauAndMaturityMetadata?: boolean;
  noLicensesLabel?: string;
}

enum MonetizationTiming {
  OnActivation = 'on-activation',
  Later = 'later',
}

const MONETIZATION_TIMING_BY_VALUE: Record<string, MonetizationTiming> = {
  [MonetizationTiming.OnActivation]: MonetizationTiming.OnActivation,
  [MonetizationTiming.Later]: MonetizationTiming.Later,
};

export const UnifiedMatchesBulkOfferReviewSheet = ({
  isOpen,
  selections,
  ipFamilyName,
  licenses,
  isLoadingLicenses = false,
  hasLicenseLoadError = false,
  isSubmitting = false,
  hasSubmissionError = false,
  onOpenChange,
  onSubmit,
  applicableLicenseType,
  showAdditionalOfferTerms,
  showDauAndMaturityMetadata,
  noLicensesLabel: noLicensesLabelOverride,
}: UnifiedMatchesBulkOfferReviewSheetProps) => {
  const translation = useTranslation();
  const { translate } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const ipFamilyLabelId = useId();
  const [selectedLicenseId, setSelectedLicenseId] = useState('');
  const [monetizationTiming, setMonetizationTiming] = useState<MonetizationTiming>(
    MonetizationTiming.Later,
  );
  const [previousIsOpen, setPreviousIsOpen] = useState(isOpen);
  if (previousIsOpen !== isOpen) {
    setPreviousIsOpen(isOpen);
    if (!isOpen) {
      setSelectedLicenseId('');
      setMonetizationTiming(MonetizationTiming.Later);
    }
  }
  const eligibleLicenses = useMemo(
    () => getEligibleAgreementCandidateLicenses(licenses, applicableLicenseType),
    [applicableLicenseType, licenses],
  );
  const selectedLicense = eligibleLicenses.find(({ id }) => id === selectedLicenseId);
  const hasEligibleLicenses = eligibleLicenses.length > 0;
  const canSubmit =
    selections.length > 0 &&
    !!selectedLicense &&
    hasEligibleLicenses &&
    !isLoadingLicenses &&
    !hasLicenseLoadError &&
    !isSubmitting;

  const handleOpenChange = useCallback(
    (nextIsOpen: boolean) => {
      if (isSubmitting) {
        return;
      }
      onOpenChange(nextIsOpen);
    },
    [isSubmitting, onOpenChange],
  );
  const handleLicenseChange = useCallback(
    (event: { target: { value: unknown } }) => {
      const nextLicenseId = String(event.target.value);
      const nextLicense = eligibleLicenses.find(({ id }) => id === nextLicenseId);
      setSelectedLicenseId(nextLicenseId);
      setMonetizationTiming(
        nextLicense?.enableMonetization
          ? MonetizationTiming.OnActivation
          : MonetizationTiming.Later,
      );
    },
    [eligibleLicenses],
  );
  const handleMonetizationTimingChange = useCallback((value: string) => {
    const nextTiming = MONETIZATION_TIMING_BY_VALUE[value];
    if (nextTiming) {
      setMonetizationTiming(nextTiming);
    }
  }, []);
  const handleSubmit = useCallback(() => {
    if (!canSubmit || !selectedLicense) {
      return;
    }
    onSubmit({
      licenseId: selectedLicenseId,
      enableMonetization: monetizationTiming === MonetizationTiming.OnActivation,
    });
  }, [canSubmit, monetizationTiming, onSubmit, selectedLicense, selectedLicenseId]);
  const handleCancel = useCallback(() => {
    handleOpenChange(false);
  }, [handleOpenChange]);

  const title = tPendingTranslation(
    'Review license offers',
    'Title for reviewing a bulk license offer to selected Games matches.',
    translationKey(
      'Heading.UnifiedMatches.ReviewGamesLicenseOffers',
      TranslationNamespace.AgreementsManager,
    ),
  );
  const description = tPendingTranslation(
    'Choose one license and shared offer terms for all selected matches.',
    'Instructions for the bulk Games license offer review sheet.',
    translationKey(
      'Description.UnifiedMatches.ReviewGamesLicenseOffers',
      TranslationNamespace.AgreementsManager,
    ),
  );
  const selectedMatchesHeading = tPendingTranslation(
    'Creations you’re sending an offer to',
    'Heading above creations receiving bulk license offers.',
    translationKey(
      'Heading.UnifiedMatches.SelectedGamesMatches',
      TranslationNamespace.AgreementsManager,
    ),
  );
  const sendOffersLabel = tPendingTranslation(
    'Send offers',
    'Submit button for sending license offers to selected Games matches.',
    translationKey(
      'Action.UnifiedMatches.SendGamesLicenseOffers',
      TranslationNamespace.AgreementsManager,
    ),
  );
  const cancelLabel = tPendingTranslation(
    'Cancel',
    'Button that closes the bulk Games license offer review sheet without submitting.',
    translationKey(
      'Action.UnifiedMatches.CancelGamesLicenseOffers',
      TranslationNamespace.AgreementsManager,
    ),
  );
  const closeLabel = tPendingTranslation(
    'Close license offer review',
    'Accessible label for closing the bulk Games license offer review sheet.',
    translationKey(
      'Action.UnifiedMatches.CloseGamesLicenseOfferReview',
      TranslationNamespace.AgreementsManager,
    ),
  );
  const noLicensesLabel = tPendingTranslation(
    'No eligible perpetual full-game licenses are available for this IP Family.',
    'Message shown when no license can be used for selected Games matches.',
    translationKey(
      'Error.UnifiedMatches.NoEligibleGamesLicenses',
      TranslationNamespace.AgreementsManager,
    ),
  );
  const effectiveNoLicensesLabel = noLicensesLabelOverride ?? noLicensesLabel;
  const submissionErrorLabel = tPendingTranslation(
    'The offers could not be submitted. Your selections have been preserved.',
    'Error shown when bulk Games license offer submission fails.',
    translationKey(
      'Error.UnifiedMatches.GamesLicenseOfferSubmissionFailed',
      TranslationNamespace.AgreementsManager,
    ),
  );
  const agreementsSentInfo = tPendingTranslation(
    'Sending an offer will allow the creator to continue using your IP in the selected creation. In return, sales will be subject to revenue share and the creator is expected to adhere to the terms, including Content Standards and Brand Guidelines, of the selected license. Offers will be sent to creators and they will have 14 days to dispute.',
    'Explains outcomes of sending a license offer to creators.',
    translationKey('Description.AgreementsSentInfo', TranslationNamespace.AgreementsManager),
  );
  const chooseLicenseDescription = tPendingTranslation(
    'Choose which license you would like to offer the creator.',
    'Instructions for selecting a license to offer.',
    translationKey('Description.ChooseLicenseForAgreement', TranslationNamespace.AgreementsManager),
  );

  return (
    <SheetRoot open={isOpen} onOpenChange={handleOpenChange}>
      <SheetContent
        largeScreenVariant='side'
        largeScreenClassName='!width-[440px] !max-width-[440px]'
        closeLabel={closeLabel}>
        <SheetTitle>{title}</SheetTitle>
        <SheetDescription>{description}</SheetDescription>
        <SheetBody className='flex min-height-0 flex-col gap-large'>
          {hasSubmissionError ? (
            <Alert variant='Feedback' severity='Error' hasCloseAffordance={false}>
              {submissionErrorLabel}
            </Alert>
          ) : null}

          <p className='margin-none text-body-medium content-default'>{agreementsSentInfo}</p>

          <section className='flex flex-col gap-small'>
            <h2 className='margin-none text-label-large content-emphasis'>
              {selectedMatchesHeading}
            </h2>
            <ul className='margin-none flex max-height-[240px] flex-col [overflow-y:auto] padding-none stroke-standard stroke-default radius-medium'>
              {selections.map((selection) => {
                const { id, displayName, creatorDisplayName, thumbnailTargetId } = selection;
                const thumbnailProps = getUnifiedMatchesSelectionThumbnailProps(selection);
                return (
                  <li
                    key={id}
                    className='flex min-height-[66px] items-center gap-small padding-x-medium padding-y-small stroke-standard stroke-muted'>
                    {thumbnailTargetId !== undefined ? (
                      <Thumbnail2d
                        alt=''
                        targetId={thumbnailTargetId}
                        size={thumbnailProps.size}
                        skeletonVariant='square'
                        containerClass='block size-[42px] shrink-0 padding-none'
                        type={thumbnailProps.type}
                      />
                    ) : null}
                    <div className='flex min-width-0 grow-1 flex-col gap-xsmall'>
                      <span className='text-body-medium content-default'>{displayName}</span>
                      {creatorDisplayName ? (
                        <span className='text-body-small content-muted'>
                          {tPendingTranslation(
                            'By {creatorName}',
                            'Creator attribution shown below a collectible item name.',
                            translationKey(
                              'Description.ByCreator',
                              TranslationNamespace.AgreementsManager,
                            ),
                            { creatorName: creatorDisplayName },
                          )}
                        </span>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          {isLoadingLicenses ? (
            <div className='flex justify-center padding-large'>
              <ProgressCircle
                variant='Indeterminate'
                size='Medium'
                ariaLabel={translate('Label.Loading')}
              />
            </div>
          ) : hasLicenseLoadError ? (
            <Alert variant='Feedback' severity='Error' hasCloseAffordance={false}>
              {translate('Error.LoadingData')}
            </Alert>
          ) : (
            <section className='flex flex-col gap-medium'>
              <div className='flex flex-col gap-xsmall'>
                <h2 className='margin-none text-label-large content-emphasis'>
                  {translate('Heading.RelatedIpAndLicense')}
                </h2>
                <p className='margin-none text-body-medium content-default'>
                  {chooseLicenseDescription}
                </p>
              </div>
              <div className='flex flex-col gap-small'>
                <span id={ipFamilyLabelId} className='text-title-medium content-emphasis'>
                  {translate('Label.IpFamily')}
                </span>
                <Dropdown
                  className='width-full'
                  size='Medium'
                  value={ipFamilyName ?? translate('Label.NoIpAvailable')}
                  placeholder={translate('Label.NoIpAvailable')}
                  ariaLabelledBy={ipFamilyLabelId}
                  isDisabled>
                  <Menu>
                    <MenuItem
                      value={ipFamilyName ?? translate('Label.NoIpAvailable')}
                      title={ipFamilyName ?? translate('Label.NoIpAvailable')}
                    />
                  </Menu>
                </Dropdown>
              </div>
              <LicenseSelect
                id='unified-games-bulk-license-select'
                label={translate('Label.License')}
                licenses={eligibleLicenses}
                value={selectedLicenseId}
                onChange={handleLicenseChange}
                disabled={!hasEligibleLicenses || isSubmitting}
                error={!hasEligibleLicenses}
                helperText={!hasEligibleLicenses ? effectiveNoLicensesLabel : undefined}
                fullWidth
                useFoundationUiComponents
                showDauAndMaturityMetadata={showDauAndMaturityMetadata}
              />

              {showAdditionalOfferTerms && selectedLicense && selectedLicense.royaltyRate !== 0 ? (
                <div className='flex flex-col gap-small'>
                  <h2 className='margin-none text-title-medium content-emphasis'>
                    {translate('Heading.RevenueSharingOptions')}
                  </h2>
                  <RadioGroup
                    value={monetizationTiming}
                    onValueChange={handleMonetizationTimingChange}
                    size='Small'>
                    <Radio
                      value={MonetizationTiming.OnActivation}
                      label={foundationRadioLabel(
                        <span className='flex flex-col gap-xsmall'>
                          <strong className='margin-top-[-3px] text-body-medium content-default'>
                            {translate('Label.MonetizeOnActivation')}
                          </strong>
                          <span className='text-body-small content-muted'>
                            {translate('Description.MonetizeOnActivation')}
                          </span>
                        </span>,
                      )}
                    />
                    <Radio
                      value={MonetizationTiming.Later}
                      label={foundationRadioLabel(
                        <span className='flex flex-col gap-xsmall'>
                          <strong className='margin-top-[-3px] text-body-medium content-default'>
                            {translate('Label.MonetizeLater')}
                          </strong>
                          <span className='text-body-small content-muted'>
                            {translate('Description.MonetizeLater')}
                          </span>
                        </span>,
                      )}
                    />
                  </RadioGroup>
                </div>
              ) : null}

              {showAdditionalOfferTerms && selectedLicense ? (
                <div className='flex flex-col gap-xsmall'>
                  <h2 className='margin-none text-title-medium content-emphasis'>
                    {translate('Label.ChangeRequests')}
                  </h2>
                  <p className='margin-none text-body-medium content-default'>
                    {translate('Description.ChangeRequests')}
                  </p>
                </div>
              ) : null}
            </section>
          )}
        </SheetBody>
        <SheetActions className='flex flex-row gap-small'>
          <Button
            variant='Emphasis'
            size='Medium'
            isDisabled={!canSubmit}
            isLoading={isSubmitting}
            onClick={handleSubmit}>
            {sendOffersLabel}
          </Button>
          <Button variant='Standard' size='Medium' isDisabled={isSubmitting} onClick={handleCancel}>
            {cancelLabel}
          </Button>
        </SheetActions>
      </SheetContent>
    </SheetRoot>
  );
};

const UnifiedGamesBulkOfferReviewSheet = (props: UnifiedGamesBulkOfferReviewSheetProps) => (
  <UnifiedMatchesBulkOfferReviewSheet
    {...props}
    applicableLicenseType={LicenseType.FullExperience}
    showAdditionalOfferTerms
  />
);

export default withTranslation(UnifiedGamesBulkOfferReviewSheet, [
  TranslationNamespace.AgreementsManager,
]);
