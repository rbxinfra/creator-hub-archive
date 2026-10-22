import type { FunctionComponent, MouseEvent } from 'react';
import React, { useCallback, useEffect, useState } from 'react';
import { clsx, IconButton } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';

const PublishingNamespace = 'CreatorDashboard.Publishing';
const ControlsNamespace = 'CreatorDashboard.Controls';
const CopiedFeedbackDurationMs = 2000;
/** Persona verification UI is a narrow portrait flow (~phone-width). */
const VerificationPopupFeatures = 'noopener,noreferrer,width=520,height=740';

const AgeVerificationQrLink: FunctionComponent<{ value: string }> = ({ value }) => {
  const { translateWithNamespace } = useTranslation();
  const [hasCopied, setHasCopied] = useState(false);
  const copiedLabel = translateWithNamespace(PublishingNamespace, 'Action.Copied');
  const copyLabel = translateWithNamespace(ControlsNamespace, 'Action.Copy');

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(value);
      setHasCopied(true);
    } catch {
      // Clipboard API unavailable or denied — silently ignore.
    }
  }, [value]);

  const handleLinkClick = useCallback(
    (event: MouseEvent<HTMLAnchorElement>) => {
      event.preventDefault();
      window.open(value, '_blank', VerificationPopupFeatures);
    },
    [value],
  );

  useEffect(() => {
    if (!hasCopied) {
      return undefined;
    }
    const timeoutId = window.setTimeout(() => setHasCopied(false), CopiedFeedbackDurationMs);
    return () => window.clearTimeout(timeoutId);
  }, [hasCopied]);

  return (
    <div className='flex width-[200px] max-width-full min-width-0 items-center gap-xsmall'>
      <a
        href={value}
        target='_blank'
        rel='noopener noreferrer'
        className={clsx(
          'grow-1 basis-0 min-width-0 stroke-none bg-none padding-none text-body-small content-default text-no-wrap text-truncate-end cursor-pointer',
          hasCopied ? 'text-align-x-center' : 'text-align-x-start underline',
        )}
        title={hasCopied ? copiedLabel : value}
        onClick={handleLinkClick}>
        {hasCopied ? copiedLabel : value}
      </a>
      <span className='shrink-0'>
        <IconButton
          type='button'
          icon={hasCopied ? 'icon-filled-circle-check' : 'icon-regular-chain-link'}
          ariaLabel={hasCopied ? copiedLabel : copyLabel}
          variant='Utility'
          size='XSmall'
          onClick={handleCopy}
        />
      </span>
    </div>
  );
};

export default AgeVerificationQrLink;
