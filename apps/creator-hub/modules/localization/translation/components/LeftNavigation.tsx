import type { FunctionComponent } from 'react';
import React, { useCallback, useMemo } from 'react';
import { useRouter } from 'next/router';
import { useTranslation, withTranslation } from '@rbx/intl';
import { CircularProgress, Divider, Grid, Typography } from '@rbx/ui';
import GameStatus from '@modules/creations/game/components/GameStatus';
import { languageTabSelectedRequestEventModel } from '@modules/eventStream/constants/eventConstants';
import { useEventTrackerProvider } from '@modules/eventStream/eventTrackerProvider';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useLeftNavigationStyles from '@modules/navigation/leftNavigation/components/LeftNavigation.styles';
import LeftNavigationMenu from '@modules/navigation/leftNavigation/components/LeftNavigationMenu';
import type { MenuItem as LeftNavigationMenuItem } from '@modules/navigation/leftNavigation/interface/menuItem';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import { contributionReportFeatureKey } from '../constants';
import useTranslationLogic from '../hooks/useTranslationLogic';
import type TranslationTarget from '../types/TranslationTarget';
import GoBackButton from './GoBackButton';

const LeftNavigation: FunctionComponent<React.PropsWithChildren> = () => {
  const { trackerClient } = useEventTrackerProvider();
  const router = useRouter();
  const { translate } = useTranslation();
  const { gameDetails } = useCurrentGame();
  const {
    userRoles,
    roleLoading,
    sourceTranslationLanguage,
    activeTranslationTarget,
    setActiveTranslationTarget,
    supportedLanguages,
    supportedLanguageLoading,
    sourceLanguageCodeLoading,
  } = useTranslationLogic();
  const { classes: styles } = useLeftNavigationStyles();

  const activeLeftNavigationKey = useMemo(() => {
    if (router.pathname.endsWith(contributionReportFeatureKey)) {
      return contributionReportFeatureKey;
    }
    return activeTranslationTarget?.translationKey;
  }, [router, activeTranslationTarget]);

  const sourceLanguageFeatures: Array<LeftNavigationMenuItem<TranslationTarget | undefined>> =
    useMemo(() => {
      const menuItem = {
        key: sourceTranslationLanguage?.defaultLocalizationTarget.translationKey ?? '',
        title: sourceTranslationLanguage?.displayName ?? '',
        content: sourceTranslationLanguage?.defaultLocalizationTarget,
        subItems:
          sourceTranslationLanguage?.childLocalizationTargets &&
          sourceTranslationLanguage?.childLocalizationTargets.length > 0
            ? sourceTranslationLanguage.childLocalizationTargets.map((localizationTarget) => ({
                key: localizationTarget.translationKey,
                title: localizationTarget.isDefaultTarget
                  ? translate('Title.Global')
                  : localizationTarget.displayName,
                content: localizationTarget,
              }))
            : [],
      };
      return [menuItem];
    }, [sourceTranslationLanguage, translate]);

  const languageFeatures: Array<LeftNavigationMenuItem<TranslationTarget>> = useMemo(() => {
    return supportedLanguages.map((language) => {
      return {
        key: language.defaultLocalizationTarget.translationKey,
        title: language.displayName,
        content: language.defaultLocalizationTarget,
        subItems:
          language.childLocalizationTargets.length > 0
            ? [language.defaultLocalizationTarget, ...language.childLocalizationTargets].map(
                (localizationTarget) => ({
                  key: localizationTarget.translationKey,
                  title: localizationTarget.isDefaultTarget
                    ? translate('Title.Global')
                    : localizationTarget.displayName,
                  content: localizationTarget,
                }),
              )
            : [],
      };
    });
  }, [supportedLanguages, translate]);

  const fileFeatures: Array<LeftNavigationMenuItem> = [
    {
      key: contributionReportFeatureKey,
      title: translate('Title.ContributionReports'),
      content: null,
    },
  ];

  const gameId = gameDetails?.id;

  const handleLanguageMenuClick = useCallback(
    (item: LeftNavigationMenuItem<TranslationTarget | undefined>) => {
      const newTranslationTarget = item.content;
      if (!newTranslationTarget) {
        return;
      }
      trackerClient.sendEvent(
        languageTabSelectedRequestEventModel(
          gameId ?? null,
          activeTranslationTarget?.translationKey ?? null,
          newTranslationTarget.translationKey,
        ),
      );
      setActiveTranslationTarget(newTranslationTarget);
    },
    [activeTranslationTarget?.translationKey, gameId, setActiveTranslationTarget, trackerClient],
  );

  const handleFileFeatureClick = useCallback(
    async (item: LeftNavigationMenuItem) => {
      if (!gameId) {
        return;
      }
      await router.push({
        pathname: `/dashboard/creations/experiences/[id]/localization/${item.key}`,
        query: {
          id: gameId,
        },
      });
    },
    [gameId, router],
  );

  const defaultExpandedKey = useMemo(() => {
    const selectedSubitem = languageFeatures.find(
      (item) =>
        typeof item.subItems !== 'undefined' &&
        item.subItems.find((subitem) => subitem.key === activeLeftNavigationKey),
    );
    if (typeof selectedSubitem !== 'undefined') {
      return selectedSubitem.title;
    }
    return undefined;
  }, [languageFeatures, activeLeftNavigationKey]);

  return (
    <>
      <Grid item container direction='column'>
        {roleLoading && gameId ? (
          <CircularProgress color='secondary' />
        ) : (
          <GoBackButton userRoles={userRoles} gameId={gameId || null} />
        )}
        <Typography className={styles.sidebarHeaderText} variant='overline'>
          {translate('Heading.Experience')}
        </Typography>
        <GameStatus />
        <Divider className={styles.divider} />
      </Grid>
      <Grid item container direction='column'>
        {supportedLanguageLoading || sourceLanguageCodeLoading ? (
          <Grid className={styles.loader}>
            <CircularProgress color='secondary' />
          </Grid>
        ) : (
          <>
            {sourceTranslationLanguage?.childLocalizationTargets &&
              sourceTranslationLanguage?.childLocalizationTargets.length > 1 && (
                <LeftNavigationMenu
                  header={translate('Title.SourceLanguage')}
                  onSelectItem={handleLanguageMenuClick}
                  activeKey={activeLeftNavigationKey}
                  items={sourceLanguageFeatures}
                  defaultExpanded={defaultExpandedKey ? [defaultExpandedKey] : undefined}
                />
              )}

            <LeftNavigationMenu
              header={translate('Title.TargetLanguages')}
              onSelectItem={handleLanguageMenuClick}
              activeKey={activeLeftNavigationKey}
              items={languageFeatures}
              defaultExpanded={defaultExpandedKey ? [defaultExpandedKey] : undefined}
            />
            <LeftNavigationMenu
              header={translate('Title.Files')}
              onSelectItem={handleFileFeatureClick}
              items={fileFeatures}
              activeKey={activeLeftNavigationKey}
              defaultExpanded={defaultExpandedKey ? [defaultExpandedKey] : undefined}
            />
          </>
        )}
      </Grid>
    </>
  );
};

export default withTranslation(LeftNavigation, [
  TranslationNamespace.Creations,
  TranslationNamespace.GameTranslation,
  TranslationNamespace.Navigation,
  TranslationNamespace.GameStringTranslation,
]);
