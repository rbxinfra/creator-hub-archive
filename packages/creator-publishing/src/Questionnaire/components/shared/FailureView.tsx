import React from 'react';
import alertDark from '@rbx/foundation-images/pictograms/alert_dark.svg';
import alertLight from '@rbx/foundation-images/pictograms/alert_light.svg';
import { Button, clsx } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { TranslationNamespace } from '../../constants/translationNamespaces';
import ThemedImage from './ThemedImage';

// Copied from creator-hub `@modules/miscellaneous/components/FailureView`, using the package-local
// ThemedImage and TranslationNamespace.
export interface FailureViewProps {
  title?: string;
  message: string;
  buttonText?: string;
  onReload?: () => void;
  className?: string;
  /** `Embedded` is the V2 questionnaire's compact empty state, centered in its flex column. */
  variant?: 'Default' | 'Embedded';
}

const FailureView = ({
  title,
  message,
  buttonText,
  onReload,
  className,
  variant = 'Default',
}: FailureViewProps) => {
  const { translate } = useTranslation();
  const isEmbedded = variant === 'Embedded';

  return (
    <div
      className={clsx(
        'flex flex-col justify-center items-center',
        isEmbedded ? 'grow gap-xxlarge' : 'size-full',
        className,
      )}>
      {isEmbedded ? (
        // Figma crops the 100px pictogram's padding to a 72px box rather than scaling the glyph.
        <div className='flex items-center justify-center size-1800'>
          {/* Decorative: the heading and message next to it carry the failure. */}
          <ThemedImage
            lightSrc={alertLight}
            darkSrc={alertDark}
            alt=''
            className='shrink-0 size-2500'
          />
        </div>
      ) : (
        <ThemedImage lightSrc={alertLight} darkSrc={alertDark} alt='failure' />
      )}

      <div
        role={isEmbedded ? 'alert' : undefined}
        className={clsx(
          'flex flex-col text-align-x-center',
          isEmbedded ? 'gap-xsmall' : 'gap-small margin-bottom-medium',
        )}>
        <h2
          className={clsx(
            'content-emphasis margin-none',
            isEmbedded ? 'text-title-large' : 'text-heading-small',
          )}>
          {title ?? translate('Heading.GenericError')}
        </h2>
        <span
          className={clsx('text-body-medium', isEmbedded ? 'content-muted' : 'content-default')}>
          {message}
        </span>
      </div>
      {onReload && (
        <Button variant='Standard' size='Medium' onClick={onReload}>
          {buttonText ?? translate('Action.FailedToLoadPage')}
        </Button>
      )}
    </div>
  );
};

export default withTranslation(FailureView, [TranslationNamespace.Error]);
