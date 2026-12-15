import type {
  CreatorMetricsResponse,
  ListListingsResponse,
  ListingResponse,
  LicenseResponse,
  ListLicensesResponse,
  PublicListingResponse,
  ModerationResponse,
  AgreementResponse,
  LLMModerationModerateMessageRequest,
  ListAgreementsResponse,
  ListHydratedAgreementsResponse,
  ListEligibleContentsByLicenseResponse,
  ContentType,
  CreatorType,
  DisputeReason,
  LicensesCreateLicenseRequest,
  LicensesUpdateLicenseRequest,
  LicensingDocumentResponse,
  ChangeRequestResponse,
  ListingsCreateListingRequest,
  ListingsUpdateListingRequest,
  ListAgreementActivitiesByAccountResponse,
  AgreementCandidateResponse,
  AgreementStatus,
  GetAgreementCountByStatusResponse,
  ListRevenueTargetEarningsResponse,
  ListRevenueTargetsResponse,
  AgreementsSetContentBadgesRequest,
  AgreementsCreateInternalLicenseAgreementRequest,
  CreateInternalLicenseAgreementResponse,
  ListContentBadgesResponse,
  SetContentBadgesResponse,
  RequestedScanCandidatesCreateRequestedScanCandidateRequest,
  RequestedScanCandidateResponse,
  ValidateRequestedScanResponse,
  ListRequestedScanCandidatesByAccountResponse,
  RequestedScanCandidatesValidateRequestedScanRequest,
  AgreementsCancelAgreementRequest,
  ValidateIpFamilyResponse,
  ListPublicListingsResponse,
  ListPublicLicensesResponse,
  CancellationReason,
  BatchGetAgreementStatusByIdsResponse,
  BatchGetAgreementsByRevenueTargetsResponse,
  PlacefileImagesResponse,
  ExperienceOverviewResponse,
  RevenueTargetReference,
  RevenueTargetReferenceRequest,
  AgreementContentReference,
  AgreementCandidatePromotionType,
  GetLicenseRecommendationsRequest,
  GetLicenseRecommendationsResponse as GeneratedGetLicenseRecommendationsResponse,
  LicenseRecommendationResponse as GeneratedLicenseRecommendationResponse,
  ListIndexedAgreementCandidatesResponse,
  DauBucket,
  LifetimeVisitBucket,
  UniverseContentMaturity,
  AgreementCandidateIndexOfferStatusFilter,
  AgreementCandidateIndexSortBy,
  AgreementCandidateIndexSortDirection,
  CreatorEarningsBucket,
  AvatarCategory,
  BatchPromoteAgreementCandidatesResponse,
  ListingShowcaseContentResponse,
  ListShowcaseEligibleContentResponse,
  ListingsReplaceListingShowcaseContentRequest,
  AgreementWorkflowImagesResponse,
  GetMarketplaceEarningsBucketResponse,
  AgreementsSubmitForApprovalRequest,
  ApprovalAction,
  ApprovalsListApprovalsByAccountRequest,
  ApprovalContentType,
  ApprovalResponse,
  ContentApprovalResponse,
  BatchCreateAvatarOffersRequest,
  BatchCreateAvatarOffersResponse,
} from '@rbx/client-content-licensing-api/v1';
import {
  AgreementCandidatesApi,
  AgreementsApi,
  ApprovalsApi,
  AvatarOffersApi,
  CreatorApi,
  EarningsApi,
  LicensesApi,
  LicensingDocumentsApi,
  ListingsApi,
  LLMModerationApi,
  RequestedScanCandidatesApi,
  AgreementCandidateType,
  RecommendationsApi,
} from '@rbx/client-content-licensing-api/v1';
import type { Middleware } from '@rbx/clients-core';
import { StatusCodes } from '@rbx/core';
import { createClientConfiguration } from './utils/createClientConfiguration';

const DEFAULT_PAGE_SIZE = 10;
const NO_CONTENT_STATUS: number = StatusCodes.NO_CONTENT;

export type { GetLicenseRecommendationsRequest };

export type GetLicenseRecommendationsResponse = Omit<
  GeneratedGetLicenseRecommendationsResponse,
  'recommendations'
> & {
  recommendations: LicenseRecommendationResponse[];
};

/** Backend may include source universe context before the OpenAPI schema catches up. */
export type LicenseRecommendationResponse = GeneratedLicenseRecommendationResponse & {
  sourceUniverseId?: number | null;
};

export type ListingShowcaseContentWithETag = ListingShowcaseContentResponse & {
  eTag?: string;
};

/** Temporary compatibility type until the generated client includes PR 1134's universe field. */
export type RevenueTargetReferenceRequestWithUniverse = RevenueTargetReferenceRequest & {
  universeId?: number | null;
};

/**
 * Client v1.22.0 serializes only revenueTargetType and revenueTargetId, dropping the universe a
 * game pass or developer product belongs to. Middleware runs after the client has serialized the
 * body, so rewriting it here sends the field without it being encoded twice.
 */
function createRevenueTargetBodyMiddleware(
  revenueTargets: RevenueTargetReferenceRequestWithUniverse[],
): NonNullable<Middleware['pre']> {
  return async ({ url, init }) => ({
    url,
    init: { ...init, body: JSON.stringify({ revenueTargets }) },
  });
}

/**
 * Client for the Content Licensing API service
 * Provides the backend endpoints for the IP Licensing Platform
 */
export class ContentLicensingApiClient {
  private moderationApi: LLMModerationApi;

  private agreementsApi: AgreementsApi;

  private agreementCandidatesApi: AgreementCandidatesApi;

  private creatorApi: CreatorApi;

  private listingsApi: ListingsApi;

  private licensesApi: LicensesApi;

  private licensingDocumentsApi: LicensingDocumentsApi;

  private requestedScansCandidatesApi: RequestedScanCandidatesApi;

  private earningsApi: EarningsApi;

  private recommendationsApi: RecommendationsApi;

  private approvalsApi: ApprovalsApi;

  private avatarOffersApi: AvatarOffersApi;

