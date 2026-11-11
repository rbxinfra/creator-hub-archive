import React, { type FunctionComponent, useCallback, useEffect, useMemo } from 'react';
import { type SubmitHandler, useForm, useWatch } from 'react-hook-form';
import { Alert, Button } from '@rbx/foundation-ui';
import { Translate } from '@rbx/intl';
import {
  getExperienceSubgenres,
  isExperienceGenre,
  isExperienceSubgenre,
  type TExperienceGenre,
  type TExperienceSubgenre,
} from './experienceGenres';
import GameDetailsFormFields, { type TGameDetailsFormValues } from './GameDetailsFormFields';
import GameDetailsMediaFields from './GameDetailsMediaFields';
import type { TMediaError } from './mediaUpload';

const CreationsNamespace = 'CreatorDashboard.Creations';
const ControlsNamespace = 'CreatorDashboard.Controls';

const noop = () => {};

export type TGameDetailsFromProps = {
  iconUrl?: string;
  thumbnailUrl?: string;
  iconCreatorHubUrl?: string;
  thumbnailCreatorHubUrl?: string;
  name: string;
  description: string;
  genre?: string;
  subgenre?: string;
  isGenreLocked?: boolean;
  genreLockExpirationTime?: Date;
  onEditIcon: (file: File) => void;
  onEditThumbnails: (file: File) => void;
  onRevertIcon?: VoidFunction;
  onRevertThumbnails?: VoidFunction;
  isIconRevertDisabled?: boolean;
  isThumbnailRevertDisabled?: boolean;
  mediaError?: TMediaError;
  onSave: ({
    name,
    description,
    genre,
    subgenre,
  }: {
    name: string;
    description: string;
    genre?: TExperienceGenre;
    subgenre?: TExperienceSubgenre;
  }) => void;
  onBack: VoidFunction;
  submissionErrorKey?: string;
  isSaveDisabled?: boolean;
  isSaving?: boolean;
  isIconMediaPending?: boolean;
  isThumbnailMediaPending?: boolean;
  hasUnsavedMediaChanges?: boolean;
};

type TGameDetailsFormProps = TGameDetailsFromProps & {
  variant?: 'Dialog' | 'Standalone';
};

