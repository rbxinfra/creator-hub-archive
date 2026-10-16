import type { FunctionComponent } from 'react';
import { useMemo, useCallback, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from '@rbx/intl';
import { makeStyles } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { IXPLayers } from '@modules/clients/ixpExperiments';
import ItemGridContainer from '@modules/creations/common/containers/ItemGridContainer';
import {
  LicenseManagerImpressionEvent,
  useLicenseManagerLoggerLogOnce,
} from '@modules/ip/license-manager/utils/logger';
import type { CreatorType } from '@modules/miscellaneous/common';
import EmptyState from '@modules/miscellaneous/components/EmptyState/EmptyState';
import FailureView from '@modules/miscellaneous/components/FailureView/FailureView';
import { Flex } from '@modules/miscellaneous/components/Flex';
import useIXPParameters from '@modules/miscellaneous/hooks/useIXPParameters';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useLogCreatorLicenseRequestFailure } from '../hooks/useLogCreatorLicenseRequestFailure';
import {
  CreatorLicenseRequestFailureOperation,
  CreatorLicenseRequestFailureStep,
  LicenseRequestDependencyError,
} from '../utils/creatorLicenseRequestFailure';
import type { ExperienceData, LoadExperiencesParameters } from '../utils/loadExperiences';
import loadExperiences from '../utils/loadExperiences';
import ExperienceCardContainer from './ExperienceCardContainer';

interface ExperienceSelectorProps {
  licenseId: string;
  creatorId: number;
  creatorType: CreatorType;
  loadPageSize?: number;
}

const useStyles = makeStyles()((theme) => ({
  borderContainer: {
    ...theme.border.radius.large,
    border: `1px solid ${theme.palette.components.divider}`,
    width: '100%',
    height: '362px',
  },
}));

/** A component that displays a step in the request license flow where the user selects an experience to apply with. */
const ExperienceSelector: FunctionComponent<ExperienceSelectorProps> = ({
  licenseId,
  creatorId,
  creatorType,
  loadPageSize,
}) => {
  const translation = useTranslation();
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const { logOnce } = useLicenseManagerLoggerLogOnce();
  const logFailure = useLogCreatorLicenseRequestFailure();
  const requestKey = `${licenseId}:${creatorType}:${creatorId}`;
  const currentRequestKeyRef = useRef(requestKey);
  const [failedRequestKey, setFailedRequestKey] = useState<string | null>(null);
  const hasLoadError = failedRequestKey === requestKey;
  useLayoutEffect(() => {
    currentRequestKeyRef.current = requestKey;
  }, [requestKey]);
  const couldNotLoadExperiencesMessage = tPendingTranslation(
    'Something went wrong while loading your experiences. Try again.',
    'Message shown when the creator license request flow cannot load experiences the creator can apply with.',
    translationKey('Message.CouldNotLoadExperiences', TranslationNamespace.Licenses),
  );
  const noExperiencesFoundTitle = tPendingTranslation(
    'No games meet the license requirements',
    'Empty-state title when a creator has no games that meet the selected license requirements.',
    translationKey('Label.NoExperiencesFound', TranslationNamespace.Licenses),
  );
  const noExperiencesFoundDescription = tPendingTranslation(
    'No games owned by the selected license owner meet the license requirements.',
    'Empty-state description when a creator has no games that meet the selected license requirements.',
    translationKey('Description.NoExperiencesFound', TranslationNamespace.Licenses),
  );
  const {
    classes: { borderContainer },
  } = useStyles();
  const {
    params: { enableAudiencesReplacement },
  } = useIXPParameters(IXPLayers.CreatorHubCreationsPermission);

  const loadItems = useCallback(
    async (parameters: LoadExperiencesParameters) => {
      const loadRequestKey = `${parameters.licenseId}:${parameters.creatorType}:${parameters.creatorId}`;
      try {
        const page = await loadExperiences(parameters);
        if (currentRequestKeyRef.current === loadRequestKey) {
          setFailedRequestKey(null);
        }
        return page;
      } catch (loadError) {
        if (currentRequestKeyRef.current === loadRequestKey) {
          setFailedRequestKey(loadRequestKey);
          logFailure(loadError, {
            step: CreatorLicenseRequestFailureStep.SelectExperience,
            operation:
              loadError instanceof LicenseRequestDependencyError
                ? loadError.operation
                : CreatorLicenseRequestFailureOperation.LoadEligibleExperiences,
            licenseId: parameters.licenseId,
            creatorId: parameters.creatorId,
            creatorType: parameters.creatorType,
          });
        }
        throw loadError;
      }
    },
    [logFailure],
  );

  const pagingParameters: LoadExperiencesParameters = useMemo(() => {
    return {
      licenseId,
      creatorId,
      creatorType,
      loadPageSize,
      enableAudiencesReplacement: enableAudiencesReplacement === true,
    };
  }, [licenseId, creatorId, creatorType, loadPageSize, enableAudiencesReplacement]);

  const updateItems = useCallback((data: ExperienceData[]) => {
    return data.map((experience) => {
      if (experience.universeId) {
        return {
          ...experience,
        };
      }
      return experience;
    });
  }, []);

  const emptyContent = useMemo(() => {
    return (
      <Flex classes={{ root: borderContainer }}>
        <EmptyState
          title={noExperiencesFoundTitle}
          description={noExperiencesFoundDescription}
          illustration='experiences'
          size='small'
        />
      </Flex>
    );
  }, [borderContainer, noExperiencesFoundDescription, noExperiencesFoundTitle]);

  const handleFirstPageLoad = useCallback(
    (isEmpty: boolean) => {
      if (isEmpty) {
        logOnce(
          LicenseManagerImpressionEvent.EmptyStateMatchesTableNoValidExperiencesForThisCreatorImpressionEvent,
        );
      }
    },
    [logOnce],
  );

  if (hasLoadError) {
    return (
      <Flex classes={{ root: borderContainer }}>
        <FailureView
          message={couldNotLoadExperiencesMessage}
          onReload={() => {
            setFailedRequestKey(null);
          }}
        />
      </Flex>
    );
  }

  return (
    <ItemGridContainer
      pagingParameters={pagingParameters}
      loadItems={loadItems}
      updateItems={updateItems}
      getItemKey={(item) => item.universeId ?? 0}
      GridItemComponent={ExperienceCardContainer}
      errorMessage={couldNotLoadExperiencesMessage}
      emptyMessage={emptyContent}
      onFirstPageLoad={handleFirstPageLoad}
      useWideIcons
    />
  );
};

export default ExperienceSelector;
