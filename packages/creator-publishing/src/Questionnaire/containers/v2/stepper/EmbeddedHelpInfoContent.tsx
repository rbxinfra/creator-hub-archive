import type { FunctionComponent } from 'react';
import React from 'react';
import { Icon, Tabs, TabsContent, TabsList, TabsTrigger } from '@rbx/foundation-ui';
import type { HelpInfo } from '../../../clients/experienceQuestionnaire';
import { useQuestionnaireHost } from '../../../contexts/QuestionnaireHostContext';
import useMarkdownParser from '../../../parser/useMarkdownParser';
import {
  getHelpInfoMedia,
  getYouTubeThumbnailUrl,
  getYouTubeVideoId,
  getYouTubeWatchUrl,
  isYouTubeUrl,
  toNoCookieUrl,
} from '../../../utils/helpInfoMedia';
import renderGuidanceText from './renderGuidanceText';

const HelpText: FunctionComponent<{ text?: string }> = ({ text }) => {
  const { parseText } = useMarkdownParser();
  if (!text) {
    return null;
  }
  return (
    <div className='flex flex-col gap-medium padding-right-xxlarge'>
      {parseText(text, { includeLineBreaks: false, renderBody: renderGuidanceText })}
    </div>
  );
};

/** A YouTube video's thumbnail, linked to its watch page, which Studio opens in the browser. */
const YouTubeLink: FunctionComponent<{ url: string; label: string }> = ({ url, label }) => {
  const videoId = getYouTubeVideoId(url);
  if (!videoId) {
    return null;
  }
  return (
    <a
      href={getYouTubeWatchUrl(videoId)}
      target='_blank'
      rel='noopener noreferrer'
      className='relative block width-full radius-medium clip'>
      {/* A plain img keeps its height where WebKit lacks aspect-ratio. */}
      <img
        src={getYouTubeThumbnailUrl(videoId)}
        alt={label}
        className='block width-full aspect-16-9 [object-fit:cover] bg-shift-200'
      />
      <span className='absolute inset-[0] flex items-center justify-center'>
        <span className='flex padding-small radius-circle bg-action-over-media'>
          <Icon name='icon-filled-play-large' className='content-action-over-media' />
        </span>
      </span>
    </a>
  );
};

interface HelpMediaProps {
  source: Pick<HelpInfo, 'images' | 'videos'>;
  /** Names a video that has no alt text. */
  fallbackLabel: string;
}

const HelpMedia: FunctionComponent<HelpMediaProps> = ({ source, fallbackLabel }) => {
  const { canEmbedYouTube = true } = useQuestionnaireHost();
  const media = getHelpInfoMedia(source);
  if (media.length === 0) {
    return null;
  }
  return (
    <div className='flex flex-col gap-xsmall'>
      {media.map((item) => {
        const key = `${item.type}-${item.url}`;
        if (item.type === 'image') {
          return (
            <img
              key={key}
              src={item.url}
              alt={item.altText ?? ''}
              className='width-full radius-medium'
            />
          );
        }
        if (isYouTubeUrl(item.url)) {
          if (!canEmbedYouTube) {
            const altText = item.altText?.trim();
            return (
              <YouTubeLink
                key={key}
                url={item.url}
                label={altText?.length ? altText : fallbackLabel.trim()}
              />
            );
          }
          return (
            // oxlint-disable-next-line react/iframe-missing-sandbox -- YouTube's player, as in HelpDialog
            <iframe
              key={key}
              src={toNoCookieUrl(item.url)}
              title={item.altText ?? fallbackLabel}
              className='width-full radius-medium aspect-16-9 stroke-none'
              allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture'
              allowFullScreen
            />
          );
        }
        return (
          <video
            key={key}
            controls
            className='width-full radius-medium'
            aria-label={item.altText ?? fallbackLabel}>
            <source src={item.url} />
            <track kind='captions' />
          </video>
        );
      })}
    </div>
  );
};

export interface EmbeddedHelpInfoContentProps {
  helpInfo: HelpInfo;
}

/** A View details link's help info, shown in place of the guidance panel's Roblox guidance. */
const EmbeddedHelpInfoContent: FunctionComponent<EmbeddedHelpInfoContentProps> = ({ helpInfo }) => {
  const examples = helpInfo.examples ?? [];
  const mediaLabel = helpInfo.title ?? '';

  return (
    <div className='flex flex-col gap-medium'>
      <HelpText text={helpInfo.text} />
      {examples.length > 0 && (
        // TabsContent's own top padding is the 16px between the tabs and their content.
        <Tabs size='XSmall' variant='Contained' fitBehavior='Fit' defaultValue='example-0'>
          {/* TabsList hides its scrollbar only via `scrollbar-width`, which WebKit < 18.2 ignores. */}
          <TabsList className='[&>[role=tablist]]:gap-large [&::-webkit-scrollbar]:[display:none]'>
            {examples.map((example, index) => {
              const value = `example-${index}`;
              return (
                <TabsTrigger key={value} value={value}>
                  {/* oxlint-disable-next-line rbx/no-hardcoded-translation-string -- HelpDialog's untitled fallback */}
                  {example.title?.length ? example.title : `Example ${index + 1}`}
                </TabsTrigger>
              );
            })}
          </TabsList>
          {examples.map((example, index) => {
            const value = `example-${index}`;
            return (
              <TabsContent key={value} value={value}>
                {/* Inside, so the class can't override the hidden attribute of inactive tabs. */}
                <div className='flex flex-col gap-medium'>
                  <HelpText text={example.text} />
                  <HelpMedia source={example} fallbackLabel={mediaLabel} />
                </div>
              </TabsContent>
            );
          })}
        </Tabs>
      )}
      <HelpMedia source={helpInfo} fallbackLabel={mediaLabel} />
    </div>
  );
};

export default EmbeddedHelpInfoContent;
