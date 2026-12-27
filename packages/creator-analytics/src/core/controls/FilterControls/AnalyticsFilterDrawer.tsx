import React, {
  createContext,
  type FC,
  type PropsWithChildren,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import {
  Alert,
  Button,
  Checkbox,
  Icon,
  ProgressCircle,
  SheetActions,
  SheetBody,
  SheetContent,
  SheetRoot,
  SheetTitle,
  Tooltip,
  TooltipTrigger,
} from '@rbx/foundation-ui';
import {
  CONTROLS_TRANSLATION_NAMESPACE as CONTROLS_NAMESPACE,
  ANALYTICS_TRANSLATION_NAMESPACE as ANALYTICS_NAMESPACE,
  type TranslationDescriptor,
} from '../../types/metadata';
import {
  DialogEventEmitterSource,
  FilterDrawerEventEmitterProvider,
  useFilterDrawerEventEmitterContext,
  usePendingDialogState,
} from '../DialogEventEmitter';
import { useControlTranslation } from '../useControlTranslation';
import { AnalyticsDebouncedTextInput } from './AnalyticsDebouncedTextInput';
import { AnalyticsFilterStringChoice } from './AnalyticsFilterStringChoice';

const MAX_CHECKBOX_OPTIONS = 6;
const DrawerTranslateContext =
  createContext<AnalyticsFilterDrawerProps['translateLabel']>(undefined);

export type AnalyticsFilterDrawerProps = PropsWithChildren<{
  readonly title: string;
  readonly open: boolean;
  readonly onClose: () => void;
  readonly onResetAll?: () => void;
  readonly applyLabel?: string;
  readonly translateLabel?: (descriptor: TranslationDescriptor) => string;
}>;

export const AnalyticsFilterDrawer: FC<AnalyticsFilterDrawerProps> = ({
  children,
  title,
  open,
  onClose: givenOnClose,
  onResetAll: givenOnResetAll,
  applyLabel,
  translateLabel,
}) => {
  const { translate } = useControlTranslation(translateLabel);

  const emitter = useMemo(() => new DialogEventEmitterSource(), []);

  const handleClose = useCallback(() => {
    emitter.reset();
    givenOnClose();
  }, [emitter, givenOnClose]);

  const handleApply = useCallback(() => {
    emitter.apply();
    givenOnClose();
  }, [emitter, givenOnClose]);

  const handleResetAll = useCallback(() => {
    if (givenOnResetAll) {
      givenOnResetAll();
      return;
    }
    emitter.clear();
  }, [emitter, givenOnResetAll]);

  const resolvedApplyLabel =
    applyLabel ?? translate({ key: 'Action.Apply', namespace: CONTROLS_NAMESPACE });
  const closeLabel = translate({ key: 'Action.Close', namespace: CONTROLS_NAMESPACE });
  const resetAllLabel = translate({ key: 'Action.ResetAll', namespace: ANALYTICS_NAMESPACE });
  const resetAllTooltip = translate({
    key: 'Description.FilterDrawer.ResetAllClosesAndClears',
    namespace: ANALYTICS_NAMESPACE,
  });

  return (
    <SheetRoot
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          handleClose();
        }
      }}>
      <SheetContent largeScreenVariant='side' closeLabel={closeLabel}>
        <SheetTitle>{title}</SheetTitle>
        <SheetBody className='flex flex-col gap-large padding-y-medium'>
          <FilterDrawerEventEmitterProvider emitter={emitter}>
            <DrawerTranslateContext.Provider value={translate}>
              {children}
            </DrawerTranslateContext.Provider>
          </FilterDrawerEventEmitterProvider>
        </SheetBody>
        <SheetActions className='flex gap-small'>
          <Button variant='Emphasis' size='Medium' className='grow-1 basis-0' onClick={handleApply}>
            {resolvedApplyLabel}
          </Button>
          <Button variant='Standard' size='Medium' className='grow-1 basis-0' onClick={handleClose}>
            {closeLabel}
          </Button>
          {givenOnResetAll ? (
            <Tooltip position='top-center' title={resetAllTooltip}>
              <TooltipTrigger asChild>
                <Button
                  variant='Utility'
                  size='Medium'
                  className='grow-1 basis-0'
                  onClick={handleResetAll}>
                  {resetAllLabel}
                </Button>
              </TooltipTrigger>
            </Tooltip>
          ) : (
            <Button
              variant='Utility'
              size='Medium'
              className='grow-1 basis-0'
              onClick={handleResetAll}>
              {resetAllLabel}
            </Button>
          )}
        </SheetActions>
      </SheetContent>
    </SheetRoot>
  );
};

export type AnalyticsFilterDrawerGroupProps = PropsWithChildren<{
  readonly name: string;
  readonly isInitiallyCollapsed?: boolean;
}>;

