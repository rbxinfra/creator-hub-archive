import type { FC, ReactNode } from 'react';
import { Dropdown, Menu, MenuItem, TextInput } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  ComputeFunctionTriggerTypes,
  DefaultEntrypoint,
} from '../constants/computeFunctionConstants';
import useFormErrorMessage from '../hooks/useFormErrorMessage';
import type { ComputeFunctionFormValues } from '../types/ComputeFunction';
import type { ComputeFunctionFormErrors } from '../utils/computeFunctionForm';
import ComputeFunctionDeploymentStatus from './ComputeFunctionDeploymentStatus';
import ComputeFunctionReadOnlyField from './ComputeFunctionReadOnlyField';

type ComputeFunctionConfigPaneProps = {
  universeId: number;
  /** Shown once the function exists. Names aren't unique, so this is what tells functions apart. */
  assetId?: number;
  /** Latest asset version, shown once the function exists. */
  version?: number;
  values: ComputeFunctionFormValues;
  errors: ComputeFunctionFormErrors;
  onChange: (values: ComputeFunctionFormValues) => void;
  /**
   * Name, entrypoint, trigger type, and queue are only set on create. The name becomes the asset
   * display name, and moving a bound function to another queue would strand messages on the old one.
   */
  isCreate: boolean;
  isDisabled?: boolean;
  /** Shown at the bottom, above the actions, e.g. a submit error. */
  notice?: ReactNode;
  /** Submit and cancel/discard buttons. */
  actions: ReactNode;
};

const EnabledStatus = 'enabled';
const DisabledStatus = 'disabled';

