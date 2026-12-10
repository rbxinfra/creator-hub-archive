import type { UseMutationOptions } from '@tanstack/react-query';
import {
  queryOptions,
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { V1Beta1CreatorOverridesFromJSON } from '@rbx/client-experience-guidelines-service/v1';
import type { ValidateResponseResponse } from '@rbx/client-experience-questionnaire/v1';
import {
  getUniverseAudienceReachQueryKey,
  pollAudienceReachUntilRated,
  type TUniverseAudienceReach,
} from '../../queries/coreContentQueries';
import experienceGuidelinesServiceApiClient from '../clients/experienceGuidelinesService';
import type {
  GetDetailedGuidelinesResponse,
  GetDetailedGuidelinesResponseV2,
} from '../clients/experienceGuidelinesService';
import experienceQuestionnaireClient, {
  experienceQuestionnaireV2Client,
  type GetQuestionnairePublishStatusListResponse,
  type PreviewSubmissionsResponse,
  type SubmitResponseResponse,
  type SubmitResponseResponseV2,
} from '../clients/experienceQuestionnaire';
import { getResponseFromError } from '../clients/getResponseFromError';
import iarcActivityServiceClient from '../clients/iarcActivityService';
import networkRequestManager from '../implementations/QuestionnaireNetworkRequestManager';
import type { ValidatedAnswer, ActivityEvent } from '../interfaces/types';
import { deepValidateQuestionnaire, validateAnswers } from './validationHelpers';

interface PublishQuestionnairesRequest {
  mainQuestionnaireId: string;
  additionalQuestionnaireId?: string;
  submissionState?: 'Uncommitted' | 'Committed' | 'Proposed';
}

interface PreviewMultiQuestionnaireRequest {
  questionnaireIds: string[];
  localeCode?: string | null;
  submissionState?: 'Uncommitted' | 'Committed' | 'Proposed';
}

type TUseMutationOptions<D = unknown, T = void> = Omit<
  UseMutationOptions<D, Error, T>,
  'mutationKey' | 'mutationFn'
>;
const QUERY_RETRY_COUNT = 2;
const HTTP_SERVER_ERROR_MIN = 500;
const HTTP_SERVER_ERROR_MAX = 599;

const retry = (failureCount: number, error: Error) => {
  if (failureCount >= QUERY_RETRY_COUNT) {
    return false;
  }
  const status = getResponseFromError(error)?.status;
  return (
    status === undefined || (status >= HTTP_SERVER_ERROR_MIN && status <= HTTP_SERVER_ERROR_MAX)
  );
};

// Do not pin `staleTime` here. It would not remove a loading state — the page gates on `isPending`,
// which is false once anything is cached — it would only let one user's answer outlive them in the
// module-scoped cache.
export const useQuestionnaireStatus = ({ enabled = true }: { enabled?: boolean } = {}) => {
  return useQuery({
    enabled,
    queryKey: ['experienceQuestionnaire', 'getQuestionnaireStatus'],
    queryFn: () => experienceQuestionnaireClient.getQuestionnaireStatus(),
    retry,
  });
};

export const useUniverseEligibility = (universeId: number | undefined) => {
  return useQuery({
    queryKey: ['experienceQuestionnaire', 'getUniverseEligibility', universeId],
    queryFn:
      typeof universeId === 'undefined'
        ? skipToken
        : () => experienceQuestionnaireClient.getUniverseEligibility(universeId),
    retry,
  });
};

export const useLatestQuestionnaireId = (
  universeId: number | undefined,
  { enabled = true }: { enabled?: boolean } = {},
) => {
  const isValidUniverseId = typeof universeId === 'number' && !Number.isNaN(universeId);
  return useQuery({
    enabled,
    queryKey: ['experienceQuestionnaire', 'getLatestQuestionnaireIdForUniverse', universeId],
    queryFn: isValidUniverseId
      ? () => experienceQuestionnaireClient.getLatestQuestionnaireIdForUniverse(universeId)
      : skipToken,
    retry,
  });
};

export const useQuestionnaire = (
  questionnaireId: string | undefined,
  localeCode: string | null,
) => {
  const queryFn = async (qid: string) => {
    const response = await experienceQuestionnaireClient.getQuestionnaireById(qid, localeCode);
    if (response.questionnaire) {
      return deepValidateQuestionnaire(response.questionnaire);
    }

    return null;
  };

  return useQuery({
    queryKey: ['experienceQuestionnaire', 'getQuestionnaireById', questionnaireId],
    queryFn: typeof questionnaireId === 'undefined' ? skipToken : () => queryFn(questionnaireId),
    retry,
  });
};

export const getAnswersByUniverseIdQueryKey = (universeId: number) =>
  ['experienceQuestionnaire', 'getAnswersByUniverseId', universeId] as const;

export const useAnswers = (universeId: number) => {
  return useQuery({
    queryKey: getAnswersByUniverseIdQueryKey(universeId),
    queryFn: async () => {
      try {
        const response = await experienceQuestionnaireClient.getAnswersByUniverseId(universeId);

        if (response.response?.answers) {
          return validateAnswers(response.response?.answers || []);
        }
      } catch (e) {
        const status = getResponseFromError(e)?.status;
        if (status !== 404) {
          throw e;
        }
      }
      return [];
    },
    retry,
    gcTime: 0,
    refetchOnMount: 'always',
  });
};

export const getBuildPreFillRatingQueryKeyPrefix = (universeId: number) =>
  ['experienceGuidelines', 'getBuildPreFillRating', universeId] as const;

export const getBuildPreFillRatingQueryKey = (universeId: number, localeCode: string | null) =>
  [...getBuildPreFillRatingQueryKeyPrefix(universeId), localeCode] as const;

// Reads the latest Build pre-fill run, which is started outside Creator Hub.
export const useBuildPreFillRating = (
  universeId: number,
  localeCode: string | null,
  { enabled = true } = {},
) => {
  return useQuery({
    enabled,
    queryKey: getBuildPreFillRatingQueryKey(universeId, localeCode),
    queryFn: () =>
      experienceGuidelinesServiceApiClient.getBuildPreFillRating(universeId, localeCode),
    retry,
  });
};

export const useLatestSubmission = (universeId: number, { enabled = true } = {}) => {
  return useQuery({
    enabled,
    queryKey: ['experienceQuestionnaire', 'getSubmissionLatest', universeId],
    queryFn: async () => {
      try {
        return await experienceQuestionnaireClient.getSubmissionLatest(universeId);
      } catch (e) {
        const status = getResponseFromError(e)?.status;

        if (status === 404) {
          return null;
        }
        throw e;
      }
    },
    retry,
  });
};

export const useSaveAnswers = (
  universeId: number,
  options: TUseMutationOptions<void, { questionnaireId: string; answers: ValidatedAnswer[] }> = {},
) => {
  return useMutation({
    mutationKey: ['experienceQuestionnaire', 'saveResponseByUniverseId'],
    mutationFn: ({ questionnaireId, answers }) => {
      return experienceQuestionnaireClient.saveResponseByUniverseId(universeId, questionnaireId, {
        answers,
      });
    },
    ...options,
  });
};

export const useSaveProposedResponse = (universeId: number) => {
  return useMutation({
    mutationKey: ['experienceQuestionnaire', 'saveProposedResponse', universeId],
    mutationFn: () => experienceQuestionnaireClient.saveProposedResponseByUniverseId(universeId),
  });
};

export const getSubmitAnswersMutationKey = (universeId: number) =>
  ['experienceQuestionnaire', 'submitResponseByUniverseId', universeId] as const;

export const useSubmitAnswers = (
  universeId: number,
  options: TUseMutationOptions<
    SubmitResponseResponse | null,
    { questionnaireId: string; answers: ValidatedAnswer[] }
  > = {},
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: getSubmitAnswersMutationKey(universeId),
    mutationFn: ({ questionnaireId, answers }) => {
      return experienceQuestionnaireClient.submitResponseByUniverseId(universeId, questionnaireId, {
        answers,
      });
    },
    // Used to updating submissionState and progressState so landing shows the correct text.
    onSuccess: () => {
      queryClient.removeQueries({
        queryKey: getBuildPreFillRatingQueryKeyPrefix(universeId),
      });
      return queryClient.invalidateQueries({ queryKey: ['experienceQuestionnaire'] });
    },
    ...options,
  });
};

