import React, {
  type ChangeEvent,
  forwardRef,
  type FunctionComponent,
  type KeyboardEvent,
  type ReactNode,
  useCallback,
  useId,
} from 'react';
import { Controller, type Control, type FieldErrors } from 'react-hook-form';
import { getProductionCreatorHubUrl } from '@rbx/env-utils';
import { Dropdown, Link, Menu, MenuItem, TextArea, TextInput } from '@rbx/foundation-ui';
import { Translate, useLocalization, useTranslation, useTranslationWithNamespace } from '@rbx/intl';
import { getBuildTarget } from '../../utils/buildTarget';
import {
  EXPERIENCE_GENRES,
  getExperienceGenreTranslationKey,
  isExperienceGenre,
  isExperienceSubgenre,
  type TExperienceGenre,
  type TExperienceSubgenre,
} from './experienceGenres';
import GameDetailsSection from './GameDetailsSection';
import type { TGameDetailsField } from './isGameDetailsComplete';

const PublishingNamespace = 'CreatorDashboard.Publishing';
const ConfigureItemNamespace = 'CreatorDashboard.ConfigureItem';
const CreationsNamespace = 'CreatorDashboard.Creations';
const GenreNamespace = 'Experience.Genre';

const GameNameMaxLength = 50;
const GameDescriptionMaxLength = 1000;
const DescriptionRows = 2;
const GameDetailsUpsellDescriptionRows = 5;
const ExperienceGenresDocsUrl = `${getProductionCreatorHubUrl(getBuildTarget())}/docs/production/publishing/experience-genres`;

const GenreChangeLimitLinkTag = {
  opening: 'linkStart',
  closing: 'linkEnd',
  content: (chunks: ReactNode) => (
    <Link
      href={ExperienceGenresDocsUrl}
      target='_blank'
      rel='noopener noreferrer'
      variant='Inline'
      // Foundation paints every link color as `content-emphasis`, which outranks an inherited
      // caption color, so the caption tone has to be forced back on.
      className='!content-default'
      isExternal={false}
      underline='always'>
      {chunks}
    </Link>
  ),
};

// Radix restores focus to the Dropdown trigger when its menu closes, and Foundation paints the
// emphasis stroke on :focus-within — as a Tailwind border-color and as an inset ring from its own
// stylesheet. Both have to be reset, or a mouse user keeps a focus ring until the next click.
const KeyboardOnlyFocusRing = [
  '[&_.foundation-web-input:focus-within:not(:has(:focus-visible))]:[border-color:var(--color-stroke-contrast-alpha)]',
  '[&_.foundation-web-input:focus-within:not(:has(:focus-visible))]:[box-shadow:none]',
].join(' ');

export type TGameDetailsFormValues = {
  name: string;
  description: string;
  genre?: TExperienceGenre;
  subgenre?: TExperienceSubgenre;
};

const RequiredErrorKey = 'Error.Required';
const RequiredMarker = '*';
const NameTooLongErrorKey = 'Error.NameTooLong';
const NameOrDescriptionRejectedErrorKey = 'Error.NameOrDescriptionRejected';

const GameDetailsRegisterOptions = {
  name: {
    required: RequiredErrorKey,
    maxLength: GameNameMaxLength,
  },
  description: {
    maxLength: GameDescriptionMaxLength,
  },
};

type TGenreFieldProps = {
  useGameDetailsUpsellLayout?: boolean;
  value?: TExperienceGenre;
  size: 'Small' | 'Medium';
  onChange: (value: TExperienceGenre) => void;
  isDisabled?: boolean;
  /** Marks the label with an asterisk. */
  isRequired?: boolean;
  genreLockExpirationTime?: Date;
};

