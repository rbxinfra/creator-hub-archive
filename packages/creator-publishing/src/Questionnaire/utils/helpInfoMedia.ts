import type { HelpInfo } from '../clients/experienceQuestionnaire';

export interface HelpInfoMedia {
  type: 'image' | 'video';
  url: string;
  altText?: string;
}

export const isYouTubeUrl = (url: string): boolean =>
  /youtube\.com\/(embed|watch)|youtu\.be\//.test(url);

export const toNoCookieUrl = (url: string): string =>
  url.replace('youtube.com', 'youtube-nocookie.com');

const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);
const YOUTUBE_VIDEO_ID = /^[\w-]{11}$/;

/** The video id of a YouTube embed, watch or youtu.be URL; undefined for any other URL. */
export const getYouTubeVideoId = (url: string): string | undefined => {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return undefined;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return undefined;
  }
  let id: string | null | undefined;
  if (parsed.hostname === 'youtu.be') {
    id = parsed.pathname.slice(1);
  } else if (YOUTUBE_HOSTS.has(parsed.hostname)) {
    id =
      parsed.pathname === '/watch'
        ? parsed.searchParams.get('v')
        : /^\/embed\/([^/]+)$/.exec(parsed.pathname)?.[1];
  }
  return id && YOUTUBE_VIDEO_ID.test(id) ? id : undefined;
};

export const getYouTubeWatchUrl = (videoId: string): string =>
  `https://www.youtube.com/watch?v=${videoId}`;

// img.youtube.com: the CSP's img-src doesn't list i.ytimg.com.
export const getYouTubeThumbnailUrl = (videoId: string): string =>
  `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;

/** A help info's or an example's images, then its videos, skipping any without a URL. */
export const getHelpInfoMedia = (source: Pick<HelpInfo, 'images' | 'videos'>): HelpInfoMedia[] => {
  const media: HelpInfoMedia[] = [];

  source.images?.forEach((img) => {
    if (img.url) {
      media.push({ type: 'image', url: img.url, altText: img.altText });
    }
  });
  source.videos?.forEach((vid) => {
    if (vid.url) {
      media.push({ type: 'video', url: vid.url, altText: vid.altText });
    }
  });

  return media;
};