export const AnalyticsFilterDrawerGroup: FC<AnalyticsFilterDrawerGroupProps> = ({
  children,
  name,
  isInitiallyCollapsed = false,
}) => {
  const [isExpanded, setExpanded] = useState(!isInitiallyCollapsed);

  return (
    <div className='flex flex-col gap-medium'>
      <button
        type='button'
        className='flex items-center justify-between width-full cursor-pointer bg-none stroke-none padding-y-xsmall text-align-x-left'
        aria-expanded={isExpanded}
        onClick={() => setExpanded((prev) => !prev)}>
        <span className='text-title-medium content-emphasis'>{name}</span>
        <Icon
          name={isExpanded ? 'icon-regular-chevron-large-up' : 'icon-regular-chevron-large-down'}
          size='Small'
        />
      </button>
      <div className={isExpanded ? 'flex flex-col gap-medium' : 'hidden'}>{children}</div>
    </div>
  );
};

export type AnalyticsFilterDrawerEnumChoiceProps<T extends string> = {
  readonly name: string;
  readonly description?: ReactNode;
  readonly enumOptions: readonly T[];
  readonly initial: T[];
  readonly formatOption: 'literal' | ((option: T) => string);
  readonly onChangeSubmit?: (newValue: T[]) => void;
  readonly multiple?: boolean;
  readonly overrideSignal?: T[];
  readonly optionOrder?: readonly T[];
  readonly isLoading?: boolean;
  readonly errorMessage?: string;
};

export function AnalyticsFilterDrawerEnumChoice<T extends string>({
  name,
  description,
  enumOptions,
  initial,
  formatOption: formatOptionGiven,
  onChangeSubmit,
  multiple = false,
  overrideSignal,
  optionOrder,
  isLoading,
  errorMessage,
}: AnalyticsFilterDrawerEnumChoiceProps<T>) {
  const emitter = useFilterDrawerEventEmitterContext();
  const [current, setCurrent] = usePendingDialogState(
    initial,
    emitter,
    isLoading || enumOptions.length === 0 ? undefined : onChangeSubmit,
    overrideSignal,
  );

  const drawerTranslate = useContext(DrawerTranslateContext);
  const { translate } = useControlTranslation(drawerTranslate);
  const orderedOptions = useMemo<T[]>(() => {
    if (!optionOrder || optionOrder.length === 0) {
      return [...enumOptions];
    }
    const ordered = optionOrder.filter((opt) => enumOptions.includes(opt));
    const remaining = enumOptions.filter((opt) => !ordered.includes(opt));
    return [...ordered, ...remaining];
  }, [enumOptions, optionOrder]);

  const formatOption = useCallback(
    (opt: T): string => (formatOptionGiven === 'literal' ? opt : formatOptionGiven(opt)),
    [formatOptionGiven],
  );

  return (
    <div className='flex flex-col gap-small'>
      <div className='flex flex-col gap-xxsmall'>
        <span className='text-title-small content-emphasis'>{name}</span>
        {description ? <div className='text-body-small content-muted'>{description}</div> : null}
      </div>
      {errorMessage && (
        <Alert variant='Feedback' severity='Error' aria-label={name} hasCloseAffordance={false}>
          {errorMessage}
        </Alert>
      )}
      {isLoading ? (
        <ProgressCircle size='Small' variant='Indeterminate' ariaLabel={name} />
      ) : orderedOptions.length === 0 ? (
        !errorMessage && (
          <AnalyticsFilterStringChoice
            ariaLabel={name}
            selectedOptions={[]}
            options={[]}
            formatOption='literal'
            onChange={setCurrent}
            helperText={translate({
              key: 'Label.NoValuesAvailable',
              namespace: ANALYTICS_NAMESPACE,
            })}
          />
        )
      ) : orderedOptions.length <= MAX_CHECKBOX_OPTIONS && multiple ? (
        <div className='flex flex-col gap-xsmall'>
          {orderedOptions.map((option) => {
            const optionLabel = formatOption(option);
            const checked = current.includes(option);
            return (
              <Checkbox
                key={option}
                size='Small'
                label={optionLabel}
                isChecked={checked}
                onCheckedChange={(nextChecked) => {
                  if (nextChecked === true) {
                    setCurrent([...current, option]);
                  } else {
                    setCurrent(current.filter((item) => item !== option));
                  }
                }}
              />
            );
          })}
        </div>
      ) : (
        <AnalyticsFilterStringChoice
          ariaLabel={name}
          multiple={multiple}
          selectedOptions={current}
          options={orderedOptions}
          formatOption={formatOption}
          onChange={setCurrent}
          isLoading={isLoading}
        />
      )}
    </div>
  );
}

export const AnalyticsFilterDrawerTextChoice: FC<{
  readonly name: string;
  readonly initial?: string;
  readonly onChangeSubmit?: (newValue: string[]) => void;
}> = ({ name, initial = '', onChangeSubmit }) => {
  const initialArray = useMemo(() => [initial], [initial]);
  const emitter = useFilterDrawerEventEmitterContext();
  const [current, setCurrent] = usePendingDialogState(initialArray, emitter, onChangeSubmit);

  return (
    <div className='flex flex-col gap-small'>
      <AnalyticsDebouncedTextInput
        label={name}
        value={current[0] ?? ''}
        onDebouncedChange={(nextValue) => setCurrent([nextValue])}
      />
    </div>
  );
};