export const useValidateAnswers = (
  options: TUseMutationOptions<
    ValidateResponseResponse | null,
    { questionnaireId: string; answers: ValidatedAnswer[] }
  > = {},
) => {
  return useMutation({
    mutationKey: ['experienceQuestionnaire', 'validateResponse'],
    mutationFn: ({ questionnaireId, answers }) => {
      return experienceQuestionnaireClient.validateResponse(questionnaireId, {
        answers,
      });
    },
    ...options,
  });
};

export const useAdditionalQuestionnaire = (
  questionnaireId: string | undefined,
  universeId: number,
  localeCode: string | null,
) => {
  const queryFn = async (qid: string) => {
    if (!qid) {
      return null;
    }
    try {
      const response = await experienceQuestionnaireV2Client.getAdditionalQuestionnaire(
        universeId,
        localeCode,
      );
      const additionalQuestionnaireId = response.questionnaire?.id;
      if (additionalQuestionnaireId) {
        // The V2 generated client only models the base Question shape and drops
        // type-specific fields needed to render the questionnaire. Fetch the
        // resolved ID through the V1 endpoint to preserve those fields.
        const questionnaireResponse = await experienceQuestionnaireClient.getQuestionnaireById(
          additionalQuestionnaireId,
          localeCode,
        );
        if (questionnaireResponse.questionnaire) {
          return deepValidateQuestionnaire(questionnaireResponse.questionnaire);
        }
      }
    } catch (error) {
      // The additional questionnaire is unavailable until the first IARC submission exists.
      if (getResponseFromError(error)?.status === 409) {
        return null;
      }
      throw error;
    }
    return null;
  };

  return useQuery({
    queryKey: [
      'experienceQuestionnaireV2',
      'getAdditionalQuestionnaire',
      questionnaireId,
      universeId,
    ],
    queryFn: typeof questionnaireId === 'undefined' ? skipToken : () => queryFn(questionnaireId),
    retry,
  });
};

