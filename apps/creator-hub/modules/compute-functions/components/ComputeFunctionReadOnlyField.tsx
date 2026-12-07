import type { FC, ReactNode } from 'react';
import { IconButton } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

type ComputeFunctionReadOnlyFieldProps = {
  label: string;
  /** Left out when unknown, e.g. a version that couldn't be read, so only the children show. */
  value?: string | number;
  isCopyable?: boolean;
  /** Shown after the value, e.g. the deployment status next to the version. */
  children?: ReactNode;
};

/** A value that can't be edited, shown as text instead of a disabled input. */
const ComputeFunctionReadOnlyField: FC<ComputeFunctionReadOnlyFieldProps> = ({
  label,
  value,
  isCopyable = true,
  children,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());

  return (
    <div className='flex flex-col gap-xxsmall'>
      <span className='text-label-medium content-emphasis'>{label}</span>
      <div className='flex items-center gap-xsmall'>
        {value != null && <span className='text-body-medium content-default'>{value}</span>}
        {isCopyable && value != null && (
          <IconButton
            as='button'
            icon='icon-regular-two-stacked-squares'
            size='XSmall'
            variant='Utility'
            ariaLabel={tPendingTranslation(
              'Copy {label}',
              'Button that copies a fixed value such as the asset ID to the clipboard; {label} is its name',
              translationKey('Action.CopyId', TranslationNamespace.ComputeFunctions),
              { label },
            )}
            onClick={() => {
              void navigator.clipboard.writeText(String(value));
            }}
          />
        )}
        {/* oxlint-disable-next-line rbx/no-unwrapped-react-text -- callers pass elements, never text */}
        {children}
      </div>
    </div>
  );
};

export default ComputeFunctionReadOnlyField;
