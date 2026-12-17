import type { FunctionComponent } from 'react';
import React, { useCallback, useContext, useEffect, useMemo, useRef } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/router';
import { SearchCreatorType } from '@rbx/client-universes-api/v1';
import { buildBreadcrumb, buildTitle, HubMeta } from '@rbx/creator-hub-history';
import { ProgressCircle } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { Grid } from '@rbx/ui';
import {
  AgeVerificationUpsellBanner,
  AgeVerificationUpsellPage,
} from '@modules/age-verification-upsell/components/AgeVerificationUpsellBanner';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import type { TGroup, TUser } from '@modules/authentication/types';
import { Asset } from '@modules/miscellaneous/common';
import LoadError from '@modules/miscellaneous/error/LoadError';
import { useQueryParams } from '@modules/miscellaneous/hooks';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import { readQueryValue } from '@modules/miscellaneous/utils/queryToString';
import { useGroups } from '@modules/providers/groups/GroupsProvider';
import PlusGrantLapseBanner from '@modules/roblox-plus/components/PlusGrantLapseBanner';
import ToolboxServiceApiRoot from '@modules/toolboxService/ToolboxServiceApiProvider';
import useTaxonomyCategories from '../../avatarItem/hooks/useTaxonomyCategories';
import { isAvatarItemsTab } from '../../avatarItem/utils/avatarItemsTabs';
import {
  getLegacyAvatarItemsTab,
  mapLegacyAvatarItemsTab,
} from '../../avatarItem/utils/legacyAvatarItemsUrlUtils';
import {
  ALL_ASSET_TYPES_L1_KEY,
  AVATAR_ITEMS_ACTIVE_TAB,
  buildTaxonomyActiveTab,
  getTaxonomyHostAsset,
  isRecentsActiveTab,
  isTaxonomyActiveTab,
} from '../../avatarItem/utils/taxonomyRoutingUtils';
import CreatorContextResolutionContext from '../../common/contexts/CreatorContextResolutionContext';
import useCreationsFilters from '../../common/hooks/useCreationsFilters';
import type { TCreationsQuery } from '../../common/utils/creationsSectionRoutes';
import {
  buildCreationsUrl,
  CreationsSection,
  creationsSectionPaths,
  getCreationsSectionDefaultActiveTab,
  getCreationsSectionDefaultQuery,
  getCreationsSectionForActiveTab,
} from '../../common/utils/creationsSectionRoutes';
import { isDevelopmentItemAsset } from '../../contentManager/developmentItems/developmentItemsInventoryUtils';
import { isPrimitiveAssetType } from '../../developerItem/primitives/types';
import menuItems from '../../menu/constants/MenuConstants';
import CreationsIANavigationControls from '../../menu/containers/CreationsIANavigationControls';
import creationsMenuManager from '../../menu/implementations/CreationsMenuManager';
import type MenuState from '../../menu/interfaces/MenuState';
import MomentsCreationsPanel from '../../moments/components/MomentsCreationsPanel';
import useMomentsGate from '../../moments/hooks/useMomentsGate';
import useShowcasesGate from '../../showcase/hooks/useShowcasesGate';
import useCreationsStyles from '../components/Creations.styles';
import useTextDocumentGate from '../hooks/useTextDocumentGate';
import useVoiceAssetGate from '../hooks/useVoiceAssetGate';

const AvatarItemsGridContainer = dynamic(
  () => import('../../avatarItem/containers/AvatarItemsGridContainer'),
  { ssr: false },
);
const AnimationListContainer = dynamic(
  () => import('../../developerItem/animations/list/AnimationListContainer'),
  { ssr: false },
);
const DecalGridContainer = dynamic(
  () => import('../../developerItem/decals/list/DecalGridContainer'),
  { ssr: false },
);
const MediaListContainer = dynamic(
  () => import('../../developerItem/media/list/MediaListContainer'),
  { ssr: false },
);
const MeshPartGridContainer = dynamic(
  () => import('../../developerItem/meshParts/list/MeshPartGridContainer'),
  { ssr: false },
);
const ModelGridContainer = dynamic(
  () => import('../../developerItem/models/list/ModelGridContainer'),
  { ssr: false },
);
const PluginGridContainer = dynamic(
  () => import('../../developerItem/plugins/list/PluginGridContainer'),
  { ssr: false },
);
const ShowcasesPanel = dynamic(() => import('../../showcase/containers/ShowcasesPanel'), {
  ssr: false,
});
const PrimitiveGridContainer = dynamic(
  () => import('../../developerItem/primitives/list/PrimitiveGridContainer'),
  { ssr: false },
);
const ShareLinkContainer = dynamic(
  () => import('@modules/share-links/components/ShareLinkContainer'),
  { ssr: false },
);
const CreationsGridContainer = dynamic(() => import('./CreationsGridContainer'), { ssr: false });
const DevelopmentItemsInventory = dynamic(
  () => import('../../contentManager/developmentItems/DevelopmentItemsInventory'),
  { ssr: false },
);
const UniversalAccessRequestsView = dynamic(
  () => import('../../assetAccessRequests/components/UniversalAccessRequestsView'),
  { ssr: false },
);

