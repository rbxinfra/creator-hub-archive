import { useCallback, useMemo, type FunctionComponent } from 'react';
import { Button, ProgressCircle } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { useAuthentication } from '@modules/authentication/providers';
import useCurrentGroupPermissions from '@modules/group/hooks/useCurrentGroup';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import ImportQueue from '../../../manager/prototype/components/ImportQueue';
import { ImportProvider, useImport } from '../../../manager/prototype/ImportContext';
import type { ImportQueuePersistenceOwner } from '../../../manager/prototype/importQueuePersistence';
import type {
  InventoryScope,
  SupportedImportableFileType,
} from '../../../manager/prototype/importStore';
import { developmentItemsBulkUploadAnalytics } from '../developmentItemsAnalytics';

export type DevelopmentItemsBulkUploadProps = {
  /** Narrows the file types the importer accepts. All supported types when omitted. */
  allowedFileTypes?: readonly SupportedImportableFileType[];
  groupId?: number;
  /** Called with each asset ID uploaded from this opener. See `OpenImporterOptions.onAssetUploaded`. */
  onAssetUploaded?: (assetId: number) => void;
  onUploadComplete: () => void;
  userId?: number;
};

const DevelopmentItemsBulkUploadTrigger: FunctionComponent<DevelopmentItemsBulkUploadProps> = ({
  allowedFileTypes,
  groupId,
  onAssetUploaded,
  onUploadComplete,
  userId,
}) => {
  const intl = useTranslation();
  const { tPendingTranslation } = useTranslationWrapper(intl);
  const { importInProgress, openImporter } = useImport();
  const { user } = useAuthentication();
  const currentGroup = useCurrentGroup();
  const uploadAssetLabel = tPendingTranslation(
    'Upload assets',
    'Upload assets bulk action button',
    translationKey('Action.DevelopmentItems.UploadAssets', TranslationNamespace.Creations),
  );
  const uploadingLabel = tPendingTranslation(
    'Uploading',
    'Button text when Import is actively uploading',
    translationKey('Action.DevelopmentItems.Uploading', TranslationNamespace.Creations),
  );
  const groupInventoryLabel = tPendingTranslation(
    'Group Inventory',
    'Destination label for a group-owned bulk asset upload.',
    translationKey('Label.BulkUpload.Destination.GroupInventory', TranslationNamespace.Creations),
  );
  const myInventoryLabel = tPendingTranslation(
    'My Inventory',
    'Destination label for a user-owned bulk asset upload.',
    translationKey('Label.BulkUpload.Destination.MyInventory', TranslationNamespace.Creations),
  );
  const inventoryScope = useMemo<InventoryScope | undefined>(() => {
    if (groupId != null) {
      return {
        ownerType: 'groups',
        ownerId: groupId,
        ownerName: currentGroup?.name ?? groupInventoryLabel,
        groupId,
      };
    }
    if (userId != null) {
      return {
        ownerType: 'users',
        ownerId: userId,
        ownerName: user?.name ?? myInventoryLabel,
      };
    }
    return undefined;
  }, [currentGroup?.name, groupId, groupInventoryLabel, myInventoryLabel, user?.name, userId]);

  const handleOpenImporter = useCallback(() => {
    openImporter(inventoryScope, {
      allowedFileTypes,
      onAssetUploaded,
      onImportComplete: onUploadComplete,
    });
  }, [allowedFileTypes, inventoryScope, onAssetUploaded, onUploadComplete, openImporter]);

  return (
    <>
      <Button
        variant='Emphasis'
        size='Medium'
        isDisabled={inventoryScope == null}
        onClick={handleOpenImporter}>
        {importInProgress ? (
          <span className='flex items-center gap-small'>
            <ProgressCircle
              variant='Indeterminate'
              size='Small'
              ariaLabel={uploadingLabel}
              aria-hidden
            />
            <span>{uploadingLabel}</span>
          </span>
        ) : (
          uploadAssetLabel
        )}
      </Button>
      <ImportQueue />
    </>
  );
};

export const DevelopmentItemsBulkUpload: FunctionComponent<DevelopmentItemsBulkUploadProps> = (
  props,
) => {
  const { groupId, userId } = props;
  const { permissions } = useCurrentGroupPermissions();
  const inventoryOwnerKey = groupId == null ? `user-${userId ?? 0}` : `group-${groupId}`;
  const persistenceOwner = useMemo<ImportQueuePersistenceOwner | undefined>(
    () =>
      groupId != null
        ? { ownerId: groupId, ownerType: 'groups' }
        : userId != null
          ? { ownerId: userId, ownerType: 'users' }
          : undefined,
    [groupId, userId],
  );

  if (groupId != null && !permissions?.canCreateDevelopmentItems) {
    return null;
  }

  return (
    <ImportProvider
      key={inventoryOwnerKey}
      analytics={developmentItemsBulkUploadAnalytics}
      persistenceOwner={persistenceOwner}>
      <DevelopmentItemsBulkUploadTrigger {...props} />
    </ImportProvider>
  );
};
