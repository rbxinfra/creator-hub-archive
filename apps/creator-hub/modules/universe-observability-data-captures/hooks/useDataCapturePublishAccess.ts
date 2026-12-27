import { useTranslation } from '@rbx/intl';
import type { FormattedText } from '@modules/analytics-translations/types';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useUniversePermissions } from '@modules/react-query/groups/resolvedPermissionsQueries';

/**
 * Whether the user can publish configs for the universe. Saving or deleting a data capture
 * publishes the shared config repository, so the creator-configs API refuses it without publish
 * permission. A failed lookup is reported separately, so callers can offer a retry instead of
 * telling the user they lack permission.
 */
export const useDataCapturePublishAccess = (
  universeId: number,
): {
  canPublish: boolean;
  /** False until the lookup has returned once. A later failed refetch keeps the previous data. */
  hasData: boolean;
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
} => {
  const { data, isLoading, isError, refetch } = useUniversePermissions(universeId);
  return {
    canPublish: data?.canPublish === true,
    hasData: data !== undefined,
    isLoading,
    isError,
    refetch: () => {
      void refetch();
    },
  };
};

/** The lookup failed before it ever returned, so a disabled control is not a permission denial. */
export const isDataCapturePublishLookupFailed = (access: {
  hasData: boolean;
  isError: boolean;
}): boolean => access.isError && !access.hasData;

/** The lookup returned, and this user cannot publish. A failed refetch that still has data is not this. */
export const isDataCapturePublishDenied = (access: {
  canPublish: boolean;
  hasData: boolean;
  isLoading: boolean;
}): boolean => access.hasData && !access.isLoading && !access.canPublish;

/** Shown when the permission lookup failed, so the control cannot tell a denial from an outage. */
export const useDataCapturePublishLookupFailedMessage = (): FormattedText => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  return tPendingTranslation(
    'Permission check failed. Refresh the page and try again.',
    'Tooltip on the Request button when the publish-permission lookup fails, asking the creator to refresh.',
    translationKey(
      'Label.DataCapture.PermissionLookupFailed',
      TranslationNamespace.AnalyticsObservability,
    ),
  );
};

/** The reason shown on a control that is disabled without publish permission. */
export const useDataCapturePublishDeniedMessage = (): FormattedText => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  return tPendingTranslation(
    "You don't have permission to edit data capture requests.",
    'Tooltip or description on the create, edit, and delete data capture request actions when the user lacks permission to publish configs for the experience.',
    translationKey(
      'Label.DataCapture.NoPermissionToEdit',
      TranslationNamespace.AnalyticsObservability,
    ),
  );
};
