import type { FunctionComponent, ReactElement, SubmitEvent } from 'react';
import { useId, useMemo, useState } from 'react';
import type { LinkProps } from 'next/link';
import NextLink from 'next/link';
import { Controller, useForm } from 'react-hook-form';
import {
  Button,
  Divider,
  Icon,
  IconButton,
  NumberInput,
  OptionSelector,
  TextInput,
} from '@rbx/foundation-ui';
import { useLocalization, useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { QueueType } from '@modules/clients/creatorQueue';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  MAX_CONSUMER_GROUPS,
  MAX_MAX_REDELIVERIES,
  MAX_RETENTION_SECONDS,
  MIN_CONSUMER_GROUPS,
  MIN_MAX_REDELIVERIES,
  MIN_RETENTION_SECONDS,
  MIN_VISIBILITY_TIMEOUT_SECONDS,
} from '../constants/queueConfigLimits';
import type { QueueConfigFormValues } from '../utils/queueConfigForm';
import { isValidQueueResourceName } from '../utils/queueConfigForm';

const VISIBILITY_TIMEOUT_FORMAT_OPTIONS = { maximumFractionDigits: 3 };

type QueueConfigFormProps = {
  mode: 'create' | 'edit';
  initialValues: QueueConfigFormValues;
  isSubmitting: boolean;
  onSubmit: (values: QueueConfigFormValues) => void;
  cancelHref: LinkProps['href'];
  /** Rendered between the fields and the form actions, e.g. an error banner or the delete section. */
  children?: ReactElement;
};

