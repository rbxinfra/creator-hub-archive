import React, {
  type FunctionComponent,
  type ReactElement,
  useCallback,
  useEffect,
  useMemo,
} from 'react';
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
import type { TGameDetailsField } from './isGameDetailsComplete';
import type { TMediaError } from './mediaUpload';

const CreationsNamespace = 'CreatorDashboard.Creations';
const ControlsNamespace = 'CreatorDashboard.Controls';
const PublishingNamespace = 'CreatorDashboard.Publishing';

export type TGameDetailsFromProps = {
  iconUrl?: string;
  thumbnailUrl?: string;
  name: string;
  description: string;
  genre?: string;
  subgenre?: string;
  isGenreLocked?: boolean;
  genreLockExpirationTime?: Date;
  onEditIcon: (file: File) => void;
  onEditThumbnails: (file: File) => void;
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
  /** When supplied, show only missing metadata on the public status view. */
  missingFields?: readonly TGameDetailsField[];
  onSkip?: VoidFunction;
  footerLeading?: ReactElement;
  onDiscardStagedChanges?: VoidFunction;
  onFieldDirtyChange?: (isDirty: boolean) => void;
};

const GameDetailsForm: FunctionComponent<TGameDetailsFormProps> = ({
  iconUrl,
  thumbnailUrl,
  name,
  description,
  genre,
  subgenre,
  isGenreLocked = false,
  genreLockExpirationTime,
  onEditIcon,
  onEditThumbnails,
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
  missingFields,
  onSkip,
  footerLeading,
  onDiscardStagedChanges,
  onFieldDirtyChange,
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
  useEffect(() => {
    onFieldDirtyChange?.(isDirty);
  }, [isDirty, onFieldDirtyChange]);
  useEffect(() => () => onFieldDirtyChange?.(false), [onFieldDirtyChange]);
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
  const handleCancelClick = useCallback(() => {
    reset(defaultValues);
    onDiscardStagedChanges?.();
  }, [defaultValues, onDiscardStagedChanges, reset]);
  const hasValidationErrors = Boolean(errors.name ?? errors.description);
  const hasMissingRequiredFields = !watchedName;
  const isDialog = variant === 'Dialog';
  const isInlineStatusForm = onSkip !== undefined;
  const showIcon = missingFields === undefined || missingFields.includes('icon');
  const showThumbnail = missingFields === undefined || missingFields.includes('thumbnail');
  const showMediaFields = showIcon || showThumbnail;
  const isDisabled =
    isSaveDisabled ||
    (!isDirty && !hasUnsavedMediaChanges) ||
    !isValid ||
    hasValidationErrors ||
    hasMissingRequiredFields ||
    isSaving;

  const mediaFields = (
    <GameDetailsMediaFields
      iconUrl={iconUrl}
      thumbnailUrl={thumbnailUrl}
      onEditIcon={onEditIcon}
      onEditThumbnails={onEditThumbnails}
      mediaError={mediaError}
      isIconMediaPending={isIconMediaPending}
      isThumbnailMediaPending={isThumbnailMediaPending}
      showIcon={showIcon}
      showThumbnail={showThumbnail}
    />
  );

  const formFields = (
    <div
      className={
        missingFields !== undefined
          ? `flex flex-col gap-xxlarge padding-bottom-large ${
              isInlineStatusForm ? 'padding-x-large [.studio-webview_&]:padding-x-xxlarge' : ''
            }`
          : isDialog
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

      {showMediaFields && mediaFields}

      <GameDetailsFormFields
        variant={variant}
        control={control}
        errors={errors}
        subgenreOptions={subgenreOptions}
        onGenreChange={handleGenreChange}
        isGenreLocked={isGenreLocked}
        genreLockExpirationTime={genreLockExpirationTime}
        submissionErrorKey={submissionErrorKey}
        missingFields={missingFields}
      />
    </div>
  );

  return (
    <form
      className={
        isInlineStatusForm
          ? undefined
          : isDialog
            ? 'flex min-height-0 grow flex-col'
            : 'flex height-[560px] max-width-[640px] flex-col'
      }
      onSubmit={handleFormSubmit}>
      {isInlineStatusForm ? (
        formFields
      ) : (
        <div
          data-publishing-transition-content
          className={`min-height-0 scroll-y ${isDialog ? 'grow' : 'fill'}`}>
          {formFields}
        </div>
      )}

      {isInlineStatusForm ? (
        <footer className='flex items-center gap-small padding-large [.studio-webview_&]:padding-x-xxlarge [.studio-webview_&]:padding-top-medium [.studio-webview_&]:padding-bottom-none'>
          <span className='[display:contents]'>{footerLeading}</span>
          <div className='grow' />
          <Button
            type='button'
            variant='Standard'
            size='Small'
            onClick={onSkip}
            isDisabled={isSaving}>
            <Translate namespace={PublishingNamespace} translationKey='Action.Skip' />
          </Button>
          <Button
            type='submit'
            variant='Emphasis'
            size='Small'
            isDisabled={isDisabled}
            isLoading={isSaving}>
            <Translate namespace={ControlsNamespace} translationKey='Action.Save' />
          </Button>
        </footer>
      ) : isDialog ? (
        <footer
          className={
            onDiscardStagedChanges === undefined
              ? 'flex shrink-0 items-center  padding-y-xlarge'
              : 'flex shrink-0 items-center gap-small padding-top-xlarge padding-bottom-xxlarge'
          }>
          <Button type='submit' size='Medium' isDisabled={isDisabled} isLoading={isSaving}>
            <Translate namespace={ControlsNamespace} translationKey='Action.Save' />
          </Button>
          {onDiscardStagedChanges !== undefined && (
            <Button
              type='button'
              size='Medium'
              variant='Standard'
              onClick={handleCancelClick}
              isDisabled={isSaving || (!isDirty && !hasUnsavedMediaChanges)}>
              <Translate namespace={ControlsNamespace} translationKey='Action.Cancel' />
            </Button>
          )}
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
