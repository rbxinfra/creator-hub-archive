import type { ReactNode, RefObject } from 'react';
import { useCallback, useId, useState } from 'react';
import {
  Button,
  IconButton,
  Menu,
  MenuItem,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Snackbar,
  Tooltip,
  TooltipTrigger,
  VisuallyHidden,
} from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { UnifiedMatchesActionDisabledReason, type UnifiedMatchesActionAvailability } from './types';
import { useUnifiedMatchesSelection } from './UnifiedMatchesSelectionProvider';

export interface UnifiedMatchesSelectionBarAction {
  label: string;
  onClick: () => void;
}

export interface UnifiedMatchesSelectionBarAvailabilityAction extends Omit<
  UnifiedMatchesSelectionBarAction,
  'onClick'
> {
  onClick?: () => void;
  disabledReason?: string;
}

interface UnifiedMatchesSelectionBarProps {
  viewSelectionsAction?: UnifiedMatchesSelectionBarAction;
  viewSelectionsButtonRef?: RefObject<HTMLButtonElement | null>;
  licensingAction?: UnifiedMatchesSelectionBarAvailabilityAction;
  enforcementAction?: UnifiedMatchesSelectionBarAvailabilityAction;
  ignoreAction?: UnifiedMatchesSelectionBarAction;
  overflowActions?: ReactNode;
  className?: string;
  hasTopMargin?: boolean;
}

interface SelectionActionButtonProps {
  action: UnifiedMatchesSelectionBarAvailabilityAction;
  availability: UnifiedMatchesActionAvailability;
  disabledReason?: string;
  variant: 'Emphasis' | 'Standard';
}

const EXTERNALLY_DISABLED_AVAILABILITY: UnifiedMatchesActionAvailability = {
  isAvailable: false,
};

const SelectionActionButton = ({
  action,
  availability,
  disabledReason,
  variant,
}: SelectionActionButtonProps) => {
  const disabledReasonId = useId();
  const button = (
    <Button
      type='button'
      size='Small'
      variant={variant}
      isDisabled={!availability.isAvailable}
      aria-describedby={!availability.isAvailable && disabledReason ? disabledReasonId : undefined}
      onClick={action.onClick}>
      {action.label}
    </Button>
  );

  if (availability.isAvailable || !disabledReason) {
    return button;
  }

  return (
    <>
      <Tooltip title={disabledReason} position='top-center'>
        <TooltipTrigger asChild>
          <span>{button}</span>
        </TooltipTrigger>
      </Tooltip>
      <VisuallyHidden id={disabledReasonId}>{disabledReason}</VisuallyHidden>
    </>
  );
};

const SelectionOverflowMenu = ({
  action,
  ariaLabel,
}: {
  action: UnifiedMatchesSelectionBarAction;
  ariaLabel: string;
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const handleSelect = useCallback(() => {
    action.onClick();
    setIsOpen(false);
  }, [action]);

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <IconButton
          variant='Standard'
          size='Small'
          ariaLabel={ariaLabel}
          icon='icon-regular-three-dots-horizontal'
        />
      </PopoverTrigger>
      <PopoverContent ariaLabel={ariaLabel} align='end'>
        <Menu size='Medium'>
          <MenuItem value='ignore' title={action.label} onSelect={handleSelect} />
        </Menu>
      </PopoverContent>
    </Popover>
  );
};