  constructor() {
    const defaultConfiguration = createClientConfiguration('content-licensing-api', 'bedev2');
    this.moderationApi = new LLMModerationApi(defaultConfiguration);
    this.agreementsApi = new AgreementsApi(defaultConfiguration);
    this.agreementCandidatesApi = new AgreementCandidatesApi(defaultConfiguration);
    this.creatorApi = new CreatorApi(defaultConfiguration);
    this.listingsApi = new ListingsApi(defaultConfiguration);
    this.licensesApi = new LicensesApi(defaultConfiguration);
    this.licensingDocumentsApi = new LicensingDocumentsApi(defaultConfiguration);
    this.licensesApi = new LicensesApi(defaultConfiguration);
    this.requestedScansCandidatesApi = new RequestedScanCandidatesApi(defaultConfiguration);
    this.earningsApi = new EarningsApi(defaultConfiguration);
    this.recommendationsApi = new RecommendationsApi(defaultConfiguration);
    this.approvalsApi = new ApprovalsApi(defaultConfiguration);
    this.avatarOffersApi = new AvatarOffersApi(defaultConfiguration);
  }

  /**
   * Moderates a message between IPH and Creator using LLM analysis
   */
  async moderateMessage(message: string): Promise<ModerationResponse> {
    if (!message || message.trim().length === 0) {
      throw new Error('Message is required for moderation');
    }

    const request: LLMModerationModerateMessageRequest = {
      message: message.trim(),
    };

    return this.moderationApi.lLMModerationModerateMessage({
      lLMModerationModerateMessageRequest: request,
    });
  }

  /**
   * Fetches the Creator lifetime metrics for an agreement
   */
  async getCreatorLifetimeMetricsForAgreement(
    accountId: string,
    agreementId: string,
  ): Promise<CreatorMetricsResponse> {
    return this.agreementsApi.agreementsGetCreatorLifetimeMetricsForAgreement({
      accountId,
      agreementId,
    });
  }

  /**
   * Fetches a creator's trailing 90-day Avatar Marketplace earnings bucket.
   */
  async getMarketplaceEarningsBucket(
    creatorType: CreatorType,
    creatorId: string,
  ): Promise<GetMarketplaceEarningsBucketResponse> {
    if (creatorId.trim().length === 0) {
      throw new Error('Creator ID is required');
    }
    return this.creatorApi.creatorGetMarketplaceEarningsBucket({
      creatorType,
      creatorId: creatorId.trim(),
    });
  }

  /**
   * Fetches a single agreement by ID with hydrated data for Rights holders (IPHs) exclusively.
   */
  async getIphAgreement(accountId: string, agreementId: string) {
    if (!agreementId || agreementId.trim().length === 0) {
      throw new Error('Agreement ID is required');
    }

    return this.agreementsApi.agreementsGetAgreement({
      accountId,
      agreementId: agreementId.trim(),
    });
  }

  /**
   * Fetches a single agreement by ID with hydrated data for Creators exclusively.
   */
  async getCreatorAgreement(accountId: string, agreementId: string) {
    if (!agreementId || agreementId.trim().length === 0) {
      throw new Error('Agreement ID is required');
    }

    return this.agreementsApi.agreementsGetCreatorAgreement({
      accountId,
      agreementId: agreementId.trim(),
    });
  }

  /**
   * Gets pitch image asset IDs for an agreement from the Rights holder (IPH) view.
   */
  async getIphPitchImages(
    accountId: string,
    agreementId: string,
  ): Promise<AgreementWorkflowImagesResponse> {
    return this.agreementsApi.agreementsGetPitchImagesByAgreement({
      accountId,
      agreementId: agreementId.trim(),
    });
  }

  /**
   * Gets pitch image asset IDs for a creator agreement.
   */
  async getCreatorPitchImages(
    accountId: string,
    agreementId: string,
  ): Promise<AgreementWorkflowImagesResponse> {
    if (!agreementId || agreementId.trim().length === 0) {
      throw new Error('Agreement ID is required');
    }

    return this.agreementsApi.agreementsGetCreatorPitchImagesByAgreement({
      accountId,
      agreementId: agreementId.trim(),
    });
  }

  /**
   * Replaces pitch image asset IDs for a creator agreement.
   * The request is a full replacement set (omit an asset to remove it).
   */
  async updateCreatorPitchImages(
    accountId: string,
    agreementId: string,
    pitchImageAssetIds: number[],
  ): Promise<AgreementWorkflowImagesResponse> {
    if (!agreementId || agreementId.trim().length === 0) {
      throw new Error('Agreement ID is required');
    }

    return this.agreementsApi.agreementsUpdateCreatorPitchImagesByAgreement({
      accountId,
      agreementId: agreementId.trim(),
      agreementsUpdateCreatorPitchImagesByAgreementRequest: {
        pitchImageAssetIds,
      },
    });
  }

  /**
   * Fetches paginated activities for a single agreement.
   */
  async listAgreementActivities(
    accountId: string,
    agreementId: string,
    pageSize?: number,
    pageToken?: string,
  ): Promise<ListAgreementActivitiesByAccountResponse> {
    if (!agreementId || agreementId.trim().length === 0) {
      throw new Error('Agreement ID is required');
    }

    return this.agreementsApi.agreementsListAgreementActivitiesByAccount({
      accountId,
      agreementId: agreementId.trim(),
      pageSize: pageSize ?? DEFAULT_PAGE_SIZE,
      pageToken,
    });
  }

  /**
   * Fetches paginated revenue targets for a single agreement.
   */
  async listRevenueTargetsByAgreement(
    accountId: string,
    agreementId: string,
    pageSize?: number,
    pageToken?: string,
  ): Promise<ListRevenueTargetsResponse> {
    if (!agreementId || agreementId.trim().length === 0) {
      throw new Error('Agreement ID is required');
    }

    return this.agreementsApi.agreementsListRevenueTargetsByAgreement({
      accountId,
      agreementId: agreementId.trim(),
      pageSize: pageSize ?? DEFAULT_PAGE_SIZE,
      pageToken,
    });
  }

