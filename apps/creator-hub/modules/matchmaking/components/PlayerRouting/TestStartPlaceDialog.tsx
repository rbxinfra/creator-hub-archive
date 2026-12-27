import type { ChangeEvent, FC, KeyboardEvent, SubmitEvent } from 'react';
import { Fragment, useCallback, useState } from 'react';
import type { DataStoreLocation } from '@rbx/client-matchmaking-api/v1';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
  TextArea,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import { useTestStartPlaceOverrideMutation } from '../../hooks/useStartPlaceOverride';
import { MAX_TEST_USER_IDS, parseTestUserIds } from '../../utils/startPlaceOverrideUtils';
import StartPlaceTestResult from './StartPlaceTestResult';

export type TestStartPlaceDialogProps = {
  open: boolean;
  universeId: number;
  rootPlaceName: string;
  dataStoreLocation: DataStoreLocation;
  enabled: boolean;
  onClose: () => void;
};

const TestStartPlaceDialog: FC<TestStartPlaceDialogProps> = ({
  open,
  universeId,
  rootPlaceName,
  dataStoreLocation,
  enabled,
  onClose,
}) => {
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const [userIdsText, setUserIdsText] = useState('');
  const [hasInvalidUserIds, setHasInvalidUserIds] = useState(false);
  const {
    mutate: testUserIds,
    data: outcomes,
    isPending,
    reset,
  } = useTestStartPlaceOverrideMutation(universeId);

  const handleClose = useCallback(() => {
    reset();
    setUserIdsText('');
    setHasInvalidUserIds(false);
    onClose();
  }, [reset, onClose]);

  const handleOpenChange = useCallback(
    (isOpen: boolean) => {
      if (!isOpen) {
        handleClose();
      }
    },
    [handleClose],
  );

  const canStartTest = !isPending && userIdsText.trim() !== '';

  const handleUserIdsChange = useCallback((event: ChangeEvent<HTMLTextAreaElement>) => {
    setUserIdsText(event.target.value);
    setHasInvalidUserIds(false);
  }, []);

  // The field only wraps long ID lists, so Enter starts the test like a single-line field would.
  const handleUserIdsKeyDown = useCallback(
    (event: KeyboardEvent<HTMLTextAreaElement>) => {
      if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
        event.preventDefault();
        if (canStartTest) {
          event.currentTarget.form?.requestSubmit();
        }
      }
    },
    [canStartTest],
  );

  const handleSubmit = useCallback(
    (event: SubmitEvent<HTMLFormElement>) => {
      event.preventDefault();
      const userIds = parseTestUserIds(userIdsText);
      if (userIds) {
        testUserIds(userIds);
      } else {
        setHasInvalidUserIds(true);
      }
    },
    [testUserIds, userIdsText],
  );

  const title = tPendingTranslation(
    'Test with user ID',
    'Button on the Player Routing card, and title of the dialog it opens, where creators check where players would start',
    translationKey('Action.TestStartPlace', TranslationNamespace.Matchmaking),
    undefined,
    { fallbackToEnglishWhenMissing: true },
  );

  return (
    <Dialog
      open={open}
      onOpenChange={handleOpenChange}
      size='Medium'
      isModal
      hasCloseAffordance
      closeLabel={translate(translationKey('Action.Close', TranslationNamespace.Controls))}>
      <DialogContent className='width-full'>
        <form noValidate onSubmit={handleSubmit}>
          <DialogBody className='flex flex-col gap-large'>
            <div className='flex flex-col gap-small'>
              <DialogTitle className='text-heading-small margin-y-none'>{title}</DialogTitle>
              <p className='text-body-medium content-default margin-none'>
                {enabled
                  ? tPendingTranslation(
                      'See where players would start and why.',
                      'Description in the dialog where creators test where players would start',
                      translationKey(
                        'Description.TestStartPlace',
                        TranslationNamespace.Matchmaking,
                      ),
                      undefined,
                      { fallbackToEnglishWhenMissing: true },
                    )
                  : tPendingTranslation(
                      'Player Routing is disabled, so everyone starts in {placeName} for now. See where players will start and why once you turn it on.',
                      "Description in the dialog where creators test where players would start, while Player Routing is disabled. {placeName} is the name of the experience's start place.",
                      translationKey(
                        'Description.TestStartPlaceOff',
                        TranslationNamespace.Matchmaking,
                      ),
                      { placeName: rootPlaceName },
                      { fallbackToEnglishWhenMissing: true },
                    )}
              </p>
            </div>
            <TextArea
              id='start-place-test-user-ids'
              size='Medium'
              rows={3}
              textareaClassName='[resize:vertical]'
              required
              aria-invalid={hasInvalidUserIds}
              label={
                <>
                  <span>
                    {tPendingTranslation(
                      'User IDs',
                      'Label of the field in the Player Routing test dialog where creators enter the user IDs to test',
                      translationKey(
                        'Label.StartPlaceTestUserIds',
                        TranslationNamespace.Matchmaking,
                      ),
                      undefined,
                      { fallbackToEnglishWhenMissing: true },
                    )}{' '}
                  </span>
                  <span className='content-default'>*</span>
                </>
              }
              value={userIdsText}
              onChange={handleUserIdsChange}
              onKeyDown={handleUserIdsKeyDown}
              hasError={hasInvalidUserIds}
              helperText={
                hasInvalidUserIds
                  ? tPendingTranslation(
                      'Enter up to {maxUserIds} user IDs as numbers, separated by commas or spaces.',
                      'Error under the user IDs field in the Player Routing test dialog. {maxUserIds} is the most user IDs one test can check.',
                      translationKey(
                        'Error.StartPlaceTestUserIds',
                        TranslationNamespace.Matchmaking,
                      ),
                      { maxUserIds: String(MAX_TEST_USER_IDS) },
                      { fallbackToEnglishWhenMissing: true },
                    )
                  : tPendingTranslation(
                      'Enter up to {maxUserIds} user IDs, separated by commas or spaces.',
                      'Helper text under the user IDs field in the Player Routing test dialog. {maxUserIds} is the most user IDs one test can check.',
                      translationKey(
                        'Description.StartPlaceTestUserIds',
                        TranslationNamespace.Matchmaking,
                      ),
                      { maxUserIds: String(MAX_TEST_USER_IDS) },
                      { fallbackToEnglishWhenMissing: true },
                    )
              }
            />
            <div aria-live='polite' className='max-height-[40vh] scroll-y'>
              {outcomes ? (
                <dl className='grid [grid-template-columns:max-content_minmax(0,1fr)] gap-x-xxlarge gap-y-medium margin-none'>
                  {outcomes.map((outcome) => (
                    <Fragment key={outcome.userId}>
                      <dt className='text-body-medium content-muted'>{outcome.userId}</dt>
                      <dd className='flex flex-col gap-xxsmall margin-none min-width-0 [overflow-wrap:anywhere]'>
                        <StartPlaceTestResult
                          outcome={outcome}
                          rootPlaceName={rootPlaceName}
                          dataStoreLocation={dataStoreLocation}
                        />
                      </dd>
                    </Fragment>
                  ))}
                </dl>
              ) : null}
            </div>
          </DialogBody>
          <DialogFooter className='flex gap-small'>
            <Button
              type='submit'
              className='grow basis-0'
              variant='Emphasis'
              size='Medium'
              isLoading={isPending}
              isDisabled={!canStartTest}>
              {tPendingTranslation(
                'Start test',
                'Button in the Player Routing test dialog that checks where the entered players would start',
                translationKey('Action.StartPlaceTest', TranslationNamespace.Matchmaking),
                undefined,
                { fallbackToEnglishWhenMissing: true },
              )}
            </Button>
            <Button className='grow basis-0' variant='Standard' size='Medium' onClick={handleClose}>
              {translate(translationKey('Action.Close', TranslationNamespace.Controls))}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default TestStartPlaceDialog;
