/* oxlint-disable rbx/no-hardcoded-translation-string, typescript/no-unsafe-type-assertion -- Lifted verbatim from apps/creator-hub/modules/questionnaire during package extraction; pre-existing findings tracked for follow-up cleanup. */
import type { FunctionComponent } from 'react';
import React from 'react';
import type {
  V1Beta1AgeRecommendation as AgeRecommendation,
  V1Beta1CreatorOverrides as CreatorOverrides,
} from '@rbx/client-experience-guidelines-service/v1';
import { Radio as FoundationRadio, RadioGroup as FoundationRadioGroup } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  FormControlLabel,
  Radio,
  RadioGroup,
  Tooltip,
  Typography,
} from '@rbx/ui';

interface IncreaseMaturityButtonProps {
  disabled?: boolean;
  tooltipMsg?: string;
  onClick?: () => void;
}
const IncreaseMaturityButton: FunctionComponent<
  React.PropsWithChildren<IncreaseMaturityButtonProps>
> = ({ disabled, tooltipMsg, onClick }) => {
  const { translate } = useTranslation();

  let button = (
    <Button
      size='small'
      color='secondary'
      variant='contained'
      disabled={disabled}
      onClick={onClick}>
      {translate('Title.IncreaseMaturity') || 'Increase maturity'}
    </Button>
  );

  if (tooltipMsg !== undefined && disabled) {
    button = (
      <Tooltip data-testid='button-toolTip' title={tooltipMsg} arrow>
        <span>{button}</span>
      </Tooltip>
    );
  }

  return button;
};
interface IncreaseMaturityDialogProps {
  open: boolean;
  creatorOverrides: CreatorOverrides;
  onCancel: () => void;
  onSubmit: () => void;
  isSubmitting: boolean;
  onSelectionChange: (event: React.ChangeEvent<HTMLInputElement>, value: string) => void;
  selected: string;
}

const IncreaseMaturityDialog: FunctionComponent<
  React.PropsWithChildren<IncreaseMaturityDialogProps>
> = ({ open, creatorOverrides, onCancel, onSubmit, isSubmitting, onSelectionChange, selected }) => {
  const { translate } = useTranslation();

  return (
    <Dialog open={open} maxWidth='Medium' onClose={onCancel}>
      <DialogTitle>
        {translate('Title.IncreaseMaturityDialog') ||
          'Please indicate your preferred Content Maturity'}
      </DialogTitle>
      <DialogContent>
        <DialogContentText id='dialog-content-text-describe-id'>
          <Typography align='center'>
            {translate('Message.IncreaseMaturityDialog') ||
              'The content maturity label displayed for your experience will always be the higher label between the questionnaire result and the content maturity label selected here.'}
          </Typography>
        </DialogContentText>
        <RadioGroup value={selected} onChange={onSelectionChange}>
          {creatorOverrides?.allowedCreatorOverratedAgeRecommendations &&
            creatorOverrides?.allowedCreatorOverratedAgeRecommendations?.map(
              (ageRecommendation: AgeRecommendation) => {
                return (
                  <FormControlLabel
                    key={ageRecommendation.displayName}
                    value={ageRecommendation.minimumAge}
                    label={
                      <Typography variant='body1' color='primary'>
                        {ageRecommendation.displayName}
                      </Typography>
                    }
                    control={<Radio aria-label={ageRecommendation.displayName as string} />}
                  />
                );
              },
            )}
          <FormControlLabel
            value='-1'
            label={
              <Typography variant='body1' color='primary'>
                Use questionnaire result
              </Typography>
            }
            control={<Radio aria-label='Use questionnaire result' />}
          />
        </RadioGroup>
      </DialogContent>
      <DialogActions>
        <Button
          size='large'
          variant='contained'
          aria-label='Cancel'
          color='secondary'
          onClick={onCancel}>
          Cancel
        </Button>
        <Button
          size='large'
          variant='contained'
          aria-label={translate('Button.Submit')}
          color='primaryBrand'
          loading={isSubmitting}
          onClick={onSubmit}>
          {translate('Button.Submit')}
        </Button>
      </DialogActions>
    </Dialog>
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
}

/**
 * `IncreaseMaturityDialog`'s content in Foundation, for hosts that show it as a step of their own
 * dialog: a nested `@rbx/ui` dialog can't take pointer or keyboard input over a Foundation modal.
 */
const IncreaseMaturityOptions: FunctionComponent<IncreaseMaturityOptionsProps> = ({
  creatorOverrides,
  selected,
  onSelectionChange,
  isDisabled = false,
}) => {
  const { translate } = useTranslation();

  return (
    <div className='flex flex-col gap-medium'>
      <h3 className='margin-none text-title-large content-emphasis'>
        {translate('Title.IncreaseMaturityDialog')}
      </h3>
      <p className='margin-none text-body-medium content-default'>
        {translate('Message.IncreaseMaturityDialog')}
      </p>
      <FoundationRadioGroup
        value={selected}
        onValueChange={onSelectionChange}
        isDisabled={isDisabled}
        size='Medium'
        placement='Start'
        className='gap-small'>
        {(creatorOverrides?.allowedCreatorOverratedAgeRecommendations ?? []).map(
          (ageRecommendation) => (
            <FoundationRadio
              key={ageRecommendation.minimumAge}
              value={String(ageRecommendation.minimumAge)}
              label={ageRecommendation.displayName ?? ''}
            />
          ),
        )}
        <FoundationRadio
          value='-1'
          label={translate('Label.UseQuestionnaireResult') || 'Use questionnaire result'}
        />
      </FoundationRadioGroup>
    </div>
  );
};

export {
  IncreaseMaturityButton,
  IncreaseMaturityDialog,
  IncreaseMaturityOptions,
  getSelectedMaturity,
};
