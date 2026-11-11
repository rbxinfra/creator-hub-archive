import type { ChangeEvent, FunctionComponent } from 'react';
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert } from '@rbx/foundation-ui';
import { Translate, useTranslation, withTranslation } from '@rbx/intl';
import {
  ConfigureUniverseErrorCode,
  ConfigureUniverseErrorTranslationKeys,
} from '../../../../Publishing/game-details/configureUniverseErrorUtils';
import type { TExperienceGenre } from '../../../../Publishing/game-details/experienceGenres';
import {
  GameDescriptionField,
  GenreField,
} from '../../../../Publishing/game-details/GameDetailsFormFields';
import useSaveGameDetailsFields, {
  getGameDetailsFieldChanges,
} from '../../../../Publishing/hooks/useSaveGameDetailsFields';
import { getExperienceGenreQueryOptions } from '../../../../queries/experienceGenreQueries';
import { PublishingOperationStatus } from '../../../../telemetry/publishingEvents';
import { getHttpStatusFallbackTranslationKey } from '../../../../utils/getHttpStatusFallbackTranslationKey';
import { MetadataStatus } from '../../../clients/experienceQuestionnaire';
import { TranslationNamespace } from '../../../constants/translationNamespaces';
import useLoadFailure from '../../../hooks/useLoadFailure';
import { fetchQuestionnaireMetadataStatus } from '../../../utils/questionnaireMetadataStatus';
import type { TPublishingQuestionnaireGameDetails } from '../../PublishingQuestionnaire';
import QuestionnaireStepFooter from './QuestionnaireStepFooter';
import StepActionBarPortal from './StepActionBarPortal';
import StepLoadFallback from './StepLoadFallback';

const METADATA_RECHECK_DELAY_MS = 1000;
const PICK_CLICK_GUARD_MS = 500;
const DescriptionRejectedErrorKey =
  ConfigureUniverseErrorTranslationKeys[ConfigureUniverseErrorCode.NameOrDescriptionRejected];

const isPickClickGuarded = (lastPickTime: number) =>
  performance.now() - lastPickTime < PICK_CLICK_GUARD_MS;

interface GameDetailsStepProps {
  universeId: number;
  gameDetails: TPublishingQuestionnaireGameDetails;
  onNext: () => void;
  onBack: () => void;
  onCancel: () => void;
  /** Called with `true` as Continue saves and checks the metadata status, then `false`. */
  onBusyChange?: (isBusy: boolean) => void;
  /** Called when the fields, not the loading or failure view, show. */
  onContentShown?: () => void;
  actionBarContainer?: HTMLElement | null;
}

