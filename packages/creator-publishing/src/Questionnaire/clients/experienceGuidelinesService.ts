import type {
  V1Beta1MultiGetCreatorEligibilityResponse,
  V1Beta1MultiGetCreatorEligibilityRequest,
  V1Beta1CreatorEligibilityAction,
  V1Beta1SaveCreatorOverridesRequest,
  V1Beta1GetDetailedGuidelinesResponse,
  V1Beta1GetDetailedGuidelinesRequest,
  V1beta1DetailedGuidelinesPostRequest,
  V1Beta1MultiGetAgeRecommendationResponse,
  V1Beta1MultiGetAgeRecommendationRequest,
  V1beta1MultiAgeRecommendationPostRequest,
  V1beta1MultiCreatorEligibilityPostRequest,
  V1Beta1GetCreatorControlsAgeRestrictionResponse as GetCreatorControlsAgeRestrictionResponse,
  V1Beta1SaveCreatorControlsAgeRestrictionRequest as SaveCreatorControlsAgeRestrictionRequest,
  V1beta1CreatorControlsAgeRestrictionUniverseIdGetRequest as CreatorControlsAgeRestrictionUniverseIdGetRequest,
  V1beta1CreatorControlsAgeRestrictionUniverseIdPostRequest as CreatorControlsAgeRestrictionUniverseIdPostRequest,
  V1Beta1CreatorControlsAgeRestriction as CreatorControlsAgeRestriction,
  V1Beta1GetCreatorControlsGeoRestrictionResponse as GetCreatorControlsGeoRestrictionResponse,
  V1Beta1SaveCreatorControlsGeoRestrictionRequest as SaveCreatorControlsGeoRestrictionRequest,
  V1beta1CreatorControlsGeoRestrictionUniverseIdGetRequest as CreatorControlsGeoRestrictionUniverseIdGetRequest,
  V1beta1CreatorControlsGeoRestrictionUniverseIdPostRequest as CreatorControlsGeoRestrictionUniverseIdPostRequest,
  V1Beta1CreatorControlsGeoRestriction as CreatorControlsGeoRestriction,
  V1Beta1GetAllCountriesResponse as GetAllCountriesResponse,
  V2Beta1GetDetailedGuidelinesRequest,
  V2Beta1GetDetailedGuidelinesResponse,
  V1beta1CreatorOverridesPostRequest,
  V1Beta1CreatorOverrides,
  V1Beta1SubmitSimplifiedRatingRequest,
  V1beta1SimplifiedRatingSubmitPostRequest,
  V2beta1DetailedGuidelinesPostRequest,
  V1Beta1GetBuildPreFillRatingResponse as GetBuildPreFillRatingResponse,
  V1beta1BuildPreFillRatingUniverseIdGetRequest as BuildPreFillRatingUniverseIdGetRequest,
} from '@rbx/client-experience-guidelines-service/v1';
import { ExperienceGuidelinesServiceAPIApi } from '@rbx/client-experience-guidelines-service/v1';
import { StatusCodes } from '@rbx/core';
import { createClientConfiguration } from '../../clients/createClientConfiguration';

export type {
  V1Beta1GetDetailedGuidelinesResponse as GetDetailedGuidelinesResponse,
  V1Beta1MultiGetAgeRecommendationResponse as MultiGetAgeRecommendationResponse,
  V1Beta1MultiGetCreatorEligibilityResponse as MultiGetCreatorEligibilityResponse,
  V1Beta1CreatorControlsAgeRestriction as CreatorControlsAgeRestriction,
  V1Beta1CreatorControlsGeoRestriction as CreatorControlsGeoRestriction,
  V1Beta1CountryInfo,
  V2Beta1GetDetailedGuidelinesResponse as GetDetailedGuidelinesResponseV2,
  V1Beta1GetBuildPreFillRatingResponse as GetBuildPreFillRatingResponse,
} from '@rbx/client-experience-guidelines-service/v1';
export enum CreatorEligibility {
  NotEligible = 0,
  NotEligibleUpsell = 1,
  Eligible = 2,
}

