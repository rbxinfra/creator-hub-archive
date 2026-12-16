import type { FunctionComponent } from 'react';
import React from 'react';
import { Badge, Button as FoundationButton } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { Button, Grid, Typography, NoSSR } from '@rbx/ui';
import { downloadStudioDirectDownloadEventModel } from '@modules/eventStream/constants/eventConstants';
import { useEventTrackerProvider } from '@modules/eventStream/eventTrackerProvider';
import { useQueryParams, useStudio, EStudioTaskType } from '@modules/miscellaneous/hooks';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { studio } from '@modules/miscellaneous/urls';
import { backDropDimensions, backDropPath } from '../constants/assetConstants';
import { captureLandingPageEvent } from '../utils/eventUtils';
import IncompatibleCallToAction from './IncompatibleCallToAction';
import useStudioStyles from './StudioV2.styles';

const StudioV2: FunctionComponent = () => {
  const { open, isCompatible: isStudioSupported, dialog } = useStudio();
  const { trackerClient } = useEventTrackerProvider();
  const { translate, translateWithNamespace } = useTranslation();
  const studioDownloadURL = studio.getDownloadUrl();
  const [{ directDownload }] = useQueryParams(['directDownload']);
  const parsedDirectDownload = Boolean(directDownload);
  const {
    classes: {
      root,
      backgroundImage,
      content,
      titleContainer,
      title,
      bodyContainer,
      buttonLarge,
      buttonsContainer,
    },
  } = useStudioStyles();

  return (
    <Grid className={root} container data-testid='landing-hero'>
      <Grid container justifyContent='center'>
        <img
          className={backgroundImage}
          src={backDropPath}
          width={backDropDimensions.width}
          height={backDropDimensions.height}
          fetchPriority='high'
          decoding='async'
          alt={translate('Label.Experiences')}
        />
        <Grid className={content} container direction='column' wrap='nowrap' alignItems='center'>
          {/* oxlint-disable rbx/no-hardcoded-translation-string -- pre-existing promo banner; strings not yet registered in Translations Hub */}
          <div
            className='color-mode-dark bg-surface-100 stroke-thin stroke-emphasis radius-medium padding-large flex flex-col medium:flex-row medium:items-center gap-medium'
            style={{ maxWidth: 780, width: '100%', boxSizing: 'border-box' }}>
            <div className='flex flex-col gap-xsmall' style={{ flex: '1 1 0%', minWidth: 0 }}>
              <div className='flex items-center gap-small wrap'>
                <Badge label='New' variant='Contrast' />
                <span className='text-title-medium content-emphasis'>
                  Build on Roblox and reach millions
                </span>
              </div>
              <span className='text-body-medium content-default'>
                Apply for one of our developer support programs to gain access to resources, tools,
                and guaranteed plays.
              </span>
            </div>
            <FoundationButton
              className='shrink-0'
              variant='Standard'
              size='Small'
              as='a'
              href='/creator-programs'>
              {/* English fallback keeps the link named while translations load or if they fail. */}
              {translateWithNamespace(TranslationNamespace.Controls, 'Action.ViewDetails') ||
                'View details'}
            </FoundationButton>
          </div>
          {/* oxlint-enable rbx/no-hardcoded-translation-string */}
          <Grid className={titleContainer}>
            <Typography className={title} variant='h1' component='h1' align='center'>
              {translate('Heading.MakeAnythingV2')}
            </Typography>
          </Grid>
          <NoSSR>
            <Grid className={bodyContainer} container direction='column' alignItems='center'>
              <Typography variant='body2' color='secondary' align='center'>
                {translate('Description.EverythingYouNeed')}
              </Typography>
              <Typography variant='body2' color='secondary' align='center'>
                {translate('Description.JoinGlobalCommunity')}
              </Typography>
            </Grid>
            <Grid className={buttonsContainer} container direction='column'>
              {isStudioSupported &&
                (parsedDirectDownload ? (
                  <Button
                    component='a'
                    fullWidth
                    className={buttonLarge}
                    color='primary'
                    variant='contained'
                    size='large'
                    href={studioDownloadURL ?? ''}
                    target='_blank'
                    onClick={() => {
                      trackerClient.sendEvent(downloadStudioDirectDownloadEventModel());
                    }}>
                    {translate('Action.DownloadStudio')}
                  </Button>
                ) : (
                  <Button
                    fullWidth
                    className={buttonLarge}
                    color='primary'
                    variant='contained'
                    size='large'
                    onClick={() => {
                      open({
                        task: EStudioTaskType.Default,
                      });
                      captureLandingPageEvent('clickStartCreating');
                    }}>
                    {translateWithNamespace(TranslationNamespace.Controls, 'Action.GetStarted') ||
                      translate('Action.StartCreating')}
                  </Button>
                ))}
              {!isStudioSupported && <IncompatibleCallToAction />}
            </Grid>
          </NoSSR>
        </Grid>
      </Grid>
      {dialog}
    </Grid>
  );
};

export default withTranslation(StudioV2, [
  TranslationNamespace.Creations,
  TranslationNamespace.Landing,
  TranslationNamespace.Controls,
]);
