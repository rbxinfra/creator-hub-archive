import type { FunctionComponent } from 'react';
import React, { useCallback, useEffect } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
  Divider,
  Icon,
  ProgressCircle,
} from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import type { GroupDeactivationEligibilityResponse } from '@modules/clients/groups';
import { getActivitiesUrl } from '@modules/cloud-services/utils/common';
import { CreatorType } from '@modules/miscellaneous/common';
import Asset from '@modules/miscellaneous/common/enums/Asset';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import { dashboard } from '@modules/miscellaneous/urls/creatorHub';
import type { DeactivateGroupDialogCloseReason } from './DeactivateGroupDialog';

export type DeactivateGroupRequirementsDialogProps = {
  groupId: number;
  isOpen: boolean;
  eligibility?: GroupDeactivationEligibilityResponse;
  isLoading: boolean;
  isRefreshing?: boolean;
  isError: boolean;
  isOperationUnavailable?: boolean;
  onRetry: () => void;
  onClose: (reason: DeactivateGroupDialogCloseReason) => void;
  onNext: () => void;
  onCloseAutoFocus?: (event: Event) => void;
  onExited?: () => void;
};

// @rbx/foundation-ui DialogContent spreads extra props onto RadixDialog.Content,
// but TDialogContentProps omits onCloseAutoFocus.
type RequirementsDialogContentProps = React.ComponentProps<typeof DialogContent> & {
  'data-testid'?: string;
  onCloseAutoFocus?: (event: Event) => void;
};

const RequirementsDialogContent =
  DialogContent as React.ComponentType<RequirementsDialogContentProps>;

const RequirementsDialogPresence: FunctionComponent<{ onExited?: () => void }> = ({ onExited }) => {
  useEffect(() => {
    return () => {
      onExited?.();
    };
  }, [onExited]);

  return null;
};

export const isGroupDeactivationEligible = (
  eligibility: GroupDeactivationEligibilityResponse | undefined,
): boolean =>
  eligibility !== undefined &&
  eligibility.isEligibleGroupFunds &&
  eligibility.isEligibleExtendedServices &&
  eligibility.isEligiblePaidAccessInLocalCurrency &&
  eligibility.isEligibleCommerceProducts;

const DeactivateGroupRequirementsDialog: FunctionComponent<
  DeactivateGroupRequirementsDialogProps
