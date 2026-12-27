import type { FunctionComponent, ReactNode } from 'react';
import { useCallback, useMemo } from 'react';
import NextLink from 'next/link';
import { Controller, type SubmitHandler, useForm, useWatch } from 'react-hook-form';
import {
  Alert,
  Button,
  Checkbox,
  Divider,
  Dropdown,
  IconButton,
  Link,
  Menu,
  MenuItem,
  TextArea,
  TextInput,
} from '@rbx/foundation-ui';
import { type TTranslationKey, useLocalization, useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import type { TGroup } from '@modules/authentication/types';
import type { User } from '@modules/clients/users';
import CreatorDashboardEventType from '@modules/eventStream/enum/CreatorDashboardEventType';
import GenreType from '@modules/experience-genre/enums/GenreType';
import useExperienceGenres from '@modules/experience-genre/hooks/useExperienceGenres';
import { getGenreType } from '@modules/experience-genre/utils/genreTypeUtils';
import { useUnifiedLoggerProvider } from '@modules/miscellaneous/hooks/UnifiedLoggerProvider';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { creatorHub, www } from '@modules/miscellaneous/urls';
import OwnershipContainer from '@modules/ownership-transfer/components/universeTransfer/OwnershipContainer';
import GamePreviewVideoTile from '../../placeThumbnails/components/GamePreviewVideoTile';
import { isConfigureItemErrorKey } from '../utils/getConfigureUniverseErrorKey';
import hasInvalidNameCharacters from '../utils/hasInvalidNameCharacters';

const ExperienceNameMaxLength = 50;
const PromotionalTextMaxLength = 25;
const PromotionalTextTruncationLength = 12;
const DescriptionMaxLength = 1000;
const DescriptionRows = 2;
const NoSubgenreValue = 'none';
const RequiredErrorKey = 'Error.Required';
const NameTooLongErrorKey = 'Error.NameTooLong';
const NameContainsInvalidCharactersErrorKey = 'Error.NameContainsInvalidCharacters';
const NameOrDescriptionRejectedErrorKey = 'Error.NameOrDescriptionRejected';
const PromotionalTextRejectedErrorKey = 'Error.PromotionalTextRejected';
const PromotionalTextSafetyUnavailableErrorKey = 'Error.PromotionalTextSafetyUnavailable';
const PromotionalTextTooLongErrorKey = 'Error.PromotionalTextTooLong';
const PromotionalTextTruncationWarningKey = 'Message.PromotionalTextMayBeTruncated';
const CreatorAccountTooYoungErrorKey = 'Error.CreatorAccountTooYoung';
const hasValidPromotionalTextLength = (value?: string) =>
  (value ?? '').length <= PromotionalTextMaxLength;

const FieldHelperText: FunctionComponent<{ children: ReactNode }> = ({ children }) => (
  <span className='text-body-small content-muted'>{children}</span>
);

const DocsHelperLink: FunctionComponent<{
  href: string;
  onClick?: () => void;
  children: ReactNode;
}> = ({ href, onClick, children }) => (
  <Link
    href={href}
    target='_blank'
    rel='noopener noreferrer'
    variant='Inline'
    size='Small'
    // Foundation paints every link color as `content-emphasis`, which outranks an inherited
    // caption color, so the caption tone has to be forced back on.
    className='!content-muted'
    isExternal={false}
    underline='always'
    onClick={onClick}>
    {children}
  </Link>
);

const PromotionalTextLearnMoreLinkTag = {
  opening: 'linkStart',
  closing: 'linkEnd',
  content: (chunks: ReactNode) => (
    <DocsHelperLink href={creatorHub.docs.getPublishGamesUrl()}>{chunks}</DocsHelperLink>
  ),
};

const MeshTextureActionableLinkTags = [
  {
    opening: 'VerifyAgeLinkStart',
    closing: 'VerifyAgeLinkEnd',
    content: (chunks: ReactNode) => (
      <DocsHelperLink href={www.getAccountSettingsUrl()}>{chunks}</DocsHelperLink>
    ),
  },
  {
    opening: 'RobloxLinkStart',
    closing: 'RobloxLinkEnd',
    content: (chunks: ReactNode) => <DocsHelperLink href={www.getUrl()}>{chunks}</DocsHelperLink>,
  },
];

const PublicEligibilityLinkTag = {
  opening: 'publicEligibilityLinkStart',
  closing: 'publicEligibilityLinkEnd',
  content: (chunks: ReactNode) => (
    <DocsHelperLink href={creatorHub.docs.getMakeExperiencePublicUrl()}>{chunks}</DocsHelperLink>
  ),
};

export type TGameDetailsPageFormValues = {
  name: string;
  promotionalText?: string;
  description: string;
  genre: string;
  subgenre: string;
  isStudioAccessToApisAllowed: boolean;
  isMeshTextureApiAccessAllowed: boolean;
};

const doFormValuesMatch = (
  left: Partial<TGameDetailsPageFormValues>,
  right: TGameDetailsPageFormValues,
) =>
  (left.name ?? '') === right.name &&
  (left.description ?? '') === right.description &&
  (left.genre ?? '') === right.genre &&
  (left.subgenre ?? '') === right.subgenre &&
  (left.isStudioAccessToApisAllowed ?? false) === right.isStudioAccessToApisAllowed &&
  (left.isMeshTextureApiAccessAllowed ?? false) === right.isMeshTextureApiAccessAllowed &&
  (left.promotionalText ?? '') === (right.promotionalText ?? '');

type TGameDetailsPageFormProps = {
  universeId: number;
  rootPlaceId: number;
  iconUrl?: string;
  thumbnailUrl?: string;
  initialValues: TGameDetailsPageFormValues;
  experienceCreator?: User | TGroup;
  isOwnerOrGroupOwner: boolean;
  isMeshTextureApiAllowed: boolean;
  isMeshTextureApiActionable: boolean;
  isGenreLocked: boolean;
  genreLockExpirationTime?: Date;
  isPromotionalTextEnabled: boolean;
  isNameCharacterValidationEnabled: boolean;
  canViewAudienceReach: boolean;
  canViewEventsAndUpdates: boolean;
  isSaving: boolean;
  submissionErrorKey: string | null;
  onSave: (values: TGameDetailsPageFormValues) => Promise<void>;
};

type TMediaPreviewProps = {
  src?: string;
  href: string;
  className: string;
  editLabel: string;
};

const MediaPreview: FunctionComponent<TMediaPreviewProps> = ({
  src,
  href,
  className,
  editLabel,
}) => (
  <div
    style={src === undefined ? undefined : { backgroundImage: `url(${src})` }}
    className={`relative min-width-0 radius-large bg-shift-200 [background-position:center] [background-repeat:no-repeat] [background-size:cover] ${className}`}>
    {/* IconButton sets `position: relative` on itself, which beats an `absolute` passed via
        className, so the tile corner offset lives on this wrapper instead. */}
    <div className='absolute right-[8px] top-[8px]'>
      <IconButton
        asChild
        icon='icon-regular-pencil'
        ariaLabel={editLabel}
        variant='OverMedia'
        size='Small'
        isCircular>
        <NextLink href={href} />
      </IconButton>
    </div>
  </div>
);

const GameDetailsPageForm: FunctionComponent<TGameDetailsPageFormProps> = ({
  universeId,
  rootPlaceId,
  iconUrl,
  thumbnailUrl,
  initialValues,
  experienceCreator,
  isOwnerOrGroupOwner,
  isMeshTextureApiAllowed,
  isMeshTextureApiActionable,
  isGenreLocked,
  genreLockExpirationTime,
  isPromotionalTextEnabled,
  isNameCharacterValidationEnabled,
  canViewAudienceReach,
  canViewEventsAndUpdates,
  isSaving,
  submissionErrorKey,
  onSave,
}) => {
  const translationContext = useTranslation();
  const { translateWithNamespace, translateWithNamespaceHTML, translate, translateHTML } =
    translationContext;
  const { tPendingHtmlTranslation } = useTranslationWrapper(translationContext);
  const { unifiedLogger } = useUnifiedLoggerProvider();
  const { locale } = useLocalization();
  const { genreToSubgenre, genreToLocalization } = useExperienceGenres();
  const {
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isValid },
  } = useForm<TGameDetailsPageFormValues>({
    mode: 'onChange',
    values: initialValues,
    // Background refetches hand down a new `initialValues`; keep whatever the creator has typed.
    // keepDirtyValues alone preserves values/dirtyFields but still sets isDirty to false.
    resetOptions: { keepDirtyValues: true, keepDirty: true },
  });
  const currentValues = useWatch({ control, defaultValue: initialValues });
  const selectedGenre = currentValues.genre ?? '';
  const hasUnsavedChanges = !doFormValuesMatch(currentValues, initialValues);

  const translateConfigureItem = useCallback(
    (
      key: TTranslationKey<typeof TranslationNamespace.ConfigureItem>,
      args?: Record<string, string>,
    ) => translateWithNamespace(TranslationNamespace.ConfigureItem, key, args),
    [translateWithNamespace],
  );
  const nameSubmissionErrorKey =
    submissionErrorKey === NameTooLongErrorKey ||
    submissionErrorKey === NameOrDescriptionRejectedErrorKey
      ? submissionErrorKey
      : undefined;
  const descriptionSubmissionErrorKey =
    submissionErrorKey === NameOrDescriptionRejectedErrorKey ? submissionErrorKey : undefined;
  const promotionalTextSubmissionErrorKey =
    submissionErrorKey === PromotionalTextRejectedErrorKey ||
    submissionErrorKey === PromotionalTextSafetyUnavailableErrorKey
      ? submissionErrorKey
      : undefined;
  const formattedGenreLockDate =
    genreLockExpirationTime == null
      ? undefined
      : genreLockExpirationTime.toLocaleDateString(locale?.toString(), {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        });
  const handleValidSubmit: SubmitHandler<TGameDetailsPageFormValues> = useCallback(
    (values) =>
      onSave({
        ...values,
        promotionalText: isPromotionalTextEnabled ? values.promotionalText : undefined,
      }),
    [isPromotionalTextEnabled, onSave],
  );
  const handleFormSubmit = useMemo(
    () => handleSubmit(handleValidSubmit),
    [handleSubmit, handleValidSubmit],
  );
  const iconHref = creatorHub.dashboard.getPlaceIconUrl(universeId, rootPlaceId);
  const thumbnailHref = creatorHub.dashboard.getPlaceThumbnailsUrl(universeId, rootPlaceId);
  const eventsHref = creatorHub.dashboard.getExperienceEventsUrl(universeId);
  const manageAudienceHref = `/dashboard/creations/experiences/${universeId}/manage-audience`;
  const handlePromotionalTextEventsClick = useCallback(() => {
    unifiedLogger.logClickEvent({
      eventName: CreatorDashboardEventType.PromotionalTextEventsAndUpdatesClick,
      parameters: {
        universeId: universeId.toString(),
      },
    });
  }, [unifiedLogger, universeId]);
  const promotionalTextEventsLinkTags = useMemo(
    () => [
      {
        opening: 'linkStart',
        closing: 'linkEnd',
        content: (chunks: ReactNode) => (
          <DocsHelperLink href={eventsHref} onClick={handlePromotionalTextEventsClick}>
            {chunks}
          </DocsHelperLink>
        ),
      },
    ],
    [eventsHref, handlePromotionalTextEventsClick],
  );
  const availableSubgenres = selectedGenre in genreToSubgenre ? genreToSubgenre[selectedGenre] : [];
  const handleGenreChange = useCallback(
    (value: string) => {
      setValue('genre', value, { shouldDirty: true, shouldValidate: true });
      setValue('subgenre', '', { shouldDirty: true });
    },
    [setValue],
  );
  return (
    <form
      // No padding-bottom: `sticky` can't push the footer outside this form, so trailing padding
      // here would let it drift up off the viewport bottom as the scroll nears the end.
      className='flex width-full flex-col gap-xxlarge'
      onSubmit={handleFormSubmit}>
      <div className='flex max-width-[618px] flex-col gap-xxlarge'>
        <div className='flex flex-col gap-xsmall'>
          <div className='grid gap-large min-width-0 [grid-template-columns:1fr_1.777fr_1.777fr] max-[720px]:[grid-template-columns:1fr_1.777fr] max-[720px]:[&>:nth-child(3)]:[grid-column:1] max-[720px]:[&>:nth-child(3)]:width-[177.777%]'>
            <MediaPreview
              src={iconUrl}
              href={iconHref}
              className='aspect-1-1'
              editLabel={translateWithNamespace(TranslationNamespace.Publishing, 'Action.EditIcon')}
            />
            <MediaPreview
              src={thumbnailUrl}
              href={thumbnailHref}
              className='[aspect-ratio:2]'
              editLabel={translateWithNamespace(
                TranslationNamespace.Publishing,
                'Action.EditThumbnails',
              )}
            />
            <GamePreviewVideoTile placeId={rootPlaceId} universeId={universeId} />
          </div>
          <span className='text-body-small content-muted'>
            {translateConfigureItem('Description.IconThumbnailAndVideo')}
          </span>
        </div>

        <div className='flex flex-col gap-large'>
          <Controller
            name='name'
            control={control}
            rules={{
              required: RequiredErrorKey,
              maxLength: ExperienceNameMaxLength,
              validate: {
                nameCharacters: (value) =>
                  !isNameCharacterValidationEnabled ||
                  !hasInvalidNameCharacters(value) ||
                  NameContainsInvalidCharactersErrorKey,
              },
            }}
            render={({ field }) => (
              <TextInput
                {...field}
                size='Large'
                label={translateConfigureItem('Label.Name')}
                isRequired
                maxLength={ExperienceNameMaxLength}
                hasError={Boolean(errors.name) || nameSubmissionErrorKey !== undefined}
                error={
                  errors.name?.message === RequiredErrorKey ||
                  errors.name?.message === NameContainsInvalidCharactersErrorKey
                    ? translateConfigureItem(errors.name.message)
                    : nameSubmissionErrorKey !== undefined
                      ? translate(nameSubmissionErrorKey)
                      : undefined
                }
                helperText={
                  <FieldHelperText>
                    {translateConfigureItem('Label.CountOfTotal', {
                      characterCount: field.value.length.toString(),
                      totalCharacters: ExperienceNameMaxLength.toString(),
                    })}
                  </FieldHelperText>
                }
              />
            )}
          />

          {isPromotionalTextEnabled && (
            <Controller
              name='promotionalText'
              control={control}
              rules={{
                validate: {
                  promotionalTextLength: (value) =>
                    hasValidPromotionalTextLength(value) ? true : PromotionalTextTooLongErrorKey,
                },
              }}
              render={({ field }) => (
                <TextInput
                  {...field}
                  value={field.value ?? ''}
                  size='Large'
                  label={translateConfigureItem('Label.PromotionalText')}
                  maxLength={PromotionalTextMaxLength}
                  hasError={
                    Boolean(errors.promotionalText) ||
                    promotionalTextSubmissionErrorKey !== undefined
                  }
                  error={
                    errors.promotionalText?.message === PromotionalTextTooLongErrorKey
                      ? translateConfigureItem(errors.promotionalText.message)
                      : promotionalTextSubmissionErrorKey !== undefined
                        ? translate(promotionalTextSubmissionErrorKey)
                        : undefined
                  }
                  helperText={
                    (field.value ?? '').length > PromotionalTextTruncationLength ? (
                      <span className='text-body-small content-system-warning'>
                        {translate(PromotionalTextTruncationWarningKey)}
                      </span>
                    ) : (
                      <FieldHelperText>
                        {canViewEventsAndUpdates
                          ? tPendingHtmlTranslation(
                              'Displays secondary information about your game. Use {linkStart}Events & Updates{linkEnd} if time-limited.',
                              'Helper text under the Promotional text field on Game details, linking to the experience Events & Updates page for time-limited updates',
                              translationKey(
                                'Description.PromotionalTextEventsAndUpdates',
                                TranslationNamespace.ConfigureItem,
                              ),
                              promotionalTextEventsLinkTags,
                            )
                          : translateWithNamespaceHTML(
                              TranslationNamespace.ConfigureItem,
                              'Description.PromotionalTextLearnMore',
                              [PromotionalTextLearnMoreLinkTag],
                            )}
                      </FieldHelperText>
                    )
                  }
                />
              )}
            />
          )}
        </div>

        <Controller
          name='description'
          control={control}
          rules={{ maxLength: DescriptionMaxLength }}
          render={({ field }) => (
            <TextArea
              {...field}
              size='Large'
              rows={DescriptionRows}
              label={translateConfigureItem('Label.Description')}
              maxLength={DescriptionMaxLength}
              hasError={Boolean(errors.description) || descriptionSubmissionErrorKey !== undefined}
              aria-invalid={
                Boolean(errors.description) || descriptionSubmissionErrorKey !== undefined
              }
              helperText={
                descriptionSubmissionErrorKey !== undefined ? (
                  translate(descriptionSubmissionErrorKey)
                ) : (
                  <FieldHelperText>
                    {translateConfigureItem('Label.CountOfTotal', {
                      characterCount: field.value.length.toString(),
                      totalCharacters: DescriptionMaxLength.toString(),
                    })}
                  </FieldHelperText>
                )
              }
            />
          )}
        />

        <div className='flex flex-col gap-small'>
          <div className='grid gap-[10px] [grid-template-columns:repeat(2,minmax(0,1fr))] max-[720px]:[grid-template-columns:1fr]'>
            <Controller
              name='genre'
              control={control}
              render={({ field }) => (
                <Dropdown
                  size='Large'
                  label={translateConfigureItem('Label.Genre')}
                  value={field.value}
                  placeholder={translateConfigureItem('Label.Genre')}
                  isDisabled={isGenreLocked}
                  onValueChange={handleGenreChange}>
                  <Menu>
                    {Object.keys(genreToSubgenre).map((genre) => (
                      <MenuItem key={genre} value={genre} title={genreToLocalization[genre]} />
                    ))}
                  </Menu>
                </Dropdown>
              )}
            />
            <Controller
              name='subgenre'
              control={control}
              render={({ field }) => (
                <Dropdown
                  size='Large'
                  label={translateConfigureItem('Label.Subgenre')}
                  value={field.value || NoSubgenreValue}
                  placeholder={translateConfigureItem('Label.None')}
                  isDisabled={isGenreLocked || availableSubgenres.length === 0}
                  onValueChange={(value) => field.onChange(value === NoSubgenreValue ? '' : value)}>
                  <Menu>
                    <MenuItem
                      value={NoSubgenreValue}
                      title={translateConfigureItem('Label.None')}
                    />
                    {availableSubgenres.map((subgenre) => (
                      <MenuItem
                        key={subgenre}
                        value={subgenre}
                        title={genreToLocalization[subgenre]}
                      />
                    ))}
                  </Menu>
                </Dropdown>
              )}
            />
          </div>
          <span className='text-body-small content-muted'>
            {isGenreLocked && formattedGenreLockDate !== undefined ? (
              <>
                <span>
                  {translateConfigureItem('Message.ChangesRestricted', {
                    date: formattedGenreLockDate,
                  })}{' '}
                </span>
                <DocsHelperLink href={creatorHub.docs.getExperienceGenresUrl()}>
                  {translateConfigureItem('Label.LearnMore')}
                </DocsHelperLink>
              </>
            ) : (
              translateWithNamespaceHTML(
                TranslationNamespace.Publishing,
                'Message.GenreChangeLimit',
                [
                  {
                    opening: 'linkStart',
                    closing: 'linkEnd',
                    content(chunks) {
                      return (
                        <DocsHelperLink href={creatorHub.docs.getExperienceGenresUrl()}>
                          {chunks}
                        </DocsHelperLink>
                      );
                    },
                  },
                ],
              )
            )}
          </span>
        </div>

        <Divider />

        {canViewAudienceReach && (
          <Alert severity='Info' variant='Feedback' hasCloseAffordance={false}>
            <span>
              {translateWithNamespaceHTML(
                TranslationNamespace.ConfigureItem,
                'Message.AccessSettingsMovedToManageReach',
                [
                  {
                    opening: 'linkStart',
                    closing: 'linkEnd',
                    content(chunks) {
                      return (
                        <Link asChild variant='Inline' size='Medium' underline='always'>
                          <NextLink href={manageAudienceHref}>{chunks}</NextLink>
                        </Link>
                      );
                    },
                  },
                ],
              )}
            </span>
          </Alert>
        )}

        <section className='flex flex-col gap-small'>
          <h2 className='text-heading-small content-emphasis'>
            {translateConfigureItem('Heading.ApiServices')}
          </h2>
          <div className='flex flex-col gap-none'>
            <Controller
              name='isStudioAccessToApisAllowed'
              control={control}
              render={({ field }) => (
                <Checkbox
                  label={translateWithNamespace(
                    TranslationNamespace.Creations,
                    'Label.isStudioAccessToApisAllowed',
                  )}
                  className='items-center gap-none [&>div]:padding-[9px] [&_label>span]:padding-top-none [&_label>span]:text-body-large'
                  size='Small'
                  placement='Start'
                  isChecked={field.value}
                  onCheckedChange={(checked) => field.onChange(Boolean(checked))}
                />
              )}
            />
            <Controller
              name='isMeshTextureApiAccessAllowed'
              control={control}
              render={({ field }) => (
                <Checkbox
                  label={translateWithNamespace(
                    TranslationNamespace.Creations,
                    'Label.isMeshTextureApisAllowed',
                  )}
                  className='items-center gap-none [&>div]:padding-[9px] [&_label>span]:padding-top-none [&_label>span]:text-body-large'
                  size='Small'
                  placement='Start'
                  isChecked={field.value}
                  isDisabled={!isMeshTextureApiAllowed || !isOwnerOrGroupOwner}
                  onCheckedChange={(checked) => field.onChange(Boolean(checked))}
                />
              )}
            />
            {isMeshTextureApiActionable && isOwnerOrGroupOwner && (
              <FieldHelperText>
                {translateWithNamespaceHTML(
                  TranslationNamespace.Creations,
                  'Description.EnableMeshTextureApisIdActionable',
                  MeshTextureActionableLinkTags,
                )}
              </FieldHelperText>
            )}
          </div>
        </section>

        <section>
          <OwnershipContainer
            universeId={universeId}
            experienceCreator={experienceCreator}
            isOwnerOrGroupOwner={isOwnerOrGroupOwner}
            headingClassName='text-heading-small content-emphasis'
            handleClassName='text-body-medium content-emphasis [font-weight:200]'
          />
        </section>

        {submissionErrorKey && (
          <Alert severity='Error' variant='Feedback' hasCloseAffordance={false}>
            {submissionErrorKey === CreatorAccountTooYoungErrorKey
              ? translateHTML(CreatorAccountTooYoungErrorKey, [PublicEligibilityLinkTag])
              : isConfigureItemErrorKey(submissionErrorKey)
                ? translateConfigureItem(submissionErrorKey)
                : translate(submissionErrorKey)}
          </Alert>
        )}
      </div>

      <div className='sticky bottom-[0px] flex width-full gap-small bg-[color-mix(in_srgb,var(--color-surface-0)_80%,transparent)] padding-y-xxlarge [backdrop-filter:blur(25px)] [z-index:1]'>
        <Button
          type='submit'
          size='Large'
          isLoading={isSaving}
          isDisabled={!hasUnsavedChanges || !isValid || isSaving}>
          {translateWithNamespace(TranslationNamespace.Controls, 'Action.Save')}
        </Button>
        <Button
          type='button'
          size='Large'
          variant='Standard'
          isDisabled={!hasUnsavedChanges || isSaving}
          onClick={() => reset(initialValues)}>
          {translateWithNamespace(TranslationNamespace.Controls, 'Action.Cancel')}
        </Button>
      </div>
    </form>
  );
};

export const getGameDetailsGenre = (
  genre: string,
  subgenre: string,
  genreToSubgenre: Record<string, string[]>,
) => getGenreType(genre, subgenre, genreToSubgenre);

export const toGenreType = (value: unknown): GenreType =>
  Object.values(GenreType).find((genre) => genre === value) ?? GenreType.NA;

export default GameDetailsPageForm;