const QueueConfigForm: FunctionComponent<QueueConfigFormProps> = ({
  mode,
  initialValues,
  isSubmitting,
  onSubmit,
  cancelHref,
  children,
}) => {
  const { locale } = useLocalization();
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const isEditing = mode === 'edit';
  // Queues created outside Creator Hub can keep a longer retention than the form allows for new queues.
  const maxRetentionSeconds = Math.max(MAX_RETENTION_SECONDS, initialValues.retentionSeconds ?? 0);
  // Queues created before the redelivery limit existed have none, and the API can't remove a limit
  // once set, so the field may only stay empty for those queues.
  const hasRedeliveryLimit = initialValues.maxRedeliveries != null;
  const numberFormat = useMemo(() => new Intl.NumberFormat(locale ?? undefined), [locale]);
  const consumptionModelLabelId = useId();

  const {
    control,
    register,
    handleSubmit,
    getValues,
    setValue,
    formState: { errors, isDirty },
  } = useForm<QueueConfigFormValues>({ defaultValues: initialValues, mode: 'onBlur' });

  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupError, setNewGroupError] = useState<string>();

  const secondsUnit = tPendingTranslation(
    'seconds',
    'seconds',
    translationKey('Label.QueueServiceSecondsUnit', TranslationNamespace.CloudServices),
  );

  const noRedeliveryLimitLabel = tPendingTranslation(
    'No limit',
    'No limit',
    translationKey('Label.QueueServiceNoRedeliveryLimit', TranslationNamespace.CloudServices),
  );

  const invalidNameMessage = tPendingTranslation(
    "Use letters, numbers, '_', '-', or '.', up to 128 characters, and don't start with '.'.",
    "Use letters, numbers, '_', '-', or '.', up to 128 characters, and don't start with '.'.",
    translationKey('Error.QueueServiceInvalidName', TranslationNamespace.CloudServices),
  );

  const getNewGroupError = (group: string, groups: readonly string[]) => {
    if (!isValidQueueResourceName(group)) {
      return invalidNameMessage;
    }
    if (groups.includes(group)) {
      return tPendingTranslation(
        'This consumer group already exists.',
        'This consumer group already exists.',
        translationKey('Error.QueueServiceGroupExists', TranslationNamespace.CloudServices),
      );
    }
    return undefined;
  };

  const pendingGroupName = newGroupName.trim();

  const handleFormSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    if (pendingGroupName.length > 0) {
      const groups = getValues('consumerGroups');
      const groupError = getNewGroupError(pendingGroupName, groups);
      if (groupError != null) {
        event.preventDefault();
        setNewGroupError(groupError);
        return;
      }
      setValue('consumerGroups', [...groups, pendingGroupName], { shouldDirty: true });
      setNewGroupName('');
    }
    void handleSubmit(onSubmit)(event);
  };

  return (
    <form
      className='flex flex-col gap-large max-width-[640px]'
      onSubmit={handleFormSubmit}
      noValidate>
      <TextInput
        label={tPendingTranslation(
          'Queue name',
          'Queue name',
          translationKey('Label.QueueServiceQueueName', TranslationNamespace.CloudServices),
        )}
        placeholder={tPendingTranslation(
          'e.g. matchmaking',
          'e.g. matchmaking',
          translationKey(
            'Label.QueueServiceQueueNamePlaceholder',
            TranslationNamespace.CloudServices,
          ),
        )}
        isRequired
        isDisabled={isEditing}
        trailingIconNode={
          isEditing ? <Icon name='icon-regular-lock-closed' size='Medium' aria-hidden /> : undefined
        }
        hasError={errors.name != null}
        error={errors.name?.message}
        helperText={
          isEditing
            ? tPendingTranslation(
                "Queue name can't be changed after creation.",
                "Queue name can't be changed after creation.",
                translationKey(
                  'Description.QueueServiceQueueNameLocked',
                  TranslationNamespace.CloudServices,
                ),
              )
            : undefined
        }
        {...register('name', {
          validate: (name) => {
            if (isEditing) {
              return true;
            }
            if (name.length === 0) {
              return tPendingTranslation(
                'Enter a queue name.',
                'Enter a queue name.',
                translationKey(
                  'Error.QueueServiceNameRequired',
                  TranslationNamespace.CloudServices,
                ),
              );
            }
            return isValidQueueResourceName(name) || invalidNameMessage;
          },
        })}
      />

      <div className='flex flex-col gap-small'>
        <span id={consumptionModelLabelId} className='text-label-medium content-emphasis'>
          {tPendingTranslation(
            'Consumption model',
            'Consumption model',
            translationKey(
              'Label.QueueServiceConsumptionModel',
              TranslationNamespace.CloudServices,
            ),
          )}
        </span>
        <div
          role='radiogroup'
          aria-labelledby={consumptionModelLabelId}
          className='flex flex-col width-full medium:max-width-[50%]'>
          <Controller
            control={control}
            name='queueType'
            render={({ field }) => (
              <OptionSelector
                layout='Horizontal'
                size='Medium'
                type='Radio'
                label={tPendingTranslation(
                  'Standard',
                  'Standard',
                  translationKey(
                    'Label.QueueServiceStandardQueue',
                    TranslationNamespace.CloudServices,
                  ),
                )}
                description={tPendingTranslation(
                  'Each message is processed by one server in each consumer group.',
                  'Each message is processed by one server in each consumer group.',
                  translationKey(
                    'Description.QueueServiceStandardQueue',
                    TranslationNamespace.CloudServices,
                  ),
                )}
                isSelected={field.value === QueueType.Standard}
                isDisabled={isEditing}
                onSelect={() => field.onChange(QueueType.Standard)}
              />
            )}
          />
        </div>
        {isEditing && (
          <span className='text-caption-medium content-muted'>
            {tPendingTranslation(
              "Consumption model can't be changed after creation.",
              "Consumption model can't be changed after creation.",
              translationKey(
                'Description.QueueServiceConsumptionModelLocked',
                TranslationNamespace.CloudServices,
              ),
            )}
          </span>
        )}
      </div>

      <Controller
        control={control}
        name='retentionSeconds'
        rules={{
          validate: (value) =>
            (value != null &&
              Number.isInteger(value) &&
              value >= MIN_RETENTION_SECONDS &&
              value <= maxRetentionSeconds) ||
            tPendingTranslation(
              'Enter a whole number of seconds from {min} to {max}.',
              'Enter a whole number of seconds from {min} to {max}.',
              translationKey(
                'Error.QueueServiceRetentionRange',
                TranslationNamespace.CloudServices,
              ),
              {
                min: numberFormat.format(MIN_RETENTION_SECONDS),
                max: numberFormat.format(maxRetentionSeconds),
              },
            ),
        }}
        render={({ field }) => (
          <NumberInput
            label={tPendingTranslation(
              'Message retention (TTL)',
              'Message retention (TTL)',
              translationKey(
                'Label.QueueServiceMessageRetention',
                TranslationNamespace.CloudServices,
              ),
            )}
            unitSuffix={secondsUnit}
            value={field.value}
            onValueChange={field.onChange}
            onBlur={field.onBlur}
            min={MIN_RETENTION_SECONDS}
            max={maxRetentionSeconds}
            step={1}
            isRequired
            hasError={errors.retentionSeconds != null}
            error={errors.retentionSeconds?.message}
            helperText={tPendingTranslation(
              'How long messages are kept, up to {max} seconds (1 day).',
              'How long messages are kept, up to {max} seconds (1 day).',
              translationKey(
                'Description.QueueServiceRetention',
                TranslationNamespace.CloudServices,
              ),
              { max: numberFormat.format(MAX_RETENTION_SECONDS) },
            )}
          />
        )}
      />

      <Controller
        control={control}
        name='consumerGroups'
        rules={{
          validate: (groups) =>
            groups.length >= MIN_CONSUMER_GROUPS ||
            tPendingTranslation(
              'Add at least one consumer group.',
              'Add at least one consumer group.',
              translationKey('Error.QueueServiceGroupRequired', TranslationNamespace.CloudServices),
            ),
        }}
        render={({ field }) => {
          const addGroup = () => {
            const groupError = getNewGroupError(pendingGroupName, field.value);
            if (groupError != null) {
              setNewGroupError(groupError);
              return;
            }
            field.onChange([...field.value, pendingGroupName]);
            setNewGroupName('');
            setNewGroupError(undefined);
          };
          const isAtGroupLimit = field.value.length >= MAX_CONSUMER_GROUPS;
          return (
            <div className='flex flex-col gap-small'>
              <span className='text-label-medium content-emphasis'>
                {tPendingTranslation(
                  'Consumer groups',
                  'Consumer groups',
                  translationKey(
                    'Label.QueueServiceConsumerGroups',
                    TranslationNamespace.CloudServices,
                  ),
                )}
              </span>
              <ol className='flex flex-col gap-xsmall'>
                {field.value.map((group, index) => (
                  <li key={group} className='flex items-center gap-medium'>
                    <span className='text-body-medium content-default min-width-0 [overflow-wrap:anywhere]'>
                      {`${numberFormat.format(index + 1)}. ${group}`}
                    </span>
                    <IconButton
                      className='shrink-0'
                      type='button'
                      icon='icon-regular-trash-can'
                      variant='Utility'
                      size='Small'
                      ariaLabel={tPendingTranslation(
                        'Remove {group}',
                        'Remove {group}',
                        translationKey(
                          'Action.QueueServiceRemoveGroup',
                          TranslationNamespace.CloudServices,
                        ),
                        { group },
                      )}
                      onClick={() => field.onChange(field.value.filter((name) => name !== group))}
                    />
                  </li>
                ))}
              </ol>
              <div className='flex gap-small'>
                <TextInput
                  className='grow'
                  aria-label={tPendingTranslation(
                    'New group name',
                    'New group name',
                    translationKey(
                      'Label.QueueServiceNewGroupName',
                      TranslationNamespace.CloudServices,
                    ),
                  )}
                  placeholder={tPendingTranslation(
                    'New group name',
                    'New group name',
                    translationKey(
                      'Label.QueueServiceNewGroupName',
                      TranslationNamespace.CloudServices,
                    ),
                  )}
                  value={newGroupName}
                  isDisabled={isAtGroupLimit}
                  hasError={newGroupError != null || errors.consumerGroups != null}
                  error={newGroupError ?? errors.consumerGroups?.message}
                  helperText={tPendingTranslation(
                    'Up to {max} groups.',
                    'Up to {max} groups.',
                    translationKey(
                      'Description.QueueServiceConsumerGroupLimit',
                      TranslationNamespace.CloudServices,
                    ),
                    { max: numberFormat.format(MAX_CONSUMER_GROUPS) },
                  )}
                  onChange={(event) => {
                    setNewGroupName(event.target.value);
                    setNewGroupError(undefined);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      addGroup();
                    }
                  }}
                />
                <Button
                  type='button'
                  variant='Standard'
                  isDisabled={isAtGroupLimit || pendingGroupName.length === 0}
                  onClick={addGroup}>
                  {tPendingTranslation(
                    'Add group',
                    'Add group',
                    translationKey(
                      'Action.QueueServiceAddGroup',
                      TranslationNamespace.CloudServices,
                    ),
                  )}
                </Button>
              </div>
            </div>
          );
        }}
      />

      <Controller
        control={control}
        name='visibilityTimeoutSeconds'
        rules={{
          validate: (value) => {
            const retentionSeconds = getValues('retentionSeconds');
            const maxSeconds = retentionSeconds ?? maxRetentionSeconds;
            // The API stores milliseconds, so queues configured outside Creator Hub can keep a
            // fractional or sub-second timeout as long as it isn't edited.
            const isUnchangedExistingValue =
              value != null && value === initialValues.visibilityTimeoutSeconds;
            return (
              (value != null &&
                (isUnchangedExistingValue ||
                  (Number.isInteger(value) && value >= MIN_VISIBILITY_TIMEOUT_SECONDS)) &&
                value <= maxSeconds) ||
              tPendingTranslation(
                'Enter a whole number of seconds from {min} up to the message retention.',
                'Enter a whole number of seconds from {min} up to the message retention.',
                translationKey(
                  'Error.QueueServiceVisibilityTimeoutRange',
                  TranslationNamespace.CloudServices,
                ),
                { min: numberFormat.format(MIN_VISIBILITY_TIMEOUT_SECONDS) },
              )
            );
          },
        }}
        render={({ field }) => (
          <NumberInput
            label={tPendingTranslation(
              'Visibility timeout',
              'Visibility timeout',
              translationKey(
                'Label.QueueServiceVisibilityTimeoutTitle',
                TranslationNamespace.CloudServices,
              ),
            )}
            unitSuffix={secondsUnit}
            value={field.value}
            onValueChange={field.onChange}
            onBlur={field.onBlur}
            min={MIN_VISIBILITY_TIMEOUT_SECONDS}
            step={1}
            formatOptions={VISIBILITY_TIMEOUT_FORMAT_OPTIONS}
            isRequired
            hasError={errors.visibilityTimeoutSeconds != null}
            error={errors.visibilityTimeoutSeconds?.message}
            helperText={tPendingTranslation(
              "How long a polled message stays hidden from other servers before it's delivered again. Can't be longer than the message retention.",
              "How long a polled message stays hidden from other servers before it's delivered again. Can't be longer than the message retention.",
              translationKey(
                'Description.QueueServiceVisibilityTimeout',
                TranslationNamespace.CloudServices,
              ),
            )}
          />
        )}
      />

      <Controller
        control={control}
        name='maxRedeliveries'
        rules={{
          validate: (value) =>
            (value == null
              ? !hasRedeliveryLimit
              : Number.isInteger(value) &&
                value >= MIN_MAX_REDELIVERIES &&
                value <= MAX_MAX_REDELIVERIES) ||
            tPendingTranslation(
              'Enter a whole number from {min} to {max}.',
              'Enter a whole number from {min} to {max}.',
              translationKey(
                'Error.QueueServiceMaxRedeliveriesRange',
                TranslationNamespace.CloudServices,
              ),
              {
                min: numberFormat.format(MIN_MAX_REDELIVERIES),
                max: numberFormat.format(MAX_MAX_REDELIVERIES),
              },
            ),
        }}
        render={({ field }) => (
          <NumberInput
            label={tPendingTranslation(
              'Max redeliveries',
              'Max redeliveries',
              translationKey(
                'Label.QueueServiceMaxRedeliveries',
                TranslationNamespace.CloudServices,
              ),
            )}
            placeholder={hasRedeliveryLimit ? undefined : noRedeliveryLimitLabel}
            value={field.value}
            onValueChange={field.onChange}
            onBlur={field.onBlur}
            min={MIN_MAX_REDELIVERIES}
            max={MAX_MAX_REDELIVERIES}
            step={1}
            isRequired={hasRedeliveryLimit}
            hasError={errors.maxRedeliveries != null}
            error={errors.maxRedeliveries?.message}
            helperText={tPendingTranslation(
              "How many times a message is delivered again after its first delivery before it's dropped, from {min} to {max}.",
              "How many times a message is delivered again after its first delivery before it's dropped, from {min} to {max}.",
              translationKey(
                'Description.QueueServiceMaxRedeliveries',
                TranslationNamespace.CloudServices,
              ),
              {
                min: numberFormat.format(MIN_MAX_REDELIVERIES),
                max: numberFormat.format(MAX_MAX_REDELIVERIES),
              },
            )}
          />
        )}
      />

      <div className='flex flex-col gap-large'>{children}</div>

      <Divider />

      <div className='flex gap-small'>
        <Button
          type='submit'
          variant='Emphasis'
          isLoading={isSubmitting}
          isDisabled={isEditing && !isDirty && pendingGroupName.length === 0}>
          {isEditing
            ? tPendingTranslation(
                'Save changes',
                'Save changes',
                translationKey(
                  'Action.QueueServiceSaveChanges',
                  TranslationNamespace.CloudServices,
                ),
              )
            : tPendingTranslation(
                'Create',
                'Create',
                translationKey('Action.QueueServiceCreate', TranslationNamespace.CloudServices),
              )}
        </Button>
        <Button asChild variant='Standard'>
          <NextLink href={cancelHref} className='[text-decoration:none]'>
            {translate(translationKey('Action.Cancel', TranslationNamespace.Controls))}
          </NextLink>
        </Button>
      </div>
    </form>
  );
};

export default QueueConfigForm;