  /**
   * Fetches paginated content badges set through a single agreement. Content without a stored
   * badge is omitted.
   */
  async listContentBadgesByAgreement(
    accountId: string,
    agreementId: string,
    pageSize?: number,
    pageToken?: string,
  ): Promise<ListContentBadgesResponse> {
    if (!agreementId || agreementId.trim().length === 0) {
      throw new Error('Agreement ID is required');
    }

    return this.agreementsApi.agreementsListContentBadgesByAgreement({
      accountId,
      agreementId: agreementId.trim(),
      pageSize: pageSize ?? DEFAULT_PAGE_SIZE,
      pageToken,
    });
  }

  /**
   * As an IP Holder this sets the badges on up to 100 universes or collectibles covered by an
   * active agreement, in one request.
   */
  async setContentBadges(
    accountId: string,
    agreementId: string,
    request: AgreementsSetContentBadgesRequest,
  ): Promise<SetContentBadgesResponse> {
    if (!agreementId || agreementId.trim().length === 0) {
      throw new Error('Agreement ID is required');
    }

    return this.agreementsApi.agreementsSetContentBadges({
      accountId,
      agreementId: agreementId.trim(),
      agreementsSetContentBadgesRequest: request,
    });
  }

  /**
   * As an IP Holder this adds an agreement made with a creator outside Roblox for one universe or
   * collectible. The creator gets an offer they can dispute, and the badge shows once it's active.
   */
  async createInternalLicenseAgreement(
    accountId: string,
    request: AgreementsCreateInternalLicenseAgreementRequest,
  ): Promise<CreateInternalLicenseAgreementResponse> {
    return this.agreementsApi.agreementsCreateInternalLicenseAgreement({
      accountId,
      agreementsCreateInternalLicenseAgreementRequest: request,
    });
  }

  /**
   * Fetches public IP listings for displaying on the Explore Licenses page.
   * This call is used for authenticated users (aka logged-in users) and returns
   * the fully hydrated response.
   */
  async listPublicIpListings(pageSize?: number, pageToken?: string): Promise<ListListingsResponse> {
    return this.listingsApi.listingsListPublicListings({
      pageSize: pageSize ?? DEFAULT_PAGE_SIZE,
      pageToken,
    });
  }

  /**
   * Fetches public IP listings for displaying on the Explore Licenses page.
   * This call is used for unauthenticated users (aka not logged-in users) and returns
   * a stripped down response.
   */
  async listPublicIpListingsUnauthenticated(
    pageSize?: number,
    pageToken?: string,
  ): Promise<ListPublicListingsResponse> {
    return this.listingsApi.listingsListPublicListingsUnauthenticated({
      pageSize: pageSize ?? DEFAULT_PAGE_SIZE,
      pageToken,
    });
  }

  /**
   * Fetches personalized license recommendations for the Explore Licenses page.
   */
  async getLicenseRecommendations(
    request: GetLicenseRecommendationsRequest,
  ): Promise<GetLicenseRecommendationsResponse> {
    const response = await this.recommendationsApi.recommendationsGetLicenseRecommendations({
      recommendationsGetLicenseRecommendationsRequest: request,
    });
    const normalizedResponse: GetLicenseRecommendationsResponse = {
      ...response,
      recommendations: response.recommendations ?? [],
    };
    return normalizedResponse;
  }

  /**
   * Fetches IP listings by account
   */
  async listIpListingsByAccount(
    accountId: string,
    pageSize?: number,
    pageToken?: string,
  ): Promise<ListListingsResponse> {
    return this.listingsApi.listingsListListingsByAccount({
      accountId,
      pageSize: pageSize ?? DEFAULT_PAGE_SIZE,
      pageToken,
    });
  }

  /**
   * Fetches a single IP listing
   */
  async getIpListing(accountId: string, listingId: string): Promise<ListingResponse> {
    return this.listingsApi.listingsGetListing({
      accountId,
      listingId,
    });
  }

  /**
   * Fetches the showcase content configured for an IP listing.
   */
  async getListingShowcaseContent(
    accountId: string,
    listingId: string,
  ): Promise<ListingShowcaseContentWithETag> {
    const response = await this.listingsApi.listingsGetListingShowcaseContentRaw({
      accountId,
      listingId,
    });
    return {
      ...(await response.value()),
      eTag: response.raw.headers.get('ETag') ?? undefined,
    };
  }

  /**
   * Fetches content eligible to be showcased on an IP listing.
   */
  async listShowcaseEligibleContentByListing(
    accountId: string,
    listingId: string,
    pageSize?: number,
    pageToken?: string,
  ): Promise<ListShowcaseEligibleContentResponse> {
    return this.listingsApi.listingsListShowcaseEligibleContentByListing({
      accountId,
      listingId,
      pageSize: pageSize ?? DEFAULT_PAGE_SIZE,
      pageToken,
    });
  }

  /**
   * Replaces the showcase content configured for an IP listing.
   */
  async replaceListingShowcaseContent(
    accountId: string,
    listingId: string,
    request: ListingsReplaceListingShowcaseContentRequest,
    ifMatch: string,
  ): Promise<ListingShowcaseContentResponse> {
    return this.listingsApi.listingsReplaceListingShowcaseContent({
      accountId,
      listingId,
      ifMatch,
      listingsReplaceListingShowcaseContentRequest: request,
    });
  }

  /**
   * Fetches licenses by IP listing
   */
  async listLicensesByIpListing(
    accountId: string,
    listingId: string,
    pageSize?: number,
    pageToken?: string,
  ): Promise<ListLicensesResponse> {
    return this.licensesApi.licensesListLicensesByListing({
      accountId,
      listingId,
      pageSize: pageSize ?? DEFAULT_PAGE_SIZE,
      pageToken,
    });
  }

  /**
   * Fetches agreements by license
   */
  async listAgreementsByLicense(
    accountId: string,
    licenseId: string,
    pageSize?: number,
    pageToken?: string,
    filter?: string,
  ): Promise<ListAgreementsResponse> {
    return this.agreementsApi.agreementsListAgreementsByLicense({
      accountId,
      licenseId,
      pageSize: pageSize ?? DEFAULT_PAGE_SIZE,
      pageToken,
      filter,
    });
  }

