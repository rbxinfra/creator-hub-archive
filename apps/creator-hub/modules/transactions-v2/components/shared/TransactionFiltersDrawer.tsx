import { type FC, useCallback, useMemo } from 'react';
import { useController, useForm, useWatch } from 'react-hook-form';
import type {
  EarningsSource,
  FiatMovementType,
  VirtualTransactionType,
} from '@rbx/client-transaction-history-api/v1';
import type { TTailwindIconClass } from '@rbx/foundation-tailwind/classes';
import {
  Button,
  Checkbox,
  Icon,
  Radio,
  RadioGroup,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetRoot,
  SheetTitle,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import InfoTooltip from '@modules/creator-wallets/components/InfoTooltip';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  EMPTY_WALLET_FILTER_STATE,
  type TransactionSourceFilter,
  type TransactionTypeFlag,
  type WalletFilterState,
} from '../../types';
import ChipsInput from './ChipsInput';
import styles from './TransactionSheet.module.css';

export interface TransactionFilterOption {
  value: string;
  label: string;
}

export type TransactionTypeFilterOption =
  | {
      field: 'fiatMovementTypes';
      value: FiatMovementType;
      label: string;
    }
  | {
      field: 'earningsSources';
      value: EarningsSource;
      label: string;
    }
  | {
      field: 'virtualTransactionTypes';
      value: VirtualTransactionType;
      label: string;
    }
  | {
      field: 'flag';
      value: TransactionTypeFlag;
      label: string;
    };

export interface TransactionAmountFilterOption extends TransactionFilterOption {
  key: string;
  boundIcon?: TTailwindIconClass;
  minimumLabel?: string;
  maximumLabel?: string;
  openEndedSuffix?: string;
}

export interface TransactionFiltersConfig {
  statusField: 'fiatStatuses' | 'virtualStatuses';
  typeOptions: readonly TransactionTypeFilterOption[];
  statusOptions: readonly TransactionFilterOption[];
  amountOptions: readonly TransactionAmountFilterOption[];
  amountTooltip: string;
  usePayoutStatusFilter?: boolean;
  transactionIdKind: 'wallet' | 'robux';
}

export interface TransactionFiltersDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: WalletFilterState;
  config: TransactionFiltersConfig;
  onApply: (next: WalletFilterState) => void;
  onReset: () => void;
}

// Aligns a radio's nested field with the radio label (Medium control + label gap).
const NESTED_FIELD_CLASS_NAME = 'padding-left-[calc(var(--size-600)+var(--gap-medium))]';

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

const toggleValue = (values: string[], value: string): string[] =>
  values.includes(value) ? values.filter((item) => item !== value) : [...values, value];

const isSource = (value: string): value is TransactionSourceFilter =>
  value === 'all' || value === 'users' || value === 'groups' || value === 'roblox';

const Section: FC<{
  title: string;
  children: React.ReactNode;
  hasLargeTitle?: boolean;
  titleAccessory?: React.ReactNode;
}> = ({ title, children, hasLargeTitle = false, titleAccessory }) => {
  const heading = (
    <h3
      className={`${hasLargeTitle ? 'text-title-large' : 'text-title-medium'} content-emphasis margin-none`}>
      {title}
    </h3>
  );
  return (
    <section className='flex flex-col gap-medium'>
      {titleAccessory ? (
        <div className='flex items-center gap-xsmall'>
          {heading}
          <span className='[display:contents]'>{titleAccessory}</span>
        </div>
      ) : (
        heading
      )}
      <div className='[display:contents]'>{children}</div>
    </section>
  );
};

const OptionGrid: FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className='grid gap-medium [grid-template-columns:repeat(2,minmax(0,1fr))]'>{children}</div>
);

interface OptionSectionProps {
  title: string;
  allLabel: string;
  options: readonly TransactionFilterOption[];
  value: unknown;
  onChange: (value: string[]) => void;
}

interface OptionCheckboxProps {
  option: TransactionFilterOption;
  selected: string[];
  onChange: (value: string[]) => void;
}

const OptionCheckbox: FC<OptionCheckboxProps> = ({ option, selected, onChange }) => {
  const toggle = useCallback(
    () => onChange(toggleValue(selected, option.value)),
    [onChange, option.value, selected],
  );
  return (
    <Checkbox
      size='Medium'
      placement='Start'
      label={option.label}
      isChecked={selected.includes(option.value)}
      onCheckedChange={toggle}
    />
  );
};

