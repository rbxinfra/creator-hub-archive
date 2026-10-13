import type { V1DeveloperExchangeRequestPostRequest } from '@rbx/client-billing/v1';
import {
  LuobuDeveloperExchangeApi,
  DeveloperExchangeApi,
  DevexWithholdingApi,
  RobloxApiBillingModelsResponseGetLuobuDevexEligibilityResponseEligibilityEnum as LuobuDevexEligibilityEnum,
  RobloxApiBillingModelsResponseGetLuobuLatestRequestStatusResponseStatusEnum as LuobuDevexRequestStatusEnum,
} from '@rbx/client-billing/v1';
import { createClientConfiguration } from './utils/createClientConfiguration';

const configuration = createClientConfiguration('billing', 'bedev1');

const LuobuDevexAPI = new LuobuDeveloperExchangeApi(configuration);
const DevexAPI = new DeveloperExchangeApi(configuration);
const DevexWithholdingAPI = new DevexWithholdingApi(configuration);

export type { RobloxApiBillingModelsResponseGetDevexWithholdingResponse as DevexWithholdingResponse } from '@rbx/client-billing/v1';

export { LuobuDevexEligibilityEnum, LuobuDevexRequestStatusEnum };

export type DevexRequest = V1DeveloperExchangeRequestPostRequest;

export default {
  LuobuDevexAPI,
  DevexAPI,
  DevexWithholdingAPI,
};
