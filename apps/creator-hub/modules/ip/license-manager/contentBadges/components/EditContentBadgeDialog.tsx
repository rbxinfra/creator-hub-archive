import type { FunctionComponent } from 'react';
import { useState } from 'react';
import { Badge } from '@rbx/client-content-licensing-api/v1';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
  Radio,
  RadioGroup,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { useContentBadgeCopy } from '../hooks/useContentBadgeCopy';

const NO_BADGE_OPTION = 'NoBadge';

type BadgeOption = Badge | typeof NO_BADGE_OPTION;

const BADGE_OPTIONS: readonly BadgeOption[] = [Badge.Official, Badge.Licensed, NO_BADGE_OPTION];

const isBadgeOption = (value: string): value is BadgeOption =>
  BADGE_OPTIONS.some((option) => option === value);

// One choice per piece of content while the service accepts a single badge.
const toBadgeOption = (badges: Badge[]): BadgeOption => badges.at(0) ?? NO_BADGE_OPTION;

const toBadges = (option: BadgeOption): Badge[] => (option === NO_BADGE_OPTION ? [] : [option]);

interface EditContentBadgeDialogProps {
  title: string;
  description: string;
  /** Selected when the dialog opens. Nothing is selected when absent. */
  initialValue?: Badge[];
  isSaving: boolean;
  onClose: () => void;
  onSave: (badges: Badge[]) => void;
}

const EditContentBadgeDialog: FunctionComponent<EditContentBadgeDialogProps> = ({
  title,
  description,
  initialValue,
  isSaving,
  onClose,
  onSave,
}) => {
  const { translate } = useTranslation();
  const { labels, descriptions, noBadgeLabel, noBadgeDescription } = useContentBadgeCopy();
  const initialOption = initialValue ? toBadgeOption(initialValue) : undefined;
  const [value, setValue] = useState<BadgeOption | undefined>(initialOption);

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
      size='Small'
      isModal
      hasCloseAffordance={false}>
      <DialogContent>
        <DialogBody className='flex flex-col gap-medium'>
          <div className='flex flex-col gap-xsmall'>
            <DialogTitle className='text-heading-small margin-y-none'>{title}</DialogTitle>
            <span className='text-body-medium content-default'>{description}</span>
          </div>
          <RadioGroup
            size='Medium'
            value={value ?? ''}
            isDisabled={isSaving}
            onValueChange={(next) => {
              if (isBadgeOption(next)) {
                setValue(next);
              }
            }}>
            {BADGE_OPTIONS.map((option) => (
              <Radio
                key={option}
                value={option}
                label={option === NO_BADGE_OPTION ? noBadgeLabel : labels[option]}
                hint={option === NO_BADGE_OPTION ? noBadgeDescription : descriptions[option]}
              />
            ))}
          </RadioGroup>
        </DialogBody>
        <DialogFooter className='flex flex-row gap-small width-full'>
          <Button
            variant='Emphasis'
            size='Medium'
            className='basis-0 grow-1'
            isDisabled={value === undefined || value === initialOption}
            isLoading={isSaving}
            onClick={() => {
              if (value !== undefined) {
                onSave(toBadges(value));
              }
            }}>
            {translate('Action.Save')}
          </Button>
          <Button
            variant='Standard'
            size='Medium'
            className='basis-0 grow-1'
            isDisabled={isSaving}
            onClick={onClose}>
            {translate('Action.Cancel')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default EditContentBadgeDialog;