const OptionSection: FC<OptionSectionProps> = ({ title, allLabel, options, value, onChange }) => {
  const selected = isStringArray(value) ? value : [];
  const clear = useCallback(() => onChange([]), [onChange]);
  return (
    <Section title={title}>
      <OptionGrid>
        <Checkbox
          size='Medium'
          placement='Start'
          label={allLabel}
          isChecked={selected.length === 0}
          onCheckedChange={clear}
        />
        {options.map((option) => (
          <OptionCheckbox
            key={option.value}
            option={option}
            selected={selected}
            onChange={onChange}
          />
        ))}
      </OptionGrid>
    </Section>
  );
};

interface AmountOptionCheckboxProps {
  option: TransactionAmountFilterOption;
  selected: string[];
  onChange: (value: string[]) => void;
}

const AmountOptionCheckbox: FC<AmountOptionCheckboxProps> = ({ option, selected, onChange }) => {
  const toggle = useCallback(
    () => onChange(toggleValue(selected, option.value)),
    [onChange, option.value, selected],
  );
  if (!option.boundIcon || !option.minimumLabel) {
    return (
      <Checkbox
        size='Medium'
        placement='Start'
        label={option.label}
        isChecked={selected.includes(option.value)}
        onCheckedChange={toggle}
      />
    );
  }
  return (
    <div className='flex items-center gap-small'>
      <Checkbox
        size='Medium'
        placement='Start'
        aria-label={option.label}
        isChecked={selected.includes(option.value)}
        onCheckedChange={toggle}
      />
      <span
        role='presentation'
        onClick={toggle}
        className='flex cursor-pointer select-none items-center gap-xsmall text-body-medium content-default'>
        <Icon name={option.boundIcon} size='Small' aria-hidden='true' />
        <span>{option.minimumLabel}</span>
        {option.maximumLabel ? (
          <>
            <span aria-hidden='true'>-</span>
            <Icon name={option.boundIcon} size='Small' aria-hidden='true' />
            <span>{option.maximumLabel}</span>
          </>
        ) : (
          <span>{option.openEndedSuffix}</span>
        )}
      </span>
    </div>
  );
};

interface AmountOptionSectionProps {
  title: string;
  tooltip: string;
  allLabel: string;
  options: readonly TransactionAmountFilterOption[];
  value: unknown;
  onChange: (value: string[]) => void;
}

const AmountOptionSection: FC<AmountOptionSectionProps> = ({
  title,
  tooltip,
  allLabel,
  options,
  value,
  onChange,
}) => {
  const selected = isStringArray(value) ? value : [];
  const clear = useCallback(() => onChange([]), [onChange]);
  return (
    <Section
      title={title}
      titleAccessory={
        <InfoTooltip title={tooltip} position='right-center' hasBeak iconAriaLabel={tooltip} />
      }>
      <OptionGrid>
        <Checkbox
          size='Medium'
          placement='Start'
          label={allLabel}
          isChecked={selected.length === 0}
          onCheckedChange={clear}
        />
        {options.map((option) => (
          <AmountOptionCheckbox
            key={option.value}
            option={option}
            selected={selected}
            onChange={onChange}
          />
        ))}
      </OptionGrid>
    </Section>
  );
};

