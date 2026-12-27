import React, { type FunctionComponent, useCallback, useRef, useState } from 'react';
import { Dialog, DialogBody, DialogContent, DialogTitle } from '@rbx/foundation-ui';
import { Translate, useTranslationWithNamespace } from '@rbx/intl';
import { usePublishing } from '../contexts/PublishingContext';
import PublishingQuestionnaireStep from './PublishingQuestionnaireStep';

export type TPublishingQuestionnaireDialogProps = {
  open: boolean;
};

const PublishingQuestionnaireDialog: FunctionComponent<TPublishingQuestionnaireDialogProps> = ({
  open,
}) => {
  const { translate } = useTranslationWithNamespace('CreatorDashboard.Publishing');
  const { actions, configuration } = usePublishing();
  const [isQuestionnaireBusy, setIsQuestionnaireBusy] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const isCancellingRef = useRef(false);
  const [questionnaireHeading, setQuestionnaireHeading] = useState<string | null>(null);
  const [isGuidancePanelOpen, setIsGuidancePanelOpen] = useState(false);

  // Closing cancels; it must wait while the questionnaire saves, submits, or exits, or while
  // publication runs, so a submission is never abandoned between submit and publish.
  const isCloseBlocked = isQuestionnaireBusy || isCancelling || configuration.isPublishing;

  const handleCancel = useCallback(async () => {
    if (isCancellingRef.current) {
      return;
    }
    isCancellingRef.current = true;
    setIsCancelling(true);
    try {
      await actions.cancelQuestionnaire();
    } finally {
      isCancellingRef.current = false;
      setIsCancelling(false);
    }
  }, [actions]);

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen && !isCloseBlocked) {
        void handleCancel();
      }
    },
    [handleCancel, isCloseBlocked],
  );

  return (
    <Dialog
      open={open}
      onOpenChange={handleOpenChange}
      size='Large'
      isModal
      hasCloseAffordance={!isCloseBlocked}
      closeLabel={translate('Action.Close')}>
      {/* Widens by the panel's 320px and its 20px gap, like Studio's 640 to 960 WebView. */}
      <DialogContent
        className={`flex width-full height-[560px] max-height-[90vh] flex-col clip${
          isGuidancePanelOpen ? ' !max-width-[980px]' : ''
        }`}>
        {/* Foundation's `grow` is `flex: 1 0 auto`, which can't shrink; each layer must shrink to the
            dialog's height so the questionnaire body scrolls instead of stretching. */}
        <DialogBody className='flex flex-col [flex-grow:1] [min-height:0]'>
          <DialogTitle
            hidden={questionnaireHeading !== null}
            className='text-heading-small margin-none padding-bottom-medium'>
            {questionnaireHeading ?? (
              <Translate
                namespace='CreatorDashboard.DeveloperQuestionnaire'
                translationKey='Heading.ContentRating'
              />
            )}
          </DialogTitle>
          {/* A close-initiated cancel bypasses the questionnaire's own exit, so freeze it here. */}
          <div
            data-testid='publishing-questionnaire-dialog-body'
            className='flex flex-col [flex-grow:1] [min-height:0]'
            inert={isCancelling ? true : undefined}
            aria-busy={isCancelling}>
            <PublishingQuestionnaireStep
              variant='Dialog'
              onBusyChange={setIsQuestionnaireBusy}
              onHeadingChange={setQuestionnaireHeading}
              onGuidancePanelOpenChange={setIsGuidancePanelOpen}
            />
          </div>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
};

export default PublishingQuestionnaireDialog;