export const GenreField: FunctionComponent<TGenreFieldProps> = ({
  useGameDetailsUpsellLayout = false,
  value,
  size,
  onChange,
  isDisabled = false,
  isRequired = false,
  genreLockExpirationTime,
}) => {
  const { translate, translateHTML } = useTranslationWithNamespace(PublishingNamespace);
  const { translateWithNamespace } = useTranslation();
  const { locale } = useLocalization();
  const labelId = useId();
  const label = translate('Label.Genre');
  const formattedGenreLockDate =
    genreLockExpirationTime == null
      ? undefined
      : genreLockExpirationTime.toLocaleDateString(locale?.toString(), {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        });

  const handleValueChange = useCallback(
    (nextValue: string) => {
      if (isExperienceGenre(nextValue)) {
        onChange(nextValue);
      }
    },
    [onChange],
  );

  // Matches the label Dropdown draws, which also fades with the disabled field.
  const requiredLabelClassName = [
    'flex gap-xsmall',
    size === 'Small' ? 'text-title-small' : 'text-title-medium',
    'content-emphasis',
    ...(isDisabled ? ['opacity-[0.5]'] : []),
  ].join(' ');
  const dropdown = (
    <Dropdown
      className={`width-full ${KeyboardOnlyFocusRing}`}
      size={size}
      label={isRequired || useGameDetailsUpsellLayout ? undefined : label}
      ariaLabel={useGameDetailsUpsellLayout && !isRequired ? label : undefined}
      ariaLabelledBy={isRequired ? labelId : undefined}
      placeholder={translate('Placeholder.SelectGenre')}
      value={value}
      isDisabled={isDisabled}
      onValueChange={handleValueChange}>
      <Menu size={size}>
        {EXPERIENCE_GENRES.map((genreOption) => (
          <MenuItem
            key={genreOption}
            value={genreOption}
            title={translateWithNamespace(
              GenreNamespace,
              getExperienceGenreTranslationKey(genreOption),
            )}
          />
        ))}
      </Menu>
    </Dropdown>
  );

  return (
    <div className='flex flex-col'>
      {isRequired ? (
        // Dropdown's label is text only, so a required label is drawn outside it.
        <div className='flex flex-col gap-small'>
          <span id={labelId} className={requiredLabelClassName}>
            <span>{label}</span>
            <span className='content-default' aria-hidden>
              {RequiredMarker}
            </span>
          </span>
          {dropdown}
        </div>
      ) : (
        dropdown
      )}
      <span className='text-caption-small content-default padding-top-small'>
        {isDisabled && formattedGenreLockDate !== undefined ? (
          <>
            <span>
              {translateWithNamespace(ConfigureItemNamespace, 'Message.ChangesRestricted', {
                date: formattedGenreLockDate,
              })}
            </span>{' '}
            <Link
              href={ExperienceGenresDocsUrl}
              target='_blank'
              rel='noopener noreferrer'
              variant='Inline'
              className='!content-default'
              isExternal={false}
              underline='always'>
              {translateWithNamespace(ConfigureItemNamespace, 'Label.LearnMore')}
            </Link>
          </>
        ) : (
          translateHTML('Message.GenreChangeLimit', [GenreChangeLimitLinkTag])
        )}
      </span>
    </div>
  );
};

type TSubgenreFieldProps = {
  useGameDetailsUpsellLayout?: boolean;
  value?: TExperienceSubgenre;
  options: readonly TExperienceSubgenre[];
  size: 'Small' | 'Medium';
  onChange: (value: TExperienceSubgenre) => void;
  isDisabled?: boolean;
};

const SubgenreField: FunctionComponent<TSubgenreFieldProps> = ({
  useGameDetailsUpsellLayout = false,
  value,
  options,
  size,
  onChange,
  isDisabled = false,
}) => {
  const { translate } = useTranslationWithNamespace(PublishingNamespace);
  const { translateWithNamespace } = useTranslation();

  const handleValueChange = useCallback(
    (nextValue: string) => {
      if (isExperienceSubgenre(nextValue)) {
        onChange(nextValue);
      }
    },
    [onChange],
  );

  return (
    <Dropdown
      className={`width-full ${KeyboardOnlyFocusRing}`}
      size={size}
      label={
        useGameDetailsUpsellLayout
          ? undefined
          : translateWithNamespace(ConfigureItemNamespace, 'Label.Subgenre')
      }
      ariaLabel={
        useGameDetailsUpsellLayout
          ? translateWithNamespace(ConfigureItemNamespace, 'Label.Subgenre')
          : undefined
      }
      placeholder={translate('Placeholder.SelectSubgenre')}
      value={value}
      isDisabled={isDisabled || options.length === 0}
      onValueChange={handleValueChange}>
      <Menu size={size}>
        {options.map((subgenreOption) => (
          <MenuItem
            key={subgenreOption}
            value={subgenreOption}
            title={translateWithNamespace(
              GenreNamespace,
              getExperienceGenreTranslationKey(subgenreOption),
            )}
          />
        ))}
      </Menu>
    </Dropdown>
  );
};

