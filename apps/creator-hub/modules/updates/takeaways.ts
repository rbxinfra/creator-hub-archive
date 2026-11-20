import DOMPurify from 'dompurify';
import { z } from 'zod';
import { fetchDevForumTopicJson } from '@modules/clients/devForum';
import type { TDevForumAnnouncement } from '@modules/home/utils/apiUtils';

const topicResponseSchema = z.object({
  cooked: z.string().nullish(),
  post_stream: z.object({ posts: z.array(z.unknown()).optional() }).optional(),
});

const topicPostSchema = z.object({ cooked: z.string().nullish() });

export type TakeawaysPayload = {
  content: string;
  html: string | null;
};

const isTakeawaysHeading = (text: string) => {
  const normalized = text.toLowerCase().replaceAll(/[:\s]/g, '');
  return normalized === 'keytakeaways' || normalized === 'tldr';
};

export const getOrFetchTakeaways = async ({
  announcement,
  sanitizeText,
  takeawaysCache,
  takeawaysInFlight,
}: {
  announcement: TDevForumAnnouncement;
  sanitizeText: (text: string) => string;
  takeawaysCache: Map<string, TakeawaysPayload>;
  takeawaysInFlight: Map<string, Promise<TakeawaysPayload>>;
}): Promise<TakeawaysPayload> => {
  const cacheKey = JSON.stringify([announcement.url, announcement.excerpt]);
  const cached = takeawaysCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const inFlight = takeawaysInFlight.get(cacheKey);
  if (inFlight) {
    return inFlight;
  }

  const fallback: TakeawaysPayload = {
    content: announcement.excerpt ?? '',
    html: null,
  };

  const promise = (async (): Promise<TakeawaysPayload> => {
    let cooked = '';
    try {
      const response = await fetchDevForumTopicJson(announcement.url);
      if (!response?.ok) {
        return fallback;
      }

      const result = topicResponseSchema.safeParse(await response.json());
      if (!result.success) {
        return fallback;
      }
      const firstPost = topicPostSchema.safeParse(result.data.post_stream?.posts?.[0]);
      cooked = (firstPost.success ? firstPost.data.cooked : null) ?? result.data.cooked ?? '';
    } catch {
      return fallback;
    }

    if (!cooked) {
      return fallback;
    }

    const stripped = cooked
      .replaceAll(/<img[^>]*>/gi, '')
      .replaceAll(/<video[^>]*>[\s\S]*?<\/video>/gi, '')
      .replaceAll(/<source[^>]*>/gi, '')
      .replaceAll(/<div[^>]*class="video-placeholder-container"[^>]*>[\s\S]*?<\/div>/gi, '')
      .replaceAll(/<div[^>]*class="lightbox-wrapper"[^>]*>[\s\S]*?<\/div>/gi, '')
      .replaceAll(/(https?:)?\/\/devforum-uploads\.s3[.\w-]*\.amazonaws\.com[^\s"'<>]*/gi, '');
    const parsed = new DOMParser().parseFromString(stripped, 'text/html');
    const blockquote = parsed.querySelector('blockquote');
    if (!blockquote) {
      return fallback;
    }

    blockquote.querySelectorAll('h1, h2, h3, h4, h5, h6').forEach((heading) => {
      const text = heading.textContent?.trim() || '';
      if (isTakeawaysHeading(text)) {
        heading.remove();
      }
    });

    blockquote.querySelectorAll('p').forEach((paragraph) => {
      const strong = paragraph.querySelector('strong');
      const text = strong?.textContent?.trim() || '';
      if (text && isTakeawaysHeading(text)) {
        paragraph.remove();
      }
    });

    const extractedContent = sanitizeText(blockquote.textContent?.trim() || '');
    blockquote.querySelectorAll('a[target]').forEach((link) => {
      link.setAttribute('rel', 'noopener noreferrer');
    });
    const extractedHtml = DOMPurify.sanitize(blockquote.innerHTML, {
      USE_PROFILES: { html: true },
      ADD_ATTR: ['target'],
    }).trim();

    return extractedContent && extractedHtml
      ? { content: extractedContent, html: extractedHtml }
      : fallback;
  })();

  takeawaysInFlight.set(cacheKey, promise);
  try {
    const result = await promise;
    takeawaysCache.set(cacheKey, result);
    return result;
  } finally {
    takeawaysInFlight.delete(cacheKey);
  }
};
