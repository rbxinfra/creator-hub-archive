import { mutationOptions } from '@tanstack/react-query';
import createFetchClient from '@rbx/client-publish';
import createLazyFetchClient from '../clients/createLazyFetchClient';
import { deleteGameThumbnails } from './developQueries';
import { getBEDEV1ServiceBasePath } from './utils/getBasePaths';

const getPublishClient = createLazyFetchClient(createFetchClient, {
  baseUrl: getBEDEV1ServiceBasePath('publish'),
  credentials: 'include',
  enableMrRouter: true,
});

const serializeUploadFile = (file: File) => () => {
  const formData = new FormData();
  formData.append('request.files', file);
  return formData;
};

export const getUploadGameIconMutationOptions = (universeId: number) => {
  return mutationOptions({
    mutationFn: async (file: File) => {
      const { error } = await getPublishClient().POST('/v1/games/{gameId}/icon', {
        params: { path: { gameId: universeId } },
        body: { 'request.files': file.name },
        bodySerializer: serializeUploadFile(file),
      });
      if (error) {
        throw new Error('Failed to upload game icon.', { cause: error });
      }
    },
  });
};

export const getUploadGameThumbnailMutationOptions = (universeId: number) => {
  return mutationOptions({
    mutationFn: async ({
      file,
      replacedThumbnailIds,
    }: {
      file: File;
      replacedThumbnailIds: number[];
    }) => {
      const { error } = await getPublishClient().POST('/v1/games/{gameId}/thumbnail/image', {
        params: { path: { gameId: universeId } },
        body: { 'request.files': file.name },
        bodySerializer: serializeUploadFile(file),
      });
      if (error) {
        throw new Error('Failed to upload game thumbnail.', { cause: error });
      }

      // The endpoint appends to the experience's thumbnail list while the publishing UI only
      // ever shows the first one, so the thumbnails being replaced have to go or the previous
      // image stays first and repeated uploads eventually hit the per-universe limit.
      await deleteGameThumbnails(universeId, replacedThumbnailIds);
    },
  });
};