const TransactionFiltersDrawer: FC<TransactionFiltersDrawerProps> = ({
  open,
  onOpenChange,
  value,
  config,
  onApply,
  onReset,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const {
    control,
    formState: { isDirty },
    handleSubmit,
    reset,
    setValue,
  } = useForm<WalletFilterState>({ values: value });
  const source = useWatch({ control, name: 'source' });
  const payoutStatus = useWatch({ control, name: 'payoutStatus' });
  const transactionIds = useController({ control, name: 'transactionIds' });
  const payoutWalletTransactionIds = useController({
    control,
    name: 'payoutWalletTransactionIds',
  });
  const sourceIds = useController({ control, name: 'sourceIds' });
  const fiatMovementTypes = useController({ control, name: 'fiatMovementTypes' });
  const earningsSources = useController({ control, name: 'earningsSources' });
  const virtualTransactionTypes = useController({ control, name: 'virtualTransactionTypes' });
  const virtualRefunds = useController({ control, name: 'virtualRefunds' });
  const fiatAdSpending = useController({ control, name: 'fiatAdSpending' });
  const statuses = useController({ control, name: config.statusField });
  const amountRangeKeys = useController({ control, name: 'amountRangeKeys' });
  const hasDraftFilters =
    source !== EMPTY_WALLET_FILTER_STATE.source ||
    payoutStatus !== EMPTY_WALLET_FILTER_STATE.payoutStatus ||
    transactionIds.field.value.length > 0 ||
    payoutWalletTransactionIds.field.value.length > 0 ||
    sourceIds.field.value.length > 0 ||
    fiatMovementTypes.field.value.length > 0 ||
    earningsSources.field.value.length > 0 ||
    virtualTransactionTypes.field.value.length > 0 ||
    virtualRefunds.field.value ||
    fiatAdSpending.field.value ||
    statuses.field.value.length > 0 ||
    amountRangeKeys.field.value.length > 0;

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen) {
        reset(value);
      }
      onOpenChange(nextOpen);
    },
    [onOpenChange, reset, value],
  );
  const close = useCallback(() => handleOpenChange(false), [handleOpenChange]);
  const submit = useCallback(
    (next: WalletFilterState) => {
      onApply(next);
      close();
    },
    [close, onApply],
  );
  const apply = useMemo(() => handleSubmit(submit), [handleSubmit, submit]);
  const resetAll = useCallback(() => {
    reset(EMPTY_WALLET_FILTER_STATE);
    onReset();
  }, [onReset, reset]);
  const handleSourceChange = useCallback(
    (next: string) => {
      if (!isSource(next)) {
        return;
      }
      setValue('source', next, { shouldDirty: true });
      setValue('sourceIds', [], { shouldDirty: true });
    },
    [setValue],
  );
  const handlePayoutChange = useCallback(
    (next: string) => {
      if (next !== 'all' && next !== 'paidToWallet' && next !== 'unpaid') {
        return;
      }
      setValue('payoutStatus', next, { shouldDirty: true });
      if (next !== 'paidToWallet') {
        setValue('payoutWalletTransactionIds', [], { shouldDirty: true });
      }
    },
    [setValue],
  );
  const flagFields = useMemo(
    () => ({ virtualRefunds: virtualRefunds.field, fiatAdSpending: fiatAdSpending.field }),
    [fiatAdSpending.field, virtualRefunds.field],
  );
  const isTypeSelected = useCallback(
    (option: TransactionTypeFilterOption): boolean => {
      switch (option.field) {
        case 'fiatMovementTypes':
          return fiatMovementTypes.field.value.includes(option.value);
        case 'earningsSources':
          return earningsSources.field.value.includes(option.value);
        case 'virtualTransactionTypes':
          return virtualTransactionTypes.field.value.includes(option.value);
        case 'flag':
          return flagFields[option.value].value;
      }
      return false;
    },
    [
      earningsSources.field.value,
      fiatMovementTypes.field.value,
      flagFields,
      virtualTransactionTypes.field.value,
    ],
  );
  const toggleType = useCallback(
    (option: TransactionTypeFilterOption) => {
      switch (option.field) {
        case 'fiatMovementTypes':
          fiatMovementTypes.field.onChange(
            toggleValue(fiatMovementTypes.field.value, option.value),
          );
          break;
        case 'earningsSources':
          earningsSources.field.onChange(toggleValue(earningsSources.field.value, option.value));
          break;
        case 'virtualTransactionTypes':
          virtualTransactionTypes.field.onChange(
            toggleValue(virtualTransactionTypes.field.value, option.value),
          );
          break;
        case 'flag':
          flagFields[option.value].onChange(!flagFields[option.value].value);
          break;
      }
    },
    [earningsSources.field, fiatMovementTypes.field, flagFields, virtualTransactionTypes.field],
  );
  const clearTypes = useCallback(() => {
    fiatMovementTypes.field.onChange([]);
    earningsSources.field.onChange([]);
    virtualTransactionTypes.field.onChange([]);
    virtualRefunds.field.onChange(false);
    fiatAdSpending.field.onChange(false);
  }, [
    earningsSources.field,
    fiatAdSpending.field,
    fiatMovementTypes.field,
    virtualRefunds.field,
    virtualTransactionTypes.field,
  ]);

  const allLabel = tPendingTranslation(
    'All',
    'Filter option that includes all values',
    translationKey('Label.All', TranslationNamespace.Wallet),
  );
  const walletIdLabel = tPendingTranslation(
    'Enter wallet transaction ID',
    'Label for filtering by wallet transaction identifiers',
    translationKey('Label.WalletFilterTransactionId', TranslationNamespace.Wallet),
  );
  const idLabel =
    config.transactionIdKind === 'wallet'
      ? walletIdLabel
      : tPendingTranslation(
          'Enter Robux transaction ID',
          'Label for filtering by Robux transaction identifiers',
          translationKey('Label.RobuxTransactionFilter', TranslationNamespace.Wallet),
        );
  const sourceIdLabel =
    source === 'groups'
      ? tPendingTranslation(
          'Enter group ID',
          'Label for filtering by group identifiers',
          translationKey('Label.GroupId', TranslationNamespace.Wallet),
        )
      : tPendingTranslation(
          'Enter user ID',
          'Label for filtering by user identifiers',
          translationKey('Label.UserId', TranslationNamespace.Wallet),
        );
  const multipleIdsHelper = tPendingTranslation(
    'Add multiple IDs by separating with commas or spaces.',
    'Instructions for entering multiple identifier chips',
    translationKey('Helper.MultipleIds', TranslationNamespace.Wallet),
  );
  const multipleTransactionIdsHelper = tPendingTranslation(
    'Add multiple transactions by separating with commas or spaces.',
    'Instructions for entering multiple transaction identifiers',
    translationKey('Helper.MultipleTransactionIds', TranslationNamespace.Wallet),
  );

  return (
    <SheetRoot open={open} onOpenChange={handleOpenChange}>
      <SheetContent
        largeScreenVariant='side'
        className={styles.dimmedSheet}
        largeScreenClassName={`${styles.sideSheet} !margin-left-auto self-start height-fit radius-large`}
        closeLabel={tPendingTranslation(
          'Close filters',
          'Accessible label for closing the transaction filters',
          translationKey('Aria.CloseFilters', TranslationNamespace.Wallet),
        )}>
        <SheetTitle className='shrink-0'>
          {tPendingTranslation(
            'Filter by',
            'Title for transaction filters',
            translationKey('Heading.FilterBy', TranslationNamespace.Wallet),
          )}
        </SheetTitle>
        <SheetBody className='min-height-0 grow-1'>
          <SheetDescription>
            <p className='absolute size-[1px] padding-none margin-[-1px] clip [clip:rect(0,0,0,0)] [white-space:nowrap] stroke-none'>
              {tPendingTranslation(
                'Choose filters for the transaction list.',
                'Accessible description for the transaction filters drawer',
                translationKey('Description.Filters', TranslationNamespace.Wallet),
              )}
            </p>
          </SheetDescription>
          <form className='flex flex-col gap-xlarge padding-y-xsmall' onSubmit={apply}>
            {!config.usePayoutStatusFilter && (
              <Section
                hasLargeTitle
                title={tPendingTranslation(
                  'Transaction ID',
                  'Transaction identifier filter heading',
                  translationKey('Heading.TransactionId', TranslationNamespace.Wallet),
                )}>
                <ChipsInput
                  values={transactionIds.field.value}
                  onChange={transactionIds.field.onChange}
                  placeholder={idLabel}
                  ariaLabel={idLabel}
                  helperText={multipleTransactionIdsHelper}
                />
              </Section>
            )}
            <Section
              hasLargeTitle
              title={tPendingTranslation(
                'From/To',
                'Transaction counterparty filter heading',
                translationKey('Heading.FromTo', TranslationNamespace.Wallet),
              )}>
              <RadioGroup
                size='Medium'
                placement='Start'
                value={source}
                onValueChange={handleSourceChange}
                aria-label={tPendingTranslation(
                  'From or to',
                  'Accessible label for transaction counterpart options',
                  translationKey('Aria.FromTo', TranslationNamespace.Wallet),
                )}
                className='flex flex-col gap-medium'>
                <Radio value='all' label={allLabel} />
                <div className='flex flex-col gap-medium'>
                  <Radio
                    value='users'
                    label={tPendingTranslation(
                      'Users',
                      'Filter option for user counterparts',
                      translationKey('Label.Users', TranslationNamespace.Wallet),
                    )}
                  />
                  {source === 'users' && (
                    <ChipsInput
                      values={sourceIds.field.value}
                      onChange={sourceIds.field.onChange}
                      placeholder={sourceIdLabel}
                      ariaLabel={sourceIdLabel}
                      helperText={multipleIdsHelper}
                      className={NESTED_FIELD_CLASS_NAME}
                    />
                  )}
                </div>
                <div className='flex flex-col gap-medium'>
                  <Radio
                    value='groups'
                    label={tPendingTranslation(
                      'Groups',
                      'Filter option for group counterparts',
                      translationKey('Label.Groups', TranslationNamespace.Wallet),
                    )}
                  />
                  {source === 'groups' && (
                    <ChipsInput
                      values={sourceIds.field.value}
                      onChange={sourceIds.field.onChange}
                      placeholder={sourceIdLabel}
                      ariaLabel={sourceIdLabel}
                      helperText={multipleIdsHelper}
                      className={NESTED_FIELD_CLASS_NAME}
                    />
                  )}
                </div>
                <Radio
                  value='roblox'
                  label={tPendingTranslation(
                    'Roblox',
                    'Filter option for Roblox as counterparty',
                    translationKey('Label.Roblox', TranslationNamespace.Wallet),
                  )}
                />
              </RadioGroup>
            </Section>
            <Section
              title={tPendingTranslation(
                'Type',
                'Transaction type filter heading',
                translationKey('Heading.Type', TranslationNamespace.Wallet),
              )}>
              <OptionGrid>
                <Checkbox
                  size='Medium'
                  placement='Start'
                  label={allLabel}
                  isChecked={
                    fiatMovementTypes.field.value.length === 0 &&
                    earningsSources.field.value.length === 0 &&
                    virtualTransactionTypes.field.value.length === 0 &&
                    !virtualRefunds.field.value &&
                    !fiatAdSpending.field.value
                  }
                  onCheckedChange={clearTypes}
                />
                {config.typeOptions.map((option) => (
                  <Checkbox
                    key={`${option.field}:${option.value}`}
                    size='Medium'
                    placement='Start'
                    label={option.label}
                    isChecked={isTypeSelected(option)}
                    onCheckedChange={() => toggleType(option)}
                  />
                ))}
              </OptionGrid>
            </Section>
            <AmountOptionSection
              title={tPendingTranslation(
                'Amount',
                'Transaction amount filter heading',
                translationKey('Heading.Amount', TranslationNamespace.Wallet),
              )}
              tooltip={config.amountTooltip}
              allLabel={allLabel}
              options={config.amountOptions}
              value={amountRangeKeys.field.value}
              onChange={amountRangeKeys.field.onChange}
            />
            <OptionSection
              title={tPendingTranslation(
                'Status',
                'Transaction status filter heading',
                translationKey('Heading.Status', TranslationNamespace.Wallet),
              )}
              allLabel={allLabel}
              options={config.statusOptions}
              value={statuses.field.value}
              onChange={statuses.field.onChange}
            />
            {config.usePayoutStatusFilter && (
              <Section
                hasLargeTitle
                title={tPendingTranslation(
                  'Wallet payout',
                  'Wallet payout status filter heading',
                  translationKey('Heading.WalletPayout', TranslationNamespace.Wallet),
                )}>
                <RadioGroup
                  size='Medium'
                  placement='Start'
                  value={payoutStatus}
                  onValueChange={handlePayoutChange}
                  className='flex flex-col gap-medium'>
                  <Radio
                    value='all'
                    label={tPendingTranslation(
                      'Any payout status',
                      'Wallet payout filter option that includes every payout status',
                      translationKey('Label.AnyPayoutStatus', TranslationNamespace.Wallet),
                    )}
                  />
                  <div className='flex flex-col gap-medium'>
                    <Radio
                      value='paidToWallet'
                      label={tPendingTranslation(
                        'Paid',
                        'Filter option for transactions paid to a wallet',
                        translationKey('Label.Paid', TranslationNamespace.Wallet),
                      )}
                    />
                    {payoutStatus === 'paidToWallet' && (
                      <ChipsInput
                        values={payoutWalletTransactionIds.field.value}
                        onChange={payoutWalletTransactionIds.field.onChange}
                        placeholder={walletIdLabel}
                        ariaLabel={walletIdLabel}
                        helperText={multipleTransactionIdsHelper}
                        className={NESTED_FIELD_CLASS_NAME}
                      />
                    )}
                  </div>
                  <Radio
                    value='unpaid'
                    label={tPendingTranslation(
                      'Awaiting payout',
                      'Filter option for transactions awaiting wallet payout',
                      translationKey('Label.AwaitingPayout', TranslationNamespace.Wallet),
                    )}
                  />
                </RadioGroup>
              </Section>
            )}
          </form>
        </SheetBody>
        <div className='flex shrink-0 gap-small padding-x-xlarge margin-y-small'>
          <div className='grow-1 basis-0'>
            <Button
              variant='Emphasis'
              size='Medium'
              className='width-full'
              isDisabled={!isDirty}
              onClick={apply}
              data-autofocus-priority='1'>
              {tPendingTranslation(
                'OK',
                'Action to apply transaction filters',
                translationKey('Action.Ok', TranslationNamespace.Wallet),
              )}
            </Button>
          </div>
          <div className='grow-1 basis-0'>
            <Button
              variant='Standard'
              size='Medium'
              className='width-full'
              isDisabled={!hasDraftFilters}
              onClick={resetAll}>
              {tPendingTranslation(
                'Reset',
                'Action to reset all transaction filters',
                translationKey('Action.Reset', TranslationNamespace.Wallet),
              )}
            </Button>
          </div>
        </div>
      </SheetContent>
    </SheetRoot>
  );
};

export default TransactionFiltersDrawer;
