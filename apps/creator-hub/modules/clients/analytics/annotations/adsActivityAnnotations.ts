import { z } from 'zod';
import type {
  AnalyticsAnnotationsAPIApi,
  V1UniversesUniverseIdAnnotationsGetRequest,
} from '@rbx/client-analytics-annotations-api/v1';
import { AnnotationType as SwaggerAnnotationType } from '@rbx/client-analytics-annotations-api/v1';

// Only the owner-approved Campaign events are displayed on the chart.
export enum AdsActivityEventType {
  CampaignPaused = 20,
  CampaignResumed = 21,
  CampaignStarted = 24,
  CampaignInsufficientCreditPaused = 25,
  CampaignScheduledEndReached = 27,
}

const uuidSchema = z.uuid().transform((id) => id.toLowerCase());
const adsActivitySchema = z.object({
  activityId: uuidSchema,
  campaignId: uuidSchema,
  eventType: z.enum(AdsActivityEventType),
});

export type AdsActivityMetadata = z.infer<typeof adsActivitySchema>;

const annotationSchema = z.object({
  id: z.string().min(1),
  createdUtcTime: z.iso.datetime({ offset: true }),
  metadata: z.object({ adsActivity: adsActivitySchema }),
});

// Select fields explicitly. Even an unexpected richer payload cannot expose
// actors, changes, budget amounts/types, or mutable display data to charts.
export const parseAdsActivityAnnotation = (annotation: unknown) =>
  annotationSchema.safeParse(annotation);

const pageSchema = z.object({
  annotations: z.array(z.unknown()).optional().default([]),
  nextCursor: z.string().optional().default(''),
});

type AdsActivityAnnotationsApi = Pick<
  AnalyticsAnnotationsAPIApi,
  'v1UniversesUniverseIdAnnotationsGetRaw'
>;

type AdsActivityPageRequest = Omit<
  V1UniversesUniverseIdAnnotationsGetRequest,
  'annotationType' | 'placeId' | 'developerProductId' | 'gamePassId' | 'funnelName'
>;

export const getAdsActivityAnnotationsPage = async (
  api: AdsActivityAnnotationsApi,
  request: AdsActivityPageRequest,
  signal?: AbortSignal,
) => {
  // Preserve raw page validation and the limited metadata projection below.
  const response = await api.v1UniversesUniverseIdAnnotationsGetRaw(
    { ...request, annotationType: SwaggerAnnotationType.NUMBER_17 },
    { signal },
  );
  const page = pageSchema.parse(await response.raw.json());
  return {
    annotations: page.annotations.flatMap((annotation) => {
      const parsed = parseAdsActivityAnnotation(annotation);
      return parsed.success ? [parsed.data] : [];
    }),
    nextCursor: page.nextCursor,
  };
};
