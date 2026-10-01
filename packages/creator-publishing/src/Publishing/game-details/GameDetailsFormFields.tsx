import React, {
  type FunctionComponent,
  type KeyboardEvent,
  type ReactNode,
  useCallback,
} from 'react';
import { Controller, type Control, type FieldErrors } from 'react-hook-form';
import { getProductionCreatorHubUrl, type TBuildTarget } from '@rbx/env-utils';
import { Dropdown, Link, Menu, MenuItem, TextArea, TextInput } from '@rbx/foundation-ui';
import { Translate, useLocalization, useTranslation, useTranslationWithNamespace } from '@rbx/intl';
import {
  EXPERIENCE_GENRES,
  getExperienceGenreTranslationKey,
  isExperienceGenre,
  isExperienceSubgenre,
  type TExperienceGenre,
  type TExperienceSubgenre,
} from './experienceGenres';

const PublishingNamespace = 'CreatorDashboard.Publishing';
const ConfigureItemNamespace = 'CreatorDashboard.ConfigureItem';
const CreationsNamespace = 'CreatorDashboard.Creations';
const GenreNamespace = 'Experience.Genre';

const GameNameMaxLength = 50;
const GameDescriptionMaxLength = 1000;
const DescriptionRows = 2;
const ExperienceGenresDocsUrl = `${getProductionCreatorHubUrl(
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- build-time env injection
  process.env.buildTarget as TBuildTarget,
)}/docs/production/publishing/experience-genres`;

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
  value?: TExperienceGenre;
  size: 'Small' | 'Medium';
  onChange: (value: TExperienceGenre) => void;
  isDisabled?: boolean;
  genreLockExpirationTime?: Date;
};

const GenreField: FunctionComponent<TGenreFieldProps> = ({
  value,
  size,
  onChange,
  isDisabled = false,
  genreLockExpirationTime,
}) => {
  const { translate, translateHTML } = useTranslationWithNamespace(PublishingNamespace);
  const { translateWithNamespace } = useTranslation();
  const { locale } = useLocalization();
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

  return (
    <div className='flex flex-col'>
      <Dropdown
        className={`width-full ${KeyboardOnlyFocusRing}`}
        size={size}
        label={translate('Label.Genre')}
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
      <span className='text-caption-small content-default padding-top-small'>
        {isDisabled && formattedGenreLockDate !== undefined ? (
          <>
            {translateWithNamespace(ConfigureItemNamespace, 'Message.ChangesRestricted', {
              date: formattedGenreLockDate,
            })}{' '}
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
  value?: TExperienceSubgenre;
  options: readonly TExperienceSubgenre[];
  size: 'Small' | 'Medium';
  onChange: (value: TExperienceSubgenre) => void;
  isDisabled?: boolean;
};

const SubgenreField: FunctionComponent<TSubgenreFieldProps> = ({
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
      label={translateWithNamespace(ConfigureItemNamespace, 'Label.Subgenre')}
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

type TGameDetailsFormFieldsProps = {
  variant: 'Dialog' | 'Standalone';
  control: Control<TGameDetailsFormValues>;
  errors: FieldErrors<TGameDetailsFormValues>;
  subgenreOptions: readonly TExperienceSubgenre[];
  onGenreChange: (genre: TExperienceGenre) => void;
  isGenreLocked: boolean;
  genreLockExpirationTime?: Date;
  submissionErrorKey?: string;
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
}) => {
  const { translate } = useTranslationWithNamespace(PublishingNamespace);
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
        <TextArea
          {...field}
          size={fieldSize}
          label={
            <Translate namespace={ConfigureItemNamespace} translationKey='Label.Description' />
          }
          placeholder={translate('Placeholder.Description')}
          maxLength={GameDescriptionMaxLength}
          rows={DescriptionRows}
          textareaClassName='[resize:none]'
          hasError={Boolean(errors.description) || descriptionSubmissionErrorKey !== undefined}
          aria-invalid={Boolean(errors.description) || descriptionSubmissionErrorKey !== undefined}
          helperText={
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
            ) : (
              <Translate
                namespace={ConfigureItemNamespace}
                translationKey='Label.CharacterCount'
                args={{
                  characterCount: field.value.length.toString(),
                  totalCharacters: GameDescriptionMaxLength.toString(),
                }}
              />
            )
          }
        />
      )}
    />
  );

  return (
    <div
      className={
        variant === 'Dialog'
          ? 'flex flex-col gap-xlarge padding-top-xlarge'
          : 'flex flex-col gap-large padding-top-large [.studio-webview_&]:gap-medium'
      }>
      {nameField}
      <div className='flex gap-medium'>
        <div className='min-width-0 grow basis-0'>{genreField}</div>
        <div className='min-width-0 grow basis-0'>{subgenreField}</div>
      </div>
      {descriptionField}
    </div>
  );
};

export default GameDetailsFormFields;
