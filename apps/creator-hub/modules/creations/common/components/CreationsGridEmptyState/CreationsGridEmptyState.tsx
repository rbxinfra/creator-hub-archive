import type { FunctionComponent } from 'react';
import React, { useMemo } from 'react';
import { useTranslation } from '@rbx/intl';
import { Link, makeStyles } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import AssetCreationEntryway from '@modules/asset-creation/components/AssetCreationEntryway';
import { isCreateAssetAvailable } from '@modules/asset-creation/constants/AssetTypeConstants';
import useCurrentGroup from '@modules/group/hooks/useCurrentGroup';
import { Asset, Item, assetTypeToItemType } from '@modules/miscellaneous/common';
import type Look from '@modules/miscellaneous/common/enums/Look';
import EmptyState from '@modules/miscellaneous/components/EmptyState/EmptyState';
import { Flex } from '@modules/miscellaneous/components/Flex';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import getEmptyStateProps from './assetConstants';

type TCreationsGridEmptyStateProps = {
  assetType: Asset;
  lookType?: Look;
  children?: React.ReactNode;
  hideAssetCreationEntryway?: boolean;
  preserveUploadAssetCta?: boolean;
};

const useStyles = makeStyles()((theme) => ({
  emptyStateContainer: {
    width: '100%',
  },
  withBorder: {
    ...theme.border.radius.medium,
    border: `1px solid ${theme.palette.components.divider}`,
  },
}));

const CreationsGridEmptyState: FunctionComponent<
  React.PropsWithChildren<TCreationsGridEmptyStateProps>
> = ({
  assetType,
  lookType,
  children,
  hideAssetCreationEntryway = false,
  preserveUploadAssetCta = false,
}) => {
  const intl = useTranslation();
  const { translate, translateHTML } = intl;
  const { tPendingTranslation } = useTranslationWrapper(intl);
  const { group, permissions } = useCurrentGroup();

  const {
    classes: { emptyStateContainer, withBorder },

    cx,
  } = useStyles();

  const emptyStateProps = getEmptyStateProps(assetType, lookType);

  const title =
    assetType === Asset.Voice
      ? tPendingTranslation(
          'Create Voices',
          'Empty state heading shown when a creator has no Voice assets.',
          translationKey('Label.EmptyStateVoices', TranslationNamespace.Creations),
        )
      : translate(emptyStateProps.title);

  const description =
    assetType === Asset.Voice
      ? tPendingTranslation(
          'Create custom Voices in Studio to use in your creations.',
          'Empty state description shown when a creator has no Voice assets.',
          translationKey('Description.EmptyStateVoices', TranslationNamespace.Creations),
        )
      : emptyStateProps.linkHref
        ? translateHTML(emptyStateProps.description, [
            {
              opening: 'linkStart',
              closing: 'linkEnd',
              content(chunks) {
                return <Link href={emptyStateProps.linkHref}>{chunks}</Link>;
              },
            },
          ])
        : translate(emptyStateProps.description);

  const canCreateAsset = useMemo(() => {
    const hasFileUpload = isCreateAssetAvailable(assetType);
    const itemType = assetTypeToItemType[assetType];

    if (itemType === Item.LibraryAsset && group != null) {
      // Library assets, within groups, are only available to users with the correct permissions
      return hasFileUpload && permissions?.canCreateDevelopmentItems;
    }

    // User assets or non-library group assets are always creatable if hasFileUpload
    return hasFileUpload;
  }, [assetType, group, permissions?.canCreateDevelopmentItems]);
  const showAssetCreationEntryway = canCreateAsset && !hideAssetCreationEntryway;

  return (
    <Flex
      flexDirection='column'
      justifyContent='center'
      alignItems='center'
      classes={{
        root: cx(emptyStateContainer, {
          [withBorder]: !showAssetCreationEntryway,
        }),
      }}>
      <EmptyState
        key={emptyStateProps.description}
        size='small'
        {...emptyStateProps}
        title={title}
        description={description}>
        {children}
      </EmptyState>
      {showAssetCreationEntryway && (
        <AssetCreationEntryway
          containerHasData={() => false}
          assetType={assetType}
          preserveUploadAssetCta={preserveUploadAssetCta}
        />
      )}
    </Flex>
  );
};

export default CreationsGridEmptyState;
