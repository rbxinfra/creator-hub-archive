import { md5 } from 'js-md5';
import type {
  ContentCapturesSharedModelsMomentPublishData as MomentPublishData,
  ContentCapturesApiModelsResponsePresignedUploadUrl as PresignedUploadUrl,
} from '@rbx/client-content-captures-api/v1';
import type { Locale } from '@rbx/intl';
import contentCapturesApiClient from '@modules/clients/contentCapturesApi';
import type { DraftMomentCreation } from '../types/MomentCreation';
import { resolveMomentPublishLocale } from '../utils/momentsUploadLocaleUtils';
import { getVideoDurationSeconds } from '../utils/momentsVideoDurationUtils';

export type PublishMomentRequest = {
  moment: DraftMomentCreation;
  file: File;
  userId: number;
  displayName: string;
  uiLocale?: Locale | null;
  sendVideoContentLanguage?: boolean;
  /**
   * Publish the moment as a Post asset via the content-captures create-post/complete-post
   * two-step flow instead of the legacy single create-influencer-moment-from-video call.
   */
  usePostCreation?: boolean;
};

export type PublishMomentResult = {
  operationId: string;
};

/** Content-captures expects cookie-style lowercase locale tags (e.g. `en-us`). */
export const toVideoContentLanguage = (locale: Locale): string => locale.toLowerCase();

/** The backend requires non-final chunks to be at least 5 MiB; use that minimum as our size. */
const UPLOAD_CHUNK_SIZE_BYTES = 5 * 1024 * 1024;

/** Role identifying the influencer video asset of a Post (content-captures `PostContentRoles`). */
const INFLUENCER_VIDEO_ROLE = 'influencerVideo';

const MP4_CONTENT_TYPE = 'video/mp4';

const QUICKTIME_CONTENT_TYPE = 'video/quicktime';

function resolveVideoContentType(file: File): string {
  if (file.type !== '') {
    return file.type;
  }

  return file.name.toLowerCase().endsWith('.mov') ? QUICKTIME_CONTENT_TYPE : MP4_CONTENT_TYPE;
}

function buildMomentPublishData(
  moment: DraftMomentCreation,
  durationSeconds: number,
): MomentPublishData {
  return {
    metadata: {
      captureType: 'Video',
      description: moment.description,
      universeId: moment.experienceId,
      placeId: moment.rootPlaceId,
      assetTotalDuration: durationSeconds,
      edits: {},
    },
    feedRegistrationInfo: {
      contentType: 'moment',
      duration: durationSeconds,
      attributes: [],
      customTags: [],
    },
  };
}

/** Ordered chunk sizes the video is split into for the multipart upload. */
function buildChunkPlan(fileSizeBytes: number): number[] {
  const chunks: number[] = [];
  for (let start = 0; start < fileSizeBytes; start += UPLOAD_CHUNK_SIZE_BYTES) {
    chunks.push(Math.min(UPLOAD_CHUNK_SIZE_BYTES, fileSizeBytes - start));
  }
  return chunks;
}

/**
 * Hashes the video by streaming it through an incremental MD5, one chunk at a time.
 *
 * Reading the whole file into a single buffer can create significant memory pressure near the
 * upload limit, and hashing it in one synchronous pass would block the main thread. Slicing keeps
 * peak memory at one chunk, and awaiting each slice yields to the event loop so the UI stays
 * responsive.
 */
async function computeVideoMd5(file: Blob): Promise<string> {
  const hasher = md5.create();

  for (let start = 0; start < file.size; start += UPLOAD_CHUNK_SIZE_BYTES) {
    const end = Math.min(start + UPLOAD_CHUNK_SIZE_BYTES, file.size);
    // eslint-disable-next-line no-await-in-loop -- holding one chunk at a time is the point
    hasher.update(await file.slice(start, end).arrayBuffer());
  }

  return hasher.hex();
}

type UploadedPart = {
  chunkNum: number;
  eTag: string;
};

/**
 * PUTs each chunk of the video to its pre-signed S3 URL and returns the S3 ETag per chunk, which
 * complete-post uses to finalize the multipart upload.
 *
 * Each chunk is a `Blob` slice rather than a copied byte range, so the browser streams it from the
 * underlying file instead of holding it in the JS heap.
 */
