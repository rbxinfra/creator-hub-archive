import type { ChangeEvent, FocusEvent, FunctionComponent } from 'react';
import { useCallback, useMemo } from 'react';
import { RestrictToVerticalAxis } from '@dnd-kit/abstract/modifiers';
import { closestCenter } from '@dnd-kit/collision';
import { RestrictToElement } from '@dnd-kit/dom/modifiers';
import { useSortable } from '@dnd-kit/react/sortable';
import { useFlag } from '@rbx/flags';
import { IconButton, TableCell, TableRow, TextInput } from '@rbx/foundation-ui';
import { useTranslationWithNamespace } from '@rbx/intl';
import { presetChatViolationReasonsEnabled } from '@generated/flags/presetChat';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  MaxPresetLength,
  MinPresetLength,
  collapseWhitespace,
} from '../constants/presetChatConstants';
import useTextFieldValidation from '../hooks/useTextFieldValidation';
import type { Preset, PresetStatus } from '../types';
import QuickWordsStatusBadge from './QuickWordsStatusBadge';

type PresetRowProps = {
  preset: Preset;
  index: number;
  canDelete: boolean;
  isDisabled?: boolean;
  overrideStatus?: PresetStatus;
  getContainerElement: () => HTMLElement | null;
  onTextChange: (id: string, text: string) => void;
  onDelete: (id: string) => void;
};

const PresetRow: FunctionComponent<PresetRowProps> = ({
  preset,
  index,
  canDelete,
  isDisabled,
  overrideStatus,
  getContainerElement,
  onTextChange,
  onDelete,
}) => {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.PresetChat);
  // Until the flag resolves, rows show a plain Not approved, as they did before reasons existed.
  const { value: isViolationReasonsEnabled } = useFlag(presetChatViolationReasonsEnabled);

  const modifiers = useMemo(
    () => [RestrictToVerticalAxis, RestrictToElement.configure({ element: getContainerElement })],
    [getContainerElement],
  );

  const { handleRef, isDragging, ref } = useSortable({
    id: preset.id,
    index,
    disabled: isDisabled,
    collisionDetector: closestCenter,
    modifiers,
  });

  const handleChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      onTextChange(preset.id, event.target.value);
    },
    [onTextChange, preset.id],
  );

  const { hasError, markFocused, markBlurred } = useTextFieldValidation(
    preset.text,
    MinPresetLength,
    preset.isNew,
  );

  const handleBlur = useCallback(
    (event: FocusEvent<HTMLInputElement>) => {
      markBlurred();
      const collapsed = collapseWhitespace(event.target.value);
      if (collapsed !== event.target.value) {
        onTextChange(preset.id, collapsed);
      }
    },
    [markBlurred, onTextChange, preset.id],
  );

  const handleDelete = useCallback(() => {
    onDelete(preset.id);
  }, [onDelete, preset.id]);

  return (
    <TableRow ref={ref} className={isDragging ? 'opacity-[0.5]' : ''}>
      <TableCell className='[width:215px] [height:auto] padding-y-medium'>
        <TextInput
          variant='Contrast'
          size='XSmall'
          inputContainerClassName={hasError ? 'stroke-standard' : undefined}
          placeholder={translate('Label.PresetPlaceholder')}
          aria-label={translate('Label.PresetTextInput')}
          isDisabled={isDisabled}
          maxLength={MaxPresetLength}
          value={preset.text}
          onChange={handleChange}
          onFocus={markFocused}
          onBlur={handleBlur}
          hasError={hasError}
          error={
            hasError
              ? translate('Label.InputRequirements', {
                  min: String(MinPresetLength),
                  max: String(MaxPresetLength),
                })
              : undefined
          }
        />
      </TableCell>
      <TableCell className='[height:auto] padding-y-medium'>
        <QuickWordsStatusBadge
          status={preset.state}
          overrideStatus={overrideStatus}
          rejectionReason={isViolationReasonsEnabled ? preset.rejectionReason : undefined}
        />
      </TableCell>
      <TableCell className='[text-align:right] [height:auto] padding-y-medium'>
        <div className='flex items-center justify-end gap-small'>
          {canDelete ? (
            <IconButton
              variant='Utility'
              size='Small'
              icon='icon-regular-trash-can'
              isDisabled={isDisabled}
              ariaLabel={translate('Action.DeletePreset')}
              onClick={handleDelete}
            />
          ) : null}
          <div ref={handleRef} className='[touch-action:none] [cursor:grab]'>
            <IconButton
              variant='Utility'
              size='Small'
              icon='icon-regular-three-bars-horizontal-triangles-vertical'
              isDisabled={isDisabled}
              ariaLabel={translate('Action.ReorderPreset')}
            />
          </div>
        </div>
      </TableCell>
    </TableRow>
  );
};

export default PresetRow;
