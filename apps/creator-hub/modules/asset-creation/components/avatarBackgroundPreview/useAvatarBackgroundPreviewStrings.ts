import { useMemo } from 'react';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { BrowserWidth, PlacementId, PreviewDevice, VariantId } from './previewPlacements';

const ns = TranslationNamespace.AssetUpload;

const useAvatarBackgroundPreviewStrings = () => {
  const { tPendingTranslation: t } = useTranslationWrapper(useTranslation());

  return useMemo(
    () => ({
      title: t(
        'Preview asset',
        'Title of the preview card on the Create background page',
        translationKey('Heading.PreviewAsset', ns),
      ),
      helper: t(
        'Use the arrows to preview how your asset appears to users across different surfaces and device types.',
        'Helper text at the bottom of the background preview card',
        translationKey('Message.PreviewAssetHelper', ns),
      ),
      empty: t(
        'Upload an image to preview how your background will look.',
        'Empty state of the background preview card before an image is selected',
        translationKey('Message.PreviewAssetEmpty', ns),
      ),
      unavailable: t(
        'Preview unavailable for this image.',
        "Shown in the background preview card when the selected image can't be previewed",
        translationKey('Message.PreviewAssetUnavailable', ns),
      ),
      disclaimer: t(
        'Preview is approximate. Final rendering may vary by device.',
        'Shown under background previews whose framing is approximate',
        translationKey('Message.PreviewAssetDisclaimer', ns),
      ),
      deviceTabs: t(
        'Preview device',
        'Accessible name of the device tabs in the background preview card',
        translationKey('Label.PreviewDeviceTabs', ns),
      ),
      devices: {
        mobile: t(
          'Mobile',
          'Background preview tab for mobile app placements',
          translationKey('Label.PreviewDeviceMobile', ns),
        ),
        desktop: t(
          'Desktop',
          'Background preview tab for desktop app placements',
          translationKey('Label.PreviewDeviceDesktop', ns),
        ),
        web: t(
          'Web',
          'Background preview tab for roblox.com placements',
          translationKey('Label.PreviewDeviceWeb', ns),
        ),
      } satisfies Record<PreviewDevice, string>,
      placements: {
        marketplaceTile: t(
          'Marketplace tile',
          'Background preview of the item tile in Marketplace results',
          translationKey('Label.PlacementMarketplaceTile', ns),
        ),
        marketplaceTryOn: t(
          'Marketplace try on',
          'Background preview of the try-on view with the avatar in front of the background',
          translationKey('Label.PlacementMarketplaceTryOn', ns),
        ),
        profileBanner: t(
          'Profile banner',
          "Background preview of the banner on a user's profile",
          translationKey('Label.PlacementProfileBanner', ns),
        ),
        avatarPog: t(
          'Profile picture',
          "Background preview of the circular avatar headshot used as a user's profile picture",
          translationKey('Label.PlacementProfilePicture', ns),
        ),
      } satisfies Record<PlacementId, string>,
      aspectRatio: (aspectRatio: string) =>
        t(
          '{aspectRatio} aspect ratio',
          'Background preview caption. {aspectRatio} is like "1:1"',
          translationKey('Label.PreviewAspectRatio', ns),
          { aspectRatio },
        ),
      fixedHeight: (height: number) =>
        t(
          '{height}px fixed height',
          'Background preview caption. {height} is a number of pixels',
          translationKey('Label.PreviewFixedHeight', ns),
          { height: String(height) },
        ),
      variantGroup: t(
        'Profile view',
        'Accessible name of the profile view options in the background preview card',
        translationKey('Label.PreviewVariantGroup', ns),
      ),
      variants: {
        default: '',
        sideSheet: t(
          'Side sheet',
          'Background preview option for the side-panel profile',
          translationKey('Label.PreviewVariantSideSheet', ns),
        ),
        fullView: t(
          'Full view',
          'Background preview option for the full profile page',
          translationKey('Label.PreviewVariantFullView', ns),
        ),
      } satisfies Record<VariantId, string>,
      browserWidth: t(
        'Browser width',
        'Heading of the browser width presets in the background preview card',
        translationKey('Heading.PreviewBrowserWidth', ns),
      ),
      browserWidthHelper: t(
        'The asset may crop as the browser resizes. Preview this behavior at a few preset widths.',
        'Explains the browser width presets in the background preview card',
        translationKey('Message.PreviewBrowserWidthHelper', ns),
      ),
      browserWidths: {
        small: t(
          'Small',
          'Background preview narrow browser window preset',
          translationKey('Label.PreviewBrowserWidthSmall', ns),
        ),
        medium: t(
          'Medium',
          'Background preview medium browser window preset',
          translationKey('Label.PreviewBrowserWidthMedium', ns),
        ),
        large: t(
          'Large',
          'Background preview wide browser window preset',
          translationKey('Label.PreviewBrowserWidthLarge', ns),
        ),
      } satisfies Record<BrowserWidth, string>,
      previous: t(
        'Previous placement',
        'Accessible name of the left arrow in the background preview card',
        translationKey('Action.PreviewPrevious', ns),
      ),
      next: t(
        'Next placement',
        'Accessible name of the right arrow in the background preview card',
        translationKey('Action.PreviewNext', ns),
      ),
      position: (current: number, total: number) =>
        t(
          '{current} of {total}',
          'Screen reader position in the background preview carousel, for example "2 of 4"',
          translationKey('Label.PreviewPosition', ns),
          { current: String(current), total: String(total) },
        ),
      imageAlt: (placement: string, device: string) =>
        t(
          '{placement} preview on {device}',
          'Alt text of a background preview image. Both parameters are already translated',
          translationKey('Label.PreviewImageAlt', ns),
          { placement, device },
        ),
    }),
    [t],
  );
};

export type AvatarBackgroundPreviewStrings = ReturnType<typeof useAvatarBackgroundPreviewStrings>;

export default useAvatarBackgroundPreviewStrings;
