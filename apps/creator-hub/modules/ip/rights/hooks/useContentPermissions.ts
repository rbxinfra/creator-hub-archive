import { useMutation } from '@tanstack/react-query';
import { ClaimContentContentTypeEnum } from '@rbx/client-rights/v1';
import rightsClient from '@modules/clients/rights';
import parseContentUrl, { ContentURLType } from '../helpers/parseContentUrl';

export const ContentCheckStatusOK = 'No error.';

export interface ContentInfo {
  contentId: number;
  contentType: ClaimContentContentTypeEnum;
}

const checkContentPermissions = async (value: string) => {
  const parsedMyContentUrl = parseContentUrl(value, ContentURLType.Original);
  if (
    parsedMyContentUrl.error.length ||
    (parsedMyContentUrl.contentType !== ClaimContentContentTypeEnum.Asset &&
      parsedMyContentUrl.contentType !== ClaimContentContentTypeEnum.Bundle)
  ) {
    return false;
  }

  const response = await rightsClient.checkContentPermissions(
    [parsedMyContentUrl.contentId.toString()],
    parsedMyContentUrl.contentType,
  );
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the API spec types `results` as `object`; it maps content IDs to statuses
  const permissions = response?.results as Record<number, string> | undefined;
  return permissions?.[parsedMyContentUrl.contentId] === ContentCheckStatusOK;
};

export default function useContentPermissions() {
  return useMutation({
    mutationFn: checkContentPermissions,
  });
}