const GameDetailsForm: FunctionComponent<TGameDetailsFormProps> = ({
  iconUrl,
  thumbnailUrl,
  iconCreatorHubUrl,
  thumbnailCreatorHubUrl,
  name,
  description,
  genre,
  subgenre,
  isGenreLocked = false,
  genreLockExpirationTime,
  onEditIcon,
  onEditThumbnails,
  onRevertIcon = noop,
  onRevertThumbnails = noop,
  isIconRevertDisabled = false,
  isThumbnailRevertDisabled = false,
  mediaError,
  onSave,
  onBack,
  submissionErrorKey,
  isSaveDisabled = false,
  isSaving = false,
  isIconMediaPending = false,
  isThumbnailMediaPending = false,
  hasUnsavedMediaChanges = false,
  variant = 'Standalone',
}) => {
  const defaultValues = useMemo<TGameDetailsFormValues>(
    () => ({
      name,
      description,
      genre: genre !== undefined && isExperienceGenre(genre) ? genre : undefined,
      subgenre: subgenre !== undefined && isExperienceSubgenre(subgenre) ? subgenre : undefined,
    }),
    [description, genre, name, subgenre],
  );
  const {
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isDirty, isValid },
  } = useForm<TGameDetailsFormValues>({
    mode: 'onChange',
    reValidateMode: 'onChange',
    defaultValues,
  });
  // The dialog mounts before the genre lookup settles. Fill fields the creator has not touched.
  // keepDirty leaves Save enabled; keepDirtyValues alone clears isDirty in react-hook-form 7.55.
  useEffect(() => {
    reset(defaultValues, { keepDirtyValues: true, keepDirty: true });
  }, [defaultValues, reset]);
  const selectedGenre = useWatch({ control, name: 'genre' });
  const watchedName = useWatch({ control, name: 'name' });
  const subgenreOptions = getExperienceSubgenres(selectedGenre);
  const handleGenreChange = useCallback(
    (nextGenre: TExperienceGenre) => {
      setValue('genre', nextGenre, { shouldDirty: true });
      // Subgenres are scoped to their genre, so the previous pick is no longer valid.
      setValue('subgenre', undefined, { shouldDirty: true });
    },
    [setValue],
  );
  const handleValidSubmit: SubmitHandler<TGameDetailsFormValues> = useCallback(
    (values) => onSave(values),
    [onSave],
  );
  const handleFormSubmit = useMemo(
    () => handleSubmit(handleValidSubmit),
    [handleSubmit, handleValidSubmit],
  );
  const hasValidationErrors = Boolean(errors.name ?? errors.description);
  const hasMissingRequiredFields = !watchedName;
  const isDialog = variant === 'Dialog';
  const isDisabled =
    isSaveDisabled ||
    (!isDirty && !hasUnsavedMediaChanges) ||
    !isValid ||
    hasValidationErrors ||
    hasMissingRequiredFields ||
    isSaving;

  return (
    <form
      className={
        isDialog
          ? 'flex min-height-0 grow flex-col'
          : 'flex height-[560px] max-width-[640px] flex-col'
      }
      onSubmit={handleFormSubmit}>
      <div
        data-publishing-transition-content
        className={isDialog ? 'min-height-0 grow scroll-y' : 'min-height-0 fill scroll-y'}>
        <div
          className={
            isDialog
              ? 'flex flex-col padding-bottom-large'
              : 'flex flex-col padding-x-large padding-top-small [.studio-webview_&]:padding-x-xxlarge [.studio-webview_&]:padding-top-none'
          }>
          {submissionErrorKey !== undefined && (
            <div className='padding-y-medium'>
              <Alert severity='Error' variant='Feedback' hasCloseAffordance={false}>
                <Translate namespace={CreationsNamespace} translationKey={submissionErrorKey} />
              </Alert>
            </div>
          )}

          <GameDetailsMediaFields
            iconUrl={iconUrl}
            thumbnailUrl={thumbnailUrl}
            iconCreatorHubUrl={iconCreatorHubUrl}
            thumbnailCreatorHubUrl={thumbnailCreatorHubUrl}
            useInAppRouting={isDialog}
            onEditIcon={onEditIcon}
            onEditThumbnails={onEditThumbnails}
            onRevertIcon={onRevertIcon}
            onRevertThumbnails={onRevertThumbnails}
            isIconRevertDisabled={isIconRevertDisabled}
            isThumbnailRevertDisabled={isThumbnailRevertDisabled}
            mediaError={mediaError}
            isIconMediaPending={isIconMediaPending}
            isThumbnailMediaPending={isThumbnailMediaPending}
          />

          <GameDetailsFormFields
            variant={variant}
            control={control}
            errors={errors}
            subgenreOptions={subgenreOptions}
            onGenreChange={handleGenreChange}
            isGenreLocked={isGenreLocked}
            genreLockExpirationTime={genreLockExpirationTime}
            submissionErrorKey={submissionErrorKey}
          />
        </div>
      </div>

      {isDialog ? (
        <footer className='flex shrink-0 items-center  padding-y-xlarge'>
          <Button type='submit' size='Medium' isDisabled={isDisabled} isLoading={isSaving}>
            <Translate namespace={ControlsNamespace} translationKey='Action.Save' />
          </Button>
        </footer>
      ) : (
        <footer className='flex shrink-0 items-center justify-end gap-small padding-large [.studio-webview_&]:padding-x-xxlarge [.studio-webview_&]:padding-bottom-none'>
          <Button
            type='button'
            size='Small'
            variant='Standard'
            onClick={onBack}
            isDisabled={isSaving}>
            <Translate namespace={ControlsNamespace} translationKey='Action.Back' />
          </Button>
          <Button type='submit' size='Small' isDisabled={isDisabled} isLoading={isSaving}>
            <Translate namespace={ControlsNamespace} translationKey='Action.Save' />
          </Button>
        </footer>
      )}
    </form>
  );
};

export default GameDetailsForm;