const UnifiedMatchesSelectionBar = ({
  viewSelectionsAction,
  viewSelectionsButtonRef,
  licensingAction,
  enforcementAction,
  ignoreAction,
  overflowActions,
  className,
  hasTopMargin = true,
}: UnifiedMatchesSelectionBarProps) => {
  const translation = useTranslation();
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const {
    selections,
    licensingResults,
    licensingAvailability,
    enforcementAvailability,
    isSelectionLimitFeedbackVisible,
    clearSelections,
    dismissSelectionLimitFeedback,
  } = useUnifiedMatchesSelection();

  if (selections.length === 0 || licensingResults) {
    return null;
  }

  const selectedLabel = tPendingTranslation(
    '{count} selected',
    'Number of matches selected for a bulk action. {count} is the number selected.',
    translationKey('Label.UnifiedMatches.SelectedCount', TranslationNamespace.AgreementsManager),
    { count: String(selections.length) },
  );
  const clearSelectionLabel = tPendingTranslation(
    'Clear selection',
    'Clear every selected match in the current Matches tab.',
    translationKey('Action.UnifiedMatches.ClearSelection', TranslationNamespace.AgreementsManager),
  );
  const moreOptionsLabel = tPendingTranslation(
    'More options',
    'Accessible label for the selected matches overflow menu.',
    translationKey('Action.UnifiedMatches.MoreOptions', TranslationNamespace.AgreementsManager),
  );
  const selectionLimitLabel = tPendingTranslation(
    'You can select up to 250 matches.',
    'Message shown after a user tries to select more than 250 matches.',
    translationKey('Error.UnifiedMatches.SelectionLimit', TranslationNamespace.AgreementsManager),
  );
  const licensingDisabledReason = (() => {
    switch (licensingAvailability.disabledReason) {
      case UnifiedMatchesActionDisabledReason.SelectionLimitExceeded:
        return tPendingTranslation(
          'You can offer licenses to up to 10 matches at a time.',
          'License offer limit shown when more than 10 matches are selected.',
          translationKey(
            'Error.UnifiedMatches.LicensingSelectionLimit',
            TranslationNamespace.AgreementsManager,
          ),
        );
      case UnifiedMatchesActionDisabledReason.ContainsIneligibleItems:
        return tPendingTranslation(
          'One or more selected matches cannot receive a license offer.',
          'Reason bulk licensing is unavailable when a selected match is not eligible.',
          translationKey(
            'Error.UnifiedMatches.LicensingIneligible',
            TranslationNamespace.AgreementsManager,
          ),
        );
      case UnifiedMatchesActionDisabledReason.MissingIpFamily:
        return tPendingTranslation(
          'Every selected match must belong to an IP Family.',
          'Reason bulk licensing is unavailable when a selected match has no IP Family.',
          translationKey(
            'Error.UnifiedMatches.MissingIpFamily',
            TranslationNamespace.AgreementsManager,
          ),
        );
      case UnifiedMatchesActionDisabledReason.MixedIpFamilies:
        return tPendingTranslation(
          'You can offer licenses to matches from one IP Family at a time.',
          'License offer limit shown when selected matches use different IP Families.',
          translationKey(
            'Error.UnifiedMatches.MixedIpFamilies',
            TranslationNamespace.AgreementsManager,
          ),
        );
      case UnifiedMatchesActionDisabledReason.NoSelection:
      case undefined:
        return undefined;
    }
    return undefined;
  })();
  const enforcementDisabledReason = (() => {
    switch (enforcementAvailability.disabledReason) {
      case UnifiedMatchesActionDisabledReason.SelectionLimitExceeded:
        return tPendingTranslation(
          'Select up to 250 matches to take action.',
          'Reason bulk enforcement is unavailable when more than 250 matches are selected.',
          translationKey(
            'Error.UnifiedMatches.EnforcementSelectionLimit',
            TranslationNamespace.AgreementsManager,
          ),
        );
      case UnifiedMatchesActionDisabledReason.ContainsIneligibleItems:
        return tPendingTranslation(
          'One or more selected matches are not eligible for this action.',
          'Reason bulk enforcement is unavailable when a selected match is not eligible.',
          translationKey(
            'Error.UnifiedMatches.EnforcementIneligible',
            TranslationNamespace.AgreementsManager,
          ),
        );
      case UnifiedMatchesActionDisabledReason.NoSelection:
      case UnifiedMatchesActionDisabledReason.MissingIpFamily:
      case UnifiedMatchesActionDisabledReason.MixedIpFamilies:
      case undefined:
        return undefined;
    }
    return undefined;
  })();
  const effectiveLicensingAvailability =
    licensingAction?.onClick !== undefined && licensingAction.disabledReason === undefined
      ? licensingAvailability
      : EXTERNALLY_DISABLED_AVAILABILITY;
  const effectiveEnforcementAvailability =
    enforcementAction?.onClick !== undefined && enforcementAction.disabledReason === undefined
      ? enforcementAvailability
      : EXTERNALLY_DISABLED_AVAILABILITY;

  return (
    <>
      {isSelectionLimitFeedbackVisible ? (
        <Snackbar
          title={selectionLimitLabel}
          shouldAutoDismiss
          onClose={dismissSelectionLimitFeedback}
        />
      ) : null}
      <div
        className={`${hasTopMargin ? 'margin-top-medium' : ''} flex width-full flex-col gap-small bg-[rgb(from_var(--color-action-emphasis-background)_r_g_b/0.12)] padding-small radius-medium medium:flex-row medium:items-center ${className ?? ''}`}>
        <div className='flex [flex-wrap:wrap] items-center gap-small'>
          <span
            className='text-label-medium content-emphasis [font-variant-numeric:tabular-nums]'
            aria-live='polite'>
            {selectedLabel}
          </span>
          <Button type='button' size='Small' variant='Utility' onClick={clearSelections}>
            {clearSelectionLabel}
          </Button>
        </div>
        <div className='flex [flex-wrap:wrap] items-center gap-xsmall medium:margin-left-auto'>
          {viewSelectionsAction ? (
            <Button
              type='button'
              ref={viewSelectionsButtonRef}
              size='Small'
              variant='Standard'
              onClick={viewSelectionsAction.onClick}>
              {viewSelectionsAction.label}
            </Button>
          ) : null}
          {licensingAction ? (
            <SelectionActionButton
              action={licensingAction}
              availability={effectiveLicensingAvailability}
              disabledReason={licensingAction.disabledReason ?? licensingDisabledReason}
              variant='Emphasis'
            />
          ) : null}
          {enforcementAction ? (
            <SelectionActionButton
              action={enforcementAction}
              availability={effectiveEnforcementAvailability}
              disabledReason={enforcementAction.disabledReason ?? enforcementDisabledReason}
              variant='Standard'
            />
          ) : null}
          {ignoreAction ? (
            <SelectionOverflowMenu action={ignoreAction} ariaLabel={moreOptionsLabel} />
          ) : null}
          <span className='[display:contents]'>{overflowActions}</span>
        </div>
      </div>
    </>
  );
};

export default withTranslation(UnifiedMatchesSelectionBar, [
  TranslationNamespace.AgreementsManager,
]);