  /**
   * Fetches a creator's IP licensing agreements. CL resolves the creator's Rights
   * account internally from creatorType + creatorId, so no account-resolution work
   * is needed on the caller's side. Used to populate the license picker on the item
   * Configure page.
   */
  async listAgreementsByCreator(
    creatorType: CreatorType,
    creatorId: string,
    pageSize?: number,
    pageToken?: string,
    filter?: string,
  ): Promise<ListHydratedAgreementsResponse> {
    return this.agreementsApi.agreementsListAgreementsByCreator({
      creatorType,
      creatorId,
      pageSize: pageSize ?? DEFAULT_PAGE_SIZE,
      pageToken,
      filter,
    });
  }

  /**
   * Resolves agreements associated with revenue targets for an authorized user or group creator.
   * A target with no matching agreement is represented by an empty agreements list.
   */
  async batchGetAgreementsByRevenueTargetsForCreator(
    creatorType: CreatorType,
    creatorId: string,
    revenueTargets: RevenueTargetReferenceRequestWithUniverse[],
  ): Promise<BatchGetAgreementsByRevenueTargetsResponse> {
    return this.agreementsApi
      .withPreMiddleware(createRevenueTargetBodyMiddleware(revenueTargets))
      .agreementsBatchGetAgreementsByRevenueTargetsForCreator({
        creatorType,
        creatorId,
        agreementsBatchGetAgreementsByRevenueTargetsForCreatorRequest: {
          revenueTargets,
        },
      });
  }

  /**
   * Fetches a single public IP listing by ID.
   * This call is used for authenticated users (aka logged-in users) and returns
   * the fully hydrated response.
   */
  async getPublicListing(listingId: string): Promise<ListingResponse> {
    if (!listingId || listingId.trim().length === 0) {
      throw new Error('Listing ID is required');
    }

    return this.listingsApi.listingsGetPublicListing({
      listingId: listingId.trim(),
    });
  }

  /**
   * Fetches showcase content for a public IP listing.
   */
  async getPublicListingShowcaseContent(
    listingId: string,
  ): Promise<ListingShowcaseContentResponse> {
    if (!listingId || listingId.trim().length === 0) {
      throw new Error('Listing ID is required');
    }

    return this.listingsApi.listingsGetPublicListingShowcaseContent({
      listingId: listingId.trim(),
    });
  }

  /**
   * Fetches a single public IP listing by ID.
   * This call is used for unauthenticated users (aka not logged-in users) and returns
   * a stripped down response.
   */
  async getPublicListingUnauthenticated(listingId: string): Promise<PublicListingResponse> {
    if (!listingId || listingId.trim().length === 0) {
      throw new Error('Listing ID is required');
    }

    return this.listingsApi.listingsGetPublicListingUnauthenticated({
      listingId: listingId.trim(),
    });
  }

  /**
   * Fetches a single public license by ID.
   */
  async getPublicLicense(licenseId: string): Promise<LicenseResponse> {
    if (!licenseId || licenseId.trim().length === 0) {
      throw new Error('License ID is required');
    }

    return this.licensesApi.licensesGetPublicLicense({
      licenseId: licenseId.trim(),
    });
  }

  /**
   * Fetches public licenses for a listing.
   * This call is used for authenticated users (aka logged-in users) and returns
   * the fully hydrated response.
   */
  async listPublicLicensesByListing(
    listingId: string,
    pageSize?: number,
    pageToken?: string,
  ): Promise<ListLicensesResponse> {
    if (!listingId || listingId.trim().length === 0) {
      throw new Error('Listing ID is required');
    }

    return this.licensesApi.licensesListPublicLicensesByListing({
      listingId: listingId.trim(),
      pageSize,
      pageToken,
    });
  }

  /**
   * Fetches public licenses for a listing.
   * This call is used for unauthenticated users (aka not logged-in users) and returns
   * a stripped down response.
   */
  async listPublicLicensesByListingUnauthenticated(
    listingId: string,
    pageSize?: number,
    pageToken?: string,
  ): Promise<ListPublicLicensesResponse> {
    if (!listingId || listingId.trim().length === 0) {
      throw new Error('Listing ID is required');
    }

    return this.licensesApi.licensesListPublicLicensesByListingUnauthenticated({
      listingId: listingId.trim(),
      pageSize,
      pageToken,
    });
  }

  /**
   * Lists all public catalog licenses.
   * Uses the raw API to work around a Grasshopper codegen bug where the union
   * type deserializer (ListLicensesResponse | ListPublicLicensesResponse) merges
   * both types via spread, causing PublicLicenseResponseFromJSON to overwrite the
   * licenses array and strip fields like royaltyRate.
   * This call is used for authenticated users (aka logged-in users) and returns
   * the fully hydrated response.
   */
  async listPublicLicenses(
    pageSize?: number,
    pageToken?: string,
    filter?: string,
  ): Promise<ListLicensesResponse> {
    return this.licensesApi.licensesListPublicLicenses({
      pageSize,
      pageToken,
      filter,
    });
  }

  /**
   * Lists all public catalog licenses.
   * This call is used for unauthenticated users (aka not logged-in users) and returns
   * a stripped down response.
   */
  async listPublicLicensesUnauthenticated(
    pageSize?: number,
    pageToken?: string,
    filter?: string,
  ): Promise<ListPublicLicensesResponse> {
    return this.licensesApi.licensesListPublicLicensesUnauthenticated({
      pageSize,
      pageToken,
      filter,
    });
  }

  /**
   * Applies to a public license with the specified pitch, monetization settings, and content targets.
   */
  async applyToLicense(
    licenseId: string,
    enableMonetization: boolean,
    pitch: string,
    startTime: Date | null,
    endTime: Date | null,
    targets: AgreementContentReference[],
    revenueTargets?: RevenueTargetReference[] | null,
    pitchImageAssetIds?: number[] | null,
  ): Promise<AgreementResponse> {
    if (!licenseId || licenseId.trim().length === 0) {
      throw new Error('License ID is required');
    }

    return this.licensesApi.licensesApplyToLicense({
      licenseId: licenseId.trim(),
      licensesApplyToLicenseRequest: {
        enableMonetization,
        pitch,
        startTime,
        endTime,
        targets,
        revenueTargets: revenueTargets ?? undefined,
        pitchImageAssetIds: pitchImageAssetIds ?? undefined,
      },
    });
  }

