import type { FC, ReactNode } from 'react';
import { Button, ContextBanner, Icon, Link } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { useAuthentication } from '@modules/authentication/providers';
import useGetPlaceMediaQuery from '@modules/creations/placeThumbnails/hooks/useGetPlaceMediaQuery';
import { MediaType } from '@modules/creations/placeThumbnails/types/Media';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { creatorHub } from '@modules/miscellaneous/urls';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import useHasHomepageThumbnailsQuery from '@modules/react-query/thumbnailPersonalization/useHasHomepageThumbnailsQuery';

/**
 * Banner to direct creators to the Place -> Thumbnails tab to upload a thumbnail for their experience.
 *
 * This banner shows on the Home Recommendations tab when neither the Experience Detail nor Home
 * thumbnail settings contain an uploaded image.
 */
const AcquisitionPageThumbnailBanner: FC = () => {
  const { tPendingTranslation, tPendingHtmlTranslation } = useTranslationWrapper(useTranslation());

  const { user } = useAuthentication();

  const { gameDetails, canConfigure } = useCurrentGame();
  const universeId = gameDetails?.id;
  const rootPlaceId = gameDetails?.rootPlaceId;
  const userId = user?.id ?? 0;

  const {
    data: placeMedia,
    isFetching: isPlaceMediaFetching,
    isError: isPlaceMediaFetchError,
  } = useGetPlaceMediaQuery(rootPlaceId ?? 0, userId, {
    enabled: canConfigure === true && Boolean(universeId && rootPlaceId && userId),
  });

  const hasPlaceThumbnail = placeMedia?.some((item) => item.type === MediaType.Image);
  const {
    data: hasHomepageThumbnails,
    isFetching: isHomepageThumbnailsFetching,
    isError: isHomepageThumbnailsFetchError,
  } = useHasHomepageThumbnailsQuery(
    canConfigure === true && rootPlaceId && userId && !hasPlaceThumbnail ? universeId : undefined,
  );

  if (canConfigure !== true || !universeId || !rootPlaceId || !userId) {
    return null;
  }

  if (isPlaceMediaFetching || isPlaceMediaFetchError) {
    return null;
  }

  if (placeMedia === undefined || hasPlaceThumbnail) {
    return null;
  }

  if (
    isHomepageThumbnailsFetching ||
    isHomepageThumbnailsFetchError ||
    hasHomepageThumbnails !== false
  ) {
    // Only show the upload prompt after both thumbnail sources are confirmed empty.
    return null;
  }

  return (
    <ContextBanner
      leading={<Icon name='icon-regular-tag-sparkle' size='Medium' />}
      trailing={
        <Button
          as='a'
          variant='Standard'
          size='Small'
          href={creatorHub.dashboard.getPlaceThumbnailsUrl(universeId, rootPlaceId)}>
          {tPendingTranslation(
            'Update now',
            'Update now button linking to page for adding custom thumbnails to games',
            translationKey('Action.UpdateThumbnail', TranslationNamespace.Analytics),
          )}
        </Button>
      }>
      <div className='flex flex-col gap-xxsmall min-width-0 text-wrap'>
        <h2 className='text-title-medium content-emphasis margin-none'>
          {tPendingTranslation(
            'Craft a custom thumbnail to be eligible for home recommendations.',
            'This is the main text for a banner informing creators that they need a custom thumbnail to be eligible for recommendation on home.',
            translationKey(
              'Header.AcquisitionThumbnailUploadBanner',
              TranslationNamespace.Analytics,
            ),
          )}
        </h2>
        <p className='text-body-medium content-default margin-none'>
          {tPendingHtmlTranslation(
            'Learn more about {linkStart}discovery best practices{linkEnd}.',
            'This is the description for a banner, encouraging creators to add a custom thumbnail and linking them to the best practices for discovery.',
            translationKey(
              'Description.AcquisitionThumbnailUploadBanner',
              TranslationNamespace.Analytics,
            ),
            [
              {
                opening: 'linkStart',
                closing: 'linkEnd',
                content: (chunks: ReactNode) => (
                  <Link
                    href={creatorHub.docs.getDiscoveryBestPracticesUrl()}
                    variant='Inline'
                    underline='always'
                    isExternal={false}>
                    {chunks}
                  </Link>
                ),
              },
            ],
          )}
        </p>
      </div>
    </ContextBanner>
  );
};

export default AcquisitionPageThumbnailBanner;
