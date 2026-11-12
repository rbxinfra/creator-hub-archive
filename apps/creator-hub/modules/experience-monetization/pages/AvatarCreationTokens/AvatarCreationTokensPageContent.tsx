import type { FunctionComponent } from 'react';
import React, { useMemo, useState } from 'react';
import { AccessDeniedError } from '@rbx/creator-hub-error';
import { MenuItem, ProgressCircle } from '@rbx/foundation-ui';
import { withTranslation, useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { analyticsAvatarCreationTokensNavigationItem } from '@modules/charts-generic/constants/analyticsNavigationItems';
import { AnalyticsPageTitle } from '@modules/charts-generic/layout/AnalyticsPageTitle';
import AvatarCreationTokensPageAvatarCreationsContent from '@modules/creations/avatarCreationTokens/components/AvatarCreationsGridComponent';
import AvatarCreationTokensPageTokenContent from '@modules/creations/avatarCreationTokens/components/AvatarCreationTokensGridComponent';
import { BundleType } from '@modules/creations/avatarItem/constants/avatarItemConstants';
import { useCreationsCustomSettings } from '@modules/creations/common/implementations/creationsCustomSettings';
import { ExperienceAnalyticsTabbedPageLayout } from '@modules/experience-analytics-shared/layout/NonConfigurationBasedExperienceAnalyticsTabbedPageLayout';
import type { Asset } from '@modules/miscellaneous/common';
import { EmptyGrid } from '@modules/miscellaneous/components';
import FailureView from '@modules/miscellaneous/components/FailureView/FailureView';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import { OCAvatarCreationTokenError } from '@modules/react-query/openCloudAvatarCreationTokens/openCloudAvatarCreationTokenErrorHandler';
import { useListAvatarCreationTokens } from '@modules/react-query/openCloudAvatarCreationTokens/openCloudAvatarCreationTokensQueries';
import ItemMonetizationTabs from '../../constants/ItemMonetizationTabs';

const AvatarCreationTokensPageContent: FunctionComponent<React.PropsWithChildren> = () => {
  const { translate } = useTranslation();
  const { translate: translateFn } = useTranslationWrapper(useTranslation());
  const { isFetched } = useCreationsCustomSettings();
  const { canConfigure, isLoadingGame, gameDetails } = useCurrentGame();
  const [currToken, setCurrToken] = useState<string | undefined>(undefined);
  const [itemType, setItemType] = useState<Asset | BundleType>(BundleType.Body);
  const [isAssetType, setIsAssetType] = useState<boolean>(false);
  const queryListTokens = useListAvatarCreationTokens(gameDetails?.id, isAssetType, itemType);

  const creationsTabContent = useMemo(() => {
    if (queryListTokens.isPending) {
      return (
        <EmptyGrid>
          <ProgressCircle
            variant='Indeterminate'
            size='Medium'
            ariaLabel={translate('Label.Loading')}
          />
        </EmptyGrid>
      );
    }

    if (queryListTokens?.data === OCAvatarCreationTokenError.FailedToListAvatarCreationTokens) {
      return (
        <FailureView
          title={translate('Heading.FailedToLoadPage')}
          message={translate('Message.FailedToLoadPage')}
          buttonText={translate('Action.FailedToLoadPage')}
          onReload={queryListTokens.refetch}
        />
      );
    }

    if (
      queryListTokens?.data ===
      OCAvatarCreationTokenError.UserMissingGroupPermissionsToListAvatarCreationTokens
    ) {
      return (
        <EmptyGrid>
          <div className='text-body-large content-muted text-align-x-center'>
            {translate('Message.UserMissingGroupPermissions')}
          </div>
        </EmptyGrid>
      );
    }

    if (
      !canConfigure ||
      queryListTokens?.data === OCAvatarCreationTokenError.AccessDeniedToListAvatarCreationTokens
    ) {
      return <AccessDeniedError />;
    }

    const tokensData = queryListTokens?.data;
    if (tokensData == null || typeof tokensData !== 'object' || !('items' in tokensData)) {
      return (
        <FailureView
          title={translate('Heading.FailedToLoadPage')}
          message={translate('Message.FailedToLoadPage')}
          buttonText={translate('Action.FailedToLoadPage')}
          onReload={queryListTokens.refetch}
        />
      );
    }
    const tokens = tokensData;

    const tokenMenuItems = tokens.items.map((item) => (
      <MenuItem key={String(item.assetId)} value={String(item.assetId)} title={item.name ?? ''} />
    ));

    return (
      <div className='flex flex-col gap-xxlarge'>
        <AvatarCreationTokensPageTokenContent
          tokens={tokens}
          setItemType={setItemType}
          itemType={itemType}
          setIsAssetType={setIsAssetType}
        />
        <AvatarCreationTokensPageAvatarCreationsContent
          currToken={currToken}
          tokenMenuItems={tokenMenuItems}
          setCurrToken={setCurrToken}
          universeId={gameDetails?.id}
        />
      </div>
    );
  }, [
    canConfigure,
    currToken,
    gameDetails?.id,
    itemType,
    queryListTokens.data,
    queryListTokens.isPending,
    queryListTokens.refetch,
    translate,
  ]);

  const creationsTab = useMemo(
    () => ({
      key: ItemMonetizationTabs.Creations,
      label: translateFn(translationKey('Heading.Creations', TranslationNamespace.Navigation)),
      content: creationsTabContent,
    }),
    [translateFn, creationsTabContent],
  );

  const title = useMemo(
    () => (
      <AnalyticsPageTitle
        text={translateFn(
          translationKey('Heading.AvatarCreationTokens', TranslationNamespace.AvatarAnalytics),
        )}
      />
    ),
    [translateFn],
  );

  const orderedTabs = useMemo(() => {
    const tabs = [];
    tabs.push(creationsTab);
    return tabs;
  }, [creationsTab]);

  if (!isFetched || isLoadingGame) {
    return (
      <EmptyGrid>
        <ProgressCircle
          variant='Indeterminate'
          size='Medium'
          ariaLabel={translate('Label.Loading')}
        />
      </EmptyGrid>
    );
  }

  return (
    // oxlint-disable-next-line typescript/no-deprecated -- deprecated layout retained; migrating this page off it is tracked separately
    <ExperienceAnalyticsTabbedPageLayout
      title={title}
      description={undefined}
      controls={[]}
      tabs={orderedTabs}
      navigationItem={analyticsAvatarCreationTokensNavigationItem}
    />
  );
};

export default withTranslation(AvatarCreationTokensPageContent, [
  TranslationNamespace.Navigation,
  TranslationNamespace.Creations,
  TranslationNamespace.Error,
]);
