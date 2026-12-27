import type {
  GetActiveAdditionalResponseResponse,
  GetAdditionalQuestionnaireResponse as GetAdditionalQuestionnaireResponseV2,
  GetLatestAdditionalSubmissionResponse,
  PreviewSubmissionsResponse,
  QuestionnairesGetAdditionalQuestionnaireRequest,
  ResponsesGetActiveAdditionalResponseRequest,
  ResponsesGetAdditionalLatestSubmissionRequest,
  ResponsesPreviewMultiQuestionnaireRequest,
  ResponsesPublishRequest,
  SubmitResponseRequestBody,
  SubmitResponseResponse as SubmitResponseResponseV2,
  ModeratorAssistanceResponse,
  ModeratorAssistanceGetModeratorAssistanceRequest,
} from '@rbx/client-experience-questionnaire-v2/v2';
import {
  ModeratorAssistanceApi,
  QuestionnairesApi as QuestionnairesApiV2,
  ResponsesApi as ResponsesApiV2,
} from '@rbx/client-experience-questionnaire-v2/v2';
import type {
  GetActiveResponseResponse,
  GetUniverseEligibilityResponse,
  GetLatestQuestionnaireIdResponse,
  GetQuestionnaireStatusForUserResponse,
  GetLatestSubmissionResponse,
  GetQuestionnaireByIdResponse,
  GetMetadataStatusResponse,
  MetadataGetUniverseMetadataStatusRequest,
  QuestionnairesGetQuestionnaireByIdRequest,
  QuestionnairesGetLatestQuestionnaireIdForUniverseRequest,
  Response,
  ResponsesGetActiveResponseRequest,
  ResponsesGetLatestSubmissionRequest,
  ResponsesSaveActiveResponseRequest,
  ResponsesSubmitResponseRequest,
  SubmitResponseResponse,
  EligibilityGetUniverseEligibilityRequest,
  ResponsesValidateResponseRequest,
  ValidateResponseResponse,
  ResponsesPreviewDescriptorsRequest,
  PreviewSubmissionResponse,
  GetQuestionnairePublishStatusListResponse,
  ResponsesGetQuestionnairePublishStatusListRequest,
} from '@rbx/client-experience-questionnaire/v1';
import {
  EligibilityApi,
  MetadataApi,
  QuestionnairesApi,
  ResponsesApi,
} from '@rbx/client-experience-questionnaire/v1';
import { createClientConfiguration } from '../../clients/createClientConfiguration';

type ResponsesPreviewMultiQuestionnaireOperationRequest = Parameters<
  ResponsesApiV2['responsesPreviewMultiQuestionnaire']
>[0];
type ResponsesPublishOperationRequest = Parameters<ResponsesApiV2['responsesPublish']>[0];
type ResponsesSubmitResponseOperationRequest = Parameters<
  ResponsesApiV2['responsesSubmitResponse']
>[0];

export type {
  Answer,
  CheckBoxQuestion,
  Questionnaire,
  RadioButtonQuestion,
  Section,
  GetLatestSubmissionResponse,
  GetQuestionnaireStatusForUserResponse,
  GetUniverseEligibilityResponse,
  Response,
  GetActiveResponseResponse,
  GetLatestQuestionnaireIdResponse,
  GetQuestionnaireByIdResponse,
  GetMetadataStatusResponse,
  GetQuestionnairePublishStatusListResponse,
  SubmitResponseResponse,
  Question,
  RadioButtonOption,
  TextBoxQuestion,
  ContentDescriptor,
  RestrictedCountry,
  HelpInfo,
  HelpInfoExample,
  ImageLink,
  VideoLink,
} from '@rbx/client-experience-questionnaire/v1';
export { TextBoxValidationType, MetadataStatus } from '@rbx/client-experience-questionnaire/v1';

export type {
  Answer as AnswerV2,
  GetActiveAdditionalResponseResponse,
  GetAdditionalQuestionnaireResponse,
  GetLatestAdditionalSubmissionResponse,
  ModeratorAssistanceResponse,
  PreviewSubmissionsResponse,
  Question as QuestionV2,
  Questionnaire as QuestionnaireV2,
  Response as ResponseV2,
  Section as SectionV2,
  SubmitResponseRequestBody,
  SubmitResponseResponse as SubmitResponseResponseV2,
  HelpInfo as HelpInfoV2,
  HelpInfoExample as HelpInfoExampleV2,
  ImageLink as ImageLinkV2,
  VideoLink as VideoLinkV2,
} from '@rbx/client-experience-questionnaire-v2/v2';