  /**
   * Fetches agreements associated with a specified Rights Account ID.
   */
  async listAgreementsByTargetAccount(
    accountId: string,
    filter?: string,
    pageSize?: number,
    pageToken?: string,
  ): Promise<ListHydratedAgreementsResponse> {
    return this.agreementsApi.agreementsListAgreementsByTargetAccount({
      accountId,
      pageSize,
      pageToken,
      filter,
    });
  }

  /**
   * Fetches hydrated agreements owned by a specified IP Holder account.
   */
  async listAgreementsByAccount(
    accountId: string,
    filter?: string,
    pageSize?: number,
    pageToken?: string,
  ): Promise<ListHydratedAgreementsResponse> {
    return this.agreementsApi.agreementsListAgreementsByAccount({
      accountId,
      pageSize: pageSize ?? DEFAULT_PAGE_SIZE,
      pageToken,
      filter,
    });
  }

  /**
   * Fetches revenue-target-level earnings for an agreement within a date range.
   */
  async listRevenueTargetEarningsByAgreement(
    accountId: string,
    agreementId: string,
    startDate: string,
    endDate: string,
  ): Promise<ListRevenueTargetEarningsResponse> {
    if (!agreementId || agreementId.trim().length === 0) {
      throw new Error('Agreement ID is required');
    }

    return this.agreementsApi.agreementsListRevenueTargetEarningsByAgreement({
      accountId,
      agreementId: agreementId.trim(),
      startDate,
      endDate,
    });
  }

  /**
   * Accepts a specific agreement offer from an IP holder, moving the agreement to Active.
   */
  async acceptAgreementOffer(accountId: string, agreementId: string): Promise<void> {
    return this.agreementsApi.agreementsAcceptAgreementOffer({
      accountId,
      agreementId,
    });
  }

  /**
   * Disputes a specific agreement offer from an IP holder.
   */
  async disputeAgreementOffer(
    accountId: string,
    agreementId: string,
    disputeReason: DisputeReason,
  ): Promise<void> {
    return this.agreementsApi.agreementsDisputeAgreementOffer({
      accountId,
      agreementId,
      agreementsDisputeAgreementOfferRequest: {
        disputeReason,
      },
    });
  }

  /**
   * Lists eligible contents for a license.
   */
  async listEligibleContentsByLicense(
    licenseId: string,
    contentType: ContentType,
    pageSize?: number,
    pageToken?: string,
    creatorId?: string,
    creatorType?: CreatorType,
  ): Promise<ListEligibleContentsByLicenseResponse> {
    if (!licenseId || licenseId.trim().length === 0) {
      throw new Error('License ID is required');
    }

    return this.licensesApi.licensesListEligibleContentsByLicense({
      licenseId: licenseId.trim(),
      contentType,
      pageSize,
      pageToken,
      creatorId,
      creatorType,
    });
  }

  /**
   * As an IP Holder this initiates a Change Request for the given agreement.
   */
  async initiateChangeRequest(
    accountId: string,
    agreementId: string,
    feedback: string,
  ): Promise<ChangeRequestResponse> {
    return this.agreementsApi.agreementsInitiateChangeRequest({
      accountId,
      agreementId,
      agreementsInitiateChangeRequestRequest: {
        changeRequestReason: feedback,
      },
    });
  }

  /**
   * Creates a new license for an IP listing.
   */
  async createLicense(
    accountId: string,
    license: LicensesCreateLicenseRequest,
  ): Promise<LicenseResponse> {
    if (!accountId || accountId.trim().length === 0) {
      throw new Error('Account ID is required');
    }

    return this.licensesApi.licensesCreateLicense({
      accountId: accountId.trim(),
      licensesCreateLicenseRequest: license,
    });
  }

  /**
   * Updates an existing license.
   */
  async updateLicense(
    accountId: string,
    licenseId: string,
    license: LicensesUpdateLicenseRequest,
  ): Promise<LicenseResponse> {
    if (!accountId || accountId.trim().length === 0) {
      throw new Error('Account ID is required');
    }
    if (!licenseId || licenseId.trim().length === 0) {
      throw new Error('License ID is required');
    }

    return this.licensesApi.licensesUpdateLicense({
      accountId: accountId.trim(),
      licenseId: licenseId.trim(),
      licensesUpdateLicenseRequest: license,
    });
  }

  /**
   * Gets a license by ID for an IP holder.
   */
  async getLicense(accountId: string, licenseId: string): Promise<LicenseResponse> {
    if (!accountId || accountId.trim().length === 0) {
      throw new Error('Account ID is required');
    }
    if (!licenseId || licenseId.trim().length === 0) {
      throw new Error('License ID is required');
    }

    return this.licensesApi.licensesGetLicense({
      accountId: accountId.trim(),
      licenseId: licenseId.trim(),
    });
  }

  /**
   * Archives a license.
   */
  async archiveLicense(accountId: string, licenseId: string): Promise<void> {
    if (!accountId || accountId.trim().length === 0) {
      throw new Error('Account ID is required');
    }
    if (!licenseId || licenseId.trim().length === 0) {
      throw new Error('License ID is required');
    }

    return this.licensesApi.licensesArchiveLicense({
      accountId: accountId.trim(),
      licenseId: licenseId.trim(),
    });
  }

  /**
   * Uploads a licensing document (e.g., content standards document) for a license.
   */
  async uploadLicensingDocument(accountId: string, file: Blob): Promise<LicensingDocumentResponse> {
    if (!accountId || accountId.trim().length === 0) {
      throw new Error('Account ID is required');
    }
    if (!file) {
      throw new Error('File is required');
    }

    return this.licensingDocumentsApi.licensingDocumentsUploadLicensingDocument({
      accountId: accountId.trim(),
      file,
    });
  }