> = ({
  groupId,
  isOpen,
  eligibility,
  isLoading,
  isRefreshing = false,
  isError,
  isOperationUnavailable = false,
  onRetry,
  onClose,
  onNext,
  onCloseAutoFocus,
  onExited,
}) => {
  const { translateWithNamespace } = useTranslation();

  const handleOpenChange = useCallback(
    (open: boolean) => {
      if (!open) {
        onClose('dismiss');
      }
    },
    [onClose],
  );

  const handleCancelClick = useCallback(() => {
    onClose('cancelButtonClick');
  }, [onClose]);

  const canProceed =
    !isLoading && !isRefreshing && !isError && isGroupDeactivationEligible(eligibility);

  const requirements = eligibility
    ? [
        {
          id: 'groupFunds',
          isPassing: eligibility.isEligibleGroupFunds,
          title: translateWithNamespace(
            TranslationNamespace.Groups,
            'Heading.DeactivateGroupFundsRequirement',
          ),
          description: translateWithNamespace(
            TranslationNamespace.Groups,
            'Description.DeactivateGroupFundsRequirement',
          ),
          actionLabel: translateWithNamespace(
            TranslationNamespace.Groups,
            'Action.DeactivateGroupGoToPayouts',
          ),
          actionHref: `${dashboard.getGroupPayoutsUrl()}?groupId=${groupId}`,
        },
        {
          id: 'extendedServices',
          isPassing: eligibility.isEligibleExtendedServices,
          title: translateWithNamespace(
            TranslationNamespace.OwnershipTransfer,
            'Title.IsEligibleExtendedServices',
          ),
          description: translateWithNamespace(
            TranslationNamespace.OwnershipTransfer,
            'Description.IsEligibleExtendedServices',
          ),
          actionLabel: translateWithNamespace(
            TranslationNamespace.OwnershipTransfer,
            'Action.IsEligibleExtendedServices',
          ),
          actionHref: getActivitiesUrl(undefined, undefined, CreatorType.Group, groupId),
        },
        {
          id: 'paidAccessInLocalCurrency',
          isPassing: eligibility.isEligiblePaidAccessInLocalCurrency,
          title: translateWithNamespace(
            TranslationNamespace.OwnershipTransfer,
            'Title.IsEligiblePaidAccessInLocalCurrency',
          ),
          description: translateWithNamespace(
            TranslationNamespace.OwnershipTransfer,
            'Description.IsEligiblePaidAccessInLocalCurrency',
          ),
          actionLabel: translateWithNamespace(
            TranslationNamespace.Groups,
            'Action.DeactivateGroupViewExperiences',
          ),
          actionHref: dashboard.getUrl(String(groupId), Asset.MyExperiences),
        },
        {
          id: 'commerceProducts',
          isPassing: eligibility.isEligibleCommerceProducts,
          title: translateWithNamespace(
            TranslationNamespace.OwnershipTransfer,
            'Title.IsEligibleCommerceItems',
          ),
          description: translateWithNamespace(
            TranslationNamespace.Groups,
            'Description.DeactivateGroupCommerceItems',
          ),
        },
      ]
    : [];

  let bodyContent: React.ReactNode;
  if (isLoading) {
    bodyContent = (
      <div
        className='flex justify-center items-center padding-y-xlarge'
        data-testid='deactivate-group-requirements-loading'>
        <ProgressCircle
          variant='Indeterminate'
          size='Medium'
          ariaLabel={translateWithNamespace(TranslationNamespace.Groups, 'Label.Loading')}
        />
      </div>
    );
  } else if (isError || !eligibility) {
    bodyContent = (
      <div className='flex flex-col gap-medium' data-testid='deactivate-group-requirements-error'>
        <Alert
          variant='Feedback'
          severity='Error'
          hasCloseAffordance={false}
          primaryActionLabel={translateWithNamespace(TranslationNamespace.Groups, 'Action.Retry')}
          onPrimaryAction={onRetry}>
          {isError && isOperationUnavailable
            ? translateWithNamespace(
                TranslationNamespace.Groups,
                'Message.DeactivateGroupUnavailable',
              )
            : translateWithNamespace(TranslationNamespace.Error, 'Response.UnknownError')}
        </Alert>
      </div>
    );
  } else {
    bodyContent = (
      <div className='flex flex-col gap-medium'>
        {requirements.map((requirement, index) => (
          <React.Fragment key={requirement.id}>
            <div className='flex flex-col gap-small'>
              <div className='flex items-start justify-between gap-medium'>
                <div className='flex flex-col gap-xsmall'>
                  <span className='text-title-medium content-emphasis'>{requirement.title}</span>
                  <span className='text-body-medium content-default'>
                    {requirement.description}
                  </span>
                </div>
                <span className='flex shrink-0'>
                  <Icon
                    name={
                      requirement.isPassing ? 'icon-regular-circle-check' : 'icon-regular-circle-x'
                    }
                    size='Medium'
                    className={
                      requirement.isPassing ? 'content-system-success' : 'content-system-alert'
                    }
                    data-testid={`deactivate-requirement-status-${requirement.id}`}
                    data-status={requirement.isPassing ? 'passing' : 'failing'}
                  />
                </span>
              </div>
              {!requirement.isPassing && requirement.actionHref && requirement.actionLabel && (
                <div>
                  <Button
                    as='a'
                    href={requirement.actionHref}
                    target='_blank'
                    rel='noopener noreferrer'
                    variant='Standard'
                    size='Small'
                    icon='icon-regular-arrow-up-right-from-square'
                    className='width-fit'>
                    {requirement.actionLabel}
                  </Button>
                </div>
              )}
            </div>
            {index < requirements.length - 1 && <Divider />}
          </React.Fragment>
        ))}
      </div>
    );
  }

  return (
    <Dialog
      open={isOpen}
      onOpenChange={handleOpenChange}
      size='Medium'
      isModal
      hasCloseAffordance={false}>
      <RequirementsDialogContent
        data-testid='deactivate-group-requirements-dialog'
        onCloseAutoFocus={onCloseAutoFocus}>
        <RequirementsDialogPresence onExited={onExited} />
        <DialogBody className='flex flex-col gap-large'>
          <DialogTitle className='text-heading-small content-emphasis margin-none'>
            {translateWithNamespace(
              TranslationNamespace.Groups,
              'Title.DeactivateGroupRequirements',
            )}
          </DialogTitle>
          {bodyContent}
        </DialogBody>
        <DialogFooter className='flex justify-end gap-small'>
          <Button variant='Standard' size='Medium' onClick={handleCancelClick}>
            {translateWithNamespace(TranslationNamespace.Groups, 'Action.Cancel')}
          </Button>
          <Button
            data-testid='deactivate-group-requirements-next-button'
            variant='Emphasis'
            size='Medium'
            isDisabled={!canProceed}
            onClick={onNext}>
            {translateWithNamespace(TranslationNamespace.OwnershipTransfer, 'Action.Next')}
          </Button>
        </DialogFooter>
      </RequirementsDialogContent>
    </Dialog>
  );
};

export default withTranslation(DeactivateGroupRequirementsDialog, [
  TranslationNamespace.Groups,
  TranslationNamespace.OwnershipTransfer,
  TranslationNamespace.Error,
]);
