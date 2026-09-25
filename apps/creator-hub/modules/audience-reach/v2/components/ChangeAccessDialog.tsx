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
  SegmentedControl,
  type TCheckboxCheckState,
} from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { CircularProgress } from '@rbx/ui';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { openDialog } from '@modules/monetization-shared/dialog/actions';
import { useGetUniverseConfiguration } from '@modules/react-query/develop';
import { ExperienceQuestionnaireRoute } from '../../v1/constants/audienceReachConstants';
import { useChangeAccess } from '../hooks/useChangeAccess';
import {
  ChangeAccessMode,
  getAudiencesFromChangeAccessState,
  getChangeAccessStateFromAudiences,
  toAudiences,
  type ChangeAccessState,
  type TChangeAccessMode,
} from '../utils/changeAccessState';

type ChangeAccessDialogProps = {
  universeId: number;
  isGroupOwned: boolean;
  isUnrated: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

const isChangeAccessMode = (value: string): value is TChangeAccessMode =>
  value === ChangeAccessMode.Playtest || value === ChangeAccessMode.Release;

const ChangeAccessDialogContent = ({
  universeId,
  isGroupOwned,
  isUnrated,
  open,
  onOpenChange,
}: ChangeAccessDialogProps) => {
  const { translateWithNamespace } = useTranslation();
  const { data, isLoading, isError } = useGetUniverseConfiguration(universeId);
  const { mutateAsync, isPending } = useChangeAccess(universeId);
  const [draft, setDraft] = useState<ChangeAccessState | null>(null);
  const [hasSaveError, setHasSaveError] = useState(false);
  const derivedState = useMemo(
    () => getChangeAccessStateFromAudiences(toAudiences(data?.audiences)),
    [data?.audiences],
  );
  const { mode, isRestricted } = draft ?? derivedState;
  const showUnratedBanner = isUnrated && mode === ChangeAccessMode.Release;
  const questionnaireHref = `/dashboard/creations/experiences/${universeId}${ExperienceQuestionnaireRoute}`;

  const playtestLabel = translateWithNamespace(
    TranslationNamespace.AudienceReach,
    'Label.Playtest',
  );
  const releaseLabel = translateWithNamespace(TranslationNamespace.AudienceReach, 'Label.Release');
  const editorsOnlyLabel = translateWithNamespace(
    TranslationNamespace.AudienceReach,
    'Label.EditorsOnly',
  );
  const restrictedReleaseLabel = isGroupOwned
    ? translateWithNamespace(TranslationNamespace.AudienceReach, 'Label.CommunityOnly')
    : translateWithNamespace(TranslationNamespace.AudienceReach, 'Label.FriendsOnly');
  const saveErrorLabel = translateWithNamespace(
    TranslationNamespace.AudienceReach,
    'Error.ChangeAccessFailed',
  );
  const unratedBannerDescription = translateWithNamespace(
    TranslationNamespace.ConfigureItem,
    'Description.AudienceContentMaturityLabelRequired',
  );
  const addLabelAction = translateWithNamespace(
    TranslationNamespace.ConfigureItem,
    'Action.AddLabel',
  );

  const modeItems = useMemo(
    () => [
      { value: ChangeAccessMode.Playtest, label: playtestLabel },
      { value: ChangeAccessMode.Release, label: releaseLabel },
    ],
    [playtestLabel, releaseLabel],
  );

  const handleModeChange = useCallback((value: string) => {
    if (!isChangeAccessMode(value)) {
      return;
    }
    setDraft({
      mode: value,
      isRestricted: false,
    });
    setHasSaveError(false);
  }, []);

  const handleRestrictedChange = useCallback(
    (checked: TCheckboxCheckState) => {
      if (checked === 'indeterminate') {
        return;
      }
      setDraft((current) => ({
        mode: (current ?? derivedState).mode,
        isRestricted: checked,
      }));
      setHasSaveError(false);
    },
    [derivedState],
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

  const heading = translateWithNamespace(
    TranslationNamespace.AudienceReach,
    'Heading.ChangeAccess',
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
          <DialogTitle className='text-heading-small margin-y-none'>{heading}</DialogTitle>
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
                  <Checkbox
                    size='Medium'
                    placement='Start'
                    label={
                      mode === ChangeAccessMode.Playtest ? editorsOnlyLabel : restrictedReleaseLabel
                    }
                    isChecked={isRestricted}
                    isDisabled={isPending}
                    onCheckedChange={handleRestrictedChange}
                  />
                  {showUnratedBanner && (
                    <Alert
                      variant='Feedback'
                      severity='Error'
                      hasCloseAffordance={false}
                      primaryActionLabel={addLabelAction}
                      primaryActionLinkTarget={
                        <a href={questionnaireHref} target='_blank' rel='noopener noreferrer'>
                          {addLabelAction}
                        </a>
                      }>
                      {unratedBannerDescription}
                    </Alert>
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
