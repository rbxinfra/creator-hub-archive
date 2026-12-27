import type { FunctionComponent } from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { StatusCodes } from '@rbx/core';
import { useTranslation, withTranslation } from '@rbx/intl';
import { CircularProgress } from '@rbx/ui';
import developClient, {
  ConfigureSocialLinkErrorCodes,
  type SaveSocialLinkResponse,
  type SocialLinksMetadata,
} from '@modules/clients/develop';
import gamesClient, {
  SocialLinkErrorCodes,
  SocialLinkTypes,
  type SocialLinksData,
} from '@modules/clients/games';
import tryParseResponseError from '@modules/clients/utils/tryParseResponseError';
import useCurrentGroup from '@modules/group/hooks/useCurrentGroup';
import { uninitializedUniverseId } from '@modules/miscellaneous/common';
import { EmptyGrid } from '@modules/miscellaneous/components';
import FailureView from '@modules/miscellaneous/components/FailureView/FailureView';
import { ErrorPage } from '@modules/miscellaneous/error';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { getEnumKeyByValue } from '@modules/miscellaneous/utils';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import useSocialLinksBehavior from '@modules/social-links/hooks/useSocialLinksBehavior';
import SocialLinkAgeVerificationUpsellBanner from '@modules/social-links/SocialLinkAgeVerificationUpsellBanner';
import { getSocialLinksUpsellCopy } from '@modules/social-links/utils/socialLinksVerificationUtils';
import type { SocialLinkFormType } from '../formConfiguration';
import { maxTitleLength, maxUrlLength, SocialLinkFormRules } from '../formConfiguration';
import SocialLinkConfigurationForm from './SocialLinkConfigurationForm';
import useSocialLinksContainerStyles from './SocialLinksContainer.styles';

const serverDataTransfer = (
  serverResponse: SaveSocialLinkResponse,
  rawData: SocialLinksData,
): SocialLinksData => {
  const url = rawData.url.trim();
  const formattedUrl = `https://${url.replace('www.', '').replace('https://', '')}`;
  return {
    linkId: serverResponse.id ?? rawData.linkId,
    linkType:
      Object.values(SocialLinkTypes).find(
        (type) => type.localeCompare(serverResponse.type ?? '') === 0,
      ) ?? rawData.linkType,
    url: serverResponse.url ?? formattedUrl,
    title: serverResponse.title ?? rawData.title,
  };
};

