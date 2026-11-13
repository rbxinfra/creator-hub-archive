/* oxlint-disable jsx-a11y/no-noninteractive-tabindex -- The legal terms must be keyboard-scrollable before the checkboxes are enabled. */
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FunctionComponent,
  type UIEvent,
} from 'react';
import {
  LicenseType,
  type HydratedAgreementWithHydratedTargetsResponse,
} from '@rbx/client-content-licensing-api/v1';
import {
  Button,
  Checkbox,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
  Divider,
  Link,
  type TCheckboxCheckState,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import LicenseTermsSummary from '@modules/licenses/components/LicenseTermsSummary';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useIpSnackbar from '../../../hooks/useIpSnackbar';
import GuidelinesAndRestrictionsSummaryModal from '../../components/GuidelinesAndRestrictionsSummaryModal';
import { LicenseManagerClickEvent, useLicenseManagerLogger } from '../../utils/logger';
import { useCreatorAcceptOfferMutation } from '../hooks/useCreatorAcceptOfferMutation';

interface CreatorAcceptOfferModalProps {
  agreement: HydratedAgreementWithHydratedTargetsResponse;
  creationName: string;
  isOpen: boolean;
  closeModal: () => void;
}

const LICENSE_TERMS_SCROLL_END_THRESHOLD = 4;

const isScrolledToEnd = ({
  clientHeight,
  scrollHeight,
  scrollTop,
}: Pick<HTMLElement, 'clientHeight' | 'scrollHeight' | 'scrollTop'>): boolean =>
  clientHeight > 0 && scrollHeight - scrollTop - clientHeight <= LICENSE_TERMS_SCROLL_END_THRESHOLD;

const CreatorAcceptOfferModal: FunctionComponent<CreatorAcceptOfferModalProps> = ({
  agreement,
  creationName,
  isOpen,
  closeModal,
}) => {
  const translation = useTranslation();
  const { translate, translateWithNamespace } = translation;
  const { tPendingHtmlTranslation, tPendingTranslation } = useTranslationWrapper(translation);
  const { enqueueErrorSnackbar, enqueueSuccessSnackbar } = useIpSnackbar();
  const { logEvent } = useLicenseManagerLogger();
  const { isPending: isSubmitting, mutateAsync: acceptOffer } = useCreatorAcceptOfferMutation(
    agreement.id ?? '',
  );
  const guidelinesCheckboxLabelId = useId();
  const consentCheckboxLabelId = useId();
  const licenseTermsScrollInstructionId = useId();
  const licenseTermsScrollContainerRef = useRef<HTMLElement>(null);
  const [isGuidelinesModalOpen, setIsGuidelinesModalOpen] = useState(false);
  const [isGuidelinesReviewed, setIsGuidelinesReviewed] = useState(false);
  const [isGuidelinesChecked, setIsGuidelinesChecked] = useState(false);
  const [showGuidelinesError, setShowGuidelinesError] = useState(false);
  const [isConsentChecked, setIsConsentChecked] = useState(false);
  const [showAgreementError, setShowAgreementError] = useState(false);
  const [hasReviewedLicenseTerms, setHasReviewedLicenseTerms] = useState(false);
  const hasAcceptedRequiredTerms = isGuidelinesChecked && isConsentChecked;
  const canConfirmStatements = !agreement.license || hasReviewedLicenseTerms;

  const logPayload = useMemo(
    () => ({
      agreementId: agreement.id ?? '',
      agreementStatus: agreement.status ?? '',
    }),
    [agreement.id, agreement.status],
  );

  const resetAcknowledgements = useCallback(() => {
    setIsGuidelinesModalOpen(false);
    setIsGuidelinesReviewed(false);
    setIsGuidelinesChecked(false);
    setShowGuidelinesError(false);
    setIsConsentChecked(false);
    setShowAgreementError(false);
    setHasReviewedLicenseTerms(false);
  }, []);

  useEffect(() => {
    const scrollContainer = licenseTermsScrollContainerRef.current;
    if (
      isOpen &&
      !isGuidelinesModalOpen &&
      !hasReviewedLicenseTerms &&
      scrollContainer &&
      isScrolledToEnd(scrollContainer)
    ) {
      setHasReviewedLicenseTerms(true);
    }
  }, [hasReviewedLicenseTerms, isGuidelinesModalOpen, isOpen]);

  const handleDismiss = useCallback(() => {
    if (isSubmitting) {
      return;
    }
    logEvent(LicenseManagerClickEvent.CreatorAgreementAcceptOfferDismissClickEvent, logPayload);
    resetAcknowledgements();
    closeModal();
  }, [closeModal, isSubmitting, logEvent, logPayload, resetAcknowledgements]);

  const handleOpenChange = useCallback(
    (open: boolean) => {
      if (!open) {
        handleDismiss();
      }
    },
    [handleDismiss],
  );

  const handleGuidelinesAndRestrictionsClick = useCallback(() => {
    if (!agreement.license) {
      return;
    }
    setIsGuidelinesReviewed(true);
    setShowGuidelinesError(false);
    setIsGuidelinesModalOpen(true);
  }, [agreement.license]);

  const handleLicenseTermsScroll = useCallback((event: UIEvent<HTMLElement>) => {
    if (isScrolledToEnd(event.currentTarget)) {
      setHasReviewedLicenseTerms(true);
    }
  }, []);

  const handleGuidelinesCheckboxChange = useCallback(
    (value: TCheckboxCheckState) => {
      const nextChecked = value === true;
      if (nextChecked && !isGuidelinesReviewed) {
        setShowGuidelinesError(true);
        return;
      }
      setShowGuidelinesError(false);
      setIsGuidelinesChecked(nextChecked);
      if (nextChecked && isConsentChecked) {
        setShowAgreementError(false);
      }
    },
    [isConsentChecked, isGuidelinesReviewed],
  );

  const handleConsentCheckboxChange = useCallback(
    (value: TCheckboxCheckState) => {
      const nextChecked = value === true;
      setIsConsentChecked(nextChecked);
      if (nextChecked && isGuidelinesChecked) {
        setShowAgreementError(false);
      }
    },
    [isGuidelinesChecked],
  );

  const handleConfirm = useCallback(async () => {
    if (!hasAcceptedRequiredTerms) {
      setShowAgreementError(true);
      return;
    }
    logEvent(LicenseManagerClickEvent.CreatorAgreementAcceptOfferConfirmClickEvent, logPayload);
    try {
      await acceptOffer();
      enqueueSuccessSnackbar(
        'Message.LicenseOfferAccepted',
        undefined,
        tPendingTranslation(
          'License offer accepted',
          'Success message shown after a creator accepts a license offer from a rights holder.',
          translationKey('Message.LicenseOfferAccepted', TranslationNamespace.AgreementsManager),
        ),
      );
      resetAcknowledgements();
      closeModal();
    } catch {
      enqueueErrorSnackbar();
    }
  }, [
    acceptOffer,
    closeModal,
    enqueueErrorSnackbar,
    enqueueSuccessSnackbar,
    hasAcceptedRequiredTerms,
    logEvent,
    logPayload,
    resetAcknowledgements,
    tPendingTranslation,
  ]);

  return (
    <>
      <Dialog
        open={isOpen && !isGuidelinesModalOpen}
        onOpenChange={handleOpenChange}
        size='Large'
        isModal
        hasCloseAffordance={false}>
        <DialogContent>
          <DialogBody className='flex flex-col gap-y-xsmall content-default'>
            <DialogTitle className='text-heading-small content-default margin-y-none padding-bottom-xsmall'>
              {tPendingTranslation(
                'Accept license offer?',
                'Title of the confirmation dialog shown when a creator accepts a license offer from a rights holder.',
                translationKey(
                  'Heading.AcceptLicenseOffer',
                  TranslationNamespace.AgreementsManager,
                ),
              )}
            </DialogTitle>
            <span className='text-body-medium content-default margin-none'>
              {agreement.license?.licenseType === LicenseType.MarketplaceSale
                ? tPendingTranslation(
                    'By accepting {licenseName} from {listingName}, this license agreement becomes active immediately for all items covered by the agreement.',
                    'Body of the confirmation dialog for accepting a Marketplace Sale license offer. {licenseName} is the license name and {listingName} is the rights holder IP listing name.',
                    translationKey(
                      'Description.AcceptMarketplaceLicenseOfferTermsConfirm',
                      TranslationNamespace.AgreementsManager,
                    ),
                    {
                      licenseName: agreement.license.name ?? '',
                      listingName: agreement.listing?.name ?? '',
                    },
                  )
                : tPendingTranslation(
                    'By accepting {licenseName} from {listingName}, this license agreement becomes active immediately for your creation {creationName}.',
                    'Body of the confirmation dialog for accepting a license offer. {licenseName} is the license name; {listingName} is the rights holder IP listing name; {creationName} is the name of the experience or avatar item covered by the license.',
                    translationKey(
                      'Description.AcceptLicenseOfferTermsConfirm',
                      TranslationNamespace.AgreementsManager,
                    ),
                    {
                      creationName,
                      licenseName: agreement.license?.name ?? '',
                      listingName: agreement.listing?.name ?? '',
                    },
                  )}
            </span>
            {agreement.license && (
              <>
                <div className='padding-y-xsmall'>
                  <Divider />
                </div>
                <section
                  ref={licenseTermsScrollContainerRef}
                  className='max-height-[calc(var(--size-100)*80)] scroll-y padding-right-xsmall'
                  tabIndex={0}
                  aria-labelledby={licenseTermsScrollInstructionId}
                  data-testid='accept-offer-license-terms'
                  onScroll={handleLicenseTermsScroll}>
                  <LicenseTermsSummary layout='modal' contentClassName='content-default' />
                </section>
                <div className='padding-top-xsmall'>
                  <Divider />
                </div>
              </>
            )}
            <div className='flex flex-col gap-small padding-top-small'>
              <span className='text-label-medium content-default'>
                {tPendingTranslation(
                  'Confirm these statements',
                  'Heading above the required agreement and age or group-authority checkboxes for V2 License Terms.',
                  translationKey('Heading.TermsV2ConfirmStatements', TranslationNamespace.Licenses),
                )}
              </span>
              <span id={licenseTermsScrollInstructionId} className='text-body-small content-muted'>
                {tPendingTranslation(
                  'Scroll to the end of the License Terms before confirming these statements.',
                  'Instruction telling a creator to review all License Terms before the agreement checkboxes become available.',
                  translationKey(
                    'Description.TermsV2ScrollToContinue',
                    TranslationNamespace.AgreementsManager,
                  ),
                )}
              </span>
              <div className='flex flex-col gap-xsmall'>
                <div className='flex items-start gap-small'>
                  <Checkbox
                    size='Small'
                    placement='Start'
                    isChecked={isGuidelinesChecked}
                    isDisabled={!canConfirmStatements}
                    aria-labelledby={guidelinesCheckboxLabelId}
                    onCheckedChange={handleGuidelinesCheckboxChange}
                  />
                  <span id={guidelinesCheckboxLabelId} className='text-body-medium content-default'>
                    {tPendingHtmlTranslation(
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
                              <Link
                                as='button'
                                variant='Inline'
                                underline='always'
                                className='[font:inherit] [letter-spacing:inherit]'
                                onClick={handleGuidelinesAndRestrictionsClick}>
                                <span>{chunks}</span>
                              </Link>
                            );
                          },
                        },
                      ],
                    )}
                  </span>
                </div>
                {showGuidelinesError && (
                  <span role='alert' className='text-body-small content-system-alert margin-none'>
                    {translateWithNamespace(
                      TranslationNamespace.Licenses,
                      'Label.ErrorGuidelinesAndRestrictionsNotReviewed',
                    )}
                  </span>
                )}
              </div>

              <div className='flex flex-col gap-xsmall'>
                <div className='flex items-start gap-small'>
                  <Checkbox
                    size='Small'
                    placement='Start'
                    isChecked={isConsentChecked}
                    isDisabled={!canConfirmStatements}
                    aria-labelledby={consentCheckboxLabelId}
                    onCheckedChange={handleConsentCheckboxChange}
                  />
                  <span id={consentCheckboxLabelId} className='text-body-medium content-default'>
                    {tPendingTranslation(
                      'I am at least 18. If I am accepting these License Terms for a group, I have authority to bind the group.',
                      'Checkbox confirming that a creator is at least 18 and has authority to accept the V2 license terms for a group.',
                      translationKey(
                        'Label.TermsV2AuthorityCheckbox',
                        TranslationNamespace.Licenses,
                      ),
                    )}
                  </span>
                </div>
              </div>
              {showAgreementError && (
                <span role='alert' className='text-body-small content-system-alert margin-none'>
                  {translateWithNamespace(
                    TranslationNamespace.Licenses,
                    'Label.ErrorCheckboxNotChecked',
                  )}
                </span>
              )}
            </div>
          </DialogBody>
          <DialogFooter className='flex flex-col gap-small small:flex-row small:justify-end'>
            <Button
              variant='Standard'
              size='Medium'
              isDisabled={isSubmitting}
              onClick={handleDismiss}>
              {translateWithNamespace(TranslationNamespace.Controls, 'Action.Cancel')}
            </Button>
            <Button
              variant='Emphasis'
              size='Medium'
              isDisabled={isSubmitting}
              isLoading={isSubmitting}
              onClick={handleConfirm}>
              {translate('Action.Accept')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <GuidelinesAndRestrictionsSummaryModal
        isOpen={isGuidelinesModalOpen}
        setOpen={setIsGuidelinesModalOpen}
        license={agreement.license ?? null}
        isCreator
      />
    </>
  );
};

export default CreatorAcceptOfferModal;