  /**
   * Creator-side action to confirm that an IP Holder's Change Request has been
   * implemented in the experience.
   */
  async completeChangeRequest(accountId: string, agreementId: string): Promise<void> {
    return this.agreementsApi.agreementsCompleteChangeRequest({
      accountId,
      agreementId,
    });
  }

  /**
   * Creator-side action to confirm that a conditional change request from an IP
   * Holder has been implemented in the experience.
   */
  async completeConditionalChangeRequest(accountId: string, agreementId: string): Promise<void> {
    return this.agreementsApi.agreementsCompleteConditionalChangeRequest({
      accountId,
      agreementId,
    });
  }

  /**
   * As an IP Holder this approves a Creator-completed conditional change request.
   */
  async approveConditionalChangeRequest(accountId: string, agreementId: string): Promise<void> {
    return this.agreementsApi.agreementsApproveConditionalChangeRequest({
      accountId,
      agreementId,
    });
  }

  /**
   * As an IP Holder this rejects a Creator-completed conditional change request.
   */
  async rejectConditionalChangeRequest(accountId: string, agreementId: string): Promise<void> {
    return this.agreementsApi.agreementsRejectConditionalChangeRequest({
      accountId,
      agreementId,
    });
  }

  /**
   * As an IP Holder this will mark a Change Request as completed.
   *
   * After this point the Change Request is resolved and an IP Holder can submit
   * a new one by initiating the same flow.
   */
  async acknowledgeCompletedChangeRequest(accountId: string, agreementId: string): Promise<void> {
    return this.agreementsApi.agreementsAcknowledgeCompletedChangeRequest({
      accountId,
      agreementId,
    });
  }

  /**
   * As an IP Holder this promotes a specific agreement candidate.
   */
  async promoteAgreementCandidate(
    accountId: string,
    agreementCandidateId: string,
    licenseId: string,
    enableMonetization: boolean,
    promotionType?: AgreementCandidatePromotionType,
    feedbackText?: string,
  ): Promise<AgreementResponse> {
    return this.agreementCandidatesApi.agreementCandidatesPromoteAgreementCandidate({
      accountId,
      agreementCandidateId,
      agreementCandidatesPromoteAgreementCandidateRequest: {
        licenseId,
        enableMonetization,
        promotionType,
        feedbackText,
      },
    });
  }

  /**
   * As an IP Holder this promotes an ordered batch of agreement candidates.
   */
  async batchPromoteAgreementCandidates(
    accountId: string,
    agreementCandidateIds: string[],
    licenseId: string,
    enableMonetization: boolean,
  ): Promise<BatchPromoteAgreementCandidatesResponse> {
    return this.agreementCandidatesApi.agreementCandidatesBatchPromoteAgreementCandidates({
      accountId,
      agreementCandidatesBatchPromoteAgreementCandidatesRequest: {
        licenseId,
        enableMonetization,
        agreementCandidateIds,
      },
    });
  }

  /**
   * Creates ordered Avatar license offers from raw Asset or Bundle targets.
   */
  async batchCreateAvatarOffers(
    accountId: string,
    request: BatchCreateAvatarOffersRequest,
  ): Promise<BatchCreateAvatarOffersResponse> {
    return this.avatarOffersApi.avatarOffersBatchCreateAvatarOffers({
      accountId,
      avatarOffersBatchCreateAvatarOffersRequest: request,
    });
  }

  /**
   * As an IP Holder this ignores (dismisses) a specific agreement candidate so it no longer
   * surfaces as a match. A non-empty reason is required by the API.
   */
  async ignoreAgreementCandidate(
    accountId: string,
    agreementCandidateId: string,
    reason: string,
  ): Promise<AgreementCandidateResponse> {
    return this.agreementCandidatesApi.agreementCandidatesIgnoreAgreementCandidate({
      accountId,
      agreementCandidateId,
      agreementCandidatesIgnoreAgreementCandidateRequest: { reason },
    });
  }

  /**
   * As an IP Holder this rejects a Creator-initiated license application.
   */
  async rejectLicenseApplication(
    accountId: string,
    agreementId: string,
    feedback: string | undefined,
  ): Promise<void> {
    return this.agreementsApi.agreementsRejectLicenseApplication({
      accountId,
      agreementId,
      agreementsRejectLicenseApplicationRequest: {
        feedback,
      },
    });
  }

  /**
   * As an IP Holder this approves a Creator-initiated license application.
   */
  async approveLicenseApplication(accountId: string, agreementId: string): Promise<void> {
    return this.agreementsApi.agreementsApproveLicenseApplication({
      accountId,
      agreementId,
    });
  }

  /**
   * As an IP Holder this accepts a Creator's dispute for a license the IP holder previously offered.
   */
  async acceptAgreementDispute(accountId: string, agreementId: string): Promise<void> {
    return this.agreementsApi.agreementsAcceptAgreementDispute({
      accountId,
      agreementId,
    });
  }

  /**
   * As an IP Holder this rejects a Creator's dispute for a license agreement the IP holder previously offered.
   */
  async rejectAgreementDispute(accountId: string, agreementId: string): Promise<void> {
    return this.agreementsApi.agreementsRejectAgreementDispute({
      accountId,
      agreementId,
    });
  }

  /**
   * As an IP Holder this archives an Unsuccessful license agreement.
   */
  async archiveUnsuccessfulOffer(accountId: string, agreementId: string): Promise<void> {
    return this.agreementsApi.agreementsArchiveUnsuccessfulOffer({
      accountId,
      agreementId,
    });
  }

  /**
   * As an IP Holder this enables monetization on an active, non-zero revenue share license agreement.
   */
  async enableMonetization(accountId: string, agreementId: string): Promise<void> {
    return this.agreementsApi.agreementsEnableMonetization({
      accountId,
      agreementId,
    });
  }

  /**
   * Creates a new IP Listing.
   */
  async createIpListing(
    accountId: string,
    listingRequest: ListingsCreateListingRequest,
  ): Promise<ListingResponse> {
    return this.listingsApi.listingsCreateListing({
      accountId,
      listingsCreateListingRequest: listingRequest,
    });
  }