export interface CreationsContainerProps {
  /** The Creations section whose page is rendering this container. */
  creationsSection?: CreationsSection;
  currentGroup: TGroup | null;
  currentUser: TUser | null;
}

function parseActiveTabQueryParam(value: string | string[] | undefined | null): Asset {
  const raw = readQueryValue(value);
  if (raw === undefined) {
    return Asset.MyExperiences;
  }
  if (isValidEnumValue(Asset, raw)) {
    return raw;
  }
  return Asset.MyExperiences;
}

const CreationsContainer: FunctionComponent<React.PropsWithChildren<CreationsContainerProps>> = ({
  creationsSection = CreationsSection.Experiences,
  currentGroup,
  currentUser,
}) => {
  const router = useRouter();
  const [rawQuery, setQueryParams] = useQueryParams(['activeTab', 'filterIndex']);
  const isVoiceAssetEnabled = useVoiceAssetGate();
  // Share Links, Moments, and Requests need no tab in the URL; their page alone selects them.
  const query = useMemo(
    () => ({
      ...rawQuery,
      activeTab: rawQuery.activeTab ?? getCreationsSectionDefaultActiveTab(creationsSection),
    }),
    [rawQuery, creationsSection],
  );

  // A link can name a tab that lives in another section, such as an older
  // `/dashboard/creations?activeTab=Model` bookmark. Send it to that section's page, keeping the
  // query. A bare Avatar Items or Development Items URL is filled in with its default tab, which
  // those views read straight from the URL.
  const activeTabSection = getCreationsSectionForActiveTab(rawQuery.activeTab);
  const redirectTarget = useMemo(() => {
    if (activeTabSection !== undefined && activeTabSection !== creationsSection) {
      return { pathname: creationsSectionPaths[activeTabSection], query: router.query };
    }
    if (readQueryValue(rawQuery.activeTab) === Asset.Voice && isVoiceAssetEnabled === false) {
      // Replace the disabled bookmark before mounting inventory so Back can leave and Models
      // never requests a page with a Voice cursor.
      const fallbackQuery = { ...router.query };
      fallbackQuery.activeTab = getCreationsSectionDefaultActiveTab(creationsSection);
      delete fallbackQuery.filterIndex;
      delete fallbackQuery.inventoryPage;
      delete fallbackQuery.inventoryPageToken;
      return { pathname: creationsSectionPaths[creationsSection], query: fallbackQuery };
    }
    const defaultQuery = getCreationsSectionDefaultQuery(creationsSection);
    if (rawQuery.activeTab == null && defaultQuery.activeTab !== undefined) {
      return {
        pathname: creationsSectionPaths[creationsSection],
        query: { ...defaultQuery, ...router.query },
      };
    }
    return undefined;
  }, [activeTabSection, rawQuery.activeTab, router.query, creationsSection, isVoiceAssetEnabled]);
  const isRedirecting = redirectTarget !== undefined;

  useEffect(() => {
    if (redirectTarget) {
      void router.replace(redirectTarget);
    }
  }, [redirectTarget, router]);

  /**
   * Opens a tab. Tabs in this section only update the query; a tab in another section opens that
   * section's page, carrying the active group but not this section's filters.
   */
  const navigateToTab = useCallback(
    (params: { activeTab: string; filterIndex?: number }) => {
      const targetSection = getCreationsSectionForActiveTab(params.activeTab) ?? creationsSection;
      if (targetSection === creationsSection) {
        setQueryParams(params);
        return;
      }
      const groupId = readQueryValue(router.query.groupId);
      void router.push(buildCreationsUrl({ ...params, groupId } satisfies TCreationsQuery));
    },
    [router, creationsSection, setQueryParams],
  );
  const { resetAllFilters } = useCreationsFilters();
  const { isFetched: areGroupsReady } = useGroups();
  const { isResolving: isResolvingCreatorContext } = useContext(CreatorContextResolutionContext);
  const isMomentsTabEnabled = useMomentsGate();
  const isTextDocumentEnabled = useTextDocumentGate();
  const isShowcasesEnabled = useShowcasesGate();
  const intl = useTranslation();
  const { translate, ready: areTranslationsReady } = intl;
  const { tPendingTranslation } = useTranslationWrapper(intl);
  const previousAssetTypeRef = useRef<Asset | undefined>(undefined);

  const filteredTypes = useMemo(() => {
    const filteredResult: Asset[] = [];
    if (process.env.buildTarget === 'luobu') {
      filteredResult.push(Asset.TShirt, Asset.Shirt, Asset.Pants);
    }

    return filteredResult;
  }, []);

  const isTaxonomyTab = isTaxonomyActiveTab(query.activeTab);
  // A pre-taxonomy item-type tab (e.g. `activeTab=TShirtAccessory&filterIndex=2`) from a bookmark
  // or an older link. It is redirected to the equivalent category once the tree loads.
  const legacyAvatarItemsTab = getLegacyAvatarItemsTab(query.activeTab);
  // Recents and legacy item-type tabs resolve through the host tab like a taxonomy tab does until
  // they are redirected. Otherwise Recents parses as an unknown tab and the menu rewrites the URL
  // back to My Experiences, and a legacy tab is validated (and possibly rewritten) on its own.
  const isHostedTab =
    isTaxonomyTab || isRecentsActiveTab(query.activeTab) || legacyAvatarItemsTab !== undefined;

  const menuState = useMemo(() => {
    return creationsMenuManager.getMenuState(
      isHostedTab
        ? getTaxonomyHostAsset(query.activeTab)
        : parseActiveTabQueryParam(query.activeTab),
      filteredTypes,
    );
  }, [query.activeTab, filteredTypes, isHostedTab]);

  // Recents no longer has its own tab — it is the first option of the All Asset Types folder
  // dropdown. Migrate any legacy `?activeTab=Recents` deep link there at filterIndex 0 so it
  // resolves to Recents.
  useEffect(() => {
    if (!isRedirecting && isRecentsActiveTab(query.activeTab)) {
      setQueryParams({ activeTab: buildTaxonomyActiveTab(ALL_ASSET_TYPES_L1_KEY), filterIndex: 0 });
    }
  }, [isRedirecting, query.activeTab, setQueryParams]);

  // Replaces rather than pushes, so Back does not return to the legacy URL and redirect again.
  const {
    categories: taxonomyCategories,
    isLoading: areTaxonomyCategoriesLoading,
    isError: hasTaxonomyLoadFailed,
    refetch: refetchTaxonomyCategories,
  } = useTaxonomyCategories(legacyAvatarItemsTab !== undefined);
  useEffect(() => {
    // Without the tree every legacy URL would map to the default tab, so a failed load keeps
    // the URL and offers a reload rather than losing what it pointed at.
    if (
      isRedirecting ||
      legacyAvatarItemsTab === undefined ||
      areTaxonomyCategoriesLoading ||
      hasTaxonomyLoadFailed
    ) {
      return;
    }
    const filterIndex = readQueryValue(query.filterIndex);
    setQueryParams(
      mapLegacyAvatarItemsTab(
        legacyAvatarItemsTab,
        filterIndex === undefined ? undefined : Number(filterIndex),
        taxonomyCategories,
      ),
      { skipHistory: true },
    );
  }, [
    legacyAvatarItemsTab,
    areTaxonomyCategoriesLoading,
    hasTaxonomyLoadFailed,
    taxonomyCategories,
    query.filterIndex,
    isRedirecting,
    setQueryParams,
  ]);

  const filteredMenuItems = useMemo(
    () => menuItems.filter((item) => !filteredTypes.includes(item.type)),
    [filteredTypes],
  );

  const {
    classes: { section, container },
  } = useCreationsStyles();

  const onMenuStateChange = useCallback(
    (state: MenuState) => {
      if (menuState.menuItem === state.menuItem && menuState.submenuItem === state.submenuItem) {
        // No update if the menu states are equivalent
        return;
      }
      const nextAssetType = creationsMenuManager.getAssetType(state);
      // Entering Avatar Items opens the default tab (All Asset Types) rather than its first menu entry.
      if (menuState.menuItem !== state.menuItem && isAvatarItemsTab(nextAssetType)) {
        navigateToTab({ activeTab: AVATAR_ITEMS_ACTIVE_TAB, filterIndex: 0 });
        return;
      }
      navigateToTab({ activeTab: nextAssetType, filterIndex: undefined });
    },
    [menuState.menuItem, menuState.submenuItem, navigateToTab],
  );

  const validatedMenuState = useMemo(() => {
    const activeTab = parseActiveTabQueryParam(query.activeTab);

    // Hold the current state while a tab's gate is still resolving, so a deep link
    // into that tab is not redirected away before we know whether it is allowed.
    const isGateResolvingForActiveTab =
      (isMomentsTabEnabled === undefined && activeTab === Asset.Moments) ||
      (isShowcasesEnabled === undefined && activeTab === Asset.Showcase);

    // Leave the URL alone while the page is being swapped for the right section's.
    if (isGateResolvingForActiveTab || isRedirecting) {
      return menuState;
    }

    const isOnTextDocumentTab = activeTab === Asset.TextDocument;
    if (isTextDocumentEnabled === undefined && isOnTextDocumentTab) {
      return menuState;
    }

    const isOnVoiceTab = activeTab === Asset.Voice;
    if (isVoiceAssetEnabled === undefined && isOnVoiceTab) {
      return menuState;
    }

    /* getValidMenuState returns the current menu state if it is valid,
       and the next closest menu state if it is not */
    const validMenuState = creationsMenuManager.getValidMenuState(
      filteredMenuItems,
      menuState,
      currentGroup,
      undefined,
      undefined,
      isMomentsTabEnabled,
      isShowcasesEnabled,
      isTextDocumentEnabled,
      isVoiceAssetEnabled,
    );

    if (validMenuState !== menuState) {
      // Keep the taxonomy activeTab intact; it intentionally carries no asset type.
      if (!isTaxonomyTab) {
        const validAssetType = creationsMenuManager.getAssetType(validMenuState);
        // Avatar Items' menu entries are item-type tabs that would only redirect again.
        navigateToTab(
          isAvatarItemsTab(validAssetType)
            ? { activeTab: AVATAR_ITEMS_ACTIVE_TAB, filterIndex: 0 }
            : { activeTab: validAssetType, filterIndex: undefined },
        );
      }
      return validMenuState;
    }
    return menuState;
  }, [
    filteredMenuItems,
    menuState,
    isTaxonomyTab,
    query.activeTab,
    currentGroup,
    isMomentsTabEnabled,
    isTextDocumentEnabled,
    isVoiceAssetEnabled,
    isShowcasesEnabled,
    isRedirecting,
    navigateToTab,
  ]);

  const assetType = useMemo(() => {
    return creationsMenuManager.getAssetType(validatedMenuState);
  }, [validatedMenuState]);

  useEffect(() => {
    if (previousAssetTypeRef.current === undefined) {
      previousAssetTypeRef.current = assetType;
      return;
    }

    const previousAssetType = previousAssetTypeRef.current;
    if (previousAssetType !== assetType) {
      previousAssetTypeRef.current = assetType;
      // Both sides need the gated asset-type flags. Without them the helper reads a gated type as
      // "not a development item", so moving between it and another development item tab looked like
      // leaving the consolidated flow and cleared the shared Archived filter.
      const isConsolidatedDevelopmentItemChange =
        isDevelopmentItemAsset(previousAssetType, isTextDocumentEnabled, isVoiceAssetEnabled) &&
        isDevelopmentItemAsset(assetType, isTextDocumentEnabled, isVoiceAssetEnabled);
      if (!isConsolidatedDevelopmentItemChange) {
        resetAllFilters();
      }
    }
  }, [assetType, isTextDocumentEnabled, isVoiceAssetEnabled, resetAllFilters]);

  const showDevelopmentItemsInventory = isDevelopmentItemAsset(
    assetType,
    isTextDocumentEnabled,
    isVoiceAssetEnabled,
  );

  const assetsGridContainer = useMemo(() => {
    if (showDevelopmentItemsInventory) {
      return (
        <DevelopmentItemsInventory
          groupId={currentGroup?.id}
          useTabNavigationSpacing={false}
          userId={currentUser?.id}
        />
      );
    }
    if (assetType === Asset.Decal) {
      return <DecalGridContainer groupId={currentGroup?.id} />;
    }
    if (assetType === Asset.Animation) {
      return <AnimationListContainer groupId={currentGroup?.id} />;
    }
    if (assetType === Asset.Audio || assetType === Asset.Video) {
      return <MediaListContainer mediaAssetType={assetType} groupId={currentGroup?.id} />;
    }
    if (assetType === Asset.Plugin) {
      return <PluginGridContainer groupId={currentGroup?.id} />;
    }
    if (assetType === Asset.Model) {
      return <ModelGridContainer groupId={currentGroup?.id} />;
    }
    if (assetType === Asset.MeshPart) {
      return <MeshPartGridContainer groupId={currentGroup?.id} />;
    }
    // Text documents and voices are served by the consolidated branch above once their gates
    // resolve true, and with a gate resolved false the menu validation redirects to an enabled tab.
    // The only way here is a deep link while the gate is still resolving, so wait rather than
    // render another surface.
    if (assetType === Asset.TextDocument || assetType === Asset.Voice) {
      return (
        <div className='flex justify-center items-center padding-y-xxlarge'>
          <ProgressCircle
            ariaLabel={translate('Label.Loading')}
            size='Large'
            variant='Indeterminate'
          />
        </div>
      );
    }
    if (assetType === Asset.ShareLink) {
      return <ShareLinkContainer />;
    }
    if (assetType === Asset.Moments) {
      return <MomentsCreationsPanel />;
    }
    if (assetType === Asset.AssetPermissionRequests) {
      return <UniversalAccessRequestsView />;
    }
    if (assetType === Asset.Showcase) {
      return <ShowcasesPanel groupId={currentGroup?.id} />;
    }
    // Only the taxonomy host tab and the folder-backed All tab reach here: legacy item-type tabs are
    // redirected before anything renders.
    if (isAvatarItemsTab(assetType)) {
      return <AvatarItemsGridContainer assetType={assetType} groupId={currentGroup?.id} />;
    }
    if (isPrimitiveAssetType(assetType)) {
      return <PrimitiveGridContainer primitiveAssetType={assetType} groupId={currentGroup?.id} />;
    }

    return (
      <CreationsGridContainer
        assetType={assetType}
        creatorType={currentGroup?.id ? SearchCreatorType.Group : SearchCreatorType.User}
        creatorTargetId={currentGroup?.id ?? currentUser?.id ?? 0}
        isTelemetryReady={
          areGroupsReady &&
          areTranslationsReady &&
          !isResolvingCreatorContext &&
          currentUser?.id !== undefined &&
          parseActiveTabQueryParam(query.activeTab) === assetType
        }
      />
    );
  }, [
    assetType,
    currentGroup?.id,
    currentUser?.id,
    showDevelopmentItemsInventory,
    translate,
    areGroupsReady,
    areTranslationsReady,
    isResolvingCreatorContext,
    query.activeTab,
  ]);

  const submenuTitle = validatedMenuState.submenuItem
    ? validatedMenuState.submenuItem.type === Asset.Voice
      ? tPendingTranslation(
          'Voices',
          'Plural label for Voice assets in Development Items.',
          translationKey('Label.Voices', TranslationNamespace.AssetTypes),
        )
      : translate(validatedMenuState.submenuItem.nameKey)
    : undefined;

  return (
    <ToolboxServiceApiRoot>
      <HubMeta
        title={buildTitle(submenuTitle ?? translate(validatedMenuState.menuItem.nameKey))}
        breadcrumb={buildBreadcrumb(
          translate('Heading.Creations'),
          translate(validatedMenuState.menuItem.nameKey),
          submenuTitle,
        )}
      />
      <section className={section}>
        <Grid container direction='column' className={container}>
          <PlusGrantLapseBanner />
          <AgeVerificationUpsellBanner trackingPage={AgeVerificationUpsellPage.Creations} />
          {/* Until the redirect lands, the host tab would show chips and items for a selection the
              URL did not ask for, so wait rather than flash them. The same goes for a link that is
              being moved to another section's page. */}
          {legacyAvatarItemsTab !== undefined && hasTaxonomyLoadFailed && !isRedirecting ? (
            <LoadError onReload={refetchTaxonomyCategories} />
          ) : legacyAvatarItemsTab !== undefined || isRedirecting ? (
            <div className='flex justify-center items-center padding-y-xxlarge'>
              <ProgressCircle
                ariaLabel={translate('Label.Loading')}
                size='Large'
                variant='Indeterminate'
              />
            </div>
          ) : (
            <>
              {!showDevelopmentItemsInventory && (
                <CreationsIANavigationControls
                  menuState={validatedMenuState}
                  onMenuStateChange={onMenuStateChange}
                  group={currentGroup}
                />
              )}
              {assetsGridContainer}
            </>
          )}
        </Grid>
      </section>
    </ToolboxServiceApiRoot>
  );
};

export default withTranslation(CreationsContainer, [
  TranslationNamespace.AssetTypes,
  TranslationNamespace.Controls,
  TranslationNamespace.Creations,
  TranslationNamespace.Error,
  TranslationNamespace.Home,
  TranslationNamespace.Navigation,
  TranslationNamespace.ShareLinksManagement,
  TranslationNamespace.ExperienceReleases,
  // Taxonomy category names are translated from their canonical names, so the chip row and the
  // sub-selector need this namespace loaded.
  TranslationNamespace.Taxonomy,
]);
