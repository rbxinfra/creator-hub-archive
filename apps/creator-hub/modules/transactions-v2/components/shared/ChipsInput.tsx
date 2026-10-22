import { type FC, type PointerEvent, useCallback, useRef } from 'react';
import { useController, useForm } from 'react-hook-form';
import { TextInput } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import DismissibleFilterChip, { type FilterChipAppearance } from './DismissibleFilterChip';

export interface ChipsInputProps {
  values: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  ariaLabel: string;
  helperText?: React.ReactNode;
  allowSpacesInValues?: boolean;
  onReject?: (value: string, reason: 'duplicate' | 'empty') => void;
  chipAppearance?: FilterChipAppearance;
  className?: string;
}

interface ChipsInputForm {
  draft: string;
}

interface ChipItemProps {
  value: string;
  onRemove: (value: string) => void;
  appearance: FilterChipAppearance;
}

const tokenize = (raw: string, allowSpacesInValues: boolean): string[] =>
  raw
    .split(allowSpacesInValues ? /,+/ : /[,\s]+/)
    .map((token) => token.trim())
    .filter(Boolean);

const ChipItem: FC<ChipItemProps> = ({ value, onRemove, appearance }) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const handleRemove = useCallback(() => onRemove(value), [onRemove, value]);
  return (
    <DismissibleFilterChip
      text={value}
      appearance={appearance}
      onRemove={handleRemove}
      ariaLabel={tPendingTranslation(
        'Remove {value}',
        'Accessible action to remove a filter value; {value} is the displayed value',
        translationKey('Aria.RemoveChip', TranslationNamespace.Wallet),
        { value },
      )}
    />
  );
};

const ChipsInput: FC<ChipsInputProps> = ({
  values,
  onChange,
  placeholder,
  ariaLabel,
  helperText,
  allowSpacesInValues = false,
  onReject,
  chipAppearance = 'standard',
  className,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const { control, getValues, setValue } = useForm<ChipsInputForm>({
    defaultValues: { draft: '' },
  });
  const { field } = useController({ control, name: 'draft' });

  const commit = useCallback(
    (raw: string) => {
      const tokens = tokenize(raw, allowSpacesInValues);
      if (tokens.length === 0) {
        onReject?.(raw, 'empty');
        return;
      }
      const next = [...values];
      tokens.forEach((token) => {
        if (next.includes(token)) {
          onReject?.(token, 'duplicate');
        } else {
          next.push(token);
        }
      });
      if (next.length !== values.length) {
        onChange(next);
      }
    },
    [allowSpacesInValues, onChange, onReject, values],
  );

  const clearDraft = useCallback(() => setValue('draft', ''), [setValue]);
  const removeValue = useCallback(
    (value: string) => onChange(values.filter((candidate) => candidate !== value)),
    [onChange, values],
  );
  const handlePointerDown = useCallback((event: PointerEvent<HTMLDivElement>) => {
    if (!(event.target instanceof Element) || !event.target.closest('button')) {
      inputRef.current?.focus();
    }
  }, []);
  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLInputElement>) => {
      const draft = getValues('draft');
      if (event.key === 'Backspace' && draft.length === 0 && values.length > 0) {
        event.preventDefault();
        onChange(values.slice(0, -1));
        return;
      }
      if (event.key !== 'Enter' && event.key !== ',' && event.key !== 'Tab') {
        return;
      }
      if (draft.length === 0) {
        if (event.key === 'Enter') {
          event.preventDefault();
        }
        return;
      }
      if (event.key !== 'Tab') {
        event.preventDefault();
      }
      commit(draft);
      clearDraft();
    },
    [clearDraft, commit, getValues, onChange, values],
  );
  const handlePaste = useCallback(
    (event: React.ClipboardEvent<HTMLInputElement>) => {
      const text = event.clipboardData.getData('text');
      const separator = allowSpacesInValues ? /,/ : /[,\s]/;
      if (!text || !separator.test(text)) {
        return;
      }
      event.preventDefault();
      commit(`${getValues('draft')}${text}`);
      clearDraft();
    },
    [allowSpacesInValues, clearDraft, commit, getValues],
  );
  const handleBlur = useCallback(() => {
    const draft = getValues('draft');
    if (draft.length > 0) {
      commit(draft);
      clearDraft();
    }
    field.onBlur();
  }, [clearDraft, commit, field, getValues]);
  const setInputRef = useCallback(
    (element: HTMLInputElement | null) => {
      inputRef.current = element;
      field.ref(element);
    },
    [field],
  );

  return (
    <div className={`width-full ${className ?? ''}`} onPointerDown={handlePointerDown}>
      <TextInput
        ref={setInputRef}
        name={field.name}
        size='Medium'
        variant='Standard'
        value={field.value}
        placeholder={values.length === 0 ? placeholder : undefined}
        aria-label={ariaLabel}
        helperText={helperText}
        onChange={field.onChange}
        onKeyDown={handleKeyDown}
        onPaste={handlePaste}
        onBlur={handleBlur}
        leadingIconNode={values.map((value) => (
          <ChipItem key={value} value={value} onRemove={removeValue} appearance={chipAppearance} />
        ))}
        inputContainerClassName={
          values.length > 0
            ? '![height:auto] min-height-1000 [flex-wrap:wrap] padding-y-xsmall [&>input]:![width:auto] [&>input]:min-width-[80px] [&>input]:grow'
            : undefined
        }
      />
    </div>
  );
};

export default ChipsInput;