const SocialLinksContainer: FunctionComponent = () => {
  const {
    classes: { sectionStyle },
  } = useSocialLinksContainerStyles();
  const { canConfigure, gameDetails, refreshGameDetails, isLoadingGame } = useCurrentGame();
  const { translate } = useTranslation();

  const [isLinkDataReady, setIsLinkDataReady] = useState<boolean>(false);
  const [failedToGetLinkData, setFailedToGetLinkData] = useState<boolean>(false);
  const [savedLinks, setSavedLinks] = useState<SocialLinkFormType>({ socialLink: [] });
  const [socialLinksVerificationStatus, setSocialLinksVerificationStatus] = useState<number>();
  const [linkMetadata, setLinkMetadata] = useState<SocialLinksMetadata | null>(null);
  const [isUserAgeUnder13, setIsUserAgeUnder13] = useState<boolean>(false);

  const {
    data: { shouldDisableSocialLinkCreation },
    isPending: isSocialLinksBehaviorLoading,
  } = useSocialLinksBehavior();

  const { isOwner } = useCurrentGroup();

  const { title: ageVerificationUpsellTitle, description: ageVerificationUpsellDescription } =
    getSocialLinksUpsellCopy(socialLinksVerificationStatus, 'experiences', isOwner);

  const universeId = useMemo(() => gameDetails?.id ?? uninitializedUniverseId, [gameDetails?.id]);

  const getLinkMetadata = useCallback(async () => {
    try {
      const response = await developClient.getSocialLinkMetadata(universeId);
      setLinkMetadata(response);
    } catch {
      setFailedToGetLinkData(true);
    }
  }, [universeId]);

  const getLinks = useCallback(async () => {
    try {
      const response = await gamesClient.getSocialLinks(universeId);
      setSocialLinksVerificationStatus(response.socialLinksVerificationStatus);
      setSavedLinks({ socialLink: response.data });
      return { socialLink: response.data };
    } catch (e) {
      const error = await tryParseResponseError(e);
      if (error?.code === SocialLinkErrorCodes.SocialLinkNotViewableUnder12) {
        setIsUserAgeUnder13(true);
      }
      setFailedToGetLinkData(true);
      return { socialLink: [] };
    }
  }, [universeId]);

  const initializeData = useCallback(async () => {
    await Promise.all([getLinkMetadata(), getLinks()]);
    setIsLinkDataReady(true);
  }, [getLinkMetadata, getLinks]);

  const handlePageReload = useCallback(async () => {
    setIsLinkDataReady(false);
    setFailedToGetLinkData(false);
    await refreshGameDetails();
    await initializeData();
  }, [initializeData, refreshGameDetails]);

  const handleRemove = useCallback(
    async (row: SocialLinksData) => {
      if (row.linkId === null) {
        throw new Error('Bad LinkID');
      }
      return developClient.deleteSocialLink(universeId, row.linkId);
    },
    [universeId],
  );

  const handleAdd = useCallback(
    async (row: SocialLinksData) => {
      if (row.linkType === null) {
        throw new Error('Bad LinkType');
      }
      try {
        return serverDataTransfer(
          await developClient.saveSocialLink(universeId, row.linkType, row.url, row.title),
          row,
        );
      } catch (errRes) {
        const error = await tryParseResponseError(errRes);
        if (error !== null) {
          const nameOfError = getEnumKeyByValue(ConfigureSocialLinkErrorCodes, error.code);
          if (nameOfError !== null) {
            throw new Error(`Error.${nameOfError}`, { cause: errRes });
          }
        }
        throw new Error('Error.UnknownError', { cause: errRes });
      }
    },
    [universeId],
  );

  const handleUpdate = useCallback(
    async (row: SocialLinksData) => {
      if (row.linkId === null) {
        throw new Error('Bad LinkID');
      }
      if (row.linkType === null) {
        throw new Error('Bad LinkType');
      }
      try {
        return serverDataTransfer(
          await developClient.updateSocialLink(
            universeId,
            row.linkId,
            row.linkType,
            row.url.trim(),
            row.title.trim(),
          ),
          row,
        );
      } catch (errRes) {
        const error = await tryParseResponseError(errRes);
        if (error !== null) {
          const nameOfError = getEnumKeyByValue(ConfigureSocialLinkErrorCodes, error.code);
          if (nameOfError !== null) {
            throw new Error(`Error.${nameOfError}`, { cause: errRes });
          }
        }
        throw new Error('Error.UnknownError', { cause: errRes });
      }
    },
    [universeId],
  );

  useEffect(() => {
    if (universeId !== uninitializedUniverseId) {
      SocialLinkFormRules.linkType.required = translate('Label.LinkTypeCannotBeEmpty');
      SocialLinkFormRules.url.required = translate('Label.UrlCannotBeEmpty');
      SocialLinkFormRules.url.maxLength.message = translate('Label.MaxUrlLength', {
        number: maxUrlLength.toString(),
      });
      SocialLinkFormRules.title.required = translate('Label.TitleCannotBeEmpty');
      SocialLinkFormRules.title.maxLength.message = translate('Label.MaxTitleLength', {
        number: maxTitleLength.toString(),
      });
      // oxlint-disable-next-line react/set-state-in-effect -- existing asynchronous initialization updates state after fetching links
      void initializeData();
    }
  }, [initializeData, translate, universeId]);

  if (isLoadingGame || (!isLinkDataReady && !failedToGetLinkData) || isSocialLinksBehaviorLoading) {
    return (
      <EmptyGrid>
        <CircularProgress />
      </EmptyGrid>
    );
  }

  // NOTE (lguan-cn, 2022-7-26): The clients for getting the user age is not ready, showing error page for now.
  // Should hide the tab on the left navi bar once the client is ready.
  if (!canConfigure || isUserAgeUnder13) {
    return <ErrorPage errorCode={StatusCodes.FORBIDDEN} />;
  }

  if (!gameDetails || failedToGetLinkData) {
    return (
      <FailureView
        title={translate('Heading.FailedToLoadPage')}
        message={translate('Message.FailedToLoadPage')}
        buttonText={translate('Action.FailedToLoadPage')}
        onReload={handlePageReload}
      />
    );
  }

  return (
    <section className={sectionStyle}>
      {shouldDisableSocialLinkCreation && (
        <SocialLinkAgeVerificationUpsellBanner
          title={translate(ageVerificationUpsellTitle)}
          description={translate(ageVerificationUpsellDescription)}
        />
      )}

      <SocialLinkConfigurationForm
        onAdd={handleAdd}
        onSave={handleUpdate}
        onDelete={handleRemove}
        onRefetchLinks={getLinks}
        linkMetadata={linkMetadata}
        savedLinks={savedLinks}
      />
    </section>
  );
};

export default withTranslation(SocialLinksContainer, [
  TranslationNamespace.Controls,
  TranslationNamespace.SocialLinks,
  TranslationNamespace.Error,
  TranslationNamespace.SocialLinksAgeVerificationUpsell,
]);
