import React, {
  type FunctionComponent,
  type ReactNode,
  useCallback,
  useEffect,
  useState,
} from 'react';
import { Button, Icon, Media } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';

type TExperience = {
  name?: string;
};

type TPublishStatusSummaryProps = {
  experience: TExperience;
  iconUrl: string | undefined;
  experienceUrl: string | undefined;
  subtext?: string;
  heading: ReactNode;
  isPrivate: boolean;
  onEditDetails: VoidFunction;
  onPlaytest: (experienceUrl: string) => void;
};

const PublishingNamespace = 'CreatorDashboard.Publishing';
const ControlsNamespace = 'CreatorDashboard.Controls';
const CopiedFeedbackDurationMs = 2000;

const PublishStatusSummary: FunctionComponent<TPublishStatusSummaryProps> = ({
  experience,
  iconUrl,
  experienceUrl,
  heading,
  isPrivate,
  subtext,
  onEditDetails,
  onPlaytest,
}) => {
  const { translateWithNamespace } = useTranslation();
  const [hasCopiedExperienceUrl, setHasCopiedExperienceUrl] = useState(false);

  const handleCopyExperienceUrl = useCallback(async () => {
    if (!experienceUrl) {
      return;
    }
    try {
      await navigator.clipboard.writeText(experienceUrl);
      setHasCopiedExperienceUrl(true);
    } catch {
      // Clipboard API unavailable or denied — silently ignore.
    }
  }, [experienceUrl]);

  useEffect(() => {
    if (!hasCopiedExperienceUrl) {
      return undefined;
    }
    const timeoutId = window.setTimeout(() => {
      setHasCopiedExperienceUrl(false);
    }, CopiedFeedbackDurationMs);
    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [hasCopiedExperienceUrl]);

  return (
    <section className='flex items-center gap-xlarge padding-top-small [.studio-webview_&]:padding-top-none'>
      {iconUrl ? (
        <Media
          src={iconUrl}
          alt={experience.name ?? ''}
          aspectRatio='1:1'
          className='size-full'
          containerClassName='size-2300 shrink-0 radius-medium'
        />
      ) : (
        <div className='flex size-2300 shrink-0 items-center justify-center radius-medium bg-shift-200'>
          <Icon name='icon-regular-tilt' size='Large' className='content-emphasis' />
        </div>
      )}

      <div className='flex min-width-0  flex-col items-start gap-small padding-top-small'>
        <div className='flex min-width-0 width-full flex-col gap-xsmall'>
          <div className='flex gap-small items-center'>
            <Icon name='icon-filled-circle-check' className='content-system-success' />
            <h1 className='text-title-large content-emphasis margin-none min-width-0'>{heading}</h1>
          </div>
          {subtext && (
            <span className='text-body-small content-default text-truncate-end'>{subtext}</span>
          )}
        </div>

        {(isPrivate || experienceUrl) && (
          <div className='flex gap-small'>
            {isPrivate ? (
              <>
                {experienceUrl && (
                  <Button
                    type='button'
                    variant='Standard'
                    size='XSmall'
                    onClick={() => onPlaytest(experienceUrl)}>
                    {translateWithNamespace(PublishingNamespace, 'Action.Playtest')}
                  </Button>
                )}
                <Button type='button' variant='Standard' size='XSmall' onClick={onEditDetails}>
                  {translateWithNamespace(PublishingNamespace, 'Action.EditDetails')}
                </Button>
              </>
            ) : (
              <>
                <Button
                  type='button'
                  variant='Standard'
                  size='XSmall'
                  className='max-width-full text-truncate-end'
                  icon={
                    hasCopiedExperienceUrl ? 'icon-filled-circle-check' : 'icon-regular-chain-link'
                  }
                  aria-label={`${translateWithNamespace(ControlsNamespace, 'Action.Copy')} ${experienceUrl}`}
                  onClick={handleCopyExperienceUrl}>
                  {translateWithNamespace(PublishingNamespace, 'Action.CopyGameLink')}
                </Button>
                <Button type='button' variant='Standard' size='XSmall' onClick={onEditDetails}>
                  {translateWithNamespace(PublishingNamespace, 'Action.EditDetails')}
                </Button>
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
};

export default PublishStatusSummary;