const GameDetailsFields: FunctionComponent<GameDetailsStepProps> = ({
  universeId,
  gameDetails,
  onNext,
  onBack,
  onCancel,
  onBusyChange,
  actionBarContainer,
}) => {
  const { translate } = useTranslation();
  const queryClient = useQueryClient();
  const {
    rootPlaceId,
    name,
    description: savedDescription,
    genre: savedGenre,
    subgenre: savedSubgenre,
    isGenreLocked = false,
    genreLockExpirationTime,
    onSaveStarted,
    onSaveCompleted,
  } = gameDetails;
  const saved = {
    name,
    description: savedDescription,
    genre: savedGenre,
    subgenre: savedSubgenre,
  };
  const { save } = useSaveGameDetailsFields({ universeId, rootPlaceId, ...saved });
  // Unedited fields follow the saved values, which a partly failed save still updates.
  const [editedGenre, setEditedGenre] = useState<TExperienceGenre>();
  const [editedDescription, setEditedDescription] = useState<string>();
  const genre = editedGenre ?? savedGenre;
  const description = editedDescription ?? savedDescription;
  // The genre menu closes over the footer, so ignore footer clicks right after a pick.
  const lastPickTimeRef = useRef(Number.NEGATIVE_INFINITY);
  const handleGenreChange = useCallback((nextGenre: TExperienceGenre) => {
    lastPickTimeRef.current = performance.now();
    setEditedGenre(nextGenre);
  }, []);
  const handleDescriptionChange = useCallback((event: ChangeEvent<HTMLTextAreaElement>) => {
    setEditedDescription(event.target.value);
  }, []);
  const [isContinuing, setIsContinuing] = useState(false);
  const [errorKey, setErrorKey] = useState<string>();
  const [isMetadataIncomplete, setIsMetadataIncomplete] = useState(false);

  const handleContinue = async () => {
    if (isContinuing) {
      return;
    }
    setIsContinuing(true);
    onBusyChange?.(true);
    setErrorKey(undefined);
    setIsMetadataIncomplete(false);
    // A subgenre belongs to one genre, so a new genre drops the saved subgenre.
    const values = {
      name,
      description,
      genre,
      subgenre: genre === savedGenre ? savedSubgenre : undefined,
    };
    const { hasDetailsChanged, hasGenreChanged } = getGameDetailsFieldChanges(values, saved);
    const hasChanges = hasDetailsChanged || hasGenreChanged;
    try {
      if (hasChanges) {
        onSaveStarted?.();
        const result = await save(values);
        onSaveCompleted?.(
          result.status === 'failure'
            ? PublishingOperationStatus.Failure
            : PublishingOperationStatus.Success,
        );
        if (result.status === 'failure') {
          setErrorKey(result.submissionErrorKey);
          return;
        }
      }
      const metadataStatus = await fetchQuestionnaireMetadataStatus(queryClient, {
        universeId,
        shouldRecheckIncomplete: hasChanges,
        recheckDelayMs: METADATA_RECHECK_DELAY_MS,
      });
      if (metadataStatus === MetadataStatus.Incomplete) {
        setIsMetadataIncomplete(true);
        return;
      }
      onNext();
    } catch (error) {
      setErrorKey(getHttpStatusFallbackTranslationKey(error));
    } finally {
      setIsContinuing(false);
      onBusyChange?.(false);
    }
  };
  // Keeps the footer's Continue handler stable while it runs the latest handleContinue.
  const handleContinueRef = useRef(handleContinue);
  useLayoutEffect(() => {
    handleContinueRef.current = handleContinue;
  });
  const handleFooterContinue = useCallback(() => {
    if (!isPickClickGuarded(lastPickTimeRef.current)) {
      void handleContinueRef.current();
    }
  }, []);
  const handleFooterBack = useCallback(() => {
    if (!isPickClickGuarded(lastPickTimeRef.current)) {
      onBack();
    }
  }, [onBack]);
  const handleFooterCancel = useCallback(() => {
    if (!isPickClickGuarded(lastPickTimeRef.current)) {
      onCancel();
    }
  }, [onCancel]);

  return (
    <>
      <div className='flex flex-col gap-large'>
        {errorKey !== undefined && (
          <Alert severity='Error' variant='Feedback' hasCloseAffordance={false}>
            <Translate namespace={TranslationNamespace.Creations} translationKey={errorKey} />
          </Alert>
        )}
        {isMetadataIncomplete && (
          <Alert severity='Warning' variant='Feedback' hasCloseAffordance={false}>
            <span className='flex flex-col'>
              <span className='text-label-medium content-emphasis'>
                {translate('Alert.QuestionnaireMetadataIncompleteTitle')}
              </span>
              <span>{translate('Alert.QuestionnaireMetadataIncompleteMessage')}</span>
            </span>
          </Alert>
        )}
        <GenreField
          value={genre}
          size='Small'
          onChange={handleGenreChange}
          // Edits made while continuing would be dropped when the step moves on.
          isDisabled={isGenreLocked || isContinuing}
          isRequired
          // The host keeps an expired lock date; only a live lock shows it.
          genreLockExpirationTime={isGenreLocked ? genreLockExpirationTime : undefined}
        />
        <GameDescriptionField
          value={description}
          size='Small'
          onChange={handleDescriptionChange}
          hasError={errorKey === DescriptionRejectedErrorKey}
          isDisabled={isContinuing}
        />
      </div>
      <StepActionBarPortal container={actionBarContainer}>
        <QuestionnaireStepFooter
          onCancel={handleFooterCancel}
          onBack={handleFooterBack}
          primaryAction={{
            label: translate('Button.Continue'),
            onClick: handleFooterContinue,
            // A locked genre can't be picked, so the server decides whether it is missing.
            isDisabled: genre === undefined && !isGenreLocked,
            isLoading: isContinuing,
          }}
        />
      </StepActionBarPortal>
    </>
  );
};

/** Step 1 of the publishing questionnaire: the genre and description a rating needs. */
const GameDetailsStep: FunctionComponent<GameDetailsStepProps> = (props) => {
  const { universeId, onBack, onCancel, onContentShown, actionBarContainer } = props;
  // Without the saved genre, picking one could silently replace it, so the step waits for it.
  const {
    data: genreData,
    isError,
    isFetching,
    refetch,
  } = useQuery({ ...getExperienceGenreQueryOptions(universeId), refetchOnMount: false });
  const isContentShown = genreData !== undefined;
  const hasFailed = useLoadFailure(isError, isContentShown);
  useEffect(() => {
    if (isContentShown) {
      onContentShown?.();
    }
  }, [isContentShown, onContentShown]);

  const handleRetry = useCallback(() => {
    void refetch();
  }, [refetch]);

  if (!isContentShown) {
    return (
      <StepLoadFallback
        hasFailed={hasFailed}
        isRetrying={isFetching}
        failureReason='genreLoad'
        onRetry={handleRetry}
        onCancel={onCancel}
        loadingFooter={{ onBack }}
        actionBarContainer={actionBarContainer}
      />
    );
  }

  return <GameDetailsFields {...props} />;
};

export default withTranslation(GameDetailsStep, [
  TranslationNamespace.DeveloperQuestionnaire,
  TranslationNamespace.Publishing,
  TranslationNamespace.ConfigureItem,
  TranslationNamespace.Creations,
  TranslationNamespace.Genres,
]);