/** The viewer's current Roblox questionnaire id; null before their first IARC submission. */
export const fetchAdditionalQuestionnaireId = async (universeId: number) => {
  try {
    const response = await experienceQuestionnaireV2Client.getAdditionalQuestionnaire(
      universeId,
      null,
    );
    return response.questionnaire?.id ?? null;
  } catch (error) {
    if (getResponseFromError(error)?.status === 409) {
      return null;
    }
    throw error;
  }
};

export const getAdditionalQuestionnaireAnswersQueryKeyPrefix = () =>
  ['experienceQuestionnaireV2', 'getAdditionalQuestionnaireAnswers'] as const;

export const getAdditionalQuestionnaireAnswersQueryKey = (
  questionnaireId: string | undefined,
  universeId: number,
) => [...getAdditionalQuestionnaireAnswersQueryKeyPrefix(), questionnaireId, universeId] as const;

export const useAdditionalQuestionnaireAnswers = (
  questionnaireId: string | undefined,
  universeId: number,
) => {
  const queryFn = async (qid: string) => {
    if (!qid) {
      return [];
    }
    try {
      const response =
        await experienceQuestionnaireV2Client.getActiveAdditionalResponse(universeId);
      return validateAnswers(response.response?.answers ?? []);
    } catch (error) {
      // A 404 means the experience has no Roblox questions response yet.
      if (getResponseFromError(error)?.status === 404) {
        return [];
      }
      throw error;
    }
  };

  return useQuery({
    queryKey: getAdditionalQuestionnaireAnswersQueryKey(questionnaireId, universeId),
    queryFn: typeof questionnaireId === 'undefined' ? skipToken : () => queryFn(questionnaireId),
    retry,
    gcTime: 0,
    refetchOnMount: 'always',
  });
};

