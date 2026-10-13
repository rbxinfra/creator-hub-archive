import { CreatorCommunicationServiceAPIApi } from '@rbx/client-creator-communication-service/v1';
import { createClientConfiguration } from './utils/createClientConfiguration';

const configuration = createClientConfiguration('creator-communication', 'bedev2');

const creatorCommunicationApi = new CreatorCommunicationServiceAPIApi(configuration);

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
} from '@rbx/client-creator-communication-service/v1';
export type {
  Comment as TicketComment,
  TranslateTicketAsCreatorResponse,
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