// Inlined from creator-hub's `@modules/clients/utils/errorHelpers` `getErrorStatus` to keep the
// package self-contained: pulls the numeric `status` off a client error, else undefined.
function getErrorStatus(error: unknown): number | undefined {
  if (error && typeof error === 'object' && 'status' in error) {
    const { status } = error;
    return typeof status === 'number' ? status : undefined;
  }
  return undefined;
}

async function attemptNetworkRequestWithRetry<T>(callback: () => Promise<T>): Promise<T> {
  try {
    const callbackRes = await callback();
    return callbackRes;
  } catch (e) {
    const status = getErrorStatus(e);
    if (
      status === StatusCodes.BAD_GATEWAY ||
      status === StatusCodes.GATEWAY_TIMEOUT ||
      status === StatusCodes.REQUEST_TIMEOUT ||
      status === StatusCodes.INTERNAL_SERVER_ERROR ||
      status === StatusCodes.SERVICE_UNAVAILABLE
    ) {
      const callbackRes = await callback();
      return callbackRes;
    }
    throw e;
  }
}

class ExperienceGuidelinesServiceApiClient {
  // Built lazily on first use (not in the constructor) so the host's
  // `configureCreatorPublishingClients` runs before `createClientConfiguration` reads the injected
  // logger.
  private experienceGuidelinesServiceApi: ExperienceGuidelinesServiceAPIApi | undefined;

  private getApi(): ExperienceGuidelinesServiceAPIApi {
    if (!this.experienceGuidelinesServiceApi) {
      const configuration = createClientConfiguration('experience-guidelines-service', 'bedev2');
      this.experienceGuidelinesServiceApi = new ExperienceGuidelinesServiceAPIApi(configuration);
    }
    return this.experienceGuidelinesServiceApi;
  }

  getDetailedGuidelines(universeId: number): Promise<V1Beta1GetDetailedGuidelinesResponse> {
    const v1Beta1GetDetailedGuidelinesRequest: V1Beta1GetDetailedGuidelinesRequest = {
      universeId,
    };
    const req: V1beta1DetailedGuidelinesPostRequest = {
      v1Beta1GetDetailedGuidelinesRequest,
    };
    return this.getApi().v1beta1DetailedGuidelinesPost(req);
  }

  getDetailedGuidelinesV2(universeId: number): Promise<V2Beta1GetDetailedGuidelinesResponse> {
    const v2Beta1GetDetailedGuidelinesRequest: V2Beta1GetDetailedGuidelinesRequest = {
      universeId,
    };
    const req: V2beta1DetailedGuidelinesPostRequest = {
      v2Beta1GetDetailedGuidelinesRequest,
    };
    return this.getApi().v2beta1DetailedGuidelinesPost(req);
  }

  submitSimplifiedRating(universeId: number): Promise<object> {
    const v1Beta1SubmitSimplifiedRatingRequest: V1Beta1SubmitSimplifiedRatingRequest = {
      universeId,
    };
    const req: V1beta1SimplifiedRatingSubmitPostRequest = {
      v1Beta1SubmitSimplifiedRatingRequest,
    };
    return this.getApi().v1beta1SimplifiedRatingSubmitPost(req);
  }

  getBuildPreFillRating(
    universeId: number,
    localeCode: string | null,
  ): Promise<GetBuildPreFillRatingResponse> {
    const req: BuildPreFillRatingUniverseIdGetRequest = {
      universeId,
      localeCode: localeCode ?? undefined,
    };
    return this.getApi().v1beta1BuildPreFillRatingUniverseIdGet(req);
  }

  saveCreatorOverrides(
    universeId: number,
    creatorOverrides: V1Beta1CreatorOverrides,
  ): Promise<object> {
    const v1Beta1SaveCreatorOverridesRequest: V1Beta1SaveCreatorOverridesRequest = {
      universeId,
      creatorOverrides,
    };
    const req: V1beta1CreatorOverridesPostRequest = {
      v1Beta1SaveCreatorOverridesRequest,
    };
    return this.getApi().v1beta1CreatorOverridesPost(req);
  }