// Built lazily on first use (not at import) so the host's `configureCreatorPublishingClients` runs
// before `createClientConfiguration` reads the injected logger.
type QuestionnaireApis = {
  questionnaireApi: QuestionnairesApi;
  responseApi: ResponsesApi;
  eligibilityApi: EligibilityApi;
  metadataApi: MetadataApi;
  questionnairesApiV2: QuestionnairesApiV2;
  responsesApiV2: ResponsesApiV2;
  moderatorAssistanceApi: ModeratorAssistanceApi;
};

let apis: QuestionnaireApis | undefined;

const getApis = (): QuestionnaireApis => {
  if (!apis) {
    const configuration = createClientConfiguration('experience-questionnaire', 'bedev2');
    apis = {
      questionnaireApi: new QuestionnairesApi(configuration),
      responseApi: new ResponsesApi(configuration),
      eligibilityApi: new EligibilityApi(configuration),
      metadataApi: new MetadataApi(configuration),
      questionnairesApiV2: new QuestionnairesApiV2(configuration),
      responsesApiV2: new ResponsesApiV2(configuration),
      moderatorAssistanceApi: new ModeratorAssistanceApi(configuration),
    };
  }
  return apis;
};

// TODO (UCS-3327): Delete this type, the parser below and the `...Raw` call once
// `@rbx/client-experience-questionnaire` is regenerated with `isLegacyQuestionnaire`. Until then the
// typed method drops the field, because the generated model doesn't know it.
export type LatestQuestionnaireIdWithLegacyFlag = GetLatestQuestionnaireIdResponse & {
  isLegacyQuestionnaire?: boolean;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object';

const parseLatestQuestionnaireIdResponse = (
  value: unknown,
): LatestQuestionnaireIdWithLegacyFlag => {
  if (!isRecord(value)) {
    return {};
  }
  return {
    questionnaireId: typeof value.questionnaireId === 'string' ? value.questionnaireId : undefined,
    isOverEighteenQuestionnaire:
      typeof value.isOverEighteenQuestionnaire === 'boolean'
        ? value.isOverEighteenQuestionnaire
        : undefined,
    isLegacyQuestionnaire:
      typeof value.isLegacyQuestionnaire === 'boolean' ? value.isLegacyQuestionnaire : undefined,
  };
};

export interface ExperienceQuestionnaireClient {
  getUniverseEligibility(universeId: number): Promise<GetUniverseEligibilityResponse>;
  getQuestionnaireStatus(): Promise<GetQuestionnaireStatusForUserResponse>;
  getLatestQuestionnaireIdForUniverse(
    universeId: number,
  ): Promise<LatestQuestionnaireIdWithLegacyFlag>;
  getSubmissionLatest(universeId: number): Promise<GetLatestSubmissionResponse>;
  getQuestionnaireById(
    questionnaireId: string,
    localeCode: string | null,
  ): Promise<GetQuestionnaireByIdResponse>;
  getAnswersByUniverseId(universeId: number): Promise<GetActiveResponseResponse>;
  saveResponseByUniverseId(
    universeId: number,
    questionnaireId: string,
    response: Response,
  ): Promise<void>;
  saveProposedResponseByUniverseId(universeId: number): Promise<void>;
  validateResponse(questionnaireId: string, response: Response): Promise<ValidateResponseResponse>;
  getSubmissionPreview(
    universeId: number,
    questionnaireId: string,
    response: Response,
    localeCode: string | null,
  ): Promise<PreviewSubmissionResponse>;
  submitResponseByUniverseId(
    universeId: number,
    questionnaireId: string,
    response: Response,
  ): Promise<SubmitResponseResponse>;
  getMetadataStatus(universeId: number): Promise<GetMetadataStatusResponse>;
  getQuestionnairePublishStatusList(
    universeId: number,
  ): Promise<GetQuestionnairePublishStatusListResponse>;
}

const experienceQuestionnaireClient: ExperienceQuestionnaireClient = {
  getUniverseEligibility(universeId: number): Promise<GetUniverseEligibilityResponse> {
    const eligibilityByUniverseIdRequest: EligibilityGetUniverseEligibilityRequest = { universeId };
    return getApis().eligibilityApi.eligibilityGetUniverseEligibility(
      eligibilityByUniverseIdRequest,
    );
  },
  getQuestionnaireStatus(): Promise<GetQuestionnaireStatusForUserResponse> {
    return getApis().questionnaireApi.questionnairesGetQuestionnaireStatusForUser();
  },
  async getLatestQuestionnaireIdForUniverse(
    universeId: number,
  ): Promise<LatestQuestionnaireIdWithLegacyFlag> {
    const questionnairesGetLatestQuestionnaireIdForUniverseRequest: QuestionnairesGetLatestQuestionnaireIdForUniverseRequest =
      {
        universeId,
      };
    const apiResponse =
      await getApis().questionnaireApi.questionnairesGetLatestQuestionnaireIdForUniverseRaw(
        questionnairesGetLatestQuestionnaireIdForUniverseRequest,
      );
    return parseLatestQuestionnaireIdResponse(await apiResponse.raw.json());
  },
  getSubmissionLatest(universeId: number): Promise<GetLatestSubmissionResponse> {
    const getLatestSubmissionRequest: ResponsesGetLatestSubmissionRequest = {
      universeId,
    };
    return getApis().responseApi.responsesGetLatestSubmission(getLatestSubmissionRequest);
  },
  getQuestionnaireById(
    questionnaireId: string,
    localeCode: string | null,
  ): Promise<GetQuestionnaireByIdResponse> {
    const questionnaireByIdRequest: QuestionnairesGetQuestionnaireByIdRequest = {
      questionnaireId,
      localeCode: localeCode ?? undefined,
    };
    return getApis().questionnaireApi.questionnairesGetQuestionnaireById(questionnaireByIdRequest);
  },
  getAnswersByUniverseId(universeId: number): Promise<GetActiveResponseResponse> {
    const answersByUniverseIdRequest: ResponsesGetActiveResponseRequest = {
      universeId,
    };
    return getApis().responseApi.responsesGetActiveResponse(answersByUniverseIdRequest);
  },
  async saveResponseByUniverseId(
    universeId: number,
    questionnaireId: string,
    response: Response,
  ): Promise<void> {
    const saveResponseRequest: ResponsesSaveActiveResponseRequest = {
      saveActiveResponseRequestBody: {
        questionnaireId,
        response,
      },
      universeId,
    };
    await getApis().responseApi.responsesSaveActiveResponse(saveResponseRequest);
  },
  async saveProposedResponseByUniverseId(universeId: number): Promise<void> {
    const saveProposedResponseRequest: ResponsesSaveActiveResponseRequest = {
      saveActiveResponseRequestBody: {
        submissionState: 'Proposed',
      },
      universeId,
    };
    await getApis().responseApi.responsesSaveActiveResponse(saveProposedResponseRequest);
  },
  async validateResponse(
    questionnaireId: string,
    response: Response,
  ): Promise<ValidateResponseResponse> {
    const validateResponseRequest: ResponsesValidateResponseRequest = {
      validateResponseRequestBody: {
        questionnaireId,
        response,
      },
    };

    return getApis().responseApi.responsesValidateResponse(validateResponseRequest);
  },
  async getSubmissionPreview(
    universeId: number,
    questionnaireId: string,
    response: Response,
    localeCode: string | null,
  ): Promise<PreviewSubmissionResponse> {
    const previewRequest: ResponsesPreviewDescriptorsRequest = {
      previewSubmissionRequestBody: {
        universeId,
        questionnaireId,
        response,
      },
      localeCode: localeCode ?? undefined,
    };

    return getApis().responseApi.responsesPreviewDescriptors(previewRequest);
  },
  submitResponseByUniverseId(
    universeId: number,
    questionnaireId: string,
    response: Response,
  ): Promise<SubmitResponseResponse> {
    const submitResponseRequest: ResponsesSubmitResponseRequest = {
      submitResponseRequestBody: {
        questionnaireId,
        response,
      },
      universeId,
    };
    return getApis().responseApi.responsesSubmitResponse(submitResponseRequest);
  },
  getMetadataStatus(universeId: number): Promise<GetMetadataStatusResponse> {
    const request: MetadataGetUniverseMetadataStatusRequest = { universeId };
    return getApis().metadataApi.metadataGetUniverseMetadataStatus(request);
  },
  getQuestionnairePublishStatusList(
    universeId: number,
  ): Promise<GetQuestionnairePublishStatusListResponse> {
    const request: ResponsesGetQuestionnairePublishStatusListRequest = {
      universeId,
    };
    return getApis().responseApi.responsesGetQuestionnairePublishStatusList(request);
  },
};

export interface ExperienceQuestionnaireV2Client {
  getModeratorAssistance(universeId: number): Promise<ModeratorAssistanceResponse>;
  getAdditionalQuestionnaire(
    universeId: number,
    localeCode: string | null,
  ): Promise<GetAdditionalQuestionnaireResponseV2>;
  getActiveAdditionalResponse(universeId: number): Promise<GetActiveAdditionalResponseResponse>;
  getAdditionalLatestSubmission(universeId: number): Promise<GetLatestAdditionalSubmissionResponse>;
  previewMultiQuestionnaire(
    previewSubmissionsRequestBody: ResponsesPreviewMultiQuestionnaireRequest,
    localeCode: string | null,
  ): Promise<PreviewSubmissionsResponse>;
  publish(publishRequestBody: ResponsesPublishRequest, localeCode: string | null): Promise<object>;
  submitResponseByUniverseId(
    universeId: number,
    submitResponseRequestBody: SubmitResponseRequestBody | undefined,
  ): Promise<SubmitResponseResponseV2>;
}

export const experienceQuestionnaireV2Client: ExperienceQuestionnaireV2Client = {
  getModeratorAssistance(universeId: number): Promise<ModeratorAssistanceResponse> {
    const request: ModeratorAssistanceGetModeratorAssistanceRequest = { universeId };
    return getApis().moderatorAssistanceApi.moderatorAssistanceGetModeratorAssistance(request);
  },
  getAdditionalQuestionnaire(
    universeId: number,
    localeCode: string | null,
  ): Promise<GetAdditionalQuestionnaireResponseV2> {
    const request: QuestionnairesGetAdditionalQuestionnaireRequest = {
      universeId,
      localeCode: localeCode ?? undefined,
    };
    return getApis().questionnairesApiV2.questionnairesGetAdditionalQuestionnaire(request);
  },
  getActiveAdditionalResponse(universeId: number): Promise<GetActiveAdditionalResponseResponse> {
    const request: ResponsesGetActiveAdditionalResponseRequest = {
      universeId,
    };
    return getApis().responsesApiV2.responsesGetActiveAdditionalResponse(request);
  },
  getAdditionalLatestSubmission(
    universeId: number,
  ): Promise<GetLatestAdditionalSubmissionResponse> {
    const request: ResponsesGetAdditionalLatestSubmissionRequest = {
      universeId,
    };
    return getApis().responsesApiV2.responsesGetAdditionalLatestSubmission(request);
  },
  previewMultiQuestionnaire(
    previewSubmissionsRequestBody: ResponsesPreviewMultiQuestionnaireRequest,
    localeCode: string | null,
  ): Promise<PreviewSubmissionsResponse> {
    const request: ResponsesPreviewMultiQuestionnaireOperationRequest = {
      responsesPreviewMultiQuestionnaireRequest: previewSubmissionsRequestBody,
      localeCode: localeCode ?? undefined,
    };
    return getApis().responsesApiV2.responsesPreviewMultiQuestionnaire(request);
  },
  publish(publishRequestBody: ResponsesPublishRequest, localeCode: string | null): Promise<object> {
    const request: ResponsesPublishOperationRequest = {
      responsesPublishRequest: publishRequestBody,
      localeCode: localeCode ?? undefined,
    };
    return getApis().responsesApiV2.responsesPublish(request);
  },
  submitResponseByUniverseId(
    universeId: number,
    submitResponseRequestBody: SubmitResponseRequestBody | undefined,
  ): Promise<SubmitResponseResponseV2> {
    const request: ResponsesSubmitResponseOperationRequest = {
      universeId,
      responsesSubmitResponseRequest: submitResponseRequestBody,
    };
    return getApis().responsesApiV2.responsesSubmitResponse(request);
  },
};

export default experienceQuestionnaireClient;