export const useSubmitAnswersV2 = (
  universeId: number,
  options: TUseMutationOptions<
    SubmitResponseResponseV2,
    { questionnaireId: string; answers: ValidatedAnswer[] }
  > = {},
) => {
  return useMutation<
    SubmitResponseResponseV2,
    Error,
    { questionnaireId: string; answers: ValidatedAnswer[] }
  >({
    mutationKey: ['experienceQuestionnaireV2', 'submitAdditionalResponse', universeId],
    mutationFn: ({ questionnaireId, answers }) => {
      return experienceQuestionnaireV2Client.submitResponseByUniverseId(universeId, {
        questionnaireId,
        response: {
          answers,
        },
      });
    },
    ...options,
  });
};

export const usePreviewMultiQuestionnaireV2 = (
  universeId: number,
  options: TUseMutationOptions<PreviewSubmissionsResponse, PreviewMultiQuestionnaireRequest> = {},
) => {
  return useMutation({
    mutationKey: ['experienceQuestionnaireV2', 'previewMultiQuestionnaire', universeId],
    mutationFn: ({ questionnaireIds, localeCode, submissionState }) => {
      return experienceQuestionnaireV2Client.previewMultiQuestionnaire(
        {
          universeId,
          questionnaireIds,
          submissionState,
        },
        localeCode ?? null,
      );
    },
    ...options,
  });
};

export const getModeratorAssistanceQueryKey = (universeId: number) =>
  ['experienceQuestionnaireV2', 'getModeratorAssistance', universeId] as const;

export const useModeratorAssistance = (
  universeId: number,
  { enabled = true }: { enabled?: boolean } = {},
) => {
  return useQuery({
    enabled,
    queryKey: getModeratorAssistanceQueryKey(universeId),
    queryFn: async () => {
      try {
        const response = await experienceQuestionnaireV2Client.getModeratorAssistance(universeId);
        return response.review ?? null;
      } catch (error) {
        if (getResponseFromError(error)?.status === 404) {
          return null;
        }
        throw error;
      }
    },
    retry,
  });
};

export const usePublishQuestionnaires = (
  universeId: number,
  options: TUseMutationOptions<unknown, PublishQuestionnairesRequest> = {},
) => {
  return useMutation({
    mutationKey: ['experienceQuestionnaireV2', 'publishQuestionnaires', universeId],
    mutationFn: (request: PublishQuestionnairesRequest) => {
      return experienceQuestionnaireV2Client.publish(
        {
          universeId,
          questionnaireIds: [
            request.mainQuestionnaireId,
            ...(request.additionalQuestionnaireId ? [request.additionalQuestionnaireId] : []),
          ],
          submissionState: request.submissionState,
        },
        null,
      );
    },
    ...options,
  });
};

/** For components that render after their container's own request settled: don't refetch a failed one on mount. */
type RetryOnMountOptions = { retryOnMount?: boolean };
type DetailedGuidelinesOptions = { enabled?: boolean } & RetryOnMountOptions;

export const useDetailedGuidelines = (
  universeId: number,
  { enabled = true, ...mountOptions }: DetailedGuidelinesOptions = {},
) => {
  return useQuery({
    enabled,
    queryKey: ['experienceGuidelinesService', 'getDetailedGuidelines', universeId],
    queryFn: async (): Promise<GetDetailedGuidelinesResponse | null> => {
      try {
        return await experienceGuidelinesServiceApiClient.getDetailedGuidelines(universeId);
      } catch (e) {
        const status = getResponseFromError(e)?.status;
        if (status === 404) {
          return null;
        }
        throw e;
      }
    },
    retry,
    ...mountOptions,
  });
};

/** Saves the creator's preferred content maturity; `-1` uses the questionnaire result. */
export const useSaveCreatorOverrides = (universeId: number) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['experienceGuidelinesService', 'saveCreatorOverrides', universeId],
    mutationFn: (minimumAge: number) =>
      networkRequestManager.attemptNetworkRequestWithRetry(() =>
        experienceGuidelinesServiceApiClient.saveCreatorOverrides(
          universeId,
          V1Beta1CreatorOverridesFromJSON({ creatorOverratedAgeRecommendation: { minimumAge } }),
        ),
      ),
    onSuccess: async () => {
      // An override can change the rating that audience reach reports, which the service also
      // applies asynchronously, so poll reach until it changes.
      const previousReach =
        queryClient.getQueryData<TUniverseAudienceReach | null>(
          getUniverseAudienceReachQueryKey(universeId),
        ) ?? null;
      void pollAudienceReachUntilRated(queryClient, universeId, previousReach);
      // Refetch so the guidelines tables show the label the override produces.
      await queryClient.invalidateQueries({
        queryKey: ['experienceGuidelinesService', 'getDetailedGuidelines', universeId],
      });
    },
  });
};