  /**
   * Updates an existing IP Listing.
   */
  async updateIpListing(
    accountId: string,
    listingId: string,
    listingRequest: ListingsUpdateListingRequest,
  ): Promise<ListingResponse> {
    return this.listingsApi.listingsUpdateListing({
      accountId,
      listingId,
      listingsUpdateListingRequest: listingRequest,
    });
  }

  /**
   * As an IP Holder, lists Elasticsearch indexed agreement candidates by given accountId and parameters.
   */
  async listIndexedAgreementCandidatesByAccount(
    accountId: string,
    pageSize?: number,
    pageToken?: string,
    archived?: boolean,
    ipFamilyId?: string,
    dau7DayBucket?: DauBucket[],
    creatorLifetimeVisitBucket?: LifetimeVisitBucket[],
    contentMaturity?: UniverseContentMaturity[],
    offerStatus?: AgreementCandidateIndexOfferStatusFilter,
    sortBy?: AgreementCandidateIndexSortBy,
    sortDirection?: AgreementCandidateIndexSortDirection,
    candidateType?: AgreementCandidateType,
    creatorEarningsBucket?: CreatorEarningsBucket[],
    avatarCategory?: AvatarCategory[],
    priceMin?: number,
    priceMax?: number,
  ): Promise<ListIndexedAgreementCandidatesResponse> {
    return this.agreementCandidatesApi.agreementCandidatesListIndexedAgreementCandidatesByAccount({
      accountId,
      pageSize,
      pageToken,
      archived,
      ipFamilyId,
      dau7DayBucket,
      creatorLifetimeVisitBucket,
      contentMaturity,
      offerStatus,
      sortBy,
      sortDirection,
      candidateType,
      creatorEarningsBucket,
      avatarCategory,
      priceMin,
      priceMax,
    });
  }

  /**
   * As an IP Holder, fetches the placefile (screenshot) image asset ids detected
   * for a specific agreement candidate.
   */
  async getPlacefileImagesByAgreementCandidate(
    accountId: string,
    agreementCandidateId: string,
  ): Promise<PlacefileImagesResponse> {
    return this.agreementCandidatesApi.agreementCandidatesGetPlacefileImagesByAgreementCandidate({
      accountId,
      agreementCandidateId,
    });
  }

  /**
   * As an IP Holder, fetches the generated experience overview (summary, gameplay, economy, etc.)
   * for a specific agreement candidate.
   */
  async getExperienceOverviewByAgreementCandidate(
    accountId: string,
    agreementCandidateId: string,
  ): Promise<ExperienceOverviewResponse> {
    return this.agreementCandidatesApi.agreementCandidatesGetExperienceOverviewByAgreementCandidate(
      {
        accountId,
        agreementCandidateId,
      },
    );
  }

  /**
   * As an IP Holder, fetches a single agreement candidate by its id (used by the match/experience
   * preview page, which deep-links to a candidate that may not be in the current matches list page).
   */
  async getAgreementCandidateById(
    accountId: string,
    agreementCandidateId: string,
  ): Promise<AgreementCandidateResponse> {
    if (!accountId || accountId.trim().length === 0) {
      throw new Error('Account ID is required');
    }
    if (!agreementCandidateId || agreementCandidateId.trim().length === 0) {
      throw new Error('Agreement candidate ID is required');
    }

    return this.agreementCandidatesApi.agreementCandidatesGetAgreementCandidateById({
      accountId: accountId.trim(),
      agreementCandidateId: agreementCandidateId.trim(),
    });
  }

  /**
   * Fetches the number of agreements by status for a given ip holder account.
   */
  async getAgreementCountsByAccountAndStatuses(
    accountId: string,
    statuses: AgreementStatus[],
  ): Promise<GetAgreementCountByStatusResponse> {
    const statusesString = statuses?.join(',');
    return this.agreementsApi.agreementsGetAgreementCountByStatusAndAccount({
      accountId,
      statuses: statusesString,
    });
  }

  /**
   * Fetches the number of agreements by status for a given creator account.
   */
  async getAgreementCountsByTargetAccountAndStatuses(
    accountId: string,
    statuses: AgreementStatus[],
  ): Promise<GetAgreementCountByStatusResponse> {
    const statusesString = statuses?.join(',');
    return this.agreementsApi.agreementsGetAgreementCountByStatusAndTargetAccount({
      accountId,
      statuses: statusesString,
    });
  }

  /**
   * Creates a new requested (aka manual) scan candidate.
   */
  async createManualScanCandidate(
    accountId: string,
    ipFamilyId: string,
    licenseId: string,
    universeId: string,
  ): Promise<RequestedScanCandidateResponse> {
    const request: RequestedScanCandidatesCreateRequestedScanCandidateRequest = {
      accountId,
      ipFamilyId,
      licenseId,
      candidateId: universeId,
      candidateType: AgreementCandidateType.Universe,
    };
    return this.requestedScansCandidatesApi.requestedScanCandidatesCreateRequestedScanCandidate({
      accountId,
      requestedScanCandidatesCreateRequestedScanCandidateRequest: request,
    });
  }

  /**
   * Validates an IP family and experience combination for manual scanning.
   */
  async validateManualScanCombination(
    accountId: string,
    ipFamilyId: string,
    universeId: string,
  ): Promise<ValidateRequestedScanResponse> {
    const request: RequestedScanCandidatesValidateRequestedScanRequest = {
      ipFamilyId,
      candidateId: universeId,
      candidateType: AgreementCandidateType.Universe,
    };
    return this.requestedScansCandidatesApi.requestedScanCandidatesValidateRequestedScan({
      accountId,
      requestedScanCandidatesValidateRequestedScanRequest: request,
    });
  }

  /**
   * Lists requested scan candidates by account.
   */
  async listRequestedScanCandidatesByAccount(
    accountId: string,
    pageSize?: number,
    pageToken?: string,
    filter?: string,
  ): Promise<ListRequestedScanCandidatesByAccountResponse> {
    return this.requestedScansCandidatesApi.requestedScanCandidatesListRequestedScanCandidatesByAccount(
      {
        accountId,
        pageSize,
        pageToken,
        filter,
      },
    );
  }