  async multiGetAgeRecommendations(
    universeIds: Array<number>,
    withRetry = false,
  ): Promise<V1Beta1MultiGetAgeRecommendationResponse> {
    const v1Beta1MultiGetAgeRecommendationRequest: V1Beta1MultiGetAgeRecommendationRequest = {
      universeIds,
    };
    const postRequest: V1beta1MultiAgeRecommendationPostRequest = {
      v1Beta1MultiGetAgeRecommendationRequest,
    };
    if (withRetry) {
      return attemptNetworkRequestWithRetry(() =>
        this.getApi().v1beta1MultiAgeRecommendationPost(postRequest),
      );
    }
    return this.getApi().v1beta1MultiAgeRecommendationPost(postRequest);
  }

  async multiGetCreatorEligibility(
    universeId: number,
    userIds: Array<number>,
    action: V1Beta1CreatorEligibilityAction,
    withRetry = false,
  ): Promise<V1Beta1MultiGetCreatorEligibilityResponse> {
    const v1Beta1MultiGetCreatorEligibilityRequest: V1Beta1MultiGetCreatorEligibilityRequest = {
      universeId,
      userIds,
      action,
    };

    const postRequest: V1beta1MultiCreatorEligibilityPostRequest = {
      v1Beta1MultiGetCreatorEligibilityRequest,
    };

    if (withRetry) {
      return attemptNetworkRequestWithRetry(() =>
        this.getApi().v1beta1MultiCreatorEligibilityPost(postRequest),
      );
    }
    return this.getApi().v1beta1MultiCreatorEligibilityPost(postRequest);
  }

  getCreatorControlsAgeRestriction(
    universeId: number,
  ): Promise<GetCreatorControlsAgeRestrictionResponse> {
    const req: CreatorControlsAgeRestrictionUniverseIdGetRequest = {
      universeId,
    };
    return this.getApi().v1beta1CreatorControlsAgeRestrictionUniverseIdGet(req);
  }

  saveCreatorControlsAgeRestriction(
    universeId: number,
    ageRestriction: CreatorControlsAgeRestriction,
  ): Promise<object> {
    const v1Beta1SaveCreatorControlsAgeRestrictionRequest: SaveCreatorControlsAgeRestrictionRequest =
      {
        universeId,
        ageRestriction,
      };
    const req: CreatorControlsAgeRestrictionUniverseIdPostRequest = {
      universeId,
      v1Beta1SaveCreatorControlsAgeRestrictionRequest,
    };
    return this.getApi().v1beta1CreatorControlsAgeRestrictionUniverseIdPost(req);
  }

  getCreatorControlsGeoRestriction(
    universeId: number,
  ): Promise<GetCreatorControlsGeoRestrictionResponse> {
    const req: CreatorControlsGeoRestrictionUniverseIdGetRequest = {
      universeId,
    };
    return this.getApi().v1beta1CreatorControlsGeoRestrictionUniverseIdGet(req);
  }

  saveCreatorControlsGeoRestriction(
    universeId: number,
    geoRestriction: CreatorControlsGeoRestriction,
  ): Promise<object> {
    const v1Beta1SaveCreatorControlsGeoRestrictionRequest: SaveCreatorControlsGeoRestrictionRequest =
      {
        universeId,
        geoRestriction,
      };
    const req: CreatorControlsGeoRestrictionUniverseIdPostRequest = {
      universeId,
      v1Beta1SaveCreatorControlsGeoRestrictionRequest,
    };
    return this.getApi().v1beta1CreatorControlsGeoRestrictionUniverseIdPost(req);
  }

  getAllCountries(withRetry = false): Promise<GetAllCountriesResponse> {
    if (withRetry) {
      return attemptNetworkRequestWithRetry(() => this.getApi().v1beta1CountriesGet());
    }
    return this.getApi().v1beta1CountriesGet();
  }
}

const experienceGuidelinesServiceApiClient = new ExperienceGuidelinesServiceApiClient();

export default experienceGuidelinesServiceApiClient;