export const getDetailedGuidelinesV2QueryKey = (universeId: number) =>
  ['experienceGuidelinesService', 'getDetailedGuidelinesV2', universeId] as const;

export const useDetailedGuidelinesV2 = (
  universeId: number,
  mountOptions: RetryOnMountOptions = {},
) => {
  return useQuery({
    queryKey: getDetailedGuidelinesV2QueryKey(universeId),
    queryFn: async (): Promise<GetDetailedGuidelinesResponseV2 | null> => {
      try {
        return await experienceGuidelinesServiceApiClient.getDetailedGuidelinesV2(universeId);
      } catch (e) {
        const status = getResponseFromError(e)?.status;
        if (status === 404) {
          return null;
        }
        throw e;
      }
    },
    retry,
    ...mountOptions,
  });
};

export const getQuestionnairePublishStatusListQueryKey = (universeId: number) =>
  ['experienceQuestionnaire', 'getQuestionnairePublishStatusList', universeId] as const;

export const getQuestionnairePublishStatusListQueryOptions = (universeId: number) => ({
  queryKey: getQuestionnairePublishStatusListQueryKey(universeId),
  queryFn: async () => {
    try {
      return await experienceQuestionnaireClient.getQuestionnairePublishStatusList(universeId);
    } catch (e) {
      const status = getResponseFromError(e)?.status;
      if (status === 404) {
        return null;
      }
      throw e;
    }
  },
  retry,
});

export const PUBLISH_STATUS_POLL_INTERVAL_MS = 10_000;
export const PUBLISH_STATUS_SLOW_POLL_INTERVAL_MS = 60_000;
/** Pending for less than this polls every `PUBLISH_STATUS_POLL_INTERVAL_MS`. */
export const PUBLISH_STATUS_FAST_POLL_WINDOW_MS = 2 * 60_000;
/** Pending for longer than this stops polling; a reload fetches again. */
export const PUBLISH_STATUS_POLL_WINDOW_MS = 30 * 60_000;

/** Whether the universe's latest questionnaire publish is still waiting to be assigned. */
export const isLatestPublishPending = (data?: GetQuestionnairePublishStatusListResponse | null) =>
  data?.statuses?.[0]?.externalState?.toLowerCase() === 'pending';

const parseUtcMs = (value?: Date | string | null) => {
  const ms = value ? new Date(value).getTime() : Number.NaN;
  return Number.isNaN(ms) ? undefined : ms;
};

/**
 * How often to poll the publish status list, from how long the latest publish has been pending,
 * so remounts don't restart the schedule. `false` when it isn't pending or has waited too long.
 */
export const getPublishStatusPollInterval = (
  data?: GetQuestionnairePublishStatusListResponse | null,
  now = Date.now(),
): number | false => {
  if (!isLatestPublishPending(data)) {
    return false;
  }
  const latest = data?.statuses?.[0];
  const pendingSinceMs = parseUtcMs(latest?.updatedUtc) ?? parseUtcMs(latest?.createdUtc);
  if (pendingSinceMs === undefined) {
    return PUBLISH_STATUS_SLOW_POLL_INTERVAL_MS;
  }
  const pendingForMs = now - pendingSinceMs;
  if (pendingForMs < PUBLISH_STATUS_FAST_POLL_WINDOW_MS) {
    return PUBLISH_STATUS_POLL_INTERVAL_MS;
  }
  if (pendingForMs <= PUBLISH_STATUS_POLL_WINDOW_MS) {
    return PUBLISH_STATUS_SLOW_POLL_INTERVAL_MS;
  }
  return false;
};

