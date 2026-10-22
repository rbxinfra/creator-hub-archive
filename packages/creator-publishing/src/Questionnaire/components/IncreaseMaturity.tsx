import type { FunctionComponent } from 'react';
import React, { useEffect, useRef } from 'react';
import type { V1Beta1CreatorOverrides as CreatorOverrides } from '@rbx/client-experience-guidelines-service/v1';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
  Radio,
  RadioGroup,
  Tooltip,
  TooltipTrigger,
} from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { TranslationNamespace } from '../constants/translationNamespaces';
import useTooltipInteractions from '../hooks/useTooltipInteractions';

interface IncreaseMaturityButtonProps {
  disabled?: boolean;
  tooltipMsg?: string;
  onClick?: () => void;
}

const IncreaseMaturityButton: FunctionComponent<
  React.PropsWithChildren<IncreaseMaturityButtonProps>
> = ({ disabled, tooltipMsg, onClick }) => {
  const { translate } = useTranslation();
  const { tooltipProps, triggerProps } = useTooltipInteractions();
  const label = translate('Title.IncreaseMaturity');
  if (tooltipMsg === undefined || !disabled) {
    return (
      <Button variant='Standard' size='Small' isDisabled={disabled} onClick={onClick}>
        {label}
      </Button>
    );
  }
  // A natively disabled button gets no pointer or focus events, so the reason would be unreachable.
  // `asChild` renders it `aria-disabled` instead (no maturity action), so the reason remains
  // reachable with mouse, touch, keyboard, and screen readers.
  return (
    <Tooltip position='bottom-center' title={tooltipMsg} {...tooltipProps}>
      <TooltipTrigger asChild>
        <Button asChild variant='Standard' size='Small' isDisabled>
          <button type='button' {...triggerProps}>
            {label}
          </button>
        </Button>
      </TooltipTrigger>
    </Tooltip>
  );
};

/** The selection for a creator's current override; `-1` uses the questionnaire result. */
const getSelectedMaturity = (creatorOverrides: CreatorOverrides | null): string =>
  (creatorOverrides?.creatorOverratedAgeRecommendation?.minimumAge ?? -1).toString();

interface IncreaseMaturityOptionsProps {
  creatorOverrides: CreatorOverrides | null;
  selected: string;
  onSelectionChange: (value: string) => void;
  isDisabled?: boolean;
  /** Hosts that already title the choice (e.g. a dialog's `DialogTitle`) hide the inline heading. */
  showHeading?: boolean;
}

/**
 * The increase-maturity choice: the allowed higher maturities plus "use questionnaire result". Used
 * by `IncreaseMaturityDialog`, and directly by hosts that show it as a step of their own dialog.
 */
const IncreaseMaturityOptions: FunctionComponent<IncreaseMaturityOptionsProps> = ({
  creatorOverrides,
  selected,
  onSelectionChange,
  isDisabled = false,
  showHeading = true,
}) => {
  const { translate } = useTranslation();

  return (
    <div className='flex flex-col gap-medium'>
      {showHeading && (
        <h3 className='margin-none text-title-large content-emphasis'>
          {translate('Title.IncreaseMaturityDialog')}
        </h3>
      )}
      <p className='margin-none text-body-medium content-default'>
        {translate('Message.IncreaseMaturityDialog')}
      </p>
      <RadioGroup
        value={selected}
        onValueChange={onSelectionChange}
        isDisabled={isDisabled}
        size='Medium'
        placement='Start'
        className='gap-small'>
        {(creatorOverrides?.allowedCreatorOverratedAgeRecommendations ?? []).map(
          (ageRecommendation) => (
            <Radio
              key={ageRecommendation.minimumAge}
              value={String(ageRecommendation.minimumAge)}
              label={ageRecommendation.displayName ?? ''}
            />
          ),
        )}
        <Radio value='-1' label={translate('Label.UseQuestionnaireResult')} />
      </RadioGroup>
    </div>
  );
};

interface IncreaseMaturityDialogProps {
  open: boolean;
  creatorOverrides: CreatorOverrides | null;
  onCancel: () => void;
  onSubmit: () => void;
  isSubmitting: boolean;
  onSelectionChange: (value: string) => void;
  selected: string;
}

const IncreaseMaturityDialogContent: FunctionComponent<IncreaseMaturityDialogProps> = ({
  open,
  creatorOverrides,
  onCancel,
  onSubmit,
  isSubmitting,
  onSelectionChange,
  selected,
}) => {
  const { translate } = useTranslation();
  // Opened from state rather than a Radix `DialogTrigger`, so the dialog has no trigger to return
  // focus to on close; restore it to whatever opened the dialog (the Increase maturity button).
  const returnFocusRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (open) {
      returnFocusRef.current =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      return undefined;
    }
    const element = returnFocusRef.current;
    returnFocusRef.current = null;
    if (!element) {
      return undefined;
    }
    const frame = requestAnimationFrame(() => element.focus());
    return () => cancelAnimationFrame(frame);
  }, [open]);

  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        // Escape, the backdrop, and the close button can't abandon a save in progress.
        if (!isOpen && !isSubmitting) {
          onCancel();
        }
      }}
      size='Medium'
      isModal
      hasCloseAffordance={!isSubmitting}
      closeLabel={translate('Action.Close' /* in TranslationNamespace.Controls */)}>
      <DialogContent>
        <DialogBody className='flex flex-col gap-medium'>
          <DialogTitle className='text-heading-small margin-none'>
            {translate('Title.IncreaseMaturityDialog')}
          </DialogTitle>
          <IncreaseMaturityOptions
            creatorOverrides={creatorOverrides}
            selected={selected}
            onSelectionChange={onSelectionChange}
            isDisabled={isSubmitting}
            showHeading={false}
          />
        </DialogBody>
        <DialogFooter className='flex items-center justify-end gap-small'>
          <Button variant='Standard' size='Medium' isDisabled={isSubmitting} onClick={onCancel}>
            {translate('Button.Cancel')}
          </Button>
          <Button
            variant='Emphasis'
            size='Medium'
            isLoading={isSubmitting}
            isDisabled={isSubmitting}
            onClick={onSubmit}>
            {translate('Button.Submit')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

// The V1 landing page that opens this dialog doesn't load `Controls` (the close label) itself.
const IncreaseMaturityDialog = withTranslation(IncreaseMaturityDialogContent, [
  TranslationNamespace.DeveloperQuestionnaire,
  TranslationNamespace.Controls,
]);

export {
  IncreaseMaturityButton,
  IncreaseMaturityDialog,
  IncreaseMaturityOptions,
  getSelectedMaturity,
};
