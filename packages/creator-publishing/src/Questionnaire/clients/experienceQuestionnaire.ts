import type {
  GetActiveAdditionalResponseResponse,
  GetAdditionalQuestionnaireResponse as GetAdditionalQuestionnaireResponseV2,
  GetLatestAdditionalSubmissionResponse,
  PreviewSubmissionsRequestBody,
  PreviewSubmissionsResponse,
  PublishRequestBody,
  QuestionnairesGetAdditionalQuestionnaireRequest,
  ResponsesGetActiveAdditionalResponseRequest,
  ResponsesGetAdditionalLatestSubmissionRequest,
  ResponsesPreviewMultiQuestionnaireRequest,
  ResponsesPublishRequest,
  ResponsesSubmitResponseRequest as ResponsesSubmitResponseRequestV2,
  SubmitResponseRequestBody,
  SubmitResponseResponse as SubmitResponseResponseV2,
} from '@rbx/client-experience-questionnaire-v2/v2';
import {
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
  TextBoxQuestion,
  ContentDescriptor,
  RestrictedCountry,
  HelpInfo,
  HelpInfoExample,
  ImageLink,
  VideoLink,
} from '@rbx/client-experience-questionnaire/v1';
export {
  TextBoxValidationType,
  EligibilityType,
  MetadataStatus,
} from '@rbx/client-experience-questionnaire/v1';

export type {
  Answer as AnswerV2,
  CheckBoxOption,
  CheckBoxQuestion as CheckBoxQuestionV2,
  GetActiveAdditionalResponseResponse,
  GetAdditionalQuestionnaireResponse,
  GetLatestAdditionalSubmissionResponse,
  PreviewSubmissionsRequestBody,
  PreviewSubmissionsResponse,
  PublishRequestBody,
  Question as QuestionV2,
  Questionnaire as QuestionnaireV2,
  RadioButtonOption,
  RadioButtonQuestion as RadioButtonQuestionV2,
  Response as ResponseV2,
  Section as SectionV2,
  SubmitResponseRequestBody,
  SubmitResponseResponse as SubmitResponseResponseV2,
  TextBoxQuestion as TextBoxQuestionV2,
  HelpInfo as HelpInfoV2,
  HelpInfoExample as HelpInfoExampleV2,
  ImageLink as ImageLinkV2,
  VideoLink as VideoLinkV2,
} from '@rbx/client-experience-questionnaire-v2/v2';
export { TextBoxValidationType as TextBoxValidationTypeV2 } from '@rbx/client-experience-questionnaire-v2/v2';

// Built lazily on first use (not at import) so the host's `configureCreatorPublishingClients` runs
// before `createClientConfiguration` reads the injected logger.
type QuestionnaireApis = {
  questionnaireApi: QuestionnairesApi;
  responseApi: ResponsesApi;
  eligibilityApi: EligibilityApi;
  metadataApi: MetadataApi;
  questionnairesApiV2: QuestionnairesApiV2;
  responsesApiV2: ResponsesApiV2;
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
    };
  }
  return apis;
};

export interface ExperienceQuestionnaireClient {
  getUniverseEligibility(universeId: number): Promise<GetUniverseEligibilityResponse>;
  getQuestionnaireStatus(): Promise<GetQuestionnaireStatusForUserResponse>;
  getLatestQuestionnaireIdForUniverse(
    universeId: number,
  ): Promise<GetLatestQuestionnaireIdResponse>;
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
  getLatestQuestionnaireIdForUniverse(
    universeId: number,
  ): Promise<GetLatestQuestionnaireIdResponse> {
    const questionnairesGetLatestQuestionnaireIdForUniverseRequest: QuestionnairesGetLatestQuestionnaireIdForUniverseRequest =
      {
        universeId,
      };
    return getApis().questionnaireApi.questionnairesGetLatestQuestionnaireIdForUniverse(
      questionnairesGetLatestQuestionnaireIdForUniverseRequest,
    );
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
      localeCode,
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
      localeCode,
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
  getAdditionalQuestionnaire(
    universeId: number,
    localeCode: string | null,
  ): Promise<GetAdditionalQuestionnaireResponseV2>;
  getActiveAdditionalResponse(universeId: number): Promise<GetActiveAdditionalResponseResponse>;
  getAdditionalLatestSubmission(universeId: number): Promise<GetLatestAdditionalSubmissionResponse>;
  previewMultiQuestionnaire(
    previewSubmissionsRequestBody: PreviewSubmissionsRequestBody,
    localeCode: string | null,
  ): Promise<PreviewSubmissionsResponse>;
  publish(publishRequestBody: PublishRequestBody, localeCode: string | null): Promise<object>;
  submitResponseByUniverseId(
    universeId: number,
    submitResponseRequestBody: SubmitResponseRequestBody | undefined,
  ): Promise<SubmitResponseResponseV2>;
}

export const experienceQuestionnaireV2Client: ExperienceQuestionnaireV2Client = {
  getAdditionalQuestionnaire(
    universeId: number,
    localeCode: string | null,
  ): Promise<GetAdditionalQuestionnaireResponseV2> {
    const request: QuestionnairesGetAdditionalQuestionnaireRequest = {
      universeId,
      localeCode,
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
    previewSubmissionsRequestBody: PreviewSubmissionsRequestBody,
    localeCode: string | null,
  ): Promise<PreviewSubmissionsResponse> {
    const request: ResponsesPreviewMultiQuestionnaireRequest = {
      previewSubmissionsRequestBody,
      localeCode,
    };
    return getApis().responsesApiV2.responsesPreviewMultiQuestionnaire(request);
  },
  publish(publishRequestBody: PublishRequestBody, localeCode: string | null): Promise<object> {
    const request: ResponsesPublishRequest = {
      publishRequestBody,
      localeCode,
    };
    return getApis().responsesApiV2.responsesPublish(request);
  },
  submitResponseByUniverseId(
    universeId: number,
    submitResponseRequestBody: SubmitResponseRequestBody | undefined,
  ): Promise<SubmitResponseResponseV2> {
    const request: ResponsesSubmitResponseRequestV2 = {
      universeId,
      submitResponseRequestBody,
    };
    return getApis().responsesApiV2.responsesSubmitResponse(request);
  },
};

export default experienceQuestionnaireClient;