async function uploadVideoChunks(
  uploadUrls: PresignedUploadUrl[],
  file: Blob,
): Promise<UploadedPart[]> {
  const parts: UploadedPart[] = [];

  // Preserve the server-provided order; each pre-signed URL maps to exactly one chunk PUT.
  for (const [index, uploadUrl] of uploadUrls.entries()) {
    const chunkNum = uploadUrl.chunkNum ?? index + 1;
    if (!uploadUrl.url) {
      throw new Error(`Pre-signed upload URL is missing for video chunk ${chunkNum}`);
    }

    // The API can return these int64 fields as strings at runtime despite their generated types
    const start = Number(uploadUrl.contentStart);
    const length = Number(uploadUrl.contentLength);
    const chunk = file.slice(start, start + length);
    if (chunk.size !== length) {
      throw new Error(
        `Video chunk ${chunkNum} size mismatch: expected ${length} bytes, got ${chunk.size}`,
      );
    }

    // eslint-disable-next-line no-await-in-loop -- chunks upload sequentially to bound memory/requests
    const response = await fetch(uploadUrl.url, {
      method: uploadUrl.httpVerb ?? 'PUT',
      body: chunk,
    });
    if (!response.ok) {
      throw new Error(
        `Failed to upload video chunk ${chunkNum}: ${response.status} ${response.statusText}`,
      );
    }

    const eTag = response.headers.get('ETag');
    if (!eTag) {
      throw new Error(`Missing ETag for video chunk ${chunkNum}`);
    }

    parts.push({ chunkNum, eTag: eTag.replaceAll(/["']/g, '') });
  }

  return parts;
}

/**
 * Legacy single-call publish: uploads the video server-side via
 * create-influencer-moment-from-video. Retained behind the `usePostCreation` flag until the
 * create-post/complete-post rollout completes.
 */
async function publishMomentViaInfluencerEndpoint({
  moment,
  file,
  displayName,
  uiLocale,
  sendVideoContentLanguage = true,
}: PublishMomentRequest): Promise<PublishMomentResult> {
  const durationSeconds = await getVideoDurationSeconds(file);
  const momentPublishData = buildMomentPublishData(moment, durationSeconds);

  const response = await contentCapturesApiClient.contentCapturesCreateInfluencerMomentFromVideo({
    files: [file],
    name: displayName,
    description: moment.description,
    universeId: moment.experienceId,
    momentPublishData: JSON.stringify(momentPublishData),
    ...(sendVideoContentLanguage
      ? {
          videoContentLanguage: toVideoContentLanguage(
            resolveMomentPublishLocale(moment, uiLocale),
          ),
        }
      : {}),
  });

  const operationId = response.operationId;
  if (operationId == null || operationId === '') {
    throw new Error('Publish operation id is missing from the response');
  }

  return {
    operationId,
  };
}

/**
 * New two-step publish: create-post initializes the Post and returns pre-signed upload targets,
 * the client uploads the video bytes to S3, then complete-post finalizes the upload. The moment is
 * created as a Post asset instead of a datastore record.
 */
async function publishMomentAsPost({
  moment,
  file,
  displayName,
  uiLocale,
  sendVideoContentLanguage = true,
}: PublishMomentRequest): Promise<PublishMomentResult> {
  const durationSeconds = await getVideoDurationSeconds(file);
  const md5Checksum = await computeVideoMd5(file);

  const common = {
    caption: moment.description,
    ...(sendVideoContentLanguage
      ? {
          contentLanguage: toVideoContentLanguage(resolveMomentPublishLocale(moment, uiLocale)),
        }
      : {}),
    primaryCta: {
      experience: {
        universeId: moment.experienceId,
        placeId: moment.rootPlaceId,
      },
    },
  };

  const createResponse = await contentCapturesApiClient.postsCreatePost({
    postsCreatePostRequest: {
      common,
      influencerVideoPost: {
        video: {
          // Influencer moments are external uploads with no capture signature; the server treats
          // an empty context as unsigned.
          encryptedCreationContext: '',
          file: {
            contentType: resolveVideoContentType(file),
            filesizeBytes: file.size,
            md5Checksum,
            chunkPlan: buildChunkPlan(file.size),
          },
          displayName,
          description: moment.description,
        },
        durationSeconds,
      },
    },
  });

  const operationId = createResponse.post?.operationId;
  if (operationId == null || operationId === '') {
    throw new Error('Publish operation id is missing from the response');
  }

  const upload =
    createResponse.uploads?.find((entry) => entry.role === INFLUENCER_VIDEO_ROLE) ??
    createResponse.uploads?.[0];
  if (!upload?.operationId) {
    throw new Error('Create post response is missing the video upload target');
  }

  const uploadUrls = upload.uploadUrls ?? [];
  if (uploadUrls.length === 0) {
    throw new Error('Create post response did not return any upload URLs');
  }

  const parts = await uploadVideoChunks(uploadUrls, file);

  await contentCapturesApiClient.postsCompletePost({
    postsCompletePostRequest: {
      uploads: [
        {
          role: INFLUENCER_VIDEO_ROLE,
          operationId: upload.operationId,
          parts,
        },
      ],
    },
  });

  return {
    operationId,
  };
}

export async function publishMoment(request: PublishMomentRequest): Promise<PublishMomentResult> {
  // Typed as a required number, but drafts normalized from older localStorage records default it
  // to 0 when the stored value was unreadable, and the API rejects a falsy universeId.
  if (!request.moment.experienceId) {
    throw new Error('Moment experience is required before publishing');
  }

  if (request.file.size === 0) {
    throw new Error('Moment video file must not be empty');
  }

  return request.usePostCreation
    ? publishMomentAsPost(request)
    : publishMomentViaInfluencerEndpoint(request);
}
