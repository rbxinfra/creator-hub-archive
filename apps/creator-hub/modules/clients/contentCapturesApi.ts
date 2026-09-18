import { ContentCapturesApi, MomentsApi, PostsApi } from '@rbx/client-content-captures-api/v1';
import { createClientConfiguration } from './utils/createClientConfiguration';

const configuration = createClientConfiguration('content-captures-api', 'bedev2');

const contentCapturesApi = new ContentCapturesApi(configuration);
const momentsApi = new MomentsApi(configuration);
const postsApi = new PostsApi(configuration);

const contentCapturesApiClient = Object.assign(contentCapturesApi, {
  momentsGetUsersMoments: (request: Parameters<MomentsApi['momentsGetUsersMoments']>[0]) =>
    momentsApi.momentsGetUsersMoments(request),
  momentsDeleteMoment: (request: Parameters<MomentsApi['momentsDeleteMoment']>[0]) =>
    momentsApi.momentsDeleteMoment(request),
  momentsDeleteMomentByFeedItem: (
    request: Parameters<MomentsApi['momentsDeleteMomentByFeedItem']>[0],
  ) => momentsApi.momentsDeleteMomentByFeedItem(request),
  postsCreatePost: (request: Parameters<PostsApi['postsCreatePost']>[0]) =>
    postsApi.postsCreatePost(request),
  postsCompletePost: (request: Parameters<PostsApi['postsCompletePost']>[0]) =>
    postsApi.postsCompletePost(request),
});

export default contentCapturesApiClient;