const ComputeFunctionConfigPane: FC<ComputeFunctionConfigPaneProps> = ({
  universeId,
  assetId,
  version,
  values,
  errors,
  onChange,
  isCreate,
  isDisabled,
  notice,
  actions,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());

  const getErrorMessage = useFormErrorMessage();

  const setValue = <K extends keyof ComputeFunctionFormValues>(
    key: K,
    value: ComputeFunctionFormValues[K],
  ) => onChange({ ...values, [key]: value });

  return (
    // Stretch to the code pane's height so the panes line up; the actions sit at the bottom.
    <section className='flex flex-col gap-large padding-large radius-large stroke-thin stroke-default min-width-0 [align-self:stretch]'>
      <h2 className='text-heading-small margin-none'>
        {tPendingTranslation(
          'Configuration',
          'Heading for the pane with the compute function config.json fields',
          translationKey('Heading.Configuration', TranslationNamespace.ComputeFunctions),
        )}
      </h2>
      {isCreate && (
        <TextInput
          size='Medium'
          label={tPendingTranslation(
            'Name',
            'Label for the compute function name input',
            translationKey('Label.Name', TranslationNamespace.ComputeFunctions),
          )}
          value={values.name}
          onChange={(event) => setValue('name', event.target.value)}
          isRequired
          isDisabled={isDisabled}
          hasError={errors.name != null}
          error={getErrorMessage(errors.name)}
        />
      )}
      {assetId != null && (
        <ComputeFunctionReadOnlyField
          label={tPendingTranslation(
            'Asset ID',
            'Label for the asset ID of the compute function',
            translationKey('Label.AssetId', TranslationNamespace.ComputeFunctions),
          )}
          value={assetId}
        />
      )}
      {(version != null || assetId != null) && (
        <ComputeFunctionReadOnlyField
          label={tPendingTranslation(
            'Version',
            'Label for the latest asset version number of the compute function',
            translationKey('Label.Version', TranslationNamespace.ComputeFunctions),
          )}
          value={version}
          isCopyable={false}>
          {assetId != null && (
            <ComputeFunctionDeploymentStatus
              universeId={universeId}
              assetId={assetId}
              latestVersion={version}
            />
          )}
        </ComputeFunctionReadOnlyField>
      )}
      <ComputeFunctionReadOnlyField
        label={tPendingTranslation(
          'Universe ID',
          'Label for the universe ID the compute function is bound to',
          translationKey('Label.UniverseId', TranslationNamespace.ComputeFunctions),
        )}
        value={universeId}
      />
      {isCreate ? (
        <TextInput
          size='Medium'
          label={tPendingTranslation(
            'Entrypoint',
            'Label for the input naming the script file that runs first',
            translationKey('Label.Entrypoint', TranslationNamespace.ComputeFunctions),
          )}
          placeholder={DefaultEntrypoint}
          helperText={tPendingTranslation(
            'Optional. Defaults to {fileName}.',
            'Helper text under the entrypoint input; {fileName} is the default script file name',
            translationKey('Description.Entrypoint', TranslationNamespace.ComputeFunctions),
            { fileName: DefaultEntrypoint },
          )}
          value={values.entrypoint}
          onChange={(event) => setValue('entrypoint', event.target.value)}
          isDisabled={isDisabled}
          hasError={errors.entrypoint != null}
          error={getErrorMessage(errors.entrypoint)}
        />
      ) : (
        <ComputeFunctionReadOnlyField
          label={tPendingTranslation(
            'Entrypoint',
            'Label for the input naming the script file that runs first',
            translationKey('Label.Entrypoint', TranslationNamespace.ComputeFunctions),
          )}
          value={values.entrypoint.trim() || DefaultEntrypoint}
          isCopyable={false}
        />
      )}
      {isCreate ? (
        <>
          <Dropdown
            size='Medium'
            label={tPendingTranslation(
              'Trigger type',
              'Label for the dropdown choosing what triggers the compute function',
              translationKey('Label.TriggerType', TranslationNamespace.ComputeFunctions),
            )}
            placeholder={tPendingTranslation(
              'Select a trigger type',
              'Placeholder for the empty trigger type dropdown',
              translationKey('Placeholder.TriggerType', TranslationNamespace.ComputeFunctions),
            )}
            value={values.triggerType === '' ? undefined : values.triggerType}
            onValueChange={(value) => {
              const triggerType = ComputeFunctionTriggerTypes.find((type) => type === value);
              if (triggerType) {
                setValue('triggerType', triggerType);
              }
            }}
            isDisabled={isDisabled}
            hasError={errors.triggerType != null}
            hint={getErrorMessage(errors.triggerType)}>
            <Menu>
              <MenuItem
                value='queue'
                title={tPendingTranslation(
                  'Queue',
                  'Trigger type option: the compute function runs when messages arrive on a queue',
                  translationKey('Label.TriggerTypeQueue', TranslationNamespace.ComputeFunctions),
                )}
              />
            </Menu>
          </Dropdown>
          <TextInput
            size='Medium'
            label={tPendingTranslation(
              'Queue name',
              'Label for the input naming the queue that triggers the compute function',
              translationKey('Label.QueueName', TranslationNamespace.ComputeFunctions),
            )}
            value={values.queueName}
            onChange={(event) => setValue('queueName', event.target.value)}
            isRequired
            isDisabled={isDisabled}
            hasError={errors.queueName != null}
            error={getErrorMessage(errors.queueName)}
          />
        </>
      ) : (
        <>
          <ComputeFunctionReadOnlyField
            label={tPendingTranslation(
              'Trigger type',
              'Label for the dropdown choosing what triggers the compute function',
              translationKey('Label.TriggerType', TranslationNamespace.ComputeFunctions),
            )}
            value={tPendingTranslation(
              'Queue',
              'Trigger type option: the compute function runs when messages arrive on a queue',
              translationKey('Label.TriggerTypeQueue', TranslationNamespace.ComputeFunctions),
            )}
            isCopyable={false}
          />
          <ComputeFunctionReadOnlyField
            label={tPendingTranslation(
              'Queue name',
              'Label for the input naming the queue that triggers the compute function',
              translationKey('Label.QueueName', TranslationNamespace.ComputeFunctions),
            )}
            value={values.queueName}
          />
        </>
      )}
      {/* Editable after create: a new version can switch to another secret. */}
      <TextInput
        size='Medium'
        label={tPendingTranslation(
          'API key secret',
          'Label for the input naming the Secrets Store secret that holds the Open Cloud API key the compute function uses',
          translationKey('Label.ApiKeySecretName', TranslationNamespace.ComputeFunctions),
        )}
        helperText={tPendingTranslation(
          'Optional. Name of a secret in this experience that holds an Open Cloud API key for the function to use.',
          'Helper text under the API key secret input',
          translationKey('Description.ApiKeySecretName', TranslationNamespace.ComputeFunctions),
        )}
        value={values.apiKeySecretName}
        onChange={(event) => setValue('apiKeySecretName', event.target.value)}
        isDisabled={isDisabled}
        hasError={errors.apiKeySecretName != null}
        error={getErrorMessage(errors.apiKeySecretName)}
      />
      {/* Written to config.json as `enabled`; only `true` runs the function. */}
      <Dropdown
        size='Medium'
        label={tPendingTranslation(
          'Status',
          'Label for the dropdown that enables or disables the compute function',
          translationKey('Label.Status', TranslationNamespace.ComputeFunctions),
        )}
        placeholder={tPendingTranslation(
          'Select a status',
          'Placeholder for the compute function status dropdown; it always has a value',
          translationKey('Placeholder.Status', TranslationNamespace.ComputeFunctions),
        )}
        value={values.enabled ? EnabledStatus : DisabledStatus}
        onValueChange={(value) => setValue('enabled', value === EnabledStatus)}
        isDisabled={isDisabled}>
        <Menu>
          <MenuItem
            value={EnabledStatus}
            title={tPendingTranslation(
              'Enabled',
              'Status option: the compute function runs',
              translationKey('Label.StatusEnabled', TranslationNamespace.ComputeFunctions),
            )}
          />
          <MenuItem
            value={DisabledStatus}
            title={tPendingTranslation(
              'Disabled',
              'Status option: the compute function keeps its code but does not run',
              translationKey('Label.StatusDisabled', TranslationNamespace.ComputeFunctions),
            )}
          />
        </Menu>
      </Dropdown>
      <div className='flex flex-col gap-large [margin-top:auto]'>
        {/* oxlint-disable-next-line rbx/no-unwrapped-react-text -- callers pass an Alert element, never text */}
        {notice}
        <div className='flex gap-medium justify-end'>{actions}</div>
      </div>
    </section>
  );
};

export default ComputeFunctionConfigPane;
