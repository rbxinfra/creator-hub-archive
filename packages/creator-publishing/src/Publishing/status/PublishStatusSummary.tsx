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
  heading: ReactNode;
  isPrivate: boolean;
  onEditDetails: VoidFunction;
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
  onEditDetails,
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
    <section className='flex flex-col items-center padding-top-[32px]'>
      <div className='flex items-center gap-medium'>
        <Icon name='icon-filled-circle-check' size='Medium' className='content-system-success' />
        <h1 className='text-heading-small content-emphasis margin-none'>{heading}</h1>
      </div>

      <div className='padding-y-small'>
        {iconUrl ? (
          <Media
            src={iconUrl}
            alt={experience.name ?? ''}
            aspectRatio='1:1'
            className='size-full'
            containerClassName='size-2500 radius-small'
          />
        ) : (
          <div className='flex size-2500 items-center justify-center radius-small bg-shift-200'>
            <Icon name='icon-regular-tilt' size='Large' className='content-emphasis' />
          </div>
        )}
      </div>

      <span className='text-body-small content-muted'>
        {experience.name ?? translateWithNamespace(PublishingNamespace, 'Label.UntitledExperience')}
      </span>

      {(isPrivate || experienceUrl) && (
        <div className='padding-top-medium'>
          {isPrivate ? (
            <Button type='button' variant='Standard' size='Small' onClick={onEditDetails}>
              {translateWithNamespace(PublishingNamespace, 'Action.EditDetails')}
            </Button>
          ) : (
            <Button
              type='button'
              variant='Standard'
              size='Small'
              className='max-width-full text-truncate-end'
              icon={hasCopiedExperienceUrl ? 'icon-filled-circle-check' : 'icon-regular-chain-link'}
              aria-label={`${translateWithNamespace(ControlsNamespace, 'Action.Copy')} ${experienceUrl}`}
              onClick={handleCopyExperienceUrl}>
              {experienceUrl}
            </Button>
          )}
        </div>
      )}
    </section>
  );
};

export default PublishStatusSummary;
