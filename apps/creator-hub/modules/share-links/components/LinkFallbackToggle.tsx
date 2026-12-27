import type { FunctionComponent } from 'react';
import React from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { Link, Toggle } from '@rbx/foundation-ui';
import { withTranslation, useTranslation } from '@rbx/intl';
import { useAuthentication } from '@modules/authentication/providers';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { getUserUrl } from '@modules/miscellaneous/urls/www';
import type { TAffiliateLinkForm } from './types';

type TLinkFallbackToggleProps = {
  disabled?: boolean;
};

const LinkFallbackToggle: FunctionComponent<TLinkFallbackToggleProps> = ({ disabled = false }) => {
  const { translate, translateHTML } = useTranslation();
  const { control, setValue } = useFormContext<TAffiliateLinkForm>();

  const fallbackToHome = useWatch({ control, name: 'fallbackToHome' });

  const { user } = useAuthentication();

  return (
    <div className='flex flex-col gap-xsmall'>
      <Toggle
        size='Large'
        placement='Start'
        label={translate('Label.FallbackToHome')}
        isChecked={Boolean(fallbackToHome) && !disabled}
        isDisabled={disabled}
        onCheckedChange={(isChecked) => {
          setValue('fallbackToHome', isChecked);
        }}
      />
      <span className='text-body-small content-muted'>
        {translateHTML('Description.FallbackToHome', [
          {
            opening: 'linkStart',
            closing: 'linkEnd',
            content(chunks: React.ReactNode) {
              return (
                <Link
                  href={user ? getUserUrl(user.id) : undefined}
                  target='_blank'
                  variant='Inline'>
                  {chunks}
                </Link>
              );
            },
          },
        ])}
      </span>
    </div>
  );
};

export default withTranslation(LinkFallbackToggle, [TranslationNamespace.ShareLinksManagement]);
