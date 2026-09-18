import React, { type FunctionComponent, useCallback, useMemo } from 'react';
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
  onEditIcon: (file: File) => void;
  onEditThumbnails: (file: File) => void;
  onRevertIcon?: VoidFunction;
  onRevertThumbnails?: VoidFunction;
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
  onEditIcon,
  onEditThumbnails,
  onRevertIcon = noop,
  onRevertThumbnails = noop,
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
  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors, isDirty, isValid },
  } = useForm<TGameDetailsFormValues>({
    mode: 'onChange',
    reValidateMode: 'onChange',
    defaultValues: {
      name,
      description,
      genre: genre !== undefined && isExperienceGenre(genre) ? genre : undefined,
      subgenre: subgenre !== undefined && isExperienceSubgenre(subgenre) ? subgenre : undefined,
    },
  });
  const selectedGenre = useWatch({ control, name: 'genre' });
  const watchedName = useWatch({ control, name: 'name' });
  const watchedDescription = useWatch({ control, name: 'description' });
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
  const hasMissingRequiredFields = !watchedName || !watchedDescription;
  const isDialog = variant === 'Dialog';
  const saveButton = (
    <Button
      type='submit'
      size='Small'
      isDisabled={
        isSaveDisabled ||
        (!isDirty && !hasUnsavedMediaChanges) ||
        !isValid ||
        hasValidationErrors ||
        hasMissingRequiredFields ||
        isSaving
      }
      isLoading={isSaving}>
      <Translate namespace={ControlsNamespace} translationKey='Action.Save' />
    </Button>
  );

  return (
    <form
      className={
        isDialog
          ? 'flex min-height-0 grow flex-col'
          : 'flex height-[560px] max-width-[640px] flex-col'
      }
      onSubmit={handleFormSubmit}>
      <div className={isDialog ? 'min-height-0 grow scroll-y' : 'min-height-0 fill scroll-y'}>
        <div
          className={
            isDialog
              ? 'flex flex-col padding-bottom-large'
              : 'flex flex-col padding-x-large padding-top-small [.studio-webview_&]:padding-x-xxlarge [.studio-webview_&]:padding-top-none'
          }>
          <GameDetailsMediaFields
            iconUrl={iconUrl}
            thumbnailUrl={thumbnailUrl}
            iconCreatorHubUrl={iconCreatorHubUrl}
            thumbnailCreatorHubUrl={thumbnailCreatorHubUrl}
            onEditIcon={onEditIcon}
            onEditThumbnails={onEditThumbnails}
            onRevertIcon={onRevertIcon}
            onRevertThumbnails={onRevertThumbnails}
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
          />

          {submissionErrorKey !== undefined && (
            <div className='padding-top-medium'>
              <Alert severity='Error' variant='Feedback' hasCloseAffordance={false}>
                <Translate namespace={CreationsNamespace} translationKey={submissionErrorKey} />
              </Alert>
            </div>
          )}
        </div>
      </div>

      {isDialog ? (
        <footer className='flex shrink-0 items-center justify-end gap-medium padding-x-large padding-y-xlarge'>
          <Button
            type='button'
            size='Small'
            variant='Standard'
            onClick={onBack}
            isDisabled={isSaving}>
            <Translate namespace={ControlsNamespace} translationKey='Action.Back' />
          </Button>
          {saveButton}
        </footer>
      ) : (
        <footer className='flex shrink-0 items-center justify-end gap-medium padding-large [.studio-webview_&]:padding-x-xxlarge [.studio-webview_&]:padding-bottom-none'>
          <Button
            type='button'
            size='Small'
            variant='Standard'
            onClick={onBack}
            isDisabled={isSaving}>
            <Translate namespace={ControlsNamespace} translationKey='Action.Back' />
          </Button>
          {saveButton}
        </footer>
      )}
    </form>
  );
};

export default GameDetailsForm;