type TGameDescriptionFieldProps = {
  useGameDetailsUpsellLayout?: boolean;
  value: string;
  size: 'Small' | 'Medium';
  onChange: (event: ChangeEvent<HTMLTextAreaElement>) => void;
  onBlur?: VoidFunction;
  name?: string;
  hasError: boolean;
  /** Replaces the character count below the field. */
  error?: ReactNode;
  isDisabled?: boolean;
};

export const GameDescriptionField = forwardRef<HTMLTextAreaElement, TGameDescriptionFieldProps>(
  (
    {
      value,
      size,
      onChange,
      onBlur,
      name,
      hasError,
      error,
      isDisabled,
      useGameDetailsUpsellLayout = false,
    },
    ref,
  ) => {
    const { translate } = useTranslationWithNamespace(PublishingNamespace);
    const { translateWithNamespace } = useTranslation();
    return (
      <TextArea
        ref={ref}
        name={name}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        size={size}
        label={
          useGameDetailsUpsellLayout ? undefined : (
            <Translate namespace={ConfigureItemNamespace} translationKey='Label.Description' />
          )
        }
        aria-label={
          useGameDetailsUpsellLayout
            ? translateWithNamespace(ConfigureItemNamespace, 'Label.Description')
            : undefined
        }
        placeholder={translate(
          useGameDetailsUpsellLayout
            ? 'Label.DescriptionTextboxPlaceholder'
            : 'Placeholder.Description',
        )}
        maxLength={GameDescriptionMaxLength}
        rows={useGameDetailsUpsellLayout ? GameDetailsUpsellDescriptionRows : DescriptionRows}
        textareaClassName='[resize:none]'
        isDisabled={isDisabled}
        hasError={hasError}
        aria-invalid={hasError}
        helperText={
          error ?? (
            <Translate
              namespace={ConfigureItemNamespace}
              translationKey='Label.CharacterCount'
              args={{
                characterCount: value.length.toString(),
                totalCharacters: GameDescriptionMaxLength.toString(),
              }}
            />
          )
        }
      />
    );
  },
);
GameDescriptionField.displayName = 'GameDescriptionField';

type TGameDetailsFormFieldsProps = {
  variant: 'Dialog' | 'Standalone';
  control: Control<TGameDetailsFormValues>;
  errors: FieldErrors<TGameDetailsFormValues>;
  subgenreOptions: readonly TExperienceSubgenre[];
  onGenreChange: (genre: TExperienceGenre) => void;
  isGenreLocked: boolean;
  genreLockExpirationTime?: Date;
  submissionErrorKey?: string;
  missingFields?: readonly TGameDetailsField[];
};

