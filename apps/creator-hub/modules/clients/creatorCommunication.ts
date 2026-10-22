import {
  CreatorCommunicationServiceAPIApi,
  TranslateTicketTitlesResponseFromJSON,
  type TranslateTicketTitlesResponse as GeneratedTitleTranslationResponse,
} from '@rbx/client-creator-communication-service/v1';
import { JSONApiResponse } from '@rbx/clients-core';
import { createClientConfiguration } from './utils/createClientConfiguration';

const configuration = createClientConfiguration('creator-communication', 'bedev2');

export type TranslateTicketTitlesResponse = GeneratedTitleTranslationResponse & {
  notTranslatableTicketIds?: string[];
  failedTicketIds?: string[];
};

// The generated response decoders drop these additive fields until the schema is refreshed.
class CreatorCommunicationClient extends CreatorCommunicationServiceAPIApi {
  override async v1beta1CreatorCommunicationApiCreatorTicketsTranslateTitlesPost(
    ...args: Parameters<
      CreatorCommunicationServiceAPIApi['v1beta1CreatorCommunicationApiCreatorTicketsTranslateTitlesPost']
    >
  ): Promise<TranslateTicketTitlesResponse> {
    const [request = {}, initOverrides] = args;
    const response = await this.v1beta1CreatorCommunicationApiCreatorTicketsTranslateTitlesPostRaw(
      request,
      initOverrides,
    );
    const json = await new JSONApiResponse<TranslateTicketTitlesResponse>(response.raw).value();
    return {
      ...TranslateTicketTitlesResponseFromJSON(json),
      notTranslatableTicketIds: json.notTranslatableTicketIds,
      failedTicketIds: json.failedTicketIds,
    };
  }
}

const creatorCommunicationApi = new CreatorCommunicationClient(configuration);

export {
  BulkManageCreatorTicketResultStatus,
  BulkManageCreatorTicketsAction,
  TicketStatus,
  TicketCategory,
  TicketResponse,
  UserResponse,
  CreatorTicketReadFilter,
  CreatorTicketSpamFilter,
  CreatorTicketUpdateTimeSortOrder,
  CreatorSpamOverrideAction,
  TranslationStatus,
} from '@rbx/client-creator-communication-service/v1';
export type {
  Comment as TicketComment,
  BulkManageCreatorTicketResult,
  BulkManageCreatorTicketsRequest,
  BulkManageCreatorTicketsResponse,
  CreatorTicket,
  CreatorTicketExportRow,
  CreatorTicketSummary,
  DeleteCreatorTicketResponse,
  ExportCreatorTicketsRequest,
  ExportCreatorTicketsResponse,
  GetTicketAsCreatorResponse,
  ListCreatorTicketSummariesByStatusAndUniverseResponse,
  SearchCreatorTicketsResponse,
  TranslateTicketAsCreatorResponse,
  ReportCreatorTicketRequest,
  ReportCreatorTicketResponse,
  RerouteCreatorTicketToRobloxCSRequest,
  RerouteCreatorTicketToRobloxCSResponse,
  UpdateCreatorSpamOverrideResponse,
  UpdateTicketAsCreatorResponse,
  UpdateTicketCategoryAsCreatorResponse,
  UpdateViewedByCreatorResponse,
} from '@rbx/client-creator-communication-service/v1';

export default creatorCommunicationApi;
