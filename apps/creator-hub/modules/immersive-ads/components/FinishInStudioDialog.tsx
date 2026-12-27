import { useCallback, useState } from 'react';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
  TextInput,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { useUniverseResource } from '@modules/experience-analytics-shared/hooks/useChartResourceProvider';
import useStudioEditPlaceLauncher from '@modules/miscellaneous/hooks/useStudioEditPlaceLauncher';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { creatorHub } from '@modules/miscellaneous/urls';
import useCurrentGame from '@modules/providers/game/hooks/useCurrentGame';
import type { StudioReferrer } from '../types/placementTypes';
import type { RewardItem } from '../types/rewardTypes';

export interface CreatedTemplatePlacement {
  id: number;
  name: string;
  rewardItems: RewardItem[];
}

interface FinishInStudioDialogProps {
  placement: CreatedTemplatePlacement;
  /** Set when Studio linked out to Creator Hub, so Open in Studio returns to that instance. */
  studioReferrer?: StudioReferrer;
  /** The placement was edited rather than created. */
  isEdit?: boolean;
  onClose: () => void;
}

const FinishInStudioDialog = ({
  placement,
  studioReferrer,
  isEdit = false,
  onClose,
}: FinishInStudioDialogProps) => {
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const namespace = TranslationNamespace.ImmersiveAdsAnalytics;
  const { id: universeId } = useUniverseResource();
  const { gameDetails } = useCurrentGame();
  const launchPlaceId = studioReferrer?.placeId ?? gameDetails?.rootPlaceId;
  const referrerId = studioReferrer?.referrerId;
  // Studio's launch dialog is a separate modal; stacking it on this one makes their focus traps fight.
  const [isLaunchingStudio, setIsLaunchingStudio] = useState(false);
  const { launch, dialog, isCompatible } = useStudioEditPlaceLauncher({ onDialogClose: onClose });

  const handleOpenInStudio = useCallback(() => {
    if (launchPlaceId != null) {
      setIsLaunchingStudio(true);
      launch(universeId, launchPlaceId, { adPlacementId: placement.id, referrerId });
    }
  }, [launch, launchPlaceId, placement.id, referrerId, universeId]);

  const openInStudioLabel = tPendingTranslation(
    'Open in Studio',
    'Button that opens the experience in Roblox Studio to finish setting up an ad placement',
    translationKey('Action.OpenInStudio', namespace),
  );

  return (
    <>
      <Dialog
        size='Medium'
        isModal
        open={!isLaunchingStudio}
        onOpenChange={(open) => {
          if (!open) {
            onClose();
          }
        }}
        hasCloseAffordance={false}>
        <DialogContent>
          <DialogBody>
            <div className='flex flex-col gap-large'>
              <div className='flex flex-col gap-small'>
                <DialogTitle className='text-heading-small margin-none'>
                  {tPendingTranslation(
                    'Finish in Roblox Studio',
                    'Title of the dialog shown after creating an In-game template placement',
                    translationKey('Title.FinishInStudio', namespace),
                  )}
                </DialogTitle>
                <span className='text-body-medium content-muted'>
                  {isEdit
                    ? tPendingTranslation(
                        'Your placement has been updated. Return to Studio to finish setting up its ad placement templates and test the reward items.',
                        'Body of the dialog shown after editing a Studio plugin placement that was opened from Roblox Studio',
                        translationKey('Description.FinishInStudioAfterEdit', namespace),
                      )
                    : tPendingTranslation(
                        'Your placement ID has been created. Complete the setup in Studio by choosing ad placement templates and testing the reward items.',
                        'Body of the dialog shown after creating an In-game template placement',
                        translationKey('Description.FinishInStudio', namespace),
                      )}
                </span>
              </div>
              <TextInput
                size='Medium'
                label={translate(translationKey('Heading.PlacementName', namespace))}
                value={placement.name}
                readOnly
              />
              <TextInput
                size='Medium'
                label={translate(translationKey('Heading.PlacementID', namespace))}
                value={String(placement.id)}
                readOnly
              />
              <TextInput
                size='Medium'
                label={translate(translationKey('Heading.RewardItem', namespace))}
                value={placement.rewardItems.map((item) => item.productId).join(', ')}
                readOnly
              />
            </div>
          </DialogBody>
          <DialogFooter>
            <div className='flex justify-end gap-small width-full'>
              {isCompatible ? (
                <Button
                  variant='Emphasis'
                  size='Medium'
                  icon='icon-regular-arrow-up-right-from-square'
                  isDisabled={launchPlaceId == null}
                  onClick={handleOpenInStudio}>
                  {openInStudioLabel}
                </Button>
              ) : (
                <Button
                  as='a'
                  href={creatorHub.docs.getSettingUpStudioUrl()}
                  target='_blank'
                  rel='noreferrer'
                  variant='Emphasis'
                  size='Medium'>
                  {openInStudioLabel}
                </Button>
              )}
              <Button variant='Standard' size='Medium' onClick={onClose}>
                {translate(translationKey('Action.Close', namespace))}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {/* oxlint-disable-next-line rbx/no-unwrapped-react-text -- the launcher's dialog is an element or null, never text */}
      {dialog}
    </>
  );
};

export default FinishInStudioDialog;
