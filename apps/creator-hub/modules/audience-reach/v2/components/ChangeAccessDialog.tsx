import { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Checkbox,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
  Link,
  SegmentedControl,
  type TCheckboxCheckState,
} from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { CircularProgress } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { openDialog } from '@modules/monetization-shared/dialog/actions';
import { useGetUniverseConfiguration } from '@modules/react-query/develop';
import { ExperienceQuestionnaireRoute } from '../../v1/constants/audienceReachConstants';
import { useContentRatingDetails } from '../../v1/hooks/useContentRatingDetails';
import { useChangeAccess } from '../hooks/useChangeAccess';
import {
  ChangeAccessMode,
  getAudiencesFromChangeAccessState,
  getChangeAccessStateFromAudiences,
  toAudiences,
  type TChangeAccessMode,
} from '../utils/changeAccessState';

type ChangeAccessDialogProps = {
  universeId: number;
  isGroupOwned: boolean;
  isUnrated: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

type ChangeAccessDraft = {
  mode: TChangeAccessMode;
  hasPlaytesters: boolean;
  isPublicRestricted: boolean;
};

const isChangeAccessMode = (value: string): value is TChangeAccessMode =>
  value === ChangeAccessMode.Playtest || value === ChangeAccessMode.Public;

const ChangeAccessDialogContent = ({
  universeId,
  isGroupOwned,
  isUnrated,
  open,
  onOpenChange,
}: ChangeAccessDialogProps) => {
  const translation = useTranslation();
  const { translateWithNamespace, translateWithNamespaceHTML } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const { data, isLoading, isError } = useGetUniverseConfiguration(universeId);
  const contentRatingQuery = useContentRatingDetails(universeId);
  const isContentMayVary = contentRatingQuery.data?.isContentMayVary === true;
  const { mutateAsync, isPending } = useChangeAccess(universeId);
  const [draft, setDraft] = useState<ChangeAccessDraft | null>(null);
  const [hasSaveError, setHasSaveError] = useState(false);
  const derivedState = useMemo(
    () => getChangeAccessStateFromAudiences(toAudiences(data?.audiences)),
    [data?.audiences],
  );
  const derivedDraft = useMemo<ChangeAccessDraft>(
    () => ({
      mode: derivedState.mode,
      hasPlaytesters: derivedState.mode === ChangeAccessMode.Playtest && !derivedState.isRestricted,
      isPublicRestricted:
        derivedState.mode === ChangeAccessMode.Public && derivedState.isRestricted,
    }),
    [derivedState],
  );
  const { mode, hasPlaytesters, isPublicRestricted } = draft ?? derivedDraft;
  const isRestricted = mode === ChangeAccessMode.Playtest ? !hasPlaytesters : isPublicRestricted;
  const showContentMayVaryBanner =
    isContentMayVary && mode === ChangeAccessMode.Playtest && hasPlaytesters;
  const showUnratedBanner = isUnrated && (mode === ChangeAccessMode.Public || hasPlaytesters);
  const showRatingBanner = showContentMayVaryBanner || showUnratedBanner;
  const questionnaireHref = `/dashboard/creations/experiences/${universeId}${ExperienceQuestionnaireRoute}`;

  const playtestLabel = translateWithNamespace(
    TranslationNamespace.AudienceReach,
    'Label.Playtest',
  );
  const publicLabel = translateWithNamespace(TranslationNamespace.AudienceReach, 'Label.Public');
  const earlyTestersLabel = translateWithNamespace(
    TranslationNamespace.AudienceReach,
    'Label.EarlyTesters',
  );
  const earlyTestersDescription = translateWithNamespace(
    TranslationNamespace.AudienceReach,
    'Label.EarlyTestersDescription',
  );
  const playtestersLabel = translateWithNamespace(
    TranslationNamespace.ConfigureItem,
    'Label.AudiencePlaytesters',
  );
  const restrictedPublicLabel = isGroupOwned
    ? tPendingTranslation(
        'Group members',
        'Checkbox label that limits experience access to members of the owning group.',
        translationKey('Label.GroupMembers', TranslationNamespace.AudienceReach),
      )
    : translateWithNamespace(TranslationNamespace.ConfigureItem, 'Label.AudienceFriends');
  const limitToLabel = tPendingTranslation(
    'Limit to:',
    'Label above options that restrict who can access an experience.',
    translationKey('Label.LimitTo', TranslationNamespace.AudienceReach),
  );
  const saveErrorLabel = translateWithNamespace(
    TranslationNamespace.AudienceReach,
    'Error.ChangeAccessFailed',
  );
  const unratedBannerDescription = translateWithNamespaceHTML(
    TranslationNamespace.AudienceReach,
    'Description.ContentMaturityLabelRequired',
    [
      {
        opening: 'linkStart',
        closing: 'linkEnd',
        content(chunks) {
          return (
            <Link asChild variant='Inline' underline='always' isExternal={false}>
              <a href={questionnaireHref} target='_blank' rel='noopener noreferrer'>
                {chunks}
              </a>
            </Link>
          );
        },
      },
    ],
  );

  const modeItems = useMemo(
    () => [
      { value: ChangeAccessMode.Playtest, label: playtestLabel },
      { value: ChangeAccessMode.Public, label: publicLabel },
    ],
    [playtestLabel, publicLabel],
  );

  const handleModeChange = useCallback(
    (value: string) => {
      if (!isChangeAccessMode(value)) {
        return;
      }
      setDraft((current) => ({
        ...(current ?? derivedDraft),
        mode: value,
      }));
      setHasSaveError(false);
    },
    [derivedDraft],
  );

  const handleAudienceChange = useCallback(
    (checked: TCheckboxCheckState) => {
      if (checked === 'indeterminate') {
        return;
      }
      setDraft((current) => {
        const state = current ?? derivedDraft;
        return state.mode === ChangeAccessMode.Playtest
          ? { ...state, hasPlaytesters: checked }
          : { ...state, isPublicRestricted: checked };
      });
      setHasSaveError(false);
    },
    [derivedDraft],
  );

  const handleClose = useCallback(() => {
    onOpenChange(false);
  }, [onOpenChange]);

  const handleSave = useCallback(async () => {
    if (isPending) {
      return;
    }
    setHasSaveError(false);
    try {
      await mutateAsync(getAudiencesFromChangeAccessState({ mode, isRestricted }));
      handleClose();
    } catch {
      setHasSaveError(true);
    }
  }, [handleClose, isPending, isRestricted, mode, mutateAsync]);

  const heading = translateWithNamespace(TranslationNamespace.Publishing, 'Action.ManageAccess');
  const subtitle = translateWithNamespace(
    TranslationNamespace.AudienceReach,
    'Description.ManageAccess',
  );

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      size='Medium'
      isModal
      hasCloseAffordance
      closeLabel={translateWithNamespace(TranslationNamespace.Controls, 'Action.Close')}>
      <DialogContent className='!min-width-[320px] width-full'>
        <DialogBody className='flex flex-col gap-large'>
          <div className='flex flex-col gap-xsmall'>
            <DialogTitle className='text-heading-small margin-y-none'>{heading}</DialogTitle>
            <p className='text-body-medium margin-none'>{subtitle}</p>
          </div>
          {isLoading ? (
            <div className='flex justify-center items-center padding-y-xlarge'>
              <CircularProgress />
            </div>
          ) : (
            <>
              {(isError || hasSaveError) && (
                <Alert variant='Feedback' severity='Error' hasCloseAffordance={false}>
                  {saveErrorLabel}
                </Alert>
              )}
              {!isError && (
                <>
                  {showRatingBanner && (
                    <Alert variant='Feedback' severity='Error' hasCloseAffordance={false}>
                      <span>{unratedBannerDescription}</span>
                    </Alert>
                  )}
                  <SegmentedControl
                    variant='Text'
                    fillBehaviour='Hug'
                    size='Medium'
                    value={mode}
                    onValueChange={handleModeChange}
                    items={modeItems}
                    aria-label={heading}
                    isDisabled={isPending}
                  />
                  {mode === ChangeAccessMode.Playtest ? (
                    <div className='flex flex-col gap-small'>
                      <Checkbox
                        size='Medium'
                        placement='Start'
                        label={earlyTestersLabel}
                        hint={earlyTestersDescription}
                        isChecked
                        isDisabled
                      />
                      <Checkbox
                        size='Medium'
                        placement='Start'
                        label={playtestersLabel}
                        isChecked={hasPlaytesters}
                        isDisabled={isPending}
                        onCheckedChange={handleAudienceChange}
                      />
                    </div>
                  ) : (
                    <div className='flex flex-col gap-small'>
                      <p className='text-title-medium margin-none'>{limitToLabel}</p>
                      <Checkbox
                        size='Medium'
                        placement='Start'
                        label={restrictedPublicLabel}
                        isChecked={isRestricted}
                        isDisabled={isPending}
                        onCheckedChange={handleAudienceChange}
                      />
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </DialogBody>
        <DialogFooter className='flex flex-col gap-small small:flex-row'>
          <Button
            variant='Emphasis'
            size='Medium'
            className='fill small:basis-0'
            onClick={() => {
              void handleSave();
            }}
            isDisabled={isLoading || isError || isPending || showUnratedBanner}
            isLoading={isPending}>
            {translateWithNamespace(TranslationNamespace.Controls, 'Action.Save')}
          </Button>
          <Button
            variant='Standard'
            size='Medium'
            className='fill small:basis-0'
            onClick={handleClose}
            isDisabled={isPending}>
            {translateWithNamespace(TranslationNamespace.Controls, 'Action.Cancel')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const TranslatedChangeAccessDialogContent = withTranslation(ChangeAccessDialogContent, [
  TranslationNamespace.AudienceReach,
  TranslationNamespace.ConfigureItem,
  TranslationNamespace.Controls,
  TranslationNamespace.Publishing,
]);

export const openChangeAccessDialog = (
  params: Omit<ChangeAccessDialogProps, 'open' | 'onOpenChange'>,
) => {
  openDialog({
    component: TranslatedChangeAccessDialogContent,
    props: params,
    options: { mode: 'standalone' },
  });
};
