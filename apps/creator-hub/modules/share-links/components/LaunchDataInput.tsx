import type { FunctionComponent } from 'react';
import React from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { getProductionCreatorHubUrl } from '@rbx/env-utils';
import { Link, TextArea, Toggle } from '@rbx/foundation-ui';
import { withTranslation, useTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { TAffiliateLinkForm } from './types';

type TLaunchDataSwitchProps = {
  disabled?: boolean;
};

const LaunchDataSwitch: FunctionComponent<TLaunchDataSwitchProps> = ({ disabled = false }) => {
  const { translate, translateHTML } = useTranslation();
  const {
    control,
    register,
    setValue,
    formState: { errors },
  } = useFormContext<TAffiliateLinkForm>();

  const launchDataEnabled = useWatch({ control, name: 'launchDataEnabled' });
  const launchDataError = errors.launchData?.message;

  return (
    <div className='flex flex-col gap-small'>
      <div className='flex flex-col gap-xsmall'>
        <Toggle
          size='Large'
          placement='Start'
          label={translate('Label.CustomLaunchData')}
          isChecked={launchDataEnabled}
          isDisabled={disabled}
          onCheckedChange={(isChecked) => {
            setValue('launchDataEnabled', isChecked);
          }}
        />
        <span className='text-body-small content-muted'>
          {translateHTML('Label.ConfigureLaunchData', [
            {
              opening: 'linkStart',
              closing: 'linkEnd',
              content(chunks: React.ReactNode) {
                return (
                  <Link
                    href={`${getProductionCreatorHubUrl(process.env.buildTarget)}/docs/reference/engine/classes/Player#LaunchData`}
                    variant='Inline'>
                    {chunks}
                  </Link>
                );
              },
            },
          ])}
        </span>
      </div>
      {launchDataEnabled && (
        <TextArea
          {...register('launchData', {
            validate: (launchData) => {
              if (launchData && encodeURI(launchData).length > 200) {
                return translate('Label.LaunchDataToLong');
              }
              return true;
            },
          })}
          size='Large'
          id='launchData'
          label={translate('Label.LaunchDataParameter')}
          rows={2}
          textareaClassName='[resize:vertical]'
          hasError={Boolean(launchDataError)}
          helperText={launchDataError}
        />
      )}
    </div>
  );
};

export default withTranslation(LaunchDataSwitch, [TranslationNamespace.ShareLinksManagement]);