/** Polls while the latest publish is pending, so its outcome shows without a reload. */
export const useQuestionnairePublishStatusList = (
  universeId: number,
  mountOptions: RetryOnMountOptions = {},
) => {
  return useQuery({
    ...getQuestionnairePublishStatusListQueryOptions(universeId),
    refetchInterval: (query) => getPublishStatusPollInterval(query.state.data),
    ...mountOptions,
  });
};

export const getMetadataStatusQueryKey = (universeId: number) =>
  ['experienceQuestionnaire', 'getMetadataStatus', universeId] as const;

export const getMetadataStatusQueryOptions = (universeId: number) =>
  queryOptions({
    queryKey: getMetadataStatusQueryKey(universeId),
    queryFn: () => experienceQuestionnaireClient.getMetadataStatus(universeId),
    retry,
  });

export const useMetadataStatus = (
  universeId: number,
  { enabled = true, ...mountOptions }: { enabled?: boolean } & RetryOnMountOptions = {},
) => {
  return useQuery({ ...getMetadataStatusQueryOptions(universeId), enabled, ...mountOptions });
};

const formatActivityTitle = (type: string | undefined): string => {
  switch (type) {
    case 'IARC_ACTIVITY_TYPE_QUESTIONNAIRE_SUBMITTED':
      return 'Questionnaire submitted';
    case 'IARC_ACTIVITY_TYPE_LIVE_RATINGS_NOTICE':
      return 'Ratings assigned';
    case 'IARC_ACTIVITY_TYPE_RATINGS_CHECK_REVIEW_RECEIVED':
      return 'Ratings check review received';
    case 'IARC_ACTIVITY_TYPE_GRAC_REFUSE_CLASSIFICATION':
      return 'GRAC refused classification';
    case 'IARC_ACTIVITY_TYPE_RATING_CHANGE_NOTICE':
      return 'Rating change notice';
    case 'IARC_ACTIVITY_TYPE_RATING_AUTHORITY_CUSTOM_EMAIL':
      return 'Rating authority custom email';
    case 'IARC_ACTIVITY_TYPE_ROBLOX_MODERATION_REJECTION':
      return 'Ratings rejected';
    case undefined:
    default:
      return 'Activity';
  }
};

const isSystemActivity = (type: string | undefined): boolean => {
  return type !== 'IARC_ACTIVITY_TYPE_QUESTIONNAIRE_SUBMITTED';
};

const normalizeActivityType = (type: string | undefined): string => {
  return type === undefined || type === '' ? 'IARC_ACTIVITY_TYPE_INVALID' : type;
};

export const useActivityLog = (universeId: number) => {
  return useQuery({
    queryKey: ['iarcActivityService', 'listIarcActivities', universeId],
    queryFn: async (): Promise<ActivityEvent[]> => {
      try {
        const response = await iarcActivityServiceClient.listIarcActivities(universeId);
        return (response.iarcActivities ?? []).map((activity, index) => ({
          id: `${activity.universeId}-${index}`,
          type: normalizeActivityType(activity.type),
          title: formatActivityTitle(activity.type),
          details: activity.details ?? '',
          createTime: activity.createTime ?? '',
          user: isSystemActivity(activity.type) ? 'System' : 'You',
        }));
      } catch (e) {
        const status = getResponseFromError(e)?.status;
        if (status === 404) {
          return [];
        }
        throw e;
      }
    },
    retry,
  });
};

export const useActivityLogById = (universeId: number, activityId: string | undefined) => {
  return useQuery({
    queryKey: ['iarcActivityService', 'getIarcActivity', universeId, activityId],
    queryFn:
      typeof activityId === 'undefined'
        ? skipToken
        : async (): Promise<ActivityEvent | null> => {
            try {
              const response = await iarcActivityServiceClient.getIarcActivity(
                universeId,
                activityId,
              );

              const activity = response.iarcActivity;
              if (!activity) {
                return null;
              }

              return {
                id: activityId,
                type: normalizeActivityType(activity.type),
                title: formatActivityTitle(activity.type),
                details: activity.details ?? '',
                createTime: activity.createTime ?? '',
                user: isSystemActivity(activity.type) ? 'System' : 'You',
              };
            } catch (e) {
              const status = getResponseFromError(e)?.status;
              if (status === 404) {
                return null;
              }
              throw e;
            }
          },
    retry,
  });
};