const GameDetailsFormFields: FunctionComponent<TGameDetailsFormFieldsProps> = ({
  variant,
  control,
  errors,
  subgenreOptions,
  onGenreChange,
  isGenreLocked,
  genreLockExpirationTime,
  submissionErrorKey,
  missingFields,
}) => {
  const fieldSize = variant === 'Dialog' ? 'Medium' : 'Small';
  const nameSubmissionErrorKey =
    submissionErrorKey === NameTooLongErrorKey ||
    submissionErrorKey === NameOrDescriptionRejectedErrorKey
      ? submissionErrorKey
      : undefined;
  const descriptionSubmissionErrorKey =
    submissionErrorKey === NameOrDescriptionRejectedErrorKey ? submissionErrorKey : undefined;
  // Enter in its name field must not trigger the browser's implicit submit
  const handleNameKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (variant === 'Dialog' || event.key !== 'Enter' || event.nativeEvent.isComposing) {
        return;
      }
      event.preventDefault();
    },
    [variant],
  );
  const nameField = (
    <Controller
      name='name'
      control={control}
      rules={GameDetailsRegisterOptions.name}
      render={({ field }) => (
        <TextInput
          {...field}
          size={fieldSize}
          className='width-full'
          label={<Translate namespace={ConfigureItemNamespace} translationKey='Label.Name' />}
          maxLength={GameNameMaxLength}
          onKeyDown={handleNameKeyDown}
          hasError={Boolean(errors.name) || nameSubmissionErrorKey !== undefined}
          error={
            errors.name?.message ? (
              <Translate namespace={ConfigureItemNamespace} translationKey={errors.name.message} />
            ) : nameSubmissionErrorKey !== undefined ? (
              <Translate namespace={CreationsNamespace} translationKey={nameSubmissionErrorKey} />
            ) : undefined
          }
          helperText={
            <Translate
              namespace={ConfigureItemNamespace}
              translationKey='Label.CharacterCount'
              args={{
                characterCount: field.value.length.toString(),
                totalCharacters: GameNameMaxLength.toString(),
              }}
            />
          }
        />
      )}
    />
  );

  const genreField = (
    <Controller
      name='genre'
      control={control}
      render={({ field }) => (
        <GenreField
          useGameDetailsUpsellLayout={missingFields !== undefined}
          value={field.value}
          size={fieldSize}
          onChange={onGenreChange}
          isDisabled={isGenreLocked}
          genreLockExpirationTime={genreLockExpirationTime}
        />
      )}
    />
  );

  const subgenreField = (
    <Controller
      name='subgenre'
      control={control}
      render={({ field }) => (
        <SubgenreField
          useGameDetailsUpsellLayout={missingFields !== undefined}
          value={field.value}
          options={subgenreOptions}
          size={fieldSize}
          onChange={field.onChange}
          isDisabled={isGenreLocked}
        />
      )}
    />
  );

  const descriptionField = (
    <Controller
      name='description'
      control={control}
      rules={GameDetailsRegisterOptions.description}
      render={({ field }) => (
        <GameDescriptionField
          {...field}
          useGameDetailsUpsellLayout={missingFields !== undefined}
          size={fieldSize}
          hasError={Boolean(errors.description) || descriptionSubmissionErrorKey !== undefined}
          error={
            errors.description?.message ? (
              <Translate
                namespace={ConfigureItemNamespace}
                translationKey={errors.description.message}
              />
            ) : descriptionSubmissionErrorKey !== undefined ? (
              <Translate
                namespace={CreationsNamespace}
                translationKey={descriptionSubmissionErrorKey}
              />
            ) : undefined
          }
        />
      )}
    />
  );

  const genreFields = (
    <div className='flex gap-medium'>
      <div className='min-width-0 grow basis-0'>{genreField}</div>
      <div className='min-width-0 grow basis-0'>{subgenreField}</div>
    </div>
  );

  if (missingFields !== undefined) {
    return (
      <>
        {missingFields.includes('name') && nameField}
        {missingFields.includes('genre') && (
          <GameDetailsSection
            heading={
              <Translate namespace={PublishingNamespace} translationKey='Heading.AddGenre' />
            }
            description={
              <Translate namespace={PublishingNamespace} translationKey='Description.AddGenre' />
            }>
            {genreFields}
          </GameDetailsSection>
        )}
        {missingFields.includes('description') && (
          <GameDetailsSection
            heading={
              <Translate namespace={PublishingNamespace} translationKey='Heading.AddDescription' />
            }
            description={
              <Translate
                namespace={PublishingNamespace}
                translationKey='Description.AddDescription'
              />
            }>
            {descriptionField}
          </GameDetailsSection>
        )}
      </>
    );
  }

  return (
    <div
      className={
        variant === 'Dialog'
          ? 'flex flex-col gap-xlarge padding-top-xlarge'
          : 'flex flex-col gap-large padding-top-large [.studio-webview_&]:gap-medium'
      }>
      {nameField}
      {genreFields}
      {descriptionField}
    </div>
  );
};

export default GameDetailsFormFields;