  /**
   * As a Creator, cancels an agreement.
   */
  async cancelAgreement(
    accountId: string,
    agreementId: string,
    reason: CancellationReason,
  ): Promise<void> {
    const agreementsCancelAgreementRequest: AgreementsCancelAgreementRequest = {
      reason,
    };
    return this.agreementsApi.agreementsCancelAgreement({
      accountId,
      agreementId,
      agreementsCancelAgreementRequest,
    });
  }

  /**
   * Validates an IP family for manual scan.
   */
  async validateIpFamilyForManualScan(
    accountId: string,
    ipFamilyId: string,
  ): Promise<ValidateIpFamilyResponse> {
    return this.requestedScansCandidatesApi.requestedScanCandidatesValidateIpFamily({
      accountId,
      ipFamilyId,
    });
  }

  /**
   * Creator-specific action where they attest the removal of IP from their experience.
   * Used in ending stages of time-limited agreement lifecycle.
   */
  async completeIpRemoval(accountId: string, agreementId: string): Promise<void> {
    return this.agreementsApi.agreementsAttestIpRemoval({
      accountId,
      agreementId,
    });
  }

  /**
   * IPH-specific action where they activate an agreement in Accepted state
   * due to deep-scan validated usage of IP in the agreement target.
   */
  async activateAcceptedAgreement(accountId: string, agreementId: string): Promise<void> {
    return this.agreementsApi.agreementsActivateAcceptedAgreement({
      accountId,
      agreementId,
    });
  }

  /**
   * Fetches the statuses for a list of agreements that the accountId (rights holder) can see.
   * Used to populate the status column of the Matches table.
   */
  async batchGetAgreementStatusByIds(
    accountId: string,
    agreementIds: string[],
  ): Promise<BatchGetAgreementStatusByIdsResponse> {
    return this.agreementsApi.agreementsBatchGetAgreementStatusByIds({
      accountId,
      agreementsBatchGetAgreementStatusByIdsRequest: { agreementIds },
    });
  }

  /**
   * Exports IPH earnings data for a given account as an xlsx Blob.
   * Only callable by authenticated IP holders — the account ID must match the requesting user.
   */
  async exportEarnings(accountId: string, startDate: string, endDate: string): Promise<Blob> {
    return this.earningsApi.earningsExportEarnings({ accountId, startDate, endDate });
  }

  async listIphApprovals(request: ApprovalsListApprovalsByAccountRequest, signal?: AbortSignal) {
    return this.approvalsApi.approvalsListApprovalsByAccount(request, { signal });
  }

  async processIphApprovalDecision(
    accountId: string,
    approvalId: string,
    action: ApprovalAction,
    decisionNote?: string,
  ): Promise<void> {
    await this.approvalsApi.approvalsProcessApprovalAction({
      accountId,
      approvalId,
      approvalsProcessApprovalActionRequest: { action, decisionNote },
    });
  }

  /**
   * Fetches the newest IP holder content approval submitted for a creator asset or bundle.
   * Resolves to null when none exists (204 No Content).
   */
  async getContentApproval(
    accountId: string,
    contentType: ApprovalContentType,
    contentId: string,
    agreementId?: string,
  ): Promise<ContentApprovalResponse | null> {
    const trimmedAccountId = accountId.trim();
    if (trimmedAccountId.length === 0) {
      throw new Error('Account ID is required');
    }
    const trimmedContentId = contentId.trim();
    if (trimmedContentId.length === 0) {
      throw new Error('Content ID is required');
    }
    const trimmedAgreementId = agreementId?.trim();

    const response = await this.approvalsApi.approvalsGetContentApprovalRaw({
      accountId: trimmedAccountId,
      contentType,
      contentId: trimmedContentId,
      agreementId:
        trimmedAgreementId && trimmedAgreementId.length > 0 ? trimmedAgreementId : undefined,
    });
    if (response.raw.status === NO_CONTENT_STATUS) {
      return null;
    }
    return response.value();
  }

  /**
   * Submits creator content (asset or bundle) and its typed collectible listing for IP holder
   * approval under an active/accepted license agreement. Resolves on 204 No Content.
   */
  async submitForApproval(
    accountId: string,
    agreementId: string,
    request: AgreementsSubmitForApprovalRequest,
  ): Promise<void> {
    const trimmedAccountId = accountId.trim();
    if (trimmedAccountId.length === 0) {
      throw new Error('Account ID is required');
    }
    const trimmedAgreementId = agreementId.trim();
    if (trimmedAgreementId.length === 0) {
      throw new Error('Agreement ID is required');
    }
    const trimmedContentId = request.contentId.trim();
    if (trimmedContentId.length === 0) {
      throw new Error('Content ID is required');
    }

    return this.agreementsApi.agreementsSubmitForApproval({
      accountId: trimmedAccountId,
      agreementId: trimmedAgreementId,
      agreementsSubmitForApprovalRequest: {
        ...request,
        contentId: trimmedContentId,
      },
    });
  }

  /**
   * Cancels a pending IP holder content approval submitted by the creator account.
   */
  async cancelApproval(
    accountId: string,
    agreementId: string,
    approvalId: string,
  ): Promise<ApprovalResponse> {
    const trimmedAccountId = accountId.trim();
    if (trimmedAccountId.length === 0) {
      throw new Error('Account ID is required');
    }
    const trimmedAgreementId = agreementId.trim();
    if (trimmedAgreementId.length === 0) {
      throw new Error('Agreement ID is required');
    }
    const trimmedApprovalId = approvalId.trim();
    if (trimmedApprovalId.length === 0) {
      throw new Error('Approval ID is required');
    }

    return this.approvalsApi.approvalsCancelApproval({
      accountId: trimmedAccountId,
      agreementId: trimmedAgreementId,
      approvalId: trimmedApprovalId,
    });
  }
}

// Create and export a default instance
const contentLicensingClient = new ContentLicensingApiClient();

export default contentLicensingClient;
